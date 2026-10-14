import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { ArrowLeft, Check, FileText, Loader2, MousePointer2, X, Plus, Trash2 } from 'lucide-react';
import { DOCX_REQUIRED_ENTRIES, DOCX_MAX_UNCOMPRESSED_BYTES, validateManualDocxPackage } from '../../../shared/manualDocx';
import { API_BASE_URL, getAccessToken } from '../../services/api';

type XmlPart = { name: string; xml: string };
export type DocxBlock = { html: string; text: string; sourcePart: string };
export type ManualDocxSourceMapping = { sourcePart: string; paragraphId: string; runId: string; startOffset: number; endOffset: number; occurrenceId?: string };
export type ManualDocxField = { id: string; key: string; label: string; type: 'text' | 'multiline' | 'date' | 'number' | 'currency' | 'select' | 'address'; required: boolean; sourceText: string; sourceMappings: ManualDocxSourceMapping[]; section?: string; description?: string; options?: string[]; stepOrder?: number };

function escapeHtml(value: string): string { return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
export function renderDocxHtml(html: string, fields: ManualDocxField[], values: Record<string, string>): string {
  return fields.reduce((result, field) => {
    const replacement = values[field.key] ? escapeHtml(values[field.key]) : `<span class="text-slate-400 italic">[${escapeHtml(field.label)}]</span>`;
    const escapedKey = field.key.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&'); const escapedLabel = field.label.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&'); return result.replace(new RegExp(`\\{\\{${escapedKey}\\}\\}|<span\\b[^>]*>\\[${escapedLabel}\\]<\\/span>`, 'gi'), replacement);
  }, html);
}

export function hydrateManualDocxValues(fields: ManualDocxField[], savedValues: unknown): Record<string, string> {
  const source = savedValues && typeof savedValues === 'object' && !Array.isArray(savedValues) ? savedValues as Record<string, unknown> : {};
  return fields.reduce<Record<string, string>>((values, field) => {
    const value = source[field.key];
    values[field.key] = typeof value === 'string' ? value : '';
    return values;
  }, {});
}

const MANUAL_DOCX_FIELD_TYPES: ManualDocxField['type'][] = ['text', 'multiline', 'date', 'number', 'currency', 'select', 'address'];
const MANUAL_DOCX_CREATE_FIELD_TYPES: ManualDocxField['type'][] = ['text', 'multiline', 'date'];
export function normalizeManualDocxFieldType(value: unknown): ManualDocxField['type'] {
  const normalized = typeof value === 'string' ? value.toLowerCase() : '';
  return MANUAL_DOCX_FIELD_TYPES.includes(normalized as ManualDocxField['type']) ? normalized as ManualDocxField['type'] : 'text';
}

/**
 * WordprocessingML formatting nodes are optional.  Word, Google Docs,
 * LibreOffice and other producers may legitimately omit them, so every XML
 * traversal must tolerate a missing parent and use the document defaults.
 */
export function elementsByLocalName(root: ParentNode | null | undefined, names: string[]): Element[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll('*')).filter((element) => names.includes(element.localName || element.tagName.split(':').pop() || ''));
}

interface ManualDocxTemplateCreatorProps { onCancel: () => void; onSaved?: (templateId: string) => Promise<void>; savedTemplateId?: string | null; }

function xmlText(node: Element): string {
  return elementsByLocalName(node, ['t']).map((text) => text.textContent || '').join('');
}

function attr(element: Element | undefined, name: string): string {
  if (!element) return '';
  return element.getAttribute(`w:${name}`) || element.getAttribute(name) || '';
}

type DocxStyle = { runProperties?: Element; paragraphProperties?: Element; basedOn?: string };
type DocxStyleContext = { styles: Map<string, DocxStyle>; defaults?: DocxStyle };
type DocxPageMetrics = { width: number; height: number; top: number; right: number; bottom: number; left: number };

function parseStyles(xml: string): DocxStyleContext {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const styles = new Map<string, DocxStyle>();
  const styleNodes = elementsByLocalName(document, ['style']);
  for (const style of styleNodes) {
    const id = attr(style, 'styleId');
    if (!id) continue;
    styles.set(id, { runProperties: elementsByLocalName(style, ['rPr'])[0], paragraphProperties: elementsByLocalName(style, ['pPr'])[0], basedOn: attr(elementsByLocalName(style, ['basedOn'])[0], 'val') || undefined });
  }
  const docDefaults = elementsByLocalName(document, ['docDefaults'])[0];
  const defaults = docDefaults ? { runProperties: elementsByLocalName(docDefaults, ['rPr'])[0], paragraphProperties: elementsByLocalName(docDefaults, ['pPr'])[0] } : undefined;
  return { styles, defaults };
}

function parsePageMetrics(xml: string): DocxPageMetrics {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const section = elementsByLocalName(document, ['sectPr']).at(-1);
  const pageSize = elementsByLocalName(section || document, ['pgSz'])[0];
  const margins = elementsByLocalName(section || document, ['pgMar'])[0];
  const twipsToPx = (value: string, fallback: number) => value ? Number(value) * 96 / 1440 : fallback;
  return {
    width: twipsToPx(attr(pageSize, 'w'), 793.7),
    height: twipsToPx(attr(pageSize, 'h'), 1122.5),
    top: twipsToPx(attr(margins, 'top'), 96),
    right: twipsToPx(attr(margins, 'right'), 96),
    bottom: twipsToPx(attr(margins, 'bottom'), 96),
    left: twipsToPx(attr(margins, 'left'), 96),
  };
}

