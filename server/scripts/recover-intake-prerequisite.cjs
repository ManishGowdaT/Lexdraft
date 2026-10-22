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
async function recover(db, apply, resolve) {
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
  if (duplicates[0].count !== 0) throw new Error('Duplicate document/version pairs exist. No records were changed. Review them manually; do not delete versions automatically.');
  await db.$transaction(async tx => {
    await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '5s'");
    await tx.$executeRawUnsafe('LOCK TABLE public."DocumentVersion" IN SHARE MODE');
    const lockedDuplicates = await tx.$queryRawUnsafe(duplicatesSql);
    if (lockedDuplicates[0].count !== 0) throw new Error('Duplicate versions appeared; recovery cancelled.');
    await tx.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "${INDEX}" ON public."DocumentVersion"("documentId", "versionNumber")`);
    if (!validIndex(await tx.$queryRawUnsafe(indexSql))) {
      throw new Error('The existing index does not match the prerequisite. Recovery rolled back; DBA review required.');
    }
  }, { maxWait: 10000, timeout: 120000 });
  // Resolve only after the exact prerequisite is satisfied and COMMIT succeeded.
  await resolve(MIGRATION);
  console.log('Prerequisite verified and recorded. Run npx prisma migrate status, then npx prisma migrate deploy to apply the remaining reviewed migrations.');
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

module.exports = { recover, validIndex };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
