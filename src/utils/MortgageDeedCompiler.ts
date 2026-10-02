import type { MortgageParty, MortgageWizardState, MortgageWitness } from '../types/mortgageDeedWizardTypes';
import { MORTGAGE_DEED_CSS } from '../../shared/mortgageDeedStyles';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';
import { formatLongLegalDate } from '../../shared/legalDate';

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
const amountWordsField = (id: string, input: unknown): string => {
  const text = value(input);
  return /^rupees\b/i.test(text) ? field(id, text) : `Rupees ${field(id, text)} only`;
};

const partyRows = (state: MortgageWizardState, role: 'mortgagor' | 'mortgagee'): MortgageParty[] => {
  const rows = role === 'mortgagor' ? state.mortgagors : state.mortgagees;
  return rows?.length ? rows : [role === 'mortgagor' ? state.mortgagor : state.mortgagee];
};

const witnessRows = (state: MortgageWizardState): MortgageWitness[] => state.witnessEntries?.length
  ? state.witnessEntries
  : [
    { id: 'witness-1', name: state.witnesses.witness1Name },
    { id: 'witness-2', name: state.witnesses.witness2Name },
  ];

const pluralizeMortgageTerms = (text: string, mortgagors: number, mortgagees: number): string => {
  let output = text;
  if (mortgagors > 1) output = output.replace(/\bMortgagor\b/g, 'Mortgagors').replace(/\bmortgagor\b/g, 'mortgagors').replace(/\bMORTGAGOR\b/g, 'MORTGAGORS').replace(/\bMortgagors has\b/g, 'Mortgagors have').replace(/\bMortgagors is\b/g, 'Mortgagors are').replace(/\bMortgagors admit\b/g, 'Mortgagors admit').replace(/\bMortgagors hereby mortgage his\b/g, 'Mortgagors hereby mortgage their').replace(/\bHe the Mortgagors\b/g, 'The Mortgagors').replace(/\bhe the Mortgagors\b/g, 'the Mortgagors').replace(/\bhis\b/g, 'their').replace(/\bhe\b/g, 'they').replace(/\bhim\b/g, 'them').replace(/\bthe Mortgagors herein, is\b/g, 'the Mortgagors herein, are').replace(/\bMortgagors has been\b/g, 'Mortgagors have been').replace(/\bMortgagors requested\b/g, 'Mortgagors requested').replace(/\bMortgagors hereby admit\b/g, 'Mortgagors hereby admit');
  if (mortgagees > 1) output = output.replace(/\bMortgagee\b/g, 'Mortgagees').replace(/\bmortgagee\b/g, 'mortgagees').replace(/\bMORTGAGEE\b/g, 'MORTGAGEES').replace(/\bMortgagees has\b/g, 'Mortgagees have').replace(/\bMortgagees is\b/g, 'Mortgagees are');
  return output;
};

function executionDateFields(state: MortgageWizardState): string {
  const monthNumber = /^\d{1,2}$/.test(state.execution.month)
    ? Number(state.execution.month)
    : ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'].indexOf(state.execution.month.trim().toLowerCase()) + 1;
  const iso = `${state.execution.year}-${String(monthNumber).padStart(2, '0')}-${String(Number(state.execution.day)).padStart(2, '0')}`;
  const display = formatLongLegalDate(iso);
  const parts = /^(\d+\w*) day of (.+), (\d{4})$/.exec(display);
  if (!parts) return `${field('execution.day', state.execution.day)} day of ${field('execution.month', state.execution.month)} month of ${field('execution.year', state.execution.year)} year`;
  return `${field('execution.day', parts[1])} day of ${field('execution.month', parts[2])}, ${field('execution.year', parts[3])}`;
}

