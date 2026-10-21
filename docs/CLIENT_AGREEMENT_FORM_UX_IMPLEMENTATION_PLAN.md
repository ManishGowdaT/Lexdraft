# Client agreement form UX implementation plan

## Actual findings

`ClientAgreementIntakeForm` owns loading, version-pinned drafts, correction revisions, active-answer filtering, validation, idempotent submission attempts and unsaved navigation guards. These handlers must remain the authority. It currently renders every field and contact phone in one unbounded column; review/close/save controls are at the bottom, errors are an unlinked text list and initial form loading does not move focus to the form.

`IntakeFormFields` recursively renders public schema groups/repeaters and evaluates conditions against root/row answers. Every repeated row is fully expanded, labels repeat, related scalar fields are never arranged in columns, help text is not linked to controls and required indicators are only visual. `_rowId` must remain stable and transport data unchanged. The renderer is also used in partner previews: improvements must be opt-in for client compact behavior.

`intakeFormPolicy` defines conditional filtering and existing validation. `IntakeAnswerReview` preserves revision comparisons. Services and My Requests embed this same form; resume comes from `ClientIntakeDrafts`. No backend or definition changes are needed.

## Phase 1 — Presentation model and navigation

Add a pure presentation helper grouping **contiguous** root fields by their existing section label, preserving published order. Only active root fields create visible sections. Never infer mappings, merge noncontiguous fields or mutate the schema. Keep answers in the existing parent state across sections. Add numbered section navigation, honest answered-field counts (not claims of legal completion), a contact step for new requests and an explicit review step. Direct navigation remains available; final existing validation still gates sending.

## Phase 2 — Compact dynamic rendering

Opt-in compact layout: two columns for short scalar fields at suitable widths, full-width multiline/groups/repeaters, native collapsible repeated entries with name/entry summaries, add/remove controls and count bounds. Newly added entries open; completed rows can collapse without removing data. Show existing validation results alongside the active section and mark invalid controls after review. Open rows containing validation errors and focus an actionable error summary. Preserve exact controls, types, constraints, root/row condition semantics and `_rowId` values. Link help text and expose required state to assistive technology.

## Phase 3 — Client form shell and review

Build a responsive section workspace with compact header, mobile section picker/desktop navigation, focused active-section content and sticky back/continue/save/review actions. Scroll/focus the section heading on navigation, not on every keystroke. Keep save private, manual and explicit; preserve load errors, retry identity, original revisions, corrections, read-only submissions/history and close guards. Review is grouped into expandable sections with edit links; all answers remain available. Phone validation stays unchanged. Service cards and unrelated pages remain unchanged.

## Phase 4 — Verification

Unit-test presentation grouping, conditional section visibility and progress without mutating answers. Run existing discovery/prefill/authorization tests. Add frontend-only browser tests with published-schema fixtures for all nine agreements, especially Trust/Gift/Sale repeated parties. Exercise navigation/state retention, conditions, add/remove/collapse, validation, private save/resume, active-only review, retries using the same idempotency key and correction/view-only states. Run desktop/tablet/mobile checks for focus, overflow and visible action controls; inspect screenshots. No real database/customer data or migrations are involved.

## Acceptance / boundaries

All published fields remain reachable; inactive answers stay in editable memory and are filtered only by the original submission function. Required/optional rules, schema/mappings and API payloads remain identical. Saving is never claimed before the API succeeds. Failed submissions retain answers and retry semantics. Repeated entries retain stable row identities. Read-only/history flows remain accessible. Tests and any unverified runtime limitations are reported accurately. Implement phases automatically after this plan is saved.
