import { describe, expect, it } from 'vitest';
import {
  buildClassificationPrompt,
  classifyCandidates,
  validateClassificationResponse,
} from '../../server/src/services/ai/classify';
import { ClassificationProvider } from '../../server/src/services/ai/classify.types';
import { ExtractedCandidate } from '../../server/src/services/pdf-extraction/types';

const candidates: ExtractedCandidate[] = [
  {
    candidateId: 'cand-1',
    text: 'Vendor details\nAddress line',
    page: 1,
    bbox: { x: 10, y: 20, width: 100, height: 30 },
    confidence: 0.9,
    signalType: 'color',
  },
  {
    candidateId: 'cand-2',
    text: '5 March 2020',
    page: 1,
    bbox: { x: 10, y: 60, width: 100, height: 12 },
    confidence: 0.9,
    signalType: 'placeholder',
  },
];

const validResponse = [
  { candidateId: 'cand-1', key: 'vendorDetails', label: 'Vendor Details', type: 'multiline', required: true, section: 'Parties', confidence: 0.95 },
  { candidateId: 'cand-2', key: 'agreementDate', label: 'Agreement Date', type: 'date', required: true, section: 'Timeline', confidence: 0.91 },
];

describe('Phase 2 AI classification contracts', () => {
  it('sends bounded geometry and context so nearby party blocks remain distinguishable', () => {
    const prompt = buildClassificationPrompt(candidates, 'Agreement');
    expect(prompt).toContain('cand-1');
    expect(prompt).toContain('Vendor details');
    expect(prompt).toContain('"geometry"');
    expect(prompt).toContain('"page"');
    expect(prompt).toContain('bounded context');
    expect(prompt).toContain('ONE indivisible field');
  });

  it('rejects unknown candidate IDs', () => {
    expect(() => validateClassificationResponse([{ ...validResponse[0], candidateId: 'unknown' }], candidates)).toThrow(/unknown candidateId/i);
  });

  it('rejects coordinate-like classifier fields', () => {
    expect(() => validateClassificationResponse([{ ...validResponse[0], x: 10 }], candidates)).toThrow(/coordinate/i);
  });

  it('rejects duplicate candidate IDs', () => {
    expect(() => validateClassificationResponse([validResponse[0], validResponse[0]], candidates)).toThrow(/duplicate/i);
  });

  it('rejects responses that over-split candidates', () => {
    expect(() => validateClassificationResponse([...validResponse, { ...validResponse[0], candidateId: 'extra' }], candidates)).toThrow(/more items/i);
  });

  it('rejects unsupported types and invalid confidence', () => {
    expect(() => validateClassificationResponse([{ ...validResponse[0], type: 'phone' }], candidates)).toThrow(/unsupported variable type/i);
    expect(() => validateClassificationResponse([{ ...validResponse[0], confidence: 1.2 }], candidates)).toThrow(/confidence/i);
  });

  it('uses the fallback provider with the same candidate state and preserves section order', async () => {
    const calls: ExtractedCandidate[][] = [];
    const failing: ClassificationProvider = {
      name: 'gemini',
      model: 'test-gemini',
      classify: async (input) => { calls.push(input); throw new Error('quota'); },
    };
    const fallback: ClassificationProvider = {
      name: 'grok',
      model: 'test-grok',
      classify: async (input) => { calls.push(input); return validResponse.filter((item) => input.some((candidate) => candidate.candidateId === item.candidateId)); },
    };
    const result = await classifyCandidates(candidates, 'Agreement', { providers: [failing, fallback] });
    expect(result.provider).toBe('grok');
    expect(result.fallbackUsed).toBe(true);
    expect(result.sections.map((section) => section.title)).toEqual(['Parties', 'Timeline']);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toBe(calls[1]);
  });
});
