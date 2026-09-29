import { describe, expect, it } from 'vitest';
import {
  hasApprovedReleaseDeedKannadaContent,
  RELEASE_DEED_STATIC_CONTENT_VERSION,
  RELEASE_DEED_TRANSLATIONS,
} from '../../shared/localization/releaseDeed';
import { DocumentLanguage } from '../../shared/localization/types';
import { compileReleaseDeed } from '../../src/utils/ReleaseDeedCompiler';
import { DEFAULT_RELEASE_DEED_WIZARD_STATE } from '../../src/types/releaseDeedWizardTypes';

describe('Release Deed static localization gate', () => {
  it('exposes the explicitly approved draft static content for version 1.0', () => {
    expect(RELEASE_DEED_STATIC_CONTENT_VERSION).toBe('1.0');
    expect(RELEASE_DEED_TRANSLATIONS['1.0']?.kn).toBeDefined();
    expect(hasApprovedReleaseDeedKannadaContent()).toBe(true);
  });

  it('compiles the approved static draft with Kannada document language', () => {
    const html = compileReleaseDeed({
      ...DEFAULT_RELEASE_DEED_WIZARD_STATE,
      releasors: [{ ...DEFAULT_RELEASE_DEED_WIZARD_STATE.releasors[0], name: 'Ravi' }],
      releaseeName: 'Sita',
      propertyDescription: 'Road from A',
    }, {
      language: DocumentLanguage.KN,
      translatedValues: {
        'releasors__0__name': 'ರವಿ',
        releaseeName: 'ಸೀತಾ',
        propertyDescription: 'ಎ ರಸ್ತೆಯಿಂದ ಸಂಪರ್ಕ ಹೊಂದಿರುವ ಆಸ್ತಿ',
      },
    });
    expect(html).toContain('<html lang="kn">');
    expect(html).toContain('ಹಕ್ಕು ಬಿಡುಗಡೆ ಪತ್ರ');
    expect(html).toContain('ರವಿ');
    expect(html).toContain('ಸೀತಾ');
    expect(html).toContain('ಎ ರಸ್ತೆಯಿಂದ ಸಂಪರ್ಕ ಹೊಂದಿರುವ ಆಸ್ತಿ');
    expect(html).not.toContain('Road from A');
    expect(html).not.toContain('In consideration thereof, the Releasors');
    expect(html).not.toContain('The Releasors hereby relinquish');
    expect(html).not.toContain('SCHEDULE PROPERTY');
  });
});
