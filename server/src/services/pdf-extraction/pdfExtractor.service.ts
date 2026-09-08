import { ocrClient } from './ocrClient.service';
import {
  CandidateSignalType,
  DrawnLine,
  ExtractedCandidate,
  ExtractedPageResult,
  ExtractedTextRun,
  ExtractionPipelineResult,
  PdfLineMetric,
} from './types';

let pdfjsLib: any;

type SourceFontDescriptor = { family: string; weight: number; style: string };

function sourceFontDescriptors(pdfBuffer: Buffer | Uint8Array): Map<string, SourceFontDescriptor> {
  const raw = Buffer.from(pdfBuffer).toString('latin1');
  const names = [...raw.matchAll(/\/BaseFont\s*\/(?:[A-Z0-9]{6}\+)?([A-Za-z0-9._-]+)/g)]
    .map((match) => match[1])
    .filter((name, index, all) => all.indexOf(name) === index);
  const descriptors = new Map<string, SourceFontDescriptor>();
  for (const name of names) {
    const lower = name.toLowerCase();
    const family = lower.includes('times') ? 'Times New Roman'
      : lower.includes('courier') ? 'Courier New'
        : lower.includes('arial') || lower.includes('helvetica') ? 'Arial'
          : lower.includes('calibri') ? 'Calibri'
            : lower.includes('cambria') ? 'Cambria'
              : name;
    descriptors.set(name, {
      family,
      weight: /bold|black|heavy|semibold/i.test(name) ? 700 : 400,
      style: /italic|oblique/i.test(name) ? 'italic' : 'normal',
    });
  }
  return descriptors;
}

function descriptorForFont(fontName: string | undefined, descriptors: Map<string, SourceFontDescriptor>): SourceFontDescriptor | undefined {
  if (!fontName) return undefined;
  const index = /f(\d+)$/.exec(fontName)?.[1];
  const names = [...descriptors.keys()];
  return (index ? descriptors.get(names[Number(index) - 1]) : undefined) || descriptors.values().next().value;
}

async function getPdfJs(): Promise<any> {
  if (pdfjsLib) return pdfjsLib;
  pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjsLib;
}

export function isDistinctiveColor(r: number, g: number, b: number): boolean {
  const red = r <= 1 && g <= 1 && b <= 1 ? Math.round(r * 255) : Math.round(r);
  const green = r <= 1 && g <= 1 && b <= 1 ? Math.round(g * 255) : Math.round(g);
  const blue = r <= 1 && g <= 1 && b <= 1 ? Math.round(b * 255) : Math.round(b);
  // Color candidates are deliberately red-only.  A generic "saturated ink"
  // rule admitted unrelated coloured and neighbouring black content.
  return red >= 130 && red >= green * 1.7 && red >= blue * 1.7 && green <= 120 && blue <= 120;
}

/**
 * PDF.js text items do not have a stable one-to-one relationship with paint
 * operators. Sample rendered ink instead of assigning operator colors by
 * array index; this prevents a preceding red text object from coloring the
 * following black prose.
 */
export function hasDistinctiveInk(canvas: any, run: ExtractedTextRun): boolean {
  return redInkSpans(canvas, run).length > 0;
}

type RenderedRedSpan = { x: number; y: number; width: number; height: number; fillColor: string };