const scrollScript = String.raw`<script>(function(){
  var ACTIVE_KEY='lexdraft_mortgage_deed_active_target';
  var POSITION_KEY='lexdraft_mortgage_deed_preview_scroll_y';
  var programmatic=false;
  var explicitTargetReceived=false;
  var restoreRequested=false;
  function report(){window.parent.postMessage({type:'lexdraft-iframe-height',height:document.documentElement.scrollHeight},'*');}
  function resolve(data){
    var node=data.targetId&&document.getElementById(data.targetId);
    if(!node&&data.fieldKey)node=Array.prototype.slice.call(document.querySelectorAll('[data-field]')).find(function(item){return item.getAttribute('data-field')===data.fieldKey;});
    if(!node&&data.section)node=Array.prototype.slice.call(document.querySelectorAll('[data-section]')).find(function(item){return item.getAttribute('data-section')===data.section;});
    if(!node&&data.targetText){var wanted=String(data.targetText).toLowerCase();node=Array.prototype.slice.call(document.querySelectorAll('.deed-heading,.mortgage-operative-clause,.schedule-heading,.witness-heading,p')).find(function(item){return String(item.textContent||'').toLowerCase().indexOf(wanted)>=0;});}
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

const amount = (input: number | null): string => input === null ? '' : String(input);

const addressLines = (id: string, input: string): string => {
  const lines = value(input).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return `<p class="address-line">${field(id, '')}</p>`;
  return lines.map(line => `<p class="address-line">${field(id, line)}</p>`).join('\n');
};

const MORTGAGE_CLAUSE_IDS = [
  'mortgage-clause-01', 'mortgage-clause-02', 'mortgage-clause-03',
  'mortgage-clause-04', 'mortgage-clause-05', 'mortgage-clause-06',
];

const mergeMortgageClauseOrder = (layout: MortgageWizardState['clauseLayout']): string[] => {
  const deleted = new Set(layout?.deleted || []);
  const active = MORTGAGE_CLAUSE_IDS.filter(id => !deleted.has(id));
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

export function getMortgageDeedClauseOrder(layout?: MortgageWizardState['clauseLayout']): string[] {
  return mergeMortgageClauseOrder(layout);
}

const mortgageOperativeClauseTexts = (state: MortgageWizardState): string[] => {
  const a = amount(state.loan.amountNumeric);
  const aw = state.loan.amountWords;
  const p = state.property;
  const mortgagorCount = partyRows(state, 'mortgagor').length;
  const mortgageeCount = partyRows(state, 'mortgagee').length;
  const clauses = [
    `that pursuant to the said agreement and in consideration of the sum of Rs.${field('loan.amount_numeric', a)} (${amountWordsField('loan.amount_words', aw)}) lent and advanced by the Mortgagee to the Mortgagor on the execution of these presents (receipt whereof the Mortgagor hereby admit). He the Mortgagor hereby covenants with the Mortgagee that he the Mortgagor will pay to the Mortgagee the sum of Rs.${field('loan.amount_numeric', a)} (${amountWordsField('loan.amount_words', aw)}) on ${field('repayment.due_date', formatLongLegalDate(state.repayment.dueDate) || state.repayment.dueDate)} (herein after referred to as the “due date”) with interest thereon in the meanwhile and until repayment of the said sum in full, at the rate of ${field('interest.rate', state.interest.rate)} on the ${field('interest.day', state.interest.day)}day of ${field('interest.month', state.interest.month)} and each subsequent installment on the ${field('repayment.installment_day', state.repayment.installmentDay)} day of each succeeding month until the said principle sum of Rs.${field('loan.amount_numeric', a)} (${amountWordsField('loan.amount_words', aw)}) repaid in full, and the Mortgagor further covenants with the Mortgagee that in the event of the Mortgagor failing to pay any installment of interest, he will be liable to interest on the said installment in default at the same rate as aforesaid from the date of default until payment such installment as and by way of compound interest. Without prejudice to the right of the Mortgagee to take any action on default as herein under provided, and it is agreed and declared that in the event of Mortgagor committing default in payment of any installment of interest or committing breach of any other term of this deed, the whole amount of principal then due with interest thereon will at the option of the Mortgagee become payable forthwith as if the said date had expired.`,
    `And this deed further witnesseth that in consideration aforesaid, the Mortgagor hereby mortgage his said scheduled property situated at ${field('property.location', p.location)} and described in the schedule hereunder written as a security for repayment of the said sum with interest and all other moneys due and payable hereunder with a condition that on the Mortgagor repaying the said principal sum of Rs.${field('loan.amount_numeric', a)} with all interest and other moneys due to the Mortgagee (hereinafter referred to as the Mortgage amount) the Mortgagee will redeem the said scheduled property from the mortgage security and shall if so required by the Mortgagor execute a deed of Release but at the costs of the Mortgagor.`,
    `And it is further agreed and declared by the Mortgagor that in the event of the Mortgagor failing to pay the said principal sum with all interest and other moneys when the same shall become due and payable under these presents, the Mortgagee will become entitled to have the said scheduled property sold through any competent court and to realise and receive the said mortgage amount out of the net sale proceeds of the said scheduled property.`,
    `And it is further agreed and declared by the Mortgagor that he shall also be liable to pay and shall pay all the costs, charges and expenses that the Mortgagee will incur for the protection of the mortgage security and or for the realisation of the mortgage amount and the same shall be deemed to form part of the mortgage amount and the security therefor as aforesaid.`,
    `And it is further agreed that during the pendency of the security hereby created and until repayment of the mortgage amount the Mortgagor will get insured and keep insured the buildings and structures standing on the said land against loss and damages due to fire or any other accident in the sum of at least Rs.${field('insurance.cover_amount', amount(state.insurance.coverAmount))} with some Insurance Company of repute and pay all premium n the insurance policy as and when it becomes due and payable in respect thereof to such company and shall hand over the policy to the Mortgagee duly endorsed in his name as assignee and in the event of the Mortgagor failing to do so or to pay the premium, theMortgagee will be entitled to insure the said buildings and structures and/or to pay the premium thereon and the amount paid by the Mortgagee in respect thereof will be deemed to form part of the mortgage amount.`,
    `And it is further agreed that in the event of the said scheduled property being destroyed or damaged by fire or any accident as aforesaid. The Mortgagee will be entitled to receive the insurance claim under such policy to the exclusion of the Mortgagor and to appropriate the same first towards all arrears of interest and then the principal amount or as any part thereof as may be sufficient to pay the mortgage amount due and if any surplus remains the same only will become payable to Mortgagor.`,
  ];
  return clauses.map(clause => pluralizeMortgageTerms(clause, mortgagorCount, mortgageeCount));
};



/**
 * Compiles the canonical Mortgage Deed state to a self-contained HTML draft.
 * This is a flowing HTML layout and does not reproduce the approved PDF page geometry.
 */
export interface MortgageDeedCompileOptions {
  interactive?: boolean;
  clauseLayout?: MortgageWizardState['clauseLayout'];
}

export function compileMortgageDeed(state: MortgageWizardState, options: MortgageDeedCompileOptions = {}): string {
  const interactive = options.interactive === true;
  const clauseLayout = options.clauseLayout ?? state.clauseLayout;
  const mortgagors = partyRows(state, 'mortgagor');
  const mortgagees = partyRows(state, 'mortgagee');
  const witnesses = witnessRows(state);
  const partyBlock = (role: 'mortgagor' | 'mortgagee', rows: MortgageParty[]) => rows.map((party, index) => {
    const legacy = !(role === 'mortgagor' ? state.mortgagors?.length : state.mortgagees?.length);
    const root = legacy ? role : `${role}s.${index}`;
    const key = (name: keyof MortgageParty) => {
      const persistedName = ({ fullName: 'full_name', relationType: 'relation_type', relationName: 'relation_name', ageYears: 'age_years' } as Partial<Record<keyof MortgageParty, string>>)[name] || name;
      return `${root}.${persistedName}`;
    };
    const number = index + 1;
    const relation = `<p>${field(key('relationType'), party.relationType)} ${field(key('relationName'), party.relationName)},</p>`;
    const occupation = `<p>occupation ${field(key('occupation'), party.occupation)},</p>`;
    return `<div class="party-block">
