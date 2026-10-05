import { describe, expect, it } from 'vitest';
import { getSafeReturnTo } from '../../src/routing';
describe('Client email destinations', () => {
  it('preserves protected case, release, signer and claim destinations through login', () => {
    for (const path of ['/client/matters/matter-1','/client/documents/release-1','/client/signatures/signer-1',`/client/claim/${'a'.repeat(64)}`]) expect(getSafeReturnTo(path)).toBe(path);
  });
  it('rejects external, malformed and traversal destinations', () => {
    for (const path of ['https://evil.example/client','//evil.example/client','/client/claim/no-token','/client/signatures/a%2Fb','/client/documents/../admin']) expect(getSafeReturnTo(path)).toBeNull();
  });
});
