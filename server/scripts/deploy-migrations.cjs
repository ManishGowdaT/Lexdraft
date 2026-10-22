const path = require('path');
const fs = require('fs');
const { createHash } = require('crypto');
const { recover, MIGRATION } = require('./recover-intake-prerequisite.cjs');
const exitCode = result => typeof result === 'number' ? result : result.code;

async function recoverKnownFailure(db, run, archiveDuplicates) {
  const tables = await db.$queryRawUnsafe(`SELECT to_regclass('public._prisma_migrations')::text AS name`);
  if (!tables[0].name) return false;
  const failures = await db.$queryRawUnsafe(`SELECT migration_name, checksum FROM public._prisma_migrations
    WHERE finished_at IS NULL AND rolled_back_at IS NULL`);
  if (!failures.length) return false;
  if (failures.some(row => row.migration_name !== MIGRATION)) {
    throw new Error('An unrelated migration is unresolved. Automatic recovery refused; inspect that migration separately.');
  }
  const sql = fs.readFileSync(path.resolve('prisma/migrations', MIGRATION, 'migration.sql'));
  const checksum = createHash('sha256').update(sql).digest('hex');
  if (failures.some(row => row.checksum !== checksum)) throw new Error('Prerequisite migration checksum differs from failed history. Automatic recovery refused.');
  console.log('Recovering the verified intake unique-index prerequisite before normal migration deployment.');
  await recover(db, true, async name => {
    const result = await run(['migrate', 'resolve', '--applied', name]);
    if (exitCode(result) !== 0) throw new Error('Verified prerequisite could not be recorded. Migration startup stopped.');
  }, { archiveDuplicates });
  return true;
}

async function deploy(db, run, archiveDuplicates) {
  // Let Prisma obtain its own migration lock first. A lock timeout or network
  // error must never be mistaken for a failed migration that we can recover.
  const result = await run(['migrate', 'deploy']);
  if (exitCode(result) === 0) return;
  // One bounded recovery after P3009 or our own first-time prerequisite failure.
  if (result.recoveryEligible && await recoverKnownFailure(db, run, archiveDuplicates)) {
    if (exitCode(await run(['migrate', 'deploy'])) === 0) return;
  }
  throw new Error('Prisma migrations failed. Readiness remains closed; no unrelated migration was skipped.');
}

async function main() {
  require('dotenv').config();
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const mode = process.env.INTAKE_PREREQUISITE_RECOVERY;
  if (mode && mode !== 'archive-identical-unreferenced') throw new Error('Unsupported INTAKE_PREREQUISITE_RECOVERY setting.');
  // Never fall back to PRODUCTION_DATABASE_URL: local development must stay local.
  const url = new URL(process.env.DATABASE_URL);
  if ((url.searchParams.get('schema') || 'public') !== 'public') throw new Error('Migration recovery supports the public schema only.');
  const { PrismaClient } = require('@prisma/client');
  const db = new PrismaClient();
  const run = args => new Promise((resolve, reject) => {
    const { spawn } = require('child_process');
    const child = spawn(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), ...args], { env: process.env, stdio: ['inherit', 'pipe', 'pipe'] });
    let output = '';
    const forward = stream => chunk => { stream.write(chunk); output = (output + chunk.toString()).slice(-65536); };
    child.stdout.on('data', forward(process.stdout)); child.stderr.on('data', forward(process.stderr));
    const stop = signal => child.kill(signal);
    const term = () => stop('SIGTERM'), interrupt = () => stop('SIGINT');
    process.once('SIGTERM', term); process.once('SIGINT', interrupt);
    const cleanup = () => { process.removeListener('SIGTERM', term); process.removeListener('SIGINT', interrupt); };
    child.once('error', error => { cleanup(); reject(error); });
    child.once('close', (code, signal) => {
      cleanup();
      if (signal) return reject(new Error(`Migration process terminated by ${signal}`));
      resolve({ code: code ?? 1, recoveryEligible: /\bP3009\b/.test(output) || output.includes('Applying migration `' + MIGRATION + '`') });
    });
  });
  try { await deploy(db, run, mode === 'archive-identical-unreferenced'); }
  finally { await db.$disconnect(); }
}

module.exports = { deploy, recoverKnownFailure };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
