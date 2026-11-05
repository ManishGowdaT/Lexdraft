import { validateInputValue } from '../../../../shared/clientIntake/mapping';
import type { AgreementKey, IntakeField } from '../../../../shared/clientIntake/types';
import { getPartyRegistration, isRegisteredPartyField } from '../../../../shared/documentAutofill/registry';
import type { ExtractedDocument } from './documentExtractionPipeline.service';
import { identityDocumentBlocks } from './identityDocumentFacts.service';

export type IntakeFieldPath = (string | number)[];
export interface IntakeExtractionSuggestion {
  path: IntakeFieldPath;
  fieldId: string;
  label: string;
  value: string | number | boolean;
  sourceExcerpt: string;
  source: { kind: 'line'; line: number };
  extractionMethod: ExtractedDocument['method'];
  confidence: number;
  partyTarget?: { scopeId: string; instanceId: string };
}
/** Supplied only by trusted server context after checking current wizard rows and user confirmation. */
export interface ConfirmedPartyMappingTarget {
  agreement: AgreementKey;
  scopeId: string;
  instanceId: string;
  authorizedTemplate: true;
  partyConfirmed: true;
  availableInstanceIds: ReadonlySet<string>;
}
export interface PartyMappingResult {
  suggestions: IntakeExtractionSuggestion[];
  withheldPartyFieldCount: number;
}

function normalize(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
}
function coerce(field: IntakeField, raw: string, locale?: 'en-IN'): string | number | boolean | undefined {
  const value = raw.trim().replace(/^['“”]+|['“”]+$/g, '').trim();
  if (!value || value.length > Math.min(field.constraints.maxLength ?? 2000, 2000)) return undefined;
  if (field.control === 'boolean') {
    if (/^(yes|true|1)$/i.test(value)) return true;
    if (/^(no|false|0)$/i.test(value)) return false;
    return undefined;
  }
  if (field.control === 'number' || field.control === 'currency') {
    const cleaned = value.replace(/[₹,$€£\s]/g, '').replace(/,/g, '');
    if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return undefined;
    const number = Number(cleaned);
    return Number.isFinite(number) ? number : undefined;
  }
  if (field.control === 'select') {
    const option = field.options.find(item => normalize(item.value) === normalize(value) || normalize(item.label) === normalize(value));
    return option?.value;
  }
  if (field.control === 'date') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    if (locale === 'en-IN') {
      const match = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(value);
      if (match) return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    }
    return undefined;
  }
  return field.control === 'text' || field.control === 'multiline' ? value : undefined;
}

function flatten(fields: IntakeField[], prefix: IntakeFieldPath = [], labels: string[] = [], insideRepeater = false): Array<{ field: IntakeField; path: IntakeFieldPath; label: string; insideRepeater: boolean }> {
  const result: Array<{ field: IntakeField; path: IntakeFieldPath; label: string; insideRepeater: boolean }> = [];
  for (const field of fields) {
    const path = [...prefix, field.id];
    const label = [...labels, field.label].join(' / ');
    if (field.control === 'group' || field.control === 'repeater') result.push(...flatten(field.children, path, [...labels, field.label], insideRepeater || field.control === 'repeater'));
    else result.push({ field, path, label, insideRepeater });
  }
  return result;
}

function exactLabelMatches(line: string, candidates: Array<{ field: IntakeField; path: IntakeFieldPath; label: string; insideRepeater: boolean }>) {
  const separator = line.search(/[:=\u2013\u2014]/);
  if (separator < 1) return [];
  const left = normalize(line.slice(0, separator));
  if (!left) return [];
  return candidates.filter(candidate => left === normalize(candidate.field.label) || left === normalize(candidate.label));
}

