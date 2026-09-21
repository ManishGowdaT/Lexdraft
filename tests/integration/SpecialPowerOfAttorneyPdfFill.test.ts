import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PDFDocument } from '../../server/node_modules/pdf-lib/cjs/index.js';
import { fillMasterPdf } from '../../server/src/services/pdfTemplateFill.service';
import { assertSpecialPowerOfAttorneyValuesFit } from '../../server/src/services/specialPowerOfAttorneyTemplate.service';
import {
  DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
  SPECIAL_POWER_OF_ATTORNEY,
  SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS,
  composeSpecialPowerOfAttorneyValues,
} from '../../shared/specialPowerOfAttorney';

describe('Special Power of Attorney immutable-master fill', () => {
  it('fills the reviewed coordinate contract and retains all approved pages and dimensions', async () => {
    const masterPath = path.resolve(process.cwd(), 'server/assets', SPECIAL_POWER_OF_ATTORNEY.masterFileName);
    const master = await fs.readFile(masterPath);
    const state = {
      ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
      executionDate: '2026-06-19', executionPlace: 'Bengaluru',
      principalTitle: 'Sri.', principalName: 'R. Kumar', principalRelationType: 'S/o', principalRelationName: 'M. Kumar', principalAge: '45', principalAddressLine1: 'Sample Layout Road', principalAddressLine2: 'Bengaluru 560001',
      attorneyTitle: 'Sri.', attorneyName: 'A Kumar', attorneyRelationType: 'S/o', attorneyRelationName: 'R. Kumar', attorneyAge: '40', attorneyAddressLine1: 'Sample Case Road', attorneyAddressLine2: 'Mysuru 570001',
      appellantName: 'Sample Appellant', appealNumber: '17/2026', authorityName: 'Sample Land Records Authority, Bengaluru', authorityShortName: 'JDLR', authorityLocation: 'Bengaluru', respondentOrdinal: '2nd', absenceReason: 'illness',
      propertyNumber: '42/7', measurement: '30 x 40 feet', boundaryEast: 'Road', boundaryWest: 'Site 42/6', boundarySouth: 'Road', boundaryNorth: 'Site 42/8',
      witness1Name: 'First Witness Name', witness2Name: 'Second Witness Name',
    };
    const values = composeSpecialPowerOfAttorneyValues(state);
    await assertSpecialPowerOfAttorneyValuesFit(values);
    const output = await fillMasterPdf(master, SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.map(field => ({
      key: field.key, label: field.label, type: field.type, required: field.required, defaultValue: null,
      occurrences: field.occurrences.map(occurrence => ({ ...occurrence, riskType: null, requiresManualReview: false, reviewedByPartner: true, safeReplacementConfirmed: true })),
    })), values);
    const result = await PDFDocument.load(output, { updateMetadata: false });
    expect(result.getPages()).toHaveLength(SPECIAL_POWER_OF_ATTORNEY.pageCount);
    for (const page of result.getPages()) {
      expect(page.getWidth()).toBe(SPECIAL_POWER_OF_ATTORNEY.pageWidth);
      expect(page.getHeight()).toBe(SPECIAL_POWER_OF_ATTORNEY.pageHeight);
    }
    await expect(assertSpecialPowerOfAttorneyValuesFit({ ...values, 'schedule.boundary_east': 'A deliberately overlong boundary description that cannot fit its approved line without changing the source layout' })).rejects.toThrow(/shorten the value/i);
    if (process.env.SPA_QA_OUTPUT) {
      await fs.mkdir(path.dirname(process.env.SPA_QA_OUTPUT), { recursive: true });
      await fs.writeFile(process.env.SPA_QA_OUTPUT, output);
    }
  }, 60_000);
});
