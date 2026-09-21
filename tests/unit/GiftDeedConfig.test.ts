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
    expect(html).toContain('FOURTH DAY OF JANUARY 2026 (04.01.2026)');
    expect(html).toContain('&lt;Donor&gt;');
    expect(html).toContain('minor&rsquo;s claim');
    expect(html).toContain('Bhruhat Bengaluru Mahanagara Palike');
    expect(html.indexOf('class="clause-number">1)')).toBeLessThan(html.indexOf('class="clause-number">12)'));
    expect(html).not.toContain('Manish');
  });

  it('does not state that possession or original documents were handed over when the user answers no', () => {
    const html = compileGiftDeed({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, possessionHandedOver: 'no', originalDocumentsHandedOver: 'no' });
    expect(html).not.toContain('handed over the physical possession');
    expect(html).not.toContain('handed over all the original documents');
    expect(html).toContain('The Donee has accepted the gift made by the Donor.');
    expect(html).not.toContain('has taken possession of the schedule property');
  });
});
