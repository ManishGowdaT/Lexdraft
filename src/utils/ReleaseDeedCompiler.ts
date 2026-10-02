/**
 * Release Deed Compiler
 *
 * Generates a complete, self-contained HTML document matching the source DOCX:
 *   RELEASE DEED.docx
 *
 * Architecture mirrors the working House Rental flow:
 *   - Returns a full <!DOCTYPE html> document using HouseAgreementCompiler's
 *     shared stylesheet/wrapper
 *   - Uses data-release-deed-template="release-deed" marker for editor detection
 *   - All user values are HTML-escaped before insertion
 */

import { DEFAULT_RELEASE_DEED_WITNESSES, DEFAULT_RELEASEE, type ReleaseDeedWizardState, type ReleasorMember, type ReleaseeMember } from '../types/releaseDeedWizardTypes';
import type { ReleaseDeedClauseLayout } from '../types/releaseDeedWizardTypes';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';
import { DocumentLanguage } from '../../shared/localization/types';
import { isFieldTranslatable } from '../../shared/localization/fieldMetadata';
import {
  hasApprovedReleaseDeedKannadaContent,
  RELEASE_DEED_KANNADA_STATIC_TEXT,
  RELEASE_DEED_STATIC_CONTENT_VERSION,
} from '../../shared/localization/releaseDeed';

// ─── HTML helpers ─────────────────────────────────────────────────────────────

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const raw = (value: unknown): string => String(value ?? '').trim();

/** Render a field span; bold + blank underline when empty. */
const fld = (key: string, value: unknown): string => {
  const v = raw(value);
  if (v) return `<span data-field="${key}" class="draft-var">${esc(v)}</span>`;
  return `<span data-field="${key}" class="draft-var field-empty">&nbsp;</span>`;
};

// ─── Date helpers ─────────────────────────────────────────────────────────────

const ordinal = (day: number): string => {
  const suffix =
    day >= 11 && day <= 13
      ? 'th'
      : ({ 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] || 'th');
  return `${day}${suffix}`;
};

const formatDate = (iso: string): string => {
  const v = raw(iso);
  if (!v) return '';
  const d = new Date(`${v}T00:00:00`);
  if (Number.isNaN(d.getTime())) return esc(v);
  return `${ordinal(d.getDate())} day of ${d.toLocaleString('en-IN', {
    month: 'long',
  })}, ${d.getFullYear()}`;
};

// ─── Party helpers ────────────────────────────────────────────────────────────

/**
 * Render address lines: multi-line text split into individual <p> elements,
 * all using the .party-detail indent.
 */
const addressLines = (key: string, value: string): string => {
  const lines = raw(value).split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length)
    return `<p class="party-detail"><span data-field="${key}" class="draft-var field-empty">&nbsp;</span></p>`;
  return lines
      .map(
      line =>
        `<p class="party-detail"><span data-field="${key}" class="draft-var">${esc(line)}</span></p>`,
    )
    .join('\n');
};

/**
 * Render a single Releasor block.
 *   Name row  → .party-name  (left=1.970in, bold)
 *   All other → .party-detail (left=2.008in)
 */
const releasorBlock = (member: ReleasorMember, index: number): string => {
  const prefix = raw(member.relationPrefix);
  const relative = raw(member.relativeName);
  const secondary = raw(member.secondaryRelation);

  const salutation = raw(member.salutation);
  const name = raw(member.name);
  const relationLine =
    prefix || relative
      ? `<p class="party-detail">${fld(`releasors.${index}.relationPrefix`, prefix)} ${fld(`releasors.${index}.relativeName`, relative)}</p>`
      : '';
  const secondaryLine = secondary
    ? `<p class="party-detail">${fld(`releasors.${index}.secondaryRelation`, secondary)}</p>`
    : '';

  return `
<p class="party-name">
  <span class="party-number">${index + 1}.</span> ${fld(`releasors.${index}.salutation`, salutation)} ${fld(`releasors.${index}.name`, name)}
</p>
${relationLine}
${secondaryLine}
<p class="party-detail">Aged about ${fld(`releasors.${index}.age`, member.age)} years</p>
${addressLines(`releasors.${index}.address`, member.address)}
`;
};

