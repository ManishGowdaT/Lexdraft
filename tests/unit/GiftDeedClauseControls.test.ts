import { describe, expect, it } from 'vitest';
import { sanitizeGiftDeedHtml } from '../../server/src/utils/sanitize';
import { DEFAULT_GIFT_DEED_WIZARD_STATE } from '../../src/types/giftDeedWizardTypes';
import { compileGiftDeed, getGiftDeedClauseOrder } from '../../src/utils/GiftDeedCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';

describe('Gift Deed preview clause controls', () => {
  it('adds controls to operative clauses only and omits them from export HTML', () => {
    const state = { ...DEFAULT_GIFT_DEED_WIZARD_STATE, possessionHandedOver: 'yes' as const };
    const preview = compileGiftDeed(state, { interactive: true });
    const exported = compileGiftDeed(state);

    expect((preview.match(/class="preview-clause-actions"/g) || []).length).toBe(12);
    expect(preview).toContain('min-width:44px;min-height:44px');
    expect(preview).toContain('contenteditable="false"');
    expect(preview).not.toContain('contenteditable="plaintext-only"');
    expect(exported).not.toContain('preview-clause-actions');
    expect(exported).not.toContain('preview-clause-edit');
    expect(exported).not.toContain('data-gift-deed-clause');
    expect(exported).not.toContain('contenteditable');
    expect(exported).toContain('minor&rsquo;s claim');
  });

  it('renumbers the optional possession clause and custom clauses from their current ordered positions', () => {
    const baseState = { ...DEFAULT_GIFT_DEED_WIZARD_STATE, possessionHandedOver: 'yes' as const };
    const base = { order: getGiftDeedClauseOrder(baseState), inserted: [], deleted: [] };
    const inserted = reducePreviewClauseLayout(base, { type: 'insert-after', clauseId: 'gift-clause-possession', newId: 'inserted-gift-clause' });
    const edited = reducePreviewClauseLayout(inserted, { type: 'edit', clauseId: 'inserted-gift-clause', text: '<Added> covenant' });
    const state = { ...baseState, clauseLayout: edited };
    const preview = compileGiftDeed(state, { interactive: true });
    const exported = compileGiftDeed(state);

    expect(getGiftDeedClauseOrder(state).slice(0, 4)).toEqual(['gift-clause-01', 'gift-clause-possession', 'inserted-gift-clause', 'gift-clause-03']);
    expect(preview).toContain('data-control-clause="inserted-gift-clause"');
    expect(preview).toContain('&lt;Added&gt; covenant');
    expect(exported).toContain('<span class="clause-number">3)</span> &lt;Added&gt; covenant');
    expect(exported).not.toContain('inserted-gift-clause');

    const withoutPossession = compileGiftDeed({ ...state, possessionHandedOver: 'no' });
    expect(withoutPossession).not.toContain('handed over the physical possession');
    expect(withoutPossession).toContain('<span class="clause-number">2)</span> &lt;Added&gt; covenant');

    const deleted = reducePreviewClauseLayout(edited, { type: 'delete', clauseId: 'gift-clause-01' });
    const sanitized = sanitizeGiftDeedHtml(compileGiftDeed({ ...state, clauseLayout: deleted }));
    expect(sanitized).not.toContain('gift-clause-01');
    expect(sanitized).not.toContain('preview-clause-actions');
    expect(sanitized).toContain('<span class="clause-number">1)</span> The Donor has this day handed over');
  });
});