<p>${number}. ${field(key('title'), party.title)} ${field(key('fullName'), party.fullName)},</p>
${role === 'mortgagor' ? `${field(key('relationType'), party.relationType)} ${field(key('relationName'), party.relationName)}, occupation ${field(key('occupation'), party.occupation)},` : `${relation}\n${occupation}`}
${role === 'mortgagor' ? '<p>and</p>' : ''}<p>aged ${field(key('ageYears'), party.ageYears)}${role === 'mortgagor' ? 'years' : ' years'},</p>
<p>residing at</p>${addressLines(key('address'), party.address)}
</div>`;
  }).join('\n');
  const mortgagorSignatureLines = mortgagors.map((party, index) => `<p class="witness-row">Mortgagor ${index + 1}: [${field(state.mortgagors?.length ? `mortgagors.${index}.full_name` : 'mortgagor.full_name', party.fullName)}]</p>`).join('\n');
  const mortgageeSignatureLines = mortgagees.map((party, index) => `<p class="witness-row">Mortgagee ${index + 1}: [${field(state.mortgagees?.length ? `mortgagees.${index}.full_name` : 'mortgagee.full_name', party.fullName)}]</p>`).join('\n');
  const p = state.property;
  const a = amount(state.loan.amountNumeric);
  const aw = state.loan.amountWords;
  const sourceClauses = mortgageOperativeClauseTexts(state);
  const sourceById = new Map(MORTGAGE_CLAUSE_IDS.map((id, index) => [id, sourceClauses[index]]));
  const insertedById = new Map((clauseLayout?.inserted || []).map(clause => [clause.id, clause.text]));
  const clauseOrder = mergeMortgageClauseOrder(clauseLayout);
  const clausesHtml = clauseOrder.map((id, index) => {
    const sourceContent = sourceById.get(id);
    const insertedContent = insertedById.get(id);
    if (sourceContent === undefined && insertedContent === undefined) return '';
    const content = sourceContent ?? (interactive
      ? `<span class="preview-inserted-text" data-control-clause="${escapeHtml(id)}" contenteditable="plaintext-only" spellcheck="true">${escapeHtml(insertedContent)}</span>`
      : escapeHtml(insertedContent));
    return `<p class="mortgage-operative-clause"${interactive ? ` data-mortgage-clause="${escapeHtml(id)}"` : ''}><span class="clause-number">${index + 1}.</span> ${content}${interactive ? renderInlineClauseControls(id) : ''}</p>`;
  }).join('\n');
  const body = `