function styleChain(styleContext: DocxStyleContext, styleId: string): DocxStyle[] {
  const chain: DocxStyle[] = [];
  const seen = new Set<string>();
  let current = styleId;
  while (current && !seen.has(current)) {
    seen.add(current);
    const style = styleContext.styles.get(current);
    if (!style) break;
    chain.push(style);
    current = style.basedOn || '';
  }
  return chain;
}

function runStyle(run: Element, styleContext: DocxStyleContext, paragraph: Element): string {
  const directProps = elementsByLocalName(run, ['rPr'])[0];
  const paragraphProps = elementsByLocalName(paragraph, ['pPr'])[0];
  const styleId = attr(elementsByLocalName(paragraphProps, ['pStyle'])[0], 'val');
  const props = [directProps, ...styleChain(styleContext, styleId).map((style) => style.runProperties), styleContext.styles.get('Normal')?.runProperties, styleContext.defaults?.runProperties].filter((value): value is Element => Boolean(value));
  const findProperty = (name: string) => props.map((item) => elementsByLocalName(item, [name])[0]).find(Boolean);
  const fonts = findProperty('rFonts');
  const size = findProperty('sz');
  const color = findProperty('color');
  const width = findProperty('w');
  const spacing = findProperty('spacing');
  const css: string[] = [];
  const family = attr(fonts, 'ascii') || attr(fonts, 'hAnsi') || attr(fonts, 'cs');
  if (family) css.push(`font-family:${family.replace(/["']/g, '')}`);
  if (attr(size, 'val')) css.push(`font-size:${Number(attr(size, 'val')) / 2}pt`);
  if (attr(color, 'val') && attr(color, 'val').toLowerCase() !== 'auto') css.push(`color:#${attr(color, 'val')}`);
  if (attr(width, 'val')) css.push(`font-stretch:${Math.max(1, Number(attr(width, 'val')))}%`);
  if (attr(spacing, 'val')) css.push(`letter-spacing:${Number(attr(spacing, 'val')) / 20}pt`);
  return css.join(';');
}

function paragraphStyle(paragraph: Element, styleContext: DocxStyleContext): string {
  const directProps = elementsByLocalName(paragraph, ['pPr'])[0];
  const styleId = attr(elementsByLocalName(directProps, ['pStyle'])[0], 'val');
  const props = [directProps, ...styleChain(styleContext, styleId).map((style) => style.paragraphProperties), styleContext.styles.get('Normal')?.paragraphProperties, styleContext.defaults?.paragraphProperties].filter((value): value is Element => Boolean(value));
  const findProperty = (name: string) => props.map((item) => elementsByLocalName(item, [name])[0]).find(Boolean);
  const css: string[] = [];
  const alignment = findProperty('jc');
  const spacing = findProperty('spacing');
  const indent = findProperty('ind');
  const alignmentValue = attr(alignment, 'val');
  // The shared legal-document stylesheet applies `text-align: justify !important`
  // to all preview paragraphs. Preserve the source DOCX paragraph alignment by
  // giving the parsed OOXML value the same author-level priority.
  if (alignmentValue === 'both') css.push('text-align:justify !important');
  else if (['left', 'center', 'right'].includes(alignmentValue)) css.push(`text-align:${alignmentValue} !important`);
  else css.push('text-align:left !important');
  if (attr(spacing, 'before')) css.push(`margin-top:${Number(attr(spacing, 'before')) / 20}pt`);
  if (attr(spacing, 'after')) css.push(`margin-bottom:${Number(attr(spacing, 'after')) / 20}pt`);
  if (attr(spacing, 'line')) css.push(attr(spacing, 'lineRule') === 'exact' || attr(spacing, 'lineRule') === 'atLeast' ? `line-height:${Number(attr(spacing, 'line')) / 20}pt` : `line-height:${Number(attr(spacing, 'line')) / 240}`);
  if (attr(indent, 'left')) css.push(`margin-left:${Number(attr(indent, 'left')) / 20}pt`);
  if (attr(indent, 'right')) css.push(`margin-right:${Number(attr(indent, 'right')) / 20}pt`);
  if (attr(indent, 'firstLine')) css.push(`text-indent:${Number(attr(indent, 'firstLine')) / 20}pt`);
  if (attr(indent, 'hanging')) css.push(`text-indent:-${Number(attr(indent, 'hanging')) / 20}pt`);
  return css.join(';');
}

