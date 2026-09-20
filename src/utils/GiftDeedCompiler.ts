import type { GiftDeedGenderProfile, GiftDeedWizardState } from '../types/giftDeedWizardTypes';
import { GIFT_DEED_CLAUSE_VARIANT_VERSION } from '../config/agreements/giftDeedConfig';

const raw = (value: unknown): string => String(value ?? '').trim();
const esc = (value: unknown): string => raw(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const fld = (key: string, value: unknown): string => {
  const content = raw(value);
  return `<span data-field="${esc(key)}" class="draft-var${content ? '' : ' field-empty'}">${content ? esc(content) : '&nbsp;'}</span>`;
};

const ORDINAL_WORDS: Record<number, string> = {
  1: 'FIRST', 2: 'SECOND', 3: 'THIRD', 4: 'FOURTH', 5: 'FIFTH', 6: 'SIXTH', 7: 'SEVENTH', 8: 'EIGHTH', 9: 'NINTH', 10: 'TENTH',
  11: 'ELEVENTH', 12: 'TWELFTH', 13: 'THIRTEENTH', 14: 'FOURTEENTH', 15: 'FIFTEENTH', 16: 'SIXTEENTH', 17: 'SEVENTEENTH', 18: 'EIGHTEENTH', 19: 'NINETEENTH', 20: 'TWENTIETH',
  21: 'TWENTY-FIRST', 22: 'TWENTY-SECOND', 23: 'TWENTY-THIRD', 24: 'TWENTY-FOURTH', 25: 'TWENTY-FIFTH', 26: 'TWENTY-SIXTH', 27: 'TWENTY-SEVENTH', 28: 'TWENTY-EIGHTH', 29: 'TWENTY-NINTH', 30: 'THIRTIETH', 31: 'THIRTY-FIRST',
};

const dateParts = (value: string) => {
  const date = new Date(`${raw(value)}T00:00:00.000Z`);
  if (!value || Number.isNaN(date.getTime())) return null;
  return { day: date.getUTCDate(), month: date.toLocaleString('en-IN', { month: 'long', timeZone: 'UTC' }).toUpperCase(), year: date.getUTCFullYear() };
};

const genderGrammar = (gender: GiftDeedGenderProfile) => gender === 'female'
  ? { subject: 'she', object: 'her', possessive: 'her', honorific: 'Smt.' }
  : gender === 'male'
    ? { subject: 'he', object: 'him', possessive: 'his', honorific: 'Sri.' }
    : { subject: 'they', object: 'them', possessive: 'their', honorific: '' };

const address = (key: string, value: string, css = 'party-detail') => {
  const lines = raw(value).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return `<p class="${css}">${fld(key, '')}</p>`;
  return lines.map(line => `<p class="${css}">${fld(key, line)}</p>`).join('\n');
};

const executionDate = (state: GiftDeedWizardState): string => {
  const parts = dateParts(state.executionDate);
  if (!parts) return raw(state.executionDate);
  return `${ORDINAL_WORDS[parts.day]} DAY OF ${parts.month} ${parts.year} (${String(parts.day).padStart(2, '0')}.${String(new Date(`${state.executionDate}T00:00:00.000Z`).getUTCMonth() + 1).padStart(2, '0')}.${parts.year})`;
};

const titleHistory = (state: GiftDeedWizardState) => `
<p class="whereas"><strong>WHEREAS</strong>, the ${fld('donorName', state.donorName)} is the absolute owner in possession and enjoyment of the property bearing ${state.houseListNumber ? `house list no. ${fld('houseListNumber', state.houseListNumber)}, ` : ''}site No. ${fld('siteNumbers', state.siteNumbers)}, situated at ${fld('propertyVillage', state.propertyVillage)} village, ${fld('propertyHobli', state.propertyHobli)} Hobli, ${fld('propertyTaluk', state.propertyTaluk)} Taluk, ${fld('propertyDistrictCity', state.propertyDistrictCity)} District, morefully described in the schedule hereunder and hereinafter referred to as the &ldquo;schedule property&rdquo; having acquired the same under registered sale deed dated ${fld('priorSaleDeedDate', state.priorSaleDeedDate)}, registered on ${fld('priorRegistrationDate', state.priorRegistrationDate)}, registered as Document no. ${fld('priorDocumentNumber', state.priorDocumentNumber)}, Book No. ${fld('priorBookNumber', state.priorBookNumber)}, Page Nos. ${fld('priorPageNumbers', state.priorPageNumbers)}, Volume ${fld('priorVolumeNumber', state.priorVolumeNumber)}, registered in the office of the Sub-Registrar, ${fld('priorSubRegistrarOffice', state.priorSubRegistrarOffice)}.</p>
${state.includePropertyNatureRecital && raw(state.propertyNatureRecital) ? `<p class="whereas"><strong>WHEREAS</strong>, ${fld('propertyNatureRecital', state.propertyNatureRecital)}.</p>` : ''}
${state.includeRelationshipRecital && raw(state.relationshipToDonor) ? `<p class="whereas"><strong>WHEREAS</strong>, the Donee is the ${fld('relationshipToDonor', state.relationshipToDonor)} of the Donor, the Donor has decided to gift the schedule property in favour of the Donee forever, which has been accepted by the Donee.</p>` : ''}
`;

const operativeClauses = (state: GiftDeedWizardState) => {
  const donor = genderGrammar(state.donorGender);
  const donee = genderGrammar(state.doneeGender);
  const clauses: string[] = [
    `<p class="clause"><span class="clause-number">1)</span> That in pursuance of the said intention, the Donor has this day gifted the schedule property in favour of the Donee herein and the Donee herein has accepted and acknowledged the receipt of the same. The Donor being the absolute owner in possession and enjoyment of the same has conveyed, transferred, given and gifted the schedule property in favour of the Donee herein TO HAVE AND TO HOLD the same as ${donee.possessive} absolute owner with all its rights, liabilities, easements, hereditaments, ways, water courses etc., free from all encumbrances.</p>`,
  ];
  if (state.possessionHandedOver === 'yes') clauses.push('<p class="clause"><span class="clause-number">2)</span> The Donor has this day handed over the physical possession of the schedule property to the Donee herein and the Donee herein acknowledges for having taken delivery of the schedule property as a gift.</p>');
  clauses.push(
    `<p class="clause"><span class="clause-number">3)</span> The Donor assures the Donee that the schedule property is ${donor.possessive} personal and absolute property and no other persons other than the Donor has/have any manner of claim, right, title or interest over the same.</p>`,
    `<p class="clause"><span class="clause-number">4)</span> The Donor assures the Donee that ${donor.subject} has clear, valid, subsisting and marketable title in relation to the schedule property and that there is no legal impediment to gift the schedule property in favour of the Donee herein.</p>`,
    `<p class="clause"><span class="clause-number">5)</span> The Donor assures the Donee that the schedule property is free from all encumbrances of whatsoever nature such as court attachment, minor&rsquo;s claim, maintenance claim, charge, lies pendants etc.,</p>`,
    '<p class="clause"><span class="clause-number">6)</span> The Donee shall pay all taxes payable in respect of the schedule property in future.</p>',
    '<p class="clause"><span class="clause-number">7)</span> The Donor assures the Donee that the schedule property is free from defects. However, if any defects notified subsequently if any, the Donor herein undertakes to settle all disputes defects arising from the claim of third parties.</p>',
    `<p class="clause"><span class="clause-number">8)</span> The Donee shall henceforth be entitled to quietly and peacefully hold, possess, enjoy and exploit the schedule property as ${donee.possessive} absolute owner thereof from this day onwards and ${donee.subject} shall be entitled to get the khata in ${donee.possessive} name, in the records of the Bhruhat Bengaluru Mahanagara Palike or any authorities concerned.</p>`,
    '<p class="clause"><span class="clause-number">9)</span> The Donor affirms that there is no undue influence, coercion, misrepresentation, force or compulsion in the execution of this Deed of Gift either by the Donee or any other person.</p>',
  );
  clauses.push(`<p class="clause"><span class="clause-number">10)</span> The Donor has not received any consideration from the Donee.${state.originalDocumentsHandedOver === 'yes' ? ' The Donor today has handed over all the original documents relating the schedule property to the Donee.' : ''}</p>`);
  clauses.push(
    '<p class="clause"><span class="clause-number">11)</span> The Donor out of free will and volition and out of love and affection and without any consideration has donated the schedule property to the Donee and that, the Donee has accepted the schedule property.</p>',
    '<p class="clause"><span class="clause-number">12)</span> The Donor assures that no other persons have any semblance of right or interest and future claim in respect of the schedule property.</p>',
  );
  return clauses.join('\n');
};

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

const signature = (label: string, key: string, name: string, gender: GiftDeedGenderProfile) => {
  const title = genderGrammar(gender).honorific;
  return `<div class="signature"><p class="sig-heading">${label}</p><p class="sig-name">[${title ? `${title} ` : ''}${fld(key, name)}]</p></div>`;
};

const scrollScript = `<script>(function(){function report(){window.parent.postMessage({type:'lexdraft-iframe-height',height:document.documentElement.scrollHeight},'*')}window.addEventListener('load',report);new MutationObserver(report).observe(document.body,{childList:true,subtree:true,characterData:true});})();</script>`;
const css = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:#d0d0d0;padding:24px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:transparent}
.page{width:8.268in;max-width:8.268in;min-height:11.693in;margin:0 auto;padding:.793in .784in .805in .787in;background:#fff;box-shadow:0 2px 18px rgba(0,0,0,.18);font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:12pt;color:#000;line-height:1.85}
p{margin:0}.doc-title{text-align:center;font-size:12pt;font-weight:700;text-decoration:underline;margin-bottom:.133in;line-height:1.85}.lead,.whereas,.clause,.schedule-desc{ text-align:justify;text-justify:inter-word;line-height:1.817;margin-bottom:6pt}.by-label,.in-favour,.hereinafter,.witness-label{line-height:1.85;margin-bottom:.133in}.party-name{margin-left:1.970in;margin-right:.703in;text-align:left;font-weight:700;line-height:1.85;margin-bottom:2pt}.party-detail{margin-left:2.008in;text-align:justify;text-justify:inter-word;line-height:1.85;margin-bottom:2pt}.section-heading,.schedule-title{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:.133in}.schedule-title{text-align:center;text-decoration:underline}.clause-number{display:inline-block;min-width:.35in}.schedule-boundary,.witness-item,.sig-name{line-height:1.85;margin-bottom:4pt}.witness-intro{text-align:justify;text-justify:inter-word;text-indent:.5in;line-height:1.799;margin-top:.133in;margin-bottom:.021in}.sig-heading{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:4pt;text-align:center}.sig-name{text-align:center}.signature{margin:24pt 0 36pt;break-inside:avoid}.signing-grid{display:grid;grid-template-columns:1fr 1fr;gap:18pt;break-inside:avoid}.draft-var{font-weight:700}.draft-var.field-empty{display:inline-block;min-width:.55in;border-bottom:1px solid #aaa;font-weight:normal}.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}@page{size:A4;margin:20mm}@media print{html,body{background:#fff;padding:0}.witness-label{break-before:page}.page{box-shadow:none;margin:0;width:auto;max-width:none;min-height:0;padding:0}}
`;

/** Deterministic, code-authored Gift Deed compiler. The preview and persisted content share this output. */
export function compileGiftDeed(state: GiftDeedWizardState): string {
  const donorHonorific = genderGrammar(state.donorGender).honorific;
  const doneeHonorific = genderGrammar(state.doneeGender).honorific;
  const body = `
<p class="doc-title">GIFT DEED</p>
<p class="lead">THIS DEED OF GIFT IS MADE AND EXECUTED ON THIS THE ${fld('executionDate', executionDate(state))} AT ${fld('executionCity', raw(state.executionCity).toUpperCase())}</p>
<p class="by-label">Between:</p>
<p class="party-name">${donorHonorific ? `${donorHonorific} ` : ''}${fld('donorName', state.donorName)}</p>
<p class="party-detail">${fld('donorParentRelation', state.donorParentRelation)} ${fld('donorParentName', state.donorParentName)}</p>
<p class="party-detail">Aged about ${fld('donorAge', state.donorAge)} years,</p>
${address('donorAddress', state.donorAddress)}
<p class="hereinafter">Hereinafter referred to as the <strong>DONOR</strong> on the ONE PART, (which expression wherever the context so requires or admits shall mean and include ${genderGrammar(state.donorGender).possessive} heirs, legal representatives, administrators, executors, assigns etc.)</p>
<p class="in-favour">IN FAVOUR OF:</p>
<p class="party-name">${doneeHonorific ? `${doneeHonorific} ` : ''}${fld('doneeName', state.doneeName)}</p>
${state.doneeRelationPrefix || state.doneeRelationPersonName ? `<p class="party-detail">${[state.doneeRelationPrefix, state.doneeRelationPersonName].filter(Boolean).map(value => esc(value)).join(' ')}</p>` : ''}
<p class="party-detail">Aged about ${fld('doneeAge', state.doneeAge)} years,</p>
${address('doneeAddress', state.doneeAddress)}
<p class="hereinafter">Hereinafter referred to as the <strong>DONEE</strong> on the OTHER PART, (which expression wherever the context so requires or admits shall mean and include ${genderGrammar(state.doneeGender).possessive} heirs, legal representatives, administrators, executors, assigns etc.,)</p>
${titleHistory(state)}
<p class="section-heading">NOW THIS DEED OF GIFT WITHNESSETH AS FOLLOWS</p>
${operativeClauses(state)}
${schedule(state)}
<p class="witness-intro">IN WITNESS WHEREOF, the Donor and the Donee have signed and executed this Deed of Gift on the day, month and year first above written at ${fld('executionCity', state.executionCity)}, in the presence of the following witnesses.</p>
<p class="witness-label"><strong>WITNESSES:</strong></p>
<div class="signing-grid"><div><p class="witness-item">1) ${state.witnessCount !== '0' ? fld('witness1Name', state.witness1Name) : ''}</p>${state.witnessCount !== '0' ? `<p class="party-detail">${fld('witness1Address', state.witness1Address)}</p>` : ''}</div><div>${signature('DONOR', 'donorSignature', state.donorName, state.donorGender)}</div></div>
<div class="signing-grid"><div><p class="witness-item">2) ${state.witnessCount === '2' ? fld('witness2Name', state.witness2Name) : ''}</p>${state.witnessCount === '2' ? `<p class="party-detail">${fld('witness2Address', state.witness2Address)}</p>` : ''}</div><div>${signature('DONEE', 'doneeSignature', state.doneeName, state.doneeGender)}</div></div>
<p class="clause">The Donee has ${state.possessionHandedOver === 'yes' ? 'taken possession of the schedule property and ' : ''}accepted the gift made by the Donor.</p>
${signature('DONEE', 'doneeAcknowledgement', state.doneeName, state.doneeGender)}
<p class="by-label">DRAFTED BY: ${fld('draftedBy', state.draftedBy)}</p>
`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="gift-deed-clause-variant" content="${GIFT_DEED_CLAUSE_VARIANT_VERSION}"><title>Gift Deed</title><style>${css}</style></head><body><div class="page" data-gift-deed-template="gift-deed">${body}</div>${scrollScript}</body></html>`;
}