${state.witnesses.stampPaperSpace === 'yes' ? `<div data-field="witnesses.stamp_paper_space" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${interactive ? 'SPACE FOR STAMP PAPER' : ''}</div>` : ''}
<p class="document-title">SIMPLE MORTGAGE-DEED</p>
<p>This deed of Simple Mortgage is executed on ${executionDateFields(state)} by</p>
${partyBlock('mortgagor', mortgagors)}
<p>herein after called the ${mortgagors.length > 1 ? 'MORTGAGORS' : 'MORTGAGOR'}.</p>
<p>In favour of</p>
${partyBlock('mortgagee', mortgagees)}
<p>Herein referred to as the ${mortgagees.length > 1 ? 'MORTGAGEES' : 'MORTGAGEE'}.</p>
<p>Whereas, the ${mortgagors.length > 1 || mortgagees.length > 1 ? 'terms' : 'term'} ${mortgagors.length > 1 ? 'Mortgagors' : 'Mortgagor'} and ${mortgagees.length > 1 ? 'Mortgagees' : 'Mortgagee'}, unless repugnant to the context shall mean and include their representatives heirs, successors, executors, administrators, trustees, legal representatives and assigns.</p>
<p>Whereas, the ${mortgagors.length > 1 ? 'Mortgagors' : 'Mortgagor'} herein, ${mortgagors.length > 1 ? 'are' : 'is'} the ${mortgagors.length > 1 ? 'joint owners' : 'sole and absolute owner'} of immovable property bearing No.${field('property.number', state.property.number)} known as ${field('property.name', state.property.name)} situated at morefully described in the schedule hereunder written and herein after called the scheduled property.</p>
<p>Whereas, ${mortgagors.length > 1 ? 'the Mortgagors are the joint owners' : 'the Mortgagor is the absolute owner'}, having acquired the property, by${field('property.acquisition_mode', state.property.acquisitionMode)} and since then ${mortgagors.length > 1 ? 'the Mortgagors have' : 'Mortgagor has'} been in possession and enjoyment of the schedule property and paying taxes and levies thereon${mortgagors.length === 1 ? ', as sole and absolute owner thereof' : ''}.</p>
<p>${mortgagors.length === 1 && mortgagees.length === 1
  ? `Whereas Mortgagor being in need of money for the purpose of ${field('loan.purpose', state.loan.purpose)}. Mortgagor requested the Mortgagee to lend him a sum of Rs.${field('loan.amount_numeric', a)} (Rs.${field('loan.amount_words', aw)}only) which the Mortgagee has agreed to do on the Mortgagor executing these presents with a view to secure the repayment thereof with interest as herein after provided.`
  : `Whereas the ${mortgagors.length > 1 ? 'Mortgagors' : 'Mortgagor'} being in need of money for the purpose of ${field('loan.purpose', state.loan.purpose)}. The ${mortgagors.length > 1 ? 'Mortgagors' : 'Mortgagor'} requested the ${mortgagees.length > 1 ? 'Mortgagees' : 'Mortgagee'} to lend ${mortgagors.length > 1 ? 'them' : 'him'} a sum of Rs.${field('loan.amount_numeric', a)} (Rs.${field('loan.amount_words', aw)}only) which the ${mortgagees.length > 1 ? 'Mortgagees have' : 'Mortgagee has'} agreed to do on the ${mortgagors.length > 1 ? 'Mortgagors' : 'Mortgagor'} executing these presents with a view to secure the repayment thereof with interest as herein after provided.`}</p>
