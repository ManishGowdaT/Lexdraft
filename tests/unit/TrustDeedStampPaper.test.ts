import { describe, expect, it } from 'vitest';
import { DEFAULT_TRUST_STATE } from '../../src/types/trustDeedWizardTypes';
import { TRUST_DEED_WIZARD_TABS } from '../../src/config/agreements/trustDeedConfig';
import { TRUST_DEED_CSS, TRUST_DEED_HTML_POLICY } from '../../shared/trustDeedStyles';
import { compileTrustDeed } from '../../src/utils/TrustDeedCompiler';
import { sanitizeCanonicalWizardHtml } from '../../server/src/utils/sanitize';

describe('Trust Deed stamp-paper space', () => {
  it('shows a preview label but persists the same sized space blank', () => {
    const state = { ...DEFAULT_TRUST_STATE, stampPaperSpace: 'yes' as const };
    const preview = compileTrustDeed(state, { interactive: true });
    const saved = sanitizeCanonicalWizardHtml(compileTrustDeed(state), TRUST_DEED_HTML_POLICY);
    const previewSlot = preview.match(/<div data-field="stampPaperSpace"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';
    const savedSlot = saved.match(/<div data-field="stampPaperSpace"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';
    const question = TRUST_DEED_WIZARD_TABS.at(-2)?.groups.flatMap(group => group.questions).find(item => item.id === 'stampPaperSpace');

    expect(DEFAULT_TRUST_STATE.stampPaperSpace).toBe('no');
    expect(question).toMatchObject({ type: 'yesno', required: false, helpText: 'When Yes, reserves a blank stamp-paper space at the top of Page 1.' });
    expect(previewSlot).toContain('SPACE FOR STAMP PAPER');
    expect(savedSlot).toBeTruthy();
    expect(savedSlot).not.toContain('SPACE FOR STAMP PAPER');
    expect(saved).toContain(`<style>${TRUST_DEED_CSS}</style>`);
    expect(saved).toContain('aspect-ratio:763 / 321;margin:0 0 24pt');
    expect(saved.indexOf('class="stamp-paper-space"')).toBeLessThan(saved.indexOf('TRUST DEED</p>'));
    expect(saved).not.toMatch(/<img\b|data:image\//i);
  });
});