/** Returns tight spans from rendered glyph pixels, never an operator-list guess. */
export function redInkSpans(canvas: any, run: ExtractedTextRun): RenderedRedSpan[] {
  if (!canvas?.getContext) return [];
  const context = canvas.getContext('2d');
  if (!context?.getImageData) return [];
  const left = Math.max(0, Math.floor(run.x));
  const top = Math.max(0, Math.floor(run.y));
  const width = Math.min(Math.ceil(run.width), canvas.width - left);
  const height = Math.min(Math.ceil(run.height), canvas.height - top);
  if (width <= 0 || height <= 0) return [];
  const pixels = context.getImageData(left, top, width, height).data;
  const redColumns: Array<{ minY: number; maxY: number; red: number; green: number; blue: number; count: number }> = [];
  for (let x = 0; x < width; x += 1) redColumns.push({ minY: height, maxY: -1, red: 0, green: 0, blue: 0, count: 0 });
  for (let index = 0; index < pixels.length; index += 4) {
    const pixel = index / 4;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    const alpha = pixels[index + 3];
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    if (alpha <= 20 || (red > 245 && green > 245 && blue > 245)) continue;
    if (isDistinctiveColor(red, green, blue)) {
      const column = redColumns[x];
      column.minY = Math.min(column.minY, y);
      column.maxY = Math.max(column.maxY, y);
      column.red += red;
      column.green += green;
      column.blue += blue;
      column.count += 1;
    }
  }
  const spans: RenderedRedSpan[] = [];
  let start = -1;
  let end = -1;
  const flush = () => {
    if (start < 0 || end < start) return;
    const columns = redColumns.slice(start, end + 1).filter((column) => column.count > 0);
    const redPixels = columns.reduce((sum, column) => sum + column.count, 0);
    const inkPixels = Math.max(1, columns.length * height);
    if (redPixels < 3 || redPixels / inkPixels < 0.02) { start = -1; end = -1; return; }
    const minY = Math.min(...columns.map((column) => column.minY));
    const maxY = Math.max(...columns.map((column) => column.maxY));
    const red = columns.reduce((sum, column) => sum + column.red, 0) / redPixels;
    const green = columns.reduce((sum, column) => sum + column.green, 0) / redPixels;
    const blue = columns.reduce((sum, column) => sum + column.blue, 0) / redPixels;
    spans.push({ x: run.x + start, y: run.y + minY, width: end - start + 1, height: maxY - minY + 1, fillColor: rgbToHex(red, green, blue) });
    start = -1; end = -1;
  };
  for (let x = 0; x < redColumns.length; x += 1) {
    const active = redColumns[x].count > 0;
    if (active && start < 0) start = x;
    if (active) end = x;
    if (!active && start >= 0 && x - end > Math.max(2, Math.ceil(run.height * 0.3))) flush();
  }
  flush();
  return spans;
}

export function detectPlaceholderPatterns(text: string): boolean {
  const value = text.trim();
  return Boolean(
    value && (
      /_{2,}/.test(value) ||
      /\{\{[a-zA-Z0-9_.\-\s]+\}\}/.test(value) ||
      /\[[A-Z0-9_\-\s/]{2,}\]/.test(value) ||
      /<[A-Z0-9_\-\s/]{2,}>/.test(value)
    )
  );
}

export function hasMeaningfulCandidateText(text: string): boolean {
  return /[\p{L}\p{N}]/u.test(text.trim());
}

function isHeadingOnlyFormattingSignal(text: string): boolean {
  const value = text.trim();
  const words = value.split(/\s+/).filter(Boolean);
  return words.length >= 2 && /^[A-Z0-9][A-Z0-9\s.,:&()'-]*$/.test(value) && !detectPlaceholderPatterns(value);
}

function isRedFillColor(value: string | undefined): boolean {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || ''));
  if (!match) return false;
  const hex = match[1];
  return isDistinctiveColor(parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16));
}

export function detectFormattingSignals(
  textRuns: ExtractedTextRun[],
  drawnLines: DrawnLine[],
  pageNumber: number
): ExtractedCandidate[] {
  const candidates: ExtractedCandidate[] = [];
  for (let index = 0; index < textRuns.length; index += 1) {
    const run = textRuns[index];
    if (!hasMeaningfulCandidateText(run.text) || isHeadingOnlyFormattingSignal(run.text)) continue;
    const baseline = run.y + run.height;
    const right = run.x + run.width;
    const underline = drawnLines.find((line) => {
      const directlyBelow = line.y >= baseline - 2 && line.y <= baseline + 8;
      const overlap = Math.max(0, Math.min(right, line.x + line.width) - Math.max(run.x, line.x));
      return directlyBelow && overlap >= Math.min(run.width * 0.5, 20);
    });
    if (underline) {
      candidates.push({
        candidateId: `cand_p${pageNumber}_fmt_${index}`,
        text: run.text.trim(),
        page: pageNumber,
        bbox: { x: run.x, y: run.y, width: Math.max(run.width, underline.width), height: run.height },
        confidence: 0.88,
        signalType: 'formatting',
        fillColor: run.fillColor,
      });
    }
  }
  for (let index = 0; index < textRuns.length; index += 1) {
    const run = textRuns[index];
    if (/^_{2,}$/.test(run.text.trim())) {
      candidates.push({
        candidateId: `cand_p${pageNumber}_fmt_gap_${index}`,
        text: run.text.trim(),
        page: pageNumber,
        bbox: { x: run.x, y: run.y, width: run.width, height: run.height },
        confidence: 0.85,
        signalType: 'formatting',
        fillColor: run.fillColor,
      });
    }
  }
  for (let index = 0; index < drawnLines.length; index += 1) {
    const line = drawnLines[index];
    if (line.width < 30 || line.height > 4) continue;
    const hasTextAbove = textRuns.some((run) => {
      const yGap = line.y - (run.y + run.height);
      const overlap = Math.max(0, Math.min(line.x + line.width, run.x + run.width) - Math.max(line.x, run.x));
      return yGap >= -4 && yGap <= 10 && overlap > 10;
    });
    if (!hasTextAbove) {
      candidates.push({
        candidateId: `cand_p${pageNumber}_fmt_blank_${index}`,
        text: '__________',
        page: pageNumber,
        bbox: { x: line.x, y: Math.max(0, line.y - 12), width: line.width, height: Math.max(14, line.height + 12) },
        confidence: 0.8,
        signalType: 'formatting',
      });
    }
  }
  return candidates;
}

