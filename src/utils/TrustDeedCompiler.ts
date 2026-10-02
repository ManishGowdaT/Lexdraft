import type { TrustWizardState } from '../types/trustDeedWizardTypes';
import { TRUST_DEED_CSS } from '../../shared/trustDeedStyles';
import type { PreviewClauseLayout } from '../types/previewClauses';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';

export type TrustDeedClauseLayout = PreviewClauseLayout<{ id: string; text: string }>;
export const TRUST_DEED_CLAUSE_IDS = Array.from({ length: 20 }, (_, index) => `trust-clause-${String(index + 1).padStart(2, '0')}`);
const previewControlsCss = '.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:6px;gap:2px}.preview-clause-actions button{box-sizing:border-box;min-width:44px;min-height:44px;padding:4px 7px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font:600 11px Arial,sans-serif;cursor:pointer}.preview-clause-actions button:first-child{color:#047857;font-size:18px}.preview-clause-actions button:last-child{color:#b91c1c}.preview-clause-actions button:focus-visible,.preview-inserted-text:focus-visible{outline:2px solid #059669;outline-offset:2px}.preview-inserted-text{white-space:pre-wrap;outline:none}';

export interface TrustDeedCompileIssue {
  field: 'accountingPeriod.useStandardPeriod';
  code: 'unsupported_accounting_period';
  message: string;
}

const raw = (value: unknown): string => String(value ?? '').trim();

const escapeHtml = (value: unknown): string => raw(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const field = (fieldId: string, value: unknown, className = ''): string => {
  const content = raw(value);
  const classes = ['draft-var', !content ? 'field-empty' : '', className].filter(Boolean).join(' ');
  return `<span data-field="${escapeHtml(fieldId)}" class="${classes}">${content ? escapeHtml(content) : '&nbsp;'}</span>`;
};
const amountWordsField = (fieldId: string, value: unknown): string => {
  const text = raw(value);
  return /^rupees\b/i.test(text) ? field(fieldId, text) : `Rupees ${field(fieldId, text)} only`;
};

const staticText = (value: string): string => escapeHtml(value).replace(/\r?\n/g, '<br>');

const dateParts = (value: string): { day: string; monthYear: string } | null => {
  const date = new Date(`${raw(value)}T00:00:00.000Z`);
  if (!value || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return {
    day: String(date.getUTCDate()),
    monthYear: new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date),
  };
};

const dateDayField = (state: TrustWizardState): string => {
  const parts = dateParts(state.execution.executionDate);
  return field('execution.date', parts?.day ?? state.execution.executionDate);
};

const dateMonthYearField = (state: TrustWizardState): string => {
  const parts = dateParts(state.execution.executionDate);
  return field('execution.date', parts?.monthYear ?? state.execution.executionDate);
};

const amountField = (state: TrustWizardState): string => {
  const amount = state.corpus.amountNumeric;
  const formatted = Number.isFinite(amount) && amount !== 0
    ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)
    : '';
  return field('corpus.amount_numeric', formatted);
};

const governanceField = (fieldId: string, value: number): string =>
  field(fieldId, Number.isFinite(value) && value !== 0 ? value : '');

const addressField = (value: string): string => {
  const content = raw(value);
  const classes = `draft-var${content ? '' : ' field-empty'} office-address`;
  const rendered = content
    ? content.split(/\r?\n/).map(line => escapeHtml(line)).join('<br>')
    : '&nbsp;';
  return `<span data-field="trust.office_address" class="${classes}">${rendered}</span>`;
};

const fixedSlotName = <T extends { slot: number; name: string }>(entries: T[], slot: number): string =>
  entries.find(entry => entry.slot === slot)?.name ?? '';

const authorRows = (state: TrustWizardState) => state.authors?.length
  ? state.authors
  : [state.author1, state.author2];

const trusteeRows = (state: TrustWizardState) => state.trustees
  ? state.trustees
  : ([1, 2, 3, 4, 5] as const).map(slot => ({ id: `legacy-trustee-${slot}`, name: fixedSlotName(state.trusteeSignatures, slot) }));

const witnessRows = (state: TrustWizardState) => state.witnessEntries
  ? state.witnessEntries
  : [1, 2].map(slot => ({ id: `legacy-witness-${slot}`, name: fixedSlotName(state.witnesses, slot) }));

