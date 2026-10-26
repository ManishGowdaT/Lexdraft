import { beforeEach, expect, it, vi } from 'vitest';
const db = vi.hoisted(() => ({ user: { findFirst: vi.fn(), updateMany: vi.fn() }, legalTemplate: { findFirst: vi.fn(), findMany: vi.fn() }, activityLog: { create: vi.fn() }, $queryRaw: vi.fn(), $transaction: vi.fn() }));
vi.mock('../../server/src/lib/prisma', () => ({ prisma: db }));
vi.mock('../../server/src/middlewares/errorHandler', () => ({ AppError: class extends Error { constructor(message: string, public statusCode: number) { super(message); } } }));
import { assertTemplateAccess, filterTemplatesForActor, saveLawyerTemplateAccess } from '../../server/src/services/template-access.service';
import { AGREEMENT_GENERATOR_CATEGORIES, generatorCategory, templateCategoryKey, templateIsAllowed } from '../../shared/templateCategories';
const lawyer = { id: 'lawyer', role: 'EMPLOYEE', templateAccessMode: 'SELECTED', templateCategoryKeys: ['real_estate'], templateAccessRevision: 3 };
const partner = { userId: 'partner', organizationId: 'org', role: 'BOSS' };
const property = { id: 'tpl_agreement_of_sale', name: 'Agreement of Sale' };
beforeEach(() => {
  vi.resetAllMocks(); db.$transaction.mockImplementation(fn => fn(db));
  db.user.findFirst.mockImplementation(({ where }) => where.role === 'BOSS' ? { id: 'partner' } : { ...lawyer });
  db.user.updateMany.mockResolvedValue({ count: 1 }); db.legalTemplate.findFirst.mockResolvedValue(property); db.legalTemplate.findMany.mockResolvedValue([property]);
});
for (const [id, category] of Object.entries(AGREEMENT_GENERATOR_CATEGORIES)) it(`shares display/access category for ${id}`, () => {
  expect(generatorCategory({ id, category: 'General' })).toBe(category);
  expect(templateIsAllowed({ templateAccessMode: 'SELECTED', templateCategoryKeys: [templateCategoryKey(category)] }, { id })).toBe(true);
});
it('permits exactly the six property templates', () => expect(Object.keys(AGREEMENT_GENERATOR_CATEGORIES).filter(id => templateIsAllowed(lawyer, { id }))).toHaveLength(6));
it('recognizes custom affidavits and attorney types', () => {
  expect(generatorCategory({ id: 'upload', name: 'Name Change Affidavit' })).toBe('Affidavits');
  expect(generatorCategory({ id: 'upload', documentType: 'special_power_of_attorney' })).toBe('Power of Attorney');
});
it('denies absent permission data and NONE', () => {
  for (const mode of [undefined, 'NONE', 'SELECTED']) expect(templateIsAllowed({ templateAccessMode: mode }, property)).toBe(false);
});
it('does not merge distinct custom Unicode categories', () => expect(templateCategoryKey('ಕನ್ನಡ')).not.toBe(templateCategoryKey('தமிழ்')));
it('filters on current DB authority rather than claimed role', async () => {
  expect(await filterTemplatesForActor({ ...partner, userId: 'lawyer' }, [property, { id: 'tpl_will' }])).toEqual([property]);
});
it('blocks restricted direct API/generation requests', async () => {
  db.legalTemplate.findFirst.mockResolvedValue({ id: 'tpl_will' });
  await expect(assertTemplateAccess('lawyer', 'org', 'tpl_will')).rejects.toMatchObject({ statusCode: 403 });
});
it('checks fresh grants and serializes persistence against revocation', async () => {
  await assertTemplateAccess('lawyer', 'org', property.id, db as never, true);
  expect(db.$queryRaw).toHaveBeenCalledOnce();
  db.user.findFirst.mockResolvedValue({ ...lawyer, templateAccessMode: 'NONE' });
  await expect(assertTemplateAccess('lawyer', 'org', property.id)).rejects.toMatchObject({ statusCode: 403 });
});
it('preserves partner access and legacy ALL', async () => {
  for (const role of ['BOSS', 'EMPLOYEE']) {
    db.user.findFirst.mockResolvedValue({ ...lawyer, role, templateAccessMode: 'ALL' });
    await assertTemplateAccess('member', 'org', 'template');
  }
  expect(db.legalTemplate.findFirst).not.toHaveBeenCalled();
});
it('denies missing/cross-tenant accounts and DB outages', async () => {
  db.user.findFirst.mockResolvedValue(null);
  await expect(assertTemplateAccess('other', 'org', property.id)).rejects.toMatchObject({ statusCode: 404 });
  expect(db.user.findFirst.mock.calls[0][0].where).toMatchObject({ organizationId: 'org', accountStatus: 'active' });
  db.user.findFirst.mockRejectedValue(new Error('offline'));
  await expect(assertTemplateAccess('lawyer', 'org', property.id)).rejects.toThrow('offline');
});
it('saves category grants only, with audit and revision', async () => {
  await saveLawyerTemplateAccess(partner, 'lawyer', { mode: 'SELECTED', categoryKeys: ['real_estate'], expectedRevision: 3 });
  expect(db.user.updateMany.mock.calls[0][0].data).toEqual({ templateAccessMode: 'SELECTED', templateCategoryKeys: ['real_estate'], templateAccessRevision: { increment: 1 } });
  expect(db.activityLog.create).toHaveBeenCalledOnce();
});
it('rejects conflicting saves without writing an audit success', async () => {
  db.user.updateMany.mockResolvedValue({ count: 0 });
  await expect(saveLawyerTemplateAccess(partner, 'lawyer', { mode: 'NONE', categoryKeys: [], expectedRevision: 1 })).rejects.toMatchObject({ statusCode: 409 });
  expect(db.activityLog.create).not.toHaveBeenCalled();
});
for (const input of [{ mode: 'SELECTED', categoryKeys: [] }, { mode: 'SELECTED', categoryKeys: ['foreign'] }, { mode: 'NONE', categoryKeys: ['real_estate'] }] as const) it(`rejects invalid scope ${input.mode}/${input.categoryKeys}`, async () => {
  await expect(saveLawyerTemplateAccess(partner, 'lawyer', { ...input, categoryKeys: [...input.categoryKeys], expectedRevision: 3 })).rejects.toMatchObject({ statusCode: 422 });
  expect(db.user.updateMany).not.toHaveBeenCalled();
});
