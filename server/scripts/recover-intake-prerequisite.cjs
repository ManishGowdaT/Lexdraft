const MIGRATION = '20261020140000_intake_document_version_prerequisite';
const INDEX = 'DocumentVersion_documentId_versionNumber_key';
const duplicatesSql = `SELECT COUNT(*)::int AS count FROM (
  SELECT 1 FROM public."DocumentVersion"
  GROUP BY "documentId", "versionNumber" HAVING COUNT(*) > 1
) duplicates`;
const indexSql = `SELECT i.indisunique, i.indisvalid, i.indisready, i.indimmediate,
  i.indpred IS NULL AS unfiltered, i.indexprs IS NULL AS plain,
  ARRAY(SELECT a.attname::text FROM unnest(i.indkey) WITH ORDINALITY AS k(attnum, position)
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
    ORDER BY k.position) AS columns
  FROM pg_index i WHERE i.indexrelid = to_regclass('public."${INDEX}"')
  AND i.indrelid = to_regclass('public."DocumentVersion"')`;

function validIndex(rows) {
  const i = rows[0];
  return !!i && i.indisunique && i.indisvalid && i.indisready && i.indimmediate
    && i.unfiltered && i.plain && JSON.stringify(i.columns) === JSON.stringify(['documentId', 'versionNumber']);
}

