import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ESignOption } from '../../src/components/agreements/ESignOption';
import { DEFAULT_GIFT_DEED_WIZARD_STATE } from '../../src/types/giftDeedWizardTypes';
import { DEFAULT_LEASE_STATE } from '../../src/types/leaseAgreementWizardTypes';
import { DEFAULT_MORTGAGE_STATE } from '../../src/types/mortgageDeedWizardTypes';
import { DEFAULT_TRUST_STATE } from '../../src/types/trustDeedWizardTypes';
import { DEFAULT_WILL_STATE } from '../../src/types/willWizardTypes';
import { compileGiftDeed } from '../../src/utils/GiftDeedCompiler';
import { compileLeaseAgreement } from '../../src/utils/LeaseAgreementCompiler';
import { compileMortgageDeed } from '../../src/utils/MortgageDeedCompiler';
import { compileTrustDeed } from '../../src/utils/TrustDeedCompiler';
import { compileWill } from '../../src/utils/WillCompiler';
import { DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE } from '../../shared/specialPowerOfAttorney';
import { compileSpecialPowerOfAttorney } from '../../shared/specialPowerOfAttorneyCompiler';

describe('guided document e-sign workflow metadata', () => {
  it('renders the same final-step checkbox label and explanatory note', () => {
    const markup = renderToStaticMarkup(
      <ESignOption id="requires-esign" checked onChange={() => undefined} />,
    );

    expect(markup).toContain('E-Sign Agreement Required');
    expect(markup).toContain('existing electronic-signing setup in Workflow Kanban');
    expect(markup).toContain('not a live Aadhaar integration');
    expect(markup).toContain('checked=""');
  });

  it('defaults new template workflow flags to manual signing', () => {
    expect(DEFAULT_GIFT_DEED_WIZARD_STATE.requiresEsign).toBe(false);
    expect(DEFAULT_MORTGAGE_STATE.requiresEsign).toBe(false);
    expect(DEFAULT_TRUST_STATE.requiresEsign).toBe(false);
    expect(DEFAULT_WILL_STATE.requiresEsign).toBe(false);
    expect(DEFAULT_LEASE_STATE.requiresEsign).toBe(false);
    expect(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE.requiresEsign).toBe(false);
  });

  it('does not change compiled legal content when only the workflow flag changes', () => {
    expect(compileGiftDeed({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, requiresEsign: true }))
      .toBe(compileGiftDeed(DEFAULT_GIFT_DEED_WIZARD_STATE));
    expect(compileMortgageDeed({ ...DEFAULT_MORTGAGE_STATE, requiresEsign: true }))
      .toBe(compileMortgageDeed(DEFAULT_MORTGAGE_STATE));
    expect(compileTrustDeed({ ...DEFAULT_TRUST_STATE, requiresEsign: true }))
      .toBe(compileTrustDeed(DEFAULT_TRUST_STATE));
    expect(compileWill({ ...DEFAULT_WILL_STATE, requiresEsign: true }))
      .toBe(compileWill(DEFAULT_WILL_STATE));
    expect(compileLeaseAgreement({ ...DEFAULT_LEASE_STATE, requiresEsign: true }))
      .toBe(compileLeaseAgreement(DEFAULT_LEASE_STATE));
    expect(compileSpecialPowerOfAttorney({ ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE, requiresEsign: true }))
      .toBe(compileSpecialPowerOfAttorney(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE));
  });
});
