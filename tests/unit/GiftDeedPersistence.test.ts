import { describe, expect, it } from 'vitest';
import { sanitizeGiftDeedHtml } from '../../server/src/utils/sanitize';
import { compileGiftDeed } from '../../src/utils/GiftDeedCompiler';
import { DEFAULT_GIFT_DEED_WIZARD_STATE } from '../../src/types/giftDeedWizardTypes';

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
});
