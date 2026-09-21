import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
  SPECIAL_POWER_OF_ATTORNEY,
  SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS,
  composeSpecialPowerOfAttorneyValues,
  validateSpecialPowerOfAttorneyMapping,
  validateSpecialPowerOfAttorneyState,
} from '../../shared/specialPowerOfAttorney';

describe('approved Special Power of Attorney master contract', () => {
  it('composes an empty initial state without throwing during wizard render', () => {
    const values = composeSpecialPowerOfAttorneyValues(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE);
    expect(values['execution.day_number']).toBe('');
    expect(values['execution.month_year']).toBe('');
  });

  it('records the verified master page geometry and keeps each occurrence within it', () => {
    expect(SPECIAL_POWER_OF_ATTORNEY.pageCount).toBe(3);
    expect(SPECIAL_POWER_OF_ATTORNEY.pageWidth).toBe(612);
    expect(SPECIAL_POWER_OF_ATTORNEY.pageHeight).toBe(1008);
    expect(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.length).toBeGreaterThan(0);
    for (const field of SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS) {
      expect(field.occurrences.length).toBeGreaterThan(0);
      for (const occurrence of field.occurrences) {
        expect(occurrence.page).toBeGreaterThanOrEqual(1);
        expect(occurrence.page).toBeLessThanOrEqual(SPECIAL_POWER_OF_ATTORNEY.pageCount);
        expect(occurrence.x).toBeGreaterThanOrEqual(0);
        expect(occurrence.y).toBeGreaterThanOrEqual(0);
        expect(occurrence.width).toBeGreaterThan(0);
        expect(occurrence.height).toBeGreaterThan(0);
        expect(occurrence.x + occurrence.width).toBeLessThanOrEqual(SPECIAL_POWER_OF_ATTORNEY.pageWidth + 0.01);
        expect(occurrence.y + occurrence.height).toBeLessThanOrEqual(SPECIAL_POWER_OF_ATTORNEY.pageHeight + 0.01);
        expect(occurrence.sourceText).not.toMatch(/Hanumantha|Raju|Babu|Kavitha|Bengaluru Rural/i);
      }
    }
    expect(validateSpecialPowerOfAttorneyMapping()).toEqual([]);
    expect(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.flatMap(field => field.occurrences).some(occurrence => occurrence.page === 4)).toBe(false);
    expect(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.some(field => field.key === 'case.recital')).toBe(false);
    expect(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.find(field => field.key === 'schedule.boundary_east')?.occurrences[0]).toMatchObject({ x: 80, y: 70.51, width: 464, height: 17.21 });
    expect(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.find(field => field.key === 'attorney.address_line_1')?.occurrences[0].y).toBe(383.61);
  });

  it('composes synchronized case references and canonical party identities from entered data', () => {
    const values = composeSpecialPowerOfAttorneyValues({
      ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
      executionDate: '2026-09-19', executionPlace: 'Bengaluru',
      principalTitle: 'Sri', principalName: 'Example Principal', principalRelationType: 'S/o', principalRelationName: 'Example Parent', principalAge: '45', principalAddressLine1: 'Sample Road 1', principalAddressLine2: 'Bengaluru 560001',
      attorneyTitle: 'Smt.', attorneyName: 'Example Attorney', attorneyRelationType: 'D/o', attorneyRelationName: 'Example Guardian', attorneyAge: '40', attorneyAddressLine1: 'Sample Road 2', attorneyAddressLine2: 'Mysuru 570001',
      appellantName: 'Example Appellant', appealNumber: '17/2026', authorityName: 'Example Land Records Authority, Metro', authorityShortName: 'Example JDLR', authorityLocation: 'Metro', respondentOrdinal: '2nd', absenceReason: 'medical treatment',
      propertyNumber: '42/7', measurement: '30 x 40 feet', boundaryEast: 'Road', boundaryWest: 'Site 42/6', boundarySouth: 'Road', boundaryNorth: 'Site 42/8',
    });
    expect(values['principal.title']).toBe('Sri');
    expect(values['principal.full_name']).toBe('Example Principal');
    expect(values['attorney.full_name']).toBe('Example Attorney');
    expect(values['case_context.appellant_name']).toBe('Example Appellant');
    expect(values['case_context.appeal_number']).toBe('17/2026');
    expect(values['case_context.authority_name']).toBe('Example Land Records Authority, Metro');
    expect(values['case_context.authority_short_name']).toBe('Example JDLR');
    expect(values['case_context.authority_location']).toBe('Metro');
    expect(values['case_context.respondent_digit']).toBe('2');
    expect(values['case_context.respondent_suffix']).toBe('nd');
    expect(values['case_context.absence_reason']).toBe('medical treatment');
    expect(values['schedule.boundary_east']).toBe('Road');
    expect(values['execution.day_number']).toBe('19');
    expect(values['execution.day_suffix']).toBe('th');
    expect(values['execution.month_year']).toBe('September 2026');
    expect(values['execution.place']).toBe('Bengaluru');
    expect(validateSpecialPowerOfAttorneyState({ ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE, executionDate: '2026-02-30' }).executionDate).toBe('Enter a valid execution date.');
  });

  it('requires the exact case semantics and explicit authority short-name/location inputs', () => {
    const errors = validateSpecialPowerOfAttorneyState({
      ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
      executionDate: '2026-09-19', respondentOrdinal: '8th',
      appellantName: 'Appellant', appealNumber: 'A/1', authorityName: 'Full Authority',
      authorityShortName: 'Short Name', authorityLocation: 'Location', absenceReason: 'medical care',
    });
    expect(errors.appellantName).toBeUndefined();
    expect(errors.appealNumber).toBeUndefined();
    expect(errors.authorityName).toBeUndefined();
    expect(errors.authorityShortName).toBeUndefined();
    expect(errors.authorityLocation).toBeUndefined();
    expect(errors.respondentOrdinal).toBeUndefined();
    expect(errors.absenceReason).toBeUndefined();
  });

  it('keeps the machine contract fully classified with one control per canonical input', () => {
    const mapPath = path.resolve(process.cwd(), 'docs/templates/special-power-of-attorney/field-map.json');
    const contract = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
    const inputIds = contract.user_inputs.map((input: { id: string }) => input.id);
    expect(inputIds).toHaveLength(31);
    expect(new Set(inputIds).size).toBe(inputIds.length);
    expect(contract.user_inputs.every((input: { control: string }) => input.control.startsWith('one '))).toBe(true);
    expect(inputIds).toContain('case_context.authority_short_name');
    expect(inputIds).toContain('case_context.authority_location');
    expect(inputIds).toContain('witnesses.witness_1_name');
    expect(inputIds).toContain('witnesses.witness_2_name');
    expect(inputIds).not.toContain('attorney_holder.specimen_signature');
    expect(contract.editable_occurrences).toHaveLength(36);
    const runtimeOccurrences = SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.flatMap(field => field.occurrences.map(occurrence => ({
      key: field.key,
      page: occurrence.page,
      rect_pt: [occurrence.x, occurrence.y, occurrence.width, occurrence.height],
    })));
    const bySourcePosition = <T extends { page: number; rect_pt: number[] }>(a: T, b: T) => a.page - b.page || a.rect_pt[1] - b.rect_pt[1] || a.rect_pt[0] - b.rect_pt[0];
    expect(runtimeOccurrences.sort(bySourcePosition)).toEqual(contract.editable_occurrences.map(({ key, page, rect_pt }: { key: string; page: number; rect_pt: number[] }) => ({ key, page, rect_pt })).sort(bySourcePosition));
    expect(contract.fixed_wording.some((entry: { id: string }) => entry.id === 'case_context_case_specific_v1')).toBe(true);
    expect(contract.optional_conditional_content.every((entry: { status: string }) => entry.status === 'unsupported in v1')).toBe(true);
    expect(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.find(field => field.key === 'witnesses.witness_1_name')?.occurrences[0]).toMatchObject({ page: 3, x: 88.1, y: 508.11, width: 451.52, height: 17.21 });
    expect(SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.find(field => field.key === 'witnesses.witness_2_name')?.occurrences[0]).toMatchObject({ page: 3, x: 88.1, y: 675.51, width: 451.52, height: 17.21 });
  });

  it('requires two separate witness names', () => {
    const errors = validateSpecialPowerOfAttorneyState(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE);
    expect(errors.witness1Name).toBe('This field is required.');
    expect(errors.witness2Name).toBe('This field is required.');
  });
});
