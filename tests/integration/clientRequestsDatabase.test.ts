import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';

vi.mock('../../server/src/services/email.service', async importOriginal => {
  const actual = await importOriginal<typeof import('../../server/src/services/email.service')>();
  return { ...actual, sendTaskAssignedEmail: vi.fn().mockResolvedValue({ success: true }) };
});

const enabled = process.env.RUN_CLIENT_REQUESTS_DB_TESTS === 'true';
const suite = describe.skipIf(!enabled)('Phase 4 explicitly selected database integration', () => {
  let server: Server | undefined;
  let baseUrl = '';
  let prisma: any;
  let signAccessToken: any;
  let orgId = '';
  let otherOrgId = '';
  let createdReceivingOrg = false;
  let clientUserId = '';
  let secondClientUserId = '';
  let bossId = '';
  let employeeId = '';
  let otherBossId = '';
  let templateId = '';
  let existingClientId = '';
  let offeringId = '';
  let requestId = '';
  let authTokens: Record<string, string> = {};
  const userIds: string[] = [];
  const requestIds: string[] = [];
  const taskIds: string[] = [];
  const matterIds: string[] = [];
  const clientIds: string[] = [];

  const request = async (path: string, role?: string, method = 'GET', body?: unknown) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { ...(role ? { Authorization: `Bearer ${authTokens[role]}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    return { status: response.status, body: await response.json() };
  };

  beforeAll(async () => {
    const target = process.env.CLIENT_REQUESTS_DB_TEST_TARGET;
    if (target !== 'staging' && target !== 'original') throw new Error('Set CLIENT_REQUESTS_DB_TEST_TARGET explicitly to staging or original.');
    const expectedHost = target === 'original'
      ? 'aws-0-ap-southeast-2.pooler.supabase.com'
      : process.env.STAGING_DATABASE_PROJECT_REF === 'xpygquahozucvstjtlio'
        ? `db.${process.env.STAGING_DATABASE_PROJECT_REF}.supabase.co`
        : '';
    if (!expectedHost) throw new Error('Set STAGING_DATABASE_PROJECT_REF to the verified staging project ref for this run.');
    vi.stubEnv('CLIENT_REQUESTS_ENABLED', 'true');
    const envModule = await import('../../server/src/config/env');
    const databaseHost = new URL(envModule.env.DATABASE_URL).hostname;
    if (databaseHost !== expectedHost) throw new Error('DATABASE_URL does not match the explicitly selected database target.');
    orgId = envModule.env.CLIENT_SIGNUP_ORGANIZATION_ID || '';
    if (!orgId) throw new Error('Set CLIENT_SIGNUP_ORGANIZATION_ID to the dedicated staging receiving organization.');
    ({ prisma } = await import('../../server/src/lib/prisma'));
    ({ signAccessToken } = await import('../../server/src/utils/tokens'));
    await prisma.$connect();

    let receivingOrg = await prisma.organization.findUnique({ where: { id: orgId } });
    if (!receivingOrg) {
      if (target === 'original') throw new Error('Configured original-database receiving organization does not exist; refusing to create one.');
      receivingOrg = await prisma.organization.create({ data: { id: orgId, name: `Temporary Phase 4 staging tenant ${crypto.randomUUID()}`, plan: 'Starter' } });
      createdReceivingOrg = true;
    }

    // Fail early unless every Phase 4 table and required column exists.
    await prisma.$queryRaw`SELECT "intakeVersion" FROM "ClientServiceOffering" LIMIT 0`;
    await prisma.$queryRaw`SELECT "intakeSnapshot", "convertedTaskId" FROM "ClientRequest" LIMIT 0`;
    await prisma.$queryRaw`SELECT "relationshipVerifiedAt" FROM "ClientAccess" LIMIT 0`;
    await prisma.$queryRaw`SELECT "revokedAt" FROM "ClientMatterAccess" LIMIT 0`;

    const suffix = crypto.randomUUID();
    const secondOrg = await prisma.organization.create({ data: { name: `Phase 4 isolation ${suffix}`, plan: 'Starter' } });
    otherOrgId = secondOrg.id;
    const createUser = async (name: string, role: 'BOSS' | 'EMPLOYEE' | 'CLIENT', tenantId: string) => prisma.user.create({ data: { name, email: `${role.toLowerCase()}-${crypto.randomUUID()}@example.invalid`, title: role, role, organizationId: tenantId, passwordHash: 'integration-test-not-a-real-password-hash', accountStatus: 'active', emailVerifiedAt: role === 'CLIENT' ? new Date() : null } });
    const client = await createUser('Phase 4 Client One', 'CLIENT', orgId); clientUserId = client.id;
    const secondClient = await createUser('Phase 4 Client Two', 'CLIENT', orgId); secondClientUserId = secondClient.id;
    const boss = await createUser('Phase 4 Partner', 'BOSS', orgId); bossId = boss.id;
    const employee = await createUser('Phase 4 Lawyer', 'EMPLOYEE', orgId); employeeId = employee.id;
    const otherBoss = await createUser('Other Tenant Partner', 'BOSS', otherOrgId); otherBossId = otherBoss.id;
    const users = [client, secondClient, boss, employee, otherBoss];
    userIds.push(...users.map((user: any) => user.id));
    const roles = ['CLIENT_ONE', 'CLIENT_TWO', 'BOSS', 'EMPLOYEE', 'OTHER_BOSS'];
    for (let i = 0; i < users.length; i++) {
      const authSession = await prisma.authSession.create({ data: { userId: users[i].id, expiresAt: new Date(Date.now() + 60 * 60 * 1000) } });
      authTokens[roles[i]] = signAccessToken({ userId: users[i].id, email: users[i].email, name: users[i].name, role: users[i].role, organizationId: users[i].organizationId, sid: authSession.id, authVersion: users[i].authVersion });
    }
    const template = await prisma.legalTemplate.create({ data: { name: `Test template ${suffix}`, category: 'General', description: 'Test-only template', originalFileName: 'phase4.docx', contentTemplate: 'test', organizationId: orgId, status: 'active' } });
    templateId = template.id;
    const variable = await prisma.templateVariable.create({ data: { templateId, key: `internal_source_${suffix}`, label: 'Applicant name', type: 'text', required: true, options: [] } });
    const existingClient = await prisma.client.create({ data: { name: 'Pre-existing record', contactEmail: client.email, contactPhone: '+15551234567', organizationId: orgId } });
    existingClientId = existingClient.id;
    clientIds.push(existingClientId);

    const { default: app } = await import('../../server/src/app');
    server = app.listen(0);
    await new Promise<void>(resolve => server!.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test API did not bind a TCP port.');
    baseUrl = `http://127.0.0.1:${address.port}`;

    const savedOffering = await request('/api/client-services', 'BOSS', 'POST', {
      templateId, title: 'Basic service request', description: 'A public description approved for staging tests.', category: 'General',
      published: true, confirmPublicRelease: true, fields: [{ variableId: variable.id, label: 'Applicant name', required: true }]
    });
    expect(savedOffering.status).toBe(200);
    offeringId = savedOffering.body.data.offering.id;
  }, 30000);

  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    if (prisma && orgId) {
      await prisma.clientRequest.deleteMany({ where: { id: { in: requestIds } } });
      await prisma.clientMatterAccess.deleteMany({ where: { userId: { in: userIds }, matterId: { in: matterIds } } });
      await prisma.clientAccess.deleteMany({ where: { userId: { in: userIds }, clientId: { in: clientIds } } });
      await prisma.workflowTask.deleteMany({ where: { id: { in: taskIds } } });
      await prisma.activityLog.deleteMany({ where: { entityId: { in: taskIds } } });
      await prisma.matter.deleteMany({ where: { id: { in: matterIds } } });
      await prisma.client.deleteMany({ where: { id: { in: clientIds } } });
      if (offeringId) await prisma.clientServiceOffering.deleteMany({ where: { id: offeringId } });
      if (templateId) await prisma.legalTemplate.deleteMany({ where: { id: templateId } });
      await prisma.authSession.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      if (otherOrgId) await prisma.organization.deleteMany({ where: { id: otherOrgId } });
      if (createdReceivingOrg) await prisma.organization.deleteMany({ where: { id: orgId } });

      const leftovers = await Promise.all([
        prisma.clientRequest.count({ where: { id: { in: requestIds } } }),
        prisma.clientMatterAccess.count({ where: { userId: { in: userIds }, matterId: { in: matterIds } } }),
        prisma.clientAccess.count({ where: { userId: { in: userIds }, clientId: { in: clientIds } } }),
        prisma.workflowTask.count({ where: { id: { in: taskIds } } }),
        prisma.activityLog.count({ where: { entityId: { in: taskIds } } }),
        prisma.matter.count({ where: { id: { in: matterIds } } }),
        prisma.client.count({ where: { id: { in: clientIds } } }),
        prisma.clientServiceOffering.count({ where: { id: offeringId || '__none__' } }),
        prisma.legalTemplate.count({ where: { id: templateId || '__none__' } }),
        prisma.authSession.count({ where: { userId: { in: userIds } } }),
        prisma.user.count({ where: { id: { in: userIds } } }),
      ]);
      expect(leftovers.reduce((sum: number, count: number) => sum + count, 0)).toBe(0);
      if (otherOrgId) expect(await prisma.organization.count({ where: { id: otherOrgId } })).toBe(0);
      if (createdReceivingOrg) expect(await prisma.organization.count({ where: { id: orgId } })).toBe(0);
    }
    await prisma?.$disconnect();
    vi.unstubAllEnvs();
  }, 30000);

  it('publishes only an approved safe catalogue projection', async () => {
    const result = await request('/api/client-services');
    expect(result.status).toBe(200);
    const item = result.body.data.offerings.find((candidate: any) => candidate.id === offeringId);
    expect(item.fields).toEqual([expect.objectContaining({ label: 'Applicant name', required: true })]);
    expect(JSON.stringify(item)).not.toContain('sourceKey');
    expect(JSON.stringify(item)).not.toContain(templateId);
  });

  it('isolates request ownership and blocks Client/Employee access to Partner APIs', async () => {
    const submitted = await request('/api/client/requests', 'CLIENT_ONE', 'POST', { offeringId, idempotencyKey: crypto.randomUUID(), contactPhone: '+15559876543', answers: { [`invalid`]: 'unused' } });
    expect(submitted.status).toBe(422);
    const answerId = (await request('/api/client-services')).body.data.offerings.find((x: any) => x.id === offeringId).fields[0].id;
    const key = crypto.randomUUID();
    const payload = { offeringId, idempotencyKey: key, contactPhone: '+15559876543', answers: { [answerId]: 'Avery Client' } };
    const first = await request('/api/client/requests', 'CLIENT_ONE', 'POST', payload);
    const duplicate = await request('/api/client/requests', 'CLIENT_ONE', 'POST', payload);
    expect(first.status).toBe(201);
    expect(duplicate.body.data.request.id).toBe(first.body.data.request.id);
    requestId = first.body.data.request.id;
    requestIds.push(requestId);
    expect((await request(`/api/client/requests/${requestId}`, 'CLIENT_TWO')).status).toBe(404);
    expect((await request('/api/partner/client-requests', 'CLIENT_ONE')).status).toBe(403);
    expect((await request('/api/partner/client-requests', 'EMPLOYEE')).status).toBe(403);
    expect((await request('/api/client/requests', 'BOSS')).status).toBe(403);
    expect((await request('/api/client/requests', 'EMPLOYEE')).status).toBe(403);
    expect((await request('/api/partner/client-requests', 'OTHER_BOSS')).body.data.requests).toHaveLength(0);
    const partnerInbox = await request('/api/partner/client-requests', 'BOSS');
    expect(partnerInbox.body.data.requests[0].answers).toEqual({ 'Applicant name': 'Avery Client' });
    expect(JSON.stringify(partnerInbox.body)).not.toContain('sourceKey');
    const conflicting = await request('/api/client/requests', 'CLIENT_ONE', 'POST', { ...payload, answers: { [answerId]: 'Different value' } });
    expect(conflicting.status).toBe(409);
  });

  it('preserves staff API behavior and rejects staff-resource access by CLIENT', async () => {
    for (const path of ['/api/tasks', '/api/clients']) {
      expect((await request(path, 'CLIENT_ONE')).status).toBe(403);
      expect((await request(path, 'BOSS')).status).toBe(200);
      expect((await request(path, 'EMPLOYEE')).status).toBe(200);
    }
  }, 30000);

  it('handles Partner information requests, scoped re-submission, and explicit existing-Client grant', async () => {
    const asked = await request(`/api/partner/client-requests/${requestId}`, 'BOSS', 'PATCH', { action: 'needs_information', response: 'Please confirm the applicant name.' });
    expect(asked.status).toBe(200);
    const updated = await request(`/api/client/requests/${requestId}/answers`, 'CLIENT_ONE', 'PATCH', { answers: { [(await request('/api/client-services')).body.data.offerings.find((x: any) => x.id === offeringId).fields[0].id]: 'Avery Confirmed' } });
    expect(updated.status).toBe(200);
    expect(updated.body.data.request.status).toBe('SUBMITTED');
    expect(await prisma.clientAccess.count({ where: { userId: clientUserId, clientId: existingClientId } })).toBe(0);
    const assigned = await request(`/api/partner/client-requests/${requestId}/convert`, 'BOSS', 'POST', { clientId: existingClientId, matterTitle: 'Basic service request', matterCode: `P4-${crypto.randomUUID().slice(0, 8)}`, assigneeId: employeeId, dueDate: new Date(Date.now() + 7 * 86400000).toISOString(), relationshipConfirmed: true });
    expect(assigned.status).toBe(200);
    const repeat = await request(`/api/partner/client-requests/${requestId}/convert`, 'BOSS', 'POST', { clientId: existingClientId, matterTitle: 'Basic service request', matterCode: 'IGNORED-RETRY', assigneeId: employeeId, dueDate: new Date(Date.now() + 7 * 86400000).toISOString(), relationshipConfirmed: true });
    expect(repeat.body.data.taskId).toBe(assigned.body.data.taskId);
    expect(await prisma.clientAccess.count({ where: { userId: clientUserId, clientId: existingClientId, revokedAt: null } })).toBe(1);
    expect(await prisma.clientMatterAccess.count({ where: { userId: clientUserId, matterId: assigned.body.data.matterId, revokedAt: null } })).toBe(1);
    matterIds.push(assigned.body.data.matterId);
    taskIds.push(assigned.body.data.taskId);
    const task = await prisma.workflowTask.findUnique({ where: { id: assigned.body.data.taskId } });
    expect(task.assigneeId).toBe(employeeId);
    expect(task.organizationId).toBe(orgId);
    expect(await prisma.clientRequest.count({ where: { id: requestId, status: 'CONVERTED' } })).toBe(1);
  });

  it('rejects cross-tenant and inactive Lawyer assignments without creating a conversion', async () => {
    const answerId = (await request('/api/client-services')).body.data.offerings.find((x: any) => x.id === offeringId).fields[0].id;
    const submitted = await request('/api/client/requests', 'CLIENT_TWO', 'POST', { offeringId, idempotencyKey: crypto.randomUUID(), contactPhone: '+15550001111', answers: { [answerId]: 'Second Client' } });
    const id = submitted.body.data.request.id;
    requestIds.push(id);
    const foreignLawyer = await prisma.user.create({ data: { name: 'Foreign lawyer', email: `${crypto.randomUUID()}@example.invalid`, title: 'EMPLOYEE', role: 'EMPLOYEE', organizationId: otherOrgId, passwordHash: 'integration-test-not-a-real-password-hash', accountStatus: 'active' } });
    userIds.push(foreignLawyer.id);
    const base = { clientName: 'Second Client', matterTitle: 'Second matter', matterCode: `P4-${crypto.randomUUID().slice(0, 8)}`, dueDate: new Date(Date.now() + 7 * 86400000).toISOString(), relationshipConfirmed: true };
    expect((await request(`/api/partner/client-requests/${id}/convert`, 'BOSS', 'POST', { ...base, assigneeId: foreignLawyer.id })).status).toBe(422);
    const inactiveLawyer = await prisma.user.create({ data: { name: 'Inactive lawyer', email: `${crypto.randomUUID()}@example.invalid`, title: 'EMPLOYEE', role: 'EMPLOYEE', organizationId: orgId, passwordHash: 'integration-test-not-a-real-password-hash', accountStatus: 'suspended' } });
    userIds.push(inactiveLawyer.id);
    expect((await request(`/api/partner/client-requests/${id}/convert`, 'BOSS', 'POST', { ...base, assigneeId: inactiveLawyer.id })).status).toBe(422);
    expect(await prisma.clientRequest.count({ where: { id, status: 'CONVERTED' } })).toBe(0);
  });
});

void suite;
