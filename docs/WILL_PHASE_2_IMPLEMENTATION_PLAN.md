# Will Phase 2 Implementation Plan — Configuration

## Purpose

Create the single configuration source for the Will wizard's six proposed sections, field labels/types, grouping, and conditional visibility. This phase translates the Phase 1 typed state into a configuration contract; it does not implement the wizard UI, compiler, substantive validation, template registration, or persistence.

## Governing sources and constraints

- `will_field_map.json` remains authoritative for semantic inputs, requiredness, composition/derivation, and unsupported fields.
- `WILL_IMPLEMENTATION_SPEC.md` supplies the recommended sections and validation topics. Validation behavior itself belongs to Phase 3.
- The pasted implementation plan names the six sections and requests beneficiary repeaters, conditional guardian details, recital fields, and a testator pronoun-driving selection.
- The type model is `src/types/willWizardTypes.ts`. The intended configuration file is `src/config/agreements/willConfig.ts`, following the dedicated per-template configuration pattern.
- The spec requires PDF-master rendering, while the pasted plan chooses HTML. Configuration must remain renderer-neutral and must not imply that these sections or fields settle that architecture deviation.

## Scope and files

Planned implementation should add:

- `src/config/agreements/willConfig.ts` — stable tab IDs, section definitions, field metadata, and pure visibility predicates.

It may export a Will-specific tab/group/question schema or reuse the generic `WizardTab` / `WizardGroup` / `WizardQuestion` structures from `src/types/houseWizardTypes.ts` where they fit. Existing generic `WizardQuestion.id` accepts string paths and `showIf` receives state, but the `WillWizardState` is nested and the beneficiaries are repeated. Do not force nested fields into a top-level `keyof WillWizardState` assumption or mutate the shared generic wizard types for Will-only needs. If generic config types cannot accurately describe nested/repeated fields, define a small local, strongly typed configuration shape in `willConfig.ts`.

No changes to the Phase 1 state file are expected. If implementation discovers a genuine missing state property, stop and document the contract gap instead of silently expanding Phase 1 scope.

## Required section structure

Define stable IDs and user-facing labels for these six tabs, in this order:

1. **Execution Details** — canonical execution date and execution place.
2. **Testator** — title, full name, relationship components, age, multiline address, and the internal pronoun profile required to derive the source's pronouns.
3. **Beneficiary / Guardian** — beneficiary repeater; each row holds beneficiary name, relationship line, age, explicit minor-status choice, and guardian identity/address/relationship details when that beneficiary is marked minor.
4. **Will Recitals** — child/background, guardian appointment, property acquisition, and beneficiary enjoyment blocks. Show guardian appointment only when at least one beneficiary is marked minor.
5. **Schedule Property** — property description and East, West, North, and South boundaries.
6. **Review / Preview** — a configuration entry with no data-entry questions unless the existing configuration contract requires an explicit empty tab. Preview behavior and actual rendered content are Phase 4; do not add an HTML or PDF renderer here.

Use stable IDs (for example `execution`, `testator`, `beneficiaries`, `recitals`, `schedule`, `review`) and group IDs that do not depend on display labels. Keep labels plain and understandable; no technical field IDs should become user-facing copy.

## Configuration requirements by field

### Execution details

- Date: `date` control bound to `execution.date`, required per field map.
- Place: text control bound to `execution.place`, required.
- Represent one date only. Do not add separate written and numeric date controls.

### Testator

- Title, full name, relationship type/name, age, and address map to their nested state paths.
- Use a textarea for the address to preserve multiline entry.
- Pronoun profile is internal state required by source language. Provide configuration metadata for a selection only if the exact user presentation can be stated without falsely tying a title to pronouns. Do not expose separate pronoun outputs. Do not silently derive the profile from a title.
- The map defines a composed `testator.identity_line`; keep component inputs and their semantic grouping explicit. Exact allowed title/relationship option lists and punctuation are not provided, so use text metadata or defer option lists. Do not invent a legal vocabulary in configuration.

### Beneficiary / guardian

- Configure the beneficiary collection as one repeater question bound to `beneficiaries`, with a nested row schema that describes name, relationship line, age, and `isMinor`.
- Guardian fields belong to each beneficiary row, not to one global guardian object. Their row-level `showIf` condition is that row's `isMinor === true`.
- If the selected generic schema cannot model row-level fields and predicates, use a Will-specific nested repeater schema rather than a `showIf` predicate that only checks whether any beneficiary is minor.
- Treat minor status as a user-entered fact. Do not infer it from age; Phase 3 will define cross-field validation.
- The map has only `beneficiary.0.*`. Adding multiple beneficiaries is a deliberate generalization from the phased plan and must be labeled in config comments/documentation as an extension. Do not suggest the field map establishes coordinate occurrences for later rows.
- The initial state remains the Phase 1 empty list. Repeater add/remove controls and minimum-row interaction are UI behavior for Phase 4; configuration can say that at least one is required without creating a row.

