import definitions from './builtin.generated.json';
import type { InputRule } from '../inputValidation';
import type { IntakeField } from './types';

// Explicit source paths: property, trust, organization and court names are not person names.
const people = new Set([
  'vendors.*.name', 'vendors.*.relativeName', 'purchasers.*.name', 'purchasers.*.relativeName',
  'donors.*.name', 'donors.*.relativeName', 'donees.*.name', 'donees.*.relativeName',
  'releasors.*.name', 'releasors.*.relativeName', 'releasees.*.name', 'releasees.*.relativeName',
  'mortgagors.*.fullName', 'mortgagors.*.relationName', 'mortgagees.*.fullName', 'mortgagees.*.relationName',
  'authors.*.fullName', 'authors.*.relationName', 'trustees.*.name', 'witnessEntries.*.name', 'witnesses.*.name',
  'testator.fullName', 'testator.relationshipName', 'beneficiaries.*.fullName',
  'beneficiaries.*.guardian.fullName', 'beneficiaries.*.guardian.relationshipName',
  'lessors.*.fullName', 'lessors.*.relationName', 'lessees.*.fullName', 'lessees.*.relationName',
  'principalEntries.*.name', 'principalEntries.*.relationName', 'attorneyEntries.*.name', 'attorneyEntries.*.relationName',
]);
const ages = new Set(['vendors.*.age', 'purchasers.*.age', 'donors.*.age', 'donees.*.age', 'releasors.*.age', 'releasees.*.age', 'mortgagors.*.ageYears', 'mortgagees.*.ageYears', 'testator.ageYears', 'beneficiaries.*.ageYears', 'lessors.*.age', 'lessees.*.age', 'principalEntries.*.age', 'attorneyEntries.*.age']);
const amounts = new Set(['rent', 'securityDepositAmount', 'totalSaleConsideration', 'advanceReceivedToDate', 'paymentInstallments.*.amount', 'loan.amountNumeric', 'insurance.coverAmount', 'property.marketValueNumeric', 'corpus.amountNumeric', 'financials.totalLeaseAmount', 'financials.payments.*.amount']);
const phones = new Set(['landlordPhone', 'tenantPhone', 'lessors.*.mobile', 'lessees.*.mobile']);
const emails = new Set(['landlordEmail', 'tenantEmail']);
const positiveIntegers = new Set(['governance.minTrustees', 'governance.maxTrustees', 'governance.meetingIntervalMonths', 'governance.noticeDays', 'governance.quorumNumber']);
const positiveAmounts = new Set(['loan.amountNumeric', 'insurance.coverAmount', 'property.marketValueNumeric', 'financials.totalLeaseAmount', 'financials.payments.*.amount']);
const policy = new Map<string, InputRule>();
const visit = (fields: typeof definitions[number]['fields']) => fields.forEach(f => {
  const path = f.mapping.statePath;
  const rule = people.has(path) ? 'person' : ages.has(path) ? 'age' : positiveIntegers.has(path) ? 'positiveInteger' : path === 'interest.rate' ? 'positiveRate' : positiveAmounts.has(path) ? 'positiveAmount' : amounts.has(path) ? 'amount' : phones.has(path) ? 'phone' : emails.has(path) ? 'email' : undefined;
  if (rule) policy.set(f.id, rule);
  visit(f.children as typeof fields);
});
definitions.forEach(d => visit(d.fields));
/** Unknown/Studio inputs keep their declared constraints; no name inference. */
export function inputRuleFor(field: Pick<IntakeField, 'id'>): InputRule | undefined { return policy.get(field.id); }

/** Existing numeric/words relationships only. Paths are reviewed against source controls. */
export const amountWordPaths: Record<string, Record<string, string>> = {
  sale: { totalSaleConsideration: 'totalSaleConsiderationInWords', advanceReceivedToDate: 'advanceReceivedInWords', 'paymentInstallments.*.amount': 'paymentInstallments.*.amountInWords' },
  mortgage: { 'loan.amountNumeric': 'loan.amountWords', 'property.marketValueNumeric': 'property.marketValueWords' },
  trust: { 'corpus.amountNumeric': 'corpus.amountWords' },
  lease: { 'financials.totalLeaseAmount': 'financials.totalLeaseAmountWords' },
};
const wordIds = new Map<string, string>();
definitions.forEach(d => {
  const flat: { id: string; mapping: { statePath: string }; children: unknown[] }[] = [];
  const flatten = (fs: typeof d.fields) => fs.forEach(f => { flat.push(f); flatten(f.children as typeof fs); });
  flatten(d.fields);
  for (const [source, target] of Object.entries(amountWordPaths[d.agreement] ?? {})) {
    const a = flat.find(f => f.mapping.statePath === source), b = flat.find(f => f.mapping.statePath === target);
    if (a && b) wordIds.set(a.id, b.id);
  }
});
export const wordsFieldFor = (id: string) => wordIds.get(id);
