# Phase 1 - Discovery and selection contracts

Status: Phase 1 metadata and policy foundation complete; runtime feature activation remains for later phases. Baseline: 20 October 2026.

## Delivered

- Shared JSON-only types for exact template/organization/version scope, discovered fields, nested groups/repeaters, constraints, owners, source mappings, aliases, conditions and selected-field contracts.
- Source-bound metadata for all nine current agreements. Deterministic generation imports existing configuration; custom renderer adapters expand real inputs and reconcile legacy aliases.
- Reviewed-renderer pins prevent silent metadata regeneration after a custom-control change. Source parity checks catch configuration/type/renderer and mapping-policy drift.
- Exact-ID resolution; SPA tenant-record/document-type support; unsupported or historical versions fail explicitly. No guessed agreement/label matching.
- Field selection validation for tenant/template/version/hash, duplicates, restricted fields, required settings, parent groups, required row children and condition dependencies.
- Safe, bounded condition evaluator and own-property-only path reader with prototype/content/layout path protections.
- Primitive constraints and input-to-state representation helpers for dates and string-backed numeric ages. These helpers do not mutate drafts or bypass assignment/approval checks.
- Reviewed Template Studio discovery with default-deny client eligibility and locked unknown/unsafe controls.
- Focused contract tests and existing intake/compiler/export regression checks.

## Existing behavior preservation

Existing pages, wizard configs, renderer components, compilers, services, API routes, Prisma schema and migrations are unchanged. `package.json` adds only `intake:generate` and `intake:check`. The shared package is not wired into current screens/routes. No environment variables or database steps are required for Phase 1.

The generated metadata is an internal staff-discovery contract, not a safe response to send wholesale to a client. Phase 2 must authorize database records, pin definitions, project client-safe selected fields and validate full nested submissions. Phase 5 must explicitly merge into existing state, synchronize all legacy fields and preserve provenance. No document layout changes were made.

## Explicit compatibility choices

- Current built-in template version `1.0` only; new versions need a reviewed adapter/source publication. Do not substitute latest content for an unsupported historical version.
- Legacy `tpl_rental` is not assumed identical to `tpl_house_rental`.
- Unknown Studio controls and unreviewed ownership stay locked.
- Internal/legal branch controllers stay staff-owned. A selected dependent factual input therefore cannot pass publication validation unless its permitted dependency chain is selected.
- Sale payment words remain editable because that is a real current input. Gift gender is not invented. Release witnesses have name only; Sale/Gift witness names/addresses remain optional. Mortgage relationship options retain their dots. Trust trustee limit stays five; SPA witnesses retain max length 70 and string-backed age representation.
- Conditions are declarative; frontend executable showIf functions never enter runtime metadata.
- Repeater IDs and aliases are metadata here. No automatic draft generation or row-ID creation is introduced.

## Verification

Verification completed:

- `npm run intake:check`: passed for all nine agreement definitions.
- Scoped Oxlint for shared package, generator scripts and new unit tests: passed.
- `npx tsc --noEmit -p server/tsconfig.json`: passed.
- `npx tsc -b --pretty false`: passed.
- Focused Vitest run: **12 files, 107 tests passed**, including 27 discovery/selection/security tests.
- `git diff --check`: passed.

The regression selection covers current request handoff/validation/schemas/submission, Gift/Mortgage configuration, House/Sale/Release compilers and Word export/authorization. No application E2E, live deployment validation or database tests were run for this isolated phase.

Generated descriptor counts (including containers and locked fields, not counts of client questions): House Rental 95; Sale 60; Gift 51; Release 70; Mortgage 40; Trust 22; Will 31; Lease 40; SPA 34. Eligibility can still be blocked at selection time by missing/internal dependencies.

Vitest temporary-cache renaming was blocked inside the Windows sandbox; the authorized focused test invocation ran outside that sandbox. No database or external service was accessed.

## Remaining phases / manual action

No migration, Render setting or manual data entry is needed now. Phase 2 can implement the planned immutable definitions/submission revisions, storage and authorized APIs. Existing Phase 0 authenticated UI/persisted-export/Office-rendering follow-ups remain tracked and are not claimed complete by these unit checks. Future publishing and end-to-end alignment need their own phase gates.

When changing an existing custom wizard, review the actual controls and adapter, update its reviewed renderer hash deliberately, regenerate metadata, and run the standard unit/parity checks. Partners will not perform this engineering maintenance.
