import { describe, expect, it } from 'vitest';
import { selectWorkspaceReviewRecipient } from '../../server/src/services/client-review-routing';

describe('Client review email routing', () => {
  it('routes an explicitly granted view-only account to the Client workspace', () => {
    const account = { id: 'client-account', email: 'client@example.test', matterAccessGrants: [{ canDecide: false }] };
    expect(selectWorkspaceReviewRecipient([account], 'CLIENT@example.test')).toBe(account);
  });
  it('does not choose an account with no explicit approval in the caller supplied grant set', () => {
    const accounts = [{ id: 'other', email: 'other@example.test', matterAccessGrants: [{ canDecide: true }] }];
    expect(selectWorkspaceReviewRecipient(accounts, 'client@example.test')).toBeUndefined();
  });
});
