import type { TemplateVariable } from '../types';
import type { AgreementOfSaleWizardState, PaymentInstallment } from '../types/agreementOfSaleWizardTypes';
import { DocumentLanguage } from '../../shared/localization/types';
import agreementOfSaleTemplate from '../templates/agreement-of-sale/agreement-of-sale.html?raw';

const escapeHtml = (value: unknown): string => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const valueOrSpace = (value: unknown): string => {
  const text = String(value ?? '').trim();
  return text ? escapeHtml(text) : '&nbsp;';
};

const sourceGeometry: Record<string, string> = {
  executionDate: 'min-width:2.05in', executionCity: 'min-width:.8in',
  vendorSalutation: 'min-width:.38in', vendorName: 'min-width:2.1in',
  vendorRelationPrefix: 'min-width:.35in', vendorRelativeName: 'min-width:1.15in', vendorAge: 'min-width:.28in',
  vendorAddress: 'display:inline-block;min-width:4.55in;min-height:1.15in',
  purchaserSalutation: 'min-width:.35in', purchaserName: 'min-width:1.7in',
  purchaserRelationPrefix: 'min-width:.4in', purchaserRelativeName: 'min-width:1.45in', purchaserAge: 'min-width:.28in',
  purchaserAddress: 'display:inline-block;min-width:3.1in;min-height:.65in',
  scheduleDescription: 'display:inline-block;min-width:5.8in;min-height:.85in',
  totalSaleConsideration: 'min-width:1.65in', advanceReceivedToDate: 'min-width:1.5in',
  totalSaleConsiderationText: 'min-width:2.5in', advanceReceivedText: 'min-width:2.3in',
  vendorPronoun: 'min-width:.28in', vendorPronounCapitalized: 'min-width:.28in', purchaserPronoun: 'min-width:.28in',
  witness1Name: 'min-width:2.5in', witness1Address: 'display:inline-block;min-width:3.2in;min-height:.3in',
  witness2Name: 'min-width:2.5in', witness2Address: 'display:inline-block;min-width:3.2in;min-height:.3in',
  boundaryEast: 'min-width:2.05in', boundaryWest: 'min-width:2.05in',
  boundaryNorth: 'min-width:1.95in', boundarySouthPrefix: 'min-width:1.75in', boundarySouthRemainder: 'min-width:1.25in',
};

const formatDate = (iso: string): string => {
  if (!iso) return '';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.getDate();
  const suffix = day >= 11 && day <= 13 ? 'th' : day % 10 === 1 ? 'st' : day % 10 === 2 ? 'nd' : day % 10 === 3 ? 'rd' : 'th';
  return `${day}${suffix} day of ${date.toLocaleString('en-IN', { month: 'long' })}, ${date.getFullYear()}`;
};

const formatINR = (amount: number): string => `Rs. ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number.isFinite(amount) ? amount : 0)}/-`;
const amountText = (amount: number, words: string): string => amount > 0 ? `${formatINR(amount)}${words.trim() ? ` (${escapeHtml(words.trim())})` : ''}` : '&nbsp;';
const optionalNumber = (value: number): string => value > 0 ? valueOrSpace(value) : '&nbsp;';

const scheduleDescription = (state: AgreementOfSaleWizardState): string =>
  [state.surveyNumber, state.extentDescription, state.village, state.hobli, state.taluk, state.district].some(Boolean)
    ? `All the piece and parcel of land bearing Sy.No.${valueOrSpace(state.surveyNumber)} measuring ${valueOrSpace(state.extentDescription)} situated at ${valueOrSpace(state.village)} Village, ${valueOrSpace(state.hobli)} Hobli, ${valueOrSpace(state.taluk)} Taluk, ${valueOrSpace(state.district)} District, which is bounded on:`
    : '&nbsp;';

/**
 * Render a single payment installment as 3 separate <p> elements, matching the
 * source DOCX paragraph structure exactly:
 *
 *   Line 1 (.payment):      Rupees [amount in words] through cheque bearing
 *   Line 2 (.payment-cont): No.[number] dated [date] drawn on [bank name start]
 *   Line 3 (.payment-bank): [bank name continuation / branch].
 *
/**
 * Render a single payment installment as separate <p> elements, matching the
 * source DOCX paragraph structure:
 *
 *   Line 1 (.payment):      1. Rs.X,XX,XXX/- (Rupees words only) through cheque bearing
 *   Line 2 (.payment-cont): No.[number] dated [date] drawn on [bank].
 *
 * For cash payments: a single .payment-cash paragraph.
 * For empty slots: returns empty string.
 *
 * @param payment - the payment installment data
 * @param displayIndex - 1-based display number shown before the Rs. amount (auto-updates as rows change)
 */
