import { PDFDocument, rgb } from 'pdf-lib';
import { ExtractedCandidate } from './pdf-extraction/types';

/**
 * Diagnostic measurement showed that every candidate's bbox undercovers its
 * rendered red pixels by up to 2.38 px (bottom descenders), 1.62 px (top
 * ascenders) and 1.02 px (left anti-aliased fringe).  This is because
 * PDF.js extraction uses integer-rounded item bounds while glyph ink is
 * rendered with sub-pixel anti-aliasing that bleeds slightly beyond those
 * bounds.  MASK_PAD adds a safe, page-clamped expansion to every masking
 * rectangle so that ALL rendered red pixels — including anti-aliased edges —
 * are covered.  The value is intentionally conservative: at 3 PDF user-space
 * units (≈4 px at 1× scale) it covers the worst measured overflow with a 0.6
 * unit safety margin while staying well clear of adjacent black text (which in
 * a typical legal document is always ≥8 units away from a variable region).
 */
const MASK_PAD = 3; // PDF user-space units — covers measured max overflow of 2.38 px

export async function createMaskedPdf(masterPdf: Buffer, candidates: ExtractedCandidate[]): Promise<Buffer> {
  const document = await PDFDocument.load(masterPdf, { updateMetadata: false });
  for (const candidate of candidates) {
    const page = document.getPage(candidate.page - 1);
    if (!page) continue;
    const pageWidth = page.getWidth();
    const pageHeight = page.getHeight();

    // Expand the mask rectangle by MASK_PAD on every side, clamped to page.
    const maskX      = Math.max(0, candidate.bbox.x - MASK_PAD);
    const maskY_top  = Math.max(0, candidate.bbox.y - MASK_PAD);
    const maskRight  = Math.min(pageWidth,  candidate.bbox.x + candidate.bbox.width  + MASK_PAD);
    const maskBottom = Math.min(pageHeight, candidate.bbox.y + candidate.bbox.height + MASK_PAD);
    const maskWidth  = maskRight  - maskX;
    const maskHeight = maskBottom - maskY_top;

    // pdf-lib uses bottom-left origin; convert from PDF.js top-left.
    const pdfLibY = pageHeight - maskY_top - maskHeight;

    page.drawRectangle({
      x: maskX,
      y: pdfLibY,
      width:  maskWidth,
      height: maskHeight,
      color: rgb(1, 1, 1),
      opacity: 1,
      borderWidth: 0,
    });
  }
  return Buffer.from(await document.save({ useObjectStreams: false, addDefaultPage: false }));
}

