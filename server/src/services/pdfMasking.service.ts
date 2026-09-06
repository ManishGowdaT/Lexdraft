import { PDFDocument, rgb } from 'pdf-lib';
import { ExtractedCandidate } from './pdf-extraction/types';

/**
 * Creates the preview-only masked PDF from the immutable master bytes.
 * PDF.js extraction coordinates use a top-left origin; pdf-lib uses bottom-left.
 */
export async function createMaskedPdf(masterPdf: Buffer, candidates: ExtractedCandidate[]): Promise<Buffer> {
  const document = await PDFDocument.load(masterPdf, { updateMetadata: false });
  for (const candidate of candidates) {
    const page = document.getPage(candidate.page - 1);
    if (!page) continue;
    const pageHeight = page.getHeight();
    page.drawRectangle({
      x: candidate.bbox.x,
      y: pageHeight - candidate.bbox.y - candidate.bbox.height,
      width: candidate.bbox.width,
      height: candidate.bbox.height,
      color: rgb(1, 1, 1),
      opacity: 1,
      borderWidth: 0,
    });
  }
  return Buffer.from(await document.save({ useObjectStreams: false, addDefaultPage: false }));
}