function paragraphHtml(paragraph: Element, sourcePart: string, paragraphIndex: number, styleContext: DocxStyleContext): DocxBlock {
  const runs = elementsByLocalName(paragraph, ['r']).filter((run) => run.parentElement === paragraph);
  const html = runs.map((run, runIndex) => {
    const text = xmlText(run);
    const breakCount = elementsByLocalName(run, ['br']).length;
    const tabCount = elementsByLocalName(run, ['tab']).length;
    const props = elementsByLocalName(run, ['rPr'])[0];
    const bold = Boolean(props && elementsByLocalName(props, ['b']).length);
    const italic = Boolean(props && elementsByLocalName(props, ['i']).length);
    const underline = Boolean(props && elementsByLocalName(props, ['u']).length);
    const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;');
    const formatted = `${bold ? '<strong>' : ''}${italic ? '<em>' : ''}${underline ? '<u>' : ''}${safe}${underline ? '</u>' : ''}${italic ? '</em>' : ''}${bold ? '</strong>' : ''}`;
    const style = runStyle(run, styleContext, paragraph);
    return `<span data-source-part="${sourcePart}" data-paragraph-id="p-${paragraphIndex}" data-run-id="r-${paragraphIndex}-${runIndex}" data-start-offset="0" data-end-offset="${text.length}"${style ? ` style="${style}"` : ''}>${formatted}${'\t'.repeat(tabCount)}${'<br/>'.repeat(breakCount)}</span>`;
  }).join('');
  const style = paragraphStyle(paragraph, styleContext);
  return { html: `<p data-source-part="${sourcePart}" data-paragraph-id="p-${paragraphIndex}"${style ? ` style="${style}"` : ''}>${html || '&nbsp;'}</p>`, text: xmlText(paragraph), sourcePart };
}

function boundaryOffset(root: Node, container: Node, offset: number): number {
  const boundary = document.createRange();
  boundary.selectNodeContents(root);
  boundary.setEnd(container, offset);
  return boundary.toString().length;
}

export function selectionMapping(range: Range, node: HTMLElement): { startOffset: number; endOffset: number } | null {
  const nodeRange = document.createRange();
  nodeRange.selectNodeContents(node);
  if (!range.intersectsNode(node)) return null;
  const textLength = node.textContent?.length || 0;
  const startOffset = range.compareBoundaryPoints(Range.START_TO_START, nodeRange) <= 0 ? 0 : (range.startContainer === node || node.contains(range.startContainer))
    ? boundaryOffset(node, range.startContainer, range.startOffset) : 0;
  const endOffset = range.compareBoundaryPoints(Range.END_TO_END, nodeRange) >= 0 ? textLength : (range.endContainer === node || node.contains(range.endContainer))
    ? boundaryOffset(node, range.endContainer, range.endOffset) : textLength;
  if (endOffset <= startOffset) return null;
  return { startOffset: Math.max(0, Math.min(startOffset, textLength)), endOffset: Math.max(0, Math.min(endOffset, textLength)) };
}

export function mappedSelectionText(root: ParentNode | null | undefined, mappings: ManualDocxSourceMapping[]): string {
  if (!root) return '';
  return mappings.map((mapping, index) => {
    const node = Array.from(root.querySelectorAll<HTMLElement>('[data-run-id]')).find((candidate) => candidate.dataset.sourcePart === mapping.sourcePart && candidate.dataset.paragraphId === mapping.paragraphId && candidate.dataset.runId === mapping.runId);
    if (!node) return '';
    const previous = mappings[index - 1];
    const paragraphBreak = previous && (previous.sourcePart !== mapping.sourcePart || previous.paragraphId !== mapping.paragraphId) ? '\n' : '';
    return paragraphBreak + (node.textContent || '').slice(mapping.startOffset, mapping.endOffset);
  }).join('');
}

function pointAtTextOffset(root: HTMLElement, offset: number): { container: Node; offset: number } {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const length = current.textContent?.length || 0;
    if (remaining <= length) return { container: current, offset: remaining };
    remaining -= length;
  }
  return { container: root, offset: root.childNodes.length };
}

function applyFieldTokenToBlocks(blocks: DocxBlock[], field: ManualDocxField): DocxBlock[] {
  const container = document.createElement('div');
  const sections = blocks.map((block) => {
    const section = document.createElement('section');
    section.innerHTML = block.html;
    container.appendChild(section);
    return section;
  });
  const runNodes = field.sourceMappings.map((mapping) => Array.from(container.querySelectorAll<HTMLElement>('[data-run-id]')).find((node) => node.dataset.sourcePart === mapping.sourcePart && node.dataset.paragraphId === mapping.paragraphId && node.dataset.runId === mapping.runId));
  if (runNodes.some((node): node is undefined => !node)) return blocks;
  const startPoint = pointAtTextOffset(runNodes[0]!, field.sourceMappings[0].startOffset);
  const endPoint = pointAtTextOffset(runNodes[runNodes.length - 1]!, field.sourceMappings[field.sourceMappings.length - 1].endOffset);
  const range = document.createRange();
  range.setStart(startPoint.container, startPoint.offset);
  range.setEnd(endPoint.container, endPoint.offset);
  const insertion = range.cloneRange();
  insertion.collapse(true);
  range.deleteContents();
  const token = document.createElement('span');
  token.textContent = `{{${field.key}}}`;
  token.dataset.fieldKey = field.key;
  token.className = 'text-blue-700 dark:text-blue-300 font-mono bg-blue-50 dark:bg-blue-950/40 px-1 rounded';
  insertion.insertNode(token);
  return blocks.map((block, index) => ({ ...block, html: sections[index].innerHTML }));
}

