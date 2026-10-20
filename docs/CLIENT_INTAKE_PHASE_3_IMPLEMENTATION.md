# Phase 3 — Partner field selection builder

Date: 20 October 2026.

Status: UI implementation complete; integration and browser acceptance await the Phase 2 staging migration and enabled staging feature flags. Production activation remains disabled.

## Delivered

- Extended the existing `PartnerClientCatalogManager` below its listing controls, for the exact currently selected agreement.
- Loads server-authorized discovery and saved selection from the Phase 2 API. No agreement field names, types, mappings or ownership rules are manually authored in the builder.
- Searchable Available fields panel grouped by source section, with group breadcrumbs, input/repeater type, conditional markers and explicit locked reasons.
- Accessible + / Added / Locked controls. Selecting a child adds its eligible container, dependencies and mandatory children. Restricted dependencies remain blocked and produce publication issues.
- Separate Selected fields panel with the original nested hierarchy, remove controls, required/optional settings only where permitted, and move-up/down buttons within the correct parent group.
- Removal also removes dependent fields and children; empty or incomplete groups are flagged before publication. Reordering never changes IDs or mapping paths.
- Local selection validation plus safe client-schema projection before enabling preview or publishing; the server remains the final authority.
- Interactive client form preview with primitive controls, conditions, nested groups and object/scalar repeaters. Sample answers remain in component memory and never enter save/publish payloads.
- Shared `IntakeFormFields` renderer consumes the client-safe projected schema and is ready for Phase 4 reuse. Phase 4 must wire the published version, server validation, draft persistence, validation messages and submit flow to this renderer.
- Save draft independent of publishing. Save & Publish saves pending changes, then uses the resulting optimistic revision to publish. A failed publish leaves the saved draft and prior published definition intact.
- A review checkbox is cleared whenever selections change. Listing publication and field publication remain distinct; the existing listing must already be approved.
- Source-change warning, disabled-feature notice, retry/reload controls, empty/search states, duplicate-save prevention, server conflict messages and live status announcements.
- Split panels on wide screens, stacked panels on smaller screens, dark theme styling, keyboard controls and focus recovery after removing a field.

## Safety and navigation

Agreement changes prompt before discarding unsaved listing/field changes. Refresh/tab close uses the browser's beforeunload warning. Existing primary-sidebar navigation and anchor links are intercepted while there are unsaved changes; in-flight intake writes block those transitions. Navigation through browser history or other programmatic routes is not fully intercepted by this local guard; verify those routes in staging before final UX sign-off. A router-wide blocker would require a separate reviewed change because the application currently uses BrowserRouter rather than a data router.

Switching agreements remounts builder-local state and invalidates pending discovery responses. No cross-agreement cache is used: each selection loads its authorized server draft and template version afresh. This avoids stale field metadata being reused between templates or organizations. Listing saves keep the builder mounted, preserving its unsaved fields. Listing and intake writes are guarded against each other.

No actual environment values, database data, role/session permissions, agreement wizards/compilers, documents or approval/signing/payment flows were changed. Phase 2's `CLIENT_INTAKE_ENABLED` default remains false. While disabled, the catalog still works and the builder explains that it is unavailable.

## Files

- `src/pages/PartnerClientCatalogManager.tsx`: integration, agreement switching and local navigation safeguards.
- `src/components/client-intake/PartnerIntakeBuilder.tsx`: discovery, selection UI, policy feedback, draft/publish API wiring.
- `src/components/client-intake/IntakeFormFields.tsx`: reusable client-safe preview renderer.

## Validation

- Frontend TypeScript build check: passed.
- Scoped Oxlint on new components and the catalog manager: passed without findings.
- Whitespace/diff check: passed.

No automated tests were added or run. No browser E2E, live API, migration or deployed-environment validation was performed. Static checks do not establish runtime or layout acceptance.

## Remaining before production activation

1. Apply/review the Phase 2 migration on a verified staging database; keep production disabled.
2. Verify all nine exact agreement definitions, eligible/locked fields, nested dependencies, row limits, conditional preview, unknown/removed fields and source drift against real templates.
3. Exercise keyboard/focus behavior and narrow/wide/dark layouts, agreement switches during discovery, reload errors, stale revisions and failed publish after successful draft save.
4. Prove publication creates a new immutable definition while old requests retain their definitions. Verify wrong-role/tenant and direct-request publication attacks against the backend.
5. Finish navigation coverage for browser Back/Forward and non-sidebar programmatic navigation before final UX sign-off.
6. Phase 4 must consume the published version with this shared renderer and integrate private drafts, submission and correction history. Only then can preview/final-form parity be accepted end to end.

Phase 4 development can proceed using the builder/API contracts. This does not authorize enabling the feature in production or claim that Phase 2/3 staging acceptance is complete.
