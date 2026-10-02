import type { TemplateVariable } from '../types';
import type { AgreementOfSaleClauseLayout, AgreementOfSaleParty, AgreementOfSaleWizardState, PaymentInstallment } from '../types/agreementOfSaleWizardTypes';
import { DocumentLanguage } from '../../shared/localization/types';
import {
  getAgreementOfSaleKannadaContent,
  type ApprovedAgreementOfSaleKannadaContent,
} from '../../shared/localization/agreementOfSale';
import agreementOfSaleTemplate from '../templates/agreement-of-sale/agreement-of-sale.html?raw';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';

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

const renderWitnesses = (state: AgreementOfSaleWizardState, language: DocumentLanguage): string => {
  const legacyWitnesses = [
    { id: 'legacy-witness-1', name: state.witness1Name, address: state.witness1Address },
    { id: 'legacy-witness-2', name: state.witness2Name, address: state.witness2Address },
  ];
  const witnesses = state.witnesses?.length || !legacyWitnesses.some(witness => witness.name || witness.address)
    ? state.witnesses ?? []
    : legacyWitnesses;
  const witnessMarkup = witnesses.map((_witness, index) => {
    const number = index + 1;
    return `<div class="witness-entry"><p class="witness-name">${number}. <span data-field="witness${number}Name"></span></p><p class="witness-address">Address: <span data-field="witness${number}Address"></span></p></div>`;
  }).join('\n');
  const witnessLabel = language === DocumentLanguage.KN ? 'ಸಾಕ್ಷಿಗಳು:' : 'WITNESSES:';
  return witnesses.length ? `<p class="left witness-label">${witnessLabel}</p>${witnessMarkup}` : '';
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
const formatKannadaINR = (amount: number): string => `₹ ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number.isFinite(amount) ? amount : 0)}/-`;
const amountText = (amount: number, words: string): string => amount > 0 ? `${formatINR(amount)}${words.trim() ? ` (${escapeHtml(words.trim())})` : ''}` : '&nbsp;';
const optionalNumber = (value: number): string => value > 0 ? valueOrSpace(value) : '&nbsp;';

const renderApprovedText = (template: string, values: Record<string, string>): string => {
  const escapedTemplate = escapeHtml(template);
  const templateWithoutTokens = escapedTemplate.replace(/\{\{[A-Za-z0-9_]+\}\}/g, '');
  if (templateWithoutTokens.includes('{{') || templateWithoutTokens.includes('}}')) {
    throw new Error('Approved Agreement of Sale Kannada text has a malformed placeholder.');
  }
  const rendered = escapedTemplate.replace(/\{\{([A-Za-z0-9_]+)\}\}/g, (_match, key: string) => {
    if (!(key in values)) throw new Error(`Missing approved Agreement of Sale Kannada text value: ${key}`);
    return values[key];
  });
  return rendered;
};

const fieldSpan = (key: string, value: string): string =>
  value.trim() ? `<span data-field="${key}" class="field">${escapeHtml(value)}</span>` : '&nbsp;';

/** Always preserve a row-specific marker, including when the value is empty. */
const paymentFieldSpan = (key: string, value: string): string => {
  const text = String(value ?? '').trim();
  return `<span data-field="${key}" class="field${text ? '' : ' field-empty'}">${text ? escapeHtml(text) : '&nbsp;'}</span>`;
};

const translated = (
  language: DocumentLanguage,
  translations: Record<string, string>,
  key: string,
  rawValue: string,
): string => language === DocumentLanguage.KN ? (translations[key] ?? rawValue) : rawValue;

const partyRows = (state: AgreementOfSaleWizardState, role: 'vendor' | 'purchaser'): AgreementOfSaleParty[] => {
  const rows = role === 'vendor' ? state.vendors : state.purchasers;
  if (rows?.length) return rows;
  return [{
    id: `legacy-${role}`,
    salutation: state[`${role}Salutation`],
    name: state[`${role}Name`],
    relationPrefix: state[`${role}RelationPrefix`],
    relativeName: state[`${role}RelativeName`],
    age: state[`${role}Age`],
    pronoun: state[`${role}Pronoun`],
    address: state[`${role}Address`],
  }];
};

const renderPartyBlock = (role: 'vendor' | 'purchaser', rows: AgreementOfSaleParty[], language: DocumentLanguage): string => {
  const plural = role === 'vendor' ? 'vendors' : 'purchasers';
  return rows.map((party, index) => {
    const key = (field: keyof AgreementOfSaleParty): string => index === 0
      ? `${role}${field[0].toUpperCase()}${field.slice(1)}`
      : `${plural}.${index}.${field}`;
    if (role === 'vendor') {
      return `<p class="vendor-name">${index + 1}. <span data-field="${key('salutation')}"></span> <span data-field="${key('name')}"></span></p>
<p class="vendor-detail"><span data-field="${key('relationPrefix')}"></span> <span data-field="${key('relativeName')}"></span>${language === DocumentLanguage.KN ? ' ಅವರ, ಸುಮಾರು ' : ', Aged about '}<span data-field="${key('age')}"></span> ${language === DocumentLanguage.KN ? 'ವರ್ಷ ವಯಸ್ಸಿನವರು,' : 'years,'}</p>
<p class="vendor-address"><span data-field="${key('address')}"></span></p>`;
    }
    return `<p class="purchaser-name">${index + 1}. <strong><span data-field="${key('salutation')}"></span> <span data-field="${key('name')}"></span>, </strong><span data-field="${key('relationPrefix')}"></span> <span data-field="${key('relativeName')}"></span>${language === DocumentLanguage.KN ? ' ಅವರ, ಸುಮಾರು ' : ', Aged about '}<span data-field="${key('age')}"></span> ${language === DocumentLanguage.KN ? 'ವರ್ಷ ವಯಸ್ಸಿನವರು,' : 'years,'}</p>
<p class="purchaser-address"><span data-field="${key('address')}"></span></p>`;
  }).join('\n');
};

const formatKannadaDate = (iso: string): string => {
  if (!iso) return '';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
};

const scheduleDescription = (
  state: AgreementOfSaleWizardState,
  language: DocumentLanguage,
  translations: Record<string, string>,
  content?: ApprovedAgreementOfSaleKannadaContent,
): string => {
  if (![state.surveyNumber, state.extentDescription, state.village, state.hobli, state.taluk, state.district].some(Boolean)) return '&nbsp;';
  if (language === DocumentLanguage.KN && content) {
    return renderApprovedText(content.generatedText.scheduleDescription, {
      surveyNumber: fieldSpan('surveyNumber', state.surveyNumber),
      extentDescription: fieldSpan('extentDescription', state.extentDescription),
      village: fieldSpan('village', translated(language, translations, 'village', state.village)),
      hobli: fieldSpan('hobli', translated(language, translations, 'hobli', state.hobli)),
      taluk: fieldSpan('taluk', translated(language, translations, 'taluk', state.taluk)),
      district: fieldSpan('district', translated(language, translations, 'district', state.district)),
    });
  }
  return `All the piece and parcel of land bearing Sy.No.${valueOrSpace(state.surveyNumber)} measuring ${valueOrSpace(state.extentDescription)} situated at ${valueOrSpace(state.village)} Village, ${valueOrSpace(state.hobli)} Hobli, ${valueOrSpace(state.taluk)} Taluk, ${valueOrSpace(state.district)} District, which is bounded on:`;
};

const localizedAmountText = (
  amount: number,
  words: string,
  key: string,
  language: DocumentLanguage,
  translations: Record<string, string>,
  content?: ApprovedAgreementOfSaleKannadaContent,
  preferWords = false,
): string => {
  if (language !== DocumentLanguage.KN || !content) return amountText(amount, words);
  if (amount <= 0) return '&nbsp;';
  const translatedWords = preferWords ? words : translated(language, translations, key, words);
  return renderApprovedText(content.generatedText.amountText, {
    amount: escapeHtml(formatKannadaINR(amount)),
    words: fieldSpan(key, translatedWords),
  });
};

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
const paymentParagraph = (
  payment: PaymentInstallment,
  displayIndex: number,
  language: DocumentLanguage,
  translations: Record<string, string>,
  content?: ApprovedAgreementOfSaleKannadaContent,
): string => {
  const hasData = Boolean(payment.amount || payment.amountInWords.trim() || payment.instrumentNumber.trim() || payment.date || payment.bank.trim());
  if (!hasData) return '';

  // Always show the Rs. formatted amount. Append words in parentheses only when provided.
  const amountFormatted = payment.amount ? formatINR(payment.amount) : '';
  const wordsClean = (payment.amountInWordsByLanguage?.[language] ?? payment.amountInWords).trim();
  const rowKey = (field: string): string => `paymentInstallments.${displayIndex - 1}.${field}`;
  const amountLine = amountFormatted
    ? `${paymentFieldSpan(rowKey('amount'), amountFormatted)}${wordsClean ? ` (${paymentFieldSpan(rowKey('amountInWords'), wordsClean)})` : ''}`
    : wordsClean
      ? `${paymentFieldSpan(rowKey('amount'), '')} (${paymentFieldSpan(rowKey('amountInWords'), wordsClean)})`
      : paymentFieldSpan(rowKey('amount'), '');

  const numPrefix = `${displayIndex}.`;
  const paymentDate = payment.date ? new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-GB').replace(/\//g, '.') : '';
  const method = payment.paymentMethod ?? 'cheque';

  if (language === DocumentLanguage.KN && content) {
    const paymentDate = payment.date ? new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-GB').replace(/\//g, '.') : '';
    const rawWords = payment.amountInWordsByLanguage?.kn ?? translated(language, translations, `paymentInstallments__${displayIndex - 1}__amountInWords`, wordsClean);
    const template = method === 'cash'
      ? (paymentDate ? content.generatedText.payments.cashWithDate : content.generatedText.payments.cash)
      : method === 'dd'
        ? content.generatedText.payments.dd
        : method === 'neft'
          ? content.generatedText.payments.neft
          : content.generatedText.payments.cheque;
    const amount = payment.amount ? formatKannadaINR(payment.amount) : '';
    const rendered = renderApprovedText(template, {
      index: String(displayIndex),
      amount: paymentFieldSpan(`paymentInstallments.${displayIndex - 1}.amount`, amount),
      words: paymentFieldSpan(`paymentInstallments.${displayIndex - 1}.amountInWords`, rawWords),
      instrument: paymentFieldSpan(`paymentInstallments.${displayIndex - 1}.instrumentNumber`, payment.instrumentNumber),
      date: paymentFieldSpan(`paymentInstallments.${displayIndex - 1}.date`, paymentDate),
      bank: paymentFieldSpan(`paymentInstallments.${displayIndex - 1}.bank`, payment.bank),
    });
    return `<p class="${method === 'cash' ? 'payment-cash' : 'payment'}" data-field="${rowKey('paymentMethod')}">${rendered}</p>`;
  }

  // Cash payment
  if (method === 'cash') {
    const dateStr = paymentDate
      ? ` on ${paymentFieldSpan(rowKey('date'), paymentDate)}`
      : ` ${paymentFieldSpan(rowKey('date'), '')}`;
    return `<p class="payment-cash" data-field="${rowKey('paymentMethod')}">${numPrefix} ${amountLine} by way of cash${dateStr}.</p>`;
  }

  const instrument = paymentFieldSpan(rowKey('instrumentNumber'), payment.instrumentNumber);
  const dated     = paymentFieldSpan(rowKey('date'), paymentDate);
  const bank      = paymentFieldSpan(rowKey('bank'), payment.bank);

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

  return `<p class="payment" data-field="${rowKey('paymentMethod')}">${numPrefix} ${amountLine} ${clause}.</p>`;
};

/**
 * Build the complete payment schedule HTML for all user-entered installments.
 * Numbering (1. 2. 3. …) is derived from the live row array so it updates
 * automatically when entries are added or removed.
 */
const historicalPaymentSchedule = (
  state: AgreementOfSaleWizardState,
  language: DocumentLanguage,
  translations: Record<string, string>,
  content?: ApprovedAgreementOfSaleKannadaContent,
): string => {
  const rows = state.paymentInstallments;
  // Build with 1-based display index; filter empties AFTER numbering so that
  // removing a row mid-list correctly renumbers the remaining entries.
  const paragraphs = rows
    .map((payment, index) => paymentParagraph(payment, index + 1, language, translations, content))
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
const propertyOwnershipWhereas = (
  state: AgreementOfSaleWizardState,
  language: DocumentLanguage,
  translations: Record<string, string>,
  content?: ApprovedAgreementOfSaleKannadaContent,
): string => {
  if (language === DocumentLanguage.KN && content) {
    return renderApprovedText(content.generatedText.propertyOwnershipWhereas, {
      surveyNumber: fieldSpan('surveyNumber', state.surveyNumber),
      extentDescription: fieldSpan('extentDescription', state.extentDescription),
      village: fieldSpan('village', translated(language, translations, 'village', state.village)),
      hobli: fieldSpan('hobli', translated(language, translations, 'hobli', state.hobli)),
      taluk: fieldSpan('taluk', translated(language, translations, 'taluk', state.taluk)),
      district: fieldSpan('district', translated(language, translations, 'district', state.district)),
    });
  }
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

const fieldValues = (
  state: AgreementOfSaleWizardState,
  language: DocumentLanguage,
  translations: Record<string, string>,
  content?: ApprovedAgreementOfSaleKannadaContent,
): Record<string, string> => {
    const controlled = (value: string): string => {
      if (language !== DocumentLanguage.KN || !value.trim() || !content) return value;
    const trimmed = value.trim();
    // The wizard examples use both `Smt` and `Smt.` (and likewise `Sri` /
    // `Sri.`).  Canonicalize the optional trailing full stop before resolving
    // the approved token so normal user input does not fail compilation.
    const aliases: Record<string, string> = {
      sri: 'Sri.',
      'sri.': 'Sri.',
      smt: 'Smt.',
      'smt.': 'Smt.',
      mr: 'Sri.',
      'mr.': 'Sri.',
      mrs: 'Smt.',
      'mrs.': 'Smt.',
      ms: 'Smt.',
      'ms.': 'Smt.',
      's/o': 'S/o',
      'w/o': 'W/o',
      'd/o': 'D/o',
      'c/o': 'C/o',
    };
    const normalizedKey = trimmed.replace(/\s+/g, '').toLowerCase();
    const candidates = [
      trimmed,
      aliases[normalizedKey],
      ...(trimmed.endsWith('.') ? [trimmed.slice(0, -1)] : [`${trimmed}.`]),
    ].filter((token): token is string => Boolean(token));
    const canonical = candidates.find(token => content.generatedText.controlledTokens[token]);
    const mapped = canonical ? content.generatedText.controlledTokens[canonical] : undefined;
    if (!mapped) {
      throw new Error(`Approved Kannada wording is missing for controlled term "${value}". Use W/o, S/o, D/o, or C/o in the relation type field; enter she, he, or they in the vendor pronoun field.`);
    }
    return mapped;
  };
  const translatedValue = (key: string, value: string): string => translated(language, translations, key, value);
  const amount = (key: string, numeric: number, words: string): string =>
    localizedAmountText(numeric, words, key, language, translations, content);
  const isKannada = language === DocumentLanguage.KN;

  const values: Record<string, string> = {
    executionDate: valueOrSpace(isKannada ? formatKannadaDate(state.executionDate) : formatDate(state.executionDate)),
    executionCity: valueOrSpace(translatedValue('executionCity', state.executionCity)),
    vendorSalutation: valueOrSpace(controlled(state.vendorSalutation)),
    vendorName: valueOrSpace(translatedValue('vendorName', state.vendorName)),
    vendorRelationPrefix: valueOrSpace(controlled(state.vendorRelationPrefix)),
    vendorRelativeName: valueOrSpace(translatedValue('vendorRelativeName', state.vendorRelativeName)),
    vendorAge: optionalNumber(state.vendorAge),
    vendorAddress: valueOrSpace(translatedValue('vendorAddress', state.vendorAddress)),
    purchaserSalutation: valueOrSpace(controlled(state.purchaserSalutation)),
    purchaserName: valueOrSpace(translatedValue('purchaserName', state.purchaserName)),
    purchaserRelationPrefix: valueOrSpace(controlled(state.purchaserRelationPrefix)),
    purchaserRelativeName: valueOrSpace(translatedValue('purchaserRelativeName', state.purchaserRelativeName)),
    purchaserAge: optionalNumber(state.purchaserAge),
    purchaserAddress: valueOrSpace(translatedValue('purchaserAddress', state.purchaserAddress)),
    scheduleDescription: scheduleDescription(state, language, translations, content),
    totalSaleConsideration: valueOrSpace(isKannada ? formatKannadaINR(state.totalSaleConsideration) : formatINR(state.totalSaleConsideration)),
    advanceReceivedToDate: valueOrSpace(isKannada ? formatKannadaINR(state.advanceReceivedToDate) : formatINR(state.advanceReceivedToDate)),
    totalSaleConsiderationText: localizedAmountText(state.totalSaleConsideration, state.totalSaleConsiderationInWordsByLanguage?.[language] ?? state.totalSaleConsiderationInWords, 'totalSaleConsiderationInWords', language, translations, content, Object.prototype.hasOwnProperty.call(state.totalSaleConsiderationInWordsByLanguage || {}, language)),
    advanceReceivedText: localizedAmountText(state.advanceReceivedToDate, state.advanceReceivedInWordsByLanguage?.[language] ?? state.advanceReceivedInWords, 'advanceReceivedInWords', language, translations, content, Object.prototype.hasOwnProperty.call(state.advanceReceivedInWordsByLanguage || {}, language)),
    vendorPronoun: valueOrSpace(translatedValue('vendorPronoun', state.vendorPronoun)),
    vendorPronounCapitalized: valueOrSpace(isKannada
      ? translatedValue('vendorPronoun', state.vendorPronoun)
      : (state.vendorPronoun ? state.vendorPronoun.charAt(0).toUpperCase() + state.vendorPronoun.slice(1) : '')),
    purchaserPronoun: valueOrSpace(translatedValue('purchaserPronoun', state.purchaserPronoun)),
    witness1Name: valueOrSpace(translatedValue('witness1Name', state.witness1Name)),
    witness1Address: valueOrSpace(translatedValue('witness1Address', state.witness1Address)),
    witness2Name: valueOrSpace(translatedValue('witness2Name', state.witness2Name)),
    witness2Address: valueOrSpace(translatedValue('witness2Address', state.witness2Address)),
    boundaryEast: isKannada ? valueOrSpace(state.boundaryEast) : (state.boundaryEast ? valueOrSpace(`East by : Land belonging to ${state.boundaryEast}`) : '&nbsp;'),
    boundaryWest: isKannada ? valueOrSpace(state.boundaryWest) : (state.boundaryWest ? valueOrSpace(`West by : Land belonging to ${state.boundaryWest}`) : '&nbsp;'),
    boundaryNorth: isKannada ? valueOrSpace(state.boundaryNorth) : (state.boundaryNorth ? valueOrSpace(`North by : Land belonging to ${state.boundaryNorth}`) : '&nbsp;'),
    boundarySouthPrefix: isKannada ? '&nbsp;' : (state.boundarySouth ? valueOrSpace('South by : Land belonging to') : '&nbsp;'),
    boundarySouthRemainder: valueOrSpace(state.boundarySouth),
  };
  (['vendor', 'purchaser'] as const).forEach(role => {
    const collectionName = role === 'vendor' ? 'vendors' : 'purchasers';
    const rows = partyRows(state, role);
    rows.forEach((party, index) => {
      const fields: Array<[keyof AgreementOfSaleParty, string]> = [
        ['salutation', 'Salutation'], ['name', 'Name'], ['relationPrefix', 'RelationPrefix'], ['relativeName', 'RelativeName'],
        ['age', 'Age'], ['pronoun', 'Pronoun'], ['address', 'Address'],
      ];
      fields.forEach(([field, suffix]) => {
        const legacyKey = `${role}${suffix}`;
        const fieldKey = index === 0 ? legacyKey : `${collectionName}.${index}.${field}`;
        const raw = party[field];
        let rendered: string;
        if (field === 'salutation' || field === 'relationPrefix') rendered = valueOrSpace(controlled(String(raw)));
        else if (field === 'age') rendered = optionalNumber(Number(raw));
        else rendered = valueOrSpace(translatedValue(index === 0 ? legacyKey : `${collectionName}__${index}__${field}`, String(raw ?? '')));
        values[fieldKey] = rendered;
      });
    });
    if (rows.length > 1) {
      if (role === 'vendor') {
        values.vendorPronoun = valueOrSpace('they');
        values.vendorPronounCapitalized = valueOrSpace('They');
      } else values.purchaserPronoun = valueOrSpace('their');
    }
  });
  const legacyWitnesses = [
    { id: 'legacy-witness-1', name: state.witness1Name, address: state.witness1Address },
    { id: 'legacy-witness-2', name: state.witness2Name, address: state.witness2Address },
  ];
  const witnesses = state.witnesses?.length || !legacyWitnesses.some(witness => witness.name || witness.address)
    ? state.witnesses ?? []
    : legacyWitnesses;
  witnesses.forEach((witness, index) => {
    const number = index + 1;
    const nameKey = index < 2 ? `witness${number}Name` : `witnesses__${index}__name`;
    const addressKey = index < 2 ? `witness${number}Address` : `witnesses__${index}__address`;
    values[`witness${number}Name`] = valueOrSpace(translatedValue(nameKey, witness.name));
    values[`witness${number}Address`] = valueOrSpace(translatedValue(addressKey, witness.address));
  });
  return values;
};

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

const AGREEMENT_TERM_IDS = Array.from({ length: 12 }, (_, index) => `agreement-term-${index + 1}`);

export function getAgreementOfSaleClauseOrder(layout?: AgreementOfSaleClauseLayout): string[] {
  const deleted = new Set(layout?.deleted || []);
  const active = AGREEMENT_TERM_IDS.filter(id => !deleted.has(id));
  const insertedIds = (layout?.inserted || []).map(clause => clause.id);
  const available = new Set([...active, ...insertedIds]);
  const merged = (layout?.order || []).filter(id => available.has(id));
  active.forEach((id, index) => {
    if (merged.includes(id)) return;
    const next = active.slice(index + 1).find(candidate => merged.includes(candidate));
    if (next) merged.splice(merged.indexOf(next), 0, id);
    else {
      const previous = active.slice(0, index).reverse().find(candidate => merged.includes(candidate));
      if (previous) merged.splice(merged.indexOf(previous) + 1, 0, id);
      else merged.push(id);
    }
  });
  insertedIds.forEach(id => { if (!merged.includes(id)) merged.push(id); });
  return merged;
}

function renderAgreementOfSaleTerms(html: string, layout: AgreementOfSaleClauseLayout | undefined, interactive: boolean): string {
  const sectionMatch = html.match(/<!-- preview-clauses:start -->([\s\S]*?)<!-- preview-clauses:end -->/);
  if (!sectionMatch || sectionMatch.index === undefined) throw new Error('Agreement of Sale terms section markers are missing.');
  const sourceClauses = new Map<string, string>();
  const section = sectionMatch[1].replace(/<!-- preview-clause:(agreement-term-\d+):start -->([\s\S]*?)<!-- preview-clause:\1:end -->/g, (_match, id: string, content: string) => {
    sourceClauses.set(id, content.trim());
    return '';
  });
  if (sourceClauses.size !== AGREEMENT_TERM_IDS.length) throw new Error('Agreement of Sale terms section is incomplete.');

  const insertedById = new Map((layout?.inserted || []).map(clause => [clause.id, clause.text]));
  const order = getAgreementOfSaleClauseOrder(layout);
  const clauses = order.map((id, index) => {
    const number = index + 1;
    const original = sourceClauses.get(id);
    if (original !== undefined) {
      let markup = original.replace(/(<p\b[^>]*>\s*)\d+\.\s*/, (_match, prefix: string) => `${prefix}${number}. `);
      if (interactive) {
        const closingParagraph = markup.lastIndexOf('</p>');
        if (closingParagraph < 0) throw new Error(`Agreement of Sale clause ${id} has invalid paragraph markup.`);
        markup = `${markup.slice(0, closingParagraph)}${renderInlineClauseControls(id)}${markup.slice(closingParagraph)}`;
      }
      return markup;
    }
    if (!insertedById.has(id)) return '';
    const text = escapeHtml(insertedById.get(id));
    return `<p class="p clause preview-inserted-clause">${number}. <span${interactive ? ` class="preview-inserted-text" data-control-clause="${escapeHtml(id)}" contenteditable="plaintext-only" spellcheck="true"` : ''}>${text}</span>${interactive ? renderInlineClauseControls(id) : ''}</p>`;
  }).join('\n');
  return html.replace(sectionMatch[0], clauses || section.trim());
}

export function compileAgreementOfSale(
  state: AgreementOfSaleWizardState,
  language: DocumentLanguage = DocumentLanguage.EN,
  translatedValues: Record<string, string> = {},
  templateVersion = 'default',
  options: { interactive?: boolean; clauseLayout?: AgreementOfSaleClauseLayout } = {},
): string {
  const kannadaContent = language === DocumentLanguage.KN
    ? getAgreementOfSaleKannadaContent(templateVersion)
    : undefined;
  const values = fieldValues(state, language, translatedValues, kannadaContent);
  const firstMap = computeWhereasOrder(state);

  // ── Step 1: replace the payment schedule placeholder ─────────────────────
  let html = (kannadaContent?.html ?? agreementOfSaleTemplate).replace(
    '<div data-field="historicalPaymentSchedule"></div>',
    historicalPaymentSchedule(state, language, translatedValues, kannadaContent),
  );
  const vendors = partyRows(state, 'vendor');
  const purchasers = partyRows(state, 'purchaser');
  const vendorBlock = /<p class="vendor-name">[\s\S]*?<\/p>\s*<p class="vendor-detail">[\s\S]*?<\/p>\s*<p class="vendor-address">[\s\S]*?<\/p>/;
  const purchaserBlock = /<p class="purchaser-name">[\s\S]*?<\/p>\s*<p class="purchaser-address">[\s\S]*?<\/p>/;
  if (!vendorBlock.test(html) || !purchaserBlock.test(html)) throw new Error('Agreement of Sale party template markers are missing.');
  html = html.replace(vendorBlock, renderPartyBlock('vendor', vendors, language));
  html = html.replace(purchaserBlock, renderPartyBlock('purchaser', purchasers, language));
  html = html.replace('<!-- agreement-witnesses -->', renderWitnesses(state, language));

  const titleMarker = '<p class="title">';
  if (!html.includes(titleMarker)) throw new Error('Agreement of Sale title marker is missing.');
  if (state.stampPaperSpace === 'yes') {
    const previewLabel = options.interactive ? 'SPACE FOR STAMP PAPER' : '';
    const stampSpace = `<div data-field="stampPaperSpace" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${previewLabel}</div>`;
    html = html.replace(titleMarker, `${stampSpace}${titleMarker}`);
  } else html = html.replace(titleMarker, '<p class="title" data-field="stampPaperSpace">');

  // ── Step 2: replace each optional WHEREAS comment placeholder ─────────────
  // Template uses:  <!-- optional-whereas:fieldKey -->
  const narrativeMap: Record<string, { include: boolean; value: string; fixedContent?: string }> = {
    propertyOwnershipNarrative:  { include: state.includePropertyOwnershipNarrative,  value: '', fixedContent: propertyOwnershipWhereas(state, language, translatedValues, kannadaContent) },
    titleAcquisitionNarrative:   { include: state.includeTitleAcquisitionNarrative,   value: translated(language, translatedValues, 'titleAcquisitionNarrative', state.titleAcquisitionNarrative) },
    priorAgreementNarrative:     { include: state.includePriorAgreementNarrative,     value: translated(language, translatedValues, 'priorAgreementNarrative', state.priorAgreementNarrative) },
    extendedAgreementNarrative:  { include: state.includeExtendedAgreementNarrative,  value: translated(language, translatedValues, 'extendedAgreementNarrative', state.extendedAgreementNarrative) },
    familyAgreementNarrative:    { include: state.includeFamilyAgreementNarrative,    value: translated(language, translatedValues, 'familyAgreementNarrative', state.familyAgreementNarrative) },
    successionNarrative:         { include: state.includeSuccessionNarrative,         value: translated(language, translatedValues, 'successionNarrative', state.successionNarrative) },
    freshAgreementNarrative:     { include: state.includeFreshAgreementNarrative,     value: translated(language, translatedValues, 'freshAgreementNarrative', state.freshAgreementNarrative) },
    additionalPaymentNarrative:  { include: state.includeAdditionalPaymentNarrative,  value: translated(language, translatedValues, 'additionalPaymentNarrative', state.additionalPaymentNarrative) },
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
    const witnessGeometry = /^witness\d+Name$/.test(field)
      ? 'min-width:2.5in'
      : /^witness\d+Address$/.test(field) ? 'display:inline-block;min-width:3.2in;min-height:.3in' : undefined;
    const geometry = empty && (sourceGeometry[field] || witnessGeometry) ? ` style="${sourceGeometry[field] || witnessGeometry}"` : '';
    return `<span data-field="${field}" class="field${empty ? ' field-empty' : ''}"${geometry}>${raw}</span>`;
  });

  const clauseLayout = options.clauseLayout ?? state.clauseLayout;
  html = renderAgreementOfSaleTerms(html, clauseLayout, options.interactive === true);
  if (options.interactive) {
    const controlsCss = `<style>.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:5px;gap:2px;font-family:Arial,sans-serif}.preview-clause-actions button{box-sizing:border-box;min-width:44px;min-height:44px;padding:4px 7px;border:1px solid #1d4ed8;border-radius:5px;background:#fff;color:#1d4ed8;font-size:11px;font-weight:700;cursor:pointer}.preview-clause-actions button[data-clause-action="delete"]{border-color:#be123c;color:#be123c}.preview-clause-actions button:focus-visible{outline:2px solid #0f766e;outline-offset:2px}.preview-inserted-text:focus{outline:1px dashed #1d4ed8;background:#eff6ff}.preview-inserted-text:empty{display:inline-block;min-width:8ch;min-height:1em;border-bottom:1px dashed #1d4ed8}.preview-inserted-text:empty::before{content:'Type clause';color:#64748b;font-style:italic}</style>`;
    html = html.replace('</head>', `${controlsCss}</head>`).replace('</body>', `${PREVIEW_CLAUSE_BRIDGE_SCRIPT}</body>`);
  }
  return html;
}

export function compileAgreementOfSaleWithCustomVariables(
  state: AgreementOfSaleWizardState,
  _customVariables: TemplateVariable[] = [], language: DocumentLanguage = DocumentLanguage.EN,
  version?: string, translatedValues?: Record<string, string>,
): string { return compileAgreementOfSale(state, language, translatedValues, version); }

export function wizardStateToVariables(state: AgreementOfSaleWizardState): Record<string, unknown> {
  return Object.fromEntries(Object.entries(state).map(([key, value]) => [key, Array.isArray(value) || (value !== null && typeof value === 'object') ? JSON.stringify(value) : value]));
}
