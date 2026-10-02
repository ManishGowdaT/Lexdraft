/** Approved, sample-free SPA master and source-line replacement contract. */
import type { PreviewClauseLayout } from './previewClauses';

export const SPECIAL_POWER_OF_ATTORNEY = {
  documentType: 'special_power_of_attorney',
  templateKey: 'builtin-special-power-of-attorney-v1',
  version: '1.0',
  masterFileName: 'special_power_of_attorney_v1_master.pdf',
  masterSha256: '4C2074FC5C6E08EF776CAAB429DDF2655C010FD19A6D06E041A5939625087C22',
  pageCount: 3,
  pageWidth: 612,
  pageHeight: 1008,
} as const;

export interface SpecialPowerOfAttorneyOccurrence {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Intentionally generic so source example names never enter template metadata. */
  sourceText: string;
  fontFamily: string;
  fontName: string;
  fontSize: number;
  lineHeight: number;
  baselineY: number;
}

export interface SpecialPowerOfAttorneyFillField {
  key: string;
  label: string;
  type: 'text' | 'multiline';
  section: string;
  stepOrder: number;
  required: boolean;
  maxLength: number;
  occurrences: SpecialPowerOfAttorneyOccurrence[];
}

const occurrence = (page: number, x: number, y: number, width: number, height: number, sourceText = 'Editable source span'): SpecialPowerOfAttorneyOccurrence => ({
  page, x, y, width, height: page === 1 ? Math.min(height, 13.2) : height, sourceText, fontFamily: 'Bookman Old Style', fontName: 'TimesRoman', fontSize: 13, lineHeight: 17, baselineY: y + 13.5,
});

/** Coordinates are top-left PDF points measured against the approved master.
 * Every occurrence is a variable-only span; fixed words and punctuation stay
 * in the immutable master. */
