import React from 'react';
import { FileUp, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../services/api';
import { useApp } from '../../context/AppContext';
import type { AgreementKey, IntakeDiscovery, IntakeSelection } from '../../../shared/clientIntake/types';
import { buildPartyAutofillSelection, discoverAgreementPartyScopes, getPartyRegistration } from '../../../shared/documentAutofill/registry';
import { staffPartyMetadata } from '../../../shared/documentAutofill/staffPartyMetadata';
import { applyPartyAutofillSuggestions, readPartyAutofillValue } from '../../../shared/documentAutofill/partyApply';
import { DocumentAutofillUploadReview, type DocumentAutofillSuggestion } from './DocumentAutofillUploadReview';
import { submitAndWaitForOCRJob } from '../../services/ocrJobs';

interface BuilderResponse {
  discovery: IntakeDiscovery;
  publishedDefinition?: { id: string; selection: IntakeSelection } | null;
  draft?: { publishedDefinitionId: string | null; publishedDefinition?: { id?: string; selection: IntakeSelection } | null } | null;
}

function PartyUploadAction<T extends object>({
  templateId, taskId, role, definitionId, discovery, selection, state, getState, onApply, scopeId, instanceId, scopeLabel, disabled, inline = false,
}: {
  templateId: string; taskId?: string; role: 'partner' | 'lawyer'; definitionId?: string; discovery: IntakeDiscovery; selection: IntakeSelection; state: T;
  getState?: () => T; onApply: (state: T) => void | Promise<void>; scopeId: string; instanceId: string; scopeLabel: string; disabled: boolean; inline?: boolean;
}) {
  const scope = discoverAgreementPartyScopes({ discovery, state, role, authorizedTemplate: true,
    selectedClientFieldIds: new Set(selection.fields.map(field => field.fieldId)) }).find(item => item.scopeId === scopeId);
  const fields = scope?.instances.find(item => item.id === instanceId)?.fields ?? [];
  if (!scope?.registered || !fields.length) return null;
  const target = { scopeId, instanceId };
  const extract = async (file: File, signal: AbortSignal) => {
    const body = new FormData(); body.append('file', file);
    return submitAndWaitForOCRJob<{ suggestions?: unknown[]; message?: string }>((jobId) => api.post(`/${role}/${encodeURIComponent(templateId)}/document-extractions`, body, {
      signal,
      headers: { 'x-ocr-job-id': jobId, 'x-intake-party-scope': scopeId, 'x-intake-party-instance': instanceId, ...(taskId ? { 'x-intake-task-id': taskId } : {}) },
    }), signal).then(result => ({
      suggestions: (result.suggestions ?? []) as DocumentAutofillSuggestion[],
      ...(result.message ? { message: result.message as string } : {}),
    }));
  };
  const apply = async (suggestions: DocumentAutofillSuggestion[]) => {
    if (role === 'lawyer') {
      if (!taskId) throw new Error('Open your assigned task again before applying these values.');
      const latest = await api.get(`/client-intake/lawyer/${encodeURIComponent(templateId)}/party-autofill?taskId=${encodeURIComponent(taskId)}`);
      if (latest.data.publishedDefinition?.id !== definitionId) throw new Error('The published client form changed while you were reviewing. Reload the task and read the document again.');
    }
    const current = getState?.() ?? state;
    const next = applyPartyAutofillSuggestions({ state: current, discovery, selection, target, suggestions, role });
    if (next !== current) onApply(next);
  };
  const upload = <DocumentAutofillUploadReview
    fields={fields.map(item => ({ id: item.id, label: item.field.label, required: item.required }))}
    disabled={disabled} getCurrentValue={suggestion => {
      const registered = fields.find(item => item.id === suggestion.fieldId);
      return registered ? readPartyAutofillValue(getState?.() ?? state, registered, instanceId) : undefined;
    }} onExtract={extract} onApply={apply} compact iconOnly={!inline} title={`Fill ${scopeLabel} from a document`} uploadLabel={inline ? 'Upload' : 'Upload & autofill'}
  />;
  if (inline) return upload;
  return <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2.5 dark:border-sky-900/70 dark:bg-sky-950/30">
    <div className="flex min-w-0 items-center gap-2"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-sky-700 dark:bg-slate-900 dark:text-sky-300"><FileUp size={15} aria-hidden="true" /></span>
      <span className="min-w-0"><span className="block truncate text-sm font-medium">{scopeLabel}</span><span className="block text-xs text-slate-600 dark:text-slate-300">Review extracted values before applying</span></span>
    </div>
    {upload}
  </div>;
}

/** Shared metadata/controller hook. Server routes enforce staff, task and party-scope authorization. */
export function useStaffPartyAutofill<T extends object>({ agreement, templateId, state, getState, onApply }: {
  agreement: AgreementKey; templateId: string; state: T; getState?: () => T; onApply: (state: T) => void;
}) {
  const { currentUser, selectedTaskId, tasks } = useApp();
  const role: 'partner' | 'lawyer' | null = currentUser.role === 'boss' ? 'partner' : currentUser.role === 'employee' ? 'lawyer' : null;
  const [metadata, setMetadata] = React.useState<BuilderResponse | null>(null);
  const [error, setError] = React.useState('');
  const task = tasks.find(item => item.id === selectedTaskId);
  const taskMatches = role === 'partner' ? (!selectedTaskId || !task || task.templateId === templateId)
    : Boolean(role === 'lawyer' && task && task.templateId === templateId && task.assigneeId === currentUser.id);
  const locked = Boolean(task?.documentId);

  React.useEffect(() => {
    if (!role || !templateId || role === 'lawyer' && !selectedTaskId) return;
    const controller = new AbortController();
    setMetadata(null); setError('');
    const url = role === 'partner' ? `/partner/client-intake/${encodeURIComponent(templateId)}`
      : `/client-intake/lawyer/${encodeURIComponent(templateId)}/party-autofill`;
    const requestUrl = role === 'lawyer' ? `${url}?taskId=${encodeURIComponent(selectedTaskId!)}` : url;
    void api.get(requestUrl, { signal: controller.signal })
      .then(response => {
        const value = response.data as BuilderResponse;
        if (value.discovery.templateId !== templateId || value.discovery.agreement !== agreement) throw new Error('This agreement’s intake metadata does not match the active wizard.');
        setMetadata({ ...value, discovery: staffPartyMetadata(value.discovery) });
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof ApiError ? cause.message : 'Party autofill is currently unavailable.'); });
    return () => controller.abort();
  }, [agreement, currentUser.id, currentUser.role, role, selectedTaskId, templateId]);

  const definition = metadata?.publishedDefinition ?? metadata?.draft?.publishedDefinition;
  const selection = definition?.selection;
  const displaySelection = metadata ? buildPartyAutofillSelection(metadata.discovery) : undefined;
  const definitionId = definition?.id ?? metadata?.draft?.publishedDefinitionId ?? undefined;
  const status = locked ? 'This task already has a saved document. Reopen its authorized editing workflow to make changes.'
    : !taskMatches ? 'Select the task assigned to this agreement before using autofill.'
      : error || (!metadata ? 'Loading party upload settings…' : '');
  const renderAction = (scopeId: string, instanceId: string, scopeLabel: string): React.ReactNode => {
    if (!role || !templateId) return null;
    const registered = getPartyRegistration(agreement)?.scopes.find(scope => scope.id === scopeId);
    if (!registered || registered.unsupportedReason && !registered.staffSupported) return null;
    const disabled = !metadata || !displaySelection || !taskMatches || locked;
    if (!metadata || !displaySelection) return <button type="button" disabled title={status || 'Loading party upload settings…'}
      aria-label={`Upload document for ${scopeLabel}`} className="inline-flex h-8 w-8 min-h-8 shrink-0 items-center justify-center rounded-md border border-sky-200 bg-white text-sky-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"><FileUp size={14} aria-hidden="true" /></button>;
    return <PartyUploadAction key={`${scopeId}:${instanceId}`} templateId={templateId}
      taskId={role === 'lawyer' ? selectedTaskId || undefined : selectedTaskId || undefined} role={role} definitionId={definitionId}
      discovery={metadata.discovery} selection={displaySelection} state={state} getState={getState} onApply={onApply}
      scopeId={scopeId} instanceId={instanceId} scopeLabel={scopeLabel} disabled={disabled} inline />;
  };
  return { role, metadata, error, selection, displaySelection, definitionId, selectedTaskId, taskMatches, locked, status, renderAction };
}