const paymentParagraph = (payment: PaymentInstallment, displayIndex: number): string => {
  const hasData = Boolean(payment.amount || payment.amountInWords.trim() || payment.instrumentNumber.trim() || payment.date || payment.bank.trim());
  if (!hasData) return '';

  // Always show the Rs. formatted amount. Append words in parentheses only when provided.
  const amountFormatted = payment.amount ? formatINR(payment.amount) : '';
  const wordsClean = payment.amountInWords.trim();
  const amountLine = amountFormatted
    ? (wordsClean ? `${amountFormatted} (${wordsClean})` : amountFormatted)
    : (wordsClean || '&nbsp;');

  const numPrefix = `${displayIndex}.`;
  const paymentDate = payment.date ? new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-GB').replace(/\//g, '.') : '';
  const method = payment.paymentMethod ?? 'cheque';

  // Cash payment
  if (method === 'cash') {
    const dateStr = paymentDate ? ` on ${paymentDate}` : '';
    return `<p class="payment-cash">${numPrefix} ${escapeHtml(amountLine)} by way of cash${dateStr}.</p>`;
  }

  const instrument = valueOrSpace(payment.instrumentNumber);
  const dated     = valueOrSpace(paymentDate);
  const bank      = valueOrSpace(payment.bank);

  // Build method-specific clause text
  let clause = '';
  if (method === 'dd') {
    clause = `through Demand Draft bearing No.${instrument} dated ${dated} drawn on ${bank}`;
  } else if (method === 'neft') {
    clause = `through RTGS/NEFT vide UTR No.${instrument} dated ${dated} remitted through ${bank}`;
  } else {
    // default: cheque
    clause = `through cheque bearing No.${instrument} dated ${dated} drawn on ${bank}`;
  }

  return `<p class="payment">${numPrefix} ${escapeHtml(amountLine)} ${clause}.</p>`;
};

/**
 * Build the complete payment schedule HTML for all user-entered installments.
 * Numbering (1. 2. 3. …) is derived from the live row array so it updates
 * automatically when entries are added or removed.
 */
const historicalPaymentSchedule = (state: AgreementOfSaleWizardState): string => {
  const rows = state.paymentInstallments;
  // Build with 1-based display index; filter empties AFTER numbering so that
  // removing a row mid-list correctly renumbers the remaining entries.
  const paragraphs = rows
    .map((payment, index) => paymentParagraph(payment, index + 1))
    .filter(Boolean);
  if (!paragraphs.length) return '';
  return `<div class="payment-schedule" data-field="paymentInstallments">${paragraphs.join('')}</div>`;
};

/**
 * Build the HTML for one optional WHEREAS section.
 *
 * isFirst: true  → uses .history  (0.1667in top margin — slightly larger for first in group)
 * isFirst: false → uses .history-next (0.1403in top margin — standard between-paragraph spacing)
 *
 * Returns empty string when include=false — zero DOM output, zero layout artifact.
 *
 * `fixedContent` may be passed when the paragraph text is auto-generated (e.g.
 * propertyOwnershipNarrative) rather than user-typed. When supplied it is used
 * verbatim (already HTML-escaped by the caller).
 */
const whereasSection = (
  include: boolean,
  narrativeValue: string,
  fieldKey: string,
  isFirst: boolean,
  fixedContent?: string,
): string => {
  if (!include) return '';
  const cssClass = isFirst ? 'history' : 'history-next';
  if (fixedContent !== undefined) {
    // Auto-generated paragraph: no editable field wrapping needed.
    return `<p class="p ${cssClass}" data-field="${fieldKey}">${fixedContent}</p>`;
  }
  const text = narrativeValue.trim();
  const content = text ? escapeHtml(text) : '&nbsp;';
  return `<p class="p ${cssClass}" data-field="${fieldKey}"><span data-field="${fieldKey}" class="field${!text ? ' field-empty' : ''}">${content}</span></p>`;
};

/**
 * Auto-generate the first WHEREAS paragraph from the Schedule Property fields.
 *
 * This text is fixed — it is derived entirely from the survey number, extent,
 * village, hobli, taluk, and district entered in Tab 4 (Schedule Property).
 * The user never types this WHEREAS; the inputs on Tab 4 drive it.
 *
 * Example output:
 *   WHEREAS, the Vendor is the absolute owner and in physical possession of
 *   property bearing Sy.No.63, measuring 3 Acres 20 Guntas of land, situated
 *   at Lakkenahalli Village, Solur Hobli, Magadi Taluk, Ramanagara District,
 *   which is clearly described in the schedule to this Agreement.
 */
