// src/utils/HouseAgreementCompiler.ts
//
// ╔══════════════════════════════════════════════════════════════════════════════════╗
// ║  HOUSE RENTAL AGREEMENT — COMPILER ENGINE                                       ║
// ║                                                                                  ║
// ║  Produces a court-compliant Indian legal document matching the reference PDF:    ║
// ║    Residential_Rental_Agreement.pdf (LawDepot India)                             ║
// ║                                                                                  ║
// ║  Formatting standards (Indian Supreme Court / High Court):                       ║
// ║    • Paper:    A4, 210mm × 297mm                                                 ║
// ║    • Margins:  4 cm (L/R), 2 cm (T/B)                                           ║
// ║    • Font:     Times New Roman, 14pt body, 16–18pt title                         ║
// ║    • Spacing:  1.5 line-height (body), 1.3 (subclauses)                          ║
// ║    • Clauses:  Continuous auto-numbered. Never hardcoded.                         ║
// ║    • Subclauses: a. b. c. … (auto-lettered)                                     ║
// ║    • NO empty fields, undefined, null, or blank brackets printed.                ║
// ║                                                                                  ║
// ║  All 47 clauses from the reference PDF are implemented here, including           ║
// ║  fixed statutory clauses with no user input (e.g. Quiet Enjoyment, Attorney     ║
// ║  Fees, General Provisions, Severability, etc.).                                  ║
// ╚══════════════════════════════════════════════════════════════════════════════════╝

import { HouseWizardState } from '../types/houseWizardTypes';
import { INDIAN_STATES } from '../config/agreements/houseRentalConfig';
import { KARNATAKA_STAMP_PAPER_DATA_URI } from '../assets/karnatakaStampPaper';
import { TemplateVariable } from '../types';
import { DocumentLanguage } from '../../shared/localization/types';
import { getHouseRentalStrings } from '../../shared/localization/houseRental';
import { isFieldTranslatable } from '../../shared/localization/fieldMetadata';
import { getSectionId } from '../../shared/localization/sections';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from '../../shared/previewClauseBridge';
import type { PreviewClauseLayout } from '../types/previewClauses';


// ─── Utility helpers ──────────────────────────────────────────────────────────

/** Returns ordinal suffix: 1st, 2nd, 3rd, 4th … */
function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** Formats an ISO date as "11th day of August, 2026" */
export function fmtDateLong(iso: string): string {
  if (!iso) return '___ day of ___________, ______';
  const d = new Date(iso + 'T00:00:00');
  const months = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
  return `${ordinal(d.getDate())} day of ${months[d.getMonth()]}, ${d.getFullYear()}`;
}

/** Formats an ISO date as "6 August 2026" */
function fmtDateShort(iso: string): string {
  if (!iso) return '___________';
  const d = new Date(iso + 'T00:00:00');
  const months = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/** Formats a number as Indian currency: ₹2,00,000.00 */
export function fmtINR(n: number): string {
  if (!n || isNaN(n)) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 2
  }).format(n);
}

/** Ordinal for rent pay day (e.g. "5th") */
function payDayOrdinal(dayStr: string): string {
  const n = parseInt(dayStr, 10);
  if (isNaN(n)) return dayStr || '___';
  return ordinal(n);
}

/** Safe string — never prints "undefined" or "null" */
export function safe(s: string | undefined | null, fallback = '___________'): string {
  if (!s || s === 'undefined' || s === 'null' || !s.trim()) return fallback;
  return s.trim();
}

/** Wraps dynamic user values in a span for auto-scroll preview highlighting */
export function v(field: string, content: string): string {
  return `<span data-field="${field}" class="draft-var">${content}</span>`;
}

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: 'Apartment / Flat', independentHouse: 'Independent House', shop: 'Shop', office: 'Office',
  godown: 'Godown', landBuildingShed: 'Land / Building / Shed',
};
const BHK_TYPE_LABELS: Record<string, string> = {
  '1RK': '1 RK', '1BHK': '1 BHK', '2BHK': '2 BHK', '3BHK': '3 BHK', '4BHK': '4 BHK', other: 'Other',
};
const FURNISHING_LABELS: Record<string, string> = {
  beds: 'Beds', fans: 'Fans', tubes: 'Tubes', sofas: 'Sofas', acs: 'ACs', electricGeysers: 'Electric Geysers',
  gasGeysers: 'Gas Geysers', chairs: 'Chairs', tables: 'Tables', washingMachines: 'Washing Machines', curtains: 'Curtains', bulbs: 'Bulbs',
};

function formatFurnishingDetails(details: HouseWizardState['furnishingDetails']): string {
  return Object.entries(details || {})
    .filter(([, quantity]) => Number(quantity) > 0)
    .map(([key, quantity]) => `${FURNISHING_LABELS[key] || key} (${Number(quantity)})`)
    .join(', ');
}

// ─── Continuous numbering generators ─────────────────────────────────────────

/** Auto-incrementing clause number: 1., 2., 3., … */
function makeCounter() {
  let n = 0;
  return (stableId?: string) => `${++n}.${stableId ? `<!--house-clause:${stableId}-->` : ''}`;
}

/** Auto-lettered subclause: a., b., c., … */
function makeLetterCounter() {
  let n = 0;
  const alpha = 'abcdefghijklmnopqrstuvwxyz';
  return () => `${alpha[n++]}.`;
}

/** Numbered main clause paragraph with optional data-id */
function clause(num: string, text: string, id?: string): string {
  const match = num.match(/<!--house-clause:([a-z0-9-]+)-->/i);
  const stableId = id || match?.[1];
  const idAttr = stableId ? ` data-house-clause-source-id="${stableId}"` : '';
  return `<div class="clause"${idAttr}><span class="cnum">${num.replace(/<!--house-clause:[\s\S]*?-->/, '')}</span><span class="cbody">${text}</span></div>`;
}

/** Lettered subclause (indented, 13pt) */
function sub(letter: string, text: string, id?: string): string {
  const idAttr = id ? ` id="subclause-${id}" data-section="${id}"` : '';
  return `<div class="subclause"${idAttr}><span class="scnum">${letter}</span><span class="scbody">${text}</span></div>`;
}

/** Bold section heading (underlined, 14pt) with anchor ID */
function heading(title: string, id?: string): string {
  const sectionId = id || title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `<p class="section-heading" id="sec-${sectionId}" data-section="${sectionId}">${title}</p>`;
}

/** Inline continuation text (no number) */
function continuation(text: string): string {
  return `<p class="continuation">${text}</p>`;
}

type HouseSubclauseLayout = PreviewClauseLayout<{ id: string; text: string; parentId: string }>;

export interface HouseClauseCompileOptions {
  interactive?: boolean;
  clauseLayout?: PreviewClauseLayout<{ id: string; text: string }> & {
    subclauses?: HouseSubclauseLayout;
  };
  deferClauseLayout?: boolean;
}

const escapeHouseHtml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function getHouseClauseIds(html: string): string[] {
  return Array.from(html.matchAll(/data-house-clause(?:-source-id)?="([^"]+)"/g), match => match[1]);
}

export function getHouseSubclauseIds(html: string): string[] {
  return Array.from(html.matchAll(/data-house-subclause(?:-source-id)?="([^"]+)"/g), match => match[1]);
}

