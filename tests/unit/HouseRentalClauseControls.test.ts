import { describe, expect, it } from 'vitest';
import { DocumentLanguage } from '../../shared/localization/types';
import { DEFAULT_HOUSE_WIZARD_STATE } from '../../src/types/houseWizardTypes';
import { compileHouseAgreementWithCustomVariables, getHouseClauseIds } from '../../src/utils/HouseAgreementCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';

describe('Residential Rental Agreement preview clauses', () => {
  it('renders stable inline controls and keeps export markup control-free', () => {
    const preview = compileHouseAgreementWithCustomVariables(DEFAULT_HOUSE_WIZARD_STATE, [], DocumentLanguage.EN, undefined, undefined, { interactive: true });
    const clauseIds = getHouseClauseIds(preview);

    expect(clauseIds.length).toBeGreaterThan(40);
    expect(preview.match(/data-clause-action="insert"/g)?.length).toBe(clauseIds.length);
    expect(preview.match(/data-clause-action="delete"/g)?.length).toBe(clauseIds.length);
    expect(preview).toContain('min-width:44px;min-height:44px');

    const exported = compileHouseAgreementWithCustomVariables(DEFAULT_HOUSE_WIZARD_STATE, [], DocumentLanguage.EN);
    expect(exported).not.toContain('data-clause-action');
    expect(exported).not.toContain('contenteditable');
    expect(exported).not.toContain('preview-clause-bridge');
  });

  it('persists an inserted clause, derives numbering, and removes only the selected clause', () => {
    const source = getHouseClauseIds(compileHouseAgreementWithCustomVariables(DEFAULT_HOUSE_WIZARD_STATE, [], DocumentLanguage.EN, undefined, undefined, { interactive: true }));
    const insertedId = 'test-house-inserted';
    const withInsert = reducePreviewClauseLayout({ order: source, inserted: [], deleted: [] }, { type: 'insert-after', clauseId: source[0], newId: insertedId });
    const edited = reducePreviewClauseLayout(withInsert, { type: 'edit', clauseId: insertedId, text: '<Injected & custom clause>' });
    const preview = compileHouseAgreementWithCustomVariables(DEFAULT_HOUSE_WIZARD_STATE, [], DocumentLanguage.EN, undefined, undefined, { interactive: true, clauseLayout: edited });

    expect(preview).toContain('&lt;Injected &amp; custom clause&gt;');
    expect(preview).toContain('data-control-clause="test-house-inserted" contenteditable="plaintext-only"');
    expect(preview).toContain('<span class="cnum">2.</span><span class="cbody"><span class="preview-inserted-text"');

    const withoutFirst = reducePreviewClauseLayout(edited, { type: 'delete', clauseId: source[0] });
    const afterDelete = compileHouseAgreementWithCustomVariables(DEFAULT_HOUSE_WIZARD_STATE, [], DocumentLanguage.EN, undefined, undefined, { interactive: true, clauseLayout: withoutFirst });
    expect(afterDelete).not.toContain(`data-house-clause="${source[0]}"`);
    expect(afterDelete).toContain('test-house-inserted');
  });
});
