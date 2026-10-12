/** Presentation eligibility only. Every destination rechecks server authorization. */
type Release = { id: string; canDecide: boolean; document: { id?: string; title: string }; documentVersion: { id?: string; versionNumber: number }; approval?: { status: string; expiresAt: string } | null };
type Signer = { id: string; status: string; expiresAt?: string | null; signatureRequest: { status: string; signingMode: string; documentId: string; documentVersionId: string } };
export type ClientCaseSummary = { matter: { id: string; title: string }; permissions: { canDecide: boolean }; documents: Release[]; signers: Signer[] };
export type ClientNextStep = { id: string; title: string; description: string; to: string; action: string; kind: 'information' | 'review' | 'sign'; expiresAt?: string; requestId?: string };
const unexpired = (date: string | null | undefined, now: number) => !!date && Number.isFinite(Date.parse(date)) && Date.parse(date) > now;

export function canSignNow(signer: Signer, now = Date.now()): boolean {
  return signer.status === 'ACTIVE' && signer.signatureRequest.signingMode === 'DIGITAL'
    && signer.signatureRequest.status === 'IN_PROGRESS' && unexpired(signer.expiresAt, now);
}

export function clientNextSteps(requests: { id: string; status: string; serviceTitleSnapshot: string }[], cases: ClientCaseSummary[], now = Date.now()): ClientNextStep[] {
  const steps: ClientNextStep[] = requests.filter(request => request.status === 'NEEDS_INFORMATION').map(request => ({
    id: `information-${request.id}`, title: request.serviceTitleSnapshot, description: 'Your legal team needs additional information.',
    to: '/client/requests', action: 'Provide information', kind: 'information', requestId: request.id,
  }));
  for (const item of cases) {
    for (const release of item.documents) {
      if (item.permissions.canDecide && release.canDecide && release.approval?.status === 'PENDING' && unexpired(release.approval.expiresAt, now)) {
        steps.push({ id: `review-${release.id}`, title: release.document.title,
          description: `${item.matter.title} · Version ${release.documentVersion.versionNumber} is ready for your decision.`,
          to: `/client/documents/${release.id}`, action: 'Review document', kind: 'review', expiresAt: release.approval.expiresAt });
      }
    }
    for (const signer of item.signers) {
      const release = item.documents.find(doc => doc.document.id === signer.signatureRequest.documentId && doc.documentVersion.id === signer.signatureRequest.documentVersionId);
      if (release && canSignNow(signer, now)) steps.push({ id: `sign-${signer.id}`, title: release.document.title,
        description: `${item.matter.title} · Version ${release.documentVersion.versionNumber} is ready for your signature.`,
        to: `/client/signatures/${signer.id}`, action: 'Review and sign', kind: 'sign', expiresAt: signer.expiresAt! });
    }
  }
  return [...new Map(steps.map(step => [step.id, step])).values()].sort((a, b) =>
    (a.expiresAt ? Date.parse(a.expiresAt) : Infinity) - (b.expiresAt ? Date.parse(b.expiresAt) : Infinity) || a.id.localeCompare(b.id));
}