/** Merge extractor hits before AI sees them. Coordinates and boundaries remain extractor-owned. */
export function mergeCandidateRegions(
  candidates: ExtractedCandidate[],
  textRuns: ExtractedTextRun[] = [],
  verticalGapThreshold = 12
): ExtractedCandidate[] {
  const ordered = [...candidates].sort((a, b) => a.page - b.page || a.bbox.y - b.bbox.y || a.bbox.x - b.bbox.x);
  const merged: ExtractedCandidate[] = [];
  for (const candidate of ordered) {
    const compatible = merged
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.page === candidate.page && item.signalType === candidate.signalType && canMerge(item, candidate, textRuns, verticalGapThreshold));
    if (!compatible.length) {
      merged.push({ ...candidate });
      continue;
    }
    const primary = compatible[0].item;
    const sameLine = Math.abs(candidate.bbox.y - primary.bbox.y) <= Math.max(4, Math.min(primary.bbox.height, candidate.bbox.height) * 0.6);
    primary.text = sameLine ? `${primary.text} ${candidate.text}`.trim() : `${primary.text}\n${candidate.text}`;
    primary.bbox = union(primary.bbox, candidate.bbox);
    primary.confidence = Math.min(primary.confidence, candidate.confidence);
    if (primary.lineMetrics || candidate.lineMetrics) primary.lineMetrics = [...(primary.lineMetrics || []), ...(candidate.lineMetrics || [])];
    primary.surroundingContext = [primary.surroundingContext, candidate.surroundingContext].filter(Boolean).join(' ');
    // A later wide span can bridge two earlier spans that were not adjacent
    // in PDF.js reading order. Collapse that connected component now.
    for (let i = compatible.length - 1; i >= 1; i -= 1) {
      const duplicate = merged[compatible[i].index];
      if (duplicate === primary) continue;
      primary.text = `${duplicate.text}\n${primary.text}`.trim();
      primary.bbox = union(primary.bbox, duplicate.bbox);
      primary.confidence = Math.min(primary.confidence, duplicate.confidence);
      if (primary.lineMetrics || duplicate.lineMetrics) primary.lineMetrics = [...(duplicate.lineMetrics || []), ...(primary.lineMetrics || [])];
      primary.surroundingContext = [duplicate.surroundingContext, primary.surroundingContext].filter(Boolean).join(' ');
      merged.splice(compatible[i].index, 1);
    }
  }
  return merged;
}

