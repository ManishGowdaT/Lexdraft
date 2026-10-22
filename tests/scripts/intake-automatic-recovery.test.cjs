const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const { archiveIdenticalDuplicates, MIGRATION } = require('../../server/scripts/recover-intake-prerequisite.cjs');
const { deploy } = require('../../server/scripts/deploy-migrations.cjs');
process.chdir(path.resolve(__dirname, '../../server'));
function archiveFixture({ different = false, referenced = false, unsupported = false, deleted = 1 } = {}) {
  const events = [];
  const tx = {
    $queryRawUnsafe: async sql => {
      events.push(sql);
      if (sql.includes('AS payload')) return [
        { id: 'older', documentId: 'doc', versionNumber: 2, payload: { content: 'same', variables: { a: 1 } } },
        { id: 'copy', documentId: 'doc', versionNumber: 2, payload: { variables: { a: 1 }, content: different ? 'other' : 'same' } },
      ];
      if (sql.includes('ns.nspname')) return [{ schema: 'public', table_name: 'SignatureRequest', column_name: 'documentVersionId' }];
      if (sql.includes('pg_constraint')) return [{ count: unsupported ? 1 : 0 }];
      return [{ count: referenced ? 1 : 0 }];
    },
    $executeRawUnsafe: async (sql, ...args) => { events.push({ sql, args }); return sql.startsWith('DELETE') ? deleted : 1; },
  };
  return { tx, events };
}
test('identical unreferenced copies are archived completely before removal', async () => {
  const f = archiveFixture(); await archiveIdenticalDuplicates(f.tx);
  const writes = f.events.filter(e => typeof e === 'object');
  assert.ok(writes.find(e => e.sql.includes('REVOKE ALL ON SCHEMA')));
  const archive = writes.find(e => e.sql.startsWith('INSERT'));
  const removal = writes.find(e => e.sql.startsWith('DELETE'));
  assert.deepEqual(archive.args, ['copy', 'older', MIGRATION]);
  assert.ok(archive.sql.includes('to_jsonb(v)'));
  assert.ok(writes.indexOf(archive) < writes.indexOf(removal));
  assert.deepEqual(removal.args, ['copy']);
  assert.ok(f.events.findIndex(e => e.sql?.startsWith('LOCK TABLE')) < f.events.findIndex(e => typeof e === 'string' && e.includes('WHERE "documentVersionId"')));
});
for (const [name, options, error] of [
  ['different content', { different: true }, /different content/],
  ['referenced copy', { referenced: true }, /existing references/],
  ['unknown references', { unsupported: true }, /Compound version references/],
]) test(`refuses archival for ${name}`, async () => {
  const f = archiveFixture(options); await assert.rejects(archiveIdenticalDuplicates(f.tx), error);
  assert.ok(!f.events.some(e => e.sql?.startsWith('INSERT') || e.sql?.startsWith('DELETE')));
});
test('failed archival verification aborts the transaction callback', async () => {
  const f = archiveFixture({ deleted: 0 }); await assert.rejects(archiveIdenticalDuplicates(f.tx), /Archival verification failed/);
});

function deployFixture({ failure = null, checksumWrong = false, exit = 0, duplicates = 0, fresh = false } = {}) {
  const events = [];
  const checksum = createHash('sha256').update(fs.readFileSync(`prisma/migrations/${MIGRATION}/migration.sql`)).digest('hex');
  const index = [{ indisunique: true, indisvalid: true, indisready: true, indimmediate: true, unfiltered: true, plain: true, columns: ['documentId', 'versionNumber'] }];
  const db = {
    $queryRawUnsafe: async sql => sql.includes('AS name') ? [{ name: fresh ? null : '_prisma_migrations' }]
      : sql.includes('_prisma_migrations') ? failure ? [{ migration_name: failure, checksum: checksumWrong ? 'wrong' : checksum, finished_at: null, rolled_back_at: null }] : []
      : sql.includes('duplicates') ? [{ count: duplicates }] : index,
    $transaction: async fn => { events.push('transaction'); await fn({ $executeRawUnsafe: async () => 1, $queryRawUnsafe: db.$queryRawUnsafe }); events.push('commit'); },
  };
  const run = async args => { events.push(args.join(' ')); if (args[1] === 'deploy' && failure && events.filter(e => e === 'migrate deploy').length === 1) return { code: 1, recoveryEligible: true }; return exit; };
  return { db, run, events };
}
test('normal deploy has no recovery writes', async () => {
  const f = deployFixture(); await deploy(f.db, f.run, false); assert.deepEqual(f.events, ['migrate deploy']);
});
test('only exact known prerequisite is resolved after verification then deployed', async () => {
  const f = deployFixture({ failure: MIGRATION }); await deploy(f.db, f.run, false);
  assert.deepEqual(f.events, ['migrate deploy', 'transaction', 'commit', `migrate resolve --applied ${MIGRATION}`, 'migrate deploy']);
});
test('unknown failed migrations are never resolved', async () => {
  const f = deployFixture({ failure: 'unrelated' }); await assert.rejects(deploy(f.db, f.run, true), /unrelated migration/); assert.deepEqual(f.events, ['migrate deploy']);
});
test('changed migration history is never automatically resolved', async () => {
  const f = deployFixture({ failure: MIGRATION, checksumWrong: true }); await assert.rejects(deploy(f.db, f.run, true), /checksum differs/); assert.deepEqual(f.events, ['migrate deploy']);
});
test('normal deployment errors are not silently ignored or retried forever', async () => {
  const f = deployFixture({ exit: 1 }); await assert.rejects(deploy(f.db, f.run, false), /Prisma migrations failed/); assert.deepEqual(f.events, ['migrate deploy']);
});
test('fresh database without Prisma history goes straight to standard deploy', async () => {
  const f = deployFixture({ fresh: true }); await deploy(f.db, f.run, false); assert.deepEqual(f.events, ['migrate deploy']);
});
test('duplicate repair remains explicitly opt-in', async () => {
  const f = deployFixture({ failure: MIGRATION, duplicates: 1 }); await assert.rejects(deploy(f.db, f.run, false), /Duplicate document\/version/); assert.deepEqual(f.events, ['migrate deploy']);
});
test('a failed migration resolution prevents API migration deployment', async () => {
  const f = deployFixture({ failure: MIGRATION, exit: 1 }); await assert.rejects(deploy(f.db, f.run, false), /could not be recorded/);
  assert.equal(f.events.filter(e => e === 'migrate deploy').length, 1);
});
test('a first-time known failure is recovered once and retried once', async () => {
  const before = deployFixture(); const after = deployFixture({ failure: MIGRATION }); let failed = false;
  const db = { $queryRawUnsafe: sql => (failed ? after.db : before.db).$queryRawUnsafe(sql), $transaction: after.db.$transaction };
  const calls = [];
  const run = async args => { calls.push(args.join(' ')); if (args[1] === 'deploy' && !failed) { failed = true; return { code: 1, recoveryEligible: true }; } return 0; };
  await deploy(db, run, false);
  assert.deepEqual(calls, ['migrate deploy', `migrate resolve --applied ${MIGRATION}`, 'migrate deploy']);
});
