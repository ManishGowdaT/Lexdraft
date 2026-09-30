import { describe, expect, it } from 'vitest';
import { MORTGAGE_DEED_HTML_POLICY } from '../../shared/mortgageDeedStyles';
import { sanitizeCanonicalWizardHtml } from '../../server/src/utils/sanitize';
import { DEFAULT_MORTGAGE_STATE } from '../../src/types/mortgageDeedWizardTypes';
import { compileMortgageDeed, getMortgageDeedClauseOrder } from '../../src/utils/MortgageDeedCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';

describe('Simple Mortgage Deed preview clause controls', () => {
  it('renders controls in the preview and keeps exported HTML canonical and control-free', () => {
    const preview = compileMortgageDeed(DEFAULT_MORTGAGE_STATE, { interactive: true });
    const exported = compileMortgageDeed(DEFAULT_MORTGAGE_STATE);

    expect((preview.match(/class="preview-clause-actions"/g) || []).length).toBe(6);
    expect(preview).toContain('min-width:44px;min-height:44px');
    expect(preview).not.toContain('contenteditable="plaintext-only"');
    expect(exported).not.toContain('preview-clause-actions');
    expect(exported).not.toContain('preview-clause-edit');
    expect(exported).not.toContain('data-mortgage-clause');
    expect(exported).not.toContain('contenteditable');
    expect(exported).toContain('the Mortgagor hereby covenants with the Mortgagee');
    expect(exported).toContain('theMortgagee will be entitled to insure');
    expect(sanitizeCanonicalWizardHtml(exported, MORTGAGE_DEED_HTML_POLICY)).toContain('data-mortgage-deed-template="simple-mortgage-deed"');
  });

  it('adds, edits, deletes, and renumbers clauses from the stable ordered layout', () => {
    const base = { order: getMortgageDeedClauseOrder(), inserted: [], deleted: [] };
    const inserted = reducePreviewClauseLayout(base, { type: 'insert-after', clauseId: 'mortgage-clause-01', newId: 'inserted-mortgage-clause' });
    const edited = reducePreviewClauseLayout(inserted, { type: 'edit', clauseId: 'inserted-mortgage-clause', text: '<Additional> mortgage term' });
    const state = { ...DEFAULT_MORTGAGE_STATE, clauseLayout: edited };
    const preview = compileMortgageDeed(state, { interactive: true });
    const exported = compileMortgageDeed(state);

    expect(getMortgageDeedClauseOrder(edited).slice(0, 3)).toEqual(['mortgage-clause-01', 'inserted-mortgage-clause', 'mortgage-clause-02']);
    expect(preview).toContain('data-control-clause="inserted-mortgage-clause"');
    expect(preview).toContain('&lt;Additional&gt; mortgage term');
    expect(exported).toContain('<span class="clause-number">2.</span> &lt;Additional&gt; mortgage term');
    expect(exported).not.toContain('inserted-mortgage-clause');

    const deleted = reducePreviewClauseLayout(edited, { type: 'delete', clauseId: 'mortgage-clause-01' });
    const afterDelete = compileMortgageDeed({ ...state, clauseLayout: deleted });
    expect(afterDelete).not.toContain('the Mortgagor hereby covenants with the Mortgagee');
    expect(afterDelete).toContain('<span class="clause-number">1.</span> &lt;Additional&gt; mortgage term');
  });
});
