import { describe, expect, it } from 'vitest';
import { GIFT_DEED_TEMPLATE_ID, GIFT_DEED_WIZARD_TABS, validateGiftDeedState } from '../../src/config/agreements/giftDeedConfig';
import { DEFAULT_GIFT_DEED_WIZARD_STATE } from '../../src/types/giftDeedWizardTypes';
import { compileGiftDeed } from '../../src/utils/GiftDeedCompiler';

describe('Gift Deed guided template', () => {
  it('has its own template id and starts with no client-specific data', () => {
    expect(GIFT_DEED_TEMPLATE_ID).toBe('tpl_gift_deed');
    expect(DEFAULT_GIFT_DEED_WIZARD_STATE).not.toHaveProperty('acquisitionType');
    expect(DEFAULT_GIFT_DEED_WIZARD_STATE.donorName).toBe('');
    expect(DEFAULT_GIFT_DEED_WIZARD_STATE.doneeName).toBe('');
    expect(DEFAULT_GIFT_DEED_WIZARD_STATE.siteNumbers).toBe('');
  });

  it('provides all workflow tabs and validates required data, dates, ages and field length', () => {
    expect(GIFT_DEED_WIZARD_TABS.map(tab => tab.id)).toEqual(['parties', 'titleHistory', 'transaction', 'propertySchedule', 'witnessesSigning']);
    expect(validateGiftDeedState(DEFAULT_GIFT_DEED_WIZARD_STATE).some(issue => issue.field === 'donorName' && issue.code === 'required')).toBe(true);
    const issues = validateGiftDeedState({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, donorName: 'D'.repeat(3001), executionDate: '2026-02-30', donorAge: '0' });
    expect(issues.some(issue => issue.field === 'executionDate' && issue.code === 'invalid_date')).toBe(true);
    expect(issues.some(issue => issue.field === 'donorName' && issue.code === 'too_long')).toBe(true);
    expect(issues.some(issue => issue.field === 'donorAge' && issue.code === 'invalid_age')).toBe(true);
  });

  it('compiles source clause order, binds dynamic values, escapes user input and emits canonical marker', () => {
    const html = compileGiftDeed({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, executionDate: '2026-01-04', executionCity: 'Bengaluru', donorName: '<Donor>', donorGender: 'female', doneeName: 'Recipient', doneeGender: 'female', donorParentRelation: 'D/o', donorParentName: 'Parent', donorAge: '40', donorAddress: 'Address', doneeRelationPrefix: 'D/o', doneeRelationPersonName: 'Parent', doneeAge: '30', doneeAddress: 'Address', priorSaleDeedDate: '2020-01-01', priorRegistrationDate: '2020-01-02', priorDocumentNumber: '1', priorBookNumber: '1', priorPageNumbers: '1-2', priorVolumeNumber: '1', priorSubRegistrarOffice: 'Office', siteNumbers: '1', propertyVillage: 'Village', propertyHobli: 'Hobli', propertyTaluk: 'Taluk', propertyDistrictCity: 'District', eastWestMeasurement: '30 ft', northSouthMeasurement: '40 ft', totalArea: '1200 sq ft', boundaryEast: 'Road', boundaryWest: 'Site', boundaryNorth: 'Site', boundarySouth: 'Site', possessionHandedOver: 'yes', originalDocumentsHandedOver: 'yes' });
    expect(html).toContain('data-gift-deed-template="gift-deed"');
    expect(html).toContain('data-field="executionDate" class="draft-var">4th day of January, 2026</span>');
    expect(html).toContain('data-field="priorSaleDeedDate" class="draft-var">1st day of January, 2020</span>');
    expect(html).toContain('data-field="priorRegistrationDate" class="draft-var">2nd day of January, 2020</span>');
    expect(html).toContain('&lt;Donor&gt;');
    expect(html).toContain('minor&rsquo;s claim');
    expect(html).toContain('Bhruhat Bengaluru Mahanagara Palike');
    expect(html.indexOf('class="clause-number">1)')).toBeLessThan(html.indexOf('class="clause-number">12)'));
    expect(html).not.toContain('Manish');
  });

  it('renders the selected execution date as a long ordinal date and keeps invalid values unformatted', () => {
    const valid = compileGiftDeed({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, executionDate: '2026-09-25' });
    const invalid = compileGiftDeed({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, executionDate: '2026-02-30' });
    expect(valid).toContain('data-field="executionDate" class="draft-var">25th day of September, 2026</span>');
    expect(invalid).toContain('data-field="executionDate" class="draft-var">2026-02-30</span>');
  });

  it('does not state that possession or original documents were handed over when the user answers no', () => {
    const html = compileGiftDeed({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, possessionHandedOver: 'no', originalDocumentsHandedOver: 'no' });
    expect(html).not.toContain('handed over the physical possession');
    expect(html).not.toContain('handed over all the original documents');
    expect(html).toContain('The Donee has accepted the gift made by the Donor.');
    expect(html).not.toContain('has taken possession of the schedule property');
  });

  it('adds stable preview scroll targeting and retains the target across preview reloads', () => {
    const html = compileGiftDeed(DEFAULT_GIFT_DEED_WIZARD_STATE, { interactive: true });
    expect(html).toContain("data.type==='lexdraft-scroll-to'");
    expect(html).toContain("item.getAttribute('data-field')===data.fieldKey");
    expect(html).toContain('lexdraft_gift_deed_active_target');
    expect(html).toContain('data.smooth=false;data.flash=false');
    expect(html).toContain('sessionStorage.removeItem(ACTIVE_KEY)');
    expect(html).toContain('var programmatic=false');
    expect(html).toContain('data-field="executionDate"');
  });
});