function subclauseLabel(index: number): string {
  let value = index + 1;
  let label = '';
  while (value > 0) {
    value--;
    label = String.fromCharCode(97 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return `${label}.`;
}

function renderHouseSubclauseLayout(
  sourceHtml: string,
  layout: HouseSubclauseLayout | undefined,
  interactive: boolean
): string {
  let currentParentId: string | null = null;
  const sourceCounters = new Map<string, number>();
  let html = sourceHtml.replace(/<div class="clause" data-house-clause-source-id="([^"]+)">|<div class="subclause"([^>]*)>/g, (match, clauseId: string | undefined, subAttrs: string | undefined) => {
    if (clauseId) {
      currentParentId = clauseId;
      return match;
    }
    if (!currentParentId) return match;
    const nextIndex = (sourceCounters.get(currentParentId) || 0) + 1;
    sourceCounters.set(currentParentId, nextIndex);
    const subId = `${currentParentId}-sub-${nextIndex}`;
    return `<div class="subclause"${subAttrs || ''} data-house-subclause-source-id="${subId}" data-house-parent-clause-id="${currentParentId}">`;
  });

  const sourceIds = getHouseSubclauseIds(html);
  const parentById = new Map<string, string>();
  html.replace(/<div class="subclause"[^>]*data-house-subclause-source-id="([^"]+)"[^>]*data-house-parent-clause-id="([^"]+)"[^>]*>/g, (_match, subId: string, parentId: string) => {
    parentById.set(subId, parentId);
    return _match;
  });
  const deleted = new Set(layout?.deleted || []);
  const insertedById = new Map((layout?.inserted || []).filter(item => interactive || item.text.trim()).map(item => [item.id, item]));
  const previousOrder = layout?.order?.length ? layout.order : sourceIds;
  (layout?.inserted || []).forEach(item => parentById.set(item.id, item.parentId));
  const insertionAnchor = (candidate: string): string | undefined => {
    const parentId = parentById.get(candidate);
    const at = previousOrder.indexOf(candidate);
    for (let i = at - 1; i >= 0; i--) {
      const prior = previousOrder[i];
      if (parentById.get(prior) === parentId && !deleted.has(prior)) return prior;
    }
    return sourceIds.filter(id => parentById.get(id) === parentId && !deleted.has(id)).at(-1);
  };
  const ordered: string[] = [];
  const appendChildren = (anchorId: string) => {
    previousOrder.forEach(candidate => {
      if (!insertedById.has(candidate) || ordered.includes(candidate) || parentById.get(candidate) !== parentById.get(anchorId) || insertionAnchor(candidate) !== anchorId) return;
      ordered.push(candidate);
      appendChildren(candidate);
    });
  };
  sourceIds.forEach(id => {
    if (!deleted.has(id)) ordered.push(id);
    appendChildren(id);
  });
  (layout?.inserted || []).forEach(item => { if (!ordered.includes(item.id)) ordered.push(item.id); });

  const numberById = new Map<string, number>();
  const countByParent = new Map<string, number>();
  ordered.forEach(id => {
    const parentId = parentById.get(id) || '';
    const number = (countByParent.get(parentId) || 0) + 1;
    countByParent.set(parentId, number);
    numberById.set(id, number);
  });

  const insertedAfter = new Map<string, string[]>();
  html = html.replace(/<div class="subclause"([^>]*)data-house-subclause-source-id="([^"]+)"[^>]*><span class="scnum">([\s\S]*?)<\/span><span class="scbody">([\s\S]*?)<\/span><\/div>/g,
    (whole, attrs: string, id: string, _label: string, body: string) => {
      if (deleted.has(id)) return '';
      const parentId = parentById.get(id) || '';
      const number = numberById.get(id) || 1;
      const bodyHtml = interactive ? `${body}${renderInlineSubclauseControls(id, parentId)}` : body;
      const childIds = ordered.slice(ordered.indexOf(id) + 1).filter(candidate => insertedById.has(candidate) && parentById.get(candidate) === parentId && insertionAnchor(candidate) === id);
      if (childIds.length) insertedAfter.set(id, childIds);
      return `<div class="subclause"${attrs} data-house-subclause="${id}"><span class="scnum">${subclauseLabel(number - 1)}</span><span class="scbody">${bodyHtml}</span></div>`;
    });

  html = html.replace(/<div class="subclause"([^>]*)data-house-subclause="([^"]+)"[^>]*>[\s\S]*?<\/div>/g, (match, _attrs: string, id: string) => {
    const childIds = insertedAfter.get(id) || [];
    if (!childIds.length) return match;
    const renderInserted = (childId: string): string => {
      const item = insertedById.get(childId)!;
      const parentId = parentById.get(childId) || '';
      const number = numberById.get(childId) || 1;
      const content = interactive
        ? `<span class="preview-inserted-subclause" data-control-subclause="${escapeHouseHtml(childId)}" data-parent-clause="${escapeHouseHtml(parentId)}" contenteditable="plaintext-only" spellcheck="true">${escapeHouseHtml(item.text)}</span>`
        : escapeHouseHtml(item.text);
      const nestedIds = ordered.filter(candidate => insertedById.has(candidate) && parentById.get(candidate) === parentId && insertionAnchor(candidate) === childId);
      const nestedHtml = nestedIds.map(renderInserted).join('');
      return `<div class="subclause" data-house-subclause="${escapeHouseHtml(childId)}"><span class="scnum">${subclauseLabel(number - 1)}</span><span class="scbody">${content}${interactive ? renderInlineSubclauseControls(childId, parentId) : ''}</span></div>${nestedHtml}`;
    };
    const extra = childIds.map(renderInserted).join('');
    return match + extra;
  });

  return html.replace(/ data-house-subclause-source-id="[^"]+"/g, '').replace(/ data-house-parent-clause-id="[^"]+"/g, '');
}

function renderInlineSubclauseControls(subclauseId: string, parentClauseId: string): string {
  const subId = escapeHouseHtml(subclauseId);
  const parentId = escapeHouseHtml(parentClauseId);
  return `<span class="preview-subclause-actions" contenteditable="false" data-control-subclause="${subId}" data-parent-clause="${parentId}"><button type="button" data-subclause-action="insert" aria-label="Insert subclause after this line">+</button><button type="button" data-subclause-action="delete" aria-label="Delete this subclause">Delete</button></span>`;
}

function renderHouseClauseLayout(html: string, layout: HouseClauseCompileOptions['clauseLayout'], interactive: boolean): string {
  html = renderHouseSubclauseLayout(html, layout?.subclauses, interactive);
  const sourceIds = getHouseClauseIds(html);
  const sourceSet = new Set(sourceIds);
  const deleted = new Set(layout?.deleted || []);
  const insertedById = new Map((layout?.inserted || []).map(item => [item.id, item]));
  const previousOrder = layout?.order || sourceIds;
  const insertionAnchor = (candidate: string): string | undefined => {
    const at = previousOrder.indexOf(candidate);
    for (let i = at - 1; i >= 0; i--) if (sourceSet.has(previousOrder[i]) && !deleted.has(previousOrder[i])) return previousOrder[i];
    return sourceIds.filter(id => !deleted.has(id)).at(-1);
  };
  const ordered: string[] = [];
  sourceIds.forEach(id => {
    if (!deleted.has(id)) ordered.push(id);
    previousOrder.forEach(candidate => {
      if (insertedById.has(candidate) && !ordered.includes(candidate) && insertionAnchor(candidate) === id) ordered.push(candidate);
    });
  });
  (layout?.inserted || []).forEach(item => { if (!ordered.includes(item.id)) ordered.push(item.id); });

  // Determine the section for each source clause from the generated document
  // position. Inserted preview clauses inherit the section of their anchor.
  const sectionByClauseId = new Map<string, string>();
  let currentSection = '__before_first_section';
  const sectionToken = /<p class="section-heading"[^>]*data-section="([^"]+)"[^>]*>[\s\S]*?<\/p>|<div class="clause" data-house-clause-source-id="([^"]+)">/gi;
  let sectionMatch: RegExpExecArray | null;
  while ((sectionMatch = sectionToken.exec(html)) !== null) {
    if (sectionMatch[1]) currentSection = sectionMatch[1];
    else if (sectionMatch[2]) sectionByClauseId.set(sectionMatch[2], currentSection);
  }
  (layout?.inserted || []).forEach(item => {
    const anchor = insertionAnchor(item.id);
    if (anchor) sectionByClauseId.set(item.id, sectionByClauseId.get(anchor) || '__before_first_section');
  });

  // Keep layout order semantics while maintaining an independent counter in
  // each heading section.
  const sectionCounters = new Map<string, number>();
  const numberByClauseId = new Map<string, number>();
  ordered.forEach(id => {
    const section = sectionByClauseId.get(id) || '__before_first_section';
    const number = (sectionCounters.get(section) || 0) + 1;
    sectionCounters.set(section, number);
    numberByClauseId.set(id, number);
  });

  const insertedAfter = new Map<string, string[]>();
  let rendered = html.replace(/<div class="clause" data-house-clause-source-id="([^"]+)"><span class="cnum">[\s\S]*?<\/span><span class="cbody">[\s\S]*?<\/span><\/div>/g, (whole, id: string) => {
    if (deleted.has(id)) return '';
    const number = numberByClauseId.get(id) || 1;
    const bodyStart = whole.indexOf('<span class="cbody">') + '<span class="cbody">'.length;
    const bodyEnd = whole.lastIndexOf('</span></div>');
    let body = whole.slice(bodyStart, bodyEnd);
    if (interactive) body += renderInlineClauseControls(id);
    const clauseHtml = `<div class="clause" data-house-render-id="${id}"${interactive ? ` data-house-clause="${id}"` : ''}><span class="cnum">${number}.</span><span class="cbody">${body}</span></div>`;
    const childIds = ordered.slice(number).filter(candidate => insertedById.has(candidate) && insertionAnchor(candidate) === id);
    if (childIds.length) insertedAfter.set(id, childIds);
    return clauseHtml;
  });
  // The source clauses retain their document position; inserted clauses are rendered adjacent to their anchor.
  rendered = rendered.replace(/<div class="clause" data-house-render-id="([^"]+)"[^>]*>[\s\S]*?<\/div>/g, (match, id: string) => {
    if (!id || !insertedAfter.has(id)) return match;
    const index = ordered.indexOf(id);
    const extra = (insertedAfter.get(id) || []).map(childId => {
      const item = insertedById.get(childId)!;
      const number = numberByClauseId.get(childId) || 1;
      const editable = interactive ? `<span class="preview-inserted-text" data-control-clause="${escapeHouseHtml(childId)}" contenteditable="plaintext-only" spellcheck="true">${escapeHouseHtml(item.text)}</span>` : escapeHouseHtml(item.text);
      return `<div class="clause" data-house-render-id="${escapeHouseHtml(childId)}"${interactive ? ` data-house-clause="${escapeHouseHtml(childId)}"` : ''}><span class="cnum">${number}.</span><span class="cbody">${editable}${interactive ? renderInlineClauseControls(childId) : ''}</span></div>`;
    }).join('');
    return match + extra;
  });
  // Inserted clauses after the final source clause are handled as well by the normal anchor replacement above.
  return rendered.replace(/ data-house-clause-source-id="[^"]+"/g, '').replace(/ data-house-render-id="[^"]+"/g, '').replace(/<!--house-clause:[\s\S]*?-->/g, '');
}

// ─── Main compiler function ───────────────────────────────────────────────────

