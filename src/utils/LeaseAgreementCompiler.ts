import type { LeaseParty, LeaseWizardState, PaymentInstallment } from '../types/leaseAgreementWizardTypes';
import { LEASE_AGREEMENT_CSS } from '../../shared/leaseAgreementStyles';

const raw = (value: unknown): string => String(value ?? '').trim();

const escapeHtml = (value: unknown): string => raw(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const safeValue = (value: unknown): string => escapeHtml(value);

const fieldSpan = (key: string, value: unknown, extraClass = ''): string => {
  const content = safeValue(value);
  return `<span data-field="${escapeHtml(key)}" class="draft-var${content ? '' : ' field-empty'}${extraClass ? ` ${extraClass}` : ''}">${content || '&nbsp;'}</span>`;
};

const ordinalDay = (day: number): string => {
  const suffix = day >= 11 && day <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] || 'th');
  return `${day}${suffix}`;
};

const parseIsoDate = (value: string): { day: number; month: number; year: number } | null => {
  const text = raw(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return { day, month, year };
};

/** Source-style opening date using ordinal day, abbreviated month, and year. */
const formatExecutionDate = (value: string): string => {
  const parts = parseIsoDate(value);
  if (!parts) return raw(value);
  const month = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)));
  return `${ordinalDay(parts.day)} ${month} ${parts.year}`;
};

/** Source-style occupation and installment date using day/month/year. */
const formatSlashDate = (value: string): string => {
  const parts = parseIsoDate(value);
  if (!parts) return raw(value);
  return `${parts.day}/${String(parts.month).padStart(2, '0')}/${parts.year}`;
};

/** Indian digit grouping without a symbol; fixed sentence text supplies "Rs" and "/-". */
const formatLeaseAmount = (value: number | ''): string => {
  if (value === '' || !Number.isFinite(value) || value <= 0) return '';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value);
};

const addressBlock = (key: string, value: string): string => {
  const lines = raw(value).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return `<p class="party-detail">${fieldSpan(key, '')}</p>`;
  return lines.map(line => `<p class="party-detail">${fieldSpan(key, line)}</p>`).join('\n');
};

const partyBlock = (role: 'lessor' | 'lessee', party: LeaseParty): string => {
  const relation = raw(party.relationLine)
    ? `<p class="party-detail">${fieldSpan(`${role}.relationLine`, party.relationLine)}</p>`
    : '';
  return `
<p class="party-name">${fieldSpan(`${role}.fullName`, party.fullName)}</p>
${relation}
<p class="party-detail">Aged about ${fieldSpan(`${role}.age`, party.age)} years,</p>
${addressBlock(`${role}.address`, party.address)}
<p class="party-detail">(Mob:- ${fieldSpan(`${role}.mobile`, party.mobile)})</p>`;
};

const paymentClause = (payment: PaymentInstallment, index: number): string => {
  const base = `financials.payments.${payment.id}`;
  const amount = formatLeaseAmount(payment.amount);
  return `<p class="payment-line">${index + 1}. A Sum of Rs ${fieldSpan(`${base}.amount`, amount)}/- by way of ${fieldSpan(`${base}.method`, payment.method)} on ${fieldSpan(`${base}.date`, formatSlashDate(payment.date))}.</p>`;
};

const numberedClause = (number: number, content: string): string =>
  `<p class="clause"><span class="clause-number">${number}.</span> ${content}</p>`;

