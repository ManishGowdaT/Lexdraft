# Partner agreement field builder — implementation report

Date: 22 October 2026. Implements the approved field-builder plan and the five scope boundaries confirmed by the user.

## Delivered phases

| Phase | Result |
| --- | --- |
| 0 — Baseline | Preserved the original nine adapter descriptors, their fingerprints, IDs, mappings, options and conditions in a server-only compatibility archive. The earlier source audit remains unchanged. No customer data was read or modified. |
| 1 — Policy and compatibility | Added a centralized fail-closed collection policy, strict optional partner authorization in the existing JSON selection contract, and a narrowly pinned legacy compatibility transition. Existing authorization, revision checks and immutable publication remain in place. |
| 2 — Reviewed descriptors | Enabled exactly 70 reviewed nodes; 16 protected controls remain locked. Fixed Mortgage stamp-paper classification, new Will beneficiary repeater metadata and its minor-beneficiary dependencies, and source-backed Sale optional payment/amount-words metadata. All 443 IDs and mappings remain unchanged. |
| 3 — Selection interactions | Adding a field resolves its parent, controlling inputs and required children atomically. Legal-review inputs require explicit authorization. Blocked dependencies prevent the whole addition. Removal previews the selected dependent fields before cascading. Required settings and sibling ordering are preserved. |
| 4 — Builder workspace | Added section/policy filters, original-ID search, group breadcrumbs, collapsible sections/selected groups, readable conditions/options/limits, mobile Available/Selected panels, sticky save actions, protected-control explanations and isolated preview dialogs with focus containment and restoration. |
| 5 — Verification | Added comprehensive source, policy, legacy compatibility, server authorization, mapping/compiler parity and browser acceptance tests. Local verification is complete subject to the final results below. Live staging deployment/data verification remains a release step. |

## What changed

### Builder UI

- `src/components/client-intake/PartnerIntakeBuilder.tsx`: scoped UI and interaction changes only. Reuses the existing client-safe form renderer for preview. Preview answers are never sent in builder save requests.
- Every original discovered node remains in the default inventory, including protected controls with an explanation. Search and filters affect presentation only.
- Legal-review fields retain staff ownership; collection eligibility is a separate explicit policy. Authorization is persisted with the selected field and enforced again on the server.
- Conditional inputs identify their controllers; selected field configuration explains when the input appears and its existing choices/limits.
- Existing catalogue listing, client form UI, lawyer/partner workspaces, document editor and public landing page were not redesigned.

### Shared selection policy and generation

- `shared/clientIntake/collectionPolicy.ts`: central eligibility decision. Unsupported controls, system/calculated/unclassified ownership and locked fields cannot be authorized by a browser flag.
- `shared/clientIntake/builderSelection.ts`: pure atomic addition/removal planning, including nested and repeating groups.
- `shared/clientIntake/types.ts`, `selection.ts`: additive authorization metadata and validation. Existing factual selections require no new property.
- `scripts/client-intake/field-policy.json`: exact reviewed IDs, agreement by agreement. No broad “unlock staff fields” rule.
- `scripts/client-intake/generate.cjs`, `shared/clientIntake/builtin.generated.json`: source-bound adapter 1.2.0. Labels, option values, conditions, stable IDs, mapping paths, transforms and aliases are preserved. New descriptor corrections are versioned and do not rewrite existing snapshots.

### Directly related server selection/compatibility changes

- `server/src/schemas/client-intake.schemas.ts`: permits only the literal `reviewAuthorized: true`, optionally, in the existing strict builder field schema. No endpoint was added.
- `server/src/services/client-intake.service.ts`: source compatibility check uses the reviewed transition when a stored publication has the prior adapter hash. All callers still use the original immutable discovery and selection for validation, projection and prefill.
- `server/src/services/client-intake-compatibility.ts`, `client-intake-legacy-v1.json`, `client-intake-policy-transition.json`: accepts only the archived exact prior discovery against the pinned successor, same organization/template/version/type, unchanged actual template text and variable records, and correctly reconstructed historical hash. Foreign scopes, modified snapshots and real source changes fail closed.
- No database schema, migration, API route, role permission, task transition, answer payload, document compiler, mapping implementation, autofill implementation, approval or signing code changed.

## Verification

