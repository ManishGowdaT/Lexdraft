# LexDraft Client Interface — Phase 4 Plan

## Goal

Make the client matters, released-document, review, and digital-signing experiences easier to scan and use, while preserving existing document-release boundaries, reviewer permissions, approval decisions, PDF delivery, signing consent, and signature actions.

## Implementation sequence

1. **Matters and released-document lists** — Improve page introductions, matter identity/count hierarchy, released-version rows, review status, empty/loading/error states, and navigation affordances in `ClientMatterPages.tsx`.
2. **Case lifecycle page** — Organize current tasks, released documents/signatures, payments/fulfillment summaries, and notifications into clearly labelled sections. Preserve the source's snapshot-vs-history and private-draft explanations, all handlers/dates/statuses, and the refresh action.
3. **Released document review** — Strengthen document title/version/matter context; frame the PDF/HTML reading surface; clarify status/expiry and designated-approver guidance; present approve/request-changes actions and confirmation/reason entry without changing decision conditions or API payloads.
4. **Digital signing** — Improve title/version/signer context and provide distinct document, signature capture, consent, sign, and decline sections. Preserve full document HTML, consent requirement, signature canvas, minimum decline reason, disabled states, and recorded/error messages.
5. **Review** — Compare all branches against the Phase 0 checklist and keep edits scoped to routed client matter/document/signing UI.

## Safe-change boundary

- No route, API, payload, permission, approval-state, version, or document release changes.
- Continue loading only documents released to the authenticated client. Do not introduce drafts or new data.
- Keep approver controls conditional on `pending && doc.canDecide`; retain the read-only explanation for other viewers.
- Keep request-change confirmation and required reason; preserve its 2,000-character limit and save/refresh behavior.
- Keep signing API calls, canvas content, explicit electronic-sign consent, consent-gated sign action, decline-reason gate, and busy/status feedback.
- Preserve PDF preview/download behavior and safe HTML fallback.

## Acceptance checklist

- [ ] Matters retain matter code/title/client, released-document count, pending-decision count, open link, and all current states.
- [ ] Released-document lists retain document/matter/version/review status and privacy explanation.
- [ ] Case page retains live task snapshot/handler/timestamps, private-draft statement, release/version/review/sign status, quote/order/payment and delivery/event information, notification details, and all empty states.
- [ ] Document page retains PDF or HTML content, download action when available, approval status, role-specific explanation/actions, confirmation and reason controls, signing status, and conditional fulfillment panel.
- [ ] Signature page retains title/version/signer, full document content, capture canvas, exact consent intent, sign/decline controls and disabled rules, and response feedback.
- [ ] Small-screen layouts keep document reading and primary actions usable.
- [ ] All changes are client-scoped; no partner/lawyer document UI is affected.

## Verification

Review the full diff against Phase 0 content and permission behavior and run `git diff --check`. Do not run tests unless explicitly requested.
