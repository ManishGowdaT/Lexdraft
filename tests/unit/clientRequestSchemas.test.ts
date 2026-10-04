import { describe, expect, it } from 'vitest';
import { authorize } from '../../server/src/middlewares/authorize';
import { convertRequestSchema, createOfferingSchema, submitClientRequestSchema, submitPublicClientRequestSchema, updateClientCatalogSchema } from '../../server/src/schemas/client-requests.schemas';

describe('Client request input boundaries', () => {
  it('rejects arbitrary template, role, or tenant fields from public offering writes', () => {
    const parsed = createOfferingSchema.safeParse({ templateId: 't1', title: 'Sale', description: 'Service details are here', category: 'Property', published: true, fields: [{ variableId: 'v1', label: 'Name', required: true }], organizationId: 'other', role: 'BOSS' });
    expect(parsed.success).toBe(false);
  });

  it('requires a client-generated idempotency key and rejects authority fields on intake', () => {
    const base = { offeringId: '79260a7e-7195-4d4b-88ca-6091d72f08c9', idempotencyKey: '2417ea07-4985-4113-acef-95d8c6ded5d7', contactPhone: '+919876543210', answers: { publicFieldId: 'basic value' } };
    expect(submitClientRequestSchema.safeParse(base).success).toBe(true);
    expect(submitClientRequestSchema.safeParse({ ...base, organizationId: 'foreign' }).success).toBe(false);
    expect(submitClientRequestSchema.safeParse({ ...base, contactPhone: '123' }).success).toBe(false);
  });

  it('allows exactly one published-template or legacy-offering catalogue selector', () => {
    const base = { idempotencyKey: 'd5b19de1-6d74-4aa8-bc8e-0eb036298522', contactPhone: '+919876543210', answers: { field: 'value' } };
    expect(submitClientRequestSchema.safeParse({ ...base, catalogTemplateId: 'b5b9fa28-8bce-4ae7-90e3-5b14bdd2b83f' }).success).toBe(true);
    expect(submitClientRequestSchema.safeParse({ ...base, catalogTemplateId: 'legacy-template-42' }).success).toBe(true);
    expect(submitClientRequestSchema.safeParse({ ...base, offeringId: 'b5b9fa28-8bce-4ae7-90e3-5b14bdd2b83f' }).success).toBe(true);
    expect(submitClientRequestSchema.safeParse(base).success).toBe(false);
    expect(submitClientRequestSchema.safeParse({ ...base, offeringId: 'b5b9fa28-8bce-4ae7-90e3-5b14bdd2b83f', catalogTemplateId: '91cbbd06-0729-4ee8-9787-b6a566192588' }).success).toBe(false);
  });

  it('accepts only a selected service and contact details for public requests', () => {
    const base = { catalogTemplateId: 'b5b9fa28-8bce-4ae8-9787-b6a566192588', idempotencyKey: 'd5b19de1-6d74-4aa8-bc8e-0eb036298522', contactName: 'Avery Client', contactEmail: 'avery@example.test', contactPhone: '+919876543210' };
    expect(submitPublicClientRequestSchema.safeParse(base).success).toBe(true);
    expect(submitPublicClientRequestSchema.safeParse({ ...base, catalogTemplateId: 'legacy-template-42' }).success).toBe(true);
    expect(submitPublicClientRequestSchema.safeParse({ ...base, catalogTemplateId: 'x'.repeat(101) }).success).toBe(false);
    expect(submitPublicClientRequestSchema.safeParse({ ...base, answers: { clause: 'choice' } }).success).toBe(false);
    expect(submitPublicClientRequestSchema.safeParse({ ...base, organizationId: 'foreign' }).success).toBe(false);
    expect(submitPublicClientRequestSchema.safeParse({ ...base, role: 'BOSS' }).success).toBe(false);
  });

  it('requires explicit Partner approval but no document-question configuration before publishing', () => {
    const basic = { visibility: 'PUBLIC', title: 'Company agreement', description: 'A client facing request description.', category: 'Business', fields: [{ source: 'template_variable', variableId: 'variable-1', label: 'Company name', required: true }] };
    expect(updateClientCatalogSchema.safeParse({ ...basic, confirmPublicRelease: true }).success).toBe(true);
    expect(updateClientCatalogSchema.safeParse({ visibility: 'PUBLIC', title: 'Company agreement', description: 'A client facing request description.', category: 'Business', confirmPublicRelease: true }).success).toBe(true);
    expect(updateClientCatalogSchema.safeParse({ ...basic, confirmPublicRelease: false }).success).toBe(false);
    expect(updateClientCatalogSchema.safeParse({ ...basic, fields: [], confirmPublicRelease: true }).success).toBe(true);
    expect(updateClientCatalogSchema.safeParse({ ...basic, confirmPublicRelease: true, organizationId: 'foreign' }).success).toBe(false);
    expect(updateClientCatalogSchema.safeParse({ ...basic, fields: [{ source: 'intake_only', label: 'Your full name', type: 'text', required: true }], confirmPublicRelease: true }).success).toBe(true);
    expect(updateClientCatalogSchema.safeParse({ ...basic, fields: [{ source: 'intake_only', label: 'Choose type', type: 'select', required: true, options: [] }], confirmPublicRelease: true }).success).toBe(false);
  });

  it('requires explicit Partner relationship confirmation and rejects Client conversion', () => {
    const input = { clientName: 'A Client', matterTitle: 'Property matter', matterCode: 'LD-1', assigneeId: '79260a7e-7195-4d4b-88ca-6091d72f08c9', dueDate: '2027-01-01T00:00:00.000Z', relationshipConfirmed: true };
    expect(convertRequestSchema.safeParse(input).success).toBe(true);
    expect(convertRequestSchema.safeParse({ ...input, relationshipConfirmed: false }).success).toBe(false);
    expect(convertRequestSchema.safeParse({ ...input, role: 'BOSS' }).success).toBe(false);
    expect(convertRequestSchema.safeParse({ clientName: 'A Client', matterTitle: 'Property matter', matterCode: 'LD-1', handlingMode: 'PARTNER', dueDate: '2027-01-01T00:00:00.000Z' }).success).toBe(true);
    expect(convertRequestSchema.safeParse({ clientName: 'A Client', matterTitle: 'Property matter', matterCode: 'LD-1', handlingMode: 'LAWYER', dueDate: '2027-01-01T00:00:00.000Z' }).success).toBe(false);
    expect(convertRequestSchema.safeParse({ clientId: 'legacy-client-42', matterTitle: 'Property matter', matterCode: 'LD-2', assigneeId: 'legacy-lawyer-7', dueDate: '2027-01-01T00:00:00.000Z' }).success).toBe(true);
    expect(convertRequestSchema.safeParse({ clientName: 'A Client', matterTitle: 'Property matter', matterCode: 'LD-3', assigneeId: 'x'.repeat(101), dueDate: '2027-01-01T00:00:00.000Z' }).success).toBe(false);
  });

  it('keeps Partner inbox authorization exclusive to BOSS', () => {
    const guard = authorize('BOSS');
    const roleResult = (role: string) => {
      let result: unknown = 'next';
      guard({ user: { userId: 'u', email: 'x@example.test', name: 'x', role, organizationId: 'org' } } as any, {} as any, (e: unknown) => { if (e) result = e; });
      return result;
    };
    expect(roleResult('BOSS')).toBe('next');
    expect((roleResult('EMPLOYEE') as any).statusCode).toBe(403);
    expect((roleResult('CLIENT') as any).statusCode).toBe(403);
  });
});
