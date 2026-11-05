import React from 'react';
import { api } from '../../services/api';
import type { IntakeAnswers, AnswerValue } from '../../../shared/clientIntake/submission';
import type { IntakeFormField } from './IntakeFormFields';
import { DocumentAutofillUploadReview, type DocumentAutofillSuggestion } from '../document-autofill/DocumentAutofillUploadReview';
import { submitAndWaitForOCRJob } from '../../services/ocrJobs';

function getValue(root: unknown, path: (string | number)[]) {
  let value: any = root;
  for (const part of path) value = value?.[part];
  return value;
}
function setValue(root: any, path: (string | number)[], value: AnswerValue): any {
  const [head, ...tail] = path;
  if (head === undefined) return root;
  if (typeof head === 'number') {
    const list = Array.isArray(root) ? [...root] : [];
    while (list.length <= head) list.push({ _rowId: crypto.randomUUID() });
    list[head] = setValue(list[head] ?? { _rowId: crypto.randomUUID() }, tail, value);
    return list;
  }
  const object = root && typeof root === 'object' && !Array.isArray(root) ? { ...root } : {};
  object[head] = tail.length ? setValue(object[head], tail, value) : value;
  return object;
}
/** Client-intake API adapter; the shared document review component owns presentation only. */
export function ClientIntakeDocumentUpload({ answers, fields, disabled, prepareDraft, requestId, target, compact, onApply, onManual }: {
  answers: IntakeAnswers; fields: IntakeFormField[]; disabled: boolean; prepareDraft?: () => Promise<string>; requestId?: string;
  target?: { scopeId: string; instanceId: string; containerFieldId?: string; label: string; scalarIndex?: number }; compact?: boolean;
  onApply: (answers: IntakeAnswers) => void;
  onManual?: () => void;
}) {
  const scalarSnapshot = React.useRef<string | null>(null);
  const extractionInstance = React.useRef<string | undefined>(target?.instanceId);
  const latestAnswers = React.useRef(answers); latestAnswers.current = answers;
  const extract = async (file: File, signal: AbortSignal) => {
    const body = new FormData(); body.append('file', file);
    if (!requestId && !prepareDraft) throw new Error('Document upload is unavailable for this form.');
    const endpoint = requestId
      ? `/client/requests/${encodeURIComponent(requestId)}/intake-document-extractions`
      : `/client/intake-drafts/${encodeURIComponent(await prepareDraft!())}/document-extractions`;
    if (target?.scalarIndex !== undefined && target.containerFieldId) {
      scalarSnapshot.current = JSON.stringify(answers[target.containerFieldId]);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scalarSnapshot.current));
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      extractionInstance.current = `scalar-${target.scalarIndex}-${hash}`;
    } else extractionInstance.current = target?.instanceId;
    return submitAndWaitForOCRJob<{ suggestions?: unknown[]; message?: string }>((jobId) => api.post(endpoint, body, {
      signal,
      headers: { 'x-ocr-job-id': jobId, ...(target ? { 'x-intake-party-scope': target.scopeId, 'x-intake-party-instance': extractionInstance.current! } : {}) },
    }), signal).then(result => ({
      suggestions: (result.suggestions ?? []) as DocumentAutofillSuggestion[],
      ...(result.message ? { message: result.message as string } : {}),
    }));
  };
  const apply = (suggestions: DocumentAutofillSuggestion[]) => {
    let next: IntakeAnswers = latestAnswers.current;
    if (target?.scalarIndex !== undefined && target.containerFieldId
      && JSON.stringify(next[target.containerFieldId]) !== scalarSnapshot.current) {
      throw new Error('This party list changed. Read the document again before applying.');
    }
    suggestions.forEach(item => {
      if (target && (!item.partyTarget || item.partyTarget.scopeId !== target.scopeId || item.partyTarget.instanceId !== extractionInstance.current)) return;
      if (target?.scalarIndex !== undefined && target.containerFieldId) {
        const rows = next[target.containerFieldId];
        if (!Array.isArray(rows) || target.scalarIndex >= rows.length || typeof item.value !== 'string'
          || item.fieldId !== `${target.containerFieldId}.*.name`) return;
        next = { ...next, [target.containerFieldId]: rows.map((row, index) => index === target.scalarIndex ? item.value as string : row) };
        return;
      }
      if (target?.containerFieldId) {
        const rows = next[target.containerFieldId];
        if (!Array.isArray(rows)) return;
        const rowIndex = rows.findIndex(row => row && typeof row === 'object' && !Array.isArray(row) && row._rowId === target.instanceId);
        if (rowIndex < 0 || item.path[0] !== target.containerFieldId) return;
        const updatedRows = rows.map((row, index) => index === rowIndex ? setValue(row, item.path.slice(1), item.value as AnswerValue) : row);
        next = { ...next, [target.containerFieldId]: updatedRows };
      } else next = setValue(next, item.path, item.value as AnswerValue);
    });
    onApply(next);
  };
  const currentValue = (suggestion: DocumentAutofillSuggestion) => {
    if (target?.scalarIndex !== undefined && target.containerFieldId) {
      const rows = answers[target.containerFieldId];
      return Array.isArray(rows) ? rows[target.scalarIndex] : undefined;
    }
    if (target?.containerFieldId && suggestion.path[0] === target.containerFieldId) {
      const rows = answers[target.containerFieldId];
      const row = Array.isArray(rows) ? rows.find(item => item && typeof item === 'object' && !Array.isArray(item) && item._rowId === target.instanceId) : undefined;
      return getValue(row, suggestion.path.slice(1));
    }
    return getValue(answers, suggestion.path);
  };
  return <DocumentAutofillUploadReview
    fields={fields}
    disabled={disabled}
    getCurrentValue={currentValue}
    onExtract={extract}
    onApply={apply}
    compact={compact}
    onManual={onManual}
    title={target ? `Fill ${target.label} from a document` : undefined}
    uploadLabel={target ? compact ? 'Upload' : `Upload for ${target.label}` : undefined}
  />;
}
