import type { TemplateVariable } from '../types';
import type {
  AgreementOfSaleWizardState,
  PaymentInstallment,
} from '../types/agreementOfSaleWizardTypes';
import { DocumentLanguage } from '../../shared/localization/types';
import {
  fmtDateLong,
  fmtINR,
  safe,
  v,
  wrapDocument,
} from './HouseAgreementCompiler';

const escapeHtml = (value: string): string => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const dynamic = (field: string, value: string, fallback = '___________'): string =>
  v(field, escapeHtml(safe(value, fallback)));

const amount = (field: string, value: number): string =>
  v(field, `<span class="val">${escapeHtml(fmtINR(Number.isFinite(value) ? value : 0))}</span>`);

const narrativeParagraphs = (field: keyof AgreementOfSaleWizardState, value: string): string[] => {
  const paragraphs = value.split(/\n\s*\n/).map(paragraph => paragraph.trim()).filter(Boolean);
  const values = paragraphs.length ? paragraphs : [''];
  return values.map(paragraph =>
    `<p class="preamble-this" data-narrative-field="${field}">WHEREAS, ${dynamic(String(field), paragraph)}</p>`
  );
};

const paymentLine = (payment: PaymentInstallment, index: number): string => {
  const words = payment.amountInWords.trim() || fmtINR(Number(payment.amount) || 0);
  return `<p class="continuation" data-payment-index="${index + 1}">${dynamic(`paymentInstallments.${index}.amountInWords`, words)} through cheque bearing No.${dynamic(`paymentInstallments.${index}.chequeNumber`, payment.chequeNumber)} dated ${dynamic(`paymentInstallments.${index}.date`, payment.date)} drawn on ${dynamic(`paymentInstallments.${index}.bank`, payment.bank)}.</p>`;
};

const propertyDescription = (state: AgreementOfSaleWizardState): string =>
  `property bearing Sy.No.${dynamic('surveyNumber', state.surveyNumber)}, measuring ${dynamic('extentDescription', state.extentDescription)} of land, situated at ${dynamic('village', state.village)} Village, ${dynamic('hobli', state.hobli)} Hobli, ${dynamic('taluk', state.taluk)} Taluk, ${dynamic('district', state.district)} District`;

const scheduleDescription = (state: AgreementOfSaleWizardState): string =>
  `All the piece and parcel of land bearing Sy.No.${dynamic('surveyNumber', state.surveyNumber)} measuring ${dynamic('extentDescription', state.extentDescription)} situated at ${dynamic('village', state.village)} Village, ${dynamic('hobli', state.hobli)} Hobli, ${dynamic('taluk', state.taluk)} Taluk, ${dynamic('district', state.district)} District, which is bounded on:`;

