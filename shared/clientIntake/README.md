# Agreement discovery contracts (Phase 1)

This package is a pure metadata/selection foundation. It adds no API route, database access, publication, client form, draft mutation or compiler invocation. Existing wizard/runtime behavior is untouched.

## Sources and generation

`builtin.generated.json` is generated from the existing nine agreement configurations and actual renderer metadata by `scripts/client-intake/generate.cjs`. The build-time source loader imports only local metadata, types and assets, never React components, env, database clients or external modules. Runtime consumers import JSON and pure TypeScript only.

Do not edit generated metadata manually:

```sh
npm run intake:generate
npm run intake:check
```

The normal unit suite checks source fingerprints. `intake:check` additionally regenerates in memory and checks the full output. Source hashes include configs, type modules, custom renderers, discovery generation policy and shared condition/mapping semantics. Output is deterministic and contains no current dates, account data or example party values.

Custom JSX repeaters are not fully declared in the existing configs. The generator has explicit engineering adapters for their real children, legacy aliases and policies. `reviewed-renderers.json` pins the reviewed renderer source. A renderer change fails generation until its inputs, options, required rules and mappings are reviewed and its source pin is deliberately updated. Updating a pin without reviewing its adapter is not a valid regeneration procedure. Partners never maintain any of these engineering mappings.

## API contracts

- `discoverBuiltin(scope, agreement)` returns internal staff discovery for the exact supported template ID, current `1.0` template version and source hash. SPA requires its actual authorized tenant record and `documentType`. No historical version fallback. `tpl_rental` is not guessed to be the current House Rental definition.
- `discoverStudio(scope, reviewedVariables)` uses exact reviewed variable IDs/keys/options. Eligibility defaults to locked. Extracted candidates, arbitrary client flags and unreviewed variable records must never be passed here.
- `validateSelection(discovery, selection)` checks scope/hash, IDs, duplicates, publication ownership, required policy, parent/child membership and conditions. It reports missing dependencies instead of silently adding inputs.
- `matchesCondition` evaluates a bounded JSON condition language. There is no eval, function string or arbitrary expression parser at runtime. Missing controllers do not activate negative branches.
- `readMappedInput` and `encodeMappedInput` interpret individual existing state paths and known transformations (Mortgage date parts, SPA string-backed numeric ages). They do not apply changes to drafts. Phase 5 must handle merge confirmation, row IDs, all legacy synchronization, translation invalidation and persisted provenance.
- `validateInputValue` covers primitive type/option/date/range/technical-size checks. It is deliberately not a whole-submission or final legal validator. Phase 2 must validate the selected nested answer schema and unknown keys; final generation must retain the existing wizard's full cross-field/legal validation.

All scope objects and Studio records must originate from server-authorized database reads. These functions do not implement authentication, role checks, tenant membership, publication rights or task assignment. A client-provided scope/definition is never authoritative. Later client responses must project only published fields, omitting internal mappings and staff-only metadata.

## Ownership and compatibility

Only explicit factual field policies are client-eligible. Staff/legal controls, layout/stamp controls, system values and readonly/unsupported fields remain locked. A factual conditional field with a staff-only controller cannot be published unless a later reviewed policy permits its dependency chain. This is intentional fail-closed behavior, not a runtime fallback to a default legal choice.

Original IDs are retained as `sourceId` or `source.originalIds`; discovery IDs are agreement-namespaced. Replacement repeater children use the actual repeated state path and retain source aliases. Typed state members with no actual control (e.g. Gift gender and Lease relationLine) are not invented as builder fields.

`documentRequired` is not a command to collect every internal field from the client. Unselected document fields remain staff work. For selected required fields, the conservative Phase 1 policy disallows making them optional. Optional source controls are configurable. No final document validation rule is relaxed.

Some technical collection/text bounds are stricter than the open-ended wizard UI (100 rows, usually 2000 text characters; Gift/Lease preserve 3000 where declared). They bound future intake, do not modify existing wizards, and must be visible in the future published form. Source validation references are retained for full domain validation. Unknown complex Studio controls remain locked rather than receiving a guessed repeater mapping.

This package is not imported by the current app screens or API. Integration starts with Phase 2 persistence/authorization; partner builder is Phase 3, client forms Phase 4, actual autofill Phase 5, layout proof Phase 6. The outstanding Phase 0 authenticated UI/export baselines remain required before release validation.
