import { describe, expect, it } from 'vitest';
import { DEFAULT_LEASE_STATE } from '../../src/types/leaseAgreementWizardTypes';
import { compileLeaseAgreement, getLeaseClauseOrder } from '../../src/utils/LeaseAgreementCompiler';
import { reducePreviewClauseLayout } from '../../src/utils/previewClauseState';

describe('Lease Agreement preview clauses', () => {
  it('formats every selected execution, occupation, and payment date in long ordinal form', () => {
    const state = {
      ...DEFAULT_LEASE_STATE,
      execution: { executionDate: '2026-09-25' },
      term: { ...DEFAULT_LEASE_STATE.term, occupationDate: '2026-09-01' },
      financials: {
        ...DEFAULT_LEASE_STATE.financials,
        payments: [{ id: 'payment-test', amount: 1000, method: 'cash', date: '2026-09-02' }],
      },
    };
    const html = compileLeaseAgreement(state);
    expect(html).toContain('data-field="execution.executionDate" class="draft-var">25th day of September, 2026</span>');
    expect(html).toContain('data-field="term.occupationDate" class="draft-var">1st day of September, 2026</span>');
    expect(html).toContain('data-field="financials.payments.payment-test.date" class="draft-var">2nd day of September, 2026</span>');
    expect(html).not.toContain('2026-09-25');
    expect(state.execution.executionDate).toBe('2026-09-25');
  });

  it('renders inline controls only in preview output and numbers the terms in order', () => {
    const preview = compileLeaseAgreement(DEFAULT_LEASE_STATE, { interactive: true });
    const exported = compileLeaseAgreement(DEFAULT_LEASE_STATE);

    expect(preview.match(/aria-label="Insert clause after this clause"/g)).toHaveLength(15);
    expect(preview.match(/aria-label="Delete this clause"/g)).toHaveLength(15);
    expect(preview).toContain('min-width:44px;min-height:44px');
    expect(exported).not.toContain('data-clause-action');
    expect(exported).not.toContain('data-lease-clause');
    expect(exported).not.toContain('contenteditable');
    expect(exported).not.toContain('preview-clause-action');
    expect(exported).toContain('class="clause-number">1.</span> That term of lease');
    expect(exported).toContain('class="clause-number">15.</span> The Lessors have right');
    expect(exported).toContain('The Lessee shall not sublet or under let the leased premises in any manner or under any circumstances.');
  });

  it('inserts after the selected stable ID, edits only inserted text, and deletes only the selected ID', () => {
    const initialOrder = getLeaseClauseOrder(DEFAULT_LEASE_STATE);
    const base = { order: initialOrder, inserted: [], deleted: [] };
    const withInserted = reducePreviewClauseLayout(base, { type: 'insert-after', clauseId: initialOrder[2], newId: 'preview-clause-test' });

    expect(withInserted.order.slice(2, 5)).toEqual([initialOrder[2], 'preview-clause-test', initialOrder[3]]);
    expect(reducePreviewClauseLayout(withInserted, { type: 'edit', clauseId: 'preview-clause-test', text: 'Additional obligation' }).inserted)
      .toEqual([{ id: 'preview-clause-test', text: 'Additional obligation' }]);

    const deleted = reducePreviewClauseLayout(withInserted, { type: 'delete', clauseId: initialOrder[0] });
    expect(deleted.order).not.toContain(initialOrder[0]);
    expect(deleted.order).toContain('preview-clause-test');
    expect(deleted.deleted).toContain(initialOrder[0]);
  });

  it('persists inserted clause text and order in the wizard state serialization', () => {
    const clauseLayout = {
      order: [...getLeaseClauseOrder(DEFAULT_LEASE_STATE).slice(0, 1), 'preview-clause-saved', ...getLeaseClauseOrder(DEFAULT_LEASE_STATE).slice(1)],
      inserted: [{ id: 'preview-clause-saved', text: 'Keep premises secure' }],
      deleted: [],
    };
    const state = { ...DEFAULT_LEASE_STATE, clauseLayout };
    const serializedState = JSON.parse(JSON.stringify(state));
    const output = compileLeaseAgreement(state);

    expect(serializedState.clauseLayout).toEqual(clauseLayout);
    expect(output).toContain('Keep premises secure');
    expect(output).toContain('class="clause-number">2.</span> <span class="preview-inserted-text" data-control-clause="preview-clause-saved" contenteditable="plaintext-only" spellcheck="true">Keep premises secure</span>');
  });
});
