import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  clientRequest: { findUnique: vi.fn(), create: vi.fn() },
  legalTemplate: { findFirst: vi.fn() },
  clientServiceOffering: { findFirst: vi.fn() },
  user: { findMany: vi.fn() },
  notification: { createMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock('../../server/src/lib/prisma', () => ({ prisma: db }));
vi.mock('../../server/src/config/env', () => ({ env: { NODE_ENV: 'test', CLIENT_SIGNUP_ORGANIZATION_ID: 'receiving-org' } }));
vi.mock('../../server/src/services/email.service', () => ({ sendTaskAssignedEmail: vi.fn() }));
vi.mock('../../server/src/services/client-workspace-security.service', () => ({ clientWorkspaceUrl: vi.fn(), hashCapability: vi.fn() }));

import { submitRequest } from '../../server/src/services/client-requests.service';
import { submitClientRequestSchema } from '../../server/src/schemas/client-requests.schemas';

const actor = { userId: 'client-account', organizationId: 'receiving-org', name: 'Avery Client', email: 'avery@example.test' };
const input = () => submitClientRequestSchema.parse({
  catalogTemplateId: 'supported-template',
  idempotencyKey: '2417ea07-4985-4113-acef-95d8c6ded5d7',
  contactPhone: '+91 98765 43210', answers: {},
});
const template = (fields: unknown) => ({ id: 'supported-template', clientTitle: 'Trust Deed', clientDescription: 'Prepare a trust deed.', clientCategory: 'General', clientIntakeVersion: 1, clientIntakeFields: fields });

describe('authenticated catalogue request submission service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.clientRequest.findUnique.mockResolvedValue(null);
    db.legalTemplate.findFirst.mockResolvedValue(template(null));
    db.clientRequest.create.mockImplementation(async ({ data }) => ({ id: 'request-id', status: 'SUBMITTED', ...data }));
    db.user.findMany.mockResolvedValue([{ id: 'partner-id' }]);
    db.notification.createMany.mockResolvedValue({ count: 1 });
    db.$transaction.mockImplementation(async callback => callback(db));
  });

  it.each([null, undefined, []])('submits a contact-only request when optional intake is %j', async fields => {
    db.legalTemplate.findFirst.mockResolvedValue(template(fields));
    const result = await submitRequest(actor, input());
    expect(result).toMatchObject({ id: 'request-id', fields: [], answers: {}, serviceTitle: 'Trust Deed' });
    expect(db.clientRequest.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      requesterUserId: actor.userId, organizationId: actor.organizationId,
      contactName: actor.name, contactEmail: actor.email, contactPhone: '+919876543210',
      catalogTemplateId: 'supported-template', intakeSnapshot: [], answers: {},
    }) });
    expect(db.legalTemplate.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({
      organizationId: actor.organizationId, status: 'active', clientCatalogVisibility: 'PUBLIC',
    }) }));
    expect(db.user.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: actor.organizationId, role: 'BOSS' }) }));
    expect(db.notification.createMany).toHaveBeenCalledWith({ data: [expect.objectContaining({ userId: 'partner-id', linkId: 'request-id' })] });
  });

  it('preserves configured intake while deferring legal questions on initial submission', async () => {
    const fields = [{ id: 'company', label: 'Company name', type: 'text', required: true, options: [] }];
    db.legalTemplate.findFirst.mockResolvedValue(template(fields));
    await submitRequest(actor, input());
    expect(db.clientRequest.create).toHaveBeenCalledWith({ data: expect.objectContaining({ intakeSnapshot: fields, answers: {} }) });
  });

  it('rejects malformed non-null configuration without writing a request', async () => {
    db.legalTemplate.findFirst.mockResolvedValue(template({ invalid: true }));
    await expect(submitRequest(actor, input())).rejects.toMatchObject({ statusCode: 503 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rejects unknown answers rather than accepting unrestricted intake data', async () => {
    await expect(submitRequest(actor, { ...input(), answers: { privateClause: 'value' } })).rejects.toMatchObject({ statusCode: 422 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a template unavailable in the authenticated tenant', async () => {
    db.legalTemplate.findFirst.mockResolvedValue(null);
    await expect(submitRequest(actor, input())).rejects.toMatchObject({ statusCode: 404 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('returns the existing account-owned request on retry without duplicate notifications', async () => {
    db.clientRequest.findUnique.mockResolvedValue({
      id: 'request-id', status: 'SUBMITTED', organizationId: actor.organizationId,
      catalogTemplateId: 'supported-template', contactPhone: '+919876543210', intakeSnapshot: [], answers: {},
    });
    expect(await submitRequest(actor, input())).toMatchObject({ id: 'request-id' });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.notification.createMany).not.toHaveBeenCalled();
  });

  it('rejects reuse of an idempotency key for a different selected document', async () => {
    db.clientRequest.findUnique.mockResolvedValue({
      id: 'request-id', organizationId: actor.organizationId, catalogTemplateId: 'another-template',
      contactPhone: '+919876543210', intakeSnapshot: [], answers: {},
    });
    await expect(submitRequest(actor, input())).rejects.toMatchObject({ statusCode: 409 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('resolves a concurrent unique-key collision to the same existing request', async () => {
    const existing = {
      id: 'request-id', organizationId: actor.organizationId, catalogTemplateId: 'supported-template',
      contactPhone: '+919876543210', intakeSnapshot: [], answers: {},
    };
    db.clientRequest.findUnique.mockResolvedValueOnce(null).mockResolvedValue(existing);
    db.clientRequest.create.mockRejectedValue({ code: 'P2002' });
    expect(await submitRequest(actor, input())).toMatchObject({ id: 'request-id' });
    expect(db.notification.createMany).not.toHaveBeenCalled();
  });

  it('propagates a transaction failure instead of reporting a successful submission', async () => {
    const failure = new Error('Notification persistence failed');
    db.notification.createMany.mockRejectedValue(failure);
    await expect(submitRequest(actor, input())).rejects.toBe(failure);
  });
});