function fieldOccurrenceCount(field: ManualDocxField): number {
  const legacyMappingCount = field.sourceMappings.filter((mapping) => !mapping.occurrenceId).length;
  const occurrenceIds = new Set(field.sourceMappings.map((mapping) => mapping.occurrenceId).filter(Boolean));
  return occurrenceIds.size + (legacyMappingCount ? 1 : 0);
}

function extractPart(part: XmlPart, startIndex: number, styleContext: DocxStyleContext): { blocks: DocxBlock[]; nextIndex: number } {
  const doc = new DOMParser().parseFromString(part.xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('The DOCX contains invalid XML.');
  const blocks: DocxBlock[] = [];
  let index = 0;
  const paragraphs = elementsByLocalName(doc, ['p']);
  for (const paragraph of paragraphs) { blocks.push(paragraphHtml(paragraph, part.name, index, styleContext)); index += 1; }
  return { blocks, nextIndex: startIndex + index };
}

export const ManualDocxTemplateCreator: React.FC<ManualDocxTemplateCreatorProps> = ({ onCancel, onSaved, savedTemplateId }) => {
  const [fileName, setFileName] = useState('');
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [blocks, setBlocks] = useState<DocxBlock[]>([]);
  const [pageMetrics, setPageMetrics] = useState<DocxPageMetrics>({ width: 793.7, height: 1122.5, top: 96, right: 96, bottom: 96, left: 96 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<{ text: string; rect: { left: number; top: number }; sourceMappings: ManualDocxSourceMapping[] } | null>(null);
  const [fields, setFields] = useState<ManualDocxField[]>([]);
  const [fieldName, setFieldName] = useState('');
  const [showFieldDialog, setShowFieldDialog] = useState(false);
  const [fieldType, setFieldType] = useState<ManualDocxField['type']>('text');
  const [values, setValues] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const rangeRef = useRef<Range | null>(null);
  const originalBlocksRef = useRef<DocxBlock[]>([]);
  const previewRef = useRef<HTMLDivElement>(null);
  const selectionOverlayRef = useRef<HTMLDivElement | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});

  const clearSelection = useCallback(() => { rangeRef.current = null; window.getSelection()?.removeAllRanges(); setPending(null); }, []);
  useEffect(() => () => clearSelection(), [clearSelection]);

  const restoreCapturedSelection = useCallback(() => {
    if (!rangeRef.current) return;
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(rangeRef.current);
  }, []);

  // React renders the floating action after mouse-up. Restore the captured range
  // immediately so the native selection remains active while that action is shown.
  useLayoutEffect(() => {
    if (pending) restoreCapturedSelection();
  }, [pending, restoreCapturedSelection]);

  // Browser selection painting is allowed to disappear when focus moves to a
  // floating control. Keep a visual representation of the same native Range
  // until the user creates or cancels the field. This does not alter the DOCX
  // preview DOM or the source mappings used for field creation.
  useLayoutEffect(() => {
    const preview = previewRef.current;
    const range = rangeRef.current;
    if (!pending || !preview || !range) return;

    const overlay = document.createElement('div');
    overlay.dataset.manualDocxSelectionOverlay = 'true';
    overlay.setAttribute('aria-hidden', 'true');
    Object.assign(overlay.style, {
      position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '55',
    });
    preview.appendChild(overlay);
    selectionOverlayRef.current = overlay;

    const draw = () => {
      overlay.replaceChildren();
      for (const rect of Array.from(range.getClientRects())) {
        if (rect.width <= 0 || rect.height <= 0) continue;
        const highlight = document.createElement('div');
        Object.assign(highlight.style, {
          position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
          background: 'rgba(37, 99, 235, 0.32)', borderRadius: '2px',
        });
        overlay.appendChild(highlight);
      }
    };
    const refresh = () => requestAnimationFrame(draw);
    draw();
    window.addEventListener('resize', refresh);
    document.addEventListener('scroll', refresh, true);
    return () => {
      window.removeEventListener('resize', refresh);
      document.removeEventListener('scroll', refresh, true);
      overlay.remove();
      if (selectionOverlayRef.current === overlay) selectionOverlayRef.current = null;
    };
  }, [pending]);

  // A click on the floating action would normally collapse the browser range on
  // mousedown, before its click handler can create the field. Keep that range
  // alive until the user either creates the field or explicitly cancels it.
  useEffect(() => {
    if (!pending || showFieldDialog) return;
    const preserveSelectionDuringAction = (event: MouseEvent) => {
      const preview = previewRef.current;
      if (!preview || !(event.target instanceof Node) || preview.contains(event.target)) return;
      event.preventDefault();
      restoreCapturedSelection();
    };
    document.addEventListener('mousedown', preserveSelectionDuringAction, true);
    return () => document.removeEventListener('mousedown', preserveSelectionDuringAction, true);
  }, [pending, restoreCapturedSelection, showFieldDialog]);

  useEffect(() => {
    if (!savedTemplateId) return;
    let cancelled = false;
    const loadSavedTemplate = async () => {
      setLoading(true); setError(''); setNotice('Loading saved template…');
      try {
        const headers = getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : undefined;
        const [reviewResponse, sourceResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/templates/${encodeURIComponent(savedTemplateId)}/review`, { credentials: 'include', headers }),
          fetch(`${API_BASE_URL}/templates/${encodeURIComponent(savedTemplateId)}/manual-docx-source`, { credentials: 'include', headers }),
        ]);
        if (!reviewResponse.ok || !sourceResponse.ok) throw new Error('Saved Manual DOCX template could not be loaded.');
        const review = await reviewResponse.json();
        const template = review?.data?.template;
        const model = template?.wizardSteps?.documentModel;
        if (!model || !Array.isArray(model.blocks) || !Array.isArray(model.fields)) throw new Error('Saved Manual DOCX document model is unavailable.');
        const sourceBlob = await sourceResponse.blob();
        const source = new File([sourceBlob], template.originalFileName || 'source.docx', { type: sourceBlob.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        if (cancelled) return;
        const hydratedFields = model.fields.map((field: ManualDocxField, index: number) => ({ ...field, id: field.id || `manual-docx-field-${index + 1}`, type: normalizeManualDocxFieldType(field.type), section: field.section || 'General', description: field.description || '', options: field.options || [], stepOrder: field.stepOrder ?? index }));
        setSourceFile(source); setFileName(template.originalFileName || source.name); setBlocks(model.blocks.map((block: DocxBlock) => ({ ...block }))); setFields(hydratedFields); setValues(hydrateManualDocxValues(hydratedFields, model.currentValues)); setPageMetrics(model.previewConfig || { width: 793.7, height: 1122.5, top: 96, right: 96, bottom: 96, left: 96 }); originalBlocksRef.current = (model.originalBlocks || model.blocks).map((block: DocxBlock) => ({ ...block })); setNotice('Saved DOCX template loaded.');
      } catch (cause) { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Saved Manual DOCX template could not be loaded.'); }
      finally { if (!cancelled) setLoading(false); }
    };
    void loadSavedTemplate();
    return () => { cancelled = true; };
  }, [savedTemplateId]);

  const loadDocx = async (file: File) => {
    setError(''); setNotice(''); clearSelection(); setBlocks([]); setFileName(''); setSourceFile(null); setFields([]); setValues({});
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer(), { checkCRC32: true });
      const entries = Object.values(zip.files).filter((entry) => !entry.dir).map((entry) => entry.name);
      let uncompressed = 0;
      for (const entry of Object.values(zip.files)) { if (entry.dir) continue; const data = await entry.async('uint8array'); uncompressed += data.byteLength; if (uncompressed > DOCX_MAX_UNCOMPRESSED_BYTES) break; }
      const validationError = validateManualDocxPackage(file.name, file.type, file.size, entries, uncompressed);
      if (validationError) { setError(validationError); return; }
      setLoading(true);
      const parts: XmlPart[] = [];
      for (const name of DOCX_REQUIRED_ENTRIES.concat(['word/styles.xml'], entries.filter((entry) => /^word\/(header|footer)\d*\.xml$/i.test(entry)))) {
        const entry = zip.file(name); if (entry) parts.push({ name, xml: await entry.async('text') });
      }
      const documentPart = parts.find((part) => part.name === 'word/document.xml');
      if (!documentPart) throw new Error('The DOCX document body could not be read.');
      const stylePart = parts.find((part) => part.name === 'word/styles.xml');
      const styleContext = stylePart ? parseStyles(stylePart.xml) : { styles: new Map<string, DocxStyle>() };
      setPageMetrics(parsePageMetrics(documentPart.xml));
      let nextIndex = 0; const extracted: DocxBlock[] = [];
      for (const part of [documentPart, ...parts.filter((item) => item !== documentPart && item !== stylePart)]) { const result = extractPart(part, nextIndex, styleContext); extracted.push(...result.blocks); nextIndex = result.nextIndex; }
      if (!extracted.some((block) => block.text.trim())) throw new Error('The DOCX contains no selectable text.');
      setFields([]); setValues({}); setSourceFile(file); setFileName(file.name); originalBlocksRef.current = extracted.map((block) => ({ ...block })); setBlocks(extracted); setNotice('DOCX loaded. Select text to create a field.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The DOCX could not be opened safely.'); }
    finally { setLoading(false); }
  };

  const captureSelection = () => {
    const selection = window.getSelection(); const root = previewRef.current;
    if (!selection || !root || selection.isCollapsed || !selection.toString().trim()) return;
    const range = selection.getRangeAt(0); const anchor = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement; const focus = selection.focusNode instanceof Element ? selection.focusNode : selection.focusNode?.parentElement;
    if (!anchor || !focus || !root.contains(anchor) || !root.contains(focus)) return;
    const rect = range.getBoundingClientRect(); if (!rect.width || !rect.height) return;
    rangeRef.current = range.cloneRange();
    const occurrenceId = `occurrence-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const sourceMappings = Array.from(root.querySelectorAll<HTMLElement>('[data-run-id]')).flatMap((node) => {
      try {
        const offsets = selectionMapping(range, node);
        return offsets ? [{ sourcePart: node.dataset.sourcePart || '', paragraphId: node.dataset.paragraphId || '', runId: node.dataset.runId || '', occurrenceId, ...offsets }] : [];
      } catch { return []; }
    });
    const mappedText = mappedSelectionText(root, sourceMappings);
    if (!sourceMappings.length || !mappedText) { setNotice('Select text inside the document text layer.'); return; }
    setPending({ text: mappedText, rect: { left: rect.left, top: rect.bottom + 8 }, sourceMappings });
  };

  const createField = () => {
    const root = previewRef.current; if (!root || !pending || !fieldName.trim()) return;
    const sourceMappings = pending.sourceMappings;
    if (!sourceMappings.length) { setNotice('The selected text could not be mapped safely. Please select the text again.'); return; }
    const runNodes = sourceMappings.map((mapping) => Array.from(root.querySelectorAll<HTMLElement>('[data-run-id]')).find((node) => node.dataset.sourcePart === mapping.sourcePart && node.dataset.paragraphId === mapping.paragraphId && node.dataset.runId === mapping.runId));
    if (runNodes.some((node): node is undefined => !node)) { setNotice('The selected text could not be mapped safely. Please select the text again.'); return; }
    const startPoint = pointAtTextOffset(runNodes[0]!, sourceMappings[0].startOffset);
    const endPoint = pointAtTextOffset(runNodes[runNodes.length - 1]!, sourceMappings[sourceMappings.length - 1].endOffset);
    const range = document.createRange();
    range.setStart(startPoint.container, startPoint.offset);
    range.setEnd(endPoint.container, endPoint.offset);
    const normalizedKey = fieldName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field'; const keyBase = /^[a-z]/.test(normalizedKey) ? normalizedKey : 'field_' + normalizedKey; let key = keyBase; let suffix = 2; while (fields.some((field) => field.key === key)) key = `${keyBase}_${suffix++}`;
    const insertion = range.cloneRange(); insertion.collapse(true); range.deleteContents(); const token = document.createElement('span'); token.textContent = `{{${key}}}`; token.dataset.fieldKey = key; token.className = 'text-blue-700 dark:text-blue-300 font-mono bg-blue-50 dark:bg-blue-950/40 px-1 rounded'; insertion.insertNode(token);
    setFields((previous) => [...previous, { id: `manual-docx-field-${Date.now()}`, key, label: fieldName.trim(), type: fieldType, required: false, sourceText: pending.text, sourceMappings, section: 'General', description: '', options: [], stepOrder: previous.length }]);
    setValues((previous) => ({ ...previous, [key]: '' }));
    setBlocks((previous) => previous.map((block, index) => { const section = root.querySelectorAll('section')[index]; return section ? { ...block, html: section.innerHTML } : block; }));
    setNotice(`${fieldName.trim()} created. Select the next field.`); setFieldName(''); setFieldType('text'); setShowFieldDialog(false); clearSelection();
  };

  const linkPendingSelectionToField = (field: ManualDocxField) => {
    const root = previewRef.current;
    if (!root || !pending) return;
    const sourceMappings = pending.sourceMappings;
    const runNodes = sourceMappings.map((mapping) => Array.from(root.querySelectorAll<HTMLElement>('[data-run-id]')).find((node) => node.dataset.sourcePart === mapping.sourcePart && node.dataset.paragraphId === mapping.paragraphId && node.dataset.runId === mapping.runId));
    if (runNodes.some((node): node is undefined => !node)) { setNotice('The selected text could not be mapped safely. Please select the text again.'); return; }
    const startPoint = pointAtTextOffset(runNodes[0]!, sourceMappings[0].startOffset);
    const endPoint = pointAtTextOffset(runNodes[runNodes.length - 1]!, sourceMappings[sourceMappings.length - 1].endOffset);
    const range = document.createRange();
    range.setStart(startPoint.container, startPoint.offset);
    range.setEnd(endPoint.container, endPoint.offset);
    const insertion = range.cloneRange();
    insertion.collapse(true);
    range.deleteContents();
    const token = document.createElement('span');
    token.textContent = `{{${field.key}}}`;
    token.dataset.fieldKey = field.key;
    token.className = 'text-blue-700 dark:text-blue-300 font-mono bg-blue-50 dark:bg-blue-950/40 px-1 rounded';
    insertion.insertNode(token);
    setFields((previous) => previous.map((current) => current.key === field.key ? { ...current, sourceMappings: [...current.sourceMappings, ...sourceMappings] } : current));
    setBlocks((previous) => previous.map((block, index) => { const section = root.querySelectorAll('section')[index]; return section ? { ...block, html: section.innerHTML } : block; }));
    setNotice(`${field.label} linked to another occurrence.`);
    setFieldName('');
    setFieldType('text');
    setShowFieldDialog(false);
    clearSelection();
  };

  const updateValue = (key: string, value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  const deleteField = (key: string) => {
    const field = fields.find((item) => item.key === key);
    if (!field) return;
    setFields((previous) => previous.filter((item) => item.key !== key));
    setValues((previous) => { const next = { ...previous }; delete next[key]; return next; });
    const remainingFields = fields.filter((item) => item.key !== key);
    const restoredBlocks = remainingFields.reduce((current, item) => applyFieldTokenToBlocks(current, item), originalBlocksRef.current.map((block) => ({ ...block })));
    setBlocks(restoredBlocks);
    delete inputRefs.current[key];
    setNotice(`${field.label} deleted.`);
  };
  const focusField = (key: string) => { inputRefs.current[key]?.focus(); inputRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const handlePreviewClick = (event: React.MouseEvent<HTMLDivElement>) => { const element = (event.target as HTMLElement).closest<HTMLElement>('[data-field-key]'); if (element?.dataset.fieldKey) focusField(element.dataset.fieldKey); };
  const matchingPendingFields = pending ? fields.filter((field) => field.sourceText.trim().toLocaleLowerCase() === pending.text.trim().toLocaleLowerCase()) : [];
  const generatePdf = async (format: 'pdf' | 'docx' = 'pdf') => {
    if (!sourceFile || !fields.length || generating) return;
    setGenerating(true); setError(''); setNotice(`Generating ${format === 'docx' ? 'Word' : 'PDF'}…`);
    try {
      const form = new FormData();
      form.append('file', sourceFile, sourceFile.name);
      form.append('fields', JSON.stringify(fields));
      form.append('values', JSON.stringify(values));
      const response = await fetch(`${API_BASE_URL}/templates/manual-docx/generate?format=${format}`, { method: 'POST', body: form, credentials: 'include', headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : undefined });
      if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.message || 'DOCX generation failed.'); }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${fileName.replace(/\.docx$/i, '') || 'generated-document'}.${format}`; link.click(); URL.revokeObjectURL(url);
      setNotice(`${format === 'docx' ? 'Word' : 'PDF'} generated successfully.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'DOCX generation failed.'); }
    finally { setGenerating(false); }
  };
  const saveDraft = async () => {
    if (!sourceFile || !fields.length || !onSaved || generating) return;
    setGenerating(true); setError(''); setNotice('Saving draft…');
    try {
      const form = new FormData(); form.append('file', sourceFile, sourceFile.name); form.append('name', fileName.replace(/\.docx$/i, '').slice(0, 150)); form.append('category', 'General'); form.append('description', 'Manual DOCX template created from a selectable source document.'); form.append('fields', JSON.stringify(fields.map((field, stepOrder) => ({ ...field, stepOrder })))); form.append('blocks', JSON.stringify(blocks)); form.append('originalBlocks', JSON.stringify(originalBlocksRef.current)); form.append('values', JSON.stringify(values)); form.append('previewConfig', JSON.stringify(pageMetrics));
      const response = await fetch(`${API_BASE_URL}/templates/manual-docx/save`, { method: 'POST', body: form, credentials: 'include', headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : undefined });
      if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.message || 'Template draft could not be saved.'); }
      const saved = await response.json();
      const templateId = saved?.data?.template?.id;
      if (!templateId) throw new Error('Template draft was saved without an identifier.');
      const reviewResponse = await fetch(`${API_BASE_URL}/templates/${encodeURIComponent(templateId)}/review`, { credentials: 'include', headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : undefined });
      if (!reviewResponse.ok) throw new Error('Template draft was saved but could not be reloaded for verification.');
      const review = await reviewResponse.json();
      const persistedModel = review?.data?.template?.wizardSteps?.documentModel;
      if (!persistedModel || !Array.isArray(persistedModel.blocks) || !Array.isArray(persistedModel.fields)) throw new Error('Reloaded template is missing its saved document model.');
      await onSaved(templateId); setNotice('Template saved and reloaded. Continue in Partner Review.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Template draft could not be saved.'); }
    finally { setGenerating(false); }
  };

  return <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4"><div className="w-full max-w-7xl h-[min(94vh,950px)] bg-[var(--color-canvas-white)] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-[var(--radius-cards)] shadow-2xl flex flex-col overflow-hidden"><header className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between"><div className="min-w-0"><div className="text-[10px] uppercase tracking-wider text-blue-600 font-bold">Manual DOCX template</div><h2 className="text-base font-semibold text-ink-black dark:text-white">Select text to create a field</h2><p className="text-[11px] text-slate-500 truncate">{fileName || 'Upload a Word document with selectable structure'}</p></div><button onClick={onCancel} className="btn-ghost text-xs flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> Back</button></header><div className="px-6 py-3 border-b border-slate-100 dark:border-slate-900 flex items-center gap-3"><label className="btn-filled text-xs cursor-pointer inline-flex items-center gap-2"><FileText className="w-3.5 h-3.5" />{fileName ? 'Replace DOCX' : 'Upload DOCX'}<input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void loadDocx(file); event.currentTarget.value = ''; }} /></label><button type="button" onClick={() => void saveDraft()} disabled={!sourceFile || !fields.length || !onSaved || generating} className="btn-ghost text-xs inline-flex items-center gap-2 disabled:opacity-50">Save Template</button><button type="button" onClick={() => void generatePdf()} disabled={!sourceFile || !fields.length || generating} className="btn-ghost text-xs inline-flex items-center gap-2 disabled:opacity-50"><FileText className="w-3.5 h-3.5" />{generating ? 'Generating…' : 'Generate PDF'}</button><button type="button" onClick={() => void generatePdf('docx')} disabled={!sourceFile || !fields.length || generating} className="btn-ghost text-xs disabled:opacity-50">Generate Word (.docx)</button><span className="text-[11px] text-slate-500">Select text, then define a field token.</span></div>{(error || notice) && <div className={`mx-4 sm:mx-6 mt-3 px-3 py-2 rounded-lg text-xs ${error ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>{error || notice}</div>}<main className="flex-1 min-h-0 flex overflow-hidden bg-[var(--color-paper-mist)] dark:bg-slate-900"><aside className="w-72 shrink-0 overflow-auto bg-[var(--color-canvas-white)] dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 p-6"><div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-4">Fields ({fields.length})</div>{fields.map((field) => <div key={field.id} className="floating-artifact p-4 mb-3 space-y-2"><div className="flex items-start justify-between gap-2"><div className="text-xs font-semibold">{field.label}</div><button type="button" onClick={() => deleteField(field.key)} className="p-1 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30" aria-label="Delete field" title="Delete field"><Trash2 className="w-3.5 h-3.5" /></button></div><div className="text-[10px] font-mono text-slate-500">{field.key} · {field.type}</div><label className="block mt-2 text-[10px] text-slate-500">{field.required ? 'Value *' : 'Value'}{field.type === 'multiline' || field.type === 'address' ? <textarea ref={(node) => { inputRefs.current[field.key] = node; }} value={values[field.key] || ''} onFocus={() => focusField(field.key)} onChange={(event) => updateValue(field.key, event.target.value)} className="input-composer mt-1 w-full text-xs min-h-16 resize-y" placeholder={`Enter ${field.label.toLowerCase()}`} /> : <input ref={(node) => { inputRefs.current[field.key] = node; }} value={values[field.key] || ''} onFocus={() => focusField(field.key)} onChange={(event) => updateValue(field.key, event.target.value)} className="input-composer mt-1 w-full text-xs" placeholder={`Enter ${field.label.toLowerCase()}`} />}</label></div>)}</aside><div className="flex-1 overflow-auto p-6 lg:p-8">{loading ? <div className="h-full flex items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Reading DOCX structure…</div> : !blocks.length ? <div className="h-full min-h-64 flex flex-col items-center justify-center text-center text-slate-500"><FileText className="w-10 h-10 mb-3 opacity-50" /><p className="text-sm font-medium">Upload a DOCX to begin</p><p className="text-xs mt-1">The preview remains selectable and keeps source paragraph/run mappings.</p></div> : <div ref={previewRef} onClick={handlePreviewClick} onMouseUp={captureSelection} onTouchEnd={captureSelection} className="mx-auto legal-document-paper shadow-2xl text-sm leading-relaxed text-slate-900 dark:text-slate-100 select-text [&_p]:my-3 [&_span]:whitespace-pre-wrap" style={{ width: `${pageMetrics.width}px`, minHeight: `${pageMetrics.height}px`, padding: `${pageMetrics.top}px ${pageMetrics.right}px ${pageMetrics.bottom}px ${pageMetrics.left}px`, boxSizing: 'border-box' }}>{blocks.map((block, index) => <section key={`${block.sourcePart}-${index}`} dangerouslySetInnerHTML={{ __html: renderDocxHtml(block.html, fields, values) }} />)}</div>}</div></main>{pending && <div className="fixed z-[60] flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 text-white shadow-xl text-xs" style={{ left: Math.max(12, pending.rect.left), top: pending.rect.top }}><MousePointer2 className="w-3.5 h-3.5 text-blue-300" /><span>Text selected</span><button type="button" onClick={() => { setFieldName(''); setFieldType('text'); setShowFieldDialog(true); }} className="ml-2 px-2.5 py-1 rounded-md bg-blue-500 flex items-center gap-1"><Check className="w-3 h-3" /> Create Field</button><button type="button" onClick={clearSelection} className="p-1 rounded hover:bg-white/10" aria-label="Cancel selection"><X className="w-3.5 h-3.5" /></button></div>}{showFieldDialog && <div className="fixed inset-0 z-[70] bg-slate-950/50 flex items-center justify-center p-4"><form onSubmit={(event) => { event.preventDefault(); createField(); }} className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5"><h3 className="text-base font-semibold mb-3">Create field</h3>{matchingPendingFields.length > 0 && <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50/70 p-3"><div className="text-xs font-semibold text-blue-900 mb-2">Use existing field</div>{matchingPendingFields.map((field) => <button key={field.key} type="button" onClick={() => linkPendingSelectionToField(field)} className="w-full text-left rounded-md border border-blue-200 bg-white px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 inline-flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> {field.label}</span><span className="text-[10px] text-blue-500">{fieldOccurrenceCount(field)} {fieldOccurrenceCount(field) === 1 ? 'occurrence' : 'occurrences'}</span></button>)}</div>}<label className="text-xs font-medium block">Field name<input autoFocus value={fieldName} onChange={(event) => setFieldName(event.target.value)} className="input-composer mt-1 w-full text-sm" /></label><label className="text-xs font-medium block mt-3">Field type<select value={fieldType} onChange={(event) => setFieldType(event.target.value as ManualDocxField['type'])} className="input-composer mt-1 w-full text-sm">{MANUAL_DOCX_CREATE_FIELD_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => { setFieldName(''); setFieldType('text'); setShowFieldDialog(false); clearSelection(); }} className="btn-ghost text-xs">Cancel</button><button type="submit" className="btn-filled text-xs inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> {matchingPendingFields.length ? 'Create new field' : 'Create field'}</button></div></form></div>}</div></div>;
};
