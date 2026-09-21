import { prisma } from '../lib/prisma';
import { MORTGAGE_DEED_TEMPLATE_ID } from '../../../shared/agreementTemplateIds';

/** Create the guided Mortgage Deed shell for an organization without modifying an existing row. */
export async function ensureMortgageDeedTemplate(organizationId: string): Promise<void> {
  const where = { id: MORTGAGE_DEED_TEMPLATE_ID, organizationId };
  const existing = await prisma.legalTemplate.findFirst({ where, select: { id: true } });
  if (existing) return;

  try {
    await prisma.legalTemplate.create({
      data: {
        id: MORTGAGE_DEED_TEMPLATE_ID,
        name: 'Simple Mortgage Deed',
        category: 'Real Estate',
        description: 'A guided Simple Mortgage Deed wizard for borrower, lender, loan, and schedule details with a live HTML preview.',
        originalFileName: 'Simple_Mortgage_Deed_Wizard_v1.0',
        contentTemplate: '{{__content__}}',
        version: '1.0',
        usageCount: 0,
        status: 'active',
        organizationId,
      },
    });
  } catch (error: unknown) {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code?: unknown }).code
      : undefined;
    if (code !== 'P2002') throw error;

    const concurrent = await prisma.legalTemplate.findFirst({ where, select: { id: true } });
    if (!concurrent) throw error;
  }
}