const staticClauses = [
  'The Lessee shall keep the premises, its fittings and fixtures in good and tenantable conditions and shall not cause any damages to the same.',
  'The Lessee shall not make any permanent structural alterations or addition to the leased premises without the previous written consent of the same.',
  'The Lessee shall not sublet or under let the leased premises in any manner or under any circumstances.',
  'The Lessee intends to make any alternation or renovation to the schedule premises other than the condition stated in this lease agreement the lessee will obtain prior permission of lessor for the same and shall carry out the said alteration or renovation if permitted by lessor by writing.',
  'The Lessee shall use the premises for residential purpose. without causing any nuisance of annoyance to the lessor and to the neighbourers.',
  'The Lessee shall not sub-let assignee, or otherwise part with the possession of the premises to or in favour of any body else, and shall not put any name board or advertisement over the schedule premises.',
  'The schedule premises shall be used only for the above said lawful purpose and not unlawful activities. And lessee shall not store or keep any contraband goods or prohibited articles or inflammable or corrosive material or goods in the schedule premises, which is prohibited under law and which may cause damages to the schedule premises.',
  'The Lessor or his authorized agent shall have the right to enter upon the schedule premises at all reasonable times either to inspect the premises for satisfying themselves that the schedule premises being used and held in accordance with these presents or carrying out any works/repairs connected with other premises after due information in advance.',
  'In the event of any breach of terms of the agreement by the Lessee the Lessor is every liberty to terminate the tenancy at any time within the stipulated period. Further, in the event of any termination of tenancy either by the lessor or the Lessee shall give three months prior notice for termination of the tenancy.',
  'The Lessor is agreed that, the Lessee shall enjoy the schedule premises without any hindrance obstructions.',
  'The Lessors have right to deduct all the repair charges, painting and other damages caused to the building out of the lease amount.',
];

const heightScript = `<script>(function(){function report(){window.parent.postMessage({type:'lexdraft-iframe-height',height:document.documentElement.scrollHeight},'*')}window.addEventListener('load',report);new MutationObserver(report).observe(document.body,{childList:true,subtree:true,characterData:true});})();</script>`;