/** Render the Releasee block (same indentation pattern as releasor). */
const releaseeBlock = (state: ReleaseDeedWizardState): string => {
  const members: ReleaseeMember[] = state.releasees?.length ? state.releasees : [{
    ...DEFAULT_RELEASEE,
    salutation: state.releaseeSalutation,
    name: state.releaseeName,
    relationPrefix: state.releaseeRelationPrefix,
    relativeName: state.releaseeRelativeName,
    age: state.releaseeAge,
    address: state.releaseeAddress,
  }];
  return members.map((member, index) => {
    const legacy = !state.releasees?.length;
    const prefix = legacy ? 'releasee' : `releasees.${index}`;
    const key = (field: string, legacyKey: string) => legacy ? legacyKey : `${prefix}.${field}`;
    return `
<p class="party-name"><span class="party-number">${index + 1}.</span> ${fld(key('salutation', 'releaseeSalutation'), member.salutation)} ${fld(key('name', 'releaseeName'), member.name)}</p>
<p class="party-detail">${fld(key('relationPrefix', 'releaseeRelationPrefix'), member.relationPrefix)} ${fld(key('relativeName', 'releaseeRelativeName'), member.relativeName)}</p>
<p class="party-detail">Aged about ${fld(key('age', 'releaseeAge'), member.age)} years</p>
${addressLines(key('address', 'releaseeAddress'), member.address)}
`;
  }).join('\n');
};

// ─── WHEREAS section compiler ─────────────────────────────────────────────────

const whereas = (content: string): string =>
  `<p class="whereas">${content}</p>`;

const litigationRecitals = (state: ReleaseDeedWizardState): string => {
  if (!state.hasLitigation) return '';
  const mediation = state.mediationReferred
    ? ` The matter was referred to mediation before ${fld('appellateCourtName', state.appellateCourtName)}.`
    : '';
  return [
    whereas(
      `<strong>WHEREAS</strong>, the prior instrument challenged was ${fld('priorInstrumentChallenged', state.priorInstrumentChallenged)}.`,
    ),
    whereas(
      `The dispute was before ${fld('trialCourtName', state.trialCourtName)} in ${fld('suitNumber', state.suitNumber)}, which was dismissed on ${fld('suitDismissalDate', formatDate(state.suitDismissalDate))}.`,
    ),
    whereas(
      `The appeal reference is ${fld('appealNumber', state.appealNumber)} before ${fld('appellateCourtName', state.appellateCourtName)}.${mediation}`,
    ),
  ].join('\n');
};