const trusteeNameLine = (slot: number, name: string, repeated: boolean): string =>
  `<p class="signature-line"><span class="line-number">${slot}.</span>${field(repeated ? `trustees.${slot - 1}.name` : `trustee_${slot}.name_for_signature`, name)}</p>`;

const witnessNameLine = (slot: number, name: string, repeated: boolean): string =>
  `<p class="signature-line"><span class="line-number">${slot}.</span>${field(repeated ? `witnessEntries.${slot - 1}.name` : `witness_${slot}.name`, name)}</p>`;

const scrollScript = String.raw`<script>(function(){
  var ACTIVE_KEY='lexdraft_trust_deed_active_target';
  var POSITION_KEY='lexdraft_trust_deed_preview_scroll_y';
  var programmatic=false;
  var explicitTargetReceived=false;
  var restoreRequested=false;
  function report(){window.parent.postMessage({type:'lexdraft-iframe-height',height:document.documentElement.scrollHeight},'*');}
  function resolve(data){
    var node=data.targetId&&document.getElementById(data.targetId);
    if(!node&&data.fieldKey)node=Array.prototype.slice.call(document.querySelectorAll('[data-field]')).find(function(item){return item.getAttribute('data-field')===data.fieldKey;});
    if(!node&&data.section)node=Array.prototype.slice.call(document.querySelectorAll('[data-section]')).find(function(item){return item.getAttribute('data-section')===data.section;});
    if(!node&&data.targetText){var wanted=String(data.targetText).toLowerCase();node=Array.prototype.slice.call(document.querySelectorAll('.section-heading,.clause,.static-clause,.party-name,.lead,p')).find(function(item){return String(item.textContent||'').toLowerCase().indexOf(wanted)>=0;});}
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

export function getTrustDeedClauseOrder(layout?: TrustDeedClauseLayout): string[] {
  const deleted = new Set(layout?.deleted || []);
  const source = TRUST_DEED_CLAUSE_IDS.filter(id => !deleted.has(id));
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

/** Prevents the compiler from silently substituting unapproved clause text. */
export function getTrustDeedCompileIssues(state: TrustWizardState): TrustDeedCompileIssue[] {
  if (!state.accountingPeriod.useStandardPeriod) {
    return [{
      field: 'accountingPeriod.useStandardPeriod',
      code: 'unsupported_accounting_period',
      message: 'The standard accounting-period clause is the only configured wording. Select the standard period or configure a counsel-approved alternate before compiling.',
    }];
  }
  return [];
}

const opening = (state: TrustWizardState, interactive = false): string => {
const authors = authorRows(state);
const legacyAuthors = !state.authors?.length;
const authorWord = authors.length === 1 ? 'Author of the Trust' : 'Authors of the Trust';
const authorMarkup = legacyAuthors ? `<p class="party-number first-author-number">(1)</p>
<p class="party-name">${field('author_1.title', state.author1.title)} ${field('author_1.full_name', state.author1.fullName)}</p>
<p class="party-detail author-one-relation">${field('author_1.relation_type', state.author1.relationType)} ${field('author_1.relation_name', state.author1.relationName)}</p>
<p class="party-detail author-one-address">R/o.${field('author_1.address', state.author1.address, 'author-address-one')}</p>
<p class="party-number">(2)</p>
<p class="party-name">${field('author_2.title', state.author2.title)} ${field('author_2.full_name', state.author2.fullName)}</p>
<p class="party-detail">${field('author_2.relation_type', state.author2.relationType)} ${field('author_2.relation_name', state.author2.relationName)}</p>
<p class="party-detail author-two-address">R/o.${field('author_2.address', state.author2.address, 'author-address-two')} hereinafter called the Author of the Trust which expression unless repugnant to the context or meaning thereof includes their heirs, executors, and administrators, etc., whereas Authors of the Trust are possessed of and otherwise well and sufficiently entitled to the sum of</p>`
: authors.map((author, index) => {
  const root = `authors.${index}`;
  const item = (key: string, value: unknown) => field(`${root}.${key}`, value);
  const address = `<p class="party-detail${index === 0 ? ' author-one-address' : index === 1 ? ' author-two-address' : ''}">R/o.${item('address', author.address)}</p>`;
  return `<p class="party-number${index === 0 ? ' first-author-number' : ''}">(${index + 1})</p>