function canMerge(previous: ExtractedCandidate, next: ExtractedCandidate, textRuns: ExtractedTextRun[], threshold: number): boolean {
  const previousRole = candidateRole(previous);
  const nextRole = candidateRole(next);
  if (previousRole && nextRole && previousRole !== nextRole) return false;
  if (previous.signalType === 'color' && next.signalType === 'color') {
    const previousRight = previous.bbox.x + previous.bbox.width;
    const nextRight = next.bbox.x + next.bbox.width;
    const horizontalOverlap = Math.max(0, Math.min(previousRight, nextRight) - Math.max(previous.bbox.x, next.bbox.x));
    const horizontalGap = Math.max(0, Math.max(previous.bbox.x, next.bbox.x) - Math.min(previousRight, nextRight));
    const verticalGap = next.bbox.y - (previous.bbox.y + previous.bbox.height);
    const overlapRatio = horizontalOverlap / Math.max(1, Math.min(previous.bbox.width, next.bbox.width));
    // Red spans are already paint-color filtered. For that signal, spatial
    // continuity is the only merge input; black text runs are never blockers.
    // This joins fragmented PDF text items from one multiline red block while
    // keeping distant red regions separate.
    return verticalGap <= Math.max(18, Math.min(previous.bbox.height, next.bbox.height) * 1.75) &&
      (verticalGap >= -Math.max(previous.bbox.height, next.bbox.height) || overlapRatio >= 0.08) &&
      (overlapRatio >= 0.08 || horizontalGap <= 24);
  }
  const sameLine = Math.abs(next.bbox.y - previous.bbox.y) <= Math.max(4, Math.min(previous.bbox.height, next.bbox.height) * 0.6);
  if (sameLine) {
    const gap = next.bbox.x - (previous.bbox.x + previous.bbox.width);
    // A contiguous red phrase can have a small PDF item gap; a field separated
    // by fixed prose must remain a separate candidate.
    return gap >= -2 && gap <= Math.max(18, Math.max(previous.bbox.height, next.bbox.height) * 1.5);
  }
  const gap = next.bbox.y - (previous.bbox.y + previous.bbox.height);
  if (gap < -2 || gap > threshold) return false;
  return !textRuns.some((run) => {
    const isBetween = run.y > previous.bbox.y + previous.bbox.height + 1 && run.y + run.height < next.bbox.y - 1;
    const overlapsBlock = run.x + run.width >= Math.min(previous.bbox.x, next.bbox.x) && run.x <= Math.max(previous.bbox.x + previous.bbox.width, next.bbox.x + next.bbox.width);
    return isBetween && overlapsBlock;
  });
}

function union(a: ExtractedCandidate['bbox'], b: ExtractedCandidate['bbox']): ExtractedCandidate['bbox'] {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const right = Math.max(a.x + a.width, b.x + b.width);
  const bottom = Math.max(a.y + a.height, b.y + b.height);
  return { x, y, width: right - x, height: bottom - y };
}

