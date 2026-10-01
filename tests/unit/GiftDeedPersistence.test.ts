import { describe, expect, it } from 'vitest';
import { sanitizeGiftDeedHtml } from '../../server/src/utils/sanitize';
import { compileGiftDeed } from '../../src/utils/GiftDeedCompiler';
import { DEFAULT_GIFT_DEED_WIZARD_STATE } from '../../src/types/giftDeedWizardTypes';
import { GIFT_DEED_WIZARD_TABS } from '../../src/config/agreements/giftDeedConfig';

describe('Gift Deed canonical document persistence', () => {
  it('preserves full-page styling and field markers while removing executable content', () => {
    const html = compileGiftDeed(DEFAULT_GIFT_DEED_WIZARD_STATE).replace('</body>', '<img src=x onerror="alert(1)"><script>alert(1)</script></body>');
    const saved = sanitizeGiftDeedHtml(html);
    expect(saved).toContain('data-gift-deed-template="gift-deed"');
    expect(saved).toContain('data-field="donorName"');
    expect(saved).toContain('.page{');
    expect(saved).not.toContain('<script');
    expect(saved).not.toContain('onerror=');
  });

  it('shows stamp guidance only in preview and saves the same sized empty slot', () => {
    const question = GIFT_DEED_WIZARD_TABS.at(-1)?.groups.flatMap(group => group.questions).find(item => item.id === 'stampPaperSpace');
    const state = { ...DEFAULT_GIFT_DEED_WIZARD_STATE, stampPaperSpace: 'yes' as const };
    const preview = compileGiftDeed(state, { interactive: true });
    const saved = sanitizeGiftDeedHtml(compileGiftDeed(state));
    const previewSlot = preview.match(/<div data-field="stampPaperSpace"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';
    const savedSlot = saved.match(/<div data-field="stampPaperSpace"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';

    expect(question).toMatchObject({ type: 'yesno', required: false, options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] });
    expect(DEFAULT_GIFT_DEED_WIZARD_STATE.stampPaperSpace).toBe('no');
    expect(previewSlot).toContain('SPACE FOR STAMP PAPER');
    expect(savedSlot).toBeTruthy();
    expect(savedSlot).not.toContain('SPACE FOR STAMP PAPER');
    expect(saved).toContain('.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;');
    expect(saved.indexOf('class="stamp-paper-space"')).toBeLessThan(saved.indexOf('GIFT DEED</p>'));
    expect(saved).not.toMatch(/<img\b|data:image\//i);
  });
});
