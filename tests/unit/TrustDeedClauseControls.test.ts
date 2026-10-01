import { describe, expect, it } from 'vitest';
import { DEFAULT_TRUST_STATE } from '../../src/types/trustDeedWizardTypes';
import { compileTrustDeed, TRUST_DEED_CLAUSE_IDS } from '../../src/utils/TrustDeedCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';

describe('Trust Deed inline clause controls', () => {
  it('renders one control pair for each stable source clause in interactive preview only', () => {
    const preview = compileTrustDeed(DEFAULT_TRUST_STATE, { interactive: true });
    const exported = compileTrustDeed(DEFAULT_TRUST_STATE);
    expect((preview.match(/data-trust-deed-clause=/g) || []).length).toBe(20);
    expect((preview.match(/data-clause-action="insert"/g) || []).length).toBe(20);
    expect((preview.match(/data-clause-action="delete"/g) || []).length).toBe(20);
    expect(exported).not.toContain('preview-clause-actions');
    expect(exported).not.toContain('contenteditable');
    expect(exported).not.toContain('preview-clause-action');
  });

  it('derives numbering from stable order and renders inserted text in preview and export', () => {
    let clauseLayout = { order: TRUST_DEED_CLAUSE_IDS, inserted: [], deleted: [] };
    clauseLayout = reducePreviewClauseLayout(clauseLayout, {
      type: 'insert-after', clauseId: TRUST_DEED_CLAUSE_IDS[0], newId: 'trust-deed-clause-inserted-1',
    });
    clauseLayout = reducePreviewClauseLayout(clauseLayout, {
      type: 'edit', clauseId: 'trust-deed-clause-inserted-1', text: 'Additional trustee provision.',
    });
    const preview = compileTrustDeed({ ...DEFAULT_TRUST_STATE, clauseLayout }, { interactive: true });
    const exported = compileTrustDeed({ ...DEFAULT_TRUST_STATE, clauseLayout });
    expect(preview).toContain('<span class="clause-number">2.</span> <span class="preview-inserted-text"');
    expect(preview).toContain('Additional trustee provision.');
    expect(exported).toContain('<span class="clause-number">2.</span> Additional trustee provision.');
    expect(exported).not.toContain('trust-deed-clause-inserted-1');
    expect(exported).not.toContain('contenteditable');
  });
});
