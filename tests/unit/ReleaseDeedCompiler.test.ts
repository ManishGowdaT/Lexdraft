import { describe, expect, it } from 'vitest';
import { compileReleaseDeed } from '../../src/utils/ReleaseDeedCompiler';
import { DEFAULT_RELEASE_DEED_WIZARD_STATE } from '../../src/types/releaseDeedWizardTypes';
import { sanitizeReleaseDeedHtml } from '../../server/src/utils/sanitize';

const completeState = {
  ...DEFAULT_RELEASE_DEED_WIZARD_STATE,
  executionDate: '2026-09-11',
  releasors: [
    { ...DEFAULT_RELEASE_DEED_WIZARD_STATE.releasors[0], name: 'Asha', relationshipToReleasee: 'mother', address: 'First address' },
    { ...DEFAULT_RELEASE_DEED_WIZARD_STATE.releasors[0], id: 'releasor-2', name: 'Bharat', relationshipToReleasee: 'brother', address: 'Second address' },
    { ...DEFAULT_RELEASE_DEED_WIZARD_STATE.releasors[0], id: 'releasor-3', name: 'Chitra', relationshipToReleasee: 'sister', address: 'Third address' },
  ],
  releaseeName: 'Dev',
  releaseeAddress: 'Releasee address',
  hasPriorOwnershipChain: true,
  acquisitionType: 'gift_deed' as const,
  acquisitionDate: '2020-01-02',
  executingAuthority: 'Authority',
  docNumber: 'D-1',
  registrationDate: '2020-01-03',
  subRegistrarOffice: 'Office',
  hasOriginalOwnerDeceased: true,
  deceasedOwnerName: 'Original Owner',
  dateOfDeath: '2019-01-04',
  modeOfDeath: 'intestate' as const,
  khatadharName: 'Asha',
  khataMutationBasis: 'inheritance',
  hasLitigation: true,
  priorInstrumentChallenged: 'Gift deed D-1',
  trialCourtName: 'Trial Court',
  suitNumber: 'OS 1/2020',
  suitDismissalDate: '2021-02-03',
  appealNumber: 'RFA 2/2021',
  mediationReferred: true,
  hasPropertyExchange: true,
  exchangePropertyDescription: 'First exchange paragraph.\n\nSecond exchange paragraph.',
  lifeInterestGrantee: 'Asha',
  remainderBeneficiaries: 'Bharat and Chitra',
  hasMonetaryConsideration: true,
  monetaryAmount: 'Rs. 1,00,000/-',
  monthlyMaintenance: 'Rs. 10,000/-',
  maintenanceBeneficiary: 'Asha',
  maintenanceDuration: 'for life',
  siteNumber: '63',
  propertyDescription: 'Schedule description',
  boundaryEast: 'Road',
  boundaryWest: 'Site 64',
  boundaryNorth: 'Site 62',
  boundarySouth: 'Road',
  familyRelationshipNote: 'mother, brother and sister',
  originalOwnerName: 'Sri K.T. Shankar',
};

