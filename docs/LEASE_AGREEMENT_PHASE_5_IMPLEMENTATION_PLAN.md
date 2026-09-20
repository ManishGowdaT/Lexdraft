# Lease Agreement Phase 5 Implementation Plan

## Phase 5 scope and stop gate

Register the existing Lease Agreement wizard as an application view. The scope is limited to app-level tab typing, rendering, and the same full-height/self-scrolling layout treatment used by the existing guided wizard routes.

Phase 5 does **not** add a visible way to launch the wizard. The Document Generator featured card and task-launch routing belong to Phase 6. Template seed/registration belongs to Phase 7. Backend guided-content handling belongs to Phase 8. Do not modify those surfaces in this phase.

**Stop gate:** `lease_agreement_wizard` is a valid `NavTab`; selecting it renders `LeaseAgreementWizard` in `App.tsx` within the correct self-scrolling layout; app-level route smoke verification succeeds; `npx tsc --noEmit` passes. Stop for the user's next `PROCEED` after Phase 5.

## Current routing pattern

The app uses an internal `activeTab` value rather than browser URL routes. `NavTab` is declared in `src/context/AppContext.tsx`. `MainContent` in `src/App.tsx` switches on that tab and returns a view. Guided wizards are also included in `isSelfScrolling` so their own full-height layouts can own their scrolling behavior.

Gift Deed is the closest route-only pattern:

- `NavTab` includes `gift_deed_wizard`.
- `App.tsx` imports `GiftDeedWizard`, handles `case 'gift_deed_wizard'`, and includes that tab in `isSelfScrolling`.

Lease already has its component at `src/components/agreements/LeaseAgreementWizard.tsx`. Do not copy or alter the Gift Deed implementation.

## Files in scope

1. `src/context/AppContext.tsx`
   - Add the string literal `'lease_agreement_wizard'` to the `NavTab` union near the other agreement wizard tabs.
   - Do not add route-specific state or a new setter; `setActiveTab` already accepts `NavTab`.

2. `src/App.tsx`
   - Import `LeaseAgreementWizard` from `./components/agreements/LeaseAgreementWizard`.
   - Add `case 'lease_agreement_wizard': return <LeaseAgreementWizard />;` beside the other agreement wizard cases.
   - Add `'lease_agreement_wizard'` to `isSelfScrolling`, matching the existing wizard shell treatment.
   - Do not add a URL path or modify role-based authorization. The existing guided wizard cases are not individually role-gated, so follow that established routing behavior.

No other source files are expected to change in Phase 5.

## Implementation sequence

1. Confirm the Phase 4 component still exists and exports `LeaseAgreementWizard` as a named export. Keep it as the sole Lease view rendered by the new app tab.
2. Extend `NavTab` with the exact ID `'lease_agreement_wizard'`.
3. Import the component in `App.tsx` and add the corresponding switch case.
4. Add the tab ID to the app content container's `isSelfScrolling` list. This is required for the wizard's `h-full`, `min-h-0`, internal form scroll, and side-by-side preview layout to work inside the existing shell.
5. Verify the new tab ID is spelled consistently across the type union, app switch, and self-scroll list. Confirm the component case is not shadowed by the default route and that existing cases remain unchanged.
6. Run `npx tsc --noEmit` and fix only Phase 5 routing/type errors.
7. Smoke-verify the active-tab selection renders the Lease wizard heading, all seven step labels, and the split live preview without a blank app shell or outer-page scroll conflict. Because Phase 6 supplies the normal user-facing launch controls, use a temporary local QA trigger/harness only if the current app has no way to select the new tab during this phase; remove that trigger before finishing. Do not add a hidden permanent route or navigation control.
8. Review the diff to confirm this phase has only the two planned app-routing changes and any disposable QA harness has been removed.

## Phase 6 handoff — entry points intentionally deferred

Phase 6 must add the user-facing entry points and separately verify task dispatch:

- Add a featured **Lease Agreement (Guided Wizard)** card to the Document Generator, with descriptive copy and `setActiveTab('lease_agreement_wizard')`.
- Ensure Lease is filtered out of the generic template card grid once its template is registered, so the guided wizard is not duplicated as a generic variable-fill card. Reconcile the guided-template count shown in the generator header so it includes the Lease card exactly once. The Lease template ID is `tpl_lease_agreement` in the Lease config; Phase 7 remains responsible for making that record available.
- Extend the Employee Dashboard task-launch mapping so a task whose `templateId` is `tpl_lease_agreement` selects the Lease wizard tab, following the existing House Rental, Agreement of Sale, Release Deed, Gift Deed, and SPA routing branches.
- Inspect the task-assignment template picker(s) directly. The original roadmap calls out a recurring silent-exclusion bug for guided wizards: explicitly confirm Lease Agreement appears there. Do not infer inclusion from adding a route or card. Check the actual picker source and any eligibility/filter logic (including Workflow Kanban and any other task assignment surface found by search) and make the smallest Lease-specific change required in Phase 6.
- Confirm task launch carries the selected task context to the wizard and that the existing client/matter lock/prefill behavior is honored. Persistence itself remains deferred until Phases 7–9.

These entry points are intentionally **not** part of Phase 5's diff or acceptance criteria.

## Explicitly out of scope

- Document Generator card, generic template-grid filtering, and template count changes.
- Employee Dashboard or Lawyer Workbench task launch mappings.
- Task-assignment template picker contents or task-assignment rules.
- Template seed, registration, duplicate-safe seed behavior, or activation state.
- Changes to `LEASE_AGREEMENT_TEMPLATE_ID` or the generated document save payload.
- Backend sanitizer, template-controller, document-controller, guided-content bypass, or document editor recognition changes.
- Changes to Gift Deed, Release Deed, SPA, House Rental, Agreement of Sale, Manual DOCX Selection, or shared wizard behavior.
- Claims that saving, reopening, PDF rendering, review, client approval, or signing work. These are verified in later phases.

## Phase 5 verification and report

Report:

- The exact files changed and the registered tab ID.
- Evidence that the app switch renders the Lease wizard and that the self-scrolling layout is applied.
- The exact `npx tsc --noEmit` result.
- Confirmation that no Document Generator card, task-picker entry, seed record, or backend content handling was added in Phase 5.
- Any app data or environment limitation encountered during the route smoke check.

Do not start Phase 6 before the user sends `PROCEED`.
