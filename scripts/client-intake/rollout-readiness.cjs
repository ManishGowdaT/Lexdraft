/* Offline release gate. Does not load env, connect to a database, migrate or deploy. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const migrations = [
  'server/prisma/migrations/20261020140000_intake_document_version_prerequisite/migration.sql',
  'server/prisma/migrations/20261020150000_client_intake_versions/migration.sql',
  'server/prisma/migrations/20261021010000_intake_prefill_paths/migration.sql',
];
const gates = [
  'targetVerified', 'backupRestore', 'stagingMigrations', 'legacyBaselineReview',
  'oldAndNewRecordCompatibility', 'clientDraftAndCorrection', 'partnerSelfHandling',
  'assignedLawyerHandling', 'tenantAndRoleIsolation', 'concurrentSaveAndRetry',
  'persistedPreviewPdfDocx', 'containerFontsAndExports', 'rejectionReworkSigning',
  'pilotScopeEnforced', 'privacySafeMonitoring', 'rollbackDrill', 'supportHandoff',
];
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
function localFile(relative) {
  if (!nonempty(relative) || path.isAbsolute(relative)) throw Error('LOCAL_PATH_REQUIRED');
  const resolved = fs.realpathSync(path.resolve(root, relative));
  const rel = path.relative(fs.realpathSync(root), resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.statSync(resolved).isFile()) throw Error('OUTSIDE_WORKSPACE');
  if (/(^|[\\/])\.env(?:\.|$)/i.test(rel) || /(^|[\\/])\.git([\\/]|$)/i.test(rel)) throw Error('RESTRICTED_FILE');
  return resolved;
}
function main() {
  const args = process.argv.slice(2);
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const pins = Object.fromEntries(migrations.map(file => [file, hash(localFile(file))]));
  if (args.length !== 2 || !['--init', '--manifest'].includes(args[0])) throw Error('Use --init <new-local-json> or --manifest <local-json>');
  if (args[0] === '--init') {
    const destination = path.resolve(root, args[1]);
    const parent = fs.realpathSync(path.dirname(destination));
    const rel = path.relative(fs.realpathSync(root), parent);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw Error('OUTSIDE_WORKSPACE');
    const manifest = {
      schemaVersion: 1, releaseCommit: commit, environment: 'staging', deploymentRef: '',
      operationalOwnerId: '', flags: { clientRequestsEnabled: false, clientIntakeEnabled: false },
      pilot: { organizationId: '', templateIds: [], partnerUserIds: [] }, migrations: pins,
      gates: Object.fromEntries(gates.map(name => [name, { passed: false, evidenceFile: '', sha256: '', reviewerId: '', reviewedAt: '' }])),
    };
    fs.writeFileSync(destination, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
    console.log('Created unapproved readiness manifest. No environment or database was accessed.');
    return;
  }
  const manifestFile = localFile(args[1]);
  if (fs.statSync(manifestFile).size > 1024 * 1024) throw Error('MANIFEST_TOO_LARGE');
  const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const failures = [];
  const dirtyCode = execFileSync('git', ['status', '--porcelain', '--untracked-files=all', '--', 'server', 'src', 'shared', 'scripts', 'package.json', 'package-lock.json'], { cwd: root, encoding: 'utf8' }).trim();
  if (dirtyCode) failures.push('UNCOMMITTED_RELEASE_CODE');
  if (m.schemaVersion !== 1) failures.push('SCHEMA_VERSION');
  if (m.releaseCommit !== commit) failures.push('RELEASE_COMMIT_MISMATCH');
  if (!['staging', 'production'].includes(m.environment) || !nonempty(m.deploymentRef) || !nonempty(m.operationalOwnerId)) failures.push('TARGET_OR_OWNER_MISSING');
  // This gate prepares a disabled deployment; enabling is a separate operator action.
  if (m.flags?.clientIntakeEnabled !== false || typeof m.flags?.clientRequestsEnabled !== 'boolean') failures.push('INTAKE_MUST_REMAIN_DISABLED');
  if (!nonempty(m.pilot?.organizationId) || !Array.isArray(m.pilot?.templateIds) || !m.pilot.templateIds.length || !m.pilot.templateIds.every(nonempty)
    || !Array.isArray(m.pilot?.partnerUserIds) || !m.pilot.partnerUserIds.length || !m.pilot.partnerUserIds.every(nonempty)) failures.push('PILOT_SCOPE_MISSING');
  for (const file of migrations) if (m.migrations?.[file] !== pins[file]) failures.push('MIGRATION_PIN_MISMATCH:' + path.basename(path.dirname(file)));
  for (const name of gates) {
    const g = m.gates?.[name];
    if (g?.passed !== true || !nonempty(g.reviewerId) || !nonempty(g.reviewedAt) || !Number.isFinite(Date.parse(g.reviewedAt)) || Date.parse(g.reviewedAt) > Date.now()) {
      failures.push('GATE_PENDING:' + name); continue;
    }
    try {
      if (!/^[a-f0-9]{64}$/i.test(g.sha256) || hash(localFile(g.evidenceFile)) !== g.sha256) throw Error('EVIDENCE_MISMATCH');
    } catch { failures.push('EVIDENCE_INVALID:' + name); }
  }
  console.log(JSON.stringify({ status: failures.length ? 'BLOCKED' : 'READY_FOR_OPERATOR_REVIEW', failures,
    note: 'Offline attestations only; never authorizes deployment or proves staging behavior. No secrets or submitted answers are read.' }, null, 2));
  if (failures.length) process.exitCode = 1;
}
try { main(); } catch { console.error('Readiness check failed. Check arguments, local paths and JSON format. No deployment was performed.'); process.exitCode = 1; }