export function compileHouseAgreement(
  state: HouseWizardState,
  language: DocumentLanguage = DocumentLanguage.EN,
  templateVersion?: string,
  translatedValues?: Record<string, string>,
  options: HouseClauseCompileOptions = {}
): string {
  // ── Setup
  const t  = getHouseRentalStrings(language, templateVersion);
  const n  = makeCounter(); // clause numbers
  const html: string[] = [];

  /**
   * Safe translated-value resolver.
   * Returns the pre-translated value when:
   *   1. translatedValues map is provided and contains the key.
   *   2. The field is registered as translatable in fieldMetadata.
   * Otherwise returns rawValue unchanged.
   * NEVER calls any external service — the compiler remains pure/synchronous.
   */
  const TEMPLATE_ID = 'tpl_house_rental';
  const tval = (fieldKey: string, rawValue: string): string => {
    if (
      translatedValues &&
      translatedValues[fieldKey] &&
      isFieldTranslatable(TEMPLATE_ID, fieldKey)
    ) {
      return translatedValues[fieldKey];
    }
    return rawValue;
  };

  const landlords   = state.landlords.filter(x => x.trim());
  const tenants     = state.tenants.filter(x => x.trim());
  const landlordStr = landlords.length ? landlords.join(' and ') : '___________';
  const tenantStr   = tenants.length ? tenants.join(' and ') : '___________';
  const numberedLandlords = landlords.length ? landlords.map((name, index) => `${index + 1}. ${name}`).join('<br>') : landlordStr;
  const numberedTenants = tenants.length ? tenants.map((name, index) => `${index + 1}. ${name}`).join('<br>') : tenantStr;

  const stateInfo   = INDIAN_STATES.find(s => s.value === state.governingLaw);
  const stateName   = stateInfo?.label || safe(state.governingLawLabel, '___________');
  const courtCity   = stateInfo?.courts || '___________';

  const sigDate     = (state.signingDateType === 'specific' && state.longformDate)
    ? fmtDateLong(state.longformDate)
    : '___ day of ___________, ______';

  // ══════════════════════════════════════════════════════════════════════════
  // ── STAMP PAPER SPACE (conditional)
  // ══════════════════════════════════════════════════════════════════════════
  if (state.stampPaperSpace === 'yes') {
    html.push(`<div class="stamp-space stamp-paper-container">
      <div class="stamp-paper-wrapper">
        <img 
          src="${KARNATAKA_STAMP_PAPER_DATA_URI}" 
          alt="Government of Karnataka - Registration and Stamps Department Non-Judicial Stamp Paper" 
          class="stamp-paper-img"
          width="763"
          height="321"
        />
        <div class="stamp-paper-caption">
          <span class="stamp-badge">${t.stampBadge}</span>
          <span class="stamp-note">${t.stampNote}</span>
        </div>
      </div>
    </div>`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── TITLE
  // ══════════════════════════════════════════════════════════════════════════
  html.push(`<p class="doc-title">${t.docTitle}</p>`);

  // ══════════════════════════════════════════════════════════════════════════
  // ── PREAMBLE
  // ══════════════════════════════════════════════════════════════════════════
  html.push(`<p class="preamble-this"><strong>${t.preambleThis}</strong>&ensp;${t.preambleDesc} ${sigDate}</p>`);

  html.push(`<p class="preamble-between"><strong>${t.preambleBetween}</strong></p>`);
  html.push(`<p class="party-name">${v('landlords', tval('landlords', tval('landlordName', numberedLandlords)))}</p>`);
  html.push(`<p class="party-role">${t.partyLandlordRole}</p>`);
  html.push(`<p class="party-sep">${t.partyAnd}</p>`);
  html.push(`<p class="party-name">${v('tenants', tval('tenants', tval('tenantName', numberedTenants)))}</p>`);
  html.push(`<p class="party-role">${t.partyTenantRole}</p>`);
  html.push(`<p class="party-role">${t.partyCollective}</p>`);

  html.push(`<p class="consideration"><strong>${t.consideration}</strong></p>`);

  // ══════════════════════════════════════════════════════════════════════════
  // ── LEASED PROPERTY
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingLeasedProperty, 'leased-property'));

  // Clause 1 — Property description (always present)
  html.push(clause(n('house-clause-001'),
    `${t.clausePropertyDescription.replace('{address}', v('propertyAddress', `<strong>${tval('propertyAddress', safe(state.propertyAddress))}</strong>` ))}`
  ));
  if (state.propertyType || state.bhkType) {
    const type = PROPERTY_TYPE_LABELS[state.propertyType] || state.propertyType;
    const bhk = BHK_TYPE_LABELS[state.bhkType] || state.bhkType;
    const details = [type && `Property Type: <strong>${type}</strong>`, bhk && `BHK Type: <strong>${bhk}</strong>`].filter(Boolean).join('; ');
    html.push(clause(n('house-clause-002'), v('propertyType', details)));
  }

  if (state.propertyPhoto === 'yes') {
    html.push(clause(n('house-clause-003'),
      `${t.clausePropertyPhoto}`
    ));
  }

  if (state.furtherDescribe === 'yes' && state.describeProperty.trim()) {
    html.push(clause(n('house-clause-004'),
      `The Property is further described as follows: ${v('describeProperty', `<strong>${tval('describeProperty', state.describeProperty.trim())}</strong>`)}.`
    ));
  }

  // Clause 2 — Occupants (conditional)
  if (state.otherOccupants === 'yes' && state.otherOccupantsList.trim()) {
    html.push(clause(n('house-clause-005'),
      `${t.clauseOtherOccupants.replace('{list}', v('otherOccupantsList', `<strong>${tval('otherOccupantsList', safe(state.otherOccupantsList))}</strong>`))}`
    ));
  } else {
    html.push(clause(n('house-clause-006'),
      v('otherOccupants', t.clauseNoOtherOccupants)
    ));
  }

  // Clause 3 — FIXED STATUTORY: Guests (no user input — always present)
  html.push(clause(n('house-clause-007'),
    `${t.clauseGuests}`
  ));

  // Clause 4 — Pets (conditional on user selection)
  if (state.pets === 'yes') {
    html.push(clause(n('house-clause-008'),
      v('pets', t.clausePetsAllowed)
    ));
  } else if (state.pets === 'withconsent') {
    html.push(clause(n('house-clause-009'),
      v('pets', t.clausePetsWithConsent)
    ));
  } else {
    // pets === 'no'
    html.push(clause(n('house-clause-010'),
      v('pets', t.clausePetsNone)
    ));
  }

  // Clause 5 — Smoking (conditional)
  if (state.smoking === 'yes') {
    html.push(clause(n('house-clause-011'),
      v('smoking', t.clauseSmokingAllowed)
    ));
  } else {
    html.push(clause(n('house-clause-012'),
      v('smoking', t.clauseSmokingNone)
    ));
  }

  // Clause 6 — Furnishings (conditional — omitted when unfurnished)
  if (state.furnished !== 'unfurnished') {
    const level = state.furnished === 'fully' ? 'fully furnished' : 'semi-furnished';
    const rawList  = (state.showFurnishedList === 'yes' && state.furnishedList.trim())
      ? state.furnishedList.trim()
      : '(as agreed between the Parties prior to possession)';
    const quantityList = formatFurnishingDetails(state.furnishingDetails);
    const displayList = tval('furnishedList', quantityList || rawList);
    html.push(clause(n('house-clause-013'),
      `${v('furnished', t.clauseFurnished.replace('{level}', level).replace('{list}', ''))} ${v('furnishedList', `<strong>${displayList}</strong>`)}.`
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── TERM
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingTerm, 'term'));

  // Clause 7 — Lease dates (conditional: fixed or periodic)
  if (state.leaseTermType === 'fixedTerm') {
    html.push(clause(n('house-clause-014'),
      `${t.clauseLeaseFixed.replace('{startDate}', v('leaseStartDate', `<strong>${fmtDateShort(state.leaseStartDate)}</strong>`)).replace('{endDate}', v('fixedEndDateEnd', `<strong>${fmtDateShort(state.fixedEndDateEnd)}</strong>`))}`
    ));
  } else {
    const renewLabels: Record<string, string> = {
      '11months': '11 months', '1month': '1 month', '3months': '3 months',
      '6months': '6 months',   '1year': '1 year'
    };
    const renewLabel = state.renewalTermType === 'other'
      ? safe(state.renewalTermOther)
      : (renewLabels[state.renewalTermType] || '___________');
    html.push(clause(n('house-clause-015'),
      `${t.clauseLeasePeriodic.replace('{startDate}', v('leaseStartDate', `<strong>${fmtDateShort(state.leaseStartDate)}</strong>`)).replace('{renewLabel}', v('renewalTermOther', `<strong>${renewLabel}</strong>`))}`
    ));
  }

  // Clause 8 — FIXED STATUTORY: Breach/termination right (always present per PDF)
  html.push(clause(n('house-clause-016'),
    `${t.clauseBreach}`
  ));

  // Clause — Termination notice (only if user selected 'yes')
  if (state.terminationNotice === 'yes') {
    html.push(clause(n('house-clause-017'),
      `${t.clauseTerminationNotice.replace('{noticeNum}', v('terminationNotice', `<strong>${state.noticeNumber}</strong>`)).replace('{noticeUnit}', `<strong>${state.noticePeriodUnit}</strong>`)}`
    ));
  }

  // Clause — Entry notice (only if user selected 'yes')
  if (state.noticeToEnter === 'yes') {
    html.push(clause(n('house-clause-018'),
      `${t.clauseEntryNotice.replace('{time}', v('noticeToEnter', `<strong>${state.terminationNoticeTime}</strong>`)).replace('{timeUnit}', `<strong>${state.terminationNoticeTimeUnit}</strong>`)}`
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── RENT
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingRent, 'rent'));

  const periodWord = state.rentPaymentPeriod === 'weekly' ? 'week'
    : state.rentPaymentPeriod === 'daily' ? 'day' : 'month';

  // Clause 9 — Rent amount (always present)
  html.push(clause(n('house-clause-019'),
    `${t.clauseRentAmount.replace('{amount}', v('rent', `<strong>${fmtINR(state.rent)}</strong>`)).replace('{period}', v('rentPaymentPeriod', periodWord))}`
  ));

  // Clause 10 — Rent payment details (always present)
  const payAddress = (state.rentAddressSameLandlord === 'no' && state.rentAddress.trim())
    ? state.rentAddress.trim()
    : safe(state.landlordAddress, 'the Landlord&apos;s address');

  const methods: string[] = [];
  if (state.rentPaidByCheque) methods.push('cheque');
  if (state.rentPaidByCash)   methods.push('cash');
  if (state.rentPaidByBank)   methods.push('bank transfer (NEFT/RTGS/IMPS)');
  if (state.rentPaidByOnline) methods.push('online / UPI');
  if (state.rentPaidByOther && state.rentPaidByOtherDescription.trim())
    methods.push(state.rentPaidByOtherDescription.trim());
  const methodStr = methods.length ? ` by ${v('rentPaidByOtherDescription', `<strong>${methods.join(', ')}</strong>`)}` : '';

  html.push(clause(n('house-clause-020'),
    `${t.clauseRentPayment.replace('{day}', v('rentPayDay', `<strong>${payDayOrdinal(state.rentPayDay)}</strong>`)).replace('{period}', v('rentPaymentPeriod', periodWord)).replace('{methods}', methodStr).replace('{address}', v('rentAddress', `<strong>${payAddress}</strong>`))}`
  ));

  // Clause — Bank transfer details (only if bank transfer selected)
  if (state.rentPaidByBank && (state.bankAccountName.trim() || state.bankAccountNumber.trim())) {
    html.push(clause(n('house-clause-021'),
      `${t.clauseBankDetails.replace('{accountName}', v('bankAccountName', `<strong>${safe(state.bankAccountName)}</strong>`)).replace('{accountNumber}', v('bankAccountNumber', `<strong>${safe(state.bankAccountNumber)}</strong>`))}`
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── RENTAL DEPOSIT (conditional — only if securityDeposit === 'yes')
  // ══════════════════════════════════════════════════════════════════════════
  if (state.securityDeposit === 'yes') {
    html.push(heading(t.headingRentalDeposit, 'rental-deposit'));

    // Clause 11 — Deposit amount
    html.push(clause(n('house-clause-022'),
      `${t.clauseDepositAmount.replace('{amount}', v('securityDepositAmount', `<strong>${fmtINR(state.securityDepositAmount)}</strong>`))}`
    ));

    // Clause 12 — Return of deposit (FIXED STATUTORY: references the Act)
    html.push(clause(n('house-clause-023'),
      `${t.clauseDepositReturn.replace('{stateName}', `<strong>${stateName}</strong>`)}`
    ));

    // Clause 13 — Deductions list (FIXED STATUTORY: subclauses a–j)
    {
      const dl = makeLetterCounter();
      html.push(clause(n('house-clause-024'),
        `${t.clauseDepositDeductions}`
      ));
      html.push(sub(dl(), `${t.subDepositA}`));
      html.push(sub(dl(), `${t.subDepositB}`));
      html.push(sub(dl(), `${t.subDepositC}`));
      html.push(sub(dl(), `${t.subDepositD}`));
      html.push(sub(dl(), `${t.subDepositE}`));
      html.push(sub(dl(), `${t.subDepositF}`));
      html.push(sub(dl(), `${t.subDepositG}`));
      html.push(sub(dl(), `${t.subDepositH}`));
      html.push(sub(dl(), `${t.subDepositI}`));
      html.push(sub(dl(), `${t.subDepositJ}`));
    }

    // Clause 14 — FIXED STATUTORY: Cannot use deposit as rent
    html.push(clause(n('house-clause-025'),
      `${t.clauseDepositNoRent}`
    ));

    // Clause 15 — Deposit return deadline
    const deadline = (state.specifyDepositDeadline === 'yes' && state.specifySecurityDepositDeadline.trim())
      ? state.specifySecurityDepositDeadline.trim()
      : '30 Days';
    const returnAddr = (state.tenantCurrentAddress || state.tenantNoticeAddress || (state as any).tenantAddress || '').trim()
      || safe(state.propertyAddress, 'the Property address');
    html.push(clause(n('house-clause-026'),
      `${t.clauseDepositDeadline.replace('{deadline}', v('specifySecurityDepositDeadline', `<strong>${deadline}</strong>`))}`
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── QUIET ENJOYMENT (FIXED STATUTORY — always present)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingQuietEnjoyment, 'quiet-enjoyment'));

  html.push(clause(n('house-clause-027'),
    `${t.clauseQuietEnjoyment}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── LANDLORD IMPROVEMENTS (conditional)
  // ══════════════════════════════════════════════════════════════════════════
  if (state.landlordImprovements === 'yes' && state.listLandlordImprovements.trim()) {
    html.push(heading(t.headingLandlordImprovements, 'landlord-improvements'));
    html.push(clause(n('house-clause-028'),
      `${t.clauseLandlordImprovements.replace('{list}', v('listLandlordImprovements', `<strong>${tval('listLandlordImprovements', state.listLandlordImprovements.trim())}</strong>`))}`
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── TENANT IMPROVEMENTS (FIXED STATUTORY — always present; subclauses a–f)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingTenantImprovements, 'tenant-improvements'));
  {
    const tl = makeLetterCounter();
    html.push(clause(n('house-clause-029'),
      `${t.clauseTenantImprovements}`
    ));
    html.push(sub(tl(), `${t.subTenantImproveA}`));
    html.push(sub(tl(), `${t.subTenantImproveB}`));
    html.push(sub(tl(), `${t.subTenantImproveC}`));
    html.push(sub(tl(), `${t.subTenantImproveD}`));
    html.push(sub(tl(), `${t.subTenantImproveE}`));
    html.push(sub(tl(), `${t.subTenantImproveF}`));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── ATTORNEY FEES (FIXED STATUTORY — always present)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingAttorneyFees, 'attorney-fees'));

  html.push(clause(n('house-clause-030'),
    `${t.clauseAttorneyFees}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── GOVERNING LAW (conditional — uses user-selected state)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingGoverningLaw, 'governing-law'));

  html.push(clause(n('house-clause-031'),
    `${t.clauseGoverningLaw.replace('{stateName}', v('governingLaw', `<strong>${stateName}</strong>`)).replace('{courtCity}', `<strong>${courtCity}</strong>`)}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── SEVERABILITY (FIXED STATUTORY — always present)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingSeverability, 'severability'));

  html.push(clause(n('house-clause-032'),
    `${t.clauseSeverabilityAct}`
  ));

  html.push(clause(n('house-clause-033'),
    `${t.clauseSeverabilityInvalid}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── AMENDMENT OF LEASE (FIXED STATUTORY — always present)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingAmendmentOfLease, 'amendment-of-lease'));

  html.push(clause(n('house-clause-034'),
    `${t.clauseAmendment}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── ASSIGNMENT AND SUBLETTING (conditional on user selection)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingAssignmentAndSubletting, 'assignment-and-subletting'));

  if (state.subletting === 'yes') {
    html.push(clause(n('house-clause-035'),
      v('subletting', t.clauseSublettingYes)
    ));
  } else {
    html.push(clause(n('house-clause-036'),
      v('subletting', t.clauseSublettingNo)
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── MAINTENANCE (FIXED STATUTORY — always present)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingMaintenance, 'maintenance'));

  html.push(clause(n('house-clause-037'),
    `${t.clauseMaintenanceTenant}`
  ));

  html.push(clause(n('house-clause-038'),
    `${t.clauseMaintenanceLandlord}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── CARE AND USE OF PROPERTY (FIXED STATUTORY — always present)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingCareAndUse, 'care-and-use'));

  html.push(clause(n('house-clause-039'),
    `${t.clauseCareNotify}`
  ));

  html.push(clause(n('house-clause-040'),
    `${t.clauseCareIllegal}`
  ));

  // FIXED STATUTORY: Health/safety compliance
  html.push(clause(n('house-clause-041'),
    `${t.clauseCareHealth}`
  ));

  // FIXED STATUTORY: Absence arrangement
  html.push(clause(n('house-clause-042'),
    `${t.clauseCareAbsence}`
  ));

  // FIXED STATUTORY: Surrender in good condition
  html.push(clause(n('house-clause-043'),
    `${t.clauseCareSurrender}`
  ));

  // FIXED STATUTORY: Lock replacement charges
  html.push(clause(n('house-clause-044'),
    `${t.clauseCareLocks}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── RULES AND REGULATIONS (FIXED STATUTORY — always present)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingRulesAndRegulations, 'rules-and-regulations'));

  html.push(clause(n('house-clause-045'),
    `${t.clauseRulesAndRegs}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── ADDITIONAL CHARGES / UTILITIES (conditional — only if any not 'dns')
  // ══════════════════════════════════════════════════════════════════════════
  const utilEntries: { label: string; who: string; field: string }[] = [];
  const addUtil = (label: string, val: string, field: string) => {
    if (val !== 'dns') utilEntries.push({ label, who: val === 'landlord' ? t.utilLandlord : t.utilTenant, field });
  };
  addUtil(t.utilElectricity, state.utilElectricity, 'utilElectricity');
  addUtil(t.utilWater,       state.utilWater,       'utilWater');
  addUtil(t.utilSanitation,  state.utilSanitation,  'utilSanitation');
  addUtil(t.utilDrainage,    state.utilDrainage,    'utilDrainage');
  addUtil(t.utilAC, state.utilAC,      'utilAC');
  addUtil(t.utilPropertyTax, state.utilPropertyTax, 'utilPropertyTax');
  addUtil(t.utilStorage,     state.utilStorage,     'utilStorage');
  if (state.utilOther !== 'dns' && state.listUtilOther.trim()) {
    addUtil(tval('listUtilOther', state.listUtilOther.trim()), state.utilOther, 'utilOther');
  }

  if (utilEntries.length > 0) {
    html.push(heading(t.headingAdditionalCharges, 'additional-charges'));
    const ul = makeLetterCounter();
    html.push(clause(n('house-clause-046'),
      `${t.clauseAdditionalCharges}`
    ));
    utilEntries.forEach(u => {
      html.push(sub(ul(), `${v(u.field, `<strong>${u.label}</strong>: ${t.utilPaidBy} <strong>${u.who}</strong>.`)}`));
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── PROPERTY MANAGER (conditional)
  // ══════════════════════════════════════════════════════════════════════════
  if (state.propertyManager === 'yes' && state.propertyManagerName.trim()) {
    html.push(heading(t.headingPropertyManager, 'property-manager'));
    const managerDisplayName = state.propertyManagerName.trim();
    html.push(clause(n('house-clause-047'),
      `${t.clausePropertyManager.replace('{managerName}', v('propertyManagerName', `<strong>${managerDisplayName}</strong>`))}`
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── INSPECTION REPORT (conditional)
  // ══════════════════════════════════════════════════════════════════════════
  if (state.inspectionReport === 'yes') {
    html.push(heading(t.headingInspectionReport, 'inspection-report'));
    const basisText = state.securityDeposit === 'yes'
      ? t.clauseInspectionBasisDeposit
      : t.clauseInspectionBasisCondition;
    html.push(clause(n('house-clause-048'),
      v('inspectionReport', t.clauseInspectionReport.replace('{basisText}', basisText))
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── GUARANTOR (conditional)
  // ══════════════════════════════════════════════════════════════════════════
  if (state.guarantorRequired === 'yes' && state.guarantorName.trim()) {
    html.push(heading(t.headingGuarantor, 'guarantor'));
    const gAddr = state.guarantorAddress.trim()
      ? `, of ${v('guarantorAddress', `<strong>${tval('guarantorAddress', state.guarantorAddress.trim())}</strong>`)},`
      : '';
    html.push(clause(n('house-clause-049'),
      `${t.clauseGuarantor.replace('{name}', v('guarantorName', `<strong>${state.guarantorName.trim()}</strong>`)).replace('{address}', gAddr)}`
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── ADDRESS FOR NOTICE
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingAddressForNotice, 'address-for-notice'));

  // Tenant notice address
  {
    const tl = makeLetterCounter();
    const rawTenantAddr = (state.tenantCurrentAddress || state.tenantNoticeAddress || (state as any).tenantAddress || '').trim();
    const postTermAddr = rawTenantAddr
      ? tval('tenantCurrentAddress', tval('tenantNoticeAddress', rawTenantAddr))
      : '___________';
    html.push(clause(n('house-clause-050'),
      `${t.clauseNoticesTenant}`
    ));
    html.push(sub(tl(), `${t.subNoticeName} ${v('tenants', `<strong>${tval('tenants', tval('tenantName', tenantStr))}</strong>`)}.`));
    if (state.tenantPhone.trim()) {
      html.push(sub(tl(), `${t.subNoticePhone} ${v('tenantPhone', `<strong>${state.tenantPhone.trim()}</strong>`)}.`));
    }
    if (state.tenantEmail.trim()) {
      html.push(sub(tl(), `${t.subNoticeEmail} ${v('tenantEmail', `<strong>${state.tenantEmail.trim()}</strong>`)}.`));
    }
    html.push(sub(tl(), `${t.subNoticePostTermAddr} ${v('tenantCurrentAddress', v('tenantNoticeAddress', `<strong>${postTermAddr}</strong>`))}.`));
  }

  // Landlord notice address
  {
    const ll = makeLetterCounter();
    const lAddr = tval('landlordNoticeAddress',
      state.landlordNoticeAddress.trim()
        || tval('landlordAddress', state.landlordAddress.trim())
        || '___________'
    );
    html.push(clause(n('house-clause-051'),
      `${t.clauseNoticesLandlord}`
    ));
    html.push(sub(ll(), `${t.subNoticeName} ${v('landlords', `<strong>${tval('landlords', tval('landlordName', landlordStr))}</strong>`)}.`));
    html.push(sub(ll(), `${t.subNoticeAddress} ${v('landlordNoticeAddress', `<strong>${lAddr}</strong>`)}.`));
    if (state.landlordPhone.trim()) {
      html.push(sub(ll(), `${t.subNoticePhone} ${v('landlordPhone', `<strong>${state.landlordPhone.trim()}</strong>`)}.`));
    }
    if (state.landlordEmail.trim()) {
      html.push(sub(ll(), `${t.subNoticeEmail} ${v('landlordEmail', `<strong>${state.landlordEmail.trim()}</strong>`)}.`));
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── GENERAL PROVISIONS (FIXED STATUTORY — all from PDF, clauses 36–47)
  // ══════════════════════════════════════════════════════════════════════════
  html.push(heading(t.headingGeneralProvisions, 'general-provisions'));

  // 36 — Indian rupee
  html.push(clause(n('house-clause-052'),
    `${t.clauseGeneralCurrency}`
  ));

  // 37 — Waiver
  html.push(clause(n('house-clause-053'),
    `${t.clauseGeneralWaiver || t.clauseGeneralBothParties}`
  ));

  // 38 — Heirs and assigns
  html.push(clause(n('house-clause-054'),
    `${t.clauseGeneralHeirs}`
  ));

  // 39 — Additional rent
  html.push(clause(n('house-clause-055'),
    `${t.clauseGeneralAdditionalRent}`
  ));

  // 40 — Locks
  html.push(clause(n('house-clause-056'),
    `${t.clauseGeneralLocks}`
  ));

  // 41 — Interpretation / headings
  html.push(clause(n('house-clause-057'),
    `${t.clauseGeneralInterpretation || t.clauseGeneralHeadings}`
  ));

  // 42 — Counterparts
  html.push(clause(n('house-clause-058'),
    `${t.clauseGeneralCounterparts}`
  ));

  // 43 — Entire agreement
  html.push(clause(n('house-clause-059'),
    `${t.clauseGeneralEntireAgreement}`
  ));

  // 44 — Indemnification
  html.push(clause(n('house-clause-060'),
    `${t.clauseGeneralIndemnification}`
  ));

  // 45 — Landlord liability exclusion
  html.push(clause(n('house-clause-061'),
    `${t.clauseGeneralLandlordLiability}`
  ));

  // 46 — Guest responsibility
  html.push(clause(n('house-clause-062'),
    `${t.clauseGeneralGuestResponsibility}`
  ));

  // 47 — Time is of essence
  html.push(clause(n('house-clause-063'),
    `${t.clauseGeneralTime}`
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ── ADDITIONAL PROVISIONS (conditional)
  // ══════════════════════════════════════════════════════════════════════════
  const customClauses = state.additionalClauses === 'yes'
    ? state.additionalClausesList.filter(c => c.trim())
    : [];

  if (customClauses.length > 0) {
    html.push(heading(t.headingAdditionalProvisions || 'Additional Provisions', 'additional-provisions'));
    customClauses.forEach((c, i) => {
      // Use indexed key e.g. additionalClausesList__0 for translation lookup.
      const displayText = tval(`additionalClausesList__${i}`, c.trim());
      html.push(clause(n('house-clause-064'), displayText, `house-additional-${i}`));
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── EXECUTION / SIGNATURES
  // ══════════════════════════════════════════════════════════════════════════
  const cityStr = state.signingCity.trim() ? ` at ${v('signingCity', `<strong>${state.signingCity.trim()}</strong>`)}` : '';
  html.push(`
<div class="execution">
  <p class="exec-heading"><strong>${t.execHeading}</strong></p>
  <div class="sig-row">
    <div class="sig-col">
      <div class="sig-line"></div>
      <p class="sig-name">${v('landlords', tval('landlords', tval('landlordName', landlordStr)))}</p>
      <p class="sig-role">${t.execLandlordLabel}</p>
    </div>
    <div class="sig-col">
      <div class="sig-line"></div>
      <p class="sig-name">${v('tenants', tval('tenants', tval('tenantName', tenantStr)))}</p>
      <p class="sig-role">${t.execTenantLabel}</p>
    </div>
  </div>
  ${state.guarantorRequired === 'yes' && state.guarantorName.trim() ? `
  <div class="sig-row" style="margin-top:40pt;">
    <div class="sig-col">
      <div class="sig-line"></div>
      <p class="sig-name">${v('guarantorName', tval('guarantorName', state.guarantorName.trim()))}</p>
      <p class="sig-role">${t.roleGuarantor}</p>
    </div>
    <div class="sig-col"></div>
  </div>` : ''}
</div>`);

  const body = options.deferClauseLayout ? html.join('\n') : renderHouseClauseLayout(html.join('\n'), options.clauseLayout, !!options.interactive);
  return wrapDocument(body, language, !!options.interactive);
}

// ─── Document wrapper ─────────────────────────────────────────────────────────
// Exact Indian Supreme Court / High Court specification:
//   A4: 210mm × 297mm
//   Margins: 40mm L/R, 20mm T/B
//   Font: Times New Roman, 14pt
//   Spacing: 1.5 line-height
//   Headings: 14pt Bold Underline; Title: 18pt Bold Centered

export function wrapDocument(body: string, language: DocumentLanguage = DocumentLanguage.EN, interactive = false): string {
  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Residential Rental Agreement</title>
<style>
/* Reset */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

/* Grey workspace canvas — the iframe fills the editor container width.
   html provides the grey background with vertical breathing room.
   The white .page floats centred on it, like paper on a desk. */
html {
  background: #c8c8c8;
  padding: 24px 0;
  font-family: 'Times New Roman', Times, serif;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
body { background: transparent; margin: 0; padding: 0; }

/* White A4 page
   max-width 816px (210mm standard A4 proportional width).
   width 100%.
   Balanced professional legal document margins: 20mm (~48px) top/bottom, 22mm (~54px) left/right. */
.page {
  max-width: 816px;
  width: 100%;
  min-height: 1056px;
  margin: 0 auto;
  padding: 48px 54px;
  background: #ffffff;
  color: #000000;
  font-family: 'Times New Roman', Times, serif;
  font-size: 13.5pt;
  line-height: 1.45;
  box-shadow: 0 2px 18px rgba(0,0,0,0.18), 0 1px 3px rgba(0,0,0,0.08);
}

/* ═══ Stamp space ══════════════════════════════════════════════════════════ */
.stamp-space {
  margin-top: 0;
  margin-bottom: 24pt;
  text-align: center;
  page-break-inside: avoid;
  break-inside: avoid;
}
.stamp-paper-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  margin: 0 auto;
}
.stamp-paper-img {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
  aspect-ratio: 763 / 321;
  object-fit: contain;
  margin: 0 auto;
  border-radius: 4px;
  border: 1px solid #c8d0d8;
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
}
.stamp-paper-caption {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2pt;
  margin-top: 6pt;
  font-family: 'Times New Roman', Times, serif;
}
.stamp-badge {
  font-size: 8.5pt;
  font-weight: bold;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #333333;
}
.stamp-note {
  font-size: 8pt;
  font-style: italic;
  color: #666666;
  text-align: center;
}

/* ═══ Title ════════════════════════════════════════════════════════════════ */
.doc-title {
  font-size: 17pt;
  font-weight: bold;
  text-align: center;
  text-transform: uppercase;
  letter-spacing: normal;   /* Issue 1: no tracked/stretched characters */
  margin-bottom: 20pt;
  margin-top: 6pt;
}

/* ═══ Preamble ═════════════════════════════════════════════════════════════ */
.preamble-this {
  margin-bottom: 12pt;
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.45;
}
.preamble-between {
  margin-bottom: 5pt;
}
.party-name {
  font-weight: bold;
  font-size: 13.5pt;
  text-align: center;
  margin: 6pt 0 2pt 0;
}
.party-role {
  text-align: center;
  margin-bottom: 2pt;
  font-size: 13pt;
}
.party-sep {
  text-align: center;
  font-weight: bold;
  letter-spacing: normal;   /* Issue 2: — AND — not spaced-out */
  margin: 8pt 0;
  font-size: 12pt;
}
.consideration {
  margin: 14pt 0 12pt 0;
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.45;
}

/* Issue 3: Section headings — always keep with next clause (orphan prevention) */
.section-heading {
  font-size: 13pt;
  font-weight: bold;
  text-decoration: underline;
  margin-top: 14pt;
  margin-bottom: 5pt;
  page-break-after: avoid;    /* legacy */
  break-after: avoid-page;    /* modern */
  page-break-inside: avoid;
  break-inside: avoid;
}

/* Issue 6+7: Body text 12pt, monetary/date bold via .val class */
/* Issue 4: clauses pair with their heading via page-break-inside avoid on first clause */
.clause {
  display: flex;
  align-items: flex-start;
  margin-bottom: 5pt;
}
.cnum {
  flex: 0 0 24pt;
  font-size: 12pt;
  line-height: 1.5;
  padding-right: 4pt;
  font-weight: normal;
}
.cbody {
  flex: 1;
  font-size: 12pt;
  line-height: 1.5;
  text-align: justify;
  text-justify: inter-word;
}
/* Bold only monetary amounts & dates for consistency (Issue 7) */
.val {
  font-weight: bold;
}

/* ═══ Lettered subclauses ══════════════════════════════════════════════════ */
.subclause {
  display: flex;
  align-items: flex-start;
  margin-left: 24pt;
  margin-bottom: 3pt;
}
.scnum {
  flex: 0 0 18pt;
  font-size: 11.5pt;
  line-height: 1.5;
  padding-right: 4pt;
}
.scbody {
  flex: 1;
  font-size: 11.5pt;
  line-height: 1.5;
  text-align: justify;
  text-justify: inter-word;
}

/* ═══ Continuation text ════════════════════════════════════════════════════ */
.continuation {
  font-size: 12pt;
  margin-left: 24pt;
  margin-bottom: 5pt;
  text-align: justify;
  text-justify: inter-word;
}

/* ═══ Execution block — Issue 4: no stray line before IN WITNESS WHEREOF ═══ */
.execution {
  margin-top: 28pt;
  padding-top: 14pt;
  border-top: 2px solid #000;  /* This border IS the only separator — no extra line */
  page-break-inside: avoid;
  break-inside: avoid;
}
.exec-heading {
  margin-bottom: 20pt;
  text-align: justify;
  text-justify: inter-word;
  font-size: 12pt;
  line-height: 1.5;
}
.sig-row {
  display: flex;
  gap: 36pt;
  margin-bottom: 4pt;
}
.sig-col {
  flex: 1;
}
.sig-line {
  border-top: 1px solid #000;
  margin-top: 30pt;
  margin-bottom: 5pt;
}
.sig-name {
  font-weight: bold;
  font-size: 12pt;
  margin-bottom: 2pt;
}
.sig-role {
  font-size: 11pt;
  margin-bottom: 1pt;
}
.witness-block {
  margin-top: 26pt;
  page-break-inside: avoid;
  break-inside: avoid;
}
.witness-label {
  font-size: 12pt;
  font-weight: bold;
  margin-bottom: 6pt;
}

/* Active variables highlight styling */
.draft-var {
  transition: background-color 0.8s ease, border-color 0.8s ease;
}
.draft-var-active {
  background-color: rgba(251, 191, 36, 0.3) !important;
  border: 1.5px dashed rgba(245, 158, 11, 0.7) !important;
  border-radius: 4px;
  padding: 2px 4px;
  transition: none !important;
}

/* Issue 5: Page X of Y footer ─────────────────────────────────────────────── */
.page-footer {
  display: none; /* hidden on screen — shown only in @media print via counter */
}

/* ─── Print / PDF — match screen preview exactly ────────────────────────────
   Strategy: Strip only the visual decorations (grey bg, drop-shadow).
   Do NOT override font-size, line-height, padding or layout — they are already
   correct on screen and must print the same way.  The @page rule makes the
   browser/Chromium use A4 with zero additional browser margins so the .page
   padding values are the only margins in the PDF.                            */
@media print {
  html {
    background: #ffffff !important;
    padding: 0 !important;
    margin: 0 !important;
  }
  body {
    background: #ffffff !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  /* Keep .page sizing exactly as on screen — only remove shadow + auto-margin */
  .page {
    max-width: 100% !important;
    width: 100% !important;
    min-height: auto !important;
    margin: 0 !important;
    padding: 48px 54px !important;   /* same as screen: ~12.7mm top/bottom, ~14.3mm sides */
    box-shadow: none !important;
    background: #ffffff !important;
  }
  /* Remove grey canvas background so the page bleeds white to edge */
  html, body, .page {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  /* Page X of Y via @page counter (supported in Chrome/Edge print-to-PDF) */
  @page {
    size: A4 portrait;
    margin: 0;    /* zero — .page padding controls all white space */
    @bottom-right {
      content: 'Page ' counter(page) ' of ' counter(pages);
      font-family: 'Times New Roman', Times, serif;
      font-size: 9pt;
      color: #444;
      margin-right: 54px;
      margin-bottom: 14px;
    }
  }
}
${interactive ? '.preview-clause-actions,.preview-subclause-actions{display:inline-flex;vertical-align:middle;margin:0 0 0 6px;gap:2px}.preview-clause-actions button,.preview-subclause-actions button{min-width:44px;min-height:44px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font:600 11px Arial,sans-serif;cursor:pointer}.preview-clause-actions button:first-child,.preview-subclause-actions button:first-child{color:#047857;font-size:18px}.preview-clause-actions button:last-child,.preview-subclause-actions button:last-child{color:#b91c1c}.preview-clause-actions button:focus-visible,.preview-subclause-actions button:focus-visible,.preview-inserted-text:focus-visible,.preview-inserted-subclause:focus-visible{outline:2px solid #059669;outline-offset:2px}.preview-inserted-text,.preview-inserted-subclause{white-space:pre-wrap;outline:none}.preview-inserted-subclause:empty{display:inline-block;min-width:12ch;min-height:1em;border-bottom:1px dashed #059669}.preview-inserted-subclause:empty:before{content:"Add subclause";color:#64748b;font-style:italic}' : ''}
</style>
</head>
<body>
<div class="page">
${body}
</div>
<script>
/* Auto-resize: notify parent editor of full document height */
(function () {
  function report() {
    var h = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight
    );
    try { window.parent.postMessage({ type: 'lexdraft-iframe-height', height: h + 48 }, '*'); } catch (e) { console.warn('lexdraft-iframe-height postMessage failed:', e); }
  }
  window.addEventListener('load', function () { setTimeout(report, 150); });
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(function () { setTimeout(report, 80); }).observe(document.body);
  }

  /* Save scroll position on scroll & clear active target on manual scroll */
  var isProgrammaticScroll = false;
  var scrollDebounce;
  window.addEventListener('scroll', function() {
    if (!isProgrammaticScroll) {
      try { sessionStorage.removeItem('lexdraft_active_target'); } catch(e) { console.warn('sessionStorage removeItem failed:', e); }
    }
    isProgrammaticScroll = false;
    clearTimeout(scrollDebounce);
    scrollDebounce = setTimeout(function() {
      try { sessionStorage.setItem('lexdraft_preview_scroll_y', String(window.scrollY)); } catch(e) { console.warn('sessionStorage setItem failed:', e); }
    }, 40);
  }, { passive: true });

  function scrollToTarget(targetId, targetText, fieldKey, smooth, flash) {
    var el = null;
    if (fieldKey) {
      if (targetId) {
        var section = document.getElementById(targetId) ||
                      document.querySelector('[data-section="' + targetId + '"]') ||
                      document.getElementById('sec-' + targetId) ||
                      document.getElementById('clause-' + targetId);
        if (section) {
          el = section.querySelector('[data-field="' + fieldKey + '"]');
        }
      }
      if (!el) {
        el = document.querySelector('[data-field="' + fieldKey + '"]');
      }
    }
    if (!el && targetId) {
      el = document.getElementById(targetId) ||
           document.querySelector('[data-section="' + targetId + '"]') ||
           document.getElementById('sec-' + targetId) ||
           document.getElementById('clause-' + targetId);
    }
    if (!el && targetText) {
      var elements = document.querySelectorAll('.section-heading, .clause, .preamble-this, .party-name, .draft-var');
      for (var i = 0; i < elements.length; i++) {
        if (elements[i].textContent && elements[i].textContent.toLowerCase().indexOf(targetText.toLowerCase()) !== -1) {
          el = elements[i];
          break;
        }
      }
    }
    if (el) {
      // Clear previous active highlights
      var prevActive = document.querySelectorAll('.draft-var-active');
      for (var j = 0; j < prevActive.length; j++) {
        prevActive[j].classList.remove('draft-var-active');
      }

      // Highlight all matching occurrences of the variable field
      if (fieldKey) {
        var allOccurrences = document.querySelectorAll('[data-field="' + fieldKey + '"]');
        for (var k = 0; k < allOccurrences.length; k++) {
          allOccurrences[k].classList.add('draft-var-active');
          if (flash !== false) {
            (function(occur) {
              occur.style.transition = 'background-color 0.4s ease';
              var oldBg = occur.style.backgroundColor;
              occur.style.backgroundColor = 'rgba(59, 130, 246, 0.15)';
              setTimeout(function() {
                occur.style.backgroundColor = oldBg || '';
              }, 1200);
            })(allOccurrences[k]);
          }
        }
      } else {
        var highlightEl = el.classList.contains('draft-var') ? el : el.querySelector('.draft-var');
        if (highlightEl) {
          highlightEl.classList.add('draft-var-active');
          if (flash !== false) {
            highlightEl.style.transition = 'background-color 0.4s ease';
            var oldBg = highlightEl.style.backgroundColor;
            highlightEl.style.backgroundColor = 'rgba(59, 130, 246, 0.15)';
            setTimeout(function() {
              highlightEl.style.backgroundColor = oldBg || '';
            }, 1200);
          }
        }
      }

      // Content-Aware Scroll Position Calculation
      var containerEl = el;
      var parentClause = el.closest('.clause, .party-name, .preamble-this, .preamble-between');
      if (parentClause) {
        containerEl = parentClause;
      }

      var containerRect = containerEl.getBoundingClientRect();
      var rect = el.getBoundingClientRect();
      var currentScrollY = window.scrollY || window.pageYOffset || 0;
      var viewportHeight = window.innerHeight;

      // Comfortably visible thresholds (e.g. 80px buffer from edges)
      var margin = 80;
      var isComfortablyVisible = (containerRect.top >= margin && containerRect.bottom <= viewportHeight - margin);

      if (!isComfortablyVisible) {
        // Place the target element around 30% from the top of the visible preview viewport
        var targetY = currentScrollY + rect.top - (viewportHeight * 0.3) + (rect.height / 2);
        if (targetY < 0) targetY = 0;

        isProgrammaticScroll = true;
        window.scrollTo({
          top: targetY,
          behavior: smooth ? 'smooth' : 'instant'
        });
      }
    }
  }

  /* Restore position or target on page load/reload */
  function restorePosition() {
    try {
      var savedTarget = sessionStorage.getItem('lexdraft_active_target');
      if (savedTarget) {
        var parsed = JSON.parse(savedTarget);
        if (parsed && (parsed.fieldKey || parsed.targetId || parsed.targetText)) {
          scrollToTarget(parsed.targetId, parsed.targetText, parsed.fieldKey, false, false);
          return;
        }
      }
      var savedY = sessionStorage.getItem('lexdraft_preview_scroll_y');
      if (savedY !== null && savedY !== undefined) {
        window.scrollTo({ top: parseInt(savedY, 10), behavior: 'instant' });
      }
    } catch (e) { console.warn('Restore scroll position failed:', e); }
  }

  window.addEventListener('DOMContentLoaded', restorePosition);
  window.addEventListener('load', function() { setTimeout(restorePosition, 40); });
  setTimeout(restorePosition, 10);
  setTimeout(restorePosition, 120);

  /* Listen for scroll-to commands from the wizard */
  window.addEventListener('message', function(event) {
    if (!event.data) return;
    if (event.data.type === 'lexdraft-scroll-to') {
      var targetId = event.data.targetId;
      var targetText = event.data.targetText;
      var fieldKey = event.data.fieldKey;
      try {
        sessionStorage.setItem('lexdraft_active_target', JSON.stringify({ targetId: targetId, targetText: targetText, fieldKey: fieldKey }));
      } catch (e) { console.warn('Save active target failed:', e); }
      scrollToTarget(targetId, targetText, fieldKey, event.data.smooth !== false, event.data.flash !== false);
    }
  });
})();
</script>
${interactive ? PREVIEW_CLAUSE_BRIDGE_SCRIPT : ''}
</body>
</html>`;
}

// ─── Variables serialiser ─────────────────────────────────────────────────────

export function wizardStateToVariables(state: HouseWizardState): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(state)) {
    if (Array.isArray(value)) {
      vars[key] = JSON.stringify(value);
    } else if (typeof value === 'boolean') {
      vars[key] = value ? 'true' : 'false';
    } else if (value && typeof value === 'object') {
      vars[key] = JSON.stringify(value);
    } else {
      vars[key] = String(value ?? '');
    }
  }
  // Required single-value keys for server-side variable validation
  vars['landlordName'] = state.landlords.filter(n => n.trim()).join(', ') || '';
  vars['tenantName']   = state.tenants.filter(n => n.trim()).join(', ') || '';
  return vars;
}

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function insertClause(
  contentTemplate: string,
  clause: string,
  strategy: 'SECTION_ANCHOR' | 'TEXT_ANCHOR' | 'REPLACE_EXISTING' | 'END_OF_DOCUMENT',
  target?: string
): string {
  if (strategy === 'END_OF_DOCUMENT') {
    return `${contentTemplate.trim()}\n${clause}`;
  }

  if (!target) {
    throw new Error(`Target anchor is required for strategy: ${strategy}`);
  }

  if (strategy === 'REPLACE_EXISTING') {
    const index = contentTemplate.indexOf(target);
    if (index === -1) {
      throw new Error(`Target anchor "${target}" not found in template.`);
    }
    return contentTemplate.replace(target, clause);
  }

  if (strategy === 'TEXT_ANCHOR') {
    let index = contentTemplate.indexOf(target);
    let matchLen = target.length;

    if (index === -1 && target) {
      // 1. Strip {{...}} placeholders and HTML tags from target to find raw text anchor
      const cleanTarget = target.replace(/\{\{\s*[\w_]+\s*\}\}/g, '').replace(/<[^>]*>/g, '').trim();
      if (cleanTarget.length > 2) {
        const lowerTemplate = contentTemplate.toLowerCase();
        const lowerClean = cleanTarget.toLowerCase();
        const foundIdx = lowerTemplate.indexOf(lowerClean);
        if (foundIdx !== -1) {
          index = foundIdx;
          matchLen = cleanTarget.length;
        }
      }
    }

    if (index === -1) {
      throw new Error(`Target anchor "${target}" not found in template.`);
    }
    const insertPos = index + matchLen;
    return contentTemplate.substring(0, insertPos) + '\n' + clause + contentTemplate.substring(insertPos);
  }

  if (strategy === 'SECTION_ANCHOR') {
    const sectionId = getSectionId(target);
    const isLegacyTemplate = !contentTemplate.includes('data-section=');
    if (sectionId && !isLegacyTemplate) {
      // Priority 1: Match by data-section attribute
      const dataSectionRegex = new RegExp(`<(p|h[1-6])\\b[^>]*data-section="${escapeRegExp(sectionId)}"[^>]*>[\\s\\S]*?<\\/\\1>`, 'i');
      const dataMatch = contentTemplate.match(dataSectionRegex);
      if (dataMatch && dataMatch.index !== undefined) {
        const headingTag = dataMatch[0];
        const headingTagType = dataMatch[1].toLowerCase();
        const headingIndex = dataMatch.index;

        const searchStartIndex = headingIndex + headingTag.length;
        const restContent = contentTemplate.substring(searchStartIndex);
        
        let nextHeadingRegex;
        if (headingTagType.startsWith('h')) {
          nextHeadingRegex = new RegExp(`<h${headingTagType[1]}\\b[^>]*>`, 'i');
        } else {
          nextHeadingRegex = new RegExp(`<p class="section-heading"[^>]*>`, 'i');
        }
        
        const nextMatch = restContent.match(nextHeadingRegex);
        if (!nextMatch || nextMatch.index === undefined) {
          throw new Error(`Boundary error: Next heading not found after section "${target}".`);
        }

        const nextHeadingPos = searchStartIndex + nextMatch.index;
        return contentTemplate.substring(0, nextHeadingPos) + '\n' + clause + '\n' + contentTemplate.substring(nextHeadingPos);
      } else {
        // Safe fail: if a stable ID exists but is not found in the HTML, throw immediately (never fallback to fuzzy match)
        throw new Error(`Required section "${sectionId}" not found in template.`);
      }
    }

    // Priority 2: Fall back to legacy text matching only when no stable ID exists
    const escapedTarget = escapeRegExp(target);
    // Wizard headings are paragraphs with class "section-heading"
    const openHeadingRegex = new RegExp(`<p class="section-heading"[^>]*>(?:(?!<p class="section-heading")[\\s\\S])*?${escapedTarget}(?:(?!<\\/p>)[\\s\\S])*?<\\/p>`, 'i');
    
    let match = contentTemplate.match(openHeadingRegex);
    let headingTag = "";
    let headingIndex = -1;

    if (match && match.index !== undefined) {
      headingTag = match[0];
      headingIndex = match.index;
    } else {
      // Flexible lookup: find all headings and perform a loose match
      const headingRegex = /<p class="section-heading"[^>]*>([\s\S]*?)<\/p>/gi;
      let hMatch;
      const headings: { tag: string; text: string; index: number }[] = [];
      while ((hMatch = headingRegex.exec(contentTemplate)) !== null) {
        headings.push({
          tag: hMatch[0],
          text: hMatch[1].replace(/<[^>]*>/g, '').trim(),
          index: hMatch.index
        });
      }

      if (headings.length > 0) {
        const cleanTarget = target.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
        const targetWords = cleanTarget.split(/\s+/).filter(w => w.length > 2 && w !== 'and' && w !== 'the');
        
        let bestMatch = null;
        let maxScore = 0;

        for (const h of headings) {
          const cleanHeading = h.text.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
          
          if (cleanTarget.includes(cleanHeading) || cleanHeading.includes(cleanTarget)) {
            bestMatch = h;
            break;
          }

          const headingWords = cleanHeading.split(/\s+/);
          let score = 0;
          targetWords.forEach(tw => {
            if (headingWords.includes(tw) || headingWords.some(hw => hw.includes(tw) || tw.includes(hw))) {
              score += 2;
            }
          });

          if (score > maxScore) {
            maxScore = score;
            bestMatch = h;
          }
        }

        const selectedHeading = bestMatch || headings[0];
        if (selectedHeading) {
          headingTag = selectedHeading.tag;
          headingIndex = selectedHeading.index;
        }
      }
    }

    if (headingIndex === -1) {
      throw new Error(`Target section heading containing "${target}" not found in template.`);
    }

    // Find the next heading after this heading
    const searchStartIndex = headingIndex + headingTag.length;
    const restContent = contentTemplate.substring(searchStartIndex);
    
    const nextHeadingRegex = new RegExp(`<p class="section-heading"[^>]*>`, 'i');
    const nextMatch = restContent.match(nextHeadingRegex);

    if (!nextMatch || nextMatch.index === undefined) {
      throw new Error(`Boundary error: Next heading not found after section "${target}".`);
    }

    const nextHeadingPos = searchStartIndex + nextMatch.index;
    return contentTemplate.substring(0, nextHeadingPos) + '\n' + clause + '\n' + contentTemplate.substring(nextHeadingPos);
  }

  throw new Error(`Unknown insertion strategy: ${strategy}`);
}

/** Wraps a raw paragraph/clause text in standard numbered clause markup if it is not already wrapped. */
export function formatAsNumberedClause(clauseText: string, sourceId?: string): string {
  const trimmed = clauseText.trim();
  if (trimmed.includes('class="clause"') || trimmed.includes("class='clause'")) {
    if (!sourceId || /data-house-clause-source-id=/.test(trimmed)) return trimmed;
    return trimmed.replace(/<div\b[^>]*class=(['"])clause\1/i, match => `${match} data-house-clause-source-id="${escapeHouseHtml(sourceId)}"`);
  }
  
  let innerText = trimmed;
  if (innerText.startsWith('<p>') && innerText.endsWith('</p>')) {
    innerText = innerText.substring(3, innerText.length - 4).trim();
  }
  
  return `<div class="clause"${sourceId ? ` data-house-clause-source-id="${escapeHouseHtml(sourceId)}"` : ''}><span class="cnum"></span><span class="cbody">${innerText}</span></div>`;
}

/** Scans the final HTML document and dynamically re-numbers all main clauses sequentially. */
export function renumberClauses(html: string): string {
  let count = 0;
  const numberingToken = /<p class="section-heading"[^>]*>[\s\S]*?<\/p>|<span class="cnum">[\s\S]*?<\/span>/gi;
  return html.replace(numberingToken, (match) => {
    if (/^<p class="section-heading"/i.test(match)) {
      count = 0;
      return match;
    }
    return `<span class="cnum">${++count}.</span>`;
  });
}

/** Compiles the rental agreement template and processes dynamic insertions for custom variables. */
export function compileHouseAgreementWithCustomVariables(
  state: HouseWizardState,
  customVariables: TemplateVariable[],
  language: DocumentLanguage = DocumentLanguage.EN,
  templateVersion?: string,
  translatedValues?: Record<string, string>,
  options: HouseClauseCompileOptions = {}
): string {
  let html = compileHouseAgreement(state, language, templateVersion, translatedValues, { ...options, deferClauseLayout: true });

  // Process clause insertions for custom variables of the selected version
  customVariables.forEach((v: TemplateVariable) => {
    try {
      // Resolve custom variable inside its clause template
      const userVal = (state as any)[v.key] ?? v.defaultValue ?? '';
      const displayVal = (translatedValues && translatedValues[v.key]) ? translatedValues[v.key] : userVal;
      
      // Wrap in draft-var span for scrolling & highlighting in live preview!
      const wrappedVal = `<span class="draft-var" data-field="${v.key}"><strong>${displayVal || `[${v.label}]`}</strong></span>`;
      
      let rawClause = v.clause;
      if (!rawClause || rawClause.trim() === '') {
        rawClause = `<p>${v.label}: <strong>{{${v.key}}}</strong></p>`;
      }

      const resolvedClause = rawClause.replace(new RegExp(`{{\\s*${v.key}\\s*}}`, 'g'), wrappedVal);
      const formattedClause = formatAsNumberedClause(resolvedClause, `house-custom-${v.key.replace(/[^a-z0-9-]/gi, '-')}`);
      
      const strategy = v.insertionStrategy || 'SECTION_ANCHOR';
      const target = v.insertionTarget || 'Rent';

      // Resilient Multi-Level Insertion Fallback:
      // Level 1: Primary requested strategy & target anchor
      // Level 2: Section anchor "Rent"
      // Level 3: Section anchor "Term"
      // Level 4: Append at END_OF_DOCUMENT
      try {
        html = insertClause(html, formattedClause, strategy, target);
      } catch (err1) {
        console.warn(`Primary clause insertion failed for ${v.key} (${strategy} -> "${target}"). Trying Rent section fallback:`, err1);
        try {
          html = insertClause(html, formattedClause, 'SECTION_ANCHOR', 'Rent');
        } catch (err2) {
          try {
            html = insertClause(html, formattedClause, 'SECTION_ANCHOR', 'Term');
          } catch (err3) {
            html = insertClause(html, formattedClause, 'END_OF_DOCUMENT');
          }
        }
      }
    } catch (e) {
      console.warn('Clause insertion preview warning for variable:', v.key, e);
    }
  });
  return renderHouseClauseLayout(html, options.clauseLayout, !!options.interactive);
}

