import { describe, expect, it } from 'vitest';
import { WILL_HTML_POLICY } from '../../shared/leaseAgreementStyles';
import { sanitizeCanonicalWizardHtml } from '../../server/src/utils/sanitize';
import { DEFAULT_WILL_STATE } from '../../src/types/willWizardTypes';
import { compileWill, getWillClauseOrder, WILL_CLAUSE_IDS } from '../../src/utils/WillCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';

describe('Will inline clause controls', () => {
  it('renders controls for source recital/declaration clauses only in the interactive preview', () => {
    const preview = compileWill(DEFAULT_WILL_STATE, { interactive: true });
    const exported = compileWill(DEFAULT_WILL_STATE);
    expect((preview.match(/data-will-clause=/g) || []).length).toBe(9);
    expect((preview.match(/data-clause-action="insert"/g) || []).length).toBe(9);
    expect((preview.match(/data-clause-action="delete"/g) || []).length).toBe(9);
    expect(exported).not.toContain('preview-clause-actions');
    expect(exported).not.toContain('contenteditable');
    expect(exported).not.toContain('data-will-clause');
    expect(exported).toContain('WHEREAS This will come in to effect only after my death.');
    expect(exported).toContain('I do here by execute this &#96;Will&#96; with free consent');
    expect(sanitizeCanonicalWizardHtml(exported, WILL_HTML_POLICY)).toContain('data-will-template="will"');
  });

  it('preserves inserted clauses, derives numbering from order, and removes the exact deleted clause', () => {
    let clauseLayout = { order: [...getWillClauseOrder()], inserted: [], deleted: [] };
    clauseLayout = reducePreviewClauseLayout(clauseLayout, {
      type: 'insert-after', clauseId: WILL_CLAUSE_IDS[0], newId: 'will-inserted-test-clause',
    });
    clauseLayout = reducePreviewClauseLayout(clauseLayout, {
      type: 'edit', clauseId: 'will-inserted-test-clause', text: 'Additional will provision.',
    });
    const edited = compileWill({ ...DEFAULT_WILL_STATE, clauseLayout }, { interactive: true });
    const exported = compileWill({ ...DEFAULT_WILL_STATE, clauseLayout });
    expect(edited).toContain('<span class="clause-number">2.</span> <span class="preview-inserted-text"');
    expect(exported).toContain('<span class="clause-number">2.</span> Additional will provision.');
    expect(exported).not.toContain('will-inserted-test-clause');
    expect(exported).not.toContain('contenteditable');

    clauseLayout = reducePreviewClauseLayout(clauseLayout, { type: 'delete', clauseId: WILL_CLAUSE_IDS[0] });
    const deleted = compileWill({ ...DEFAULT_WILL_STATE, clauseLayout });
    expect(deleted).not.toContain('recitals.childBackground');
    expect(deleted).toContain('<span class="clause-number">1.</span> Additional will provision.');
  });
});
