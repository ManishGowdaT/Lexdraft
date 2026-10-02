import type { LeaseClauseLayout, LeaseParty, LeaseWizardState, LeaseWitness, PaymentInstallment } from '../types/leaseAgreementWizardTypes';
import { LEASE_AGREEMENT_CSS } from '../../shared/leaseAgreementStyles';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';
import { formatLongLegalDate } from '../../shared/legalDate';

const raw = (value: unknown): string => String(value ?? '').trim();
const completeAmountWords = (words: string): string => /^rupees\b/i.test(words.trim()) ? words.trim() : `Rupees ${words.trim()} only`;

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

const formatLeaseDate = (value: string): string => formatLongLegalDate(value) || raw(value);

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

const partyBlock = (role: 'lessor' | 'lessee', party: LeaseParty, fieldPrefix: string = role, index = 0): string => {
  const relation = raw(party.relationType) || raw(party.relationName)
    ? `<p class="party-detail">${fieldSpan(`${fieldPrefix}.relationType`, party.relationType)} ${fieldSpan(`${fieldPrefix}.relationName`, party.relationName)}</p>`
    : raw(party.relationLine)
      ? `<p class="party-detail">${fieldSpan(`${fieldPrefix}.relationLine`, party.relationLine)}</p>`
      : '';
  const salutation = raw(party.salutation) ? `${fieldSpan(`${fieldPrefix}.salutation`, party.salutation)} ` : '';
  return `
<p class="party-name">${index + 1}. ${salutation}${fieldSpan(`${fieldPrefix}.fullName`, party.fullName)}</p>
${relation}
<p class="party-detail">Aged about ${fieldSpan(`${fieldPrefix}.age`, party.age)} years,</p>
${addressBlock(`${fieldPrefix}.address`, party.address)}
<p class="party-detail">(Mob:- ${fieldSpan(`${fieldPrefix}.mobile`, party.mobile)})</p>`;
};

const partyRows = (state: LeaseWizardState, role: 'lessor' | 'lessee'): LeaseParty[] => {
  const rows = role === 'lessor' ? state.lessors : state.lessees;
  const legacy = role === 'lessor' ? state.lessor : state.lessee;
  return rows?.length ? rows : [legacy];
};
const renderPartyRows = (state: LeaseWizardState, role: 'lessor' | 'lessee'): string => partyRows(state, role)
  .map((party, index) => partyBlock(role, party, index === 0 ? role : `${role}s.${index}`, index)).join('\n');

const paymentClause = (payment: PaymentInstallment, index: number): string => {
  const base = `financials.payments.${payment.id}`;
  const amount = formatLeaseAmount(payment.amount);
  return `<p class="payment-line">${index + 1}. A Sum of Rs ${fieldSpan(`${base}.amount`, amount)}/- by way of ${fieldSpan(`${base}.method`, payment.method)} on ${fieldSpan(`${base}.date`, formatLeaseDate(payment.date))}.</p>`;
};

const numberedClause = (id: string, number: number, content: string, interactive: boolean, editable = false): string =>
  `<p class="clause"${interactive ? ` data-lease-clause="${escapeHtml(id)}"` : ''}><span class="clause-number">${number}.</span> ${editable ? `<span class="preview-inserted-text" data-control-clause="${escapeHtml(id)}" contenteditable="plaintext-only" spellcheck="true">${content}</span>` : content}${interactive ? renderInlineClauseControls(id) : ''}</p>`;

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

const scrollScript = String.raw`<script>(function(){
  var programmatic=false;
  var scrollTimer;
  function findField(key){return Array.prototype.slice.call(document.querySelectorAll('[data-field]')).find(function(item){return item.getAttribute('data-field')===key;});}
  function findText(text){
    if(!text)return null;
    var needle=String(text).toLowerCase();
    return Array.prototype.slice.call(document.querySelectorAll('.doc-title,.lead,.party-name,.whereas,.section-heading,.clause,.schedule-title,.schedule-desc,.witness-label,.witness-item'))
      .find(function(item){return String(item.textContent||'').toLowerCase().indexOf(needle)>=0;})||null;
  }
  function scrollTarget(data){
    var node=data.targetId&&document.getElementById(data.targetId);
    if(!node&&data.fieldKey)node=findField(data.fieldKey);
    if(!node)node=findText(data.targetText);
    if(!node)return;
    document.querySelectorAll('.field-active').forEach(function(item){item.classList.remove('field-active');});
    if(data.flash!==false){node.classList.add('field-active');setTimeout(function(){node.classList.remove('field-active');},1200);}
    programmatic=true;
    try{node.scrollIntoView({behavior:data.smooth===false?'auto':'smooth',block:'center',inline:'nearest'});}catch(e){node.scrollIntoView();}
    clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){programmatic=false;},500);
  }
  window.addEventListener('message',function(event){
    var data=event&&event.data;if(event.source!==window.parent||!data)return;
    if(data.type==='lexdraft-scroll-to')scrollTarget(data);
    else if(data.type==='lexdraft-restore-scroll'){
      programmatic=true;window.scrollTo(0,Number(data.scrollY)||0);clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){programmatic=false;},500);
    }
  });
  window.addEventListener('scroll',function(){
    if(programmatic)return;
    window.parent.postMessage({type:'lexdraft-preview-scroll-position',scrollY:window.scrollY||window.pageYOffset||0},'*');
  },{passive:true});
})();</script>`;

