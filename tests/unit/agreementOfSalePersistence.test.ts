import { describe, expect, it } from 'vitest';
import { sanitizeAgreementOfSaleHtml } from '../../server/src/utils/sanitize';
import agreementTemplate from '../../src/templates/agreement-of-sale/agreement-of-sale.html?raw';
import { DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE } from '../../src/types/agreementOfSaleWizardTypes';
import { compileAgreementOfSale, getAgreementOfSaleClauseOrder } from '../../src/utils/AgreementOfSaleCompiler';

describe('Agreement of Sale canonical persistence', () => {
  it('keeps the complete layout document when it crosses the server sanitizer', () => {
    const persisted = sanitizeAgreementOfSaleHtml(agreementTemplate);

    expect(persisted).toContain('<style>');
    expect(persisted).toContain('Cambria');
    expect(persisted).toContain('data-agreement-template="agreement-of-sale"');
    expect(persisted).toContain('data-field="vendorName"');
    expect(persisted).not.toContain('<script');
  });

  it('persists normalized inserted clauses without preview controls or IDs', () => {
    const ids = getAgreementOfSaleClauseOrder();
    const clauseLayout = {
      order: [...ids.slice(0, 2), 'agreement-clause-persisted', ...ids.slice(2)],
      inserted: [{ id: 'agreement-clause-persisted', text: 'Additional registration provision.' }],
      deleted: [],
    };
    const exportHtml = compileAgreementOfSale({ ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, clauseLayout });
    const persisted = sanitizeAgreementOfSaleHtml(exportHtml);

    expect(persisted).toContain('Additional registration provision.');
    expect(persisted).toContain('3. <span>Additional registration provision.</span>');
    expect(persisted).not.toContain('data-clause-action');
    expect(persisted).not.toContain('data-control-clause');
    expect(persisted).not.toContain('contenteditable');
  });

  it('keeps the stamp space full size and blank in saved draft HTML', () => {
    const exportHtml = compileAgreementOfSale({
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      stampPaperSpace: 'yes',
    });
    const persisted = sanitizeAgreementOfSaleHtml(exportHtml);
    const stamp = persisted.match(/<div[^>]*class="stamp-paper-space"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';

    expect(stamp).toBeTruthy();
    expect(stamp).not.toContain('SPACE FOR STAMP PAPER');
    expect(persisted).toContain('.stamp-paper-space { display:flex; align-items:center; justify-content:center; width:100%; aspect-ratio:763 / 321; margin:0 0 24pt;');
    expect(persisted).not.toMatch(/<img\b|data:image\//i);
  });
});