- **98 focused unit tests passed** across six suites: discovery/selection, builder policy, immutable compatibility, mocked server authorization/publication, guided intake presentation, and autofill/compiler parity.
- For every one of the 427 collectable nodes across nine agreements: dependency closure validates and client-safe projection succeeds. The remaining 16 protected nodes cannot be selected.
- Exact IDs, mapping objects, options and conditions are compared against the archived descriptors for all nine adapters.
- Newly eligible review fields are tested through the existing prefill and compiler path against manually entered identical values; state, output and original answers remain unchanged.
- Mocked server tests cover authorization acknowledgement, new immutable version creation, optimistic revision conflicts, assigned-lawyer access, legacy task prefill and rejection of actual template drift.
- **84 existing guided-client-intake browser tests passed** across desktop/tablet/mobile: draft/resume, validation, repeated entries, conditional fields, review, correction, idempotent submit and retry.
- **15 existing partner-request browser tests passed** across desktop/tablet/mobile: inbox, access failures, assignments, catalogue and retained builder edits.
- **39 builder browser tests passed** in the final frozen-build run. Covers all nine full inventories; authorization/cancel; exact save payload; publication; protected explanations; conflict retention; independent Will guardian rows; a 92-field saved selection; reordering; 360/390/768/820/1024/1440px; keyboard dialog handling; and measured representative text contrast of at least 4.5:1 in both themes with reduced-motion preference. Desktop light/dark and mobile light screenshots were also visually inspected.
- Frontend production build, backend TypeScript check, generated source parity, scoped lint and whitespace checks passed. The build retains the existing large-bundle warning.

### Verification qualifications

An initial intake browser run had one local preview HTTP failure during a rebuild (83/84); the frozen-build rerun passed all 84. Two initial large-selection builder tests queried a hidden mobile panel; the test was corrected to open Selected before checking it. A dialog keyboard test found browser chrome could receive Tab focus; explicit wrap handling was added and the keyboard test then passed.

The broad unrelated unit-suite attempt was stopped after exposing failures in untouched Mortgage default-state expectations and an SMTP test whose Nodemailer mock did not intercept transport initialization. SMTP authentication failed; do not interpret that run as a passing full-project suite. Those files were not changed by this task. Scoped verification uses mocked services and browser APIs; no backend server, migrations, database writes or deployment were run.

## Remaining limitations and release steps

1. **Live database records were not inspected.** Compatibility is proven against the archived 1.1.0 contract, not every historical adapter ever deployed. Check representative saved publications/submissions in staging before production rollout; do not broadly bypass stale-source checks if an older unknown hash is found.
2. **Historical malformed Will answers are preserved.** A prior publication that described beneficiaries as text keeps that exact old shape. This change corrects new publications; it does not convert old text into beneficiary rows. Such answers require legal-team review/manual entry. Do not silently regenerate or mutate an existing submission.
3. **Template Studio unreviewed inputs remain protected.** All discovered variables are displayed, but arbitrary unknown mappings/types are not made client-collectable. The existing server-reviewed Studio adapter policy is unchanged.
4. Deploy the frontend and backend from the same change set. No new environment variable, package or database migration is required. Previously published configurations stay live. Partners must explicitly review, authorize and publish a new version to expose new fields to clients.
5. Run staging smoke checks using one existing publication and one new publication, request submission, assignment and existing Autofill from Client Submission. Confirm old answers remain identical. Real signed-PDF/Word rendering was not exercised; document renderer/compiler code is untouched and compiler parity is checked for identical inputs.
6. Do not roll back the backend to an older binary after publishing 1.2.0 definitions containing authorization metadata without a coordinated compatibility strategy. Preserve immutable definitions/submissions and leave affected new listings unavailable until a compatible binary is restored; never rewrite customer answers as a rollback technique.

## Test files

- `tests/unit/partnerFieldBuilder.test.ts` (new)
- `tests/unit/clientIntakeAuthorization.test.ts` (expanded)
- `tests/unit/clientIntakeDiscovery.test.ts` (updated expected reviewed-field authorization)
- `tests/unit/clientIntakePrefill.test.ts` (expanded compiler/state parity)
- `tests/e2e/client-ui/partner-field-builder.spec.ts` and `playwright.builder-ui.config.ts` (new)

Browser screenshots are local test artifacts under `test-results/builder-verified/`; they contain synthetic data only.
