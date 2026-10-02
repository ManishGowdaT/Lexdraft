import type {
  WillBeneficiary,
  WillPronounProfile,
  WillWizardState,
} from '../types/willWizardTypes';
import { WILL_CSS } from '../../shared/leaseAgreementStyles';
import type { PreviewClauseLayout } from '../types/previewClauses';
import { PREVIEW_CLAUSE_BRIDGE_SCRIPT, renderInlineClauseControls } from './previewClauseBridge';
import { formatLongLegalDate } from '../../shared/legalDate';

export type WillClauseLayout = PreviewClauseLayout<{ id: string; text: string }>;
export const WILL_CLAUSE_IDS = [
  'will-recital-child-background', 'will-recital-guardian', 'will-recital-property-acquisition',
  'will-recital-ownership', 'will-recital-enjoyment', 'will-recital-sound-mind',
  'will-recital-lifetime-enjoyment', 'will-recital-bequest-reason', 'will-recital-effect-after-death',
  'will-testator-declaration',
] as const;
const previewControlsCss = '.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}.preview-clause-actions{display:inline-flex;vertical-align:middle;margin-left:6px;gap:2px;font-family:Arial,sans-serif}.preview-clause-actions button{box-sizing:border-box;min-width:44px;min-height:44px;padding:4px 7px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font:600 11px Arial,sans-serif;cursor:pointer}.preview-clause-actions button:first-child{color:#047857;font-size:18px}.preview-clause-actions button:last-child{color:#b91c1c}.preview-clause-actions button:focus-visible,.preview-inserted-text:focus-visible{outline:2px solid #059669;outline-offset:2px}.preview-inserted-text{white-space:pre-wrap;outline:none}';

