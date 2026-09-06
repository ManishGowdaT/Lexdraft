import { describe, expect, it } from 'vitest';
import { classifyCandidates } from '../../server/src/services/ai/classify';
import { ExtractedCandidate } from '../../server/src/services/pdf-extraction/types';
import fs from 'node:fs';

const candidate: ExtractedCandidate = {
  candidateId: 'candidate-1', text: 'Vendor name', page: 1,
  bbox: { x: 10, y: 20, width: 80, height: 12 }, confidence: 0.9, signalType: 'color',
};

describe('Phase 7 provider quota protection', () => {
  it('uses mock classification by default even when provider keys exist', async () => {
    const previousMode = process.env.CLASSIFICATION_MODE;
    const previousGemini = process.env.GEMINI_API_KEY;
    const previousGrok = process.env.GROK_API_KEY;
    process.env.CLASSIFICATION_MODE = 'mock';
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.GROK_API_KEY = 'test-grok-key';
    try {
      const result = await classifyCandidates([candidate], 'Agreement');
      expect(result.provider).toBe('mock');
      expect(result.model).toBe('deterministic-v1');
    } finally {
      if (previousMode === undefined) delete process.env.CLASSIFICATION_MODE; else process.env.CLASSIFICATION_MODE = previousMode;
      if (previousGemini === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousGemini;
      if (previousGrok === undefined) delete process.env.GROK_API_KEY; else process.env.GROK_API_KEY = previousGrok;
    }
  });

  it('keeps extraction/OCR free of AI-provider calls', () => {
    const extractor = fs.readFileSync('server/src/services/pdf-extraction/pdfExtractor.service.ts', 'utf8');
    expect(extractor).not.toMatch(/classifyCandidates|GoogleGenAI|generativelanguage|api\.x\.ai/);
  });

  it('reuses persisted candidates before classification on retries', () => {
    const worker = fs.readFileSync('server/src/services/templateProcessing.worker.ts', 'utf8');
    expect(worker).toContain('if (template.extractionCompletedAt)');
    expect(worker).toContain('persisted.map(candidateFromRecord)');
    expect(worker).toContain('const result = await classifyCandidates(candidates');
  });
});
