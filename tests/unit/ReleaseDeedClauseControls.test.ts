import { describe, expect, it } from 'vitest';
import { compileReleaseDeed, getReleaseDeedClauseOrder, wizardStateToReleaseDeedVariables } from '../../src/utils/ReleaseDeedCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';
import { DEFAULT_RELEASE_DEED_WIZARD_STATE } from '../../src/types/releaseDeedWizardTypes';

describe('Release Deed preview clause controls', () => {
  it('renders compact controls only in the interactive preview', () => {
    const state = { ...DEFAULT_RELEASE_DEED_WIZARD_STATE, releasors: [{ ...DEFAULT_RELEASE_DEED_WIZARD_STATE.releasors[0] }] };
    const preview = compileReleaseDeed(state, { interactive: true });
    const exported = compileReleaseDeed(state);

    expect((preview.match(/class="preview-clause-actions"/g) || []).length).toBe(8);
    expect(preview).toContain('min-width:44px;min-height:44px');
    expect(preview).not.toContain('contenteditable="plaintext-only"');
    expect(exported).not.toContain('preview-clause-actions');
    expect(exported).not.toContain('preview-clause-edit');
    expect(exported).not.toContain('contenteditable');
    expect(exported).toContain('In consideration thereof, the Releasors, out of their free will and consent');
  });

  it('inserts, edits, deletes, and renumbers by stable IDs in clause order', () => {
    const start = { order: getReleaseDeedClauseOrder(), inserted: [], deleted: [] };
    const inserted = reducePreviewClauseLayout(start, { type: 'insert-after', clauseId: 'clause-01', newId: 'user-clause-1' });
    const edited = reducePreviewClauseLayout(inserted, { type: 'edit', clauseId: 'user-clause-1', text: '<custom> clause' });
    const state = { ...DEFAULT_RELEASE_DEED_WIZARD_STATE, clauseLayout: edited, releasors: [{ ...DEFAULT_RELEASE_DEED_WIZARD_STATE.releasors[0] }] };
    const preview = compileReleaseDeed(state, { interactive: true });
    const exported = compileReleaseDeed(state);

    expect(getReleaseDeedClauseOrder(edited).slice(0, 3)).toEqual(['clause-01', 'user-clause-1', 'clause-02']);
    expect(preview).toContain('data-control-clause="user-clause-1"');
    expect(preview).toContain('&lt;custom&gt; clause');
    expect(exported).toContain('<span class="clause-number">2.</span> &lt;custom&gt; clause');
    expect(exported).not.toContain('user-clause-1');
    expect(wizardStateToReleaseDeedVariables(state).clauseLayout).toBe(JSON.stringify(edited));

    const deleted = reducePreviewClauseLayout(edited, { type: 'delete', clauseId: 'clause-01' });
    const afterDelete = compileReleaseDeed({ ...state, clauseLayout: deleted });
    expect(afterDelete).not.toContain('In consideration thereof, the Releasors');
    expect(afterDelete).toContain('<span class="clause-number">1.</span> &lt;custom&gt; clause');
  });
});
