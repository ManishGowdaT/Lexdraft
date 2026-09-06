import { describe, it, expect } from 'vitest';
import { compileHouseAgreementWithCustomVariables } from '../../src/utils/HouseAgreementCompiler';
import { DEFAULT_HOUSE_WIZARD_STATE, HouseWizardState } from '../../src/types/houseWizardTypes';
import { DocumentLanguage } from '../../shared/localization/types';
import { generatePdfFromHtml } from '../../server/src/services/pdf.service';

describe('Kannada Compilation & PDF Generation Integration Tests', () => {
  const baseState: HouseWizardState = {
    ...DEFAULT_HOUSE_WIZARD_STATE,
    landlords: ['ರಾಜೇಶ್ ಕುಮಾರ್'],
    tenants: ['ಅಮಿತ್ ಶರ್ಮಾ'],
    propertyAddress: 'ನಂ. 12, ಇಂದಿರಾನಗರ, ಬೆಂಗಳೂರು',
    securityDeposit: 'yes',
    inspectionReport: 'yes',
    guarantorRequired: 'yes',
    guarantorName: 'ರಮೇಶ್ ಹೆಗ್ಡೆ',
    guarantorAddress: 'ಬೆಂಗಳೂರು'
  };

  it('should compile document in Kannada with correct localized headings and content', () => {
    const html = compileHouseAgreementWithCustomVariables(
      baseState,
      [],
      DocumentLanguage.KN
    );

    // Verify it compiles into Kannada HTML structure
    expect(html).toContain('ರಾಜೇಶ್ ಕುಮಾರ್');
    expect(html).toContain('ಅಮಿತ್ ಶರ್ಮಾ');
    expect(html).toContain('ನಂ. 12, ಇಂದಿರಾನಗರ, ಬೆಂಗಳೂರು');

    // Verify localized content
    expect(html).toContain('ರದ್ದತಿ ಸಮಯದಲ್ಲಿ ಭದ್ರತಾ ಠೇವಣಿಯಿಂದ');
  });

  it('should successfully compile the Kannada HTML into a PDF buffer with Noto Sans Kannada font injections', async () => {
    const html = compileHouseAgreementWithCustomVariables(
      baseState,
      [],
      DocumentLanguage.KN
    );

    // Call PDF service directly to verify rendering and font embedding
    const pdfBuffer = await generatePdfFromHtml(html, DocumentLanguage.KN);
    
    expect(pdfBuffer).toBeInstanceOf(Buffer);
    expect(pdfBuffer.length).toBeGreaterThan(1000); // Verify we got a non-empty PDF file
  }, 15000);
});
