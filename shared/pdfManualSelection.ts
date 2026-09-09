export interface PdfSelectionLine {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  spanId: string;
}

export interface PdfTextSelection {
  page: number;
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  left: number;
  selectedText: string;
  spanIds: string[];
  lineRects: PdfSelectionLine[];
}

export interface SelectionScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SelectionViewport {
  convertToPdfPoint(x: number, y: number): [number, number];
}

export function mergeSelectionRects(rects: SelectionScreenRect[]): SelectionScreenRect | null {
  const valid = rects.filter((rect) =>
    Number.isFinite(rect.left) && Number.isFinite(rect.top) &&
    Number.isFinite(rect.right) && Number.isFinite(rect.bottom) &&
    rect.right > rect.left && rect.bottom > rect.top
  );
  if (!valid.length) return null;
  return {
    left: Math.min(...valid.map((rect) => rect.left)),
    top: Math.min(...valid.map((rect) => rect.top)),
    right: Math.max(...valid.map((rect) => rect.right)),
    bottom: Math.max(...valid.map((rect) => rect.bottom)),
  };
}

export function screenRectToPdfSelection(
  rect: SelectionScreenRect,
  viewport: SelectionViewport,
  page: number,
  pageWidth: number,
  pageHeight: number,
  selectedText: string,
  spanIds: string[],
  lineRects: PdfSelectionLine[] = [],
): PdfTextSelection {
  const [pdfX1, pdfY1] = viewport.convertToPdfPoint(rect.left, rect.top);
  const [pdfX2, pdfY2] = viewport.convertToPdfPoint(rect.right, rect.bottom);
  const x = Math.min(pdfX1, pdfX2);
  const y = Math.min(pdfY1, pdfY2);
  const width = Math.abs(pdfX2 - pdfX1);
  const height = Math.abs(pdfY2 - pdfY1);
  return {
    page,
    pageWidth,
    pageHeight,
    x,
    y,
    width,
    height,
    top: rect.top,
    left: rect.left,
    selectedText,
    spanIds: [...new Set(spanIds)],
    lineRects,
  };
}

export function validatePdfTextSelection(selection: Partial<PdfTextSelection> | null | undefined): string | null {
  if (!selection) return 'Select text in the PDF first.';
  if (!selection.selectedText?.trim()) return 'The selection is empty.';
  if (!selection.page || selection.page < 1) return 'The selection has no valid page.';
  if (!selection.spanIds?.length) return 'The selection has no usable PDF text geometry.';
  const numbers = [selection.pageWidth, selection.pageHeight, selection.x, selection.y, selection.width, selection.height];
  if (numbers.some((value) => typeof value !== 'number' || !Number.isFinite(value))) return 'The selection coordinates are invalid.';
  const { width, height, pageWidth, pageHeight, x, y } = selection as Pick<PdfTextSelection, 'width' | 'height' | 'pageWidth' | 'pageHeight' | 'x' | 'y'>;
  if (width <= 0 || height <= 0 || pageWidth <= 0 || pageHeight <= 0) return 'The selection geometry is empty.';
  const epsilon = 0.01;
  if (x < -epsilon || y < -epsilon || x + width > pageWidth + epsilon || y + height > pageHeight + epsilon) {
    return 'The selection falls outside the PDF page.';
  }
  return null;
}