const compileWhereas = (state: ReleaseDeedWizardState): string => {
  const parts: string[] = [];

  // Family relationship
  const familyNote = raw(state.familyRelationshipNote);
  if (familyNote) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the Releasors are related to the Releasee as ${fld('familyRelationshipNote', familyNote)}.`,
      ),
    );
  }

  // Prior ownership chain
  if (state.hasPriorOwnershipChain) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the ${fld('originalOwnerName', state.originalOwnerName)} was the absolute owner of the Schedule property having acquired the same by way of ${fld('acquisitionType', state.acquisitionType)} on ${fld('acquisitionDate', formatDate(state.acquisitionDate))} from ${fld('executingAuthority', state.executingAuthority)} under document number ${fld('docNumber', state.docNumber)}, Book ${fld('bookNumber', state.bookNumber)}, Volume ${fld('volumeNumber', state.volumeNumber)}, pages ${fld('pageNumbers', state.pageNumbers)}, registered on ${fld('registrationDate', formatDate(state.registrationDate))} at ${fld('subRegistrarOffice', state.subRegistrarOffice)}.`,
      ),
    );
  }

  // Death and devolution
  if (state.hasOriginalOwnerDeceased) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, ${fld('deceasedOwnerName', state.deceasedOwnerName)} died on ${fld('dateOfDeath', formatDate(state.dateOfDeath))} ${fld('modeOfDeath', state.modeOfDeath)}, and the title devolved accordingly.`,
      ),
    );
  }

  // Khata
  if (raw(state.khatadharName)) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, ${fld('khatadharName', state.khatadharName)} has the khatha ${state.hasOriginalOwnerDeceased ? `transferred in their name pursuant to the death of ${fld('deceasedOwnerName', state.deceasedOwnerName)}` : 'recorded in their name'} by way of ${fld('khataMutationBasis', state.khataMutationBasis)}.`,
      ),
    );
  }

  // Litigation
  parts.push(litigationRecitals(state));

  // Property exchange / life interest
  if (state.hasPropertyExchange) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the property/life-interest arrangement is ${fld('lifeInterestGrantee', state.lifeInterestGrantee)} for ${fld('lifeInterestDuration', state.lifeInterestDuration)}.`,
      ),
    );
    const exPropDesc = raw(state.exchangePropertyDescription);
    if (exPropDesc) {
      exPropDesc
        .split(/\n\s*\n/)
        .filter(Boolean)
        .forEach(para => parts.push(whereas(esc(para))));
    }
    const remBen = raw(state.remainderBeneficiaries);
    if (remBen) {
      remBen
        .split(/\n\s*\n/)
        .filter(Boolean)
        .forEach(para => parts.push(whereas(esc(para))));
    }
  }

  // Monetary consideration
  if (state.hasMonetaryConsideration) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the monetary consideration is ${fld('monetaryAmount', state.monetaryAmount)}, with monthly maintenance of ${fld('monthlyMaintenance', state.monthlyMaintenance)} payable to ${fld('maintenanceBeneficiary', state.maintenanceBeneficiary)} for ${fld('maintenanceDuration', state.maintenanceDuration)}.`,
      ),
    );
  }

  // Release in lieu (if either exchange or monetary)
  if (state.hasPropertyExchange || state.hasMonetaryConsideration) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the release is made in consideration of the arrangement stated above.`,
      ),
    );
  }

  // Encumbrance declaration (always present)
  parts.push(
    whereas(
      `<strong>WHEREAS</strong>, the Schedule property is represented as free from encumbrances, charges, liens, claims, attachments or litigations.`,
    ),
  );

  return parts.join('\n');
};

// ─── Operative clauses (verbatim from DOCX) ──────────────────────────────────

const OPERATIVE_CLAUSES = [
  'In consideration thereof, the Releasors, out of their free will and consent, do hereby RELEASE, CONVEY, TRANSFER AND GRANT unto the Releasee, absolutely and forever their share in the Schedule property, together with all rights, easements, privileges, belonging to or appurtenant thereto, with no restrictions whatsoever from the Releasor or their agents, legal representatives or any person claiming under them. Except the releasors and releasee no one has any claim whatsoever in respect of the schedule property.',
  'The Releasors hereby relinquish all their rights, share, ownership, title and physical possession in the Schedule property in favour of the Releasee. The Releasee to hold and enjoy the same as an absolute owner.',
  'The Releasee shall hereafter has acquired the absolute ownership, title in the Schedule property and shall be entitled to deal with the Schedule property in any manner of his choice.',
  'This Deed of Release is executed by the Releasors in favour of the Releasee, the Schedule property is free from all encumbrances, charges, liens, claims, attachments or litigations thereto.',
  'The Releasors does further undertakes to perform all acts, things and execute all further documents that may become or be found necessary to the Releasee to protect and to perfect his absolute rights in relation to the Schedule property.',
  'The relasors further covenants that they have no past, present or future claim over the schedule property against the relasee herein or against any other persons in respect of the schedule property.',
  'The relasors further covenants that the releasee shall enjoy the schedule property as the absolute owner thereof at his convenience and he is entitled to, sell, mortgage, lease the schedule property at his pleasure.',
  'The Releasee has this day accepted the release of the Schedule property released in his favour by the Releasors. The releasors have delivered physical possession of the schedule property to the releasee and handed over the key of the residential house existing in the schedule property. The release is at liberty to change the katha in his name and the releasors do not have any objection for the same.',
];

const RELEASE_DEED_CLAUSE_IDS = OPERATIVE_CLAUSES.map((_, index) => `clause-${String(index + 1).padStart(2, '0')}`);

const mergeClauseOrder = (layout: ReleaseDeedClauseLayout | undefined): string[] => {
  const deleted = new Set(layout?.deleted || []);
  const active = RELEASE_DEED_CLAUSE_IDS.filter(id => !deleted.has(id));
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

export function getReleaseDeedClauseOrder(layout?: ReleaseDeedClauseLayout): string[] {
  return mergeClauseOrder(layout);
}

// ─── Schedule Property section ────────────────────────────────────────────────

const scheduleSection = (state: ReleaseDeedWizardState): string => {
  const propDesc = raw(state.propertyDescription);
  const descHtml = propDesc
    ? propDesc
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map(p => `<p class="schedule-desc">${esc(p)}</p>`)
        .join('\n')
    : `<p class="schedule-desc"><span data-field="propertyDescription" class="draft-var field-empty">&nbsp;</span></p>`;

  const measureItems = [
    state.siteNumber && `<p class="schedule-item">Site / property number: ${fld('siteNumber', state.siteNumber)}</p>`,
    state.stageBlock && `<p class="schedule-item">Stage / block: ${fld('stageBlock', state.stageBlock)}</p>`,
    state.layoutExtension && `<p class="schedule-item">Layout / extension: ${fld('layoutExtension', state.layoutExtension)}</p>`,
    state.eastWestMeasure && `<p class="schedule-item">East–West measurement: ${fld('eastWestMeasure', state.eastWestMeasure)}</p>`,
    state.northSouthMeasure && `<p class="schedule-item">North–South measurement: ${fld('northSouthMeasure', state.northSouthMeasure)}</p>`,
    state.totalBuiltUpArea && `<p class="schedule-item">Total built-up area: ${fld('totalBuiltUpArea', state.totalBuiltUpArea)}</p>`,
  ]
    .filter(Boolean)
    .join('\n');

  const boundaries = `
