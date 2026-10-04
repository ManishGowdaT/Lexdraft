import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';

export const clientWorkspaceUrl = (path = '/client') => `${(env.FRONTEND_URL || env.ALLOWED_ORIGIN.split(',')[0]).replace(/\/+$/, '')}${path}`;
export const hashCapability = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export async function assertClientMatter(userId: string, organizationId: string, matterId: string) {
  const grant = await prisma.clientMatterAccess.findFirst({
    where: { userId, organizationId, matterId, revokedAt: null,
      user: { role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null } },
      matter: { client: { organizationId, accessGrants: { some: { userId, organizationId, revokedAt: null } } } } },
    include: { matter: { select: { id: true, clientId: true } }, user: { select: { authVersion: true } } }
  });
  if (!grant) throw new AppError('Matter not found or access is no longer active.', 404);
  return grant;
}

type Proof = { purpose: 'client-workspace-action'; kind: 'REVIEW' | 'SIGNER'; id: string; userId: string; organizationId: string; authVersion: number; expires: number };
const mac = (payload: string) => crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(`client-workspace-action:${payload}`).digest('hex');

/** Internal adapter only: never return this proof to a browser or email. */
export async function issueClientActionProof(kind: Proof['kind'], id: string, userId: string, organizationId: string) {
  const user = await prisma.user.findFirst({ where: { id: userId, organizationId, role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null } }, select: { authVersion: true } });
  if (!user) throw new AppError('Client account unavailable.', 403);
  const payload = Buffer.from(JSON.stringify({ purpose: 'client-workspace-action', kind, id, userId, organizationId, authVersion: user.authVersion, expires: Date.now() + 120_000 } satisfies Proof)).toString('base64url');
  return `portal.${payload}.${mac(payload)}`;
}

export async function resolveClientActionTokenHash(token: string, kind: Proof['kind'], permission: 'review' | 'pay' = 'review') {
  if (!token.startsWith('portal.')) return hashCapability(token);
  const parts = token.split('.');
  if (parts.length !== 3 || !/^[a-f0-9]{64}$/.test(parts[2])) throw new AppError('Invalid action authorization.', 403);
  const expected = Buffer.from(mac(parts[1]), 'hex');
  if (!crypto.timingSafeEqual(expected, Buffer.from(parts[2], 'hex'))) throw new AppError('Invalid action authorization.', 403);
  let proof: Proof;
  try { proof = JSON.parse(Buffer.from(parts[1], 'base64url').toString()); } catch { throw new AppError('Invalid action authorization.', 403); }
  if (proof.purpose !== 'client-workspace-action' || proof.kind !== kind || !Number.isFinite(proof.expires) || proof.expires <= Date.now()) throw new AppError('Action authorization expired.', 403);
  if (kind === 'REVIEW') {
    const approval = await prisma.clientAgreementApproval.findUnique({ where: { id: proof.id }, include: { document: { select: { matterId: true, clientId: true, organizationId: true } } } });
    if (!approval?.document.matterId || approval.document.organizationId !== proof.organizationId || approval.clientId !== approval.document.clientId) throw new AppError('Review unavailable.', 404);
    const grant = await assertClientMatter(proof.userId, proof.organizationId, approval.document.matterId);
    const release = await prisma.clientDocumentRelease.findFirst({ where: { userId: proof.userId, organizationId: proof.organizationId, approvalId: approval.id, documentId: approval.documentId, documentVersionId: approval.documentVersionId || '', matterId: grant.matter.id, clientId: grant.matter.clientId, revokedAt: null }, select: { canDecide: true } });
    if (grant.user.authVersion !== proof.authVersion || !release || (permission === 'pay' ? !grant.canPay : !release.canDecide || !grant.canDecide)) throw new AppError('You are not authorized for this action.', 403);
    return approval.tokenHash;
  }
  const signer = await prisma.documentSigner.findUnique({ where: { id: proof.id }, include: { signatureRequest: { include: { document: { select: { organizationId: true, matterId: true, clientId: true } } } } } });
  const doc = signer?.signatureRequest.document;
  if (!signer || signer.userId !== proof.userId || signer.signerType !== 'EXISTING_CLIENT' || !doc?.matterId || doc.organizationId !== proof.organizationId || signer.clientId !== doc.clientId || !signer.tokenHash) throw new AppError('Signing invitation unavailable.', 404);
  const grant = await assertClientMatter(proof.userId, proof.organizationId, doc.matterId);
  const release = await prisma.clientDocumentRelease.findFirst({ where: { userId: proof.userId, organizationId: proof.organizationId, documentId: signer.signatureRequest.documentId, documentVersionId: signer.signatureRequest.documentVersionId, clientId: grant.matter.clientId, matterId: grant.matter.id, revokedAt: null }, select: { id: true } });
  if (!release || grant.user.authVersion !== proof.authVersion) throw new AppError('Signing access is no longer active.', 403);
  return signer.tokenHash;
}
