import { assertTemplateAccess } from './template-access.service';
import crypto from 'crypto';
import { ClientRequestStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { sendTaskAssignedEmail } from './email.service';
import { env } from '../config/env';
import { CLIENT_INTAKE_TYPES, isSafeClientIntake, normalizeCatalogIntakeFields, toPublicClientCatalogItem } from './client-catalog.policy';
import { buildClientRequestTaskHandoff } from './client-request-handoff';
import { clientWorkspaceUrl, hashCapability } from './client-workspace-security.service';
import { validateClientRequestAnswers } from './client-request-validation';
import { pinAcceptedIntake, intakeHash } from './client-intake.service';

type IntakeField = { id: string; label: string; type: string; required: boolean; options: string[]; sourceKey?: string; origin?: 'template_variable' | 'intake_only' };
const publicFields = (value: unknown) => (Array.isArray(value) ? value : []).map((f: any) => ({ id: f.id, label: f.label, type: f.type, required: f.required, options: f.options || [] }));
const safeOffering = (o: any) => ({ id: o.id, intakeTemplateId: o.templateId, title: o.title, description: o.description, category: o.category });
const safeRequest = (r: any) => {
  const fields = r.intakeSnapshot as IntakeField[];
  const values = r.answers as Record<string, unknown>;
  const answers = Object.fromEntries(fields.filter(f => values[f.id] !== undefined).map(f => [f.label, values[f.id]]));
  return { id: r.id, intakeDefinitionId: r.intakeDefinitionId, intakeRevision: r.intakeRevision, status: r.status, serviceTitle: r.serviceTitleSnapshot, fields: publicFields(fields), answers, answersByField: values, partnerResponse: r.partnerResponse, convertedMatterId: r.convertedMatterId, createdAt: r.createdAt, updatedAt: r.updatedAt };
};

const assertSameSubmission = (existing: any, input: any) => {
  const fields = existing.intakeSnapshot as IntakeField[];
  const oldAnswers = existing.answers as Record<string, unknown>;
  const newAnswers = input.answers as Record<string, unknown>;
  const sameAnswers = Object.keys(newAnswers).length === Object.keys(oldAnswers).length && fields.every(f => {
    const oldValue = oldAnswers[f.id]; const newValue = newAnswers[f.id];
    return f.type === 'number' && newValue !== undefined ? Number(oldValue) === Number(newValue) : JSON.stringify(oldValue) === JSON.stringify(newValue);
  });
  const existingTemplateId = existing.catalogTemplateId ?? existing.offering?.templateId;
  const sameSelection = input.catalogTemplateId ? existingTemplateId === input.catalogTemplateId : existing.offeringId === input.offeringId;
  if (existing.organizationId !== input.organizationId || !sameSelection || existing.contactPhone !== input.contactPhone || !sameAnswers) throw new AppError('This submission key was already used for different request data.', 409);
};

export async function listPublishedOfferings() {
  const tenantId = process.env.CLIENT_SIGNUP_ORGANIZATION_ID;
  if (!tenantId) return [];
  const [templates, legacy] = await Promise.all([
    prisma.legalTemplate.findMany({ where: { organizationId: tenantId, status: 'active', clientCatalogVisibility: 'PUBLIC', clientTitle: { not: null }, clientDescription: { not: null }, clientCategory: { not: null } }, select: { id: true, status: true, clientCatalogVisibility: true, clientTitle: true, clientDescription: true, clientCategory: true, clientIntakeVersion: true }, take: 100 }),
    prisma.clientServiceOffering.findMany({ where: { organizationId: tenantId, published: true, template: { status: 'active', clientCatalogVisibility: 'HIDDEN' } }, include: { template: { select: { id: true } } }, orderBy: [{ category: 'asc' }, { title: 'asc' }], take: 100 })
  ]);
  return [...templates.map(toPublicClientCatalogItem).filter(Boolean), ...legacy.map((o: any) => safeOffering(o))].slice(0, 100);
}

const CLIENT_SAFE_TYPES = CLIENT_INTAKE_TYPES;
export async function listPartnerCatalog(organizationId: string) {
  const rows = await prisma.legalTemplate.findMany({ where: { organizationId, status: 'active' }, include: { variables: { select: { id: true, label: true, type: true, options: true, stepOrder: true }, orderBy: { stepOrder: 'asc' }, take: 100 } }, orderBy: [{ category: 'asc' }, { name: 'asc' }], take: 250 });
  return rows.map(t => {
    const storedFields = Array.isArray(t.clientIntakeFields) ? t.clientIntakeFields as any[] : [];
    return {
      id: t.id, name: t.name, status: t.status, visibility: t.clientCatalogVisibility,
      title: t.clientTitle || t.name, description: t.clientDescription || '', category: t.clientCategory || t.category,
      intakeVersion: t.clientIntakeVersion,
      fields: publicFields(storedFields).map((field: any, index: number) => ({ ...field, origin: storedFields[index]?.origin || 'template_variable' })),
      candidates: t.variables.filter(v => CLIENT_SAFE_TYPES.has(v.type)).map(v => ({ id: v.id, label: v.label, type: v.type, options: v.type === 'select' ? v.options : [] }))
    };
  });
}

export async function updatePartnerCatalogItem(organizationId: string, templateId: string, input: any) {
  const template = await prisma.legalTemplate.findFirst({ where: { id: templateId, organizationId, status: 'active' }, include: { variables: true } });
  if (!template) throw new AppError('Active template not found.', 404);
  const data: any = { clientCatalogVisibility: input.visibility, clientTitle: input.title, clientDescription: input.description, clientCategory: input.category };
  let fields = Array.isArray(template.clientIntakeFields) ? template.clientIntakeFields as IntakeField[] : [];
  if (input.fields !== undefined) {
    const vars = new Map(template.variables.filter(v => CLIENT_SAFE_TYPES.has(v.type)).map(v => [v.id, v]));
    fields = input.fields.map((field: any) => {
      if (field.source === 'intake_only') {
        if (!CLIENT_SAFE_TYPES.has(field.type) || (field.type === 'select' && !field.options.length)) throw new AppError('One or more Client intake fields are not supported.', 422);
        return { id: crypto.randomUUID(), label: field.label, type: field.type, required: field.required, options: field.type === 'select' ? field.options : [], origin: 'intake_only' };
      }
      const variable = vars.get(field.variableId);
      if (!variable || (variable.type === 'select' && !variable.options.length)) throw new AppError('One or more selected fields do not belong to this template or are not eligible for Client intake.', 422);
      return { id: variable.id, label: field.label, type: variable.type, required: field.required, options: variable.type === 'select' ? variable.options : [], sourceKey: variable.key, origin: 'template_variable' };
    });
    data.clientIntakeFields = fields as any;
    data.clientIntakeVersion = { increment: 1 };
  }
  const updated = await prisma.legalTemplate.update({ where: { id: template.id }, data });
  return { id: updated.id, visibility: updated.clientCatalogVisibility, title: updated.clientTitle, intakeVersion: updated.clientIntakeVersion, fields: publicFields(fields) };
}

export async function upsertOffering(user: { organizationId: string }, input: any) {
  const template = await prisma.legalTemplate.findFirst({ where: { id: input.templateId, organizationId: user.organizationId, status: 'active' }, include: { variables: true } });
  if (!template) throw new AppError('Active template not found.', 404);
  const vars = new Map(template.variables.map(v => [v.id, v]));
  const fields: IntakeField[] = input.fields.map((f: any) => {
    const v = vars.get(f.variableId);
    if (!v) throw new AppError('One or more selected intake fields do not belong to this template.', 422);
    return { id: crypto.randomUUID(), label: f.label, type: v.type, required: f.required, options: ['select', 'multiselect'].includes(v.type) ? v.options : [], sourceKey: v.key };
  });
  const offering = await prisma.clientServiceOffering.upsert({
    where: { organizationId_templateId: { organizationId: user.organizationId, templateId: template.id } },
    create: { organizationId: user.organizationId, templateId: template.id, title: input.title, description: input.description, category: input.category, published: input.published, intakeFields: fields as any },
    update: { title: input.title, description: input.description, category: input.category, published: input.published, intakeFields: fields as any, intakeVersion: { increment: 1 } }
  });
  return safeOffering(offering);
}

export async function submitRequest(user: { userId: string; organizationId: string; name?: string; email?: string }, input: any) {
  const submission = { ...input, organizationId: user.organizationId };
  const existing = await prisma.clientRequest.findUnique({ where: { requesterUserId_idempotencyKey: { requesterUserId: user.userId, idempotencyKey: input.idempotencyKey } }, include: { offering: { select: { templateId: true } } } });
  if (existing) { assertSameSubmission(existing, submission); return safeRequest(existing); }
  let offering: any = null;
  let template: any = null;
  let title: string; let intakeVersion: number; let intakeFields: any;
  if (input.catalogTemplateId) {
    template = await prisma.legalTemplate.findFirst({ where: { id: input.catalogTemplateId, organizationId: user.organizationId, status: 'active', clientCatalogVisibility: 'PUBLIC', clientTitle: { not: null }, clientDescription: { not: null }, clientCategory: { not: null } }, select: { id: true, clientTitle: true, clientIntakeVersion: true, clientIntakeFields: true } });
    if (!template) throw new AppError('Service is unavailable.', 404);
    title = template.clientTitle!; intakeVersion = template.clientIntakeVersion; intakeFields = normalizeCatalogIntakeFields(template.clientIntakeFields);
  } else {
    offering = await prisma.clientServiceOffering.findFirst({ where: { id: input.offeringId, organizationId: user.organizationId, published: true, template: { status: 'active', clientCatalogVisibility: 'HIDDEN' } }, include: { template: { select: { id: true } } } });
    if (!offering || !isSafeClientIntake(offering.intakeFields)) throw new AppError('Service is unavailable.', 404);
    template = offering.template; title = offering.title; intakeVersion = offering.intakeVersion; intakeFields = offering.intakeFields;
  }
  const definitions = (intakeFields as unknown as IntakeField[]);
  if (env.CLIENT_INTAKE_ENABLED === 'true' && await prisma.clientIntakeConfiguration.findFirst({ where: { organizationId: user.organizationId, templateId: template.id, publishedDefinitionId: { not: null } }, select: { id: true } })) throw new AppError('Complete the published agreement intake form before submitting this request.', 409);
  if (!isSafeClientIntake(definitions, Boolean(input.catalogTemplateId))) throw new AppError('Service intake is not configured.', 503);
  const sanitizedAnswers = validateClientRequestAnswers(definitions, input.answers, false);
  try {
    const row = await prisma.$transaction(async tx => {
      const row = await tx.clientRequest.create({ data: { requesterUserId: user.userId, organizationId: user.organizationId, offeringId: offering?.id ?? null, catalogTemplateId: template.id, idempotencyKey: input.idempotencyKey, serviceTitleSnapshot: title, intakeVersionSnapshot: intakeVersion, intakeSnapshot: definitions as any, answers: sanitizedAnswers as any, contactName: user.name || '', contactEmail: user.email || '', contactPhone: input.contactPhone } });
      if (env.CLIENT_INTAKE_ENABLED === 'true') {
        await tx.clientIntakeSubmission.create({ data: { requestId: row.id, organizationId: user.organizationId, revision: 1, answers: sanitizedAnswers as any, answersHash: intakeHash(sanitizedAnswers), createdById: user.userId } });
        await tx.clientRequest.update({ where: { id: row.id }, data: { intakeRevision: 1 } });
      }
      const partners = await tx.user.findMany({where:{organizationId:user.organizationId,role:'BOSS',accountStatus:'active'},select:{id:true}});
      if(partners.length) await tx.notification.createMany({data:partners.map(partner => ({userId:partner.id,title:'New Client document request',message:`${user.name || 'Client'} requested ${title}. Open Client Requests to review.`,type:'client_request',linkId:row.id}))});
      return row;
    });
    return safeRequest(row);
  } catch (error: any) {
    if (error?.code === 'P2002') {
      const duplicate = await prisma.clientRequest.findUnique({ where: { requesterUserId_idempotencyKey: { requesterUserId: user.userId, idempotencyKey: input.idempotencyKey } } });
      if (duplicate) { const withOffering = await prisma.clientRequest.findUnique({ where: { id: duplicate.id }, include: { offering: { select: { templateId: true } } } }); assertSameSubmission(withOffering, submission); return safeRequest(duplicate); }
    }
    throw error;
  }
}

/** Public requests have no authenticated requester. The receiving organization
 * is read only from trusted server configuration, never from request JSON. */
export async function submitPublicRequest(input: any) {
  const organizationId = env.CLIENT_SIGNUP_ORGANIZATION_ID;
  if (!organizationId) throw new AppError('Public document requests are temporarily unavailable.', 503);

  const previous = await prisma.clientRequest.findUnique({ where: { publicSubmissionKey: input.idempotencyKey }, select: { id: true, organizationId: true } });
  if (previous) {
    if (previous.organizationId !== organizationId) throw new AppError('This request could not be submitted. Please try again.', 409);
    return { id: previous.id, reference: `LD-${previous.id.toUpperCase()}` };
  }

  let templateId: string;
  let title: string;
  let intakeVersion = 1;
  if (input.catalogTemplateId) {
    const template = await prisma.legalTemplate.findFirst({
      where: { id: input.catalogTemplateId, organizationId, status: 'active', clientCatalogVisibility: 'PUBLIC', clientTitle: { not: null }, clientDescription: { not: null }, clientCategory: { not: null } },
      select: { id: true, clientTitle: true, clientIntakeVersion: true, clientCatalogVisibility: true, clientDescription: true, clientCategory: true }
    });
    if (!template || !template.clientTitle || !template.clientDescription || !template.clientCategory) throw new AppError('The selected document is unavailable.', 404);
    templateId = template.id;
    title = template.clientTitle;
    intakeVersion = template.clientIntakeVersion;
  } else {
    const offering = await prisma.clientServiceOffering.findFirst({
      where: { id: input.offeringId, organizationId, published: true, template: { status: 'active', clientCatalogVisibility: 'HIDDEN' } },
      include: { template: { select: { id: true } } }
    });
    if (!offering) throw new AppError('The selected document is unavailable.', 404);
    templateId = offering.template.id;
    title = offering.title;
    intakeVersion = offering.intakeVersion;
  }

  try {
    const created = await prisma.$transaction(async tx => {
      const request = await tx.clientRequest.create({ data: {
        requesterUserId: null,
        organizationId,
        offeringId: input.offeringId ?? null,
        catalogTemplateId: templateId,
        idempotencyKey: input.idempotencyKey,
        publicSubmissionKey: input.idempotencyKey,
        serviceTitleSnapshot: title,
        intakeVersionSnapshot: intakeVersion,
        intakeSnapshot: [],
        answers: {},
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone
      }, select: { id: true, status: true } });
      const partners = await tx.user.findMany({ where: { organizationId, role: 'BOSS', accountStatus: 'active' }, select: { id: true } });
      if (partners.length) await tx.notification.createMany({ data: partners.map(partner => ({
        userId: partner.id,
        title: 'New Client document request',
        message: `${input.contactName} requested ${title}. Open Client Requests to review the contact details.`,
        type: 'client_request',
        linkId: request.id
      })) });
      return request;
    }, { isolationLevel: 'Serializable', maxWait: 5_000, timeout: 15_000 });
    return { id: created.id, reference: `LD-${created.id.toUpperCase()}` };
  } catch (error: any) {
    if (error?.code === 'P2002') {
      const duplicate = await prisma.clientRequest.findUnique({ where: { publicSubmissionKey: input.idempotencyKey }, select: { id: true, organizationId: true } });
      if (duplicate?.organizationId === organizationId) return { id: duplicate.id, reference: `LD-${duplicate.id.toUpperCase()}` };
      throw new AppError('This request could not be submitted. Please try again.', 409);
    }
    throw error;
  }
}

export async function listOwnRequests(userId: string, organizationId: string) {
  const rows = await prisma.clientRequest.findMany({ where: { requesterUserId: userId, organizationId }, orderBy: { createdAt: 'desc' }, take: 100 });
  return rows.map(safeRequest);
}

export async function getOwnRequest(id: string, userId: string, organizationId: string) {
  const row = await prisma.clientRequest.findFirst({ where: { id, requesterUserId: userId, organizationId } });
  if (!row) throw new AppError('Request not found.', 404);
  return safeRequest(row);
}

export async function updateOwnRequestAnswers(id: string, userId: string, organizationId: string, answers: Record<string, unknown>) {
  const request = await prisma.clientRequest.findFirst({ where: { id, requesterUserId: userId, organizationId, status: ClientRequestStatus.NEEDS_INFORMATION } });
  if (!request) throw new AppError('Request not found or no longer awaiting information.', 404);
  if (request.intakeDefinitionId) throw new AppError('Use the versioned intake correction form for this request.', 409);
  const cleanAnswers = validateClientRequestAnswers(request.intakeSnapshot as unknown as IntakeField[], answers);
  if (env.CLIENT_INTAKE_ENABLED === 'true') {
    await prisma.$transaction(async tx => {
      const previous = await tx.clientIntakeSubmission.findFirst({ where: { requestId: id, organizationId }, orderBy: { revision: 'desc' } });
      let revision = previous?.revision ?? 0;
      if (!previous) {
        revision = 1;
        await tx.clientIntakeSubmission.create({ data: { requestId: id, organizationId, revision, answers: request.answers as any, answersHash: intakeHash(request.answers), legacyBaseline: true, createdById: userId } });
      }
      const changed = await tx.clientRequest.updateMany({ where: { id, requesterUserId: userId, organizationId, status: ClientRequestStatus.NEEDS_INFORMATION, updatedAt: request.updatedAt, intakeRevision: request.intakeRevision }, data: { answers: cleanAnswers as any, status: ClientRequestStatus.SUBMITTED, intakeRevision: revision + 1 } });
      if (!changed.count) throw new AppError('Request changed while you were editing. Reload and try again.', 409);
      await tx.clientIntakeSubmission.create({ data: { requestId: id, organizationId, revision: revision + 1, answers: cleanAnswers as any, answersHash: intakeHash(cleanAnswers), createdById: userId } });
    }, { isolationLevel: 'Serializable', maxWait: 5000, timeout: 15000 });
    return getOwnRequest(id, userId, organizationId);
  }
  const updated = await prisma.clientRequest.updateMany({ where: { id, requesterUserId: userId, organizationId, status: ClientRequestStatus.NEEDS_INFORMATION }, data: { answers: cleanAnswers as any, status: ClientRequestStatus.SUBMITTED } });
  if (!updated.count) throw new AppError('Request changed while you were editing. Reload and try again.', 409);
  return getOwnRequest(id, userId, organizationId);
}

export async function listPartnerRequests(organizationId: string) {
  const rows = await prisma.clientRequest.findMany({ where: { organizationId }, include: { requester: { select: { id: true, name: true, email: true } }, offering: { select: { title: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
  return rows.map(r => {
    const fields = r.intakeSnapshot as unknown as IntakeField[];
    const values = r.answers as Record<string, unknown>;
    const answers = Object.fromEntries(fields.filter(f => values[f.id] !== undefined).map(f => [f.label, values[f.id]]));
    return { id: r.id, intakeDefinitionId: r.intakeDefinitionId, intakeRevision: r.intakeRevision, status: r.status, serviceTitleSnapshot: r.serviceTitleSnapshot, answers, contactPhone: r.contactPhone, contactName: r.contactName || r.requester?.name, contactEmail: r.contactEmail || r.requester?.email, requesterUserId: r.requesterUserId, portalCanDecide: r.portalCanDecide, portalCanPay: r.portalCanPay, convertedMatterId: r.convertedMatterId, createdAt: r.createdAt, requester: r.requester, offering: r.offering, partnerResponse: r.partnerResponse };
  });
}

export async function reviewPartnerRequest(id: string, organizationId: string, partnerId: string, action: string, response: string, expectedIntakeRevision?: number) {
  const status = action === 'reject' ? ClientRequestStatus.REJECTED : ClientRequestStatus.NEEDS_INFORMATION;
  const result = await prisma.clientRequest.updateMany({ where: { id, organizationId, OR: [{ intakeDefinitionId: null }, ...(expectedIntakeRevision ? [{ intakeRevision: expectedIntakeRevision }] : [])], status: { in: [ClientRequestStatus.SUBMITTED, ClientRequestStatus.UNDER_REVIEW, ClientRequestStatus.NEEDS_INFORMATION] } }, data: { status, partnerResponse: response, reviewedById: partnerId, reviewedAt: new Date() } });
  if (!result.count) throw new AppError('Request not found or no longer reviewable.', 409);
}

export async function convertPartnerRequest(id: string, organizationId: string, partnerId: string, input: any) {
  const request = await prisma.clientRequest.findFirst({ where: { id, organizationId }, include: { offering: { include: { template: true } }, catalogTemplate: true, requester: true } });
  if (!request) throw new AppError('Request not found.', 404);
  if (request.status === ClientRequestStatus.CONVERTED && request.convertedTaskId) return { clientId: request.convertedClientId, matterId: request.convertedMatterId, taskId: request.convertedTaskId };
  if (request.intakeDefinitionId && input.expectedIntakeRevision !== request.intakeRevision) throw new AppError('Review the latest client submission before assigning this request.', 409);
  const actionableStatuses: ClientRequestStatus[] = [ClientRequestStatus.SUBMITTED, ClientRequestStatus.UNDER_REVIEW, ClientRequestStatus.NEEDS_INFORMATION];
  if (!actionableStatuses.includes(request.status)) throw new AppError('This request cannot be converted.', 409);
  const sourceTemplate = request.catalogTemplate ?? request.offering?.template;
  if (!sourceTemplate || sourceTemplate.organizationId !== organizationId || sourceTemplate.status !== 'active' || (!request.catalogTemplate && !request.offering?.published)) throw new AppError('The linked service template is no longer available for new work.', 409);
  const handlingMode = input.handlingMode || 'LAWYER';
  if (!request.requesterUserId && input.clientId) throw new AppError('Public requests must create a Client record from the submitted contact details.', 422);
  if (request.requesterUserId && input.clientId && !input.relationshipConfirmed) throw new AppError('Confirm the Client relationship before linking this account.', 422);
  const assignee = handlingMode === 'PARTNER'
    ? await prisma.user.findFirst({ where: { id: partnerId, organizationId, role: 'BOSS', accountStatus: 'active' }, select: { id: true, name: true } })
    : await prisma.user.findFirst({ where: { id: input.assigneeId, organizationId, role: 'EMPLOYEE', accountStatus: 'active' }, select: { id: true, name: true } });
  if (!assignee) throw new AppError(handlingMode === 'PARTNER' ? 'Partner handling is unavailable for this account.' : 'Choose an active lawyer in this organization.', 422);
  if (request.requesterUserId && !await prisma.user.findFirst({ where: { id: request.requesterUserId, organizationId, role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null } }, select: { id: true } })) throw new AppError('The requesting Client account is unavailable.', 409);
  const claimToken = request.requesterUserId ? null : crypto.randomBytes(32).toString('hex');
  try {
    const conversion = await prisma.$transaction(async tx => {
      const acceptedIntakeSubmissionId = await pinAcceptedIntake(tx, request, partnerId);
      const updated = await tx.clientRequest.updateMany({ where: { id, organizationId, ...(request.intakeDefinitionId ? { intakeRevision: request.intakeRevision, status: { in: [ClientRequestStatus.SUBMITTED, ClientRequestStatus.UNDER_REVIEW] } } : { updatedAt: request.updatedAt, status: { in: [ClientRequestStatus.SUBMITTED, ClientRequestStatus.UNDER_REVIEW, ClientRequestStatus.NEEDS_INFORMATION] } }) }, data: { status: ClientRequestStatus.CONVERTED, reviewedById: partnerId, reviewedAt: new Date(), convertedAt: new Date() } });
      if (!updated.count) throw new AppError('Request has already been converted or is no longer actionable.', 409);
      const client = input.clientId
        ? await tx.client.findFirst({ where: { id: input.clientId, organizationId } })
        : await tx.client.create({ data: { name: request.contactName || request.requester?.name || input.clientName!, contactEmail: request.contactEmail || request.requester?.email || '', contactPhone: request.contactPhone, organizationId } });
      if (!client) throw new AppError('The selected Client does not belong to this organization.', 404);
      const matter = await tx.matter.create({ data: { clientId: client.id, title: input.matterTitle, matterCode: input.matterCode } });
      if (request.requesterUserId) {
        await tx.clientAccess.upsert({ where: { userId_clientId: { userId: request.requesterUserId, clientId: client.id } }, create: { userId: request.requesterUserId, clientId: client.id, organizationId, grantedById: partnerId, relationshipVerifiedAt: new Date() }, update: { organizationId, grantedById: partnerId, relationshipVerifiedAt: new Date(), revokedAt: null } });
        const approverAssignment = { canDecide: input.canDecide === true, canPay: input.canPay === true };
        await tx.clientMatterAccess.upsert({ where: { userId_matterId: { userId: request.requesterUserId, matterId: matter.id } }, create: { userId: request.requesterUserId, matterId: matter.id, organizationId, grantedById: partnerId, ...approverAssignment }, update: { organizationId, grantedById: partnerId, revokedAt: null, ...approverAssignment } });
      }
      const answers = request.answers as Record<string, unknown>;
      const fields = request.intakeSnapshot as unknown as IntakeField[];
      const handoff = request.intakeDefinitionId ? { requirements: '{}', intakeNotes: 'Structured client answers are available through this task’s accepted intake submission.' } : buildClientRequestTaskHandoff(fields, answers);
      const taskNotes = [`Created from Client request ${request.id}`, ...(handoff.intakeNotes ? [handoff.intakeNotes] : [])].join('\n');
      await assertTemplateAccess(assignee.id, organizationId, sourceTemplate.id, tx, true);
      const task = await tx.workflowTask.create({ data: { templateId: sourceTemplate.id, title: request.serviceTitleSnapshot, clientId: client.id, matterId: matter.id, assigneeId: assignee.id, assignedById: partnerId, dueDate: new Date(input.dueDate), organizationId, status: 'assigned', priority: 'medium', requirements: handoff.requirements, notes: taskNotes, ...(acceptedIntakeSubmissionId ? { acceptedIntakeSubmissionId } : {}) } });
      await tx.clientRequest.update({ where: { id }, data: { convertedClientId: client.id, convertedMatterId: matter.id, convertedTaskId: task.id, portalCanDecide: input.canDecide === true, portalCanPay: input.canPay === true, ...(claimToken ? { claimTokenHash: hashCapability(claimToken), claimExpiresAt: new Date(Date.now() + 7 * 86400_000) } : {}) } });
      if (handlingMode === 'LAWYER') await tx.notification.create({ data: { userId: assignee.id, title: 'New Client request assigned', message: `${client.name} requested ${request.serviceTitleSnapshot}.`, type: 'task', linkId: task.id } });
      await tx.activityLog.create({ data: { userId: partnerId, action: 'Accepted Client Service Request', entityType: 'task', entityId: task.id, entityName: request.serviceTitleSnapshot, details: `Client request ${request.id} accepted for ${handlingMode === 'PARTNER' ? 'Partner handling' : 'Lawyer assignment'}.`, organizationId } });
      return { clientId: client.id, matterId: matter.id, taskId: task.id, clientName: client.name, matterTitle: matter.title, lawyerName: assignee.name };
    }, { isolationLevel: 'Serializable', maxWait: 5_000, timeout: 15_000 });
    const formatDate = (date: Date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    sendTaskAssignedEmail({ recipientEmail: request.contactEmail || request.requester?.email || '', clientName: request.contactName || request.requester?.name || conversion.clientName, matterTitle: conversion.matterTitle, lawyerName: conversion.lawyerName, handlerRole: handlingMode, priority: 'medium', dueDate: formatDate(new Date(input.dueDate)), assignedDate: formatDate(new Date()), taskId: conversion.taskId, workspaceUrl: clientWorkspaceUrl(claimToken ? `/client/claim/${claimToken}` : `/client/matters/${conversion.matterId}`) })
      .catch(error => console.error('Failed to send Client request assignment email:', error));
    return { clientId: conversion.clientId, matterId: conversion.matterId, taskId: conversion.taskId };
  } catch (error: any) {
    if (error?.code === 'P2002' || error?.code === 'P2034') throw new AppError('Request conversion conflicted with another update. Refresh and check its current status.', 409);
    throw error;
  }
}