<p class="schedule-boundary">East by : ${fld('boundaryEast', state.boundaryEast)}</p>
<p class="schedule-boundary">West by : ${fld('boundaryWest', state.boundaryWest)}</p>
<p class="schedule-boundary">North by : ${fld('boundaryNorth', state.boundaryNorth)}</p>
<p class="schedule-boundary">South by : ${fld('boundarySouth', state.boundarySouth)}</p>
`;

  return `
<p class="schedule-title">SCHEDULE PROPERTY</p>
${descHtml}
${measureItems}
${boundaries}
`;
};

// ─── Signing / Witness section ────────────────────────────────────────────────

const signingSection = (
  state: ReleaseDeedWizardState,
  releasors: ReleasorMember[],
): string => {
  const witnesses = state.witnesses ?? DEFAULT_RELEASE_DEED_WITNESSES;
  const releasorSigs = releasors
    .map(
      (member, i) =>
        `<p class="sig-name">[${fld(`releasors.${i}.name`, member.name)}]</p>`,
    )
    .join('\n');
  const releasees: ReleaseeMember[] = state.releasees?.length ? state.releasees : [{ ...DEFAULT_RELEASEE, name: state.releaseeName }];
  const releaseeSigs = releasees.map((member, index) => {
    const nameKey = state.releasees?.length ? `releasees.${index}.name` : 'releaseeName';
    return `<p class="sig-name">[${fld(nameKey, member.name)}]</p>`;
  }).join('\n');

  return `
