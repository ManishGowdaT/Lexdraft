import { describe, expect, it } from 'vitest';
import { clientHomeAction, unlinkedHomeRequests } from '../../src/components/client/clientHomePresentation';
const empty = { requests: [], cases: [], documents: [] };
const draft = { id: 'd', updatedAt: '2026-10-21', definition: { template: { clientTitle: 'Rental' } } };
describe('personal legal folio primary action', () => {
  it('starts with services only for no work', () => expect(clientHomeAction(empty, []).label).toBe('Request a document'));
  it('resumes an actual saved draft', () => expect(clientHomeAction(empty, [draft]).state).toEqual({ resumeDraftId: 'd' }));
  it('existing information eligibility takes precedence over drafts', () => {
    expect(clientHomeAction({ ...empty, requests: [{ id: 'r', status: 'NEEDS_INFORMATION', serviceTitleSnapshot: 'Trust' }] }, [draft])).toMatchObject({ label: 'Provide information', state: { informationRequestId: 'r' } });
  });
  it('shows active progress without inventing completion', () => expect(clientHomeAction({ ...empty, cases: [{ matter: { id: 'm', title: 'Gift', status: 'active' }, documents: [], signers: [], permissions: {} }] }, []).label).toBe('View agreement progress'));
  it('opens released content for completed work', () => expect(clientHomeAction({ ...empty, documents: [{ id: 'v', document: { title: 'Gift' } }] }, []).to).toBe('/client/documents/v'));
  it('does not merge identical titles without actual linkage', () => {
    const data = { cases: [{ matter: { id: 'm' } }], requests: [{ id: 'a', convertedMatterId: 'm' }, { id: 'b', convertedMatterId: 'other' }, { id: 'c' }] };
    expect(unlinkedHomeRequests(data).map((r: any) => r.id)).toEqual(['b', 'c']);
  });
  it('does not offer expired review or unauthorized signing', () => {
    const item = { matter: { id: 'm', title: 'Gift' }, permissions: { canDecide: true }, documents: [{ id: 'v', canDecide: true, document: { id: 'doc', title: 'Gift' }, documentVersion: { id: 'dv', versionNumber: 1 }, approval: { status: 'PENDING', expiresAt: '2020-01-01' } }], signers: [{ id: 's', status: 'PENDING', signatureRequest: { status: 'IN_PROGRESS', signingMode: 'DIGITAL', documentId: 'doc', documentVersionId: 'dv' } }] };
    expect(clientHomeAction({ ...empty, cases: [item] }, []).kind).toBe('progress');
  });
});
