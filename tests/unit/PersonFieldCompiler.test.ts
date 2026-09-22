import { describe, expect, it } from 'vitest';
import { DEFAULT_TRUST_STATE } from '../../src/types/trustDeedWizardTypes';
import { DEFAULT_WILL_STATE } from '../../src/types/willWizardTypes';
import { compileTrustDeed } from '../../src/utils/TrustDeedCompiler';
import { compileWill } from '../../src/utils/WillCompiler';

describe('person fields remain independent in guided deed compilers', () => {
  it('keeps Will testator honorific, relation prefix, and relation name in their separate source fields', () => {
    const state = structuredClone(DEFAULT_WILL_STATE);
    state.testator.title = 'Sri.';
    state.testator.fullName = 'Manish Gowda';
    state.testator.relationshipType = 'S/o.';
    state.testator.relationshipName = 'T. Govindappa';
    const html = compileWill(state);
    expect(html).toContain('data-field="testator.title" class="draft-var">Sri.</span>');
    expect(html).toContain('data-field="testator.relationshipType" class="draft-var">S/o.</span>');
    expect(html).toContain('data-field="testator.relationshipName" class="draft-var">T. Govindappa</span>');
  });

  it('keeps Trust Deed author honorific, relation prefix, and relation name separate', () => {
    const state = structuredClone(DEFAULT_TRUST_STATE);
    state.author1.title = 'Smt.';
    state.author1.fullName = 'Author Example';
    state.author1.relationType = 'D/o.';
    state.author1.relationName = 'Parent Example';
    const html = compileTrustDeed(state);
    expect(html).toContain('data-field="author_1.title" class="draft-var">Smt.</span>');
    expect(html).toContain('data-field="author_1.relation_type" class="draft-var">D/o.</span>');
    expect(html).toContain('data-field="author_1.relation_name" class="draft-var">Parent Example</span>');
  });
});