<p class="witness-intro">IN WITNESS WHEREOF, the parties have signed this deed of release on the day, month and year first above written in the presence of the witnesses.</p>
<p class="witness-label">WITNESSES:</p>
${witnesses.map((witness, index) => `<p class="witness-item">${index + 1}. ${fld(`witnesses.${index}.name`, witness.name)}</p>`).join('\n')}
<p class="sig-heading">RELEASORs</p>
${releasorSigs}
<p class="sig-heading">RELEASEE</p>
${releaseeSigs}
`;
};

// ─── Auto-scroll highlight script ────────────────────────────────────────────


// ─── Full document wrapper ────────────────────────────────────────────────────


const SCROLL_SCRIPT = String.raw`<script>(function(){
  var ACTIVE_KEY='lexdraft_release_deed_active_target';
  var POSITION_KEY='lexdraft_release_deed_preview_scroll_y';
  var programmatic=false;
  var explicitTargetReceived=false;
  var restoreRequested=false;
  function report(){window.parent.postMessage({type:'lexdraft-iframe-height',height:document.documentElement.scrollHeight},'*');}
  function fieldElements(fieldKey,root){
    var scope=root||document;
    return Array.prototype.slice.call(scope.querySelectorAll('[data-field]')).filter(function(el){return el.getAttribute('data-field')===fieldKey;});
  }
  function sectionElement(targetId){
    if(!targetId)return null;
    var byId=document.getElementById(targetId);
    if(byId)return byId;
    return Array.prototype.slice.call(document.querySelectorAll('[data-section]')).find(function(el){return el.getAttribute('data-section')===targetId;})||null;
  }
  function textElement(targetText){
    if(!targetText)return null;
    var needle=String(targetText).toLowerCase();
    var candidates=document.querySelectorAll('.section-heading,.clause,.party-name,.preamble-this,.draft-var,.schedule-title,.sig-heading');
    return Array.prototype.slice.call(candidates).find(function(el){return String(el.textContent||'').toLowerCase().indexOf(needle)>=0;})||null;
  }
  function clearHighlights(){document.querySelectorAll('.field-active').forEach(function(el){el.classList.remove('field-active');});}
  function focusTarget(data){
    var fieldNodes=data.fieldKey?fieldElements(data.fieldKey):[];
    var section=sectionElement(data.targetId);
    if(!fieldNodes.length&&section&&data.fieldKey)fieldNodes=fieldElements(data.fieldKey,section);
    var target=fieldNodes[0]||section||textElement(data.targetText);
    if(!target)return;
    try{sessionStorage.setItem(ACTIVE_KEY,JSON.stringify(data));}catch(e){}
    clearHighlights();
    (data.fieldKey?fieldNodes:[target]).forEach(function(el){el.classList.add('field-active');});
    programmatic=true;
    try{target.scrollIntoView({behavior:data.smooth===false?'auto':'smooth',block:'center'});}catch(e){target.scrollIntoView();}
    window.setTimeout(function(){programmatic=false;},350);
    if(data.flash!==false){window.setTimeout(function(){fieldNodes.forEach(function(el){el.classList.remove('field-active');});},1200);}
  }
  window.addEventListener('message',function(event){
    var data=event&&event.data;
    if(event.source!==window.parent||!data||data.type!=='lexdraft-scroll-to')return;
    explicitTargetReceived=true;
    focusTarget({targetId:data.targetId||'',targetText:data.targetText||'',fieldKey:data.fieldKey||'',smooth:data.smooth!==false,flash:data.flash!==false});
  });
  window.addEventListener('scroll',function(){
    if(programmatic)return;
    try{sessionStorage.removeItem(ACTIVE_KEY);sessionStorage.setItem(POSITION_KEY,String(window.scrollY||window.pageYOffset||0));}catch(e){}
  },{passive:true});
  function restore(){
    if(restoreRequested)return;
    restoreRequested=true;
    window.setTimeout(function(){
    try{
      if(explicitTargetReceived)return;
      var active=sessionStorage.getItem(ACTIVE_KEY);
      if(active){focusTarget(JSON.parse(active));return;}
      var y=sessionStorage.getItem(POSITION_KEY);
      if(y!==null){programmatic=true;window.scrollTo(0,Number(y)||0);window.setTimeout(function(){programmatic=false;},350);}
    }catch(e){}
    },80);
  }
  window.addEventListener('load',function(){report();window.setTimeout(restore,0);window.setTimeout(report,100);});
  document.addEventListener('DOMContentLoaded',restore);
  if(window.ResizeObserver)new ResizeObserver(report).observe(document.body);
  new MutationObserver(report).observe(document.body,{childList:true,subtree:true,characterData:true});
})();</script>`;

const RELEASE_DEED_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:#d0d0d0;padding:24px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:transparent}
.page{width:8.268in;max-width:8.268in;min-height:11.693in;margin:0 auto;padding:.793in .784in .805in .787in;background:#fff;box-shadow:0 2px 18px rgba(0,0,0,.18);font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:12pt;color:#000;line-height:1.85}
.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;border:1px solid #c8d0d8;color:#666;font:600 10pt Cambria,serif;text-align:center;page-break-inside:avoid;break-inside:avoid}
p{margin:0}.doc-title{text-align:center;font-size:12pt;font-weight:700;text-decoration:underline;margin-bottom:.133in;line-height:1.85}.lead,.whereas,.hereinafter-cont,.clause,.schedule-desc{ text-align:justify;text-justify:inter-word;line-height:1.817;margin-bottom:6pt}.by-label,.in-favour,.hereinafter,.witness-label{line-height:1.85;margin-bottom:.133in}.party-name{margin-left:1.970in;margin-right:.703in;text-align:left;font-weight:700;line-height:1.85;margin-bottom:2pt}.party-number{display:inline-block;min-width:.24in;font-weight:700}.party-detail{margin-left:2.008in;text-align:justify;text-justify:inter-word;line-height:1.85;margin-bottom:2pt}.now-heading,.schedule-title{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:.133in}.schedule-title{text-decoration:underline}.schedule-item,.schedule-boundary,.witness-item,.sig-name{line-height:1.85;margin-bottom:4pt}.witness-intro{text-align:justify;text-justify:inter-word;text-indent:.5in;line-height:1.799;margin-top:.133in;margin-bottom:.021in}.sig-heading{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:4pt}.sig-name{text-align:center;margin-left:.817in}.draft-var{font-weight:700}.draft-var.field-empty{display:inline-block;min-width:.55in;border-bottom:1px solid #aaa;font-weight:normal}.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}@media print{html,body{background:#fff;padding:0}.page{box-shadow:none;margin:0}}
`;

