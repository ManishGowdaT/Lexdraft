import { describe, expect, it } from 'vitest';
import { DEFAULT_LEASE_STATE } from '../../src/types/leaseAgreementWizardTypes';
import { compileLeaseAgreement } from '../../src/utils/LeaseAgreementCompiler';

describe('Lease Agreement auto-scroll preview bridge', () => {
  it('adds target and scroll restoration messaging only to the interactive preview', () => {
    const interactive = compileLeaseAgreement(DEFAULT_LEASE_STATE, { interactive: true });
    const saved = compileLeaseAgreement(DEFAULT_LEASE_STATE);

    expect(interactive).toContain("data.type==='lexdraft-scroll-to'");
    expect(interactive).toContain("data.type==='lexdraft-restore-scroll'");
    expect(interactive).toContain("type:'lexdraft-preview-scroll-position'");
    expect(interactive).toContain('data-field="execution.executionDate"');
    expect(interactive).toContain('id="lease-terms"');
    expect(saved).not.toContain('lexdraft-scroll-to');
    expect(saved).not.toContain('lexdraft-preview-scroll-position');
  });
});
