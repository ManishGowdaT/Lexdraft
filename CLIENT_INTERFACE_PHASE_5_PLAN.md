# LexDraft Client Interface — Phase 5 Plan

## Goal

Improve the clarity and presentation of document fulfillment/payment, account security, and help while preserving existing server-generated totals, permission gates, payment verification, delivery-mode behavior, and user guidance.

## Implementation sequence

1. **Fulfillment (`ClientFulfillmentPanel.tsx`)** — Organize the permission-gated form, delivery options, recipient details, server quote, checkout action, and outcome feedback. Repeat the TEST/simulated-service disclosure close to checkout. Keep address optional for self pickup and all existing API requests/handlers unchanged.
2. **Account (`ClientAccountPage.tsx`)** — Present profile values, correction limitations, password/security explanation, and reset-link action as distinct areas. Retain exact API call, notice/error feedback, and sending state.
3. **Help (`ClientHelpPage.tsx`)** — Structure the existing three support topics with clear links/icons and an account action; retain the instruction to contact the legal team and the fact that in-workspace messaging/tickets are unavailable.
4. **Review** — Compare against Phase 0 and master acceptance lists. Keep changes limited to the three Phase 5 pages and this plan.

## Safe-change boundary

- Do not alter the permission check `state.data.permissions.canPay`, quote/order/verify endpoints, Razorpay TEST configuration, or payment payloads.
- Never imply live payment or actual delivery: preserve the TEST and simulated-service disclosure before the user acts.
- Keep recipient name/phone required; address remains required except for `SELF_PICKUP`.
- Preserve server-returned currency and total; only show checkout when total is greater than zero.
- Preserve payment already-paid, verified, failed, dismissed, unavailable, and error states and refresh lifecycle data after relevant outcomes.
- Do not add account edit, messaging, ticket, or contact capabilities that do not exist.

## Acceptance checklist

- [ ] Quote and fulfillment fields/actions remain complete and responsive.
- [ ] TEST/simulated disclosure is prominent near form and checkout; server total is clearly identified.
- [ ] All checkout outcome feedback remains distinct and accessible.
- [ ] Payment/fulfillment UI remains hidden when permission is false or unavailable.
- [ ] Account keeps name/email/account type and correction limitations, plus password reset/security wording and reset states.
- [ ] Help retains missing-item, account-detail, and contact guidance and the no-messaging/ticket limitation.
- [ ] All changes stay client-scoped; no API/auth behavior changes.

## Verification

Review preserved endpoint/payload/conditional behavior and run `git diff --check`. Do not run tests unless explicitly requested.