<p class="deed-heading">NOW THIS DEED WITNESSETH</p>
<div id="section-mortgage-operative-clauses"${interactive ? ' data-section="mortgage-operative-clauses"' : ''}>${clausesHtml}</div>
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
<p>(${amountWordsField('property.market_value_words', p.marketValueWords)}).</p>
<p>The Stamp duty is paid as per Article 34(b) of the Schedule to the Karnataka Stamp Act, 1957.</p>
<p class="witness-heading">IN WITNESS WHEREOF</p>
<p>the ${mortgagors.length > 1 ? 'Mortgagors have put their hands' : 'Mortgagor has put his hand'} the day and year first hereunder written.</p>
<p>WITNESSES:</p>
${witnesses.map((witness, index) => `<p class="witness-row">${index + 1}. ${field(state.witnessEntries?.length ? `witnessEntries.${index}.name` : index === 0 ? 'witnesses.witness1_name' : 'witnesses.witness2_name', witness.name)}</p>`).join('\n')}
<p class="witness-heading">SIGNATURES</p>
${mortgagorSignatureLines}
${mortgageeSignatureLines}
`;

  const previewStyles = interactive ? '.mortgage-operative-clause{position:relative}.clause-number{display:inline-block;min-width:24px}.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:6px;gap:2px}.preview-clause-actions button{min-width:44px;min-height:44px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font:600 11px Arial,sans-serif;cursor:pointer}.preview-clause-actions button:first-child{color:#047857;font-size:18px}.preview-clause-actions button:last-child{color:#b91c1c}.preview-clause-actions button:focus-visible,.preview-inserted-text:focus-visible{outline:2px solid #059669;outline-offset:2px}.preview-inserted-text{white-space:pre-wrap;outline:none}' : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simple Mortgage Deed</title><style>${MORTGAGE_DEED_CSS}${previewStyles}</style></head><body><main class="mortgage-deed-page" data-mortgage-deed-template="simple-mortgage-deed">${body}</main>${interactive ? `${scrollScript}${PREVIEW_CLAUSE_BRIDGE_SCRIPT}` : ''}</body></html>`;
}
