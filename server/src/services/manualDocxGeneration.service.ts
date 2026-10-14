import { existsSync, promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import crypto from 'crypto';
import { pathToFileURL } from 'url';
import JSZip from 'jszip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { validateManualDocxPackage } from '../../../shared/manualDocx';
import { PageSetup } from '../../../shared/pageSetup';

export type ManualDocxMapping = {
  sourcePart: string;
  paragraphId: string;
  runId: string;
  startOffset: number;
  endOffset: number;
  /** One field may appear in multiple independent source ranges. */
  occurrenceId?: string;
};

export type ManualDocxGenerationField = {
  key: string;
  sourceText?: string;
  sourceMappings: ManualDocxMapping[];
};

export class ManualDocxGenerationError extends Error {
  readonly code: 'INVALID_DOCX' | 'LIBREOFFICE_UNAVAILABLE' | 'CONVERSION_FAILED' | 'OUTPUT_INVALID';
  constructor(code: ManualDocxGenerationError['code'], message: string) {
    super(message);
    this.name = 'ManualDocxGenerationError';
    this.code = code;
  }
}

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const CONVERSION_TIMEOUT_MS = 60_000;
const MAX_OUTPUT_BYTES = 50 * 1024 * 1024;

function localName(node: any): string {
  return node.localName || node.nodeName?.split(':').pop() || '';
}

function descendants(node: any, name: string): any[] {
  const result: any[] = [];
  const visit = (current: any) => {
    for (let child = current?.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 1) {
        if (localName(child) === name) result.push(child);
        visit(child);
      }
    }
  };
  visit(node);
  return result;
}

function directChildren(node: any, name: string): any[] {
  const result: any[] = [];
  for (let child = node?.firstChild; child; child = child.nextSibling) {
    if (child.nodeType === 1 && localName(child) === name) result.push(child);
  }
  return result;
}

function textNodes(run: any): any[] {
  return descendants(run, 't');
}

function runText(run: any): string {
  return textNodes(run).map((node) => node.textContent || '').join('');
}

function setRunText(run: any, value: string, document: any): void {
  for (const node of [...textNodes(run), ...descendants(run, 'br')]) node.parentNode?.removeChild(node);
  const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const lines = value.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (index > 0) {
      run.appendChild(document.createElementNS(namespace, 'w:br'));
    }
    const text = document.createElementNS(namespace, 'w:t');
    text.appendChild(document.createTextNode(line));
    if (line.startsWith(' ') || line.endsWith(' ')) text.setAttribute('xml:space', 'preserve');
    run.appendChild(text);
  });
}

function applyPageSetupToDocumentXml(xml: string, pageSetup?: PageSetup): string {
  if (!pageSetup) return xml;
  const twips = (mm: number) => Math.round(mm / 25.4 * 1440);
  const pxToTwips = (px: number) => Math.round(px / 96 * 1440);
  const width = twips(pageSetup.widthMm);
  const height = twips(pageSetup.heightMm);
  const margins = pageSetup.marginsPx;
  const replaceOrInsert = (source: string, tag: string, attributes: Record<string, number>): string => {
    const pattern = new RegExp(`<w:${tag}\\b([^>]*?)(\\/?)>`, 'gi');
    const setAttribute = (existing: string, name: string, value: number): string => {
      const attributePattern = new RegExp(`\\s${name}="[^"]*"`, 'i');
      return attributePattern.test(existing)
        ? existing.replace(attributePattern, ` ${name}="${value}"`)
        : `${existing} ${name}="${value}"`;
    };
    let found = false;
    const updated = source.replace(pattern, (_match, existingAttributes: string, slash: string) => {
      found = true;
      let nextAttributes = existingAttributes;
      for (const [name, value] of Object.entries(attributes)) nextAttributes = setAttribute(nextAttributes, name, value);
      return `<w:${tag}${nextAttributes}${slash}>`;
    });
    if (found) return updated;
    const inserted = `<w:${tag}${Object.entries(attributes).map(([name, value]) => ` ${name}="${value}"`).join('')}/>`;
    return source.replace(/<\/w:sectPr>/i, `${inserted}</w:sectPr>`);
  };
  let updated = replaceOrInsert(xml, 'pgSz', { 'w:w': width, 'w:h': height });
  updated = replaceOrInsert(updated, 'pgMar', {
    'w:top': pxToTwips(margins.top), 'w:right': pxToTwips(margins.right),
    'w:bottom': pxToTwips(margins.bottom), 'w:left': pxToTwips(margins.left),
  });
  return updated;
}

