import type { GiftDeedClauseLayout, GiftDeedGenderProfile, GiftDeedWizardState } from '../types/giftDeedWizardTypes';
import { GIFT_DEED_CLAUSE_VARIANT_VERSION } from '../config/agreements/giftDeedConfig';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';
import { formatLongLegalDate } from '../../shared/legalDate';

const raw = (value: unknown): string => String(value ?? '').trim();
const esc = (value: unknown): string => raw(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const fld = (key: string, value: unknown): string => {
  const content = raw(value);
  return `<span data-field="${esc(key)}" class="draft-var${content ? '' : ' field-empty'}">${content ? esc(content) : '&nbsp;'}</span>`;
};

const genderGrammar = (gender: GiftDeedGenderProfile) => gender === 'female'
  ? { subject: 'she', object: 'her', possessive: 'her', honorific: 'Smt.' }
  : gender === 'male'
    ? { subject: 'he', object: 'him', possessive: 'his', honorific: 'Sri.' }
    : { subject: 'they', object: 'them', possessive: 'their', honorific: '' };

const partyGender = (salutation: string, legacyGender: GiftDeedGenderProfile): GiftDeedGenderProfile => {
  const title = raw(salutation).toLowerCase();
  if (['sri.', 'mr.'].includes(title)) return 'male';
  if (['smt.', 'mrs.', 'ms.'].includes(title)) return 'female';
  return legacyGender;
};

const partyGrammar = (salutation: string, legacyGender: GiftDeedGenderProfile) =>
  genderGrammar(partyGender(salutation, legacyGender));

const partyHonorific = (salutation: string, gender: GiftDeedGenderProfile): string =>
  raw(salutation) || genderGrammar(gender).honorific;

const address = (key: string, value: string, css = 'party-detail') => {
  const lines = raw(value).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return `<p class="${css}">${fld(key, '')}</p>`;
  return lines.map(line => `<p class="${css}">${fld(key, line)}</p>`).join('\n');
};

const executionDate = (state: GiftDeedWizardState): string => {
  return formatLongLegalDate(state.executionDate) || raw(state.executionDate);
};

const deedDate = (value: string): string => formatLongLegalDate(value) || raw(value);

const titleHistory = (state: GiftDeedWizardState) => `
<p class="whereas"><strong>WHEREAS</strong>, the ${fld('donorName', state.donorName)} is the absolute owner in possession and enjoyment of the property bearing ${state.houseListNumber ? `house list no. ${fld('houseListNumber', state.houseListNumber)}, ` : ''}site No. ${fld('siteNumbers', state.siteNumbers)}, situated at ${fld('propertyVillage', state.propertyVillage)} village, ${fld('propertyHobli', state.propertyHobli)} Hobli, ${fld('propertyTaluk', state.propertyTaluk)} Taluk, ${fld('propertyDistrictCity', state.propertyDistrictCity)} District, morefully described in the schedule hereunder and hereinafter referred to as the &ldquo;schedule property&rdquo; having acquired the same under registered sale deed dated ${fld('priorSaleDeedDate', deedDate(state.priorSaleDeedDate))}, registered on ${fld('priorRegistrationDate', deedDate(state.priorRegistrationDate))}, registered as Document no. ${fld('priorDocumentNumber', state.priorDocumentNumber)}, Book No. ${fld('priorBookNumber', state.priorBookNumber)}, Page Nos. ${fld('priorPageNumbers', state.priorPageNumbers)}, Volume ${fld('priorVolumeNumber', state.priorVolumeNumber)}, registered in the office of the Sub-Registrar, ${fld('priorSubRegistrarOffice', state.priorSubRegistrarOffice)}.</p>
${state.includePropertyNatureRecital && raw(state.propertyNatureRecital) ? `<p class="whereas"><strong>WHEREAS</strong>, ${fld('propertyNatureRecital', state.propertyNatureRecital)}.</p>` : ''}
${state.includeRelationshipRecital && raw(state.relationshipToDonor) ? `<p class="whereas"><strong>WHEREAS</strong>, the Donee is the ${fld('relationshipToDonor', state.relationshipToDonor)} of the Donor, the Donor has decided to gift the schedule property in favour of the Donee forever, which has been accepted by the Donee.</p>` : ''}
`;

type GiftDeedSourceClause = { id: string; content: string };

const operativeClauseSources = (state: GiftDeedWizardState): GiftDeedSourceClause[] => {
  const donor = partyGrammar(state.donorSalutation, state.donorGender);
  const donee = partyGrammar(state.doneeSalutation, state.doneeGender);
  const clauses: GiftDeedSourceClause[] = [
    { id: 'gift-clause-01', content: `That in pursuance of the said intention, the Donor has this day gifted the schedule property in favour of the Donee herein and the Donee herein has accepted and acknowledged the receipt of the same. The Donor being the absolute owner in possession and enjoyment of the same has conveyed, transferred, given and gifted the schedule property in favour of the Donee herein TO HAVE AND TO HOLD the same as ${donee.possessive} absolute owner with all its rights, liabilities, easements, hereditaments, ways, water courses etc., free from all encumbrances.` },
  ];
  if (state.possessionHandedOver === 'yes') clauses.push({ id: 'gift-clause-possession', content: 'The Donor has this day handed over the physical possession of the schedule property to the Donee herein and the Donee herein acknowledges for having taken delivery of the schedule property as a gift.' });
  clauses.push(
    { id: 'gift-clause-03', content: `The Donor assures the Donee that the schedule property is ${donor.possessive} personal and absolute property and no other persons other than the Donor has/have any manner of claim, right, title or interest over the same.` },
    { id: 'gift-clause-04', content: `The Donor assures the Donee that ${donor.subject} has clear, valid, subsisting and marketable title in relation to the schedule property and that there is no legal impediment to gift the schedule property in favour of the Donee herein.` },
    { id: 'gift-clause-05', content: 'The Donor assures the Donee that the schedule property is free from all encumbrances of whatsoever nature such as court attachment, minor&rsquo;s claim, maintenance claim, charge, lies pendants etc.,' },
    { id: 'gift-clause-06', content: 'The Donee shall pay all taxes payable in respect of the schedule property in future.' },
    { id: 'gift-clause-07', content: 'The Donor assures the Donee that the schedule property is free from defects. However, if any defects notified subsequently if any, the Donor herein undertakes to settle all disputes defects arising from the claim of third parties.' },
    { id: 'gift-clause-08', content: `The Donee shall henceforth be entitled to quietly and peacefully hold, possess, enjoy and exploit the schedule property as ${donee.possessive} absolute owner thereof from this day onwards and ${donee.subject} shall be entitled to get the khata in ${donee.possessive} name, in the records of the Bhruhat Bengaluru Mahanagara Palike or any authorities concerned.` },
    { id: 'gift-clause-09', content: 'The Donor affirms that there is no undue influence, coercion, misrepresentation, force or compulsion in the execution of this Deed of Gift either by the Donee or any other person.' },
  );
  clauses.push({ id: 'gift-clause-10', content: `The Donor has not received any consideration from the Donee.${state.originalDocumentsHandedOver === 'yes' ? ' The Donor today has handed over all the original documents relating the schedule property to the Donee.' : ''}` });
  clauses.push(
    { id: 'gift-clause-11', content: 'The Donor out of free will and volition and out of love and affection and without any consideration has donated the schedule property to the Donee and that, the Donee has accepted the schedule property.' },
    { id: 'gift-clause-12', content: 'The Donor assures that no other persons have any semblance of right or interest and future claim in respect of the schedule property.' },
  );
  return clauses;
};

const giftDeedClauseOrder = (layout: GiftDeedClauseLayout | undefined, activeIds: string[]): string[] => {
  const deleted = new Set(layout?.deleted || []);
  const active = activeIds.filter(id => !deleted.has(id));
  const inserted = (layout?.inserted || []).map(clause => clause.id);
  const available = new Set([...active, ...inserted]);
  const order = (layout?.order || []).filter(id => available.has(id));
  active.forEach((id, index) => {
    if (order.includes(id)) return;
    const next = active.slice(index + 1).find(candidate => order.includes(candidate));
    if (next) order.splice(order.indexOf(next), 0, id);
    else {
      const previous = active.slice(0, index).reverse().find(candidate => order.includes(candidate));
      if (previous) order.splice(order.indexOf(previous) + 1, 0, id);
      else order.push(id);
    }
  });
  inserted.forEach(id => { if (!order.includes(id)) order.push(id); });
  return order;
};

export function getGiftDeedClauseOrder(state: GiftDeedWizardState): string[] {
  return giftDeedClauseOrder(state.clauseLayout, operativeClauseSources(state).map(clause => clause.id));
}

const schedule = (state: GiftDeedWizardState) => {
  const facilities = [
    state.builtDescription && fld('builtDescription', state.builtDescription),
    state.waterFacility && fld('waterFacility', state.waterFacility),
    state.electricityFacility && fld('electricityFacility', state.electricityFacility),
    state.sanitaryFacility && fld('sanitaryFacility', state.sanitaryFacility),
  ].filter(Boolean).join(', ');
  return `
<p class="schedule-title">SCHEDULE PROPRETY</p>
<p class="schedule-desc">All that piece and parcel of property bearing ${state.houseListNumber ? `house list no. ${fld('houseListNumber', state.houseListNumber)}, ` : ''}site No. ${fld('siteNumbers', state.siteNumbers)}, situated at ${fld('propertyVillage', state.propertyVillage)} village, ${fld('propertyHobli', state.propertyHobli)} Hobli, ${fld('propertyTaluk', state.propertyTaluk)} Taluk, ${fld('propertyDistrictCity', state.propertyDistrictCity)} District, measuring East to West ${fld('eastWestMeasurement', state.eastWestMeasurement)}, North to South ${fld('northSouthMeasurement', state.northSouthMeasurement)}, totally measuring ${fld('totalArea', state.totalArea)}${facilities ? `, consisting of ${facilities}` : ''}, bounded as follows:</p>
<p class="schedule-boundary">East by : ${fld('boundaryEast', state.boundaryEast)}</p>
<p class="schedule-boundary">West by : ${fld('boundaryWest', state.boundaryWest)}</p>
<p class="schedule-boundary">North by : ${fld('boundaryNorth', state.boundaryNorth)}</p>
<p class="schedule-boundary">South by : ${fld('boundarySouth', state.boundarySouth)}</p>
`;
};

const signature = (label: string, key: string, name: string, title: string) => {
  return `<div class="signature"><p class="sig-heading">${label}</p><p class="sig-name">[${title ? `${title} ` : ''}${fld(key, name)}]</p></div>`;
};

const scrollScript = String.raw`<script>(function(){
  var ACTIVE_KEY='lexdraft_gift_deed_active_target';
  var POSITION_KEY='lexdraft_gift_deed_preview_scroll_y';
  var programmatic=false;
  var explicitTargetReceived=false;
  var restoreRequested=false;
  function report(){window.parent.postMessage({type:'lexdraft-iframe-height',height:document.documentElement.scrollHeight},'*');}
  function resolve(data){
    var node=data.targetId&&document.getElementById(data.targetId);
    if(!node&&data.fieldKey)node=Array.prototype.slice.call(document.querySelectorAll('[data-field]')).find(function(item){return item.getAttribute('data-field')===data.fieldKey;});
    if(!node&&data.section)node=Array.prototype.slice.call(document.querySelectorAll('[data-section]')).find(function(item){return item.getAttribute('data-section')===data.section;});
    if(!node&&data.targetText){var wanted=String(data.targetText).toLowerCase();node=Array.prototype.slice.call(document.querySelectorAll('.section-heading,.clause,.party-name,.lead,.schedule-title,.witness-label,.sig-heading,p')).find(function(item){return String(item.textContent||'').toLowerCase().indexOf(wanted)>=0;});}
    return node;
  }
  function focus(data){
    var node=resolve(data);if(!node)return;
    try{sessionStorage.setItem(ACTIVE_KEY,JSON.stringify(data));}catch(e){}
    document.querySelectorAll('.field-active').forEach(function(item){item.classList.remove('field-active');});
    if(data.flash!==false){node.classList.add('field-active');setTimeout(function(){node.classList.remove('field-active');},1200);}
    programmatic=true;
    try{node.scrollIntoView({behavior:data.smooth===false?'auto':'smooth',block:'center',inline:'nearest'});}catch(e){node.scrollIntoView();}
    setTimeout(function(){programmatic=false;},350);
  }
  window.addEventListener('message',function(event){
    var data=event&&event.data;if(event.source!==window.parent||!data)return;
    if(data.type==='lexdraft-scroll-to'){explicitTargetReceived=true;focus(data);}
    else if(data.type==='lexdraft-restore-scroll'){restore();}
  });
  window.addEventListener('scroll',function(){
    if(programmatic)return;
    try{sessionStorage.removeItem(ACTIVE_KEY);sessionStorage.setItem(POSITION_KEY,String(window.scrollY||window.pageYOffset||0));}catch(e){}
  },{passive:true});
  function restore(){
    if(restoreRequested)return;restoreRequested=true;
    setTimeout(function(){
      try{
        if(explicitTargetReceived)return;
        var active=sessionStorage.getItem(ACTIVE_KEY);
        if(active){var data=JSON.parse(active);data.smooth=false;data.flash=false;focus(data);return;}
        var y=sessionStorage.getItem(POSITION_KEY);
        if(y!==null){programmatic=true;window.scrollTo(0,Number(y)||0);setTimeout(function(){programmatic=false;},350);}
      }catch(e){}
    },80);
  }
  document.addEventListener('DOMContentLoaded',restore);
  window.addEventListener('load',function(){report();setTimeout(restore,0);setTimeout(report,100);});
  new MutationObserver(report).observe(document.body,{childList:true,subtree:true,characterData:true});
})();</script>`;
const css = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:#d0d0d0;padding:24px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:transparent}
.page{width:8.268in;max-width:8.268in;min-height:11.693in;margin:0 auto;padding:.793in .784in .805in .787in;background:#fff;box-shadow:0 2px 18px rgba(0,0,0,.18);font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:12pt;color:#000;line-height:1.85}
.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;border:1px solid #c8d0d8;color:#666;font:600 10pt Cambria,serif;text-align:center;page-break-inside:avoid;break-inside:avoid}
p{margin:0}.doc-title{text-align:center;font-size:12pt;font-weight:700;text-decoration:underline;margin-bottom:.133in;line-height:1.85}.lead,.whereas,.clause,.schedule-desc{ text-align:justify;text-justify:inter-word;line-height:1.817;margin-bottom:6pt}.by-label,.in-favour,.hereinafter,.witness-label{line-height:1.85;margin-bottom:.133in}.party-name{margin-left:1.970in;margin-right:.703in;text-align:left;font-weight:700;line-height:1.85;margin-bottom:2pt}.party-detail{margin-left:2.008in;text-align:justify;text-justify:inter-word;line-height:1.85;margin-bottom:2pt}.section-heading,.schedule-title{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:.133in}.schedule-title{text-align:center;text-decoration:underline}.clause-number{display:inline-block;min-width:.35in}.schedule-boundary,.witness-item,.sig-name{line-height:1.85;margin-bottom:4pt}.witness-intro{text-align:justify;text-justify:inter-word;text-indent:.5in;line-height:1.799;margin-top:.133in;margin-bottom:.021in}.sig-heading{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:4pt;text-align:center}.sig-name{text-align:center}.signature{margin:24pt 0 36pt;break-inside:avoid}.signing-grid{display:grid;grid-template-columns:1fr 1fr;gap:18pt;break-inside:avoid}.draft-var{font-weight:700}.draft-var.field-empty{display:inline-block;min-width:.55in;border-bottom:1px solid #aaa;font-weight:normal}.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}@page{size:A4;margin:20mm}@media print{html,body{background:#fff;padding:0}.witness-label{break-before:page}.page{box-shadow:none;margin:0;width:auto;max-width:none;min-height:0;padding:0}}
`;

/** Deterministic, code-authored Gift Deed compiler. The preview and persisted content share this output. */
export interface GiftDeedCompileOptions {
  interactive?: boolean;
  clauseLayout?: GiftDeedClauseLayout;
}

export function compileGiftDeed(state: GiftDeedWizardState, options: GiftDeedCompileOptions = {}): string {
  const interactive = options.interactive === true;
  const clauseLayout = options.clauseLayout ?? state.clauseLayout;
  const donorHonorific = partyHonorific(state.donorSalutation, state.donorGender);
  const doneeHonorific = partyHonorific(state.doneeSalutation, state.doneeGender);
  const sourceClauses = operativeClauseSources(state);
  const sourceById = new Map(sourceClauses.map(clause => [clause.id, clause.content]));
  const insertedById = new Map((clauseLayout?.inserted || []).map(clause => [clause.id, clause.text]));
  const clauseOrder = giftDeedClauseOrder(clauseLayout, sourceClauses.map(clause => clause.id));
  const clausesHtml = clauseOrder.map((id, index) => {
    const originalContent = sourceById.get(id);
    const insertedContent = insertedById.get(id);
    if (originalContent === undefined && insertedContent === undefined) return '';
    const content = originalContent ?? (interactive
      ? `<span class="preview-inserted-text" data-control-clause="${esc(id)}" contenteditable="plaintext-only" spellcheck="true">${esc(insertedContent)}</span>`
      : esc(insertedContent));
    return `<p class="clause"${interactive ? ` data-gift-deed-clause="${esc(id)}"` : ''}><span class="clause-number">${index + 1})</span> ${content}${interactive ? renderInlineClauseControls(id) : ''}</p>`;
  }).join('\n');
  const body = `
${state.stampPaperSpace === 'yes' ? `<div data-field="stampPaperSpace" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${interactive ? 'SPACE FOR STAMP PAPER' : ''}</div>` : ''}
<p class="doc-title">GIFT DEED</p>
<p class="lead">THIS DEED OF GIFT IS MADE AND EXECUTED ON THIS THE ${fld('executionDate', executionDate(state))} AT ${fld('executionCity', raw(state.executionCity).toUpperCase())}</p>
<p class="by-label">Between:</p>
<p class="party-name">${donorHonorific ? `${fld('donorSalutation', donorHonorific)} ` : ''}${fld('donorName', state.donorName)}</p>
<p class="party-detail">${fld('donorParentRelation', state.donorParentRelation)} ${fld('donorParentName', state.donorParentName)}</p>
<p class="party-detail">Aged about ${fld('donorAge', state.donorAge)} years,</p>
${address('donorAddress', state.donorAddress)}
<p class="hereinafter">Hereinafter referred to as the <strong>DONOR</strong> on the ONE PART, (which expression wherever the context so requires or admits shall mean and include ${partyGrammar(state.donorSalutation, state.donorGender).possessive} heirs, legal representatives, administrators, executors, assigns etc.)</p>
<p class="in-favour">IN FAVOUR OF:</p>
<p class="party-name">${doneeHonorific ? `${fld('doneeSalutation', doneeHonorific)} ` : ''}${fld('doneeName', state.doneeName)}</p>
${state.doneeRelationPrefix || state.doneeRelationPersonName ? `<p class="party-detail">${[state.doneeRelationPrefix, state.doneeRelationPersonName].filter(Boolean).map(value => esc(value)).join(' ')}</p>` : ''}
<p class="party-detail">Aged about ${fld('doneeAge', state.doneeAge)} years,</p>
${address('doneeAddress', state.doneeAddress)}
<p class="hereinafter">Hereinafter referred to as the <strong>DONEE</strong> on the OTHER PART, (which expression wherever the context so requires or admits shall mean and include ${partyGrammar(state.doneeSalutation, state.doneeGender).possessive} heirs, legal representatives, administrators, executors, assigns etc.,)</p>
${titleHistory(state)}
<p class="section-heading">NOW THIS DEED OF GIFT WITHNESSETH AS FOLLOWS</p>
<div id="section-gift-deed-clauses" data-section="giftDeedClauses">${clausesHtml}</div>
${schedule(state)}
<p class="witness-intro">IN WITNESS WHEREOF, the Donor and the Donee have signed and executed this Deed of Gift on the day, month and year first above written at ${fld('executionCity', state.executionCity)}, in the presence of the following witnesses.</p>
<p class="witness-label"><strong>WITNESSES:</strong></p>
<div class="signing-grid"><div><p class="witness-item">1) ${state.witnessCount !== '0' ? fld('witness1Name', state.witness1Name) : ''}</p>${state.witnessCount !== '0' ? `<p class="party-detail">${fld('witness1Address', state.witness1Address)}</p>` : ''}</div><div>${signature('DONOR', 'donorSignature', state.donorName, donorHonorific)}</div></div>
<div class="signing-grid"><div><p class="witness-item">2) ${state.witnessCount === '2' ? fld('witness2Name', state.witness2Name) : ''}</p>${state.witnessCount === '2' ? `<p class="party-detail">${fld('witness2Address', state.witness2Address)}</p>` : ''}</div><div>${signature('DONEE', 'doneeSignature', state.doneeName, doneeHonorific)}</div></div>
<p class="clause">The Donee has ${state.possessionHandedOver === 'yes' ? 'taken possession of the schedule property and ' : ''}accepted the gift made by the Donor.</p>
${signature('DONEE', 'doneeAcknowledgement', state.doneeName, doneeHonorific)}
<p class="by-label">DRAFTED BY: ${fld('draftedBy', state.draftedBy)}</p>
`;
  const previewStyles = interactive ? '.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:6px;gap:2px}.preview-clause-actions button{min-width:44px;min-height:44px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font:600 11px Arial,sans-serif;cursor:pointer}.preview-clause-actions button:first-child{color:#047857;font-size:18px}.preview-clause-actions button:last-child{color:#b91c1c}.preview-clause-actions button:focus-visible,.preview-inserted-text:focus-visible{outline:2px solid #059669;outline-offset:2px}.preview-inserted-text{white-space:pre-wrap;outline:none}' : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="gift-deed-clause-variant" content="${GIFT_DEED_CLAUSE_VARIANT_VERSION}"><title>Gift Deed</title><style>${css}${previewStyles}</style></head><body><div class="page" data-gift-deed-template="gift-deed">${body}</div>${scrollScript}${interactive ? PREVIEW_CLAUSE_BRIDGE_SCRIPT : ''}</body></html>`;
}
