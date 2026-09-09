export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfLineMetric {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  baselineY?: number;
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: string;
  fontSize?: number;
  fillColor?: string;
}

export type CandidateSignalType = 'color' | 'placeholder' | 'formatting' | 'ocr';

export interface ExtractedTextRun {
  text: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor: string;
  fontName?: string;
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: string;
  fontSize?: number;
  baselineY?: number;
  lineHeight?: number;
  lineMetrics?: PdfLineMetric[];
  flowMetrics?: PdfLineMetric[];
}

export interface ExtractedCandidate {
  candidateId: string;
  text: string;
  page: number;
  pageHeight?: number;
  bbox: BoundingBox;
  confidence: number;
  signalType: CandidateSignalType;
  fillColor?: string;
  fontName?: string;
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: string;
  fontSize?: number;
  baselineY?: number;
  lineHeight?: number;
  lineMetrics?: PdfLineMetric[];
  flowMetrics?: PdfLineMetric[];
  surroundingContext?: string;
}

export interface DrawnLine {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractedPageResult {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  isScanned: boolean;
  textRuns: ExtractedTextRun[];
  candidates: ExtractedCandidate[];
  drawnLines: DrawnLine[];
  manualMappingRequired?: boolean;
}

export interface ExtractionPipelineResult {
  pageCount: number;
  pages: ExtractedPageResult[];
  allCandidates: ExtractedCandidate[];
  scannedPagesCount: number;
  manualMappingRequired: boolean;
}

export interface OCRDetectedRun {
  text: string;
  bbox: [number, number, number, number];
  confidence: number;
}

export interface OCRPageResponse {
  page: number;
  runs: OCRDetectedRun[];
  manualMappingRequired?: boolean;
}
