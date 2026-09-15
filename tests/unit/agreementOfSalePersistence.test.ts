import { describe, expect, it } from 'vitest';
import { sanitizeAgreementOfSaleHtml } from '../../server/src/utils/sanitize';
import agreementTemplate from '../../src/templates/agreement-of-sale/agreement-of-sale.html?raw';

describe('Agreement of Sale canonical persistence', () => {
  it('keeps the complete layout document when it crosses the server sanitizer', () => {
    const persisted = sanitizeAgreementOfSaleHtml(agreementTemplate);

    expect(persisted).toContain('<style>');
    expect(persisted).toContain('Cambria');
    expect(persisted).toContain('data-agreement-template="agreement-of-sale"');
    expect(persisted).toContain('data-field="vendorName"');
    expect(persisted).not.toContain('<script');
  });
});
