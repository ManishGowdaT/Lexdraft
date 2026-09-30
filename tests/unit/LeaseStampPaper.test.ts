import { describe, expect, it } from 'vitest';
import { DEFAULT_LEASE_STATE } from '../../src/types/leaseAgreementWizardTypes';
import { LEASE_AGREEMENT_CSS, LEASE_AGREEMENT_HTML_POLICY } from '../../shared/leaseAgreementStyles';
import { LEASE_AGREEMENT_WIZARD_TABS } from '../../src/config/agreements/leaseAgreementConfig';
import { compileLeaseAgreement } from '../../src/utils/LeaseAgreementCompiler';
import { sanitizeCanonicalWizardHtml } from '../../server/src/utils/sanitize';

describe('Lease Agreement stamp-paper space', () => {
  it('shows a preview label and persists the same sized slot blank', () => {
    const state = { ...DEFAULT_LEASE_STATE, execution: { ...DEFAULT_LEASE_STATE.execution, stampPaperSpace: 'yes' as const } };
    const preview = compileLeaseAgreement(state, { interactive: true });
    const saved = sanitizeCanonicalWizardHtml(compileLeaseAgreement(state), LEASE_AGREEMENT_HTML_POLICY);
    const slot = (html: string) => html.match(/<div data-field="execution\.stampPaperSpace"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';
    const question = LEASE_AGREEMENT_WIZARD_TABS.find(tab => tab.id === 'scheduleAndWitnesses')?.groups.flatMap(group => group.questions).find(item => item.id === 'execution.stampPaperSpace');

    expect(DEFAULT_LEASE_STATE.execution.stampPaperSpace).toBe('no');
    expect(question).toMatchObject({ type: 'yesno', required: false });
    expect(slot(preview)).toContain('SPACE FOR STAMP PAPER');
    expect(slot(saved)).toBeTruthy();
    expect(slot(saved)).not.toContain('SPACE FOR STAMP PAPER');
    expect(saved).toContain(`<style>${LEASE_AGREEMENT_CSS}</style>`);
    expect(saved).toContain('aspect-ratio:763 / 321;margin:0 0 24pt');
    expect(saved.indexOf('class="stamp-paper-space"')).toBeLessThan(saved.indexOf('LEASE AGREEMENT</p>'));
    expect(saved).not.toMatch(/<img\b|data:image\//i);
  });
});
