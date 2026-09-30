import { describe, expect, it } from 'vitest';
import { DEFAULT_TRUST_STATE } from '../../src/types/trustDeedWizardTypes';
import { compileTrustDeed } from '../../src/utils/TrustDeedCompiler';

describe('Trust Deed preview auto-scroll', () => {
  it('targets stable preview fields and restores the target or manual scroll position', () => {
    const preview = compileTrustDeed(DEFAULT_TRUST_STATE, { interactive: true });
    const exported = compileTrustDeed(DEFAULT_TRUST_STATE);

    expect(preview).toContain("data.type==='lexdraft-scroll-to'");
    expect(preview).toContain("item.getAttribute('data-field')===data.fieldKey");
    expect(preview).toContain('lexdraft_trust_deed_active_target');
    expect(preview).toContain('sessionStorage.removeItem(ACTIVE_KEY)');
    expect(preview).toContain('var programmatic=false');
    expect(preview).toContain('data.smooth=false;data.flash=false');
    expect(preview).toContain('data-field="execution.date"');
    expect(exported).not.toContain('lexdraft-scroll-to');
  });
});