const defaultClauseOrder = (hasUtilities: boolean, customIds: string[]): string[] => [
  'lease-clause-1', 'lease-clause-2', 'lease-clause-3',
  ...(hasUtilities ? ['lease-clause-utilities'] : []),
  ...customIds.map(id => `custom-${id}`),
  ...staticClauses.slice(0, 9).map((_, index) => `lease-clause-static-${index + 1}`),
  'lease-clause-refund',
  ...staticClauses.slice(9).map((_, index) => `lease-clause-static-${index + 10}`),
];

const getClauseOrder = (layout: LeaseClauseLayout | undefined, activeIds: string[]): string[] => {
  const deleted = new Set(layout?.deleted || []);
  const active = activeIds.filter(id => !deleted.has(id));
  const insertedIds = (layout?.inserted || []).map(clause => clause.id);
  const available = new Set([...active, ...insertedIds]);
  const saved = (layout?.order || []).filter(id => available.has(id));
  const merged = [...saved];
  active.forEach((id, index) => {
    if (merged.includes(id)) return;
    const nextActive = active.slice(index + 1).find(candidate => merged.includes(candidate));
    if (nextActive) {
      merged.splice(merged.indexOf(nextActive), 0, id);
      return;
    }
    const previousActive = active.slice(0, index).reverse().find(candidate => merged.includes(candidate));
    if (previousActive) merged.splice(merged.indexOf(previousActive) + 1, 0, id);
    else merged.push(id);
  });
  insertedIds.forEach(id => { if (!merged.includes(id)) merged.push(id); });
  return merged;
};

export function getLeaseClauseOrder(state: LeaseWizardState): string[] {
  return getClauseOrder(state.clauseLayout, defaultClauseOrder(
    state.utilities.useStandardUtilitiesClause,
    (state.utilities.additionalClauses || []).filter(clause => raw(clause.text)).map(clause => clause.id),
  ));
}