export const SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS: SpecialPowerOfAttorneyFillField[] = [
  { key: 'execution.day_number', label: 'Execution date — day number (derived)', type: 'text', section: 'Execution', stepOrder: 1, required: true, maxLength: 2, occurrences: [occurrence(1, 96.25, 129.61, 20.25, 17.21)] },
  { key: 'execution.day_suffix', label: 'Execution date — ordinal suffix (derived)', type: 'text', section: 'Execution', stepOrder: 1, required: true, maxLength: 2, occurrences: [{ ...occurrence(1, 116.5, 130.29, 6.75, 9.93), fontSize: 6, baselineY: 137.7 }] },
  { key: 'execution.month_year', label: 'Execution date — month and year', type: 'text', section: 'Execution', stepOrder: 1, required: true, maxLength: 20, occurrences: [{ ...occurrence(1, 172.07, 129.61, 68.37, 17.21), fontSize: 12.5 }] },
  { key: 'execution.place', label: 'Execution place', type: 'text', section: 'Execution', stepOrder: 1, required: true, maxLength: 70, occurrences: [{ ...occurrence(1, 261.19, 129.61, 64.25, 17.21), fontSize: 12.5 }] },
  { key: 'principal.title', label: 'Principal title', type: 'text', section: 'Principal', stepOrder: 2, required: false, maxLength: 12, occurrences: [{ ...occurrence(1, 72.1, 186.41, 22.33, 17.21), fontSize: 12.5 }] },
  { key: 'principal.full_name', label: 'Principal full name', type: 'text', section: 'Principal', stepOrder: 2, required: true, maxLength: 80, occurrences: [occurrence(1, 94.43, 186.41, 88.35, 17.21)] },
  { key: 'principal.relation_type', label: 'Principal relationship type', type: 'text', section: 'Principal', stepOrder: 2, required: true, maxLength: 6, occurrences: [{ ...occurrence(1, 72.1, 202.01, 23.63, 17.21), fontSize: 12.5 }] },
  { key: 'principal.relation_name', label: 'Principal related person name', type: 'text', section: 'Principal', stepOrder: 2, required: true, maxLength: 70, occurrences: [occurrence(1, 99.89, 202.01, 91.73, 17.21)] },
  { key: 'principal.age_years', label: 'Principal age', type: 'text', section: 'Principal', stepOrder: 2, required: true, maxLength: 3, occurrences: [{ ...occurrence(1, 147.68, 217.61, 16.11, 17.21), fontSize: 12.9 }] },
  { key: 'principal.address_line_1', label: 'Principal address — line 1', type: 'text', section: 'Principal', stepOrder: 2, required: true, maxLength: 70, occurrences: [occurrence(1, 105.87, 233.21, 172.48, 17.21)] },
  { key: 'principal.address_line_2', label: 'Principal address — line 2', type: 'text', section: 'Principal', stepOrder: 2, required: false, maxLength: 110, occurrences: [occurrence(1, 72.1, 248.81, 337.45, 17.21)] },
  { key: 'attorney.title', label: 'Attorney-holder title', type: 'text', section: 'Attorney Holder', stepOrder: 3, required: false, maxLength: 12, occurrences: [{ ...occurrence(1, 72.1, 336.81, 22.33, 17.21), fontSize: 12.5 }] },
  { key: 'attorney.full_name', label: 'Attorney-holder full name', type: 'text', section: 'Attorney Holder', stepOrder: 3, required: true, maxLength: 80, occurrences: [occurrence(1, 94.43, 336.81, 57.3, 17.21)] },
  { key: 'case_context.attorney_reference', label: 'Attorney name in recital (derived)', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 80, occurrences: [occurrence(1, 72.1, 575.71, 64.19, 17.21)] },
  { key: 'attorney.relation_type', label: 'Attorney-holder relationship type', type: 'text', section: 'Attorney Holder', stepOrder: 3, required: true, maxLength: 6, occurrences: [{ ...occurrence(1, 72.1, 352.41, 23.63, 17.21), fontSize: 12.5 }] },
  { key: 'attorney.relation_name', label: 'Attorney-holder related person name', type: 'text', section: 'Attorney Holder', stepOrder: 3, required: true, maxLength: 70, occurrences: [occurrence(1, 99.89, 352.41, 88.35, 17.21)] },
  { key: 'attorney.age_years', label: 'Attorney-holder age', type: 'text', section: 'Attorney Holder', stepOrder: 3, required: true, maxLength: 3, occurrences: [{ ...occurrence(1, 147.68, 368.01, 16.11, 17.21), fontSize: 12.9 }] },
  { key: 'attorney.address_line_1', label: 'Attorney-holder address — line 1', type: 'text', section: 'Attorney Holder', stepOrder: 3, required: true, maxLength: 70, occurrences: [occurrence(1, 105.87, 383.61, 172.48, 17.21)] },
  { key: 'attorney.address_line_2', label: 'Attorney-holder address — line 2', type: 'text', section: 'Attorney Holder', stepOrder: 3, required: false, maxLength: 110, occurrences: [occurrence(1, 72.1, 399.21, 337.45, 17.21)] },
  { key: 'case_context.appellant_name', label: 'Appellant name', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 80, occurrences: [occurrence(1, 135.19, 504.11, 141.04, 17.21)] },
  { key: 'case_context.appeal_number', label: 'Appeal number', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 30, occurrences: [occurrence(1, 427.04, 504.11, 69.42, 17.21), occurrence(2, 298.8, 374.71, 69.38, 17.21)] },
  { key: 'case_context.authority_name', label: 'Authority name', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 150, occurrences: [occurrence(1, 97.62, 522.01, 315.95, 17.21)] },
  { key: 'case_context.respondent_digit', label: 'Respondent ordinal number (derived)', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 2, occurrences: [occurrence(1, 72.1, 539.91, 8.06, 17.21)] },
  { key: 'case_context.respondent_suffix', label: 'Respondent ordinal suffix (derived)', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 2, occurrences: [{ ...occurrence(1, 80.15, 540.59, 7.8, 9.93), fontSize: 6, baselineY: 548.0 }] },
  { key: 'case_context.absence_reason', label: 'Reason unable to appear', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 80, occurrences: [occurrence(1, 210.95, 557.81, 97.56, 17.21)] },
  { key: 'case_context.authority_short_name', label: 'Authority short name', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 20, occurrences: [occurrence(2, 500, 374.71, 35.36, 17.21)] },
  { key: 'case_context.authority_location', label: 'Authority location', type: 'text', section: 'Case Details', stepOrder: 4, required: true, maxLength: 60, occurrences: [occurrence(2, 72.1, 398.11, 67, 17.21)] },
  { key: 'schedule.property_number', label: 'Property number', type: 'text', section: 'Property Schedule', stepOrder: 5, required: true, maxLength: 16, occurrences: [occurrence(2, 443.59, 685.51, 78, 17.21)] },
  { key: 'schedule.measurement', label: 'Property measurement', type: 'text', section: 'Property Schedule', stepOrder: 5, required: true, maxLength: 70, occurrences: [occurrence(2, 143.34, 718.91, 108.42, 17.21)] },
  { key: 'schedule.boundary_east', label: 'East boundary', type: 'text', section: 'Property Schedule', stepOrder: 5, required: true, maxLength: 100, occurrences: [occurrence(3, 80, 70.51, 464, 17.21)] },
  { key: 'schedule.boundary_west', label: 'West boundary', type: 'text', section: 'Property Schedule', stepOrder: 5, required: true, maxLength: 100, occurrences: [occurrence(3, 80, 103.91, 464, 17.21)] },
  { key: 'schedule.boundary_south', label: 'South boundary', type: 'text', section: 'Property Schedule', stepOrder: 5, required: true, maxLength: 100, occurrences: [occurrence(3, 80, 137.31, 464, 17.21)] },
  { key: 'schedule.boundary_north', label: 'North boundary', type: 'text', section: 'Property Schedule', stepOrder: 5, required: true, maxLength: 100, occurrences: [occurrence(3, 80, 170.71, 464, 17.21)] },
  { key: 'witnesses.witness_1_name', label: 'Witness 1 name', type: 'text', section: 'Witnesses', stepOrder: 6, required: true, maxLength: 70, occurrences: [occurrence(3, 88.1, 508.11, 451.52, 17.21)] },
  { key: 'witnesses.witness_2_name', label: 'Witness 2 name', type: 'text', section: 'Witnesses', stepOrder: 6, required: true, maxLength: 70, occurrences: [occurrence(3, 88.1, 675.51, 451.52, 17.21)] },
];