const IDENTITY_SOURCE_LABELS: Readonly<Record<string, string>> = {
  name: 'person-name', 'full name': 'person-name', 'name as per aadhaar': 'person-name', 'name as per pan': 'person-name',
  'cardholder name': 'person-name', 'holder name': 'person-name', 'applicant name': 'person-name',
  'customer name': 'person-name', 'consumer name': 'person-name', 'name of applicant': 'person-name',
  address: 'postal-address', 'full address': 'postal-address', 'residential address': 'postal-address',
  'permanent address': 'postal-address', 'current address': 'postal-address', 'address as per aadhaar': 'postal-address',
  'postal address': 'postal-address', 'correspondence address': 'postal-address',
  dob: 'date-of-birth', 'date of birth': 'date-of-birth', 'birth date': 'date-of-birth',
  gender: 'gender', sex: 'gender',
  pan: 'pan-number', 'pan number': 'pan-number', 'permanent account number': 'pan-number',
  aadhaar: 'aadhaar-number', 'aadhaar number': 'aadhaar-number', 'aadhaar no': 'aadhaar-number',
  uid: 'aadhaar-number', 'uid number': 'aadhaar-number', 'unique identification number': 'aadhaar-number',
  'year of birth': 'year-of-birth',
  'father s name': 'father-name', 'father name': 'father-name',
  'mother s name': 'mother-name', 'mother name': 'mother-name',
  'relative s name': 'relative-name', 'relative name': 'relative-name',
  'relation name': 'relative-name', 'relation type': 'relation-type',
  'passport number': 'passport-number', 'passport no': 'passport-number',
  'driving licence number': 'licence-number', 'driving license number': 'licence-number',
  'licence no': 'licence-number', 'license no': 'licence-number', 'dl no': 'licence-number',
  'voter id': 'voter-number', 'epic number': 'voter-number', 'epic no': 'voter-number',
  'mobile number': 'phone-number', 'phone number': 'phone-number', mobile: 'phone-number', phone: 'phone-number',
  email: 'email', 'email address': 'email', 'e mail': 'email',
};

const IDENTITY_FIELD_LABELS: Readonly<Record<string, readonly string[]>> = {
  'person-name': ['full name', 'full legal name', 'name', 'party name', 'name of party', 'applicant name', 'cardholder name', 'holder name'],
  'postal-address': ['address', 'full address', 'full residential address', 'residential address', 'permanent address', 'current address'],
  'date-of-birth': ['date of birth', 'dob', 'birth date'],
  gender: ['gender', 'sex'],
  'pan-number': ['pan', 'pan number', 'permanent account number'],
  'aadhaar-number': ['aadhaar', 'aadhaar number', 'aadhaar no', 'uid', 'uid number', 'unique identification number'],
  'year-of-birth': ['year of birth'],
  'father-name': ['father name', 'father s name'],
  'mother-name': ['mother name', 'mother s name'],
  'relative-name': ['relative name', 'relative s name', 'relation name'],
  'relation-type': ['relation type', 'relationship type'],
  'passport-number': ['passport number', 'passport no'],
  'licence-number': ['driving licence number', 'driving license number', 'licence number', 'license number'],
  'voter-number': ['voter id', 'voter id number', 'epic number'],
  'phone-number': ['mobile', 'mobile number', 'phone', 'phone number', 'contact number'],
  email: ['email', 'email address', 'e mail'],
};
const IDENTITY_STATE_LEAVES: Readonly<Record<string, readonly string[]>> = {
  'person-name': ['name', 'fullName', 'full_name'],
  'postal-address': ['address'],
  'date-of-birth': ['dateOfBirth', 'date_of_birth', 'birthDate', 'birth_date', 'dob'],
  'phone-number': ['mobile', 'phone', 'phoneNumber', 'mobileNumber'],
  email: ['email'],
  'relative-name': ['relationName', 'relativeName', 'relative_name', 'relation_name'],
  'relation-type': ['relationType', 'relation_type'],
  'father-name': ['fatherName', 'father_name', 'relationName', 'relativeName', 'relative_name', 'relation_name'],
  'mother-name': ['motherName', 'mother_name', 'relationName', 'relativeName', 'relative_name', 'relation_name'],
};

/** Match standard identity-document labels only to an unambiguous same-purpose agreement field. */
function identityLabelMatches(line: string, candidates: Array<{ field: IntakeField; path: IntakeFieldPath; label: string; insideRepeater: boolean }>) {
  const separator = line.search(/[:=\u2013\u2014]/);
  if (separator < 1) return [];
  const sourceLabel = normalize(line.slice(0, separator));
  const semantic = IDENTITY_SOURCE_LABELS[sourceLabel];
  if (!semantic) return [];
  const acceptedLabels = new Set(IDENTITY_FIELD_LABELS[semantic] ?? []);
  return candidates.filter(candidate => acceptedLabels.has(normalize(candidate.field.label))
    || IDENTITY_STATE_LEAVES[semantic]?.includes(candidate.field.mapping.statePath.split('.').at(-1)!));
}

