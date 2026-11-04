import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const { assertSafeSeedEnvironment } = createRequire(import.meta.url)('../../server/prisma/seed-safety.cjs');
const safe = {
  NODE_ENV: 'test', DATABASE_URL: 'postgresql://example:example@127.0.0.1:5432/lexdraft_seed_test',
  ALLOW_DESTRUCTIVE_SEED: 'I_UNDERSTAND_THIS_DELETES_ALL_DATA', SEED_DATABASE_CONFIRM: 'lexdraft_seed_test',
};
describe('destructive seed boundary (no database calls)', () => {
  it('accepts only explicitly acknowledged disposable local targets', () => {
    expect(() => assertSafeSeedEnvironment(safe)).not.toThrow();
    expect(() => assertSafeSeedEnvironment({ ...safe, NODE_ENV: 'development' })).not.toThrow();
  });
  it.each([
    { NODE_ENV: 'production' }, { NODE_ENV: undefined }, { CI: 'true' }, { RENDER: 'true' },
    { RENDER_SERVICE_ID: 'service' }, { VERCEL: '1' }, { RAILWAY_ENVIRONMENT: 'test' },
    { DATABASE_URL: undefined }, { DATABASE_URL: 'invalid' },
    { DATABASE_URL: 'postgresql://example:example@db.example.test/lexdraft_seed_test' },
    { DATABASE_URL: 'postgresql://example:example@localhost/postgres' },
    { DATABASE_URL: safe.DATABASE_URL + '?host=db.example.test' },
    { DATABASE_URL: safe.DATABASE_URL + '?options=unsafe' },
    { ALLOW_DESTRUCTIVE_SEED: undefined }, { SEED_DATABASE_CONFIRM: 'other' },
  ])('rejects unsafe or incomplete consent: %j', overrides => {
    expect(() => assertSafeSeedEnvironment({ ...safe, ...overrides })).toThrow(/Seed refused/);
  });
  it('checks the boundary before client initialization and deletion', () => {
    const source = readFileSync('server/prisma/seed.ts', 'utf8');
    expect(source.indexOf('assertSafeSeedEnvironment(process.env)')).toBeLessThan(source.indexOf('new PrismaClient()'));
    expect(source.indexOf('new PrismaClient()')).toBeLessThan(source.indexOf('.deleteMany()'));
  });
});