export interface SpecialPowerOfAttorneyFormState {
  /** Persisted ordering and inserted powers shown in the live HTML preview. */
  clauseLayout?: PreviewClauseLayout<{ id: string; text: string }>;
  /** Optional expanded party lists; legacy flat fields remain the first party. */
  principalEntries?: SpecialPowerParty[];
  attorneyEntries?: SpecialPowerParty[];
  /** Optional repeatable witness list; legacy witness1Name/witness2Name stay synchronized. */
  witnessEntries?: SpecialPowerWitness[];
  executionDate: string;
  executionPlace: string;
  principalTitle: string;
  principalName: string;
  principalRelationType: string;
  principalRelationName: string;
  principalAge: string;
  principalAddressLine1: string;
  principalAddressLine2: string;
  attorneyTitle: string;
  attorneyName: string;
  attorneyRelationType: string;
  attorneyRelationName: string;
  attorneyAge: string;
  attorneyAddressLine1: string;
  attorneyAddressLine2: string;
  appellantName: string;
  appealNumber: string;
  authorityName: string;
  authorityShortName: string;
  authorityLocation: string;
  respondentOrdinal: string;
  absenceReason: string;
  propertyNumber: string;
  measurement: string;
  boundaryEast: string;
  boundaryWest: string;
  boundarySouth: string;
  boundaryNorth: string;
  witness1Name: string;
  witness2Name: string;
  stampPaperSpace: 'yes' | 'no';
}

export interface SpecialPowerParty {
  title: string;
  name: string;
  relationType: string;
  relationName: string;
  age: string;
  addressLine1: string;
  addressLine2: string;
}
export interface SpecialPowerWitness { id: string; name: string }

