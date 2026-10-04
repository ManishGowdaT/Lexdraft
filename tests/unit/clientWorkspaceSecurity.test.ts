import { beforeEach, describe, expect, it, vi } from 'vitest';
const db = vi.hoisted(() => ({ user: { findFirst: vi.fn() }, clientMatterAccess: { findFirst: vi.fn() }, clientDocumentRelease: { findFirst: vi.fn() }, clientAgreementApproval: { findUnique: vi.fn() }, documentSigner: { findUnique: vi.fn() } }));
vi.mock('../../server/src/lib/prisma', () => ({ prisma: db }));
vi.mock('../../server/src/config/env', () => ({ env: { JWT_ACCESS_SECRET: 'unit-test-secret-at-least-thirty-two-characters', FRONTEND_URL: 'https://lexdraft.example', ALLOWED_ORIGIN: 'https://lexdraft.example' } }));
import { issueClientActionProof, resolveClientActionTokenHash, hashCapability } from '../../server/src/services/client-workspace-security.service';

describe('Client workspace action authorization', () => {
  beforeEach(() => {
    vi.resetAllMocks(); db.user.findFirst.mockResolvedValue({ authVersion: 3 });
    db.clientMatterAccess.findFirst.mockResolvedValue({ canDecide: true, canPay: false, matter: { id: 'matter', clientId: 'client' }, user: { authVersion: 3 } });
    db.clientAgreementApproval.findUnique.mockResolvedValue({ id: 'approval', documentId: 'document', clientId: 'client', documentVersionId: 'version-2', tokenHash: 'legacy-hash', document: { matterId: 'matter', clientId: 'client', organizationId: 'org' } });
    db.clientDocumentRelease.findFirst.mockResolvedValue({ id: 'release', canDecide: true });
  });
  it('preserves legacy token hashing without granting portal authority', async () => {
    expect(await resolveClientActionTokenHash('original-token', 'REVIEW')).toBe(hashCapability('original-token'));
    expect(db.clientMatterAccess.findFirst).not.toHaveBeenCalled();
  });
  it('requires the exact account, organization, matter and released version', async () => {
    const proof = await issueClientActionProof('REVIEW', 'approval', 'actor', 'org');
    expect(await resolveClientActionTokenHash(proof, 'REVIEW')).toBe('legacy-hash');
    expect(db.clientDocumentRelease.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: 'actor', organizationId: 'org', documentVersionId: 'version-2', matterId: 'matter', revokedAt: null }) }));
  });
  it('rejects tampering and action-kind substitution', async () => {
    const proof = await issueClientActionProof('REVIEW', 'approval', 'actor', 'org');
    await expect(resolveClientActionTokenHash(proof.slice(0,-1) + (proof.endsWith('0') ? '1' : '0'), 'REVIEW')).rejects.toMatchObject({ statusCode: 403 });
    await expect(resolveClientActionTokenHash(proof, 'SIGNER')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('rejects revoked access, absent releases and changed auth version', async () => {
    const proof = await issueClientActionProof('REVIEW', 'approval', 'actor', 'org');
    db.clientDocumentRelease.findFirst.mockResolvedValue(null);
    await expect(resolveClientActionTokenHash(proof, 'REVIEW')).rejects.toMatchObject({ statusCode: 403 });
    db.clientMatterAccess.findFirst.mockResolvedValue(null);
    await expect(resolveClientActionTokenHash(proof, 'REVIEW')).rejects.toMatchObject({ statusCode: 404 });
    db.clientMatterAccess.findFirst.mockResolvedValue({ canDecide:true,matter:{id:'matter',clientId:'client'},user:{authVersion:4} });
    db.clientDocumentRelease.findFirst.mockResolvedValue({canDecide:true});
    await expect(resolveClientActionTokenHash(proof, 'REVIEW')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('does not infer payment authority from approval authority', async () => {
    const proof = await issueClientActionProof('REVIEW', 'approval', 'actor', 'org');
    await expect(resolveClientActionTokenHash(proof, 'REVIEW', 'pay')).rejects.toMatchObject({ statusCode: 403 });
    db.clientMatterAccess.findFirst.mockResolvedValue({canDecide:false,canPay:true,matter:{id:'matter',clientId:'client'},user:{authVersion:3}});
    db.clientDocumentRelease.findFirst.mockResolvedValue({canDecide:false});
    expect(await resolveClientActionTokenHash(proof,'REVIEW','pay')).toBe('legacy-hash');
    await expect(resolveClientActionTokenHash(proof,'REVIEW')).rejects.toMatchObject({statusCode:403});
  });
  it('rejects a signing invitation assigned to another account', async () => {
    const proof = await issueClientActionProof('SIGNER','signer','actor','org');
    db.documentSigner.findUnique.mockResolvedValue({userId:'different-actor',signerType:'EXISTING_CLIENT',signatureRequest:{document:{matterId:'matter',clientId:'client',organizationId:'org'}}});
    await expect(resolveClientActionTokenHash(proof,'SIGNER')).rejects.toMatchObject({statusCode:404});
  });
});
