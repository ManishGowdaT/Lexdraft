# Client portal UX-only improvement plan

## Constraint
Keep the restored UI exactly as designed: no CSS, colour, typography, layout, navigation structure, artwork, cards or new pages. Improve existing interaction behaviour and accessibility only. Preserve backend roles, permissions, tenant scoping, legal decisions, signing consent and payments.

## Audit findings
Failed service submissions hide the form; the existing retry button reloads the catalogue rather than retrying submission. Refresh currently discards loaded workspace data and briefly replaces the page with a loading state. Request polling lacks visibility-change recovery and cancellation on unmount. Additional-information forms open below the list without focus management. Existing forms can allow rapid repeated submission or cancellation while saving.

## Implementation order
1. Request reliability: preserve service form/values after errors; retry through the same form with the same idempotency key; validate phone locally; guard duplicate clicks; lock fields while sending; focus error and confirmation using the existing elements. Keep PII in component memory only.
2. Refresh continuity: refresh in the background without blanking loaded data; preserve last-loaded data only for transient failures and say it may be out of date. Immediately clear it on denied/expired/unavailable authorization responses or route changes. Prevent overlapping loads and cancel them on unmount. Revalidate on focus/visibility.
3. Request response usability: scroll/focus the existing additional-information form; preserve answers on failures; prevent duplicate saving; protect unsent responses on tab close and confirm before cancellation.
4. Verification: production frontend build, existing role/routing tests, isolated frontend browser fixtures (never live DB), error/retry/idempotency tests, invalid-phone validation, background-refresh recovery and denied-access clearing, mobile keyboard flow. Confirm Client CSS/design components have no changes.

## Limits and rollout
No localStorage/sessionStorage draft storage or account linking through email. Server remains authoritative for every operation. No new API/schema. Deploy the frontend then smoke-test real authorized requests. Roll back the frontend change if necessary. Browser fixtures verify interactions; live backend and payment/signing provider checks remain deployment checks.