function resolveParagraphIndex(id: string): number | null {
  const match = /^p-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

function resolveRunIndex(id: string): number | null {
  const match = /^r-\d+-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

export function replaceMappedText(xml: string, mappings: ManualDocxMapping[], value: string): string {
  return replaceMappedTexts(xml, [{ mappings, value }]);
}

export type MappedReplacement = { fieldKey?: string; sourceText?: string; mappings: ManualDocxMapping[]; value: string };

function normalizedMappingText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Reconstruct occurrence groups for templates saved before occurrenceId was
 * persisted. Each selection is represented by a sequence of mapped run
 * fragments; sourceText lets us distinguish repeated one-run selections from
 * a single selection that spans multiple runs or paragraphs.
 */
function legacyOccurrenceIds(mapped: Array<{ mapping: ManualDocxMapping; run: any }>, sourceText?: string): Map<ManualDocxMapping, string> {
  const result = new Map<ManualDocxMapping, string>();
  if (!mapped.length || !sourceText) return result;
  const expected = normalizedMappingText(sourceText);
  if (!expected) return result;
  let group = 0;
  let accumulated = '';
  for (const item of mapped) {
    const length = runText(item.run).length;
    const start = Math.max(0, Math.min(item.mapping.startOffset, length));
    const end = Math.max(start, Math.min(item.mapping.endOffset, length));
    const fragment = normalizedMappingText(runText(item.run).slice(start, end));
    accumulated = normalizedMappingText(`${accumulated} ${fragment}`);
    result.set(item.mapping, `legacy-occurrence-${group}`);
    if (accumulated === expected || accumulated.endsWith(expected)) {
      group += 1;
      accumulated = '';
    }
  }
  return result;
}

/**
 * Apply all replacements to a source XML part in one pass.
 *
 * Mapping offsets are offsets into the original DOCX runs.  Re-parsing and
 * mutating the XML once per field makes those offsets stale as soon as a
 * previous value changes the run length.  It also used to insert a multiline
 * value once for every paragraph in its mapping, duplicating the value.
 * Build all edits from the untouched DOM and rewrite each affected run once.
 */
export function replaceMappedTexts(xml: string, replacements: MappedReplacement[]): string {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const paragraphs = descendants(document, 'p');
  type Edit = { start: number; end: number; value?: string; order: number };
  const editsByRun = new Map<any, Edit[]>();

  replacements.forEach((replacement, replacementOrder) => {
    const mapped = replacement.mappings
      .map((mapping) => {
        const paragraphIndex = resolveParagraphIndex(mapping.paragraphId);
        const runIndex = resolveRunIndex(mapping.runId);
        const paragraph = paragraphIndex === null ? null : paragraphs[paragraphIndex];
        const run = paragraph && runIndex !== null ? directChildren(paragraph, 'r')[runIndex] : null;
        return { mapping, paragraphIndex, runIndex, run };
      })
      .filter((item): item is { mapping: ManualDocxMapping; paragraphIndex: number; runIndex: number; run: any } =>
        item.paragraphIndex !== null && item.runIndex !== null && Boolean(item.run));
    if (!mapped.length) return;

    // A field occurrence may cross paragraphs. Insert the canonical value at
    // the first run of each occurrence and remove the rest of that occurrence.
    // Older saved templates did not have occurrence IDs, so their complete
    // mapping set remains one backward-compatible occurrence.
    const legacyIds = legacyOccurrenceIds(mapped, replacement.sourceText);
    const firstByOccurrence = new Map<string, typeof mapped[number]>();
    for (const item of [...mapped].sort((a, b) =>
      a.paragraphIndex - b.paragraphIndex || a.runIndex - b.runIndex || a.mapping.startOffset - b.mapping.startOffset
    )) {
      const occurrenceId = item.mapping.occurrenceId || legacyIds.get(item.mapping) || '__legacy_single_occurrence__';
      if (!firstByOccurrence.has(occurrenceId)) firstByOccurrence.set(occurrenceId, item);
    }
    for (const item of mapped) {
      const textLength = runText(item.run).length;
      const start = Math.max(0, Math.min(item.mapping.startOffset, textLength));
      const end = Math.max(start, Math.min(item.mapping.endOffset, textLength));
      const edits = editsByRun.get(item.run) || [];
      const occurrenceId = item.mapping.occurrenceId || legacyIds.get(item.mapping) || '__legacy_single_occurrence__';
      edits.push({ start, end, value: item === firstByOccurrence.get(occurrenceId) ? replacement.value : undefined, order: replacementOrder });
      editsByRun.set(item.run, edits);
    }
  });

  for (const [run, edits] of editsByRun) {
    const original = runText(run);
    const ordered = [...edits].sort((a, b) => a.start - b.start || a.order - b.order || a.end - b.end);
    let cursor = 0;
    let output = '';
    for (const edit of ordered) {
      const start = Math.max(cursor, Math.min(edit.start, original.length));
      const end = Math.max(start, Math.min(edit.end, original.length));
      output += original.slice(cursor, start);
      if (edit.value !== undefined) output += edit.value;
      cursor = Math.max(cursor, end);
    }
    output += original.slice(cursor);
    setRunText(run, output, document);
  }
  return new XMLSerializer().serializeToString(document);
}

function findLibreOffice(): string | null {
  const configured = process.env.LIBREOFFICE_PATH?.trim();
  const candidates = [
    configured,
    process.platform === 'win32' ? 'C:\\Program Files\\LibreOffice\\program\\soffice.exe' : undefined,
    process.platform === 'win32' ? 'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe' : undefined,
    process.platform !== 'win32' ? 'soffice' : undefined,
  ].filter((value): value is string => Boolean(value));
  return candidates.find((candidate) => candidate === 'soffice' || existsSync(candidate)) || null;
}

async function convertWithLibreOffice(inputPath: string, outputDirectory: string, profileDirectory: string): Promise<void> {
  const executable = findLibreOffice();
  if (!executable) throw new ManualDocxGenerationError('LIBREOFFICE_UNAVAILABLE', 'LibreOffice is required for DOCX generation. Install it or set LIBREOFFICE_PATH to soffice.exe.');
  await new Promise<void>((resolve, reject) => {
    const child = spawn(executable, ['--headless', '--nologo', '--nodefault', '--nofirststartwizard', '--nolockcheck', `-env:UserInstallation=${pathToFileURL(profileDirectory).href}`, '--convert-to', 'pdf', '--outdir', outputDirectory, inputPath], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); reject(new ManualDocxGenerationError('CONVERSION_FAILED', 'LibreOffice conversion timed out.')); }, CONVERSION_TIMEOUT_MS);
    child.once('error', () => { clearTimeout(timer); if (!timedOut) reject(new ManualDocxGenerationError('CONVERSION_FAILED', 'LibreOffice could not convert the generated DOCX.')); });
    child.once('close', (code) => { clearTimeout(timer); if (timedOut) return; if (code === 0) resolve(); else reject(new ManualDocxGenerationError('CONVERSION_FAILED', 'LibreOffice could not convert the generated DOCX.')); });
  });
}