export function getWillClauseOrder(layout?: WillClauseLayout): string[] {
  const deleted = new Set(layout?.deleted || []);
  const source = WILL_CLAUSE_IDS.filter(id => !deleted.has(id));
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

const raw = (value: unknown): string => String(value ?? '').trim();

const escapeHtml = (value: unknown): string => raw(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const field = (key: string, value: unknown): string => {
  const content = raw(value);
  return `<span data-field="${escapeHtml(key)}" class="draft-var${content ? '' : ' field-empty'}">${content ? escapeHtml(content) : '&nbsp;'}</span>`;
};

const scrollScript = String.raw`<script>(function(){
  var programmatic=false;
  var scrollTimer;
  function findField(key){return Array.prototype.slice.call(document.querySelectorAll('[data-field]')).find(function(item){return item.getAttribute('data-field')===key;});}
  function findText(text){
    if(!text)return null;
    var needle=String(text).toLowerCase();
    return Array.prototype.slice.call(document.querySelectorAll('.will-paragraph,.beneficiary,.recital,.schedule-description,.boundary,.witness-name,.section-heading'))
      .find(function(item){return String(item.textContent||'').toLowerCase().indexOf(needle)>=0;})||null;
  }
  function scrollTarget(data){
    var node=data.fieldKey&&findField(data.fieldKey);
    if(!node)node=findText(data.targetText);
    if(!node)return;
    document.querySelectorAll('.field-active').forEach(function(item){item.classList.remove('field-active');});
    if(data.flash!==false){node.classList.add('field-active');setTimeout(function(){node.classList.remove('field-active');},1200);}
    programmatic=true;
    try{node.scrollIntoView({behavior:data.smooth===false?'auto':'smooth',block:'center',inline:'nearest'});}catch(e){node.scrollIntoView();}
    clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){programmatic=false;},500);
  }
  window.addEventListener('message',function(event){
    var data=event&&event.data;if(event.source!==window.parent||!data)return;
    if(data.type==='lexdraft-scroll-to')scrollTarget(data);
    else if(data.type==='lexdraft-restore-scroll'){
      programmatic=true;window.scrollTo(0,Number(data.scrollY)||0);clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){programmatic=false;},500);
    }
  });
  window.addEventListener('scroll',function(){
    if(programmatic)return;
    window.parent.postMessage({type:'lexdraft-preview-scroll-position',scrollY:window.scrollY||window.pageYOffset||0},'*');
  },{passive:true});
})();</script>`;

const paragraphText = (key: string, value: unknown): string =>
  field(key, value).replace(/\r\n?|\n/g, '<br>');

const writtenDate = (value: string): string => field('execution.date', formatLongLegalDate(value));

const pronouns = (profile: WillPronounProfile, title: string) => {
  const normalizedTitle = raw(title).toLowerCase();
  if (['sri.', 'mr.'].includes(normalizedTitle)) return 'his';
  if (['smt.', 'mrs.', 'ms.'].includes(normalizedTitle)) return 'her';
  if (profile === 'female') return 'her';
  if (profile === 'male') return 'his';
  return '';
};

const composedIdentity = (
  prefix: string,
  parts: Array<{ key: string; value: string }>,
): string => {
  const present = parts.filter(({ value }) => raw(value));
  if (!present.length) return field(prefix, '');
  return present.map(({ key, value }) => field(key, value)).join(' ');
};

const beneficiaryBlock = (beneficiary: WillBeneficiary, index: number): string => {
  // Preserve the field map's semantic IDs for its indexed first occurrence;
  // later indexes are the repeater extension proposed by the pasted plan.
  const base = `beneficiary.${index}`;
  const identityKey = `${base}.guardian.identity_line`;
  const minor = beneficiary.isMinor;
  const guardian = beneficiary.guardian ?? {
    title: '', fullName: '', relationshipType: '', relationshipName: '', address: '', relationshipToTestator: '',
  };
  const guardianDetails = minor
    ? `, Since Minor, (${field(`${base}.name`, beneficiary.fullName)} represented by ${composedIdentity(identityKey, [
      { key: identityKey, value: guardian.title },
      { key: identityKey, value: guardian.fullName },
      { key: identityKey, value: guardian.relationshipType },
      { key: identityKey, value: guardian.relationshipName },
    ])}, Residing at ${paragraphText(`${base}.guardian.address`, guardian.address)}, ${field(`${base}.guardian.relationship_text`, guardian.relationshipToTestator)})`
    : '';

  return `<p class="beneficiary">${index + 1}. ${field(`${base}.name`, beneficiary.fullName)}, ${field(`${base}.relation_line`, beneficiary.relationshipLine)} Aged about ${field(`${base}.age_years`, beneficiary.ageYears)} years${guardianDetails}</p>`;
};

const willWitnessRows = (state: WillWizardState) => state.witnessEntries?.length
  ? state.witnessEntries
  : [
    { id: 'legacy-witness-1', name: state.witnesses.witness1Name },
    { id: 'legacy-witness-2', name: state.witnesses.witness2Name },
  ];

/**
 * Deterministically compiles the typed Will state to a self-contained HTML
 * document. This is the HTML direction in the pasted plan; it is not the
 * immutable PDF-master/coordinate-fill implementation in the Will spec.
 */
export function compileWill(state: WillWizardState, options: { interactive?: boolean; clauseLayout?: WillClauseLayout } = {}): string {
  const testatorIdentity = composedIdentity('testator.identity_line', [
    { key: 'testator.title', value: state.testator.title },
    { key: 'testator.fullName', value: state.testator.fullName },
    { key: 'testator.relationshipType', value: state.testator.relationshipType },
    { key: 'testator.relationshipName', value: state.testator.relationshipName },
  ]);
  const pronoun = pronouns(state.testator.pronounProfile, state.testator.title);
  const hasMinor = state.beneficiaries.some((beneficiary) => beneficiary.isMinor);
  const witnessRows = willWitnessRows(state);
  const guardianRecital = hasMinor && raw(state.recitals.guardianAppointment)
    ? `<span class="will-fixed">WHEREAS </span>${paragraphText('recitals.guardianAppointment', state.recitals.guardianAppointment)}`
    : null;

  const sources = new Map<string, string>([
    [WILL_CLAUSE_IDS[0], `<span class="will-fixed">WHEREAS, </span>${paragraphText('recitals.childBackground', state.recitals.childBackground)}`],
    [WILL_CLAUSE_IDS[1], guardianRecital || ''],
    [WILL_CLAUSE_IDS[2], `<span class="will-fixed">WHEREAS, </span>${paragraphText('recitals.propertyAcquisition', state.recitals.propertyAcquisition)}`],
    [WILL_CLAUSE_IDS[3], '<span class="will-fixed">WHEREAS, I am the absolute and exclusive owner of the schedule property. Except me, no other persons have any claim, right in the schedule property.</span>'],
    [WILL_CLAUSE_IDS[4], `<span class="will-fixed">It is my wish and volition that the schedule property to be owned and enjoyed in whatever manner convenient to </span>${paragraphText('recitals.childEnjoyment', state.recitals.childEnjoyment)}<span class="will-fixed">.</span>`],
    [WILL_CLAUSE_IDS[5], '<span class="will-fixed">WHEREAS I am executing this will when I am in sound disposing state of mind out of my own free will and volition without anybodies force.</span>'],
    [WILL_CLAUSE_IDS[6], '<span class="will-fixed">WHEREAS During my lifetime I am entitle to enjoy the schedule property in a manner convenient to me.</span>'],
    [WILL_CLAUSE_IDS[7], '<span class="will-fixed">WHEREAS I have taken a voluntary decision to bequeath the schedule property due to my ill-health and uncertainty of my life.</span>'],
    [WILL_CLAUSE_IDS[8], '<span class="will-fixed">WHEREAS This will come in to effect only after my death.</span>'],
    [WILL_CLAUSE_IDS[9], 'I do here by execute this &#96;Will&#96; with free consent, love and affection when I am in sound disposing state of mind. I do hereby declare that I am the absolute owner of the property and I am bequeathing the schedule property with my free will and volition.'],
  ]);
  const clauseLayout = options.clauseLayout ?? state.clauseLayout;
  const inserted = new Map((clauseLayout?.inserted || []).map(clause => [clause.id, clause.text]));
  const order = getWillClauseOrder(clauseLayout);
  const visibleOrder = order.filter(id => inserted.has(id) || Boolean(sources.get(id)));
  const finalClauseIndex = visibleOrder.indexOf(WILL_CLAUSE_IDS[9]);
  const recitalOrder = finalClauseIndex < 0 ? visibleOrder : visibleOrder.slice(0, finalClauseIndex);
  const dispositionOrder = finalClauseIndex < 0 ? [] : visibleOrder.slice(finalClauseIndex);
  const renderClause = (id: string, number: number): string => {
    const source = sources.get(id);
    const isInserted = inserted.has(id);
    const content = isInserted
      ? options.interactive
        ? `<span class="preview-inserted-text" data-control-clause="${escapeHtml(id)}" contenteditable="plaintext-only" spellcheck="true">${escapeHtml(inserted.get(id) || '')}</span>`
        : escapeHtml(inserted.get(id) || '')
      : source;
    const previewId = options.interactive ? ` data-will-clause="${escapeHtml(id)}"` : '';
    const actions = options.interactive ? renderInlineClauseControls(id) : '';
    return `<p class="recital will-clause"${previewId}><span class="clause-number">${number}.</span> ${content}${actions}</p>`;
  };
  const recitalHtml = recitalOrder.map((id, index) => renderClause(id, index + 1)).join('\n  ');
  const dispositionHtml = dispositionOrder.map((id, index) => renderClause(id, index + 1)).join('\n  ');
  const isInteractive = options.interactive === true;

  return `<!doctype html>
<html lang="en" data-will-template="will">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Will</title>
<style>${WILL_CSS}${isInteractive ? previewControlsCss : ''}</style>
</head>
<body>
<main class="will-document" data-will-template="will">
  ${state.witnesses.stampPaperSpace === 'yes' ? `<div data-field="witnesses.stampPaperSpace" class="stamp-paper-space" role="note" aria-label="Space for stamp paper">${isInteractive ? 'SPACE FOR STAMP PAPER' : ''}</div>` : ''}
  <h1 class="will-title">WILL</h1>
  <p class="will-paragraph">THIS DEED OF LAST WILL and TESTAMENT made and executed on this ${writtenDate(state.execution.date)} at ${field('execution.place', state.execution.place)}.</p>
  <p class="will-paragraph">I ${testatorIdentity}, Aged about ${field('testator.ageYears', state.testator.ageYears)} years Residing at ${paragraphText('testator.address', state.testator.address)}, declare that, this is to be my last will and testament. This &#96;will&#96; come into effect only after my death.</p>
  <p class="will-paragraph">I do hereby execute this &#96;Will&#96; in favour of :</p>
  ${state.beneficiaries.map(beneficiaryBlock).join('\n  ')}
  ${recitalHtml}
  <h2 class="section-heading">SCHEDULE</h2>
  <p class="schedule-description">${paragraphText('schedule.propertyDescription', state.schedule.propertyDescription)}</p>
  <p class="boundary"><span class="will-fixed">East by : </span>${field('schedule.boundaryEast', state.schedule.boundaryEast)},</p>
  <p class="boundary"><span class="will-fixed">West by : </span>${field('schedule.boundaryWest', state.schedule.boundaryWest)},</p>
  <p class="boundary"><span class="will-fixed">North by : </span>${field('schedule.boundaryNorth', state.schedule.boundaryNorth)}</p>
  <p class="boundary"><span class="will-fixed">South by : </span>${field('schedule.boundarySouth', state.schedule.boundarySouth)},</p>
  ${dispositionHtml}
  <h2 class="section-heading">TESTATOR</h2>
  <p class="attestation">Signed by the above named Testator as ${field('derived.testator_pronoun_1', pronoun)} last will and testament in our presence, all being present at the same time and thereafter at ${field('derived.testator_pronoun_2', pronoun)} request and in ${field('derived.testator_pronoun_3', pronoun)} presence and in the presence of each other I have subscribed my respective signature, the contents of this Will is also explained to the testator in Kannada. And after understanding contents of the Will I signed this Will in the presence of following witnesses.</p>
  <h2 class="section-heading">ATTESTING WITNESSES</h2>
  ${witnessRows.map((witness, index) => `<p class="witness-name">${index + 1}. ${field(state.witnessEntries?.length ? `witnessEntries.${index}.name` : index === 0 ? 'witnesses.witness1Name' : 'witnesses.witness2Name', witness.name)}</p>`).join('\n  ')}
</main>
${isInteractive ? `${scrollScript}${PREVIEW_CLAUSE_BRIDGE_SCRIPT}` : ''}
</body>
</html>`;
}