export function compileAgreementOfSale(state: AgreementOfSaleWizardState): string {
  const vendorIdentity = `${dynamic('vendorSalutation', state.vendorSalutation)} ${dynamic('vendorName', state.vendorName)} ${dynamic('vendorRelationPrefix', state.vendorRelationPrefix)} ${dynamic('vendorRelativeName', state.vendorRelativeName)}, Aged about ${dynamic('vendorAge', String(state.vendorAge), '___')} years`;
  const purchaserIdentity = `${dynamic('purchaserSalutation', state.purchaserSalutation)} ${dynamic('purchaserName', state.purchaserName)} ${dynamic('purchaserRelationPrefix', state.purchaserRelationPrefix)} ${dynamic('purchaserRelativeName', state.purchaserRelativeName)}, Aged about ${dynamic('purchaserAge', String(state.purchaserAge), '___')} years`;
  const total = amount('totalSaleConsideration', state.totalSaleConsideration);
  const advance = amount('advanceReceivedToDate', state.advanceReceivedToDate);
  const body: string[] = [
    '<h1 class="doc-title">AGREEMENT OF SALE</h1>',
    `<p class="preamble-this">THIS AGREEMENT OF SALE of the immovable property is made and executed at ${dynamic('executionCity', state.executionCity, 'Bangalore')}, on this the <span class="val">${dynamic('executionDate', fmtDateLong(state.executionDate))}</span> By and BETWEEN:</p>`,
    `<p class="party-name">${vendorIdentity}</p>`,
    `<p class="party-role">${dynamic('vendorAddress', state.vendorAddress)}</p>`,
    '<p class="preamble-between">Hereinafter called the VENDOR which term shall mean and include his successors, heirs, legal representatives, assignees, administrators, e.t.c wherever the context so admits or demands on the ONE PART, IN FAVOUR OF:</p>',
    `<p class="party-name">${purchaserIdentity}</p>`,
    `<p class="party-role">${dynamic('purchaserAddress', state.purchaserAddress)}</p>`,
    '<p class="preamble-between">Hereinafter called the PURCHASER which term shall mean and include his successors, heirs, legal representatives, assignees, administrators, e.t.c wherever the context so admits or demands on the OTHER PART.</p>',
    `<p class="preamble-this">WHEREAS, the Vendor is the absolute owner and in physical possession of ${propertyDescription(state)}, which is clearly described in the schedule to this Agreement.</p>`,
    `<p class="preamble-this">WHEREAS, originally the above said property belonged to ${dynamic('originalOwnerName', state.originalOwnerName)} who acquired the said property and transferred the revenue entries of the Schedule Property into their name.</p>`,
    `<p class="preamble-this">WHEREAS, ${dynamic('originalOwnerName', state.originalOwnerName)} died on <span class="val">${dynamic('originalOwnerDeathDate', fmtDateLong(state.originalOwnerDeathDate))}</span>, leaving the succession and title obligations described below.</p>`,
    ...narrativeParagraphs('titleAcquisitionNarrative', state.titleAcquisitionNarrative),
    ...narrativeParagraphs('priorAgreementNarrative', state.priorAgreementNarrative),
    ...narrativeParagraphs('successionNarrative', state.successionNarrative),
    `<p class="preamble-this">WHEREAS, the Vendor herein is executing this fresh agreement of sale with the Purchaser for a total sale consideration of ${total}.</p>`,
    '<p class="preamble-this">WHEREAS, the Vendor in order to meet their legal necessities has offered to sell the schedule property. The purchaser has agreed to purchase the same. Hence this agreement of sale is entered into between the parties with the following terms and conditions.</p>',
    '<p class="section-heading" id="sec-operative-clauses" data-section="operative-clauses">NOW THIS AGREEMENT OF SALE WITNESSETH AS FOLLOWS:</p>',
    `<div class="clause" data-section="sale-consideration"><span class="cnum">1.</span><span class="cbody">The sale consideration has been fixed at ${total} with the consent of both parties.</span></div>`,
    `<div class="clause"><span class="cnum">2.</span><span class="cbody">The Vendor has received a total sale consideration of ${advance}, as on the date of executing this agreement of sale, towards the earnest money as part performance of this contract as against the total sale consideration of ${total}.</span></div>`,
    '<div class="clause"><span class="cnum">3.</span><span class="cbody">The Vendor hereby assures the purchaser that she has not conveyed the schedule property to anybody in any manner whatsoever, prior to this sale transaction nor they have been the parties or privy to any such acts, deeds or things and hereby undertake to keep the schedule property free from all encumbrances during the subsistence of this Agreement.</span></div>',
    '<div class="clause"><span class="cnum">4.</span><span class="cbody">The Vendor further promises and assures that she has not entered into any agreement of sale in respect of the schedule property to any other person/s except to the purchaser by way of this agreement. She will further covenant that she will be going to sell the schedule property only to this purchaser.</span></div>',
    '<div class="clause"><span class="cnum">5.</span><span class="cbody">The Vendor hereby assures the purchaser that the schedule property has been agreed to be sold to him free from all encumbrances and in case if any, such encumbrances to be found before completing this Sale Transaction or subsequent to sale, such encumbrances shall be cleared off by the vendor at her own costs and expenses and shall execute the Absolute Sale Deed only after making the Schedule property free from all disputes, litigations and encumbrances if any.</span></div>',
    '<div class="clause"><span class="cnum">6.</span><span class="cbody">Notwithstanding anything hereinabove contained, the purchasers have right to sue for specific performance of this Agreement of sale.</span></div>',
    '<div class="clause"><span class="cnum">7.</span><span class="cbody">The Vendors further assures that the property is free from any dispute, attachment, minor claim, e.t.c.</span></div>',
    '<div class="clause"><span class="cnum">8.</span><span class="cbody">The vendor do hereby agrees to execute the registered sale deed of the Schedule property on receipt of the Balance sale consideration only after she got the RTC and the mutation of the schedule property transferred in her name from the competent revenue authorities.</span></div>',
    '<div class="clause"><span class="cnum">9.</span><span class="cbody">The purchaser has agreed to get the sale deed registered at his own expenses, paying the balance sale consideration within a week from the receipt of information from the Vendor, of her getting all the revenue entries of the Schedule property transferred in her name.</span></div>',
    '<div class="clause"><span class="cnum">10.</span><span class="cbody">The Vendor agrees that in the event of failure on the part of the Purchaser to get the sale deed registered paying the balance sale consideration within a week from the date of intimation of her getting all the revenue records transferred in her name, the Vendor will terminate the agreement of sale and forfeit the advance amount.</span></div>',
    '<div class="clause"><span class="cnum">11.</span><span class="cbody">In the event of the failure on the part of the Vendor to get the revenue records transferred in her name and to intimate the same to the purchaser within a reasonable time, the purchaser is at liberty to file a suit for specific performance of the contract.</span></div>',
    '<div class="clause"><span class="cnum">12.</span><span class="cbody">Time is not the essence of the contract.</span></div>',
    '<p class="section-heading" id="sec-payment-schedule" data-section="payment-schedule">PAYMENT SCHEDULE</p>',
    ...state.paymentInstallments.filter(payment => payment && (payment.amount || payment.amountInWords || payment.chequeNumber || payment.date || payment.bank)).map(paymentLine),
    '<p class="section-heading" id="sec-schedule-property" data-section="schedule-property">SCHEDULE PROPERTY</p>',
    `<p class="preamble-this">${scheduleDescription(state)}</p>`,
    `<p class="continuation">East by: ${dynamic('boundaryEast', state.boundaryEast)}&nbsp;&nbsp; West by: ${dynamic('boundaryWest', state.boundaryWest)}</p>`,
    `<p class="continuation">North by: ${dynamic('boundaryNorth', state.boundaryNorth)}&nbsp;&nbsp; South by: ${dynamic('boundarySouth', state.boundarySouth)}</p>`,
    `<div class="execution"><p class="exec-heading"><strong>IN WITNESSETH WHEREOF</strong>, the parties herein have signed this agreement of sale on ${dynamic('executionDate', fmtDateLong(state.executionDate))}, above written in the presence of witnesses at ${dynamic('executionCity', state.executionCity, 'Bangalore')}.</p><div class="witness-block"><p class="witness-label">WITNESSES:</p><p>1. ${dynamic('witness1Name', state.witness1Name)}<br/>${dynamic('witness1Address', state.witness1Address)}</p><p>2. ${dynamic('witness2Name', state.witness2Name)}<br/>${dynamic('witness2Address', state.witness2Address)}</p></div><div class="sig-row"><div class="sig-col"><p class="sig-line"></p><p class="sig-name">${dynamic('vendorName', state.vendorName)}</p><p class="sig-role">VENDOR</p></div><div class="sig-col"><p class="sig-line"></p><p class="sig-name">${dynamic('purchaserName', state.purchaserName)}</p><p class="sig-role">PURCHASER</p></div></div></div>`,
  ];

  return wrapDocument(body.join('\n')).replace('<title>Residential Rental Agreement</title>', '<title>Agreement of Sale</title>');
}

export function compileAgreementOfSaleWithCustomVariables(
  state: AgreementOfSaleWizardState,
  _customVariables: TemplateVariable[] = [],
  _language: DocumentLanguage = DocumentLanguage.EN,
  _version?: string,
  _translatedValues?: Record<string, string>,
): string {
  return compileAgreementOfSale(state);
}

export function wizardStateToVariables(state: AgreementOfSaleWizardState): Record<string, unknown> {
  return Object.fromEntries(Object.entries(state).map(([key, value]) => [
    key,
    Array.isArray(value) || (value !== null && typeof value === 'object') ? JSON.stringify(value) : value,
  ]));
}
