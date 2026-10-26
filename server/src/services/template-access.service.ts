import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { GENERATOR_CATEGORY_ORDER, generatorCategory, templateCategoryKey, templateIsAllowed } from '../../../shared/templateCategories';

type DB = Prisma.TransactionClient;
type Template = { id: string; name?: string; category?: string | null; documentType?: string | null };
type Actor = { userId: string; organizationId: string; role: string };
const select = { id: true, role: true, accountStatus: true, templateAccessMode: true, templateCategoryKeys: true, templateAccessRevision: true } as const;

export async function effectiveTemplateAccess(userId: string, organizationId: string, db: DB = prisma) {
  const user = await db.user.findFirst({ where: { id: userId, organizationId, accountStatus: 'active' }, select });
  if (!user) throw new AppError('Workspace member not found.', 404);
  return { ...user, templateAccessMode: user.role === 'BOSS' ? 'ALL' as const : user.role === 'EMPLOYEE' ? user.templateAccessMode : 'NONE' as const };
}

export async function assertTemplateAccess(userId: string, organizationId: string, templateId: string, db: DB = prisma, lock = false) {
  // Serialize new-document persistence with a partner's permission update.
  if (lock) await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} AND "organizationId" = ${organizationId} FOR SHARE`;
  const user = await effectiveTemplateAccess(userId, organizationId, db);
  if (user.role === 'BOSS' || user.role === 'EMPLOYEE' && user.templateAccessMode === 'ALL') return;
  if (user.role !== 'EMPLOYEE') throw new AppError('Template access denied.', 403);
  const template = await db.legalTemplate.findFirst({ where: { id: templateId, organizationId }, select: { id: true, name: true, category: true, documentType: true } });
  if (!template || !templateIsAllowed(user, template)) throw new AppError('This agreement category is not available to this lawyer. Ask the Partner to update Agreement access.', 403);
}

export async function filterTemplatesForActor<T extends Template>(actor: Actor, templates: T[]): Promise<T[]> {
  const access = await effectiveTemplateAccess(actor.userId, actor.organizationId);
  return access.role === 'BOSS' ? templates : templates.filter(template => templateIsAllowed(access, template));
}

async function requirePartner(actor: Actor, db: DB) {
  const user = await db.user.findFirst({ where: { id: actor.userId, organizationId: actor.organizationId, role: 'BOSS', accountStatus: 'active' }, select: { id: true } });
  if (!user) throw new AppError('Partner permission required.', 403);
}

async function categories(organizationId: string, db: DB) {
  const templates = await db.legalTemplate.findMany({ where: { organizationId, status: 'active' }, select: { id: true, name: true, category: true, documentType: true } });
  const result = new Map<string, { key: string; label: string; count: number }>(GENERATOR_CATEGORY_ORDER.map(label => [templateCategoryKey(label), { key: templateCategoryKey(label), label, count: 0 }]));
  for (const template of templates) {
    const label = generatorCategory(template), key = templateCategoryKey(label);
    const category = result.get(key) ?? { key, label, count: 0 }; category.count++; result.set(key, category);
  }
  return [...result.values()];
}

export async function getLawyerTemplateAccess(actor: Actor, targetId: string) {
  await requirePartner(actor, prisma);
  const user = await effectiveTemplateAccess(targetId, actor.organizationId);
  if (user.role !== 'EMPLOYEE') throw new AppError('Lawyer not found.', 404);
  return { mode: user.templateAccessMode, categoryKeys: user.templateCategoryKeys, revision: user.templateAccessRevision, categories: await categories(actor.organizationId, prisma) };
}

export async function saveLawyerTemplateAccess(actor: Actor, targetId: string, input: { mode: 'ALL' | 'SELECTED' | 'NONE'; categoryKeys: string[]; expectedRevision: number }) {
  return prisma.$transaction(async db => {
    await requirePartner(actor, db);
    const categoryKeys = [...new Set(input.categoryKeys)].sort();
    const available = await categories(actor.organizationId, db);
    if (input.mode === 'SELECTED' ? !categoryKeys.length || categoryKeys.some(key => !available.some(c => c.key === key)) : categoryKeys.length > 0) throw new AppError('Select valid categories, or choose All categories / No templates.', 422);
    const before = await db.user.findFirst({ where: { id: targetId, organizationId: actor.organizationId, role: 'EMPLOYEE', accountStatus: 'active' }, select });
    if (!before) throw new AppError('Lawyer not found.', 404);
    const updated = await db.user.updateMany({ where: { id: targetId, organizationId: actor.organizationId, role: 'EMPLOYEE', templateAccessRevision: input.expectedRevision }, data: { templateAccessMode: input.mode, templateCategoryKeys: categoryKeys, templateAccessRevision: { increment: 1 } } });
    if (updated.count !== 1) throw new AppError('Agreement access changed in another session. Reload the latest settings before saving.', 409);
    await db.activityLog.create({ data: { userId: actor.userId, organizationId: actor.organizationId, entityType: 'user', entityId: targetId, entityName: 'Lawyer agreement access', action: 'Updated lawyer agreement access', details: JSON.stringify({ before: { mode: before.templateAccessMode, categoryKeys: before.templateCategoryKeys }, after: { mode: input.mode, categoryKeys }, revision: input.expectedRevision + 1 }) } });
    return { mode: input.mode, categoryKeys, revision: input.expectedRevision + 1, categories: available };
  });
}
