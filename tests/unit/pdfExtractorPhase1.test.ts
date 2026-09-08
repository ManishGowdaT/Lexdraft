import { describe, expect, it } from 'vitest';
import { detectFormattingSignals, detectPlaceholderPatterns, hasMeaningfulCandidateText, hasDistinctiveInk, isDistinctiveColor, mergeCandidateRegions, redInkSpans } from '../../server/src/services/pdf-extraction/pdfExtractor.service';
import { ExtractedCandidate, ExtractedTextRun } from '../../server/src/services/pdf-extraction/types';

const candidate = (id: string, text: string, y: number, signal: ExtractedCandidate['signalType'] = 'color'): ExtractedCandidate => ({
  candidateId: id,
  text,
  page: 1,
  bbox: { x: 100, y, width: 140, height: 12 },
  confidence: 0.9,
  signalType: signal,
});

const run = (text: string, y: number, x = 100): ExtractedTextRun => ({
  text,
  page: 1,
  x,
  y,
  width: 140,
  height: 12,
  fillColor: '#FF0000',
});

describe('Phase 1 PDF extraction contracts', () => {
  it('recognizes all supported placeholder signals without document-specific rules', () => {
    expect(detectPlaceholderPatterns('[VENDOR_NAME]')).toBe(true);
    expect(detectPlaceholderPatterns('__________')).toBe(true);
    expect(detectPlaceholderPatterns('{{propertyAddress}}')).toBe(true);
    expect(detectPlaceholderPatterns('<AMOUNT>')).toBe(true);
    expect(detectPlaceholderPatterns('ordinary boilerplate')).toBe(false);
  });

  it('recognizes distinctive color as an independent signal', () => {
    expect(isDistinctiveColor(1, 0, 0)).toBe(true);
    expect(isDistinctiveColor(0, 0, 0)).toBe(false);
  });

  it('accepts a run only when its own rendered glyph ink is predominantly red', () => {
    const pixels = new Uint8ClampedArray([0, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255]);
    const canvas = { width: 4, height: 1, getContext: () => ({ getImageData: () => ({ data: pixels }) }) };
    expect(hasDistinctiveInk(canvas, { ...run('black beside red', 0, 0), width: 4, height: 1 })).toBe(true);
    expect(redInkSpans(canvas, { ...run('black beside red', 0, 0), width: 4, height: 1 })[0]).toMatchObject({ x: 1, width: 3 });
    const redCanvas = { width: 3, height: 1, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 255, 250, 30, 30, 255, 230, 50, 50, 255]) }) }) };
    expect(hasDistinctiveInk(redCanvas, { ...run('red field', 0, 0), width: 3, height: 1 })).toBe(true);
    const blackCanvas = { width: 1, height: 1, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255]) }) }) };
    expect(hasDistinctiveInk(blackCanvas, { ...run('boilerplate', 0, 0), width: 1, height: 1 })).toBe(false);
  });

  it('rejects punctuation-only hits and uppercase headings as variable signals', () => {
    expect(hasMeaningfulCandidateText(',')).toBe(false);
    expect(detectFormattingSignals(
      [run('AGREEMENT OF SALE', 100)],
      [{ x: 100, y: 113, width: 140, height: 1 }],
      1,
    )).toHaveLength(0);
  });

  it('detects underlined text and blank ruled lines as formatting signals', () => {
    const signals = detectFormattingSignals(
      [run('Underlined field', 100)],
      [{ x: 100, y: 113, width: 140, height: 1 }, { x: 100, y: 160, width: 140, height: 1 }],
      1
    );
    expect(signals.some((signal) => signal.text === 'Underlined field')).toBe(true);
    expect(signals.some((signal) => signal.text === '__________')).toBe(true);
  });

  it('merges same-signal adjacent lines and preserves line breaks', () => {
    const result = mergeCandidateRegions(
      [candidate('a', 'Vendor Name', 100), candidate('b', 'W/o Parent', 116)],
      [run('Vendor Name', 100), run('W/o Parent', 116)]
    );
    expect(result).toHaveLength(1);
    expect(result[0].text).toBe('Vendor Name\nW/o Parent');
    expect(result[0].bbox.y).toBe(100);
    expect(result[0].bbox.height).toBe(28);
  });

  it('does not merge across an intervening non-candidate line', () => {
    const result = mergeCandidateRegions(
      [candidate('a', 'First block', 100), candidate('b', 'Second block', 140)],
      [run('First block', 100), { ...run('fixed boilerplate', 120), fillColor: '#000000' }, run('Second block', 140)]
    );
    expect(result).toHaveLength(2);
  });

  it('does not merge candidates with different detection signals', () => {
    const result = mergeCandidateRegions(
      [candidate('a', 'Red block', 100, 'color'), candidate('b', '[FIELD]', 116, 'placeholder')],
      [run('Red block', 100), run('[FIELD]', 116)]
    );
    expect(result).toHaveLength(2);
  });

  it('does not merge same-line red fields separated by fixed text', () => {
    const first = { ...candidate('a', 'Red one', 100), bbox: { x: 10, y: 100, width: 30, height: 12 } };
    const second = { ...candidate('b', 'Red two', 100), bbox: { x: 110, y: 100, width: 30, height: 12 } };
    expect(mergeCandidateRegions([first, second], [run('Red one', 100, 10), { ...run('fixed black prose', 100, 45), fillColor: '#000000' }, run('Red two', 100, 110)])).toHaveLength(2);
  });

  it('does not merge adjacent red blocks with different party roles', () => {
    const first = { ...candidate('vendor', 'Vendor address', 100), surroundingContext: 'VENDOR' };
    const second = { ...candidate('purchaser', 'Purchaser address', 116), surroundingContext: 'PURCHASER' };
    expect(mergeCandidateRegions([first, second])).toHaveLength(2);
  });
});
