export const DOCX_REQUIRED_ENTRIES = ['[Content_Types].xml', 'word/document.xml', 'word/_rels/document.xml.rels'];
export const DOCX_MAX_BYTES = 25 * 1024 * 1024;
export const DOCX_MAX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;

export function validateManualDocxPackage(fileName: string, mimeType: string, size: number, entries: string[], uncompressedSize: number): string | null {
  if (!fileName.toLowerCase().endsWith('.docx')) return 'Manual mode accepts DOCX files only.';
  if (size <= 0) return 'The DOCX file is empty.';
  if (size > DOCX_MAX_BYTES) return 'The DOCX file exceeds the 25MB limit.';
  if (mimeType && !['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream'].includes(mimeType)) return 'The selected file is not a valid DOCX document.';
  if (!entries.includes('word/document.xml') || !entries.includes('[Content_Types].xml')) return 'The DOCX package is missing required OOXML parts.';
  if (uncompressedSize > DOCX_MAX_UNCOMPRESSED_BYTES) return 'The DOCX package is too large to process safely.';
  if (entries.some((entry) => entry.startsWith('/') || entry.split('/').some((part) => part === '..'))) return 'The DOCX package contains an unsafe path.';
  return null;
}
