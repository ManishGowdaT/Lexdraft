import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
  type SpecialPowerOfAttorneyFormState,
} from '../../shared/specialPowerOfAttorney';
import { compileSpecialPowerOfAttorney } from '../../src/utils/SpecialPowerOfAttorneyCompiler';
import { sanitizeSpecialPowerOfAttorneyHtml } from '../../server/src/utils/sanitize';

const fixture: SpecialPowerOfAttorneyFormState = {
  ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
  executionDate: '2026-09-19', executionPlace: 'Bengaluru',
  principalTitle: 'Sri', principalName: 'Asha Example', principalRelationType: 'D/o', principalRelationName: 'Parent Example', principalAge: '46', principalAddressLine1: 'First Sample Street', principalAddressLine2: 'Bengaluru 560001',
  attorneyTitle: 'Smt.', attorneyName: 'Ravi Sample', attorneyRelationType: 'S/o', attorneyRelationName: 'Guardian Example', attorneyAge: '41', attorneyAddressLine1: 'Second Sample Street', attorneyAddressLine2: 'Mysuru 570001',
  appellantName: 'Appellant Example', appealNumber: 'AP/2026/17', authorityName: 'Example Appellate Authority', authorityShortName: 'Example AA', authorityLocation: 'Bengaluru', respondentOrdinal: '2nd', absenceReason: 'medical treatment',
  propertyNumber: '42/7', measurement: '30 x 40 feet', boundaryEast: 'Public road', boundaryWest: 'Site 42/6', boundarySouth: 'Public road', boundaryNorth: 'Site 42/8', witness1Name: 'First Witness Name', witness2Name: 'Second Witness Name',
};

describe('Special Power of Attorney HTML compiler', () => {
  it('compiles a complete sample-free document with synchronized source values and all ten powers', () => {
    const html = compileSpecialPowerOfAttorney(fixture);
    expect(html).toContain('<title>Special Power of Attorney</title>');
    expect(html).toContain('<span data-field="execution.date" class="draft-var">19th</span> Day of <span data-field="execution.month_year" class="draft-var">September 2026</span> at <span data-field="execution.place"');
    expect(html).toContain('Appellant Example');
    expect(html).toContain('AP/2026/17');
    expect(html.match(/data-field="case_context\.appeal_number"/g)).toHaveLength(2);
    expect(html).toContain('Example AA');
    expect(html).toContain('Bengaluru');
    expect(html).toContain('Ravi Sample');
    expect(html).toContain('medical treatment');
    expect(html).toContain('Site 42/8');
    expect(html).toContain('1. <span data-field="witnesses.witness_1_name" class="draft-var">First Witness Name</span>');
    expect(html).toContain('2. <span data-field="witnesses.witness_2_name" class="draft-var">Second Witness Name</span>');
    expect(html.match(/class="power-number"/g)).toHaveLength(10);
    expect(html).toContain('to file objection and written arguments');
    expect(html).toContain('Stamp duty paid as per Article 41(f) of the Schedule to the Karnataka Stamp Act, 1957.');
    for (const sample of ['Govindappa', 'Hanumantha Raju', 'Kavitha', 'Bengaluru Rural']) expect(html).not.toContain(sample);
  });

  it('escapes user values and keeps mapped keys out of visible legal wording', () => {
    const html = compileSpecialPowerOfAttorney({ ...fixture, principalName: '<script>alert("x")</script>' });
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert("x")</script>');
    const visibleText = html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    expect(visibleText).not.toContain('principal.full_name');
    expect(visibleText).not.toContain('case_context.authority_short_name');
  });

  it('keeps empty optional titles empty without adding sample data', () => {
    const html = compileSpecialPowerOfAttorney({ ...fixture, principalTitle: '', attorneyTitle: '' });
    expect(html).toContain('class="draft-var field-empty">&nbsp;</span>');
    expect(html).not.toContain('Example Principal');
    expect(html).not.toContain('Example Attorney');
  });

  it('preserves the complete HTML shell, stylesheet, and field markers when saved while stripping scripts', () => {
    const html = compileSpecialPowerOfAttorney(fixture).replace('</body>', '<script>alert(1)</script></body>');
    const saved = sanitizeSpecialPowerOfAttorneyHtml(html);
    expect(saved).toContain('data-special-power-of-attorney="v1"');
    expect(saved).toContain('data-field="case_context.appeal_number"');
    expect(saved).toContain('data-field="witnesses.witness_1_name"');
    expect(saved).toContain('.page{');
    expect(saved).not.toContain('<script');
  });

  it('shows stamp guidance only in preview and preserves a blank full-size slot on save', () => {
    const state = { ...fixture, stampPaperSpace: 'yes' as const };
    const preview = compileSpecialPowerOfAttorney(state, { interactive: true });
    const saved = sanitizeSpecialPowerOfAttorneyHtml(compileSpecialPowerOfAttorney(state));
    const slot = (html: string) => html.match(/<div data-field="stampPaperSpace"[^>]*>([\s\S]*?)<\/div>/)?.[0] || '';

    expect(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE.stampPaperSpace).toBe('no');
    expect(slot(preview)).toContain('SPACE FOR STAMP PAPER');
    expect(slot(saved)).toBeTruthy();
    expect(slot(saved)).not.toContain('SPACE FOR STAMP PAPER');
    expect(saved).toContain('aspect-ratio:763 / 321;margin:0 0 24pt');
    expect(saved.indexOf('class="stamp-paper-space"')).toBeLessThan(saved.indexOf('<h1 class="title">'));
    expect(saved).not.toMatch(/<img\b|data:image\//i);
  });
});
