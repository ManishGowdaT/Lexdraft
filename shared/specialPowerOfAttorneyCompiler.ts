import { composeSpecialPowerOfAttorneyValues, type SpecialPowerOfAttorneyFormState } from './specialPowerOfAttorney';
import type { PreviewClauseLayout } from './previewClauses';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';

export type SpecialPowerOfAttorneyClauseLayout = PreviewClauseLayout<{ id: string; text: string }>;
export const SPECIAL_POWER_OF_ATTORNEY_CLAUSE_IDS = Array.from({ length: 10 }, (_, index) => `spa-power-${String(index + 1).padStart(2, '0')}`);
const previewControlsCss = '.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:6px;gap:2px;font-family:Arial,sans-serif}.preview-clause-actions button{box-sizing:border-box;min-width:44px;min-height:44px;padding:4px 7px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font:600 11px Arial,sans-serif;cursor:pointer}.preview-clause-actions button:first-child{color:#047857;font-size:18px}.preview-clause-actions button:last-child{color:#b91c1c}.preview-clause-actions button:focus-visible,.preview-inserted-text:focus-visible{outline:2px solid #059669;outline-offset:2px}.preview-inserted-text{white-space:pre-wrap;outline:none}';

export function getSpecialPowerOfAttorneyClauseOrder(layout?: SpecialPowerOfAttorneyClauseLayout): string[] {
  const deleted = new Set(layout?.deleted || []);
  const source = SPECIAL_POWER_OF_ATTORNEY_CLAUSE_IDS.filter(id => !deleted.has(id));
  const inserted = (layout?.inserted || []).map(clause => clause.id);
  const available = new Set([...source, ...inserted]);
  const order = (layout?.order || []).filter(id => available.has(id));
  source.forEach((id, index) => {
    if (order.includes(id)) return;
    const next = source.slice(index + 1).find(candidate => order.includes(candidate));
    const previous = source.slice(0, index).reverse().find(candidate => order.includes(candidate));
    if (next) order.splice(order.indexOf(next), 0, id);
    else if (previous) order.splice(order.indexOf(previous) + 1, 0, id);
    else order.push(id);
  });
  inserted.forEach(id => { if (!order.includes(id)) order.push(id); });
  return order;
}

