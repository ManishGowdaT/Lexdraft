import { describe, expect, it } from 'vitest';
import { compileMortgageDeed } from '../../src/utils/MortgageDeedCompiler';
import { DEFAULT_MORTGAGE_STATE, type MortgageWizardState } from '../../src/types/mortgageDeedWizardTypes';
import { MORTGAGE_DEED_CSS, MORTGAGE_DEED_HTML_POLICY } from '../../shared/mortgageDeedStyles';
import { isCanonicalWizardHtml } from '../../shared/leaseAgreementStyles';
import { sanitizeCanonicalWizardHtml } from '../../server/src/utils/sanitize';

function populatedState(): MortgageWizardState {
  return {
    ...DEFAULT_MORTGAGE_STATE,
    execution: { day: '15', month: 'September', year: '2026' },
    mortgagor: { title: 'Sri.', fullName: 'Fictional Owner', relationType: 'S/o.', relationName: 'Fictional Parent', occupation: 'Consultant', ageYears: 45, address: 'Example Road\\nExample City' },
    mortgagee: { title: 'Smt.', fullName: 'Fictional Lender', relationType: 'W/o.', relationName: 'Fictional Parent Two', occupation: 'Teacher', ageYears: 42, address: 'Sample Avenue, Sample Town' },
    property: { number: '42/7', name: 'Sample House', location: 'Example Layout', acquisitionMode: 'registered sale deed', measurement: '1200 square feet', boundaryEast: 'Road', boundaryWest: 'Park', boundarySouth: 'Site 8', boundaryNorth: 'Site 6', marketValueNumeric: 7800000, marketValueWords: 'Seventy Eight Lakh' },
    loan: { purpose: 'home repairs', amountNumeric: 2500000, amountWords: 'Twenty Five Lakh' },
    repayment: { dueDate: '2027-09-15', installmentDay: '15th' },
    interest: { rate: '12%', day: '15th', month: 'October' },
    insurance: { coverAmount: 3000000 },
    witnesses: { witness1Name: 'Fictional Witness One', witness2Name: 'Fictional Witness Two' },
  };
}

describe('Mortgage Deed canonical persistence boundary', () => {
  it('retains trusted shell, CSS, fixed text, populated data, address lines, and boundary order', () => {
    const source = compileMortgageDeed(populatedState());
    expect(isCanonicalWizardHtml(source, MORTGAGE_DEED_HTML_POLICY)).toBe(true);
    const saved = sanitizeCanonicalWizardHtml(source, MORTGAGE_DEED_HTML_POLICY);
    expect(saved).toContain('<html');
    expect(saved).toContain('data-mortgage-deed-template="simple-mortgage-deed"');
    expect(saved).toContain(`<style>${MORTGAGE_DEED_CSS}</style>`);
    expect(saved).toContain('NOW THIS DEED WITNESSETH');
    expect(saved).toContain('Fictional Owner');
    expect(saved).toContain('Fictional Witness One');
    expect(saved).toContain('Fictional Witness Two');
    expect(saved).toContain('Example Road');
    expect(saved).toContain('Example City');
    expect(saved.indexOf('On the East')).toBeLessThan(saved.indexOf('On the West'));
    expect(saved.indexOf('On the West')).toBeLessThan(saved.indexOf('On the South'));
    expect(saved.indexOf('On the South')).toBeLessThan(saved.indexOf('On the North'));
    expect(isCanonicalWizardHtml(saved, MORTGAGE_DEED_HTML_POLICY)).toBe(true);
  });

  it('removes active markup and rejects altered marker or stylesheet before canonical handling', () => {
    const source = compileMortgageDeed(populatedState());
    const attacked = source.replace('</main>', '<script>alert(1)</script><img src=x onerror="alert(1)"></main>');
    expect(isCanonicalWizardHtml(attacked, MORTGAGE_DEED_HTML_POLICY)).toBe(true);
    const sanitized = sanitizeCanonicalWizardHtml(attacked, MORTGAGE_DEED_HTML_POLICY);
    expect(sanitized).not.toContain('<script');
    expect(sanitized).not.toContain('onerror');
    expect(sanitized).toContain(`<style>${MORTGAGE_DEED_CSS}</style>`);
    expect(isCanonicalWizardHtml(source.replace('simple-mortgage-deed', 'wrong'), MORTGAGE_DEED_HTML_POLICY)).toBe(false);
    expect(isCanonicalWizardHtml(source.replace('.mortgage-deed-page{', '.mortgage-deed-page {'), MORTGAGE_DEED_HTML_POLICY)).toBe(false);
  });

  it('shows stamp guidance only in preview and preserves a blank sized slot in saved output', () => {
    const state = { ...populatedState(), witnesses: { ...populatedState().witnesses, stampPaperSpace: 'yes' as const } };
    const preview = compileMortgageDeed(state, { interactive: true });
    const saved = sanitizeCanonicalWizardHtml(compileMortgageDeed(state), MORTGAGE_DEED_HTML_POLICY);
    const previewSlot = preview.match(/<div data-field="witnesses\.stamp_paper_space"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';
    const savedSlot = saved.match(/<div data-field="witnesses\.stamp_paper_space"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';

    expect(DEFAULT_MORTGAGE_STATE.witnesses.stampPaperSpace).toBe('no');
    expect(previewSlot).toContain('SPACE FOR STAMP PAPER');
    expect(savedSlot).toBeTruthy();
    expect(savedSlot).not.toContain('SPACE FOR STAMP PAPER');
    expect(saved).toContain('aspect-ratio:763 / 321;margin:0 0 24pt');
    expect(saved.indexOf('class="stamp-paper-space"')).toBeLessThan(saved.indexOf('SIMPLE MORTGAGE-DEED</p>'));
    expect(saved).not.toMatch(/<img\b|data:image\//i);
  });
});