### Will recitals

- Configure four separate textareas for the four semantic recital fields.
- Mark the three required blocks (`childBackground`, `propertyAcquisition`, `childEnjoyment`) and optional conditional guardian appointment according to the map.
- Guardian appointment is visible when at least one beneficiary is marked minor; within the repeated beneficiary row, guardian details remain conditional per that row.
- Do not provide placeholder/example legal clauses or defaults. The specification requires approved variable blocks, but approved starter wording has not been supplied. Use neutral help text that asks for approved matter-specific wording and flag the missing approved starter copy as unresolved. Do not assert this alone is legal validation.
- Phase 3 must decide behavior when a minor exists but the optional appointment recital remains blank, and whether the guardian recital becomes required under that condition. Config visibility must not silently settle the legal rule.

### Schedule property

- Configure a paragraph-aware textarea for property description and four distinct text controls for cardinal boundaries.
- Keep `SCHEDULE` out of editable configuration: it is a fixed heading despite red coloring in the source.
- Do not add fields absent from the map, such as new survey or registration fields, during this phase.

### Review / Preview

- Include the sixth tab entry so section order matches the supplied plan.
- Use no editable fields in Phase 2 unless needed for a non-legal review checklist explicitly sourced from requirements.
- Do not add a preview component, document compilation, test data, or static legal wording in the config.

## Required exports and pure helpers

The configuration module should export:

- A stable `WillTabId` union or equivalent typed IDs.
- A typed Will tabs/sections constant, preferably `WILL_WIZARD_TABS`.
- A pure helper such as `hasMinorBeneficiary(state)` used for global guardian-recital visibility.
- Any nested beneficiary row schema needed for per-row conditions.

Visibility helpers must be pure and safe for the initial empty state. They must not mutate state, assign IDs, insert defaults, or change `isMinor` based on age. Leave validation to Phase 3 and side effects to the wizard UI.

## Field coverage and exclusions

Before Phase 2 implementation is accepted, configuration should classify each map item as one of:

- user-facing configured input;
- nested repeater field;
- derived by later compiler (the three pronouns and written/numeric date representations);
- fixed source wording (`SCHEDULE` and black legal text); or
- unsupported in v1 (witness inputs).

Do not omit a user field, expose a derived pronoun as its own input, make `SCHEDULE` editable, add witness controls, or turn fixed source wording into configurable text. Keep composition notes attached to the relevant identity fields so Phase 3 does not treat a composite map occurrence as independent input.

## Implementation sequence

1. Compare the existing generic wizard config types with the nested Will state; choose generic structures only if they model nested paths and row-level conditions correctly.
2. Add `src/config/agreements/willConfig.ts` with stable IDs and six tabs in the specified order.
3. Define groups and fields with appropriate control kinds, required flags, multiline intent, help text, and semantic state paths.
4. Model per-beneficiary guardian visibility separately from global guardian-recital visibility.
5. Add only pure, state-safe visibility helpers. Do not add validation logic, sample text, default recital language, or data mutations.
6. Cross-check every map field against the coverage classifications above; report unsupported/fixed/derived fields explicitly.
7. Run `npx tsc --noEmit` as the planned configuration acceptance check and report actual output. Do not modify unrelated agreement configs to make the Will config fit.
8. Stop after configuration and report changed paths, field coverage, typecheck result, and open decisions. Wait for the user's next `PROCEED` before Phase 3.

## Stop gate

Phase 2 is complete when:

- A dedicated Will configuration exists and defines all six sections in order.
- Every semantic user field in the map is configured once, with composite/repeated fields clearly represented.
- Guardian row details and the guardian recital each have the correct independent visibility conditions.
- Derived, fixed, and unsupported fields have no editable question controls.
- No unapproved legal recital text or sample data is introduced.
- The configuration compiles, or any actual environment limitation is reported clearly.

## Decisions reserved for later phases

- Approved starter wording for the four variable recital blocks.
- Exact title and relationship choice lists and punctuation conventions.
- User-facing treatment for the internal pronoun profile and behavior when unset.
- Legal requiredness rule for guardian appointment recital when minor beneficiaries exist.
- Policy for multiple beneficiaries beyond the map's one indexed occurrence.
- HTML-versus-PDF rendering choice remains a documented conflict; Phase 2 must not silently resolve it.