const propertyOwnershipWhereas = (state: AgreementOfSaleWizardState): string => {
  const sy      = state.surveyNumber.trim();
  const extent  = state.extentDescription.trim();
  const village = state.village.trim();
  const hobli   = state.hobli.trim();
  const taluk   = state.taluk.trim();
  const dist    = state.district.trim();

  // Build each inline field span so the user can still see which part maps to which input.
  const sySpan      = sy      ? `<span data-field="surveyNumber" class="field">${escapeHtml(sy)}</span>`           : `<span data-field="surveyNumber" class="field field-empty" style="min-width:.55in">&nbsp;</span>`;
  const extentSpan  = extent  ? `<span data-field="extentDescription" class="field">${escapeHtml(extent)}</span>` : `<span data-field="extentDescription" class="field field-empty" style="min-width:1.1in">&nbsp;</span>`;
  const vilSpan     = village ? `<span data-field="village" class="field">${escapeHtml(village)}</span>`          : `<span data-field="village" class="field field-empty" style="min-width:.9in">&nbsp;</span>`;
  const hobliSpan   = hobli   ? `<span data-field="hobli" class="field">${escapeHtml(hobli)}</span>`              : `<span data-field="hobli" class="field field-empty" style="min-width:.7in">&nbsp;</span>`;
  const talukSpan   = taluk   ? `<span data-field="taluk" class="field">${escapeHtml(taluk)}</span>`              : `<span data-field="taluk" class="field field-empty" style="min-width:.7in">&nbsp;</span>`;
  const distSpan    = dist    ? `<span data-field="district" class="field">${escapeHtml(dist)}</span>`            : `<span data-field="district" class="field field-empty" style="min-width:.9in">&nbsp;</span>`;

  return `<strong>WHEREAS</strong>, the Vendor is the absolute owner and in physical possession of property bearing Sy.No.${sySpan}, measuring ${extentSpan} of land, situated at ${vilSpan} Village, ${hobliSpan} Hobli, ${talukSpan} Taluk, ${distSpan} District, which is clearly described in the schedule to this Agreement.`;
};

const fieldValues = (state: AgreementOfSaleWizardState): Record<string, string> => ({
  executionDate: valueOrSpace(formatDate(state.executionDate)), executionCity: valueOrSpace(state.executionCity),
  vendorSalutation: valueOrSpace(state.vendorSalutation), vendorName: valueOrSpace(state.vendorName),
  vendorRelationPrefix: valueOrSpace(state.vendorRelationPrefix), vendorRelativeName: valueOrSpace(state.vendorRelativeName),
  vendorAge: optionalNumber(state.vendorAge), vendorAddress: valueOrSpace(state.vendorAddress),
  purchaserSalutation: valueOrSpace(state.purchaserSalutation), purchaserName: valueOrSpace(state.purchaserName),
  purchaserRelationPrefix: valueOrSpace(state.purchaserRelationPrefix), purchaserRelativeName: valueOrSpace(state.purchaserRelativeName),
  purchaserAge: optionalNumber(state.purchaserAge), purchaserAddress: valueOrSpace(state.purchaserAddress),
  scheduleDescription: scheduleDescription(state),
  totalSaleConsideration: valueOrSpace(formatINR(state.totalSaleConsideration)), advanceReceivedToDate: valueOrSpace(formatINR(state.advanceReceivedToDate)),
  totalSaleConsiderationText: amountText(state.totalSaleConsideration, state.totalSaleConsiderationInWords),
  advanceReceivedText: amountText(state.advanceReceivedToDate, state.advanceReceivedInWords),
  vendorPronoun: valueOrSpace(state.vendorPronoun), vendorPronounCapitalized: valueOrSpace(state.vendorPronoun ? state.vendorPronoun.charAt(0).toUpperCase() + state.vendorPronoun.slice(1) : ''),
  purchaserPronoun: valueOrSpace(state.purchaserPronoun),
  witness1Name: valueOrSpace(state.witness1Name), witness1Address: valueOrSpace(state.witness1Address),
  witness2Name: valueOrSpace(state.witness2Name), witness2Address: valueOrSpace(state.witness2Address),
  boundaryEast: state.boundaryEast ? valueOrSpace(`East by : Land belonging to ${state.boundaryEast}`) : '&nbsp;',
  boundaryWest: state.boundaryWest ? valueOrSpace(`West by : Land belonging to ${state.boundaryWest}`) : '&nbsp;',
  boundaryNorth: state.boundaryNorth ? valueOrSpace(`North by : Land belonging to ${state.boundaryNorth}`) : '&nbsp;',
  boundarySouthPrefix: state.boundarySouth ? valueOrSpace('South by : Land belonging to') : '&nbsp;',
  boundarySouthRemainder: valueOrSpace(state.boundarySouth),
});