const wrapReleaseDeed = (body: string, interactive = false): string =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Release Deed</title><style>${RELEASE_DEED_CSS}${interactive ? '.clause-number{display:inline-block;min-width:24px}.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:6px;gap:2px}.preview-clause-actions button{min-width:44px;min-height:44px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font:600 11px Arial,sans-serif;cursor:pointer}.preview-clause-actions button:first-child{color:#047857;font-size:18px}.preview-clause-actions button:last-child{color:#b91c1c}.preview-clause-actions button:focus-visible,.preview-inserted-text:focus-visible{outline:2px solid #059669;outline-offset:2px}.preview-inserted-text{white-space:pre-wrap;outline:none}' : ''}</style></head><body><div class="page" data-release-deed-template="release-deed">${body}</div>${SCROLL_SCRIPT}${interactive ? PREVIEW_CLAUSE_BRIDGE_SCRIPT : ''}</body></html>`;

// ─── Main compiler export ─────────────────────────────────────────────────────

function compileReleaseDeedEnglish(state: ReleaseDeedWizardState, interactive = false): string {
  const releasors =
    state.releasors.length > 0
      ? state.releasors
      : [
          {
            id: 'releasor-1',
            salutation: '',
            name: '',
            relationPrefix: '',
            relativeName: '',
            secondaryRelation: '',
            age: '',
            address: '',
            relationshipToReleasee: '',
          },
        ];

  // ── Title + lead para ────────────────────────────────────────────────────
  const titleBlock = `
${state.includeStampPaper === 'yes' ? `<div data-field="includeStampPaper" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${interactive ? 'SPACE FOR STAMP PAPER' : ''}</div>` : ''}
<p class="doc-title">RELEASE DEED</p>
<p class="lead">THIS DEED OF RELEASE IS MADE AND EXECUTED ON THIS THE ${fld('executionDate', formatDate(state.executionDate))} AT ${fld('executionCity', state.executionCity)}</p>
`;

  // ── Releasors block ──────────────────────────────────────────────────────
  const releasorHtml = releasors.map((m, i) => releasorBlock(m, i)).join('\n');

  // ── Hereinafter (releasors) ──────────────────────────────────────────────
  const hereinafterReleasors = `
<p class="hereinafter">Hereinafter referred to as the <strong>&ldquo;RELEASORS&rdquo;</strong></p>
<p class="hereinafter-cont">(Which term shall unless repugnant to the context shall mean and include their heirs, legal representatives, assigns, administrators and executors) of the One part.</p>
`;

  // ── IN FAVOUR OF + Releasee block ────────────────────────────────────────
  const inFavourBlock = `
