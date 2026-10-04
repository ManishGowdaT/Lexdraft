type GrantedWorkspaceAccount = { id: string; email: string; matterAccessGrants: { canDecide: boolean }[] };

/** The caller must supply only active, verified users with explicit Client + Matter grants. */
export function selectWorkspaceReviewRecipient(accounts: GrantedWorkspaceAccount[], recipientEmail: string) {
  return accounts.find(account => account.email.trim().toLowerCase() === recipientEmail.trim().toLowerCase());
}