<p class="party-name">${item('title', author.title)} ${item('full_name', author.fullName)}</p>
<p class="party-detail${index === 0 ? ' author-one-relation' : ''}">${item('relation_type', author.relationType)} ${item('relation_name', author.relationName)}</p>
${address}`;
}).join('\n') + `<p class="party-detail">hereinafter called the ${authorWord} which expression unless repugnant to the context or meaning thereof includes their heirs, executors, and administrators, etc., whereas ${authorWord} are possessed of and otherwise well and sufficiently entitled to the sum of</p>`;
const appointmentList = state.trustees
  ? trusteeRows(state).map((trustee, index) => `${index + 1}. ${field(`trustees.${index}.name`, trustee.name)}`).join('<br>')
  : '1.<br>2.<br>3.<br>4.<br>5. etc.';
return `
${state.stampPaperSpace === 'yes' ? `<div data-field="stampPaperSpace" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${interactive ? 'SPACE FOR STAMP PAPER' : ''}</div>` : ''}
<p class="doc-title">TRUST DEED</p>
<p class="lead">THIS DEED OF TRUST made on this ${dateDayField(state)} day of ${dateMonthYearField(state)}</p>
<p class="by-label">by</p>
${authorMarkup}
<p class="recital">Rs.${amountField(state)} (${amountWordsField('corpus.amount_words', state.corpus.amountWords)}) hereinafter referred to as said property. Whereas ${legacyAuthors ? 'the Authors of the Trust' : `the ${authorWord}`} ${authors.length === 1 && !legacyAuthors ? 'desires' : 'desire'} to irrevocably endowing the said founds upon trust for public, educational, and cultural, purposes, as hereinafter expressed and contained in this presents and in pursuance of such desire ${authors.length === 1 && !legacyAuthors ? 'has' : 'have'} already transferred paid and handed over the said property to the trustees mentioned below.</p>
<p class="recital">WHEREAS it is the desire of ${legacyAuthors ? 'the Authors of the Trust' : `the ${authorWord}`} that the Corpus of the Trust may be further augmented from time to time by flow of funds and other assets including moveable and immovable and any other kind by way of Gifts, or Donations, acquisitions, allotments, grant exchange or otherwise etc.,</p>
<p class="recital">WHEREAS the following persons are appointed to be trustees for holding the said property in Trust for the purposes detailed in this Trust Deed:</p>
<p class="appointment-list">${appointmentList}</p>
<p class="section-heading">NOW THIS DEED OF TRUST WITNESSETH AS FOLLOWS:</p>
`;
};

const trustIntroClauses = (state: TrustWizardState): string => `
<p class="clause">1.NAME: The Trust hereby established shall be named as ${field('trust.name', state.trust.name)} Trust.</p>
<p class="clause">2.PLACE: Office of the Trust shall be situated at ${addressField(state.trust.officeAddress)} or at such other place in India as the Trustees may from time to time think fit.</p>
`;

const objectsClause = `3.OBJECTS: The objects for which the Trust is founded are:
(a)To establish, maintain and run Schools, Colleges, Social service centres, Industrial Training centre.
(b)To establish,Training Centre,and allied and education institutions.
(c)To establish, Cultural, and Social Institutions.
(d)To Spread for promotion of education and learning in all branches more specifically in Science and Technology.
(e)To advance Indian Culture and Literature, Service of this Country for the benefit of our Nation.
(f)To train teachers and workers in ideals and practice of the true spirit of the education and learning.
(g)To establish research and training centres for the furtherance of education/learning in it’s various fields and branches.
(h)To undertake propaganda, training and education of the masses either of its own or in co-operation with similar Agencies working for the cause of all round development of the Society.
(i)To bring, publish and sell, distribute books, periodicals, leaflets, brochures and papers and also to open and maintain libraries, reading rooms for the promotion of the objects of the Trust.
(j)To function as a Non-communal Trust and as a secular organisation.
(k)To establish centres for employment generation.
(l)To acquire and maintain the movables and immovable properties for achieving and said objects.
(m)To advance any other objects of general public utility.
(n)To confer title on eminent personality in the field of science, education, literature, etc.,
(o)To establish the colleges to impart education in the area of higher education especially the emerging field like, Electronics, Bio-technology, and other allied fields.
The trust shall be an irrevocable public educational, cultural trust for the benefit of all persons belonging to whatever community irrespective of Caste, Creed or Religion, the Trustees shall stand possessed of the said amount of corpus endowed by the Authors of the trust and such other properties (both movable and immovable) as may be acquired from time to time by the Trust, by purchase, exchange, grant, allotment, subscription, endowment, donation, contribution, or in any manner to whatsoever (all of which shall be designed as Trust properties) on the Trust herein mentioned.`;

const governanceClauses = (state: TrustWizardState): string => `
<p class="clause">4. NUMBER OF TRUSTEES:<br>The number of Trustees including the Author of the Trustees shall not be less than ${governanceField('trustees.minimum_count', state.governance.minTrustees)} and not more than ${governanceField('trustees.maximum_count', state.governance.maxTrustees)} persons. The Board of Trustees shall nominate and invite person/persons to be the other trustees for such period, as they may deem fit and proper.</p>
<p class="static-clause">${staticText(`5. TERM OF OFFICE OF THE TRUSTEES:\nThese Trustees shall hold office for such duration as may be specified by the board of trustees.\n6. PRESIDENT:\nThere shall be a president for the administration of this trust, nominated by the board of Trustees, who shall be one amongst trustees as specified in para (4) above for such period, in such manner as may be specified in this behalf.\n7. MANAGING TRUSTEE:\n(i)The day-today administration of the Trust shall be looked after by the Managing Trustee under the guidance, control and supervision of the Board of Trustees.\n(ii)The Board of Trustees shall nominate one amongst the trustees as specified in para (4) above to be the Managing Trustee, who shall hold office for such period, as may be decided by the Board of Trustees.\n(iii)The Managing Trustee shall perform all functions, discharge such duties as or specifically entrusted to him/her in writing by the Board of Trustees.\n8. VACANCIES:\nAny vacancy among the Members of the Board of Trustees may be filled by the trustees as specified in para(4) above or their successors and they shall hold office for such duration as may be specified by the Board of Trustees.\n9.TERMINATION OF OFFICE OF THE TRUSTEES:\n(a)Trustee shall cease to hold office:\ni)if he dies,\nii)if he resigns,\niii)if he is adjudged insolvent or found guilty of an offence involving moral turpitude.\niv)if he is found to have acted against the interest of the Trust.\nv)if it is unanimously decided by the Trustees specified in para(4) above that his continuation in the Office is against the interest of the Trust.\nvi)Upon expiry of the period up to which the Board of trustees have nominated the trustee.`)}</p>
<p class="section-heading">MEETING AND PROCEEDINGS OF THE TRUSTEES:</p>
<p class="clause">The Trustees shall ordinarily meet once in ${governanceField('meetings.interval_months', state.governance.meetingIntervalMonths)} months or as often as may be necessary for the satisfactory conduct of the affairs of the Trust.</p>
<p class="clause">11. NOTICE:<br>${governanceField('meetings.notice_days', state.governance.noticeDays)} days Notice shall ordinarily be given in writing for a meeting of Board of Trustees.</p>
<p class="clause">12. QUORUM:<br>The Quorum for the Meeting of the Board of Trustees shall be ${governanceField('meetings.quorum_number', state.governance.quorumNumber)} numbers quorum is required for a meeting adjourning for want of Quorum.</p>
<p class="static-clause">${staticText('A minute book shall be kept by the Managing Trustee. Minutes of entry into the office of every new trustee and of all proceedings of the meeting of the board of trustee shall be entered in the minute book and shall be signed by the President of the Meeting.')}</p>
`;

const votingAndPowers = `13. VOTING:
Decisions of the Board of Trustees may be made at a meeting or by circulation of papers to them. Normal matters of routine nature may be circulated and decision obtained. The important matters are to be decided at the meeting. All matters arising for disposal shall be decided by a majority of the Board of Trustees present at the Meeting. The President of the Board of Trustees shall have a casting vote in the event of equality of votes, in addition to his own.
14. POWERS, FUNCTIONS AND DUTIES OF THE TRUSTEES:
(a) All property of the Trust Movable or Immovable or of any other kind, shall vest in trust, the trustees shall manage the whole property and affairs of the trust and shall have all powers, duties and functions necessary proper and incidental to the promotion and carrying out of the objects of the trust.
(b) In particular and without prejudice to the generality of the foregoing the trustees shall for the purposes of this trust have the following powers, duties and functions:
(i)To acquire by Gift, Grant, Purchase, Exchange, Lease, or otherwise, lands, buildings, or other immovable properties and also any Movable Property.
(ii)To construct and maintain buildings, to alter, to demolish or improve them and equip them suitably.
(iii)To accept gifts, donations, endowment and contributions for the Trust and shall be treated as the income of the Trust.
(iv)(a) To raise loans, to receive monies, securities or other movable property on behalf of the Trust.
(b) To accept any trust, trust fund or endowment so long as the provisions of such Trust or endowment are in consonance with the objects of this Trust.
(v)To award scholarship and make donations calculated to promote the objects of the Trust.
(vi)(a) To enter into contracts, or engagements on behalf of the Trust.
(b)To consider such proposals submitted by Sub -committee appointed by this trust and allocate such funds if necessary as deemed necessary for the implementation of the programs.
(vii) To make, sign and execute all such documents instruments, as may be necessary or proper for carrying on the management of the properties and affairs of the Trust.
(viii) To invest such monies and such funds of the trust and to vary the investment as and when it may seem necessary or proper provided that such investments shall be made only upon immovable properties or upon securities as the board of trustee may deem fit, under section 20 of the Indian Trust Act, 1882.
(ix)To sell, transfer or otherwise dispose of any immovable property of the trust provided all the trustees unanimously resolve that it is in the interest of the trust to do so to sell or lease, mortgage or otherwise dispose of any movable and immovable properties of the Trust.
(x)To appoint a Committee/Committees of management for such terms and with such powers as may be specified from time to time, for carrying on the routine management of the affairs of the Trust.
(xi)To appoint such employees on such terms and conditions as the Trustees may deem fit for carrying out the work of the trust and exercise control all such employees including the power of suspension, dismissal and removal.
(xii)To delegate to the Managing Trustee or any appointed committee such powers, duties and functions as are vested in the Trustees.
(xiii) To frame Bye-Laws and such other regulations as are required for achieving its objectives.
(xiv) Out of the income of the trust property the trustee shall be entitled to spend or incur the following expenses namely
(a)All rates, taxes, cess, assessments, dues and duties if any payable to the government to any municipal or other public bodies in respect thereof or any part thereof.
(b)The premium for the insurance of the buildings or any other insurable property movable or immovable for the time being forming part of the trust property.
(c) The costs of ordinary repairs and for providing any amenities to the buildings for the time being forming part of the trust property.
(d)The cost of making such additions/alterations or improvements to or in the buildings forming part of the trust property, as the trustees shall think fit. Wages and salaries of any manager, supervisor, accountant, clerk, servant or other employees employed by the trustees in the carrying out of this trust.
(e)Cost and expenses of keeping the trust property in good condition.
(f)Cost and expenses for installing and renovating the electrical and other installations in the building for the time being forming part of the trust property.
(g)The architect’s fee and legal charges and fee payable to other professionals engaged in the course of administration of the trust.
(h)All other costs, charges and expenses of and incidental to the management and administration of the trust property in accordance with the objects and purposes hereof or which may be incidental thereto.
(i)After deducting the costs charges and expenses incurred by the trustee’s as aforesaid out of the total gross income received by them from the trust property the balance that is the net income will be utilized for the objects of the trust as decided by the board of trustees.`;

const endingClauses = (state: TrustWizardState): string => `
<p class="clause">15.BOOK ACCOUNT:<br>(i) The Board of Trustees may open such Bank Account or Accounts in any of the Banks in the name of ${field('trust.name', state.trust.name)} Trust such accounts shall be jointly operated by the President and Managing Trustee.</p>
<p class="static-clause">${staticText('(ii) The trust may open Bank Account/s in the name of institution/organisation founded by the Trust. Such Bank Accounts shall be operated by such persons as authorised by the board of trustees from time to time.')}</p>
<p class="static-clause">${staticText('16. APPLICATION OF THE PROPERTIES OF THE TRUST:\nThe properties and funds of the Trust shall be applied only for the purpose of the Trust and for the due administration of its business affairs and properties provided however that this shall not preclude payment of any remuneration or allowance or giving of residential accommodation or any perquisites to any trustee in connection with the work carried out by him/her for the purpose of the Trust.')}</p>
<p class="clause">17. ACCOUNTS:<br>The Trustees shall maintain a true and correct record of the receipts, payments incomes and expenses and transactions of the Trust. The Books of Account of the trust shall be audited by a qualified auditor or a Chartered Accountant every year i.e., commencing from <span data-field="accounting.period">${staticText('1 st April to the 31st March of next year')}</span>.</p>
<p class="static-clause">${staticText('18. DEFECTS OF PROCEDURE IMMATERIAL:\nNo act of Trustees shall be invalidated by reason only of any vacancy in the Board of Trustees or any irregularity in the proceedings of the Board of Trustees or any Committee thereof.\n19.AMENDMENTS:\nNo amendments to the Trust Deed shall be made which may prove to be repugnant to the provisions of Section 2(15), 11, 12 and 13 and 80G of the Income Tax Act, 1961 as amended from time to time.\n20. DISSOLUTION:\nIn the event of dissolution of winding up of the Trust the assets of the trust remaining on the date of dissolution shall under no circumstance be distributed among the Trustees, but the same shall transferred to other Trust, Society, Association or Institution whose objects are similar to those of this Trust.')}</p>
<p class="clause">IN WITNESS WHEREOF ${authorRows(state).length === 1 ? 'THE AUTHOR' : 'THE AUTHORS'} OF THESE AND TRUSTEES HERETO HAVE SET THERE RESPECTIVE HANDS THE DAY AND YEAR FIRST HEREIN ABOVE WRITTEN.</p>
<p class="signature-heading">WITNESSES:</p>
${witnessRows(state).map((witness, index) => witnessNameLine(index + 1, witness.name, Boolean(state.witnessEntries))).join('\n')}
<p class="signature-heading">${authorRows(state).length === 1 ? 'AUTHOR OF THE TRUST:' : 'AUTHORS OF THE TRUST:'}</p>
${authorRows(state).map((author, index) => `<p class="signature-line"><span class="line-number">${index + 1}.</span>${field(state.authors?.length ? `authors.${index}.signature_text` : `author_${index + 1}.signature_text`, author.fullName)}</p>`).join('\n')}
<p class="signature-heading">TRUSTEES:</p>
${trusteeRows(state).map((trustee, index) => trusteeNameLine(index + 1, trustee.name, Boolean(state.trustees))).join('\n')}
`;

/** Complete HTML-compiled Trust Deed. User values are escaped; source clauses remain fixed. */
export function compileTrustDeed(state: TrustWizardState, options: { interactive?: boolean; clauseLayout?: TrustDeedClauseLayout } = {}): string {
  const issues = getTrustDeedCompileIssues(state);
  if (issues.length) throw new Error(issues.map(issue => issue.message).join(' '));

  const originalBody = `${opening(state, options.interactive)}