const text = (value: unknown): string => String(value ?? '').trim();
const escapeHtml = (value: unknown): string => text(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const field = (key: string, value: unknown): string => {
  const content = escapeHtml(value);
  return `<span data-field="${escapeHtml(key)}" class="draft-var${content ? '' : ' field-empty'}">${content || '&nbsp;'}</span>`;
};

const relation = (typeKey: string, nameKey: string, kind: string, name: string): string => `${field(typeKey, kind)} ${field(nameKey, name)}`;

const css = `
*,*::before,*::after{box-sizing:border-box}
html{background:#d0d0d0;padding:24px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:transparent;color:#111;font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:12pt;line-height:1.8}
.page{width:8.268in;max-width:calc(100vw - 32px);min-height:11.693in;margin:0 auto;padding:.793in .784in .805in .787in;background:#fff;box-shadow:0 2px 18px rgba(0,0,0,.18)}
.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;border:1px solid #c8d0d8;color:#666;font:600 10pt Cambria,serif;text-align:center;page-break-inside:avoid;break-inside:avoid}
p{margin:0}.title{text-align:center;font-weight:700;text-decoration:underline;margin-bottom:14pt}.lead,.recital,.power,.schedule-copy,.closing{margin:0 0 10pt;text-align:justify;text-justify:inter-word;line-height:1.8}.label{margin:0 0 7pt}.party{margin:0 0 2pt 1.2in}.principal{margin-bottom:20pt}.attorney{margin:0 0 20pt}.appointment{margin:8pt 0 10pt}.powers{margin-top:18pt}.power{display:grid;grid-template-columns:.42in 1fr;gap:0 8pt;white-space:normal}.power-number{white-space:nowrap}.schedule-title{text-align:center;text-decoration:underline;font-weight:700;margin:22pt 0 12pt}.schedule-copy{margin-bottom:8pt}.boundary{margin:0 0 5pt 18pt}.stamp-duty{margin:24pt 0 16pt}.signing{margin-top:18pt}.signature-label{margin:10pt 0 24pt}.witnesses{margin-top:16pt}.witness-line{margin:28pt 0 4pt}.draft-var{font-weight:700}.field-empty{display:inline-block;min-width:.6in;border-bottom:1px solid #999;font-weight:400;vertical-align:baseline}.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@page{size:A4;margin:20mm}@media print{html{background:#fff;padding:0}.page{width:auto;max-width:none;min-height:0;margin:0;padding:0;box-shadow:none}}
`;

const scrollScript = String.raw`<script>(function(){
  var programmatic=false,scrollTimer;
  function findField(key){return Array.prototype.slice.call(document.querySelectorAll('[data-field]')).find(function(n){return n.getAttribute('data-field')===key;});}
  function clearActive(){document.querySelectorAll('.field-active').forEach(function(n){n.classList.remove('field-active');});}
  function scrollTo(data){var node=data.fieldKey&&findField(data.fieldKey);if(!node)return;clearActive();if(data.flash!==false){node.classList.add('field-active');setTimeout(function(){node.classList.remove('field-active');},1200);}programmatic=true;node.scrollIntoView({behavior:data.smooth===false?'auto':'smooth',block:'center'});clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){programmatic=false;},500);}
  window.addEventListener('message',function(e){if(e.source!==window.parent||!e.data)return;if(e.data.type==='lexdraft-scroll-to')scrollTo(e.data);else if(e.data.type==='lexdraft-restore-scroll'){programmatic=true;window.scrollTo(0,Number(e.data.scrollY)||0);clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){programmatic=false;},500);}});
  window.addEventListener('scroll',function(){if(!programmatic)window.parent.postMessage({type:'lexdraft-preview-scroll-position',scrollY:window.scrollY||window.pageYOffset||0},'*');},{passive:true});
})();</script>`;

const powers = (values: Record<string, string>): string[] => [
  `To engage any Advocate/s, pleader, Vakil to Act and plead whenever my attorney thinks proper to do so.`,
  `My attorney is authorized to comprise the above appeal.`,
  `My attorney is authorised to appear before the mediation, Lok-Adalath and other authorities and to comprise the case sign the agreement of comprise, attend the court sign the order sheet, and to do all other legal acts for effective adjudication or comprise the dispute, case etc.`,
  `To represent me before any court of law (civil, tribunal or criminal), for all purposes in connection with all legal proceedings.`,
  `To sign and verify any pleadings, applications, petitions, plaint and affidavit. To give Evidence, sworn statement on my behalf and to tender any documents to the court on my behalf.`,
  `To take up any order or decree in Revision or Appeal to Higher courts or Appellate Authority and prosecute the same and to sign and verify the pleadings on my behalf.`,
  `To execute any order and decree against the opposite parties.`,
  `To receive compensation, to settle, compromise, compound or withdraw the cases in any manner.`,
  `To file vakalath in appeal no. ${field('case_context.appeal_number', values['case_context.appeal_number'])} pending before the ${field('case_context.authority_short_name', values['case_context.authority_short_name'])}, ${field('case_context.authority_location', values['case_context.authority_location'])}, to file objection and written arguments, to produce documents and to contest the case in all stages required as the circumstances demands.`,
  `Generally, to do all other lawful acts deeds and things in connection with the effective conduct of the cases. As the principal could do the same if the principal were personally present and all and whatever said attorney shall lawfully do, the principal do hereby agree to ratify and confirm.`,
];

/** Deterministic, code-authored SPA HTML compiler shared by client preview and server validation. */
export function compileSpecialPowerOfAttorney(state: SpecialPowerOfAttorneyFormState, options: { interactive?: boolean; clauseLayout?: SpecialPowerOfAttorneyClauseLayout } = {}): string {
  const values = composeSpecialPowerOfAttorneyValues(state);
  const date = `${values['execution.day_number']}${values['execution.day_suffix']}`;
  const sourcePowers = powers(values);
  const layout = options.clauseLayout ?? state.clauseLayout;
  const inserted = new Map((layout?.inserted || []).map(clause => [clause.id, clause.text]));
  const powersById = new Map(SPECIAL_POWER_OF_ATTORNEY_CLAUSE_IDS.map((id, index) => [id, sourcePowers[index]]));
  const powersHtml = getSpecialPowerOfAttorneyClauseOrder(layout).map((id, index) => {
    const source = powersById.get(id);
    const isInserted = inserted.has(id);
    if (source === undefined && !isInserted) return '';
    const content = isInserted
      ? options.interactive
        ? `<span class="preview-inserted-text" data-control-clause="${escapeHtml(id)}" contenteditable="plaintext-only" spellcheck="true">${escapeHtml(inserted.get(id) || '')}</span>`
        : escapeHtml(inserted.get(id) || '')
      : source;
    const previewId = options.interactive ? ` data-spa-clause="${escapeHtml(id)}"` : '';
    const actions = options.interactive ? renderInlineClauseControls(id) : '';
    return `<p class="power"${previewId}><span class="power-number">${index + 1}.</span><span class="power-text">${content}${actions}</span></p>`;
  }).join('\n');
  const interactiveCss = options.interactive
    ? `${previewControlsCss}.power-text{min-width:0}.preview-inserted-text{display:inline-block;min-width:8ch}`
    : '';
  const body = `
<main class="page" data-special-power-of-attorney="v1">
  ${state.stampPaperSpace === 'yes' ? `<div data-field="stampPaperSpace" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${options.interactive ? 'SPACE FOR STAMP PAPER' : ''}</div>` : ''}
  <h1 class="title">SPECIAL POWER OF ATTORNEY</h1>
  <p class="lead">Know all men by these presents that this SPA is made and executed on this ${field('execution.date', date)} Day of ${field('execution.month_year', values['execution.month_year'])} at ${field('execution.place', values['execution.place'])}.</p>
  <p class="label">By</p>
  <div class="principal">
    <p class="party">1. ${field('principal.title', state.principalTitle)} ${field('principal.full_name', state.principalName)}</p>
    <p class="party">${relation('principal.relation_type', 'principal.relation_name', state.principalRelationType, state.principalRelationName)}</p>
    <p class="party">Aged about ${field('principal.age_years', state.principalAge)} years,</p>
    <p class="party">R/at ${field('principal.address_line_1', state.principalAddressLine1)}</p>
    <p class="party">${field('principal.address_line_2', state.principalAddressLine2)}</p>
  </div>
  ${(state.principalEntries || []).slice(1).map((party, offset) => { const i = offset + 1, base = `principalEntries.${i}`; return `<div class="principal"><p class="party">${i + 1}. ${field(`${base}.title`, party.title)} ${field(`${base}.full_name`, party.name)}</p><p class="party">${relation(`${base}.relation_type`, `${base}.relation_name`, party.relationType, party.relationName)}</p><p class="party">Aged about ${field(`${base}.age_years`, party.age)} years,</p><p class="party">R/at ${field(`${base}.address_line_1`, party.addressLine1)}</p><p class="party">${field(`${base}.address_line_2`, party.addressLine2)}</p></div>`; }).join('\n')}
  <p class="appointment">Do hereby nominate, constitute and appoint</p>
  <div class="attorney">
    <p class="party">1. ${field('attorney.title', state.attorneyTitle)} ${field('attorney.full_name', state.attorneyName)}</p>
    <p class="party">${relation('attorney.relation_type', 'attorney.relation_name', state.attorneyRelationType, state.attorneyRelationName)}</p>
    <p class="party">Aged about ${field('attorney.age_years', state.attorneyAge)} years,</p>
    <p class="party">R/at ${field('attorney.address_line_1', state.attorneyAddressLine1)}</p>
    <p class="party">${field('attorney.address_line_2', state.attorneyAddressLine2)}</p>
  </div>
  ${(state.attorneyEntries || []).slice(1).map((party, offset) => { const i = offset + 1, base = `attorneyEntries.${i}`; return `<div class="attorney"><p class="party">${i + 1}. ${field(`${base}.title`, party.title)} ${field(`${base}.full_name`, party.name)}</p><p class="party">${relation(`${base}.relation_type`, `${base}.relation_name`, party.relationType, party.relationName)}</p><p class="party">Aged about ${field(`${base}.age_years`, party.age)} years,</p><p class="party">R/at ${field(`${base}.address_line_1`, party.addressLine1)}</p><p class="party">${field(`${base}.address_line_2`, party.addressLine2)}</p></div>`; }).join('\n')}
  <p class="lead">As My Attorney to do the following Acts and Deeds in my name and on my behalf.</p>
  <p class="recital">Whereas, ${field('case_context.appellant_name', state.appellantName)} has filed an Appeal no. ${field('case_context.appeal_number', state.appealNumber)} before the ${field('case_context.authority_name', state.authorityName)} in which I am the ${field('case_context.respondent_number', state.respondentOrdinal)} Respondent. I am unable to appear on all date of hearing to contest the case due to my ${field('case_context.absence_reason', state.absenceReason)}. Hence it is my desire to appoint ${field('attorney.full_name', state.attorneyName)}${(state.attorneyEntries || []).slice(1).map((party, offset) => `${offset === 0 ? ' and ' : ', '}${field(`attorneyEntries.${offset + 1}.full_name`, party.name)}`).join('')} as my law full attorney to do the following acts and deeds.</p>
  <section class="powers" aria-label="Powers"><h2 class="sr-only">Powers</h2>${powersHtml}</section>
  <h2 class="schedule-title">SCHEDULE</h2>
  <p class="schedule-copy">All the piece and parcel of immovable property bearing No. ${field('schedule.property_number', state.propertyNumber)}*<br>Measuring ${field('schedule.measurement', state.measurement)}</p>
  <p class="schedule-copy">Bounded by: -</p>
  <p class="boundary">On the East: ${field('schedule.boundary_east', state.boundaryEast)}</p>
  <p class="boundary">On the West: ${field('schedule.boundary_west', state.boundaryWest)}</p>
  <p class="boundary">On the South: ${field('schedule.boundary_south', state.boundarySouth)}</p>
  <p class="boundary">On the North: ${field('schedule.boundary_north', state.boundaryNorth)}</p>
  <p class="stamp-duty">Stamp duty paid as per Article 41(f) of the Schedule to the Karnataka Stamp Act, 1957.</p>
  <p class="closing">In witnesses whereof, I have executed this Special Power of Attorney out of my own free will and wish and volition, on this Day month and year first above mentioned.</p>
  <div class="signing">${(state.principalEntries?.length || 0) > 1 ? `<p class="signature-label">Principal Signatures</p>${state.principalEntries!.map((party, index) => `<p class="witness-line">Principal ${index + 1}: ${field(index === 0 ? 'principal.full_name' : `principalEntries.${index}.full_name`, party.name)}</p>`).join('')}` : ''}<p class="signature-label">${(state.attorneyEntries?.length || 0) > 1 ? 'Specimen Signatures of the<br>Attorney Holders' : 'Specimen Signature of the<br>Attorney Holder'}</p>${(state.attorneyEntries?.length || 0) > 1 ? state.attorneyEntries!.map((party, index) => `<p class="witness-line">Attorney Holder ${index + 1}: ${field(index === 0 ? 'attorney.full_name' : `attorneyEntries.${index}.full_name`, party.name)}</p>`).join('') : ''}<p class="witnesses"><u>WITNESSES :</u></p>${(state.witnessEntries?.length ? state.witnessEntries : [{ id: 'legacy-1', name: state.witness1Name }, { id: 'legacy-2', name: state.witness2Name }]).map((witness, index) => `<p class="witness-line">${index + 1}. ${field(state.witnessEntries?.length ? `witnessEntries.${index}.name` : index === 0 ? 'witnesses.witness_1_name' : 'witnesses.witness_2_name', witness.name)}</p>`).join('')}</div>
</main>`;
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="special-power-of-attorney-version" content="1.0"><title>Special Power of Attorney</title><style>${css}${interactiveCss}</style></head><body>${body}${options.interactive ? scrollScript : ''}${options.interactive ? PREVIEW_CLAUSE_BRIDGE_SCRIPT : ''}</body></html>`;
}
