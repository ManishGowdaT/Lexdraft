import { ClientStatusChip } from './ClientPrimitives';
import { canSignNow } from './clientActionEligibility';

const labels = ['Requested', 'Accepted', 'Drafting', 'Your review', 'Signing', 'Delivered'];
/** A current-stage guide, not a historical completion timeline. */
export function ClientStageTracker({ item }: { item: any }) {
  const task = item.progress[0];
  const deliveryComplete = item.deliveries?.length > 0 && item.deliveries.every((delivery: any) => !delivery.isMock && ['DELIVERED', 'COLLECTED'].includes(delivery.status));
  const reviewPending = item.permissions?.canDecide && item.documents.some((release: any) => release.canDecide && release.approval?.status === 'PENDING' && Number.isFinite(Date.parse(release.approval.expiresAt)) && Date.parse(release.approval.expiresAt) > Date.now());
  const signing = item.signers.some((signer: any) => canSignNow(signer) || (signer.status === 'SIGNED' && signer.signatureRequest.status !== 'CANCELLED'));
  const stage = deliveryComplete ? 5 : signing ? 4 : reviewPending ? 3 : task && ['in_progress', 'draft_ready', 'under_review'].includes(task.status) ? 2 : task?.status === 'assigned' || (!task && item.request?.status === 'CONVERTED') ? 1 : -1;
  const next = stage === 5 ? 'View the recorded delivery details.' : stage === 4 ? 'Follow your assigned signing invitation and fulfillment details.' : stage === 3 ? 'The designated approver reviews the released version.' : stage === 2 ? 'Your legal team will share a document when it is ready.' : stage === 1 ? 'Your legal team prepares and assigns the work.' : 'Check matter details for the latest shared update.';
  return <div className="client-stage-guide"><ol aria-label="Matter stage guide">{labels.map((label, index) => <li key={label} aria-current={index === stage ? 'step' : undefined}><span aria-hidden="true" /><span>{label}</span></li>)}</ol><p className="client-stage-next"><strong>Next:</strong> {next}</p><ClientStatusChip>{stage >= 0 ? labels[stage] : 'Awaiting a shared update'}</ClientStatusChip>{task?.label && <p className="client-stage-current-task"><strong>Current task:</strong> {task.label}</p>}<p className="client-stage-disclosure">Current stage guide; earlier steps are not a recorded history.</p></div>;
}
