import { AppError } from '../middlewares/errorHandler';

export type ManualDocxSourceMapping = { sourcePart: string; paragraphId: string; runId: string; startOffset: number; endOffset: number; occurrenceId?: string };
export type ManualDocxPreviewConfig = { width: number; height: number; top: number; right: number; bottom: number; left: number };
export type ManualDocxPersistedField = { id: string; key: string; label: string; type: string; required: boolean; sourceText: string; sourceMappings: ManualDocxSourceMapping[]; section: string; description: string; options: string[]; stepOrder: number };
export type ManualDocxBlock = { html: string; text: string; sourcePart: string };

const FIELD_TYPES = new Set(['text', 'multiline', 'date', 'number', 'currency', 'select', 'address']);
const MAX_STRING = 200_000;

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Builds the editable document representation from the persisted source model. */
export function renderManualDocxHtml(blocks: ManualDocxBlock[], fields: ManualDocxPersistedField[], values: Record<string, unknown>): string {
  return blocks.map((block) => fields.reduce((html, field) => {
    const value = values[field.key] == null ? '' : String(values[field.key]);
    const replacement = value ? escapeHtml(value) : `<span class="text-slate-400 italic">[${escapeHtml(field.label)}]</span>`;
    const escapedKey = field.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedLabel = field.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return html.replace(new RegExp(`\\{\\{${escapedKey}\\}\\}|<span\\b[^>]*>\\[${escapedLabel}\\]<\\/span>`, 'gi'), replacement);
  }, block.html)).join('');
}

function boundedString(value: unknown, field: string, max = MAX_STRING): string {
  if (typeof value !== 'string' || value.length > max) throw new AppError(`Manual DOCX ${field} is invalid.`, 400);
  return value;
}
function boundedFinite(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new AppError(`Manual DOCX ${field} is invalid.`, 400);
  return value;
}

export function normalizeManualDocxModel(fieldsInput: unknown, blocksInput: unknown, previewInput: unknown, originalBlocksInput?: unknown, valuesInput?: unknown) {
  if (!Array.isArray(fieldsInput) || fieldsInput.length > 100 || !Array.isArray(blocksInput) || blocksInput.length > 5000) throw new AppError('Manual DOCX model is invalid.', 400);
  const keys = new Set<string>();
  const fields: ManualDocxPersistedField[] = fieldsInput.map((raw, index) => {
    if (!raw || typeof raw !== 'object') throw new AppError('Manual DOCX field is invalid.', 400);
    const field = raw as Record<string, unknown>;
    const key = boundedString(field.key, 'field key', 150);
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key) || keys.has(key)) throw new AppError('Manual DOCX field keys must be unique and valid.', 400);
    keys.add(key);
    const type = boundedString(field.type || 'text', 'field type', 20);
    if (!FIELD_TYPES.has(type)) throw new AppError('Manual DOCX field type is invalid.', 400);
    const rawMappings = field.sourceMappings;
    if (!Array.isArray(rawMappings) || rawMappings.length < 1 || rawMappings.length > 1000) throw new AppError('Manual DOCX field mapping is invalid.', 400);
    const sourceMappings = rawMappings.map((rawMapping) => {
      if (!rawMapping || typeof rawMapping !== 'object') throw new AppError('Manual DOCX field mapping is invalid.', 400);
      const mapping = rawMapping as Record<string, unknown>;
      const startOffset = mapping.startOffset;
      const endOffset = mapping.endOffset;
      if (!Number.isInteger(startOffset) || !Number.isInteger(endOffset) || (startOffset as number) < 0 || (endOffset as number) <= (startOffset as number) || (endOffset as number) > MAX_STRING) throw new AppError('Manual DOCX field mapping offsets are invalid.', 400);
      const occurrenceId = mapping.occurrenceId === undefined ? undefined : boundedString(mapping.occurrenceId, 'occurrence id', 150);
      return { sourcePart: boundedString(mapping.sourcePart, 'source part', 300), paragraphId: boundedString(mapping.paragraphId, 'paragraph id', 150), runId: boundedString(mapping.runId, 'run id', 150), startOffset: startOffset as number, endOffset: endOffset as number, ...(occurrenceId ? { occurrenceId } : {}) };
    });
    const options = Array.isArray(field.options) ? field.options.map((option) => boundedString(option, 'option', 500)) : [];
    if (options.length > 50) throw new AppError('Manual DOCX field options are invalid.', 400);
    const label = boundedString(field.label, 'field label', 150).trim();
    if (!label) throw new AppError('Manual DOCX field label is invalid.', 400);
    return { id: boundedString(field.id || `manual-docx-field-${index + 1}`, 'field id', 150), key, label, type, required: Boolean(field.required), sourceText: boundedString(field.sourceText, 'source text'), sourceMappings, section: boundedString(field.section || 'General', 'section', 150).trim() || 'General', description: typeof field.description === 'string' ? field.description.slice(0, 1000) : '', options, stepOrder: Number.isInteger(field.stepOrder) && (field.stepOrder as number) >= 0 ? field.stepOrder as number : index };
  });
  const blocks: ManualDocxBlock[] = blocksInput.map((raw) => {
    if (!raw || typeof raw !== 'object') throw new AppError('Manual DOCX block is invalid.', 400);
    const block = raw as Record<string, unknown>;
    return { html: boundedString(block.html, 'block HTML'), text: boundedString(block.text, 'block text'), sourcePart: boundedString(block.sourcePart, 'block source part', 300) };
  });
  const originalBlocks = (originalBlocksInput === undefined ? blocksInput : originalBlocksInput);
  if (!Array.isArray(originalBlocks) || originalBlocks.length > 5000) throw new AppError('Manual DOCX original model is invalid.', 400);
  const normalizedOriginalBlocks: ManualDocxBlock[] = originalBlocks.map((raw) => {
    if (!raw || typeof raw !== 'object') throw new AppError('Manual DOCX original block is invalid.', 400);
    const block = raw as Record<string, unknown>;
    return { html: boundedString(block.html, 'original block HTML'), text: boundedString(block.text, 'original block text'), sourcePart: boundedString(block.sourcePart, 'original block source part', 300) };
  });
  const currentValues: Record<string, string> = valuesInput && typeof valuesInput === 'object' && !Array.isArray(valuesInput)
    ? Object.fromEntries(Object.entries(valuesInput as Record<string, unknown>).map(([key, value]) => [boundedString(key, 'value key', 150), boundedString(value, 'field value', MAX_STRING)]))
    : {};
  const fallback = { width: 793.7, height: 1122.5, top: 96, right: 96, bottom: 96, left: 96 };
  const config = (previewInput && typeof previewInput === 'object' ? previewInput : fallback) as Record<string, unknown>;
  const previewConfig: ManualDocxPreviewConfig = { width: boundedFinite(config.width ?? fallback.width, 'preview width', 100, 5000), height: boundedFinite(config.height ?? fallback.height, 'preview height', 100, 7000), top: boundedFinite(config.top ?? fallback.top, 'preview top margin', 0, 2000), right: boundedFinite(config.right ?? fallback.right, 'preview right margin', 0, 2000), bottom: boundedFinite(config.bottom ?? fallback.bottom, 'preview bottom margin', 0, 2000), left: boundedFinite(config.left ?? fallback.left, 'preview left margin', 0, 2000) };
  return { fields, blocks, originalBlocks: normalizedOriginalBlocks, previewConfig, currentValues };
}