/**
 * Determine whether a WHEREAS section is the first *visible* one in the title-history
 * group (to assign the larger .history top margin instead of .history-next).
 */
const computeWhereasOrder = (state: AgreementOfSaleWizardState): Record<string, boolean> => {
  const sections: Array<{ key: string; include: boolean }> = [
    { key: 'propertyOwnershipNarrative',  include: state.includePropertyOwnershipNarrative },
    { key: 'titleAcquisitionNarrative',   include: state.includeTitleAcquisitionNarrative },
    { key: 'priorAgreementNarrative',     include: state.includePriorAgreementNarrative },
    { key: 'extendedAgreementNarrative',  include: state.includeExtendedAgreementNarrative },
    { key: 'familyAgreementNarrative',    include: state.includeFamilyAgreementNarrative },
    { key: 'successionNarrative',         include: state.includeSuccessionNarrative },
    { key: 'freshAgreementNarrative',     include: state.includeFreshAgreementNarrative },
    { key: 'additionalPaymentNarrative',  include: state.includeAdditionalPaymentNarrative },
  ];
  const isFirst: Record<string, boolean> = {};
  let firstSeen = false;
  for (const { key, include } of sections) {
    if (include) {
      isFirst[key] = !firstSeen;
      firstSeen = true;
    }
  }
  return isFirst;
};

export function compileAgreementOfSale(state: AgreementOfSaleWizardState): string {
  const values = fieldValues(state);
  const firstMap = computeWhereasOrder(state);

  // ── Step 1: replace the payment schedule placeholder ─────────────────────
  let html = agreementOfSaleTemplate.replace(
    '<div data-field="historicalPaymentSchedule"></div>',
    historicalPaymentSchedule(state),
  );

  // ── Step 2: replace each optional WHEREAS comment placeholder ─────────────
  // Template uses:  <!-- optional-whereas:fieldKey -->
  const narrativeMap: Record<string, { include: boolean; value: string; fixedContent?: string }> = {
    propertyOwnershipNarrative:  { include: state.includePropertyOwnershipNarrative,  value: '', fixedContent: propertyOwnershipWhereas(state) },
    titleAcquisitionNarrative:   { include: state.includeTitleAcquisitionNarrative,   value: state.titleAcquisitionNarrative },
    priorAgreementNarrative:     { include: state.includePriorAgreementNarrative,     value: state.priorAgreementNarrative },
    extendedAgreementNarrative:  { include: state.includeExtendedAgreementNarrative,  value: state.extendedAgreementNarrative },
    familyAgreementNarrative:    { include: state.includeFamilyAgreementNarrative,    value: state.familyAgreementNarrative },
    successionNarrative:         { include: state.includeSuccessionNarrative,         value: state.successionNarrative },
    freshAgreementNarrative:     { include: state.includeFreshAgreementNarrative,     value: state.freshAgreementNarrative },
    additionalPaymentNarrative:  { include: state.includeAdditionalPaymentNarrative,  value: state.additionalPaymentNarrative },
  };

  html = html.replace(/<!-- optional-whereas:(\w+) -->/g, (_match, key: string) => {
    const entry = narrativeMap[key];
    if (!entry) return '';
    return whereasSection(entry.include, entry.value, key, firstMap[key] ?? false, entry.fixedContent);
  });

  // ── Step 3: replace remaining <span data-field="…"> placeholders ──────────
  html = html.replace(/<span data-field="([^"]+)"><\/span>/g, (_match, field: string) => {
    const raw = values[field] ?? '&nbsp;';
    const empty = raw === '&nbsp;';
    const geometry = empty && sourceGeometry[field] ? ` style="${sourceGeometry[field]}"` : '';
    return `<span data-field="${field}" class="field${empty ? ' field-empty' : ''}"${geometry}>${raw}</span>`;
  });

  return html;
}

export function compileAgreementOfSaleWithCustomVariables(
  state: AgreementOfSaleWizardState,
  _customVariables: TemplateVariable[] = [], _language: DocumentLanguage = DocumentLanguage.EN,
  _version?: string, _translatedValues?: Record<string, string>,
): string { return compileAgreementOfSale(state); }

export function wizardStateToVariables(state: AgreementOfSaleWizardState): Record<string, unknown> {
  return Object.fromEntries(Object.entries(state).map(([key, value]) => [key, Array.isArray(value) || (value !== null && typeof value === 'object') ? JSON.stringify(value) : value]));
}