export async function extractPageContent(pdfDoc: any, pageNumber: number, descriptors: Map<string, SourceFontDescriptor> = new Map()): Promise<ExtractedPageResult> {
  const page = await pdfDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();
  const rawItems = textContent.items || [];
  const totalChars = rawItems.reduce((total: number, item: any) => total + String(item.str || '').trim().length, 0);
  if (totalChars < 25) {
    return { pageNumber, pageWidth: viewport.width, pageHeight: viewport.height, isScanned: true, textRuns: [], candidates: [], drawnLines: [] };
  }

  const pdfjs = await getPdfJs();
  const operators = await page.getOperatorList();
  const colors: string[] = [];
  const drawnLines: DrawnLine[] = [];
  let fillColor = '#000000';
  let lastMove: [number, number] | undefined;
  for (let i = 0; i < operators.fnArray.length; i += 1) {
    const fn = operators.fnArray[i];
    const args = operators.argsArray[i];
    if (fn === pdfjs.OPS.setFillRGBColor && typeof args?.[0] === 'string') fillColor = args[0];
    else if (fn === pdfjs.OPS.setFillRGBColor && args?.length >= 3) fillColor = rgbToHex(args[0], args[1], args[2]);
    else if (fn === pdfjs.OPS.setFillColor && typeof args?.[0] === 'string') fillColor = args[0];
    else if (fn === pdfjs.OPS.setFillGray && args?.length >= 1) fillColor = rgbToHex(args[0], args[0], args[0]);
    else if (fn === pdfjs.OPS.setFillColorN && args?.length >= 3) fillColor = rgbToHex(args[0], args[1], args[2]);
    else if (fn === pdfjs.OPS.showText || fn === pdfjs.OPS.showSpans) colors.push(fillColor);
    else if (fn === pdfjs.OPS.rectangle && args?.length >= 4) {
      const [x, y, width, height] = args;
      if (Math.abs(width) <= viewport.width * 0.8) drawnLines.push({ x, y: viewport.height - y - Math.abs(height), width: Math.abs(width), height: Math.abs(height) });
    } else if (fn === pdfjs.OPS.moveTo && args?.length >= 2) lastMove = [args[0], args[1]];
    else if (fn === pdfjs.OPS.lineTo && args?.length >= 2 && lastMove) {
      const [x0, y0] = lastMove;
      const x1 = args[0]; const y1 = args[1];
      const lineWidth = Math.max(1, Math.abs(x1 - x0));
      if (lineWidth <= viewport.width * 0.8) drawnLines.push({ x: Math.min(x0, x1), y: viewport.height - Math.max(y0, y1), width: lineWidth, height: Math.max(1, Math.abs(y1 - y0)) });
      lastMove = [x1, y1];
    } else if (fn === pdfjs.OPS.constructPath && args?.[1]?.[0]) {
      // PDF.js represents simple PDFKit/pdf-lib lines as constructPath.
      const encodedPath = Array.from(args[1][0] as Float32Array) as number[];
      let pathIndex = 0;
      let current: [number, number] | undefined;
      while (pathIndex + 2 < encodedPath.length) {
        const pathOperator = encodedPath[pathIndex++];
        const nextPoint: [number, number] = [encodedPath[pathIndex++], encodedPath[pathIndex++]];
        if (pathOperator === 0) {
          current = nextPoint;
        } else if (pathOperator === 1 && current) {
          const next = nextPoint;
          const lineWidth = Math.max(1, Math.abs(next[0] - current[0]));
          if (lineWidth <= viewport.width * 0.8) drawnLines.push({ x: Math.min(current[0], next[0]), y: viewport.height - Math.max(current[1], next[1]), width: lineWidth, height: Math.max(1, Math.abs(next[1] - current[1])) });
          current = next;
        }
      }
    }
  }

  const textRuns: ExtractedTextRun[] = [];
  const rawCandidates: ExtractedCandidate[] = [];
  let renderedPage: any;
  try {
    const canvasRuntime = await import('@napi-rs/canvas');
    renderedPage = canvasRuntime.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: renderedPage.getContext('2d'), viewport }).promise;
  } catch {
    // Fail closed for color detection when rendered pixels are unavailable.
    renderedPage = undefined;
  }
  let colorIndex = 0;
  for (let index = 0; index < rawItems.length; index += 1) {
    const item = rawItems[index];
    const text = String(item.str || '');
    if (!text.trim()) continue;
    const transform = item.transform || [1, 0, 0, 1, 0, 0];
    const descriptor = descriptorForFont(item.fontName, descriptors);
    const run: ExtractedTextRun = {
      text,
      page: pageNumber,
      x: Math.max(0, transform[4]),
      y: Math.max(0, viewport.height - transform[5] - (item.height || Math.abs(transform[0]) || 12)),
      width: Math.max(10, item.width || text.length * 6),
      height: Math.max(8, item.height || Math.abs(transform[0]) || 12),
      fillColor: colors[colorIndex] || fillColor,
      fontName: item.fontName,
      fontFamily: descriptor?.family,
      fontWeight: descriptor?.weight,
      fontStyle: descriptor?.style,
      fontSize: item.height || Math.abs(transform[0]) || 12,
      baselineY: Math.max(0, viewport.height - transform[5]),
    };
    colorIndex += 1;
    textRuns.push(run);
    // Homogeneous paint-red items use the paint stream as the gate. Mixed
    // items are admitted only when their own rendered pixels contain a
    // sufficiently sized red span; that span supplies both text cropping and
    // geometry, so surrounding black prose cannot enter the candidate.
    // Scan for red ink pixels for ANY non-empty text item — we must mask ALL red
    // glyphs including punctuation (commas, periods, symbols that are red but
    // have no meaningful letter/digit content for AI variable detection).
    const renderedRed = renderedPage ? redInkSpans(renderedPage, run) : [];
    if (renderedRed.length) {
      const left = Math.min(...renderedRed.map((span) => span.x));
      const top = Math.min(...renderedRed.map((span) => span.y));
      const right = Math.max(...renderedRed.map((span) => span.x + span.width));
      const bottom = Math.max(...renderedRed.map((span) => span.y + span.height));
      const redWidth = right - left;
      const redCoverage = redWidth / Math.max(run.width, 1);
      const start = Math.max(0, Math.ceil(((left - run.x) / Math.max(run.width, 1)) * text.length) - 1);
      const end = Math.min(text.length, Math.max(start + 1, Math.floor(((right - run.x) / Math.max(run.width, 1)) * text.length)));
      // A paint-red text item is normally homogeneous; keep its exact source
      // string. Only crop the string when raster geometry proves that the red
      // glyph span is a minority of an overlapping mixed-color item.
      const homogeneousPaint = isRedFillColor(run.fillColor) && redCoverage >= 0.65;
      const redText = (homogeneousPaint ? text : text.slice(start, end)).trim();
      // Always push as a masking candidate when confirmed-red pixels exist.
      // hasMeaningfulCandidateText guards AI variable usefulness, NOT masking:
      // a red comma or period is invisible to the AI but must still be erased.
      if (redText) {
        const redRun: ExtractedTextRun = { ...run, x: left, y: top, width: redWidth, height: bottom - top, fillColor: renderedRed[0].fillColor };
        // Keep the PDF item index for bounded context. Multiplying it for the
        // candidate ID previously moved the context window outside the page.
        rawCandidates.push(makeCandidate(pageNumber, index, redText, redRun, 'color', 0.95, rawItems));
      }
    }
    if (!renderedRed.length && detectPlaceholderPatterns(text)) rawCandidates.push(makeCandidate(pageNumber, index, text, run, 'placeholder', 0.9, rawItems));
  }
  rawCandidates.push(...detectFormattingSignals(textRuns, drawnLines, pageNumber));
  const candidates = mergeCandidateRegions(rawCandidates, textRuns);
  candidates.forEach((candidate) => { candidate.pageHeight = viewport.height; });
  attachLineMetrics(candidates, textRuns);
  attachFlowMetrics(candidates, textRuns);
  return { pageNumber, pageWidth: viewport.width, pageHeight: viewport.height, isScanned: false, textRuns, candidates, drawnLines };
}

