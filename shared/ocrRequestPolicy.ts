/** Scoped to document-extraction requests; other application requests keep their existing limits. */
export const OCR_BROWSER_TIMEOUT_MS = 150_000;
export const OCR_SERVER_TIMEOUT_MS = 125_000;
export const OCR_EXTRACTION_TIMEOUT_MS = 120_000;
export const OCR_PAGE_TIMEOUT_MS = 45_000;
// Allow a Render cold start while leaving one full OCR page budget.
export const OCR_READINESS_TIMEOUT_MS = 75_000;
export const OCR_MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
// Multipart headers and boundaries are outside Multer's per-file byte limit.
export const OCR_MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024;

export function isOcrExtractionPath(path: string): boolean {
  return /^\/(?:partner\/[^/?]+\/document-extractions|lawyer\/[^/?]+\/document-extractions|client\/intake-drafts\/[^/?]+\/document-extractions|client\/requests\/[^/?]+\/intake-document-extractions)(?:\?|$)/.test(path);
}
