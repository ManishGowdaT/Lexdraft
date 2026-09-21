import type { MortgageWizardState } from '../types/mortgageDeedWizardTypes';
import { MORTGAGE_DEED_CSS } from '../../shared/mortgageDeedStyles';

const value = (input: unknown): string => String(input ?? '').trim();
const escapeHtml = (input: unknown): string => value(input)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const field = (id: string, input: unknown): string => {
  const text = value(input);
  return `<span class="draft-var${text ? '' : ' field-empty'}" data-field="${escapeHtml(id)}">${text ? escapeHtml(text) : '&nbsp;'}</span>`;
};

const amount = (input: number | null): string => input === null ? '' : String(input);

const addressLines = (id: string, input: string): string => {
  const lines = value(input).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return `<p class="address-line">${field(id, '')}</p>`;
  return lines.map(line => `<p class="address-line">${field(id, line)}</p>`).join('\n');
};



/**
 * Compiles the canonical Mortgage Deed state to a self-contained HTML draft.
 * This is a flowing HTML layout and does not reproduce the approved PDF page geometry.
 */
export function compileMortgageDeed(state: MortgageWizardState): string {
  const m = state.mortgagor;
  const e = state.mortgagee;
  const p = state.property;
  const a = amount(state.loan.amountNumeric);
  const aw = state.loan.amountWords;
  const body = `
<p class="document-title">SIMPLE MORTGAGE-DEED</p>
<p>This deed of Simple Mortgage is executed on ${field('execution.day', state.execution.day)} day of ${field('execution.month', state.execution.month)}month of ${field('execution.year', state.execution.year)} year by</p>
<div class="party-block">
<p>1. ${field('mortgagor.title', m.title)} ${field('mortgagor.full_name', m.fullName)},</p>
<p>${field('mortgagor.relation_type', m.relationType)} ${field('mortgagor.relation_name', m.relationName)}, occupation ${field('mortgagor.occupation', m.occupation)},</p>
<p>and</p><p>aged ${field('mortgagor.age_years', m.ageYears)}years,</p>
<p>residing at</p>${addressLines('mortgagor.address', m.address)}
</div>
<p>herein after called the MORTGAGOR.</p>
<p>In favour of</p><p>2.</p>
<div class="party-block">
<p>${field('mortgagee.title', e.title)} ${field('mortgagee.full_name', e.fullName)} ${field('mortgagee.relation_type', e.relationType)} ${field('mortgagee.relation_name', e.relationName)},</p>
<p>occupation ${field('mortgagee.occupation', e.occupation)}, aged ${field('mortgagee.age_years', e.ageYears)} years, residing</p>
<p>at</p>${addressLines('mortgagee.address', e.address)}
</div>
<p>Herein referred to as the MORTGAGEE.</p>
<p>Whereas, the term Mortgagor and Mortgagee, unless repugnant to the context shall mean and include their representatives heirs, successors, executors, administrators, trustees, legal representatives and assigns.</p>
<p>Whereas, the Mortgagor herein, is the sole and absolute owner of immovable property bearing No.${field('property.number', p.number)} known as ${field('property.name', p.name)} situated at morefully described in the schedule hereunder written and herein after called the scheduled property.</p>
<p>Whereas, the Mortgagor is the absolute owner, having acquired the property, by${field('property.acquisition_mode', p.acquisitionMode)} and since then Mortgagor has been in possession and enjoyment of the schedule property and paying taxes and levies thereon, as sole and absolute owner thereof.</p>
<p>Whereas Mortgagor being in need of money for the purpose of ${field('loan.purpose', state.loan.purpose)}. Mortgagor requested the Mortgagee to lend him a sum of Rs.${field('loan.amount_numeric', a)} (Rs.${field('loan.amount_words', aw)}only) which the Mortgagee has agreed to do on the Mortgagor executing these presents with a view to secure the repayment thereof with interest as herein after provided.</p>
<p class="deed-heading">NOW THIS DEED WITNESSETH</p>
<p>that pursuant to the said agreement and in consideration of the sum of Rs.${field('loan.amount_numeric', a)} (Rupees.${field('loan.amount_words', aw)}only) lent and advanced by the Mortgagee to the Mortgagor on the execution of these presents (receipt whereof the Mortgagor hereby admit). He the Mortgagor hereby covenants with the Mortgagee that he the Mortgagor will pay to the Mortgagee the sum of Rs.${field('loan.amount_numeric', a)}(Rupees.${field('loan.amount_words', aw)}only) on the day of ${field('repayment.due_date', state.repayment.dueDate)} (herein after referred to as the “due date”) with interest thereon in the meanwhile and until repayment of the said sum in full, at the rate of ${field('interest.rate', state.interest.rate)} on the ${field('interest.day', state.interest.day)}day of ${field('interest.month', state.interest.month)} and each subsequent installment on the ${field('repayment.installment_day', state.repayment.installmentDay)} day of each succeeding month until the said principle sum of Rs.${field('loan.amount_numeric', a)} (Rupees${field('loan.amount_words', aw)}only) repaid in full, and the Mortgagor further covenants with the Mortgagee that in the event of the Mortgagor failing to pay any installment of interest, he will be liable to interest on the said installment in default at the same rate as aforesaid from the date of default until payment such installment as and by way of compound interest. Without prejudice to the right of the Mortgagee to take any action on default as herein under provided, and it is agreed and declared that in the event of Mortgagor committing default in payment of any installment of interest or committing breach of any other term of this deed, the whole amount of principal then due with interest thereon will at the option of the Mortgagee become payable forthwith as if the said date had expired.</p>
<p>And this deed further witnesseth that in consideration aforesaid, the Mortgagor hereby mortgage his said scheduled property situated at ${field('property.location', p.location)} and described in the schedule hereunder written as a security for repayment of the said sum with interest and all other moneys due and payable hereunder with a condition that on the Mortgagor repaying the said principal sum of Rs.${field('loan.amount_numeric', a)} with all interest and other moneys due to the Mortgagee (hereinafter referred to as the Mortgage amount) the Mortgagee will redeem the said scheduled property from the mortgage security and shall if so required by the Mortgagor execute a deed of Release but at the costs of the Mortgagor.</p>
<p>And it is further agreed and declared by the Mortgagor that in the event of the Mortgagor failing to pay the said principal sum with all interest and other moneys when the same shall become due and payable under these presents, the Mortgagee will become entitled to have the said scheduled property sold through any competent court and to realise and receive the said mortgage amount out of the net sale proceeds of the said scheduled property.</p>
<p>And it is further agreed and declared by the Mortgagor that he shall also be liable to pay and shall pay all the costs, charges and expenses that the Mortgagee will incur for the protection of the mortgage security and or for the realisation of the mortgage amount and the same shall be deemed to form part of the mortgage amount and the security therefor as aforesaid.</p>
<p>And it is further agreed that during the pendency of the security hereby created and until repayment of the mortgage amount the Mortgagor will get insured and keep insured the buildings and structures standing on the said land against loss and damages due to fire or any other accident in the sum of at least Rs.${field('insurance.cover_amount', state.insurance.coverAmount)} with some Insurance Company of repute and pay all premium n the insurance policy as and when it becomes due and payable in respect thereof to such company and shall hand over the policy to the Mortgagee duly endorsed in his name as assignee and in the event of the Mortgagor failing to do so or to pay the premium, theMortgagee will be entitled to insure the said buildings and structures and/or to pay the premium thereon and the amount paid by the Mortgagee in respect thereof will be deemed to form part of the mortgage amount.</p>
<p>And it is further agreed that in the event of the said scheduled property being destroyed or damaged by fire or any accident as aforesaid. The Mortgagee will be entitled to receive the insurance claim under such policy to the exclusion of the Mortgagor and to appropriate the same first towards all arrears of interest and then the principal amount or as any part thereof as may be sufficient to pay the mortgage amount due and if any surplus remains the same only will become payable to Mortgagor.</p>
<p class="schedule-heading">SCHEDULE</p>
<p class="schedule-subheading">(Mortgaged under this deed)</p>
<p>All the piece and parcel of immovable property bearing No.${field('property.number', p.number)}</p>
<p>Measuring ${field('property.measurement', p.measurement)}</p>
<p>Bounded by:-</p>
<div class="boundary-block" data-boundary-block="true">
<div class="boundary-row"><span class="boundary-label">On the East</span><span class="boundary-colon">:</span><span class="boundary-value">${field('property.boundary_east', p.boundaryEast)}</span></div>
<div class="boundary-row"><span class="boundary-label">On the West</span><span class="boundary-colon">:</span><span class="boundary-value">${field('property.boundary_west', p.boundaryWest)}</span></div>
<div class="boundary-row"><span class="boundary-label">On the South</span><span class="boundary-colon">:</span><span class="boundary-value">${field('property.boundary_south', p.boundarySouth)}</span></div>
<div class="boundary-row"><span class="boundary-label">On the North</span><span class="boundary-colon">:</span><span class="boundary-value">${field('property.boundary_north', p.boundaryNorth)}</span></div>
</div>
<p>Market value of the property mortgaged under this deed is Rs.${field('property.market_value_numeric', p.marketValueNumeric)}</p>
<p>(Rupees${field('property.market_value_words', p.marketValueWords)}only).</p>
<p>The Stamp duty is paid as per Article 34(b) of the Schedule to the Karnataka Stamp Act, 1957.</p>
<p class="witness-heading">IN WITNESS WHEREOF</p>
<p>the Mortgagor has put his hand the day and year first hereunder written.</p>
<p>WITNESSES:</p>
<p class="witness-row">1. ${field('witnesses.witness1_name', state.witnesses.witness1Name)}</p>
<p class="witness-row">2. ${field('witnesses.witness2_name', state.witnesses.witness2Name)}</p>
`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simple Mortgage Deed</title><style>${MORTGAGE_DEED_CSS}</style></head><body><main class="mortgage-deed-page" data-mortgage-deed-template="simple-mortgage-deed">${body}</main></body></html>`;
}
