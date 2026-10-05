# LexDraft Client Interface — Phase 3 Plan

## Goal

Refresh the client overview, service catalogue/request submission, and request tracking as clear, premium workspace pages. Follow the master plan and Phase 0 baseline. Preserve every displayed fact, API call, security explanation, submission rule, and state.

## Implementation sequence

1. **Overview (`ClientDashboardPage.tsx`)** — Create a clear welcome/refresh header; separate request, active-case, and recent-update sections; improve hierarchy in request and case summaries; retain the current progress/handler, version/signature counts, quote/order, delivery, notifications, refresh timestamp, and secure-link empty explanations.
2. **Services (`ClientServicesPage.tsx`)** — Make loading/error/empty, catalogue, selected-service form, and success states consistent. Keep public and authenticated submission paths distinct; retain all API endpoints, idempotency behavior, dynamic server-configured service items, contact details, disclosures, and follow-up link.
3. **Requests (`ClientRequestsPage.tsx`)** — Present request status, service, submission date, partner response, linked case, and missing-information action in a consistent hierarchy. Preserve the secure account-linking empty-state explanation and the dynamic answer editor.
4. **Shared primitives** — Reuse Phase 2 client-scoped design tokens/styles; add only small page-local semantic class hooks if the shared styles cannot express the hierarchy.
5. **Review** — Compare each rendered branch to the Phase 0 route/content checklist and inspect the diff for changes limited to the three Phase 3 pages and this plan.

## Safe-change boundary

- No API, route, authorization, idempotency, validation, polling, or form submission behavior changes.
- Do not add/delete service fields or alter server-provided labels/options.
- Preserve guest `/services` support and signed-in client redirect to `/client/services`.
- Preserve clear notice that a service request does not create a legal document, and that matching email alone does not connect public requests.
- Keep dynamic multiselect, boolean, select, date, number, email, and text field behavior intact.

## Acceptance checklist

- [ ] Overview retains every request, case, payment, delivery, notification, timestamp, refresh action, and empty-state explanation.
- [ ] Service catalogue retains service category/title/description and request action.
- [ ] Request form retains authenticated read-only identity, public name/email/phone, dynamic fields, submit/loading/error/success, reference, next-request, and view-request actions.
- [ ] Requests page retains status/date/partner response/case link and the requested-information editor's full field and control behavior.
- [ ] Loading, error/retry, empty, success, disabled, and busy states remain available and announced accessibly.
- [ ] Responsive card/summary layouts remain readable without hiding information or actions.
- [ ] Changes do not affect staff pages, public onboarding, or client permission/security boundaries.

## Verification

Review route-by-route content and state coverage and run `git diff --check`. Do not run tests unless explicitly requested.