/** Deterministically compiles Lease Agreement state to the preview/persistence HTML. */
export function compileLeaseAgreement(state: LeaseWizardState): string {
  const words = raw(state.financials.totalLeaseAmountWords);
  const totalAmount = formatLeaseAmount(state.financials.totalLeaseAmount);
  const payments = state.financials.payments.map(paymentClause).join('\n');

  const clauseThree = `
<p class="clause"><span class="clause-number">3.</span> That the lessee has paid a sum of ${fieldSpan('financials.totalLeaseAmountWords', words)} in the following manner.</p>
${payments}
<p class="clause">Thus the lessor have received a total sum of Rs, ${fieldSpan('financials.totalLeaseAmount', totalAmount)}/-(${fieldSpan('financials.totalLeaseAmountWords', words)} only) towards the lease amount and acknowledge receipt of the said amount. And on receipt of the said amount, the lessors have permitted that lessee to occupy the schedule premises and accordingly the lessee have occupied the premises and have been in physical possession and enjoyment of the schedule premises.</p>`;

  const utilitiesClause = state.utilities.useStandardUtilitiesClause
    ? numberedClause(4, 'The lessee agreed to pay the electricity and the water charges as per the meter reading regularly and also one bore attached motor charges having common meters, hence the lessee agreed to pay motor charges by dividing both lessor and lessee.')
    : '';

  const customClauses = (state.utilities.additionalClauses || [])
    .filter(clause => raw(clause.text))
    .map((clause, index) => numberedClause(
      (state.utilities.useStandardUtilitiesClause ? 5 : 4) + index,
      fieldSpan(`utilities.additionalClauses.${clause.id}.text`, clause.text, 'custom-clause-text'),
    ));
  const customClauseCount = customClauses.length;

  const laterClauses = staticClauses.map((content, index) => {
    // The source clause list skips the mixed-span Clause 14 here; handled below.
    const sourceNumber = index < 9 ? index + 5 : index + 6;
    const displayNumber = sourceNumber + customClauseCount - (state.utilities.useStandardUtilitiesClause ? 0 : 1);
    return numberedClause(displayNumber, content);
  });

  const clauseFourteenNumber = (state.utilities.useStandardUtilitiesClause ? 14 : 13) + customClauseCount;
  const clauseFourteen = numberedClause(clauseFourteenNumber,
    `The land lord /lessors shall re-fund the leased amount of Rs ${fieldSpan('financials.totalLeaseAmount', totalAmount)}/-(${fieldSpan('financials.totalLeaseAmountWords', words)}) to the lessee at the time vacating the schedule premises without any interest. The lessee shall use the schedule premises only for residential purpose.`);

  const witnessLine = (slot: number): string => {
    const witness = state.witnesses[slot - 1];
    const name = witness && raw(witness.name)
      ? fieldSpan(`witnesses.${witness.id}.name`, witness.name)
      : '______________________________';
    return `<p class="witness-item">${slot}) ${name}</p>`;
  };

  const body = `
<p class="doc-title">LEASE AGREEMENT</p>
<p class="lead">THIS LEASE AGREEMENT is made and executed on ${fieldSpan('execution.executionDate', formatExecutionDate(state.execution.executionDate))} between –</p>
${partyBlock('lessor', state.lessor)}
<p class="hereinafter">Hereinafter called as party of the FIRST PART (which expression shall wherever the context so requires or admits mean and include its successors in interest executors, administrators, assignees, etc.)</p>
<p class="party-divider">AND:</p>
${partyBlock('lessee', state.lessee)}
<p class="hereinafter">Hereinafter called as party of the SECOND PART (which expression shall wherever the context so requires or admits mean and include its successors in interest executors, administrators, assignees, etc.)</p>
<p class="whereas">WHEREAS, the First Party is the Lessor who is absolute owner in peaceful possession and enjoyment of the House property situated at ${fieldSpan('premises.premisesAddress', state.premises.premisesAddress)} and lease premises consists of ${fieldSpan('premises.premisesComposition', state.premises.premisesComposition)}, morefully described hereunder called SCHEDULE PROPERTY.</p>
<p class="whereas">WHEREAS, the first party are the owners and the landlords of the property/premises described in the schedule here under, have offered to lease the same on the lease basis to the intending lessees.</p>
<p class="whereas">WHEREAS, the second party has agreed to be the lessee of the scheduled premises. Hence both parties have mutually agreed to enter into this lease agreement with the following terms and conditions.</p>
<p class="section-heading">TERMS AND CONDITIONS OF THIS RENTAL AGREEMENT:</p>
${numberedClause(1, `That term of lease is for a period of ${fieldSpan('term.termYears', state.term.termYears)} years from the date of occupation of the premises. The second party occupied the vacant possession of the premises on ${fieldSpan('term.occupationDate', formatSlashDate(state.term.occupationDate))}. The scheduled premises situated in the ground floor of the main building described in the schedule to this lease agreement.`)}
${numberedClause(2, 'The duration of the lease period may be extended with the mutual consent of both parties on execution of a new lease agreement with fresh terms and conditions.')}
${clauseThree}
${utilitiesClause}
${customClauses.join('\n')}
${laterClauses.slice(0, 9).join('\n')}
${clauseFourteen}
${laterClauses.slice(9).join('\n')}
<p class="schedule-title">SCHEDULE</p>
<p class="schedule-desc">All that piece and parcel of the house premises situated in ${fieldSpan('premises.premisesAddress', state.premises.premisesAddress)} measuring East to West ${fieldSpan('schedule.eastWestMeasurement', state.schedule.eastWestMeasurement)} and North to South ${fieldSpan('schedule.northSouthMeasurement', state.schedule.northSouthMeasurement)} consists of ${fieldSpan('schedule.buildingDescription', state.schedule.buildingDescription)}, bounded as follows:</p>
<p class="schedule-boundary">East by: ${fieldSpan('schedule.boundaryEast', state.schedule.boundaryEast)}</p>
<p class="schedule-boundary">West by: ${fieldSpan('schedule.boundaryWest', state.schedule.boundaryWest)}</p>
<p class="schedule-boundary">North by: ${fieldSpan('schedule.boundaryNorth', state.schedule.boundaryNorth)}</p>
<p class="schedule-boundary">South by: ${fieldSpan('schedule.boundarySouth', state.schedule.boundarySouth)}</p>
<p class="whereas">In witnesses whereof, both the parties have executed of this agreement of lease in the presence of attesting witnesses on the date, month and year as stated above.</p>
<p class="witness-label">WITNESSES:</p>
${witnessLine(1)}
${witnessLine(2)}
<p class="signature-heading">LESSOR</p><p class="signature-line">______________________________</p>
<p class="signature-heading">LESSEE</p><p class="signature-line">______________________________</p>
`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lease Agreement</title><style>${LEASE_AGREEMENT_CSS}</style></head><body><div class="page" data-lease-agreement-template="lease-agreement">${body}</div>${heightScript}</body></html>`;
}