/** Shared staff wizard integration. Runtime party/row actions come only from the central registry. */
export function StaffPartyAutofill<T extends object>(props: {
  agreement: AgreementKey; templateId: string; state: T; getState?: () => T; onApply: (state: T) => void;
}) {
  const { templateId, state, getState, onApply } = props;
  const controller = useStaffPartyAutofill(props);
  const { role, metadata, displaySelection, definitionId, selectedTaskId, taskMatches, locked, status } = controller;
  if (!role || !templateId || role === 'lawyer' && !selectedTaskId) return null;
  const scopes = metadata && displaySelection ? discoverAgreementPartyScopes({ discovery: metadata.discovery, state, role, authorizedTemplate: true,
    selectedClientFieldIds: new Set(displaySelection.fields.map(field => field.fieldId)) }).filter(scope => scope.registered) : [];
  const entries = scopes.flatMap(scope => scope.instances.map((instance, index) => {
    return { scope, instance, label: `${scope.label}${scope.cardinality === 'repeatable' ? ` ${index + 1}` : ''}` };
  }));

  return <section aria-label="Party document autofill" className="mx-4 my-3 rounded-xl border border-sky-200 bg-white p-3 shadow-sm sm:mx-6 dark:border-sky-900/70 dark:bg-slate-900">
    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100"><ShieldCheck size={16} className="text-sky-700 dark:text-sky-300" aria-hidden="true" /> Fill party details from a document</div>
    {status && <p role="status" className="mb-2 text-xs text-slate-600 dark:text-slate-300">{status}</p>}
    {!metadata ? <p role="status" className="text-xs text-slate-600 dark:text-slate-300">{controller.error || 'Loading agreement fields…'}</p>
      : entries.length === 0 ? <p className="text-xs text-slate-600 dark:text-slate-300">No supported party fields are available in this agreement.</p>
    : <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{entries.map(({ scope, instance, label }) => <PartyUploadAction key={`${scope.scopeId}:${instance.id}`} templateId={templateId} taskId={selectedTaskId || undefined} role={role} definitionId={definitionId}
                discovery={metadata.discovery} selection={displaySelection!} state={state} getState={getState} onApply={onApply} scopeId={scope.scopeId} instanceId={instance.id} scopeLabel={label} disabled={!taskMatches || locked} />)}</div>}
  </section>;
}

