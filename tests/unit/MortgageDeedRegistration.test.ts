import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../server/src/lib/prisma', () => ({
  prisma: {
    legalTemplate: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  },
}));

import { prisma } from '../../server/src/lib/prisma';
import { ensureMortgageDeedTemplate } from '../../server/src/services/mortgageDeedTemplate.service';
import { MORTGAGE_DEED_TEMPLATE_ID } from '../../shared/agreementTemplateIds';

const findFirst = vi.mocked(prisma.legalTemplate.findFirst);
const create = vi.mocked(prisma.legalTemplate.create);

describe('Mortgage Deed template registration', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates an active generic shell only when the organization has no row', async () => {
    findFirst.mockResolvedValueOnce(null as never);
    create.mockResolvedValueOnce({ id: MORTGAGE_DEED_TEMPLATE_ID } as never);

    await ensureMortgageDeedTemplate('org_test');

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: MORTGAGE_DEED_TEMPLATE_ID, organizationId: 'org_test' },
      select: { id: true },
    });
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({
      id: MORTGAGE_DEED_TEMPLATE_ID,
      name: 'Simple Mortgage Deed',
      category: 'Real Estate',
      contentTemplate: '{{__content__}}',
      version: '1.0',
      status: 'active',
      organizationId: 'org_test',
    }) });
  });

  it('does not overwrite an existing row and remains safe on repeat calls', async () => {
    findFirst
      .mockResolvedValueOnce({ id: MORTGAGE_DEED_TEMPLATE_ID } as never)
      .mockResolvedValueOnce({ id: MORTGAGE_DEED_TEMPLATE_ID } as never);

    await ensureMortgageDeedTemplate('org_test');
    await ensureMortgageDeedTemplate('org_test');

    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(create).not.toHaveBeenCalled();
  });

  it('handles a concurrent unique-key create when the row appears on re-read', async () => {
    const uniqueError = Object.assign(new Error('unique'), { code: 'P2002' });
    findFirst
      .mockResolvedValueOnce(null as never)
      .mockResolvedValueOnce({ id: MORTGAGE_DEED_TEMPLATE_ID } as never);
    create.mockRejectedValueOnce(uniqueError);

    await expect(ensureMortgageDeedTemplate('org_test')).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledTimes(2);
  });

  it('rethrows the unique-key error if no matching row appears', async () => {
    const uniqueError = Object.assign(new Error('unique'), { code: 'P2002' });
    findFirst.mockResolvedValueOnce(null as never).mockResolvedValueOnce(null as never);
    create.mockRejectedValueOnce(uniqueError);

    await expect(ensureMortgageDeedTemplate('org_test')).rejects.toBe(uniqueError);
  });
});
