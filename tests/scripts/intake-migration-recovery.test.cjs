const { test } = require('node:test');
const assert = require('node:assert/strict');
const { recover, validIndex } = require('../../server/scripts/recover-intake-prerequisite.cjs');
const valid = { indisunique: true, indisvalid: true, indisready: true, indimmediate: true, unfiltered: true, plain: true, columns: ['documentId', 'versionNumber'] };
function fixture({ duplicates = 0, failed = true, index = [valid], sqlError, lockedDuplicates = 0 } = {}) {
  const events = [];
  const tx = {
    $queryRawUnsafe: async sql => sql.includes('duplicate') ? [{ count: lockedDuplicates }] : index,
    $executeRawUnsafe: async sql => { events.push(sql); if (sql.startsWith('CREATE') && sqlError) throw sqlError; },
  };
  const db = {
    $queryRawUnsafe: async sql => sql.includes('_prisma_migrations') ? [{ finished_at: failed ? null : new Date(), rolled_back_at: null }] : sql.includes('duplicate') ? [{ count: duplicates }] : index,
    $transaction: async fn => { events.push('transaction'); await fn(tx); events.push('commit'); },
  };
  const resolve = async () => events.push('resolve');
  return { db, events, resolve };
}
test('inspection is read-only', async () => {
  const f = fixture(); await recover(f.db, false, f.resolve); assert.deepEqual(f.events, []);
});
test('duplicates prevent schema changes and migration resolution', async () => {
  const f = fixture({ duplicates: 2 }); await assert.rejects(recover(f.db, true, f.resolve), /Duplicate/); assert.deepEqual(f.events, []);
});
test('only failed prerequisites can be repaired', async () => {
  const f = fixture({ failed: false }); await assert.rejects(recover(f.db, true, f.resolve), /No unresolved failure/); assert.deepEqual(f.events, []);
});
test('resolution follows committed and verified index creation', async () => {
  const f = fixture(); await recover(f.db, true, f.resolve); assert.deepEqual(f.events.slice(-2), ['commit', 'resolve']);
});
test('malformed existing index cannot be recorded as applied', async () => {
  const f = fixture({ index: [{ ...valid, indisvalid: false }] }); await assert.rejects(recover(f.db, true, f.resolve), /does not match/); assert.ok(!f.events.includes('resolve')); assert.ok(!f.events.includes('commit'));
});
test('the original SQL failure propagates without resolving', async () => {
  const original = new Error('permission denied for relation DocumentVersion');
  const f = fixture({ sqlError: original }); await assert.rejects(recover(f.db, true, f.resolve), error => error === original); assert.ok(!f.events.includes('resolve'));
});
test('duplicates are checked again under the write-blocking lock', async () => {
  const f = fixture({ lockedDuplicates: 1 }); await assert.rejects(recover(f.db, true, f.resolve), /appeared/); assert.ok(!f.events.some(e => e.startsWith('CREATE'))); assert.ok(!f.events.includes('resolve'));
});
test('unique but partial, expression, reordered or incomplete indexes are rejected', () => {
  assert.ok(validIndex([valid]));
  for (const patch of [{ unfiltered: false }, { plain: false }, { columns: ['versionNumber', 'documentId'] }, { columns: ['documentId'] }]) assert.equal(validIndex([{ ...valid, ...patch }]), false);
});