${trustIntroClauses(state)}
<p class="static-clause">${staticText(objectsClause)}</p>
${governanceClauses(state)}
<p class="static-clause">${staticText(votingAndPowers)}</p>
${endingClauses(state)}`;

  const layout = options.clauseLayout ?? state.clauseLayout;
  const order = getTrustDeedClauseOrder(layout);
  const inserted = new Map((layout?.inserted || []).map(clause => [clause.id, clause.text]));
  const operativeStart = originalBody.indexOf('<p class="clause">1.NAME:');
  const operativeEnd = originalBody.indexOf('<p class="clause">IN WITNESS WHEREOF');
  const before = originalBody.slice(0, operativeStart);
  const after = originalBody.slice(operativeEnd);
  const operativeSource = originalBody.slice(operativeStart, operativeEnd);
  const sourceClauses = new Map<string, string>();
  const clauseParagraph = /<p class="(?:clause|static-clause)">(.*?)<\/p>/gs;
  let match: RegExpExecArray | null;
  while ((match = clauseParagraph.exec(operativeSource))) {
    // Split only at top-level clause headings. Internal lettered and roman-numbered
    // legal subparagraphs remain part of their original clause.
    const pieces = match[1].split(/<br>(?=(?:[5-9]|1[3-6]|1[89]|20)\.?\s*[A-Z])/);
    for (const piece of pieces) {
      const numbered = piece.match(/^(\d{1,2})\.\s*(.*)$/s);
      if (numbered) {
        const id = TRUST_DEED_CLAUSE_IDS[Number(numbered[1]) - 1];
        if (id) sourceClauses.set(id, numbered[2]);
      } else if (piece.includes('The Trustees shall ordinarily meet once')) {
        sourceClauses.set(TRUST_DEED_CLAUSE_IDS[9], piece);
      } else if (piece.includes('A minute book shall be kept')) {
        const quorumId = TRUST_DEED_CLAUSE_IDS[11];
        sourceClauses.set(quorumId, `${sourceClauses.get(quorumId) || ''}<br>${piece}`);
      } else if (piece.includes('(ii) The trust may open Bank Account')) {
        const accountId = TRUST_DEED_CLAUSE_IDS[14];
        sourceClauses.set(accountId, `${sourceClauses.get(accountId) || ''}<br>${piece}`);
      }
    }
  }
  const trusteeCountClause = sourceClauses.get(TRUST_DEED_CLAUSE_IDS[3]);
  if (trusteeCountClause) {
    const trusteeClauseIndex = order.indexOf(TRUST_DEED_CLAUSE_IDS[3]);
    const currentNumber = trusteeClauseIndex >= 0 ? trusteeClauseIndex + 1 : 4;
    sourceClauses.set(TRUST_DEED_CLAUSE_IDS[5], (sourceClauses.get(TRUST_DEED_CLAUSE_IDS[5]) || '').replace(/para\s*\(4\)/gi, `para (${currentNumber})`));
    sourceClauses.set(TRUST_DEED_CLAUSE_IDS[6], (sourceClauses.get(TRUST_DEED_CLAUSE_IDS[6]) || '').replace(/para\s*\(4\)/gi, `para (${currentNumber})`));
    sourceClauses.set(TRUST_DEED_CLAUSE_IDS[7], (sourceClauses.get(TRUST_DEED_CLAUSE_IDS[7]) || '').replace(/para\s*\(4\)/gi, `para (${currentNumber})`));
    sourceClauses.set(TRUST_DEED_CLAUSE_IDS[8], (sourceClauses.get(TRUST_DEED_CLAUSE_IDS[8]) || '').replace(/para\s*\(4\)/gi, `para (${currentNumber})`));
  }
  const clausesHtml = order.map((id, index) => {
    const source = sourceClauses.get(id);
    const isInserted = inserted.has(id);
    if (source === undefined && !isInserted) return '';
    const content = isInserted
      ? options.interactive
        ? `<span class="preview-inserted-text" data-control-clause="${escapeHtml(id)}" contenteditable="plaintext-only" spellcheck="true">${escapeHtml(inserted.get(id) || '')}</span>`
        : escapeHtml(inserted.get(id) || '')
      : source;
    const sectionHeading = id === TRUST_DEED_CLAUSE_IDS[9] ? '<p class="section-heading">MEETING AND PROCEEDINGS OF THE TRUSTEES:</p>' : '';
    return `${sectionHeading}<p class="clause"${options.interactive ? ` data-trust-deed-clause="${escapeHtml(id)}"` : ''}><span class="clause-number">${index + 1}.</span> ${content}${options.interactive ? renderInlineClauseControls(id) : ''}</p>`;
  }).join('\n');
  const renderedBody = `${before}${clausesHtml}${after}`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Trust Deed</title><style>${TRUST_DEED_CSS}${options.interactive ? previewControlsCss : ''}</style></head><body><div class="page" data-trust-deed-template="trust-deed">${renderedBody}</div>${options.interactive ? `${scrollScript}${PREVIEW_CLAUSE_BRIDGE_SCRIPT}` : ''}</body></html>`;
}