/** Resolve only known metadata labels; Word tables and OCR often split a label from its value. */
function splitLabelBlocks(document: ExtractedDocument, candidates: ReturnType<typeof flatten>, allowIdentityAliases: boolean) {
  const result: Array<{ text: string; sourceExcerpt: string; source: ExtractedDocument['blocks'][number]['source']; identityFact: boolean }> = [];
  const matches = (label: string) => exactLabelMatches(`${label}: value`, candidates).length
    || allowIdentityAliases && identityLabelMatches(`${label}: value`, candidates).length;
  const blocks = document.blocks.slice(0, 5000);
  for (let index = 0; index < blocks.length - 1; index += 1) {
    const label = blocks[index].text.trim().replace(/[:=\u2013\u2014]\s*$/, '').trim();
    const next = blocks[index + 1].text.trim();
    if (!label || /[:=\u2013\u2014]/.test(label) || !matches(label) || !next || matches(next.replace(/:\s*$/, ''))
      || /^[^:]{1,120}:\s*\S/.test(next)) continue;
    result.push({ text: `${label}: ${next}`, source: blocks[index].source,
      sourceExcerpt: `${blocks[index].text}\n${next}`.slice(0, 240), identityFact: true });
  }
  return result;
}

/** Deterministic field-ID candidate mapping. It never mutates answers or infers a repeater index. */
export function mapDocumentCandidates(input: {
  fields: IntakeField[];
  document: ExtractedDocument;
  answers: Record<string, unknown>;
  agreement?: AgreementKey;
  locale?: 'en-IN';
  partyTarget?: ConfirmedPartyMappingTarget;
}): PartyMappingResult {
  const target = input.partyTarget;
  const targetScope = target ? getPartyRegistration(target.agreement)?.scopes.find(scope => scope.id === target.scopeId) : undefined;
  const targetIsValid = Boolean(target && target.authorizedTemplate && target.partyConfirmed && targetScope
    && (!targetScope.unsupportedReason || targetScope.staffSupported) && target.availableInstanceIds.has(target.instanceId)
    && (!targetScope.containerFieldId || targetScope.rowIdentityPath));
  const flat = flatten(input.fields);
  const partyField = (item: typeof flat[number]) => item.insideRepeater || isRegisteredPartyField(item.field, input.agreement ?? target?.agreement);
  const partyStatePrefix = targetIsValid
    ? `${targetScope!.statePath}${targetScope!.cardinality === 'repeatable' ? '.*.' : '.'}` : '';
  const available = flat.filter(item => !item.field.condition && !item.field.dependencies.length && (targetIsValid
    ? partyField(item) && item.field.mapping.statePath.startsWith(partyStatePrefix)
    : !partyField(item)));
  const eligibleIds = new Set(available.map(item => item.field.id));
  const counts = new Map<string, number>();
  for (const item of available) counts.set(normalize(item.field.label), (counts.get(normalize(item.field.label)) ?? 0) + 1);
  const suggestions: IntakeExtractionSuggestion[] = [];
  const identityFacts = targetIsValid ? identityDocumentBlocks(input.document) : [];
  const splitLabels = splitLabelBlocks(input.document, available, targetIsValid);
  const structuredLines = new Set(identityFacts.map(block => block.source.line));
  for (const block of splitLabels) structuredLines.add(block.source.line);
  const sourceBlocks = input.document.blocks.slice(0, 5000).filter(block => !structuredLines.has(block.source.line))
    .map(block => ({ ...block, sourceExcerpt: block.text, identityFact: false }))
    .concat(identityFacts.map(block => ({ ...block, identityFact: true })))
    .concat(splitLabels.filter(block => !identityFacts.some(fact => fact.source.line === block.source.line)));
  for (const block of sourceBlocks) {
    const exactMatches = exactLabelMatches(block.text, available);
    const matches = exactMatches.length ? exactMatches : targetIsValid ? identityLabelMatches(block.text, available) : [];
    if (matches.length !== 1) continue;
    const match = matches[0];
    // Even equal short labels are ambiguous; section-qualified exact labels are accepted.
    const left = normalize(block.text.slice(0, block.text.search(/[:=\u2013\u2014]/)));
    if (exactMatches.length && counts.get(normalize(match.field.label))! > 1 && left !== normalize(match.label)) continue;
    if (!eligibleIds.has(match.field.id) || match.field.owner !== 'client' || !match.field.publishable
      || match.field.control === 'readonly' || match.field.control === 'group' || match.field.control === 'repeater') continue;
    const separator = block.text.search(/[:=\u2013\u2014]/);
    const raw = block.text.slice(separator + 1).trim();
    const value = coerce(match.field, raw, input.locale);
    if (value === undefined || validateInputValue(match.field, value).length) continue;
    const scoped = partyField(match);
    const partyPrefix = scoped && targetScope?.containerFieldId ? [targetScope.containerFieldId] : [];
    suggestions.push({
      path: [...partyPrefix, ...match.path], fieldId: match.field.id, label: match.label, value,
      sourceExcerpt: block.sourceExcerpt.slice(0, 240), source: block.source, extractionMethod: input.document.method,
      confidence: exactMatches.length && !block.identityFact
        ? (input.document.method === 'image-ocr' || input.document.method === 'pdf-ocr' ? 0.68 : input.document.method === 'pdf-mixed' ? 0.8 : 0.92)
        : 0.62,
      ...(scoped && targetIsValid ? { partyTarget: { scopeId: target!.scopeId, instanceId: target!.instanceId } } : {}),
    });
  }
  if (targetIsValid && target!.agreement === 'release') {
    const ages = available.filter(item => item.field.mapping.statePath === `${partyStatePrefix}age`
      && item.field.owner === 'client' && item.field.publishable);
    const dates = identityFacts.filter(block => block.text.startsWith('Date of birth: '));
    const birth = dates[0]?.text.slice('Date of birth: '.length);
    if (ages.length === 1 && birth && dates.every(block => block.text === dates[0].text)) {
      const parsed = new Date(`${birth}T00:00:00Z`);
      const today = new Date().toISOString().slice(0, 10);
      if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === birth && birth <= today) {
        const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4))
          - Number(today.slice(5) < birth.slice(5));
        const match = ages[0];
        const value = coerce(match.field, String(years));
        if (years <= 120 && value !== undefined && !validateInputValue(match.field, value).length) {
          suggestions.push({ path: [targetScope!.containerFieldId!, ...match.path], fieldId: match.field.id,
            label: match.label, value, sourceExcerpt: `Age as of ${today}, calculated from PAN date of birth.`,
            source: dates[0].source, extractionMethod: input.document.method, confidence: 0.62,
            partyTarget: { scopeId: target!.scopeId, instanceId: target!.instanceId } });
        }
      }
    }
  }
  const unique = new Map<string, IntakeExtractionSuggestion>();
  const conflicts = new Set<string>();
  for (const suggestion of suggestions) {
    if (conflicts.has(suggestion.fieldId)) continue;
    const previous = unique.get(suggestion.fieldId);
    if (!previous) { unique.set(suggestion.fieldId, suggestion); continue; }
    const sameValue = typeof previous.value === typeof suggestion.value && String(previous.value).replace(/\s+/g, ' ').trim().toLowerCase()
      === String(suggestion.value).replace(/\s+/g, ' ').trim().toLowerCase();
    if (!sameValue) { unique.delete(suggestion.fieldId); conflicts.add(suggestion.fieldId); }
    else if (suggestion.confidence > previous.confidence) unique.set(suggestion.fieldId, suggestion);
  }
  const withheldPartyFieldCount = flat.filter(item => partyField(item) && !targetIsValid).length;
  // Native PDF text is authoritative when present. OCR supplements missing
  // values instead of causing correct native values to conflict with OCR typos.
  if (input.document.supplementalText) {
    const { supplementalText, ...document } = input.document;
    const supplemental = mapDocumentCandidates({ ...input, document: { ...document, text: supplementalText,
      method: 'pdf-ocr', blocks: supplementalText.split(/[\r\n]+/).map(text => text.trim()).filter(Boolean).slice(0, 5000)
        .map((text, index) => ({ text, source: { kind: 'line' as const, line: index + 1 } })) } });
    for (const suggestion of supplemental.suggestions) {
      if (!unique.has(suggestion.fieldId) && !conflicts.has(suggestion.fieldId)) unique.set(suggestion.fieldId, suggestion);
    }
  }
  return { suggestions: [...unique.values()].slice(0, 300), withheldPartyFieldCount };
}


