'use strict';

/** Fail closed before any Prisma initialization or destructive seed operation. */
function assertSafeSeedEnvironment(env) {
  if (!['development', 'test'].includes(env.NODE_ENV)) {
    throw new Error('Seed refused: NODE_ENV must explicitly be development or test.');
  }
  if (env.CI || env.RENDER || env.RENDER_SERVICE_ID || env.VERCEL || env.RAILWAY_ENVIRONMENT) {
    throw new Error('Seed refused: hosted and CI environments are prohibited.');
  }
  let url;
  try { url = new URL(env.DATABASE_URL); }
  catch { throw new Error('Seed refused: a valid local DATABASE_URL is required.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)
      || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Seed refused: only a loopback PostgreSQL target is allowed.');
  }
  // Reject connection overrides that could redirect a nominally local URL.
  const allowed = new Set(['schema', 'connection_limit', 'connect_timeout', 'pool_timeout']);
  if ([...url.searchParams.keys()].some(key => !allowed.has(key))) {
    throw new Error('Seed refused: unapproved connection parameters.');
  }
  const database = url.pathname.slice(1);
  if (!/^lexdraft_seed(?:_[a-z0-9]+)*$/.test(database)) {
    throw new Error('Seed refused: use a dedicated disposable lexdraft_seed database.');
  }
  if (env.ALLOW_DESTRUCTIVE_SEED !== 'I_UNDERSTAND_THIS_DELETES_ALL_DATA'
      || env.SEED_DATABASE_CONFIRM !== database) {
    throw new Error('Seed refused: explicit destructive-seed consent and exact database confirmation are required.');
  }
}

module.exports = { assertSafeSeedEnvironment };