export async function generateManualDocxBuffer(sourceBuffer: Buffer, fields: ManualDocxGenerationField[], values: Record<string, unknown>, pageSetup?: PageSetup): Promise<Buffer> {
  const zip = await JSZip.loadAsync(sourceBuffer, { checkCRC32: true }).catch(() => { throw new ManualDocxGenerationError('INVALID_DOCX', 'The uploaded DOCX package is invalid or corrupted.'); });
  const entries = Object.values(zip.files).filter((entry) => !entry.dir).map((entry) => entry.name);
  let uncompressedSize = 0;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    const data = await entry.async('uint8array');
    uncompressedSize += data.byteLength;
  }
  const validationError = validateManualDocxPackage('source.docx', DOCX_MIME, sourceBuffer.byteLength, entries, uncompressedSize);
  if (validationError) throw new ManualDocxGenerationError('INVALID_DOCX', validationError);

  const replacementsByPart = new Map<string, MappedReplacement[]>();
  for (const field of fields) {
    for (const mapping of field.sourceMappings || []) {
      const replacements = replacementsByPart.get(mapping.sourcePart) || [];
      let replacement = replacements.find((item) => item.fieldKey === field.key);
      if (!replacement) {
        replacement = { fieldKey: field.key, sourceText: field.sourceText, mappings: [], value: values[field.key] == null ? '' : String(values[field.key]) };
        replacements.push(replacement);
      }
      replacement.mappings.push(mapping);
      replacementsByPart.set(mapping.sourcePart, replacements);
    }
  }
  const parts = new Map<string, string>();
  for (const [part, replacements] of replacementsByPart) {
    const entry = zip.file(part);
    if (!entry) continue;
    parts.set(part, replaceMappedTexts(await entry.async('text'), replacements));
  }
  for (const [part, xml] of parts) zip.file(part, xml);
  if (pageSetup) {
    const documentXml = zip.file('word/document.xml');
    if (documentXml) zip.file('word/document.xml', applyPageSetupToDocumentXml(await documentXml.async('text'), pageSetup));
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export async function generateManualDocxPdf(sourceBuffer: Buffer, fields: ManualDocxGenerationField[], values: Record<string, unknown>, pageSetup?: PageSetup): Promise<Buffer> {
  const docx = await generateManualDocxBuffer(sourceBuffer, fields, values, pageSetup);
  const workingDirectory = await fs.mkdtemp(path.join(os.tmpdir(), `lexdraft-docx-${crypto.randomUUID()}-`));
  try {
    const inputPath = path.join(workingDirectory, 'generated.docx');
    const outputDirectory = path.join(workingDirectory, 'output');
    const profileDirectory = path.join(workingDirectory, 'profile');
    await fs.mkdir(outputDirectory);
    await fs.mkdir(profileDirectory);
    await fs.writeFile(inputPath, docx);
    await convertWithLibreOffice(inputPath, outputDirectory, profileDirectory);
    const outputPath = path.join(outputDirectory, 'generated.pdf');
    const stat = await fs.stat(outputPath).catch(() => null);
    if (!stat || stat.size === 0 || stat.size > MAX_OUTPUT_BYTES) throw new ManualDocxGenerationError('OUTPUT_INVALID', 'LibreOffice returned an invalid PDF output.');
    const pdf = await fs.readFile(outputPath);
    if (pdf.subarray(0, 4).toString('binary') !== '%PDF') throw new ManualDocxGenerationError('OUTPUT_INVALID', 'LibreOffice returned an invalid PDF output.');
    return pdf;
  } finally {
    await fs.rm(workingDirectory, { recursive: true, force: true });
  }
}
