import { describe, expect, it } from 'vitest';
import { mergeSelectionRects, screenRectToPdfSelection, validatePdfTextSelection } from '../../shared/pdfManualSelection';

describe('manual PDF selection geometry', () => {
  it('merges multiple selected line rectangles', () => {
    expect(mergeSelectionRects([{ left: 5, top: 10, right: 40, bottom: 20 }, { left: 5, top: 22, right: 50, bottom: 32 }])).toEqual({ left: 5, top: 10, right: 50, bottom: 32 });
  });
  it('converts viewport selection coordinates to PDF points', () => {
    const selection = screenRectToPdfSelection({ left: 10, top: 20, right: 110, bottom: 60 }, { convertToPdfPoint: (x, y) => [x / 2, (500 - y) / 2] }, 2, 200, 250, 'A selected phrase', ['span-1']);
    expect(selection).toMatchObject({ page: 2, x: 5, y: 220, width: 50, height: 20 });
    expect(validatePdfTextSelection(selection)).toBeNull();
  });
  it('rejects empty, geometry-less, and out-of-bounds selections', () => {
    expect(validatePdfTextSelection(null)).toBeTruthy();
    expect(validatePdfTextSelection({ selectedText: 'x', page: 1, pageWidth: 100, pageHeight: 100, x: 1, y: 1, width: 4, height: 4, spanIds: [] })).toBeTruthy();
    expect(validatePdfTextSelection({ selectedText: 'x', page: 1, pageWidth: 100, pageHeight: 100, x: 1, y: 98, width: 4, height: 4, spanIds: ['s'] })).toContain('outside');
  });
});