export const PartnerPartyAutofill = StaffPartyAutofill;

interface PartyUploadContextValue {
  renderAction: (scopeId: string, instanceId: string, label: string) => React.ReactNode;
  scalarId: (scopeId: string, index: number) => string;
  removeScalar: (scopeId: string, index: number) => void;
}
const PartyUploadContext = React.createContext<PartyUploadContextValue | null>(null);

/** One controller per wizard; small row actions share its metadata and existing OCR workflow. */
export function StaffPartyAutofillProvider<T extends object>(props: {
  agreement: AgreementKey; templateId: string; state: T; getState?: () => T;
  onApply: (state: T) => void; children: React.ReactNode;
}) {
  const scalarIds = React.useRef<Record<string, string[]>>({});
  const scalarId = (scopeId: string, index: number): string => {
    const ids = scalarIds.current[scopeId] ??= [];
    while (ids.length <= index) ids.push(`party-${globalThis.crypto.randomUUID()}`);
    return ids[index];
  };
  const project = (state: T): T => {
    if (props.agreement !== 'house-rental') return state;
    const source = state as Record<string, unknown>;
    return { ...state, ...Object.fromEntries(['landlords', 'tenants'].map(scope => [scope,
      (source[scope] as string[]).map((name, index) => ({ id: scalarId(scope, index), name }))])) };
  };
  const controller = useStaffPartyAutofill({ ...props, state: project(props.state),
    getState: () => project(props.getState?.() ?? props.state), onApply: next => {
      if (props.agreement !== 'house-rental') { props.onApply(next); return; }
      const source = next as Record<string, unknown>;
      props.onApply({ ...next, ...Object.fromEntries(['landlords', 'tenants'].map(scope => [scope,
        (source[scope] as Array<{ name: string }>).map(row => row.name)])) });
    } });
  return <PartyUploadContext.Provider value={{ renderAction: controller.renderAction, scalarId,
    removeScalar: (scope, index) => { scalarIds.current[scope]?.splice(index, 1); } }}>
    {controller.status && <p role="status" className="mx-4 my-2 rounded-lg border border-sky-100 bg-sky-50 px-3 py-2 text-xs text-slate-600 dark:border-sky-900 dark:bg-sky-950 dark:text-slate-300">{controller.status}</p>}
    {props.children}
  </PartyUploadContext.Provider>;
}

export function PartyUploadButton({ scopeId, instanceId, rowIndex, label }: {
  scopeId: string; instanceId?: string; rowIndex?: number; label: string;
}) {
  const context = React.useContext(PartyUploadContext);
  if (!context) return null;
  const id = instanceId ?? (rowIndex !== undefined ? context.scalarId(scopeId, rowIndex) : 'singleton');
  return <span className="ml-auto inline-flex min-w-0 max-w-full items-center">{context.renderAction(scopeId, id, label)}</span>;
}

export function useScalarPartyRows() {
  return React.useContext(PartyUploadContext);
}