export async function extractDocumentContent(pdfBuffer: Buffer | Uint8Array): Promise<ExtractionPipelineResult> {
  const pdfjs = await getPdfJs();
  const document = await pdfjs.getDocument({ data: new Uint8Array(pdfBuffer), useSystemFonts: true }).promise;
  const descriptors = sourceFontDescriptors(pdfBuffer);
  const pages: ExtractedPageResult[] = [];
  const allCandidates: ExtractedCandidate[] = [];
  let scannedPagesCount = 0;
  let manualMappingRequired = false;
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const result = await extractPageContent(document, pageNumber, descriptors);
    if (result.isScanned) {
      scannedPagesCount += 1;
      const ocr = await extractScannedPageWithOcr(document, pageNumber, result);
      result.candidates = mergeCandidateRegions(ocr.candidates);
      result.manualMappingRequired = ocr.manualMappingRequired;
      manualMappingRequired ||= ocr.manualMappingRequired;
    }
    pages.push(result);
    result.candidates.forEach((candidate) => { candidate.pageHeight = result.pageHeight; });
    allCandidates.push(...result.candidates);
  }
  return { pageCount: document.numPages, pages, allCandidates, scannedPagesCount, manualMappingRequired };
}

async function extractScannedPageWithOcr(pdfDoc: any, pageNumber: number, pageResult: ExtractedPageResult): Promise<{ candidates: ExtractedCandidate[]; manualMappingRequired: boolean }> {
  try {
    const page = await pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 2 });
    const canvasRuntime = await import('@napi-rs/canvas');
    const canvas = canvasRuntime.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    pageResult.pageWidth = page.getViewport({ scale: 1 }).width;
    pageResult.pageHeight = page.getViewport({ scale: 1 }).height;
    return ocrClient.performOCR(pageNumber, canvas.toBuffer('image/png'), 2);
  } catch {
    return { candidates: [], manualMappingRequired: true };
  }
}

