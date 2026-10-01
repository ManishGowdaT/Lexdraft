import type { WizardGroup, WizardQuestion, WizardTab } from '../../types/houseWizardTypes';
import type { GiftDeedTabId, GiftDeedWizardState } from '../../types/giftDeedWizardTypes';

export const GIFT_DEED_TEMPLATE_ID = 'tpl_gift_deed';
export const GIFT_DEED_CLAUSE_VARIANT_VERSION = 'source-template-v1';

type GiftQuestion = WizardQuestion<GiftDeedWizardState>;
type QuestionType = GiftQuestion['type'];
const showRelationship = (state: GiftDeedWizardState) => state.includeRelationshipRecital;
const showPropertyNature = (state: GiftDeedWizardState) => state.includePropertyNatureRecital;
const showWitness1 = (state: GiftDeedWizardState) => state.witnessCount !== '0';
const showWitness2 = (state: GiftDeedWizardState) => state.witnessCount === '2';
const PARTY_HONORIFIC_OPTIONS = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'];

const q = (
  id: keyof GiftDeedWizardState,
  label: string,
  type: QuestionType = 'text',
  required = true,
  placeholder?: string,
  showIf?: (state: GiftDeedWizardState) => boolean,
  options?: GiftQuestion['options'],
): GiftQuestion => ({ id, label, type, required, placeholder, showIf, options });

const group = (id: string, title: string, questions: GiftQuestion[]): WizardGroup<GiftDeedWizardState> => ({ id, title, questions });