<p class="in-favour">IN FAVOUR OF</p>
${releaseeBlock(state)}
<p class="hereinafter">Hereinafter referred to as the <strong>&ldquo;RELEASEE&rdquo;</strong></p>
<p class="hereinafter-cont">(Which term shall unless repugnant to the context shall mean and include his heirs, legal representatives, assigns, administrators and executors) of the other part.</p>
`;

  // ── WHEREAS recitals ─────────────────────────────────────────────────────
  const whereasHtml = compileWhereas(state);

  // ── NOW THIS DEED heading ────────────────────────────────────────────────
  const nowHeading = `<p class="now-heading">NOW THIS DEED OF RELEASE WITNESSTH AS FOLLOWS:-</p>`;

  // ── Operative clauses ─────────────────────────────────────────────────────
  const clauseLayout = state.clauseLayout;
  const insertedById = new Map((clauseLayout?.inserted || []).map(clause => [clause.id, clause.text]));
  const sourceTextById = new Map(RELEASE_DEED_CLAUSE_IDS.map((id, index) => [id, OPERATIVE_CLAUSES[index]]));
  const clausesHtml = mergeClauseOrder(clauseLayout).map((id, index) => {
    const sourceText = sourceTextById.get(id);
    const insertedText = insertedById.get(id);
    if (sourceText === undefined && insertedText === undefined) return '';
    const content = sourceText !== undefined
      ? esc(sourceText)
      : interactive
        ? `<span class="preview-inserted-text" data-control-clause="${esc(id)}" contenteditable="plaintext-only" spellcheck="true">${esc(insertedText)}</span>`
        : esc(insertedText);
    const sectionMarker = sourceText !== undefined ? ` data-section="${id}"` : '';
    return `<p class="clause"${sectionMarker}${interactive ? ` data-release-deed-clause="${esc(id)}"` : ''}><span class="clause-number">${index + 1}.</span> ${content}${interactive ? renderInlineClauseControls(id) : ''}</p>`;
  }).join('\n');

  // ── Schedule Property ────────────────────────────────────────────────────
  const scheduleHtml = scheduleSection(state);

  // ── Signing ───────────────────────────────────────────────────────────────
  const signingHtml = signingSection(state, releasors);

  const body = `