describe('Release Deed compiler', () => {
  it('compiles all conditional sections and generates family relationships for three releasors', () => {
    const html = compileReleaseDeed(completeState);

    expect(html).toContain('data-release-deed-template="release-deed"');
    expect(html).toContain('<style>');
    expect(html).toContain('Bookman Old Style');
    expect(html).toContain("data.type!=='lexdraft-scroll-to'");
    expect(html).toContain('sessionStorage.setItem(ACTIVE_KEY');
    expect(html).toContain('data-section="releasors"');
    expect(html).toContain('data-section="witnessesSigning"');
    expect(html).toContain('mother, brother and sister');
    expect(html).toContain('Gift deed');
    expect(html).toContain('Trial Court');
    expect(html).toContain('First exchange paragraph.');
    expect(html).toContain('Second exchange paragraph.');
    expect(html).toContain('Rs. 1,00,000/-');
    expect(html).toContain('The relasors further covenants');
    expect(html).toContain('the relasee herein');
    expect(html).toContain('Sri K.T. Shankar');
    expect(html).toContain('<span class="party-number">1.</span>');
    expect(html).toContain('<span class="party-number">2.</span>');
    expect(html).toContain('<span class="party-number">3.</span>');
    expect(html).toContain('<p class="witness-item">1. <span data-field="witnesses.0.name"');
    expect(html).toContain('<p class="witness-item">2. <span data-field="witnesses.1.name"');
    expect(html).not.toContain('witness1Name');
    expect(html).not.toContain('witness2Name');
    expect((html.match(/class="clause"/g) || []).length).toBeGreaterThanOrEqual(8);
  });

  it('renders repeatable witness names with continuous numbering and supports removing all', () => {
    const named = compileReleaseDeed({
      ...DEFAULT_RELEASE_DEED_WIZARD_STATE,
      witnesses: [
        { id: 'w1', name: 'Witness One' },
        { id: 'w2', name: 'Witness Two' },
        { id: 'w3', name: 'Witness Three' },
      ],
    });
    expect(named).toContain('data-field="witnesses.0.name"');
    expect(named).toContain('Witness One');
    expect(named).toContain('data-field="witnesses.1.name"');
    expect(named).toContain('Witness Two');
    expect(named).toContain('<p class="witness-item">3. <span data-field="witnesses.2.name"');
    expect(named).toContain('Witness Three');
    expect(named).toContain('<p class="witness-label">WITNESSES:</p>');

    const preview = compileReleaseDeed({
      ...DEFAULT_RELEASE_DEED_WIZARD_STATE,
      witnesses: [
        { id: 'w1', name: 'Witness One' },
        { id: 'w2', name: 'Witness Two' },
        { id: 'w3', name: 'Witness Three' },
      ],
    }, { interactive: true });
    expect(preview).toContain('<p class="witness-item">3. <span data-field="witnesses.2.name"');
    expect(sanitizeReleaseDeedHtml(named)).toContain('Witness Three');

    const withoutWitnesses = compileReleaseDeed({ ...DEFAULT_RELEASE_DEED_WIZARD_STATE, witnesses: [] });
    expect(withoutWitnesses).not.toContain('data-field="witnesses.0.name"');
    expect(withoutWitnesses).not.toContain('data-field="witnesses.1.name"');
  });

  it('compiles a clean living-co-owners case without conditional recital fragments', () => {
    const html = compileReleaseDeed({
      ...DEFAULT_RELEASE_DEED_WIZARD_STATE,
      releasors: [{ ...DEFAULT_RELEASE_DEED_WIZARD_STATE.releasors[0] }],
    });

    expect(html).toContain('SCHEDULE PROPERTY');
    expect(html).not.toContain('___________');
    expect(html).toContain('NOW THIS DEED OF RELEASE WITNESSTH AS FOLLOWS:-');
    expect(html).not.toContain('the property was acquired by way of');
    expect(html).not.toContain('died on');
    expect(html).not.toContain('The dispute was before');
    expect(html).not.toContain('property/life-interest arrangement');
    expect(html).not.toContain('monetary consideration is');
    expect(html).not.toContain('related to the Releasee as');
    expect((html.match(/class="clause"/g) || []).length).toBeGreaterThanOrEqual(8);
  });

  it('uses template-scoped scroll restoration and keeps exact repeater targets for interactive previews', () => {
    const state = { ...completeState, releasors: completeState.releasors.slice(0, 2) };
    const html = compileReleaseDeed(state, { interactive: true });

    expect(html).toContain('data-field="releasors.1.name"');
    expect(html).toContain("ACTIVE_KEY='lexdraft_release_deed_active_target'");
    expect(html).toContain("POSITION_KEY='lexdraft_release_deed_preview_scroll_y'");
    expect(html).toContain('if(explicitTargetReceived)return');
    expect(html).toContain('event.source!==window.parent');
    expect(html).toContain('target.scrollIntoView');
  });

  it('shows stamp guidance only in preview and persists the full blank space', () => {
    const state = { ...DEFAULT_RELEASE_DEED_WIZARD_STATE, includeStampPaper: 'yes' as const };
    const preview = compileReleaseDeed(state, { interactive: true });
    const exported = compileReleaseDeed(state);
    const persisted = sanitizeReleaseDeedHtml(exported);
    const previewSlot = preview.match(/<div data-field="includeStampPaper"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';
    const persistedSlot = persisted.match(/<div data-field="includeStampPaper"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';

    expect(DEFAULT_RELEASE_DEED_WIZARD_STATE.includeStampPaper).toBe('no');
    expect(previewSlot).toContain('SPACE FOR STAMP PAPER');
    expect(persistedSlot).toBeTruthy();
    expect(persistedSlot).not.toContain('SPACE FOR STAMP PAPER');
    expect(persisted).toContain('.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;');
    expect(persisted.indexOf('class="stamp-paper-space"')).toBeLessThan(persisted.indexOf('RELEASE DEED</p>'));
    expect(persisted).not.toMatch(/<img\b|data:image\//i);
  });
});