export const DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE: SpecialPowerOfAttorneyFormState = {
  executionDate: '', executionPlace: '', principalTitle: '', principalName: '', principalRelationType: 'S/o', principalRelationName: '', principalAge: '', principalAddressLine1: '', principalAddressLine2: '',
  attorneyTitle: '', attorneyName: '', attorneyRelationType: 'S/o', attorneyRelationName: '', attorneyAge: '', attorneyAddressLine1: '', attorneyAddressLine2: '', appellantName: '', appealNumber: '', authorityName: '', authorityShortName: '', authorityLocation: '', respondentOrdinal: '', absenceReason: '', propertyNumber: '', measurement: '', boundaryEast: '', boundaryWest: '', boundarySouth: '', boundaryNorth: '', witness1Name: '', witness2Name: '', stampPaperSpace: 'no',
};

export type SpecialPowerOfAttorneyTab = 'execution' | 'principal' | 'attorney' | 'case' | 'property' | 'witnesses';

export const SPECIAL_POWER_OF_ATTORNEY_TABS: Array<{ id: SpecialPowerOfAttorneyTab; label: string }> = [
  { id: 'execution', label: 'Execution' }, { id: 'principal', label: 'Principal' }, { id: 'attorney', label: 'Attorney Holder' }, { id: 'case', label: 'Case Details' }, { id: 'property', label: 'Property Schedule' }, { id: 'witnesses', label: 'Witnesses' },
];

const clean = (value: string) => value.trim().replace(/\s+/g, ' ');
const ordinal = (day: number) => `${day}${day % 100 >= 11 && day % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10] || 'th'}`;
const displayDate = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return '';
  return `${ordinal(day)} Day of ${new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(date)} ${year}`;
};

export function composeSpecialPowerOfAttorneyValues(state: SpecialPowerOfAttorneyFormState): Record<string, string> {
  const executionDate = state.executionDate && /^\d{4}-\d{2}-\d{2}$/.test(state.executionDate) ? new Date(`${state.executionDate}T00:00:00Z`) : null;
  const day = executionDate && !Number.isNaN(executionDate.getTime()) ? ordinal(executionDate.getUTCDate()) : '';
  const monthYear = executionDate && !Number.isNaN(executionDate.getTime()) ? `${new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(executionDate)} ${executionDate.getUTCFullYear()}` : '';
  const respondentMatch = /^(\d{1,2})(st|nd|rd|th)$/i.exec(clean(state.respondentOrdinal));
  const respondentNumber = respondentMatch?.[1] ?? clean(state.respondentOrdinal);
  const respondentSuffix = respondentMatch?.[2]?.toLowerCase() ?? '';
  const values: Record<string, string> = {
    'execution.day_number': day.replace(/\D/g, ''),
    'execution.day_suffix': day.replace(/^\d+/, ''),
    'execution.month_year': monthYear,
    'execution.place': clean(state.executionPlace),
    'principal.title': clean(state.principalTitle),
    'principal.full_name': clean(state.principalName),
    'principal.relation_type': clean(state.principalRelationType),
    'principal.relation_name': clean(state.principalRelationName),
    'principal.age_years': clean(state.principalAge),
    'principal.address_line_1': clean(state.principalAddressLine1),
    'principal.address_line_2': clean(state.principalAddressLine2),
    'attorney.title': clean(state.attorneyTitle),
    'attorney.full_name': clean(state.attorneyName),
    'attorney.relation_type': clean(state.attorneyRelationType),
    'attorney.relation_name': clean(state.attorneyRelationName),
    'attorney.age_years': clean(state.attorneyAge),
    'attorney.address_line_1': clean(state.attorneyAddressLine1),
    'attorney.address_line_2': clean(state.attorneyAddressLine2),
    'case_context.appellant_name': clean(state.appellantName),
    'case_context.appeal_number': clean(state.appealNumber),
    'case_context.authority_name': clean(state.authorityName),
    'case_context.respondent_digit': respondentNumber,
    'case_context.respondent_suffix': respondentSuffix,
    'case_context.absence_reason': clean(state.absenceReason),
    'case_context.attorney_reference': clean(state.attorneyName),
    'case_context.authority_short_name': clean(state.authorityShortName),
    'case_context.authority_location': clean(state.authorityLocation),
    'schedule.property_number': clean(state.propertyNumber),
    'schedule.measurement': clean(state.measurement),
    'schedule.boundary_east': clean(state.boundaryEast),
    'schedule.boundary_west': clean(state.boundaryWest),
    'schedule.boundary_south': clean(state.boundarySouth),
    'schedule.boundary_north': clean(state.boundaryNorth),
    'witnesses.witness_1_name': clean(state.witness1Name),
    'witnesses.witness_2_name': clean(state.witness2Name),
  };
  state.principalEntries?.slice(1).forEach((party, offset) => {
    const index = offset + 1;
    values[`principalEntries.${index}.title`] = clean(party.title);
    values[`principalEntries.${index}.full_name`] = clean(party.name);
    values[`principalEntries.${index}.relation_type`] = clean(party.relationType);
    values[`principalEntries.${index}.relation_name`] = clean(party.relationName);
    values[`principalEntries.${index}.age_years`] = clean(party.age);
    values[`principalEntries.${index}.address_line_1`] = clean(party.addressLine1);
    values[`principalEntries.${index}.address_line_2`] = clean(party.addressLine2);
  });
  state.attorneyEntries?.slice(1).forEach((party, offset) => {
    const index = offset + 1;
    values[`attorneyEntries.${index}.title`] = clean(party.title);
    values[`attorneyEntries.${index}.full_name`] = clean(party.name);
    values[`attorneyEntries.${index}.relation_type`] = clean(party.relationType);
    values[`attorneyEntries.${index}.relation_name`] = clean(party.relationName);
    values[`attorneyEntries.${index}.age_years`] = clean(party.age);
    values[`attorneyEntries.${index}.address_line_1`] = clean(party.addressLine1);
    values[`attorneyEntries.${index}.address_line_2`] = clean(party.addressLine2);
  });
  state.witnessEntries?.forEach((witness, index) => {
    values[`witnessEntries.${index}.name`] = clean(witness.name);
  });
  return values;
}

