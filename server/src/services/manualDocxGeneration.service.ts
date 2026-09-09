import { existsSync, promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import crypto from 'crypto';
import { pathToFileURL } from 'url';
import JSZip from 'jszip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { validateManualDocxPackage } from '../../../shared/manualDocx';

export type ManualDocxMapping = {
  sourcePart: string;
  paragraphId: string;
  runId: string;
  startOffset: number;
  endOffset: number;
};

export type ManualDocxGenerationField = {
  key: string;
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

function resolveParagraphIndex(id: string): number | null {
  const match = /^p-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

function resolveRunIndex(id: string): number | null {
  const match = /^r-\d+-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

export function replaceMappedText(xml: string, mappings: ManualDocxMapping[], value: string): string {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const paragraphs = descendants(document, 'p');
  const grouped = new Map<number, ManualDocxMapping[]>();
  for (const mapping of mappings) {
    const paragraphIndex = resolveParagraphIndex(mapping.paragraphId);
    if (paragraphIndex === null) continue;
    const list = grouped.get(paragraphIndex) || [];
    list.push(mapping);
    grouped.set(paragraphIndex, list);
  }

  for (const [paragraphIndex, paragraphMappings] of grouped) {
    const paragraph = paragraphs[paragraphIndex];
    if (!paragraph) continue;
    const runs = directChildren(paragraph, 'r');
    const ordered = paragraphMappings
      .map((mapping) => ({ mapping, runIndex: resolveRunIndex(mapping.runId) }))
      .filter((item): item is { mapping: ManualDocxMapping; runIndex: number } => item.runIndex !== null)
      .sort((a, b) => b.runIndex - a.runIndex || b.mapping.startOffset - a.mapping.startOffset);
    if (!ordered.length) continue;

    const first = ordered[ordered.length - 1];
    const firstRun = runs[first.runIndex];
    if (!firstRun) continue;
    const firstText = runText(firstRun);
    const start = Math.max(0, Math.min(first.mapping.startOffset, firstText.length));
    const end = Math.max(start, Math.min(first.mapping.endOffset, firstText.length));
    setRunText(firstRun, `${firstText.slice(0, start)}${value}${firstText.slice(end)}`, document);

    for (const item of ordered.slice(0, -1)) {
      const run = runs[item.runIndex];
      if (!run) continue;
      const text = runText(run);
      const startOffset = Math.max(0, Math.min(item.mapping.startOffset, text.length));
      const endOffset = Math.max(startOffset, Math.min(item.mapping.endOffset, text.length));
      setRunText(run, `${text.slice(0, startOffset)}${text.slice(endOffset)}`, document);
    }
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

export async function generateManualDocxPdf(sourceBuffer: Buffer, fields: ManualDocxGenerationField[], values: Record<string, unknown>): Promise<Buffer> {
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

  const parts = new Map<string, string>();
  for (const field of fields) {
    const grouped = new Map<string, ManualDocxMapping[]>();
    for (const mapping of field.sourceMappings || []) {
      const list = grouped.get(mapping.sourcePart) || [];
      list.push(mapping);
      grouped.set(mapping.sourcePart, list);
    }
    for (const [part, mappings] of grouped) {
      const entry = zip.file(part);
      if (!entry) continue;
      const current = parts.get(part) ?? await entry.async('text');
      parts.set(part, replaceMappedText(current, mappings, values[field.key] == null ? '' : String(values[field.key])));
    }
  }
  for (const [part, xml] of parts) zip.file(part, xml);

  const workingDirectory = await fs.mkdtemp(path.join(os.tmpdir(), `lexdraft-docx-${crypto.randomUUID()}-`));
  try {
    const inputPath = path.join(workingDirectory, 'generated.docx');
    const outputDirectory = path.join(workingDirectory, 'output');
    const profileDirectory = path.join(workingDirectory, 'profile');
    await fs.mkdir(outputDirectory);
    await fs.mkdir(profileDirectory);
    await fs.writeFile(inputPath, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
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
