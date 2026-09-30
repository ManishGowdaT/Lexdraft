import { describe, expect, it } from 'vitest';
import { DEFAULT_WILL_STATE } from '../../src/types/willWizardTypes';
import { WILL_CSS, WILL_HTML_POLICY } from '../../shared/leaseAgreementStyles';
import { WILL_WIZARD_TABS } from '../../src/config/agreements/willConfig';
import { compileWill } from '../../src/utils/WillCompiler';
import { sanitizeCanonicalWizardHtml } from '../../server/src/utils/sanitize';

describe('Will stamp-paper space', () => {
  it('shows a preview label and saves the same sized slot blank', () => {
    const state = { ...DEFAULT_WILL_STATE, witnesses: { ...DEFAULT_WILL_STATE.witnesses, stampPaperSpace: 'yes' as const } };
    const preview = compileWill(state, { interactive: true });
    const saved = sanitizeCanonicalWizardHtml(compileWill(state), WILL_HTML_POLICY);
    const slot = (html: string) => html.match(/<div data-field="witnesses\.stampPaperSpace"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';
    const question = WILL_WIZARD_TABS.at(-1)?.groups.flatMap(group => group.questions).find(item => item.path === 'witnesses.stampPaperSpace');

    expect(DEFAULT_WILL_STATE.witnesses.stampPaperSpace).toBe('no');
    expect(question).toMatchObject({ control: 'yesno', required: false });
    expect(slot(preview)).toContain('SPACE FOR STAMP PAPER');
    expect(slot(saved)).toBeTruthy();
    expect(slot(saved)).not.toContain('SPACE FOR STAMP PAPER');
    expect(saved).toContain(`<style>${WILL_CSS}</style>`);
    expect(saved).toContain('aspect-ratio:763 / 321;margin:0 0 24pt');
    expect(saved.indexOf('class="stamp-paper-space"')).toBeLessThan(saved.indexOf('<h1 class="will-title">'));
    expect(saved).not.toMatch(/<img\b|data:image\//i);
  });
});