<div id="section-parties" data-section="parties">
${titleBlock}
<p class="by-label">BY</p>
<div id="section-releasors" data-section="releasors">${releasorHtml}</div>
${hereinafterReleasors}
<div id="section-releasee" data-section="releasee">${inFavourBlock}</div>
</div>
<div id="section-consideration" data-section="consideration">${whereasHtml}</div>
<div id="section-clauses" data-section="clauses">
${nowHeading}
${clausesHtml}
</div>
<div id="section-schedule" data-section="scheduleProperty">${scheduleHtml}</div>
<div id="section-signing" data-section="witnessesSigning">${signingHtml}</div>
`;

  return wrapReleaseDeed(body, interactive);
}

export interface ReleaseDeedCompileOptions {
  language?: DocumentLanguage;
  translatedValues?: Record<string, string>;
  staticContentVersion?: string;
  interactive?: boolean;
  clauseLayout?: ReleaseDeedClauseLayout;
}

const translatedValueForField = (
  fieldKey: string,
  translatedValues: Record<string, string>,
): string | undefined => {
  const indexed = fieldKey.match(/^releasors\.(\d+)\.(.+)$/);
  const witness = fieldKey.match(/^witnesses\.(\d+)\.(.+)$/);
  const releasee = fieldKey.match(/^releasees\.(\d+)\.(.+)$/);
  const flattenedKey = indexed
    ? `releasors__${indexed[1]}__${indexed[2]}`
      : witness
        ? `witnesses__${witness[1]}__${witness[2]}`
        : releasee
          ? `releasees__${releasee[1]}__${releasee[2]}`
      : fieldKey;
  return translatedValues[fieldKey] ?? translatedValues[flattenedKey];
};

const applyTranslatedValues = (
  state: ReleaseDeedWizardState,
  language: DocumentLanguage,
  translatedValues: Record<string, string>,
): ReleaseDeedWizardState => {
  if (language === DocumentLanguage.EN) return state;

  const next: ReleaseDeedWizardState = {
    ...state,
    releasors: state.releasors.map((member, index) => {
      const row = { ...member };
      (Object.keys(row) as Array<keyof typeof row>).forEach(key => {
        const fieldKey = `releasors.${index}.${String(key)}`;
        const translated = translatedValueForField(fieldKey, translatedValues);
        if (translated !== undefined && isFieldTranslatable('tpl_release_deed', fieldKey)) {
          row[key] = translated as never;
        }
      });
      return row;
    }),
    witnesses: (state.witnesses ?? DEFAULT_RELEASE_DEED_WITNESSES).map((witness, index) => {
      const row = { ...witness };
      const fieldKey = `witnesses.${index}.name`;
      const translated = translatedValueForField(fieldKey, translatedValues);
      if (translated !== undefined && isFieldTranslatable('tpl_release_deed', fieldKey)) row.name = translated;
      return row;
    }),
    releasees: (state.releasees ?? []).map((member, index) => {
      const row = { ...member };
      (Object.keys(row) as Array<keyof typeof row>).forEach(key => {
        if (key === 'id') return;
        const fieldKey = `releasees.${index}.${String(key)}`;
        const translated = translatedValueForField(fieldKey, translatedValues);
        if (translated !== undefined && isFieldTranslatable('tpl_release_deed', fieldKey)) row[key] = translated as never;
      });
      return row;
    }),
  };

  (Object.keys(state) as Array<keyof ReleaseDeedWizardState>).forEach(key => {
    if (key === 'releasors' || key === 'witnesses' || key === 'releasees') return;
    const fieldKey = String(key);
    const translated = translatedValueForField(fieldKey, translatedValues);
    if (translated !== undefined && isFieldTranslatable('tpl_release_deed', fieldKey)) {
      next[key] = translated as never;
    }
  });

  return next;
};

const localizeStaticReleaseDeedHtml = (html: string): string => {
  const protectedFields: string[] = [];
  const protectedHtml = html.replace(
    /<span data-field="[^"]+" class="draft-var[^"]*">[\s\S]*?<\/span>/g,
    fieldHtml => {
      const token = `__LEXDRAFT_FIELD_${protectedFields.length}__`;
      protectedFields.push(fieldHtml);
      return token;
    },
  );

  let localized = protectedHtml;
  Object.entries(RELEASE_DEED_KANNADA_STATIC_TEXT)
    .sort(([left], [right]) => right.length - left.length)
    .forEach(([source, target]) => {
      localized = localized.replaceAll(source, target);
    });

  protectedFields.forEach((fieldHtml, index) => {
    localized = localized.replace(`__LEXDRAFT_FIELD_${index}__`, fieldHtml);
  });
  return localized.replace('<html lang="en">', '<html lang="kn">');
};

export function compileReleaseDeed(
  state: ReleaseDeedWizardState,
  options: ReleaseDeedCompileOptions = {},
): string {
  const language = options.language ?? DocumentLanguage.EN;
  const staticContentVersion = options.staticContentVersion ?? RELEASE_DEED_STATIC_CONTENT_VERSION;
  if (language === DocumentLanguage.KN && !hasApprovedReleaseDeedKannadaContent(staticContentVersion)) {
    throw new Error('Approved Kannada Release Deed static content is unavailable.');
  }

  const localizedState = applyTranslatedValues({ ...state, clauseLayout: options.clauseLayout ?? state.clauseLayout }, language, options.translatedValues ?? {});
  const html = compileReleaseDeedEnglish(localizedState, options.interactive === true);
  return language === DocumentLanguage.KN ? localizeStaticReleaseDeedHtml(html) : html;
}

// ─── Helpers for the wizard save flow ────────────────────────────────────────

/** Serialise wizard state into flat string variables for document generation. */
export function wizardStateToReleaseDeedVariables(
  state: ReleaseDeedWizardState,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(state).map(([key, value]) => [
      key,
      Array.isArray(value) ||
        (value !== null && typeof value === 'object')
        ? JSON.stringify(value)
        : value,
    ]),
  );
}