/** Geometry and collision gate for the deterministic SPA source contract. */
export function validateSpecialPowerOfAttorneyMapping(): string[] {
  const errors: string[] = [];
  const boxes = SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.flatMap(field => field.occurrences.map((box, occurrenceIndex) => ({ key: field.key, occurrenceIndex, ...box })));
  const expectedPages: Record<string, number[]> = {
    'case_context.appeal_number': [1, 2],
    'case_context.authority_short_name': [2],
    'case_context.authority_location': [2],
    'schedule.property_number': [2],
    'schedule.measurement': [2],
    'schedule.boundary_east': [3], 'schedule.boundary_west': [3],
    'schedule.boundary_south': [3], 'schedule.boundary_north': [3],
    'witnesses.witness_1_name': [3], 'witnesses.witness_2_name': [3],
  };
  for (const box of boxes) {
    const numbers = [box.x, box.y, box.width, box.height, box.baselineY, box.fontSize, box.lineHeight];
    if (numbers.some(value => !Number.isFinite(value))) errors.push(`${box.key}[${box.occurrenceIndex}]: non-finite geometry`);
    if (box.page < 1 || box.page > SPECIAL_POWER_OF_ATTORNEY.pageCount) errors.push(`${box.key}[${box.occurrenceIndex}]: invalid page`);
    const pagesForField = expectedPages[box.key] ?? Array(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.find(field => field.key === box.key)?.occurrences.length ?? 1).fill(1);
    if (box.page !== pagesForField[box.occurrenceIndex]) errors.push(`${box.key}[${box.occurrenceIndex}]: incorrect source page`);
    if (box.width <= 0 || box.height <= 0) errors.push(`${box.key}[${box.occurrenceIndex}]: zero-sized geometry`);
    if (box.x < 0 || box.y < 0 || box.x + box.width > SPECIAL_POWER_OF_ATTORNEY.pageWidth || box.y + box.height > SPECIAL_POWER_OF_ATTORNEY.pageHeight) errors.push(`${box.key}[${box.occurrenceIndex}]: outside approved page`);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    if (a.page === b.page && overlapX > 0.01 && overlapY > 0.01) errors.push(`${a.key}[${a.occurrenceIndex}] overlaps ${b.key}[${b.occurrenceIndex}]`);
  }
  return errors;
}