/** Deterministically compiles Lease Agreement state to the preview/persistence HTML. */
export function compileLeaseAgreement(state: LeaseWizardState, options: { interactive?: boolean; clauseLayout?: LeaseClauseLayout } = {}): string {
  const interactive = options.interactive === true;
  const clauseLayout = options.clauseLayout ?? state.clauseLayout;
  const words = raw(state.financials.totalLeaseAmountWords);
  const totalAmount = formatLeaseAmount(state.financials.totalLeaseAmount);
  const payments = state.financials.payments.map(paymentClause).join('\n');

  const activeSourceIds = defaultClauseOrder(state.utilities.useStandardUtilitiesClause, (state.utilities.additionalClauses || []).filter(clause => raw(clause.text)).map(clause => clause.id));
  const order = getClauseOrder(clauseLayout, activeSourceIds);
  const insertedById = new Map((clauseLayout?.inserted || []).map(clause => [clause.id, clause.text]));
  const customById = new Map((state.utilities.additionalClauses || []).map(clause => [`custom-${clause.id}`, clause]));
  const clauseContent = new Map<string, string>();
  clauseContent.set('lease-clause-1', `That term of lease is for a period of ${fieldSpan('term.termYears', state.term.termYears)} years from the date of occupation of the premises. The second party occupied the vacant possession of the premises on ${fieldSpan('term.occupationDate', formatLeaseDate(state.term.occupationDate))}. The scheduled premises situated in the ground floor of the main building described in the schedule to this lease agreement.`);
  clauseContent.set('lease-clause-2', 'The duration of the lease period may be extended with the mutual consent of both parties on execution of a new lease agreement with fresh terms and conditions.');
  clauseContent.set('lease-clause-3', `<span data-clause-part="start">That the lessee has paid a sum of ${fieldSpan('financials.totalLeaseAmountWords', words)} in the following manner.</span>${payments ? `<span class="lease-payments">${payments}</span>` : ''}<span data-clause-part="end">Thus the lessor have received a total sum of Rs, ${fieldSpan('financials.totalLeaseAmount', totalAmount)}/-(${fieldSpan('financials.totalLeaseAmountWords', completeAmountWords(words))}) towards the lease amount and acknowledge receipt of the said amount. And on receipt of the said amount, the lessors have permitted that lessee to occupy the schedule premises and accordingly the lessee have occupied the premises and have been in physical possession and enjoyment of the schedule premises.</span>`);
  if (state.utilities.useStandardUtilitiesClause) clauseContent.set('lease-clause-utilities', 'The lessee agreed to pay the electricity and the water charges as per the meter reading regularly and also one bore attached motor charges having common meters, hence the lessee agreed to pay motor charges by dividing both lessor and lessee.');
  for (const [id, custom] of customById) if (raw(custom.text)) clauseContent.set(id, fieldSpan(`utilities.additionalClauses.${custom.id}.text`, custom.text, 'custom-clause-text'));
  staticClauses.forEach((text, index) => clauseContent.set(`lease-clause-static-${index + 1}`, text));
  clauseContent.set('lease-clause-refund', `The land lord /lessors shall re-fund the leased amount of Rs ${fieldSpan('financials.totalLeaseAmount', totalAmount)}/-(${fieldSpan('financials.totalLeaseAmountWords', completeAmountWords(words))}) to the lessee at the time vacating the schedule premises without any interest. The lessee shall use the schedule premises only for residential purpose.`);
  const terms = order.map((id, index) => {
    const sourceContent = clauseContent.get(id);
    const isInserted = insertedById.has(id);
    const text = isInserted ? escapeHtml(insertedById.get(id)) : sourceContent;
    if (text === undefined) return '';
    if (id === 'lease-clause-3') {
      return `<div class="lease-clause-group"${interactive ? ` data-lease-clause="${escapeHtml(id)}"` : ''}><p class="clause"><span class="clause-number">${index + 1}.</span> That the lessee has paid a sum of ${fieldSpan('financials.totalLeaseAmountWords', words)} in the following manner.</p>${payments}<p class="clause">Thus the lessor have received a total sum of Rs, ${fieldSpan('financials.totalLeaseAmount', totalAmount)}/-(${fieldSpan('financials.totalLeaseAmountWords', completeAmountWords(words))}) towards the lease amount and acknowledge receipt of the said amount. And on receipt of the said amount, the lessors have permitted that lessee to occupy the schedule premises and accordingly the lessee have occupied the premises and have been in physical possession and enjoyment of the schedule premises.${interactive ? renderInlineClauseControls(id) : ''}</p></div>`;
    }
    return numberedClause(id, index + 1, text, interactive, isInserted);
  }).join('\n');

  const witnessLine = (witness: LeaseWitness, slot: number): string => {
    const name = raw(witness.name)
      ? fieldSpan(`witnesses.${witness.id}.name`, witness.name)
      : '______________________________';
    return `<p class="witness-item">${slot}) ${name}</p>`;
  };

  const body = `
${state.execution.stampPaperSpace === 'yes' ? `<div data-field="execution.stampPaperSpace" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${interactive ? 'SPACE FOR STAMP PAPER' : ''}</div>` : ''}
<p class="doc-title">LEASE AGREEMENT</p>
<p class="lead">THIS LEASE AGREEMENT is made and executed on ${fieldSpan('execution.executionDate', formatLeaseDate(state.execution.executionDate))} between –</p>
${renderPartyRows(state, 'lessor')}
<p class="hereinafter">Hereinafter called as party of the FIRST PART (which expression shall wherever the context so requires or admits mean and include its successors in interest executors, administrators, assignees, etc.)</p>
<p class="party-divider">AND:</p>
${renderPartyRows(state, 'lessee')}
<p class="hereinafter">Hereinafter called as party of the SECOND PART (which expression shall wherever the context so requires or admits mean and include its successors in interest executors, administrators, assignees, etc.)</p>
<p class="whereas">WHEREAS, the First Party is the Lessor who is absolute owner in peaceful possession and enjoyment of the House property situated at ${fieldSpan('premises.premisesAddress', state.premises.premisesAddress)} and lease premises consists of ${fieldSpan('premises.premisesComposition', state.premises.premisesComposition)}, morefully described hereunder called SCHEDULE PROPERTY.</p>
<p class="whereas">WHEREAS, the first party are the owners and the landlords of the property/premises described in the schedule here under, have offered to lease the same on the lease basis to the intending lessees.</p>
<p class="whereas">WHEREAS, the second party has agreed to be the lessee of the scheduled premises. Hence both parties have mutually agreed to enter into this lease agreement with the following terms and conditions.</p>
<p class="section-heading">TERMS AND CONDITIONS OF THIS RENTAL AGREEMENT:</p>
<div id="lease-terms">${terms}</div>
<p class="schedule-title">SCHEDULE</p>
<p class="schedule-desc">All that piece and parcel of the house premises situated in ${fieldSpan('premises.premisesAddress', state.premises.premisesAddress)} measuring East to West ${fieldSpan('schedule.eastWestMeasurement', state.schedule.eastWestMeasurement)} and North to South ${fieldSpan('schedule.northSouthMeasurement', state.schedule.northSouthMeasurement)} consists of ${fieldSpan('schedule.buildingDescription', state.schedule.buildingDescription)}, bounded as follows:</p>
<p class="schedule-boundary">East by: ${fieldSpan('schedule.boundaryEast', state.schedule.boundaryEast)}</p>
<p class="schedule-boundary">West by: ${fieldSpan('schedule.boundaryWest', state.schedule.boundaryWest)}</p>
<p class="schedule-boundary">North by: ${fieldSpan('schedule.boundaryNorth', state.schedule.boundaryNorth)}</p>
<p class="schedule-boundary">South by: ${fieldSpan('schedule.boundarySouth', state.schedule.boundarySouth)}</p>
<p class="whereas">In witnesses whereof, both the parties have executed of this agreement of lease in the presence of attesting witnesses on the date, month and year as stated above.</p>
<p class="witness-label">WITNESSES:</p>
${state.witnesses.length ? state.witnesses.map((witness, index) => witnessLine(witness, index + 1)).join('\n') : [1, 2].map(slot => `<p class="witness-item">${slot}) ______________________________</p>`).join('\n')}
${partyRows(state, 'lessor').map((party, index) => `<p class="signature-heading">LESSOR${partyRows(state, 'lessor').length > 1 ? ` ${index + 1}` : ''}</p><p class="signature-line">${fieldSpan(index === 0 ? 'lessor.fullName' : `lessors.${index}.fullName`, party.fullName)} ______________________________</p>`).join('\n')}
${partyRows(state, 'lessee').map((party, index) => `<p class="signature-heading">LESSEE${partyRows(state, 'lessee').length > 1 ? ` ${index + 1}` : ''}</p><p class="signature-line">${fieldSpan(index === 0 ? 'lessee.fullName' : `lessees.${index}.fullName`, party.fullName)} ______________________________</p>`).join('\n')}
`;

  const controlsCss = interactive ? `<style>.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:5px;gap:2px;font-family:Arial,sans-serif}.preview-clause-actions button{box-sizing:border-box;min-width:44px;min-height:44px;padding:4px 7px;border:1px solid #0f766e;border-radius:5px;background:#fff;color:#0f766e;font-size:11px;font-weight:700;cursor:pointer}.preview-clause-actions button[data-clause-action="delete"]{border-color:#be123c;color:#be123c}.preview-clause-actions button:focus-visible{outline:2px solid #1d4ed8;outline-offset:2px}.preview-inserted-text:focus{outline:1px dashed #0f766e;background:#f0fdfa}.preview-inserted-text:empty{display:inline-block;min-width:8ch;min-height:1em;border-bottom:1px dashed #0f766e}.preview-inserted-text:empty::before{content:'Type clause';color:#64748b;font-style:italic}.lease-payments{display:block;padding-left:.35in}.lease-payments .payment-line{margin-left:0}</style>` : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lease Agreement</title><style>${LEASE_AGREEMENT_CSS}</style>${controlsCss}</head><body><div class="page" data-lease-agreement-template="lease-agreement">${body}</div>${interactive ? `${scrollScript}${PREVIEW_CLAUSE_BRIDGE_SCRIPT}` : ''}</body></html>`;
}