function makeCandidate(page: number, index: number, text: string, run: ExtractedTextRun, signalType: CandidateSignalType, confidence: number, items: any[]): ExtractedCandidate {
  const start = Math.max(0, index - 2);
  const end = Math.min(items.length, index + 3);
  return { candidateId: `cand_p${page}_${signalType}_${index}`, text: text.trim(), page, bbox: { x: run.x, y: run.y, width: run.width, height: run.height }, confidence, signalType, fillColor: run.fillColor, fontName: run.fontName, fontFamily: run.fontFamily, fontWeight: run.fontWeight, fontStyle: run.fontStyle, fontSize: run.fontSize, baselineY: run.baselineY, lineMetrics: [{ text: run.text, x: run.x, y: run.y, width: run.width, height: run.height, baselineY: run.baselineY, fontFamily: run.fontFamily, fontWeight: run.fontWeight, fontStyle: run.fontStyle, fontSize: run.fontSize, fillColor: run.fillColor }], surroundingContext: items.slice(start, end).map((item) => String(item.str || '')).join(' ').trim() };
}

function attachLineMetrics(candidates: ExtractedCandidate[], textRuns: ExtractedTextRun[]): void {
  for (const candidate of candidates) {
    const candidateRight = candidate.bbox.x + candidate.bbox.width;
    const candidateBottom = candidate.bbox.y + candidate.bbox.height;
    const matchingRuns = textRuns
      .filter((run) => run.page === candidate.page &&
        run.x < candidateRight && run.x + run.width > candidate.bbox.x &&
        run.y < candidateBottom && run.y + run.height > candidate.bbox.y)
      .sort((a, b) => (a.baselineY || a.y) - (b.baselineY || b.y) || a.x - b.x);
    const metricSource = candidate.lineMetrics?.length ? candidate.lineMetrics : matchingRuns;
    const baselines = metricSource
      .filter((run) => run.baselineY != null)
      .map((run) => run.baselineY as number)
      .sort((a, b) => a - b)
      .filter((value, index, values) => index === 0 || Math.abs(value - values[index - 1]) > 1);
    const deltas = baselines.slice(1).map((value, index) => value - baselines[index]).filter((value) => value > 1);
    if (deltas.length) candidate.lineHeight = deltas.sort((a, b) => a - b)[Math.floor(deltas.length / 2)];
    const lineMetrics: PdfLineMetric[] = candidate.lineMetrics?.length ? candidate.lineMetrics : matchingRuns.map((run) => ({
      text: run.text,
      x: run.x,
      y: run.y,
      width: run.width,
      height: run.height,
      baselineY: run.baselineY,
      fontFamily: run.fontFamily,
      fontWeight: run.fontWeight,
      fontStyle: run.fontStyle,
      fontSize: run.fontSize,
      fillColor: run.fillColor,
    }));
    if (lineMetrics.length) candidate.lineMetrics = lineMetrics;
  }
}

function candidateRole(candidate: ExtractedCandidate): string {
  const context = `${candidate.text} ${candidate.surroundingContext || ''}`.toLowerCase();
  if (/purchaser|buyer|second\s+part/.test(context)) return 'purchaser';
  if (/vendor|seller|first\s+part/.test(context)) return 'vendor';
  if (/tenant|lessee/.test(context)) return 'tenant';
  if (/landlord|lessor/.test(context)) return 'landlord';
  return '';
}

function attachFlowMetrics(candidates: ExtractedCandidate[], textRuns: ExtractedTextRun[]): void {
  for (const candidate of candidates) {
    const baseline = candidate.baselineY ?? candidate.bbox.y + candidate.bbox.height;
    const sameLine = textRuns.filter((run) => run.page === candidate.page && Math.abs((run.baselineY ?? run.y + run.height) - baseline) <= Math.max(2, candidate.bbox.height * 0.35));
    if (sameLine.length) candidate.flowMetrics = sameLine.sort((a, b) => a.x - b.x).map((run) => ({ text: run.text, x: run.x, y: run.y, width: run.width, height: run.height, baselineY: run.baselineY, fontName: run.fontName, fontFamily: run.fontFamily, fontWeight: run.fontWeight, fontStyle: run.fontStyle, fontSize: run.fontSize, fillColor: run.fillColor }));
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const scale = r <= 1 && g <= 1 && b <= 1 ? 255 : 1;
  return `#${[r, g, b].map((value) => Math.round(value * scale).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