// Run statements individually: a later 25P02 must not hide the original SQL error.
async function recover(db, apply, resolve, { archiveDuplicates = false } = {}) {
  const history = await db.$queryRawUnsafe(`SELECT migration_name, started_at, finished_at, rolled_back_at, logs
    FROM public._prisma_migrations WHERE migration_name = $1 ORDER BY started_at DESC`, MIGRATION);
  const duplicates = await db.$queryRawUnsafe(duplicatesSql);
  const index = await db.$queryRawUnsafe(indexSql);
  console.log(JSON.stringify({ migration: MIGRATION, history, duplicateGroups: duplicates[0].count,
    prerequisiteIndexValid: validIndex(index) }, null, 2));
  if (!apply) return;
  if (!history.some(row => !row.finished_at && !row.rolled_back_at)) {
    throw new Error('No unresolved failure for this prerequisite. Refusing to change migration history.');
  }
  if (duplicates[0].count !== 0 && !archiveDuplicates) throw new Error('Duplicate document/version pairs exist. No records were changed. Review them manually; do not delete versions automatically.');
  await db.$transaction(async tx => {
    await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '5s'");
    await tx.$executeRawUnsafe('LOCK TABLE public."DocumentVersion" IN SHARE MODE');
    const lockedDuplicates = await tx.$queryRawUnsafe(duplicatesSql);
    if (lockedDuplicates[0].count !== 0) {
      if (!archiveDuplicates) throw new Error('Duplicate versions appeared; recovery cancelled.');
      await archiveIdenticalDuplicates(tx);
    }
    await tx.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "${INDEX}" ON public."DocumentVersion"("documentId", "versionNumber")`);
    if (!validIndex(await tx.$queryRawUnsafe(indexSql))) {
      throw new Error('The existing index does not match the prerequisite. Recovery rolled back; DBA review required.');
    }
  }, { maxWait: 10000, timeout: 120000 });
  // Resolve only after the exact prerequisite is satisfied and COMMIT succeeded.
  await resolve(MIGRATION);
  console.log('Prerequisite verified and recorded. Remaining reviewed migrations can now be deployed.');
}

async function archiveIdenticalDuplicates(tx) {
  // The opt-in is for identical, unreferenced copies only. Never choose between
  // different legal text, renumber versions, cascade deletes, or alter approvals.
  const copies = await tx.$queryRawUnsafe(`SELECT v.id, v."documentId", v."versionNumber",
    v."createdAt", to_jsonb(v) - 'id' - 'createdAt' AS payload
    FROM public."DocumentVersion" v JOIN (
      SELECT "documentId", "versionNumber" FROM public."DocumentVersion"
      GROUP BY 1,2 HAVING COUNT(*) > 1
    ) d USING ("documentId", "versionNumber") ORDER BY v."documentId", v."versionNumber", v."createdAt", v.id`);
  const refs = await tx.$queryRawUnsafe(`SELECT ns.nspname AS schema, t.relname AS table_name, a.attname AS column_name
    FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid
    JOIN pg_namespace ns ON ns.oid=t.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
    WHERE c.contype='f' AND c.confrelid='public."DocumentVersion"'::regclass
      AND array_length(c.conkey,1)=1 AND c.confkey[1]=(
        SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='id')`);
  // Future compound foreign keys need a separate reviewed recovery.
  const compound = await tx.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM pg_constraint
    WHERE contype='f' AND confrelid='public."DocumentVersion"'::regclass AND (array_length(conkey,1) <> 1
    OR confkey[1] <> (SELECT attnum FROM pg_attribute WHERE attrelid=confrelid AND attname='id'))`);
  if (compound[0].count) throw new Error('Compound version references require manual review.');
  const quote = value => '"' + value.replace(/"/g, '""') + '"';
  // Block new references until commit, so ON DELETE CASCADE cannot race inspection.
  const tables = [...new Set(refs.map(ref => `${quote(ref.schema)}.${quote(ref.table_name)}`))].sort();
  for (const table of tables) await tx.$executeRawUnsafe(`LOCK TABLE ${table} IN SHARE MODE`);
  // Stable object-key ordering is irrelevant to a JSONB payload comparison.
  const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
  const groups = new Map();
  for (const copy of copies) {
    const key = JSON.stringify([copy.documentId, copy.versionNumber]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(copy);
  }
  const removals = [];
  for (const group of groups.values()) {
    if (group.some(row => JSON.stringify(canonical(row.payload)) !== JSON.stringify(canonical(group[0].payload)))) {
      throw new Error('Duplicate versions have different content or metadata. Nothing may be automatically archived.');
    }
    // Do not delete even an identical copy if ANY row in the group is referenced.
    for (const row of group) for (const ref of refs) {
      const count = await tx.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM ${quote(ref.schema)}.${quote(ref.table_name)} WHERE ${quote(ref.column_name)}=$1`, row.id);
      if (count[0].count) throw new Error('A duplicate version has existing references. Automatic archival refused.');
    }
    removals.push(...group.slice(1).map(row => ({ id: row.id, retainedId: group[0].id })));
  }
  if (!removals.length) throw new Error('Duplicate inspection changed unexpectedly; recovery cancelled.');
  // Private schema avoids exposing archived legal content through the Data API.
  await tx.$executeRawUnsafe('CREATE SCHEMA IF NOT EXISTS lexdraft_migration_recovery');
  await tx.$executeRawUnsafe('REVOKE ALL ON SCHEMA lexdraft_migration_recovery FROM PUBLIC');
  await tx.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS lexdraft_migration_recovery.document_version_copies (
    original_id text PRIMARY KEY, retained_id text NOT NULL, migration text NOT NULL,
    original_row jsonb NOT NULL, archived_at timestamptz NOT NULL DEFAULT now())`);
  await tx.$executeRawUnsafe('REVOKE ALL ON lexdraft_migration_recovery.document_version_copies FROM PUBLIC');
  for (const row of removals) {
    await tx.$executeRawUnsafe(`INSERT INTO lexdraft_migration_recovery.document_version_copies
      (original_id,retained_id,migration,original_row)
      SELECT id,$2,$3,to_jsonb(v) FROM public."DocumentVersion" v WHERE id=$1`, row.id, row.retainedId, MIGRATION);
    const removed = await tx.$executeRawUnsafe(`DELETE FROM public."DocumentVersion" v WHERE id=$1
      AND EXISTS (SELECT 1 FROM lexdraft_migration_recovery.document_version_copies a
        WHERE a.original_id=v.id AND a.original_row=to_jsonb(v))`, row.id);
    if (removed !== 1) throw new Error('Archival verification failed; the transaction must roll back.');
  }
  console.log(`Archived ${removals.length} identical, unreferenced duplicate version copy/copies in the private recovery schema. Original IDs and full rows are preserved.`);
}

async function main() {
  require('dotenv').config();
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--apply')) throw new Error('Usage: npm run intake:migration:inspect OR npm run intake:migration:repair');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const url = new URL(process.env.DATABASE_URL);
  console.log(`Target: ${url.hostname}:${url.port || '5432'}${url.pathname}. Verify this is the intended database before --apply.`);
  if (url.port === '6543' || url.searchParams.get('pgbouncer') === 'true') {
    throw new Error('Use a Supabase session connection (5432 without pgbouncer=true) or direct connection for recovery.');
  }
  const { PrismaClient } = require('@prisma/client');
  const db = new PrismaClient();
  try {
    await recover(db, args.includes('--apply'), name => new Promise((resolve, reject) => {
      const { spawn } = require('child_process');
      const path = require('path');
      const child = spawn(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'resolve', '--applied', name], { stdio: 'inherit', env: process.env });
      child.once('error', reject);
      child.once('exit', code => code === 0 ? resolve() : reject(new Error(`Prisma resolve failed (${code}); index remains valid. Inspect before retrying.`)));
    }));
  } finally { await db.$disconnect(); }
}

module.exports = { recover, validIndex, archiveIdenticalDuplicates, MIGRATION };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
