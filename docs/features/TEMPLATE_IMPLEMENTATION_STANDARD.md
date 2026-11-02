# Code-Level Legal Template Creation Standard

## Purpose

This is the reusable plan for adding a new built-in legal template to LexDraft as a code feature (for example, a new agreement wizard). It is not a plan for Manual DOCX Selection. Use it for future built-in templates so the user does not need to restate the scope and safety requirements each time.

## Requirements carried forward from the user's requests

- Add the requested legal template end-to-end in the codebase: its selection/entry point, typed form or wizard, field model, document compiler, registration, persistence, and tests.
- Match the supplied legal content and template-specific behavior. Do not invent legal clauses or alter source wording without explicit direction.
- Keep the existing workflow working as it does now: template selection, form entry, preview, document save/generation, task assignment, lawyer/partner review, client review/approval, signatures, payments/delivery where applicable, version history, and audit logs.
- Keep changes narrowly scoped to the new template. Do not retrofit or redesign existing wizards/components merely for code reuse. Reuse shared infrastructure only where it is already the established contract or a demonstrated requirement.
- Preserve existing template IDs, data, seed behavior, field semantics, permissions, organization scoping, routes, and lifecycle rules. Add compatibility behavior only where needed and prove it with regression tests.
- Make seed/registration repeatable and safe: running it again must not create duplicates or mutate existing templates unexpectedly.
- Treat production readiness as more than a successful build: test the full feature path and adjacent shared workflow paths, handle invalid input/errors, and report unrelated failures honestly.
- If this template accepts uploaded DOCX/PDF source files, apply source-layout fidelity requirements separately. That is an optional input-format requirement, not the definition of code-level template creation.

## Repository patterns to follow

The existing built-in wizard examples are `src/components/agreements/HouseRentalWizard.tsx` and `src/components/agreements/AgreementOfSaleWizard.tsx`. A new wizard should normally have its own component, typed state/defaults, questions/validation, and compiler or content builder. Keep special controls local to that wizard unless an existing shared component already matches the exact data contract.

Built-in templates can also touch:

- `server/prisma/seed.ts` for template, variable, and version registration;
- `server/src/services/documents.service.ts` for template-specific document generation/compatibility branches;
- document sanitization/compiler utilities under `server/src/utils` and `src/utils`;
- shared localization/field policy modules when the new template needs translation behavior;
- wizard routing/entry points and template selection UI;
- unit, integration, and regression tests.

These are inspection targets, not a checklist to modify every file. Each change must be justified by the new template's actual integration needs. In particular, search all occurrences of existing special-case IDs/content markers before touching generation bypass logic.

## Implementation plan and gates

### Phase 0 — Inspect and lock scope

1. Inspect the supplied legal template/content and identify the requested fields, repeated groups, conditional questions, defaults, validation, preview, generated output, roles, and applicable downstream workflow.
2. Trace the existing wizard and generation flow from UI entry to persisted document and later lifecycle actions.
3. Search for the closest existing wizard and every special-case branch, seed entry, navigation registry, document type, sanitizer, localization policy, and test involved.
4. Record current git status and baseline results. Preserve unrelated worktree/user files.
5. Write an explicit in-scope/out-of-scope list and a per-file change proposal.

**Gate:** User's requested document behavior and field contract are clear; no unapproved changes to other templates are planned.

### Phase 1 — Data contract and legal-content mapping

1. Define a dedicated TypeScript state type and defaults for the new template.
2. Map every form field to the exact compiler token/content location; define requiredness, validation, conditional logic, repeatable records, and formatting rules.
3. Keep repeated structures strongly typed and template-local when their shape differs from existing shared controls. Do not change existing repeaters to accommodate the new wizard.
4. Define how empty, optional, numeric, date, address, and list values render, and how text is escaped/sanitized.
5. Add tests for state defaults, field validation, and key content mappings.

**Gate:** Every legal-content placeholder is accounted for; missing/invalid values cannot silently create malformed legal documents.

### Phase 2 — Dedicated compiler and preview

1. Implement a dedicated deterministic compiler/builder for this template, separate from unrelated templates' compilers.
2. Preserve the provided legal wording and ordering; only substitute values and apply explicitly requested conditional clauses.
3. Build preview from the same compiler used for persisted document content so preview and saved output do not drift.
4. Sanitize at the established trust boundary without stripping required legal structure or weakening security.
5. Test representative completed, partial, optional, special-character, and repeated-group examples.

**Gate:** Compiler output is stable, safe, and matches expected legal wording; existing compilers remain untouched.

