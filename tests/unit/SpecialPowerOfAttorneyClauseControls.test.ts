import { describe, expect, it } from 'vitest';
import { DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE } from '../../shared/specialPowerOfAttorney';
import { sanitizeSpecialPowerOfAttorneyHtml } from '../../server/src/utils/sanitize';
import { compileSpecialPowerOfAttorney, getSpecialPowerOfAttorneyClauseOrder, SPECIAL_POWER_OF_ATTORNEY_CLAUSE_IDS } from '../../shared/specialPowerOfAttorneyCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';

describe('Special Power of Attorney inline power controls', () => {
  it('adds preview controls to all ten source powers and keeps canonical export control-free', () => {
    const preview = compileSpecialPowerOfAttorney(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE, { interactive: true });
    const exported = compileSpecialPowerOfAttorney(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE);
    expect((preview.match(/data-spa-clause=/g) || []).length).toBe(10);
    expect((preview.match(/data-clause-action="insert"/g) || []).length).toBe(10);
    expect((preview.match(/data-clause-action="delete"/g) || []).length).toBe(10);
    expect(exported).not.toContain('preview-clause-actions');
    expect(exported).not.toContain('contenteditable');
    expect(exported).not.toContain('data-spa-clause');
    expect(sanitizeSpecialPowerOfAttorneyHtml(exported)).toContain('data-special-power-of-attorney="v1"');
  });

  it('keeps inserted power text in normalized state and derives displayed order after edits/deletes', () => {
    let clauseLayout = { order: [...getSpecialPowerOfAttorneyClauseOrder()], inserted: [], deleted: [] };
    clauseLayout = reducePreviewClauseLayout(clauseLayout, {
      type: 'insert-after', clauseId: SPECIAL_POWER_OF_ATTORNEY_CLAUSE_IDS[0], newId: 'spa-inserted-test',
    });
    clauseLayout = reducePreviewClauseLayout(clauseLayout, {
      type: 'edit', clauseId: 'spa-inserted-test', text: 'Additional power approved by the principal.',
    });
    const preview = compileSpecialPowerOfAttorney({ ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE, clauseLayout }, { interactive: true });
    const exported = compileSpecialPowerOfAttorney({ ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE, clauseLayout });
    expect(preview).toContain('<span class="power-number">2.</span><span class="power-text"><span class="preview-inserted-text"');
    expect(exported).toContain('<span class="power-number">2.</span><span class="power-text">Additional power approved by the principal.');
    expect(exported).not.toContain('spa-inserted-test');
    expect(JSON.parse(JSON.stringify({ clauseLayout })).clauseLayout).toEqual(clauseLayout);

    clauseLayout = reducePreviewClauseLayout(clauseLayout, { type: 'delete', clauseId: SPECIAL_POWER_OF_ATTORNEY_CLAUSE_IDS[0] });
    const afterDelete = compileSpecialPowerOfAttorney({ ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE, clauseLayout });
    expect(afterDelete).toContain('<span class="power-number">1.</span><span class="power-text">Additional power approved by the principal.');
  });
});
