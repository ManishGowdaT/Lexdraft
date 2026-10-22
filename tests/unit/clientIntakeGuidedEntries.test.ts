import { describe, expect, it } from 'vitest';
import { entryMessages } from '../../src/components/client-intake/intakePresentation';
import trust from '../fixtures/client-intake-ui/trust.json';
import sale from '../fixtures/client-intake-ui/sale.json';
import type { IntakeFormField } from '../../src/components/client-intake/IntakeFormFields';
describe('guided entry presentation keeps existing validation and data', () => {
  it('identifies unfinished entries without changing IDs or order', () => {
    const f = trust.fields.find(f => f.type === 'repeater') as IntakeFormField;
    const rows = [{ _rowId: '00000000-0000-4000-8000-000000000001' }, { _rowId: '00000000-0000-4000-8000-000000000002' }];
    const before = JSON.stringify(rows);
    expect(entryMessages(f, rows, {}).every(messages => messages.length > 0)).toBe(true);
    expect(JSON.stringify(rows)).toBe(before);
  });
  it('uses row conditions without treating hidden payment references as required', () => {
    const f = sale.fields.find(f => f.label === 'Payment installments') as IntakeFormField;
    const rows = [{ 'sale:paymentInstallments.*.paymentMethod': 'cash', 'sale:paymentInstallments.*.amount': 42, 'sale:paymentInstallments.*.amountInWords': 'Forty two' }];
    expect(entryMessages(f, rows, {})).toEqual([[]]);
  });
  it('does not impose collection minItems on each otherwise complete row', () => {
    const f = trust.fields.find(f => f.type === 'repeater') as IntakeFormField;
    const row = (trust.answers as Record<string, unknown>)[f.id] as Record<string, string>[];
    expect(entryMessages({ ...f, constraints: { ...f.constraints, minItems: 5 } }, row, trust.answers)).toEqual(row.map(() => []));
  });
});