### Phase 3 — Wizard UI and navigation

1. Add a dedicated wizard component and connect it through the existing template selection/navigation mechanism.
2. Keep the UI and specialized controls local to the new wizard unless there is an exact existing reusable component.
3. Implement input state, field validation/errors, progress/navigation, preview, and submit behavior using existing visual and interaction conventions.
4. Preserve existing templates' routes, labels, components, and behavior.
5. Test keyboard/accessibility basics, small viewport behavior, back/forward navigation, and values retained across steps.

**Gate:** New wizard is reachable through the intended path; existing wizard entry points and navigation regressions pass.

### Phase 4 — Persistence and lifecycle integration

1. Register the built-in template using a stable, unique ID and the existing schema/relationships.
2. Add template-specific handling to document creation only where necessary. Audit every content-marker/bypass branch independently; do not blindly add IDs to all matches.
3. Preserve document type, template version, variables snapshot, permissions, organization scoping, task assignment and review behavior.
4. Integrate with the existing lifecycle rather than creating a parallel approval/signature/payment/delivery flow.
5. Ensure historical documents and existing templates remain readable and actionable.

**Gate:** New document can be saved and proceeds through applicable existing workflow; old documents/templates retain behavior.

### Phase 5 — Seed and registration safety

1. Follow the repository's existing seed conventions after inspecting the exact implementation.
2. Make the new seed entry idempotent and narrowly scoped. Prefer an existence guard by the stable template ID; create related variables/version snapshot only when the template is newly created or when a clearly safe reconciliation is explicitly designed.
3. Never modify an existing template's seed entry just to simplify the new one.
4. Verify seed/setup can run twice without duplicates or unexpected edits. Use a disposable/test database or controlled test fixtures; do not run experimental seeds against production.

**Gate:** Repeat-run test proves safe registration, and no existing seed/template data changes unexpectedly.

### Phase 6 — Localization, security, and production behavior

1. Add field metadata/localization only if needed; fail closed for unknown fields and preserve legal names/values according to existing policy.
2. Verify authorization, organization boundaries, input validation, sanitization, logging, and error responses.
3. Check generation/runtime dependencies and deployment configuration if the new template introduces any.
4. Test malformed input, missing values, long values, special characters, and failure/retry paths.

**Gate:** No security boundary is weakened; runtime/deployment requirements are documented and tested.

### Phase 7 — Regression and release verification

1. Run focused tests for the new form, compiler, persistence, and generation.
2. Run existing template tests, especially the closest wizard and shared document lifecycle suites.
3. Run full typecheck, frontend build, backend build, and applicable test suites.
4. Exercise the feature end-to-end: select template → enter/validate fields → preview → save/generate → assign/review/approve/reject → continue downstream actions applicable to the product.
5. Compare generated content against the supplied reference and verify no clause/order/value drift. For paginated output, inspect rendered pages visually.
6. Report exact files changed, tests/commands/results, regressions checked, known unrelated failures, deployment steps, and what was intentionally left untouched.

**Gate:** All feature-relevant checks pass, existing workflow regressions are absent, and remaining failures/limitations are disclosed. Do not call it production-ready based on compilation alone.

## Required regression checklist for each new code-level template

- [ ] New wizard appears only in the intended template selection/role context.
- [ ] Stable template ID and document type are used consistently.
- [ ] All required, optional, conditional, and repeated fields work and validate.
- [ ] Preview and saved/generated content come from the same compiler and agree.
- [ ] Legal wording/order is preserved; values are escaped and sanitized correctly.
- [ ] Saving records the correct template ID/version/variables and audit data.
- [ ] Task assignment and lawyer/partner review behave as before.
- [ ] Client review/approval, signatures, payment, and delivery remain unchanged when applicable.
- [ ] Existing template generation and the closest existing wizard pass regression tests.
- [ ] Seed can be run twice safely without duplicate or unintended mutation.
- [ ] Typecheck/build, focused tests, relevant full suite, and output QA are reported.
- [ ] Unrelated files and user changes remain untouched.

## Change-control rule for future requests

Use this plan as the default whenever the user asks to add a new built-in template. First inspect the exact requested template and present a template-specific implementation plan with scope, files/branches likely affected, risks, and test gates. Then implement only the explicitly approved scope. Do not assume a new template requires a new database schema, a new lifecycle, changes to existing wizards, or Manual DOCX Selection. If the implementation reveals that an existing workflow must change, pause and explain why before expanding scope.