export function validateSpecialPowerOfAttorneyState(state: SpecialPowerOfAttorneyFormState): Record<string, string> {
  const errors: Record<string, string> = {};
  const required: Array<Exclude<keyof SpecialPowerOfAttorneyFormState, 'clauseLayout' | 'principalEntries' | 'attorneyEntries' | 'witnessEntries'>> = [
    'executionDate','executionPlace','principalName','principalRelationType','principalRelationName','principalAge','principalAddressLine1','attorneyName','attorneyRelationType','attorneyRelationName','attorneyAge','attorneyAddressLine1','appellantName','appealNumber','authorityName','authorityShortName','authorityLocation','respondentOrdinal','absenceReason','propertyNumber','measurement','boundaryEast','boundaryWest','boundarySouth','boundaryNorth','witness1Name','witness2Name',
  ];
  for (const key of required) if (!state[key].trim()) errors[key] = 'This field is required.';
  if (state.executionDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.executionDate);
    const date = match ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : null;
    if (!date || date.toISOString().slice(0, 10) !== state.executionDate) errors.executionDate = 'Enter a valid execution date.';
  }
  for (const key of ['principalAge', 'attorneyAge'] as const) if (state[key] && (!/^\d{1,3}$/.test(state[key]) || Number(state[key]) < 1 || Number(state[key]) > 120)) errors[key] = 'Enter a whole age between 1 and 120.';
  for (const [key, value] of Object.entries(state)) if (typeof value === 'string' && value.length > 160) errors[key as Exclude<keyof SpecialPowerOfAttorneyFormState, 'clauseLayout'>] = 'Use 160 characters or fewer.';
  for (const key of ['witness1Name', 'witness2Name'] as const) if (state[key].length > 70) errors[key] = 'Use 70 characters or fewer.';
  for (const [role, parties] of [['principal', state.principalEntries], ['attorney', state.attorneyEntries]] as const) {
    parties?.slice(1).forEach((party, offset) => {
      const index = offset + 1;
      const required: Array<[keyof typeof party, string]> = [['name', 'Full name'], ['relationType', 'Relation type'], ['relationName', "Relative's name"], ['age', 'Age'], ['addressLine1', 'Address line 1']];
      required.forEach(([key, label]) => {
        const value = party[key].trim();
        if (!value) errors[`${role}Entries.${index}.${key}`] = `${label} is required.`;
        else if (value.length > 160) errors[`${role}Entries.${index}.${key}`] = 'Use 160 characters or fewer.';
      });
      if (party.age && (!/^\d{1,3}$/.test(party.age) || Number(party.age) < 1 || Number(party.age) > 120)) errors[`${role}Entries.${index}.age`] = 'Enter a whole age between 1 and 120.';
      if (party.relationType && !['S/o', 'D/o', 'W/o', 'C/o'].includes(party.relationType)) errors[`${role}Entries.${index}.relationType`] = 'Choose a supported relationship type.';
    });
  }
  state.witnessEntries?.slice(2).forEach((witness, offset) => {
    const index = offset + 2;
    if (!witness.name.trim()) errors[`witnessEntries.${index}.name`] = 'This field is required.';
    if (witness.name.length > 70) errors[`witnessEntries.${index}.name`] = 'Use 70 characters or fewer.';
  });
  if (!/^(?:[1-9]|[1-9]\d)(?:st|nd|rd|th)$/i.test(state.respondentOrdinal.trim())) errors.respondentOrdinal = 'Enter a respondent ordinal such as 1st or 2nd.';
  if (!/^(\d{4})-(\d{2})-(\d{2})$/.test(state.executionDate) || !displayDate(state.executionDate)) errors.executionDate = 'Enter a valid execution date.';
  if (state.principalRelationType && !['S/o', 'D/o', 'W/o', 'C/o'].includes(state.principalRelationType)) errors.principalRelationType = 'Choose a supported relationship type.';
  if (state.attorneyRelationType && !['S/o', 'D/o', 'W/o', 'C/o'].includes(state.attorneyRelationType)) errors.attorneyRelationType = 'Choose a supported relationship type.';
  return errors;
}