/** Field labels and conditionality for the code-authored Gift Deed workflow. */
export const GIFT_DEED_WIZARD_TABS: WizardTab<GiftDeedWizardState, GiftDeedTabId>[] = [
  {
    id: 'parties', label: 'Parties', groups: [
      group('execution', 'Execution details', [
        q('executionDate', 'Execution date', 'date'), q('executionCity', 'Place of execution'),
      ]),
      group('donor', 'Donor', [
        q('donorSalutation', 'Salutation', 'select', true, undefined, undefined, PARTY_HONORIFIC_OPTIONS.map(value => ({ value, label: value }))),
        q('donorName', 'Donor full name'),
        q('donorParentRelation', 'Relation type', 'select', true, undefined, undefined, [
          { value: 'S/o', label: 'Son of (S/o)' }, { value: 'D/o', label: 'Daughter of (D/o)' }, { value: 'W/o', label: 'Wife of (W/o)' }, { value: 'C/o', label: 'Care of (C/o)' },
        ]),
        q('donorParentName', 'Donor parent / relation-person name'),
        q('donorAge', 'Donor age'), q('donorAddress', 'Donor full address', 'textarea'),
      ]),
      group('donee', 'Donee', [
        q('doneeSalutation', 'Salutation', 'select', true, undefined, undefined, PARTY_HONORIFIC_OPTIONS.map(value => ({ value, label: value }))),
        q('doneeName', 'Donee full name'),
        q('doneeRelationPrefix', 'Relation type', 'select', false, undefined, undefined, [
          { value: 'S/o', label: 'Son of (S/o)' }, { value: 'D/o', label: 'Daughter of (D/o)' }, { value: 'W/o', label: 'Wife of (W/o)' }, { value: 'C/o', label: 'Care of (C/o)' }, { value: 'H/o', label: 'Husband of (H/o)' },
        ]),
        q('doneeRelationPersonName', 'Donee relation-person name', 'text', false),
        q('doneeAge', 'Donee age'), q('doneeAddress', 'Donee full address', 'textarea'),
      ]),
    ],
  },
  {
    id: 'titleHistory', label: 'Title history', groups: [
      group('prior-title', 'Prior title instrument', [
        q('priorSaleDeedDate', 'Sale deed date', 'date'), q('priorRegistrationDate', 'Registration date', 'date'),
        q('priorDocumentNumber', 'Document number'), q('priorBookNumber', 'Book number'),
        q('priorPageNumbers', 'Page number(s) / range'), q('priorVolumeNumber', 'Volume number'),
        q('priorSubRegistrarOffice', 'Sub-Registrar office'),
      ]),
      group('property-identity', 'Property identity and location', [
        q('houseListNumber', 'House-list number (if applicable)', 'text', false), q('siteNumbers', 'Site number(s)'),
        q('propertyVillage', 'Village'), q('propertyHobli', 'Hobli'), q('propertyTaluk', 'Taluk'), q('propertyDistrictCity', 'District / city'),
      ]),
    ],
  },
  {
    id: 'transaction', label: 'Gift terms', groups: [
      group('recitals', 'Transaction-specific recitals', [
        q('includeRelationshipRecital', 'Include a donor–donee relationship recital', 'checkbox', false),
        q('relationshipToDonor', 'Donee relationship to donor', 'text', true, 'Enter the relationship to state in the recital.', showRelationship),
        q('includePropertyNatureRecital', 'Include a property-nature recital', 'checkbox', false),
        q('propertyNatureRecital', 'Property-nature statement', 'textarea', true, 'Enter the approved statement; do not assume self-acquired status.', showPropertyNature),
        q('possessionHandedOver', 'Physical possession handed over under this deed?', 'select', true, undefined, undefined, [
          { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' },
        ]),
        q('originalDocumentsHandedOver', 'Original title documents handed over?', 'select', true, undefined, undefined, [
          { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' },
        ]),
      ]),
    ],
  },
  {
    id: 'propertySchedule', label: 'Schedule property', groups: [
      group('measurements', 'Measurements and improvements', [
        q('eastWestMeasurement', 'East-to-West dimension'), q('northSouthMeasurement', 'North-to-South dimension'), q('totalArea', 'Total area'),
        q('builtDescription', 'Built-structure description', 'textarea', false),
        q('waterFacility', 'Water facility / condition', 'textarea', false),
        q('electricityFacility', 'Electricity facility / condition', 'textarea', false),
        q('sanitaryFacility', 'Sanitary facility / condition', 'textarea', false),
      ]),
      group('boundaries', 'Boundaries', [
        q('boundaryEast', 'East boundary'), q('boundaryWest', 'West boundary'),
        q('boundaryNorth', 'North boundary'), q('boundarySouth', 'South boundary'),
      ]),
    ],
  },
  {
    id: 'witnessesSigning', label: 'Witnesses & signing', groups: [
      group('witnesses', 'Witnesses', [
        q('witnessCount', 'Number of witness slots', 'select', true, undefined, undefined, [
          { value: '0', label: 'No names entered' }, { value: '1', label: '1 witness' }, { value: '2', label: '2 witnesses' },
        ]),
        q('witness1Name', 'Witness 1 name', 'text', false, undefined, showWitness1),
        q('witness1Address', 'Witness 1 address', 'textarea', false, undefined, showWitness1),
        q('witness2Name', 'Witness 2 name', 'text', false, undefined, showWitness2),
        q('witness2Address', 'Witness 2 address', 'textarea', false, undefined, showWitness2),
        q('draftedBy', 'Drafted by (optional)', 'text', false),
      ]),
      group('stampPaper', 'Execution', [
        q('stampPaperSpace', 'Is there stamp paper space needed for execution?', 'yesno', false, undefined, undefined, [
          { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' },
        ]),
      ]),
    ],
  },
];

export interface GiftDeedValidationIssue { field: keyof GiftDeedWizardState; code: 'required' | 'invalid_date' | 'invalid_age' | 'too_long'; message: string }

export function validateGiftDeedState(state: GiftDeedWizardState): GiftDeedValidationIssue[] {
  const issues: GiftDeedValidationIssue[] = [];
  for (const tab of GIFT_DEED_WIZARD_TABS) for (const item of tab.groups.flatMap(entry => entry.questions)) {
    if (item.showIf && !item.showIf(state)) continue;
    const value = state[item.id as keyof GiftDeedWizardState];
    const text = typeof value === 'string' ? value.trim() : value === null || value === undefined ? '' : String(value);
    if (item.required && !text) { issues.push({ field: item.id as keyof GiftDeedWizardState, code: 'required', message: `${item.label} is required.` }); continue; }
    if (typeof value === 'string' && value.length > 3000) issues.push({ field: item.id as keyof GiftDeedWizardState, code: 'too_long', message: `${item.label} must be 3,000 characters or fewer.` });
    if (item.type === 'date' && text) {
      const date = new Date(`${text}T00:00:00.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
        issues.push({ field: item.id as keyof GiftDeedWizardState, code: 'invalid_date', message: `${item.label} must be a valid date.` });
      }
    }
  }
  for (const key of ['donorAge', 'doneeAge'] as const) {
    if (state[key] && (!/^\d{1,3}$/.test(state[key]) || Number(state[key]) < 1)) issues.push({ field: key, code: 'invalid_age', message: 'Age must be a whole number greater than zero.' });
  }
  return issues;
}
