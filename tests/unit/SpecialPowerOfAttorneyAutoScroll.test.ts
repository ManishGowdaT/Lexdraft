import { describe, expect, it } from 'vitest';
import { DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE } from '../../shared/specialPowerOfAttorney';
import { compileSpecialPowerOfAttorney } from '../../shared/specialPowerOfAttorneyCompiler';

describe('Special Power of Attorney auto-scroll bridge', () => {
  it('supports preview target scrolling and manual scroll restoration in interactive output', () => {
    const preview = compileSpecialPowerOfAttorney(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE, { interactive: true });
    const exported = compileSpecialPowerOfAttorney(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE);
    expect(preview).toContain("e.data.type==='lexdraft-scroll-to'");
    expect(preview).toContain("e.data.type==='lexdraft-restore-scroll'");
    expect(preview).toContain("type:'lexdraft-preview-scroll-position'");
    expect(preview).toContain('data-field="execution.date"');
    expect(exported).not.toContain('lexdraft-preview-scroll-position');
  });
});
