import type {
  WillBeneficiary,
  WillPronounProfile,
  WillWizardState,
} from '../types/willWizardTypes';
import { WILL_CSS } from '../../shared/leaseAgreementStyles';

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

const paragraphText = (key: string, value: unknown): string =>
  field(key, value).replace(/\r\n?|\n/g, '<br>');

const SMALL_NUMBER_WORDS = [
  'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];

const TENS_WORDS: Record<number, string> = {
  20: 'Twenty', 30: 'Thirty', 40: 'Forty', 50: 'Fifty', 60: 'Sixty',
  70: 'Seventy', 80: 'Eighty', 90: 'Ninety',
};

const numberToWords = (number: number): string => {
  if (number < 20) return SMALL_NUMBER_WORDS[number];
  if (number < 100) {
    const tens = Math.floor(number / 10) * 10;
    const remainder = number % 10;
    return `${TENS_WORDS[tens]}${remainder ? ` ${numberToWords(remainder)}` : ''}`;
  }
  if (number < 1000) {
    const hundreds = Math.floor(number / 100);
    const remainder = number % 100;
    return `${numberToWords(hundreds)} Hundred${remainder ? ` ${numberToWords(remainder)}` : ''}`;
  }
  if (number < 10000) {
    const thousands = Math.floor(number / 1000);
    const remainder = number % 1000;
    return `${numberToWords(thousands)} Thousand${remainder ? ` ${numberToWords(remainder)}` : ''}`;
  }
  return String(number);
};

const dateParts = (value: string) => {
  const normalized = raw(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  const [year, month, day] = normalized.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return {
    day,
    month,
    monthName: date.toLocaleString('en-IN', { month: 'long', timeZone: 'UTC' }).toUpperCase(),
    year,
  };
};

const writtenDate = (value: string): string => {
  const parts = dateParts(value);
  if (!parts) return field('execution.date', '');
  return `<span data-field="execution.date" class="draft-var">${parts.day} day of ${parts.monthName} ${numberToWords(parts.year)}</span>`;
};

const numericDate = (value: string): string => {
  const parts = dateParts(value);
  if (!parts) return field('execution.date', '');
  return `<span data-field="execution.date" class="draft-var">${String(parts.day).padStart(2, '0')}-${String(parts.month).padStart(2, '0')}-${parts.year}</span>`;
};

const pronouns = (profile: WillPronounProfile) => {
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
    title: '', fullName: '', relationshipType: '', address: '', relationshipToTestator: '',
  };
  const guardianDetails = minor
    ? `, Since Minor, (${field(`${base}.name`, beneficiary.fullName)} represented by ${composedIdentity(identityKey, [
      { key: identityKey, value: guardian.title },
      { key: identityKey, value: guardian.fullName },
      { key: identityKey, value: guardian.relationshipType },
    ])}, Residing at ${paragraphText(`${base}.guardian.address`, guardian.address)}, ${field(`${base}.guardian.relationship_text`, guardian.relationshipToTestator)})`
    : '';

  return `<p class="beneficiary">${index + 1}. ${field(`${base}.name`, beneficiary.fullName)}, ${field(`${base}.relation_line`, beneficiary.relationshipLine)} Aged about ${field(`${base}.age_years`, beneficiary.ageYears)} years${guardianDetails}</p>`;
};

/**
 * Deterministically compiles the typed Will state to a self-contained HTML
 * document. This is the HTML direction in the pasted plan; it is not the
 * immutable PDF-master/coordinate-fill implementation in the Will spec.
 */
export function compileWill(state: WillWizardState): string {
  const testatorIdentity = composedIdentity('testator.identity_line', [
    { key: 'testator.title', value: state.testator.title },
    { key: 'testator.fullName', value: state.testator.fullName },
    { key: 'testator.relationshipType', value: state.testator.relationshipType },
    { key: 'testator.relationshipName', value: state.testator.relationshipName },
  ]);
  const pronoun = pronouns(state.testator.pronounProfile);
  const hasMinor = state.beneficiaries.some((beneficiary) => beneficiary.isMinor);
  const guardianRecital = hasMinor && raw(state.recitals.guardianAppointment)
    ? `<p class="recital"><span class="will-fixed">WHEREAS </span>${paragraphText('recitals.guardianAppointment', state.recitals.guardianAppointment)}</p>`
    : '';

  return `<!doctype html>
<html lang="en" data-will-template="will">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Will</title>
<style>${WILL_CSS}</style>
</head>
<body>
<main class="will-document" data-will-template="will">
  <h1 class="will-title">WILL</h1>
  <p class="will-paragraph">THIS DEED OF LAST WILL and TESTAMENT made and executed on this ${writtenDate(state.execution.date)} ( ${numericDate(state.execution.date)}) at ${field('execution.place', state.execution.place)}.</p>
  <p class="will-paragraph">I ${testatorIdentity}, Aged about ${field('testator.ageYears', state.testator.ageYears)} years Residing at ${paragraphText('testator.address', state.testator.address)}, declare that, this is to be my last will and testament. This &#96;will&#96; come into effect only after my death.</p>
  <p class="will-paragraph">I do hereby execute this &#96;Will&#96; in favour of :</p>
  ${state.beneficiaries.map(beneficiaryBlock).join('\n  ')}
  <p class="recital"><span class="will-fixed">WHEREAS, </span>${paragraphText('recitals.childBackground', state.recitals.childBackground)}</p>
  ${guardianRecital}
  <p class="recital"><span class="will-fixed">WHEREAS, </span>${paragraphText('recitals.propertyAcquisition', state.recitals.propertyAcquisition)}</p>
  <p class="recital"><span class="will-fixed">WHEREAS, I am the absolute and exclusive owner of the schedule property. Except me, no other persons have any claim, right in the schedule property.</span></p>
  <p class="recital"><span class="will-fixed">It is my wish and volition that the schedule property to be owned and enjoyed in whatever manner convenient to </span>${paragraphText('recitals.childEnjoyment', state.recitals.childEnjoyment)}<span class="will-fixed">.</span></p>
  <p class="recital"><span class="will-fixed">WHEREAS I am executing this will when I am in sound disposing state of mind out of my own free will and volition without anybodies force.</span></p>
  <p class="recital"><span class="will-fixed">WHEREAS During my lifetime I am entitle to enjoy the schedule property in a manner convenient to me.</span></p>
  <p class="recital"><span class="will-fixed">WHEREAS I have taken a voluntary decision to bequeath the schedule property due to my ill-health and uncertainty of my life.</span></p>
  <p class="recital"><span class="will-fixed">WHEREAS This will come in to effect only after my death.</span></p>
  <h2 class="section-heading">SCHEDULE</h2>
  <p class="schedule-description">${paragraphText('schedule.propertyDescription', state.schedule.propertyDescription)}</p>
  <p class="boundary"><span class="will-fixed">East by : </span>${field('schedule.boundaryEast', state.schedule.boundaryEast)},</p>
  <p class="boundary"><span class="will-fixed">West by : </span>${field('schedule.boundaryWest', state.schedule.boundaryWest)},</p>
  <p class="boundary"><span class="will-fixed">North by : </span>${field('schedule.boundaryNorth', state.schedule.boundaryNorth)}</p>
  <p class="boundary"><span class="will-fixed">South by : </span>${field('schedule.boundarySouth', state.schedule.boundarySouth)},</p>
  <p class="will-paragraph">I do here by execute this &#96;Will&#96; with free consent, love and affection when I am in sound disposing state of mind. I do hereby declare that I am the absolute owner of the property and I am bequeathing the schedule property with my free will and volition.</p>
  <h2 class="section-heading">TESTATOR</h2>
  <p class="attestation">Signed by the above named Testator as ${field('derived.testator_pronoun_1', pronoun)} last will and testament in our presence, all being present at the same time and thereafter at ${field('derived.testator_pronoun_2', pronoun)} request and in ${field('derived.testator_pronoun_3', pronoun)} presence and in the presence of each other I have subscribed my respective signature, the contents of this Will is also explained to the testator in Kannada. And after understanding contents of the Will I signed this Will in the presence of following witnesses.</p>
  <h2 class="section-heading">ATTESTING WITNESSES</h2>
  <p class="witness-name">1. ${field('witnesses.witness1Name', state.witnesses.witness1Name)}</p>
  <p class="witness-name">2. ${field('witnesses.witness2Name', state.witnesses.witness2Name)}</p>
</main>
</body>
</html>`;
}
