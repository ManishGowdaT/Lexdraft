import { clientNextSteps } from './clientActionEligibility';

export type HomeDraft = { id: string; updatedAt: string; definition: { template?: { clientTitle?: string | null } } };
export type HomeAction = { label: string; to: string; context: string; state?: Record<string, string>; kind: string };

/** Presentation only: existing eligibility decides actions; destination APIs still authorize. */
export function clientHomeAction(data: any, drafts: HomeDraft[], now = Date.now()): HomeAction {
  const step = clientNextSteps(data.requests, data.cases, now)[0];
  if (step) return { label: step.kind === 'sign' ? 'Review & sign' : step.action, to: step.to, context: step.title, kind: step.kind, ...(step.requestId ? { state: { informationRequestId: step.requestId } } : {}) };
  const draft = [...drafts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (draft) return { label: 'Continue your draft', to: '/client/services', context: draft.definition.template?.clientTitle || 'Your private agreement draft', kind: 'draft', state: { resumeDraftId: draft.id } };
  const active = data.cases.find((item: any) => item.matter.status === 'active');
  if (active) return { label: 'View agreement progress', to: `/client/matters/${active.matter.id}`, context: active.matter.title, kind: 'progress' };
  const release = (data.documents || data.cases.flatMap((item: any) => item.documents))[0];
  if (release) return { label: 'View your document', to: `/client/documents/${release.id}`, context: release.document.title, kind: 'document' };
  if (data.cases[0]) return { label: 'View agreement progress', to: `/client/matters/${data.cases[0].matter.id}`, context: data.cases[0].matter.title, kind: 'progress' };
  const pending = data.requests.find((request: any) => ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'].includes(request.status));
  if (pending) return { label: 'View your request', to: '/client/requests', context: pending.serviceTitleSnapshot, kind: 'request' };
  return { label: 'Request a document', to: '/client/services', context: 'Choose an agreement and share the details with your legal team.', kind: 'new' };
}

/** IDs, never titles, link requests to their shared matter. */
export function unlinkedHomeRequests(data: any) {
  const ids = new Set(data.cases.map((item: any) => item.matter.id));
  return data.requests.filter((request: any) => !request.convertedMatterId || !ids.has(request.convertedMatterId));
}
