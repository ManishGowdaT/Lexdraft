# Master Implementation Plan: Party Identity Dropdowns

## Purpose and rollout rule

Use this plan whenever the user names a template for party-identity input changes. Apply it to that named template only, one template per request. Do not batch updates across unnamed templates and do not edit other templates as a side effect.

For applicable party forms, replace free-text honorific/title and relationship-prefix controls with dropdowns. Place each dropdown immediately beside the corresponding name input:

1. **Honorific/title + full name** (for example, `Sri.` + the person’s name).
2. **Relationship type/prefix + relative’s name** (for example, `S/o` + the relative’s name).

The dropdowns select values; the adjacent text inputs hold names. Preserve the template’s existing document wording, field order, state shape, compiler/export, validation meaning, persistence, preview synchronization, and save/review workflow.

## User-visible behavior

- Show each applicable pair on one row at normal form widths, with a compact dropdown on the left and the name input taking the remaining width.
- At narrow mobile widths, stack the two controls if side-by-side fields would become cramped or clip labels. Both controls remain full-width and usable.
- Keep distinct, visible labels and accessible names for both controls (for example, “Honorific” and “Full name”; “Relationship type” and “Relative’s name”). Keep required indicators and field-specific help/errors associated with the right control.
- The honorific and relationship dropdowns contain the complete option sets approved for that field in the selected template. Options may differ by role, language, source document, or party type; do not apply a single assumed list to every template.
- Include a blank prompt such as “Select…” when the template currently permits or requires the user to make an explicit choice. Do not silently assign a default honorific or relationship.
- Preserve the exact value spelling and punctuation required by the current document renderer (for example, `Sri.` versus `Sri`, and `S/o` versus `S/O`). A choice updates the same template state field as the current input.

## Option-list policy

Before implementation, inspect the named template’s field definitions, legal source/template wording, compiler mappings, validation rules, and existing saved-data examples. Build the option list from approved, source-supported values for that specific field. Common examples such as `Mr.`, `Mrs.`, `Ms.`, `Miss`, `Sri.`, `Smt.`, `Kum.`, `S/o`, `D/o`, `W/o`, or `C/o` are examples only; include them only when appropriate and approved for the selected template.

Do not infer that similarly named fields share identical choices. Distinguish honorifics from gender, pronouns, relationship prefixes, and legal-role labels. A pronoun field remains a separate field if the template currently has one. Do not collapse or merge distinct concepts to make the layout simpler.

For a persisted legacy value missing from the approved option list, preserve it without coercion or data loss. Render that current value as a temporary, clearly identified legacy option in the dropdown until the user selects an approved option. Do not silently replace it, discard it, or introduce a free-text escape hatch that bypasses the requested dropdown.

If the repository has no approved evidence for a complete option list, do not invent values. Record the unresolved option list in the implementation notes and request product/legal confirmation before claiming the dropdown is complete.

## Data and document compatibility

- Prefer the existing separate state properties for honorific/title, full name, relationship type/prefix, and relative’s name.
- Keep the existing property names, types, serialization keys, field IDs, validation paths, translation/localization identifiers, and compiler variable mappings whenever they already represent these components separately.
- Store the selected dropdown’s exact approved value in the existing honorific or relationship-prefix field. Store adjacent name input text in its existing name field.
- Do not introduce a second composite identity string into form state. If the current template only stores a composite identity, define a template-local compatibility mapping and demonstrate that persisted values and compiler output remain unchanged before altering its state shape.
- Do not change legal clauses, punctuation rules, name ordering, capitalization, age/address layout, translation content, or document formatting beyond rendering the already separate values from the new controls.
- Keep required/optional semantics and conditional visibility identical to the current template. Dropdown presentation must not make optional data required or remove validation.

## Implementation approach

1. **Inspect the named template only.** Identify its wizard, field renderer, question/config model, state type/defaults, validators, compiler, persistence/hydration path, and focused tests. Locate every relevant party identity: fixed fields, repeated parties, guardians, witnesses, and nested identity rows where applicable.
2. **Create a field-pair map.** For each applicable identity, record the existing honorific/title state path and name path, and relationship-prefix path and relative-name path. Identify source-supported option values and whether choices vary by party role.
3. **Represent options explicitly.** Add option metadata to the selected template’s existing field/question configuration where possible. Use a small template-local option constant only if the current architecture has no suitable metadata. Keep option lists typed and auditable; avoid label-text heuristics, global state changes, and duplicated per-field JSX.
4. **Use a reusable paired control.** Extend or add a small shared presentation primitive only if it can accept the selected template’s labels, options, current values, change handlers, validation state, help text, and disabled state without imposing legal choices globally. Otherwise add a template-local pair renderer. Render each pair from configuration/metadata so repeaters do not require hand-coded layout for every row.
5. **Keep data bindings stable.** Bind each dropdown and adjacent name input to the original separate state paths. Use controlled inputs and existing update functions so edit, validation, autosave, and preview behavior continue through the same pathways.
6. **Preserve repeaters and conditional identities.** For repeated party rows or guardian/witness structures, pass the row’s own state paths and index/ID to the same pair renderer. Adding, removing, or reordering rows must not mix selected honorifics or names between people.
7. **Apply responsive layout.** Use a narrow fixed/select column sized to its longest supported option (typically about 7–10rem, verified in the target UI), a flexible name column, and a small gap. Stack at the breakpoint where both labels or controls would otherwise clip. Ensure error and help text can span the pair width and align with the field that produced them.
8. **Preserve preview and navigation behavior.** Continue sending the existing field IDs/state paths to the live compiler and preview. Verify changing either the dropdown or name updates the corresponding rendered identity and keeps existing auto-scroll/focus behavior. Do not add per-field scroll handlers or duplicate preview logic.
9. **Keep scope narrow.** Change only the requested template’s wizard/config/state/validation/compiler/persistence files as required, plus a genuinely reusable primitive only when its cross-template behavior is neutral and already covered. Do not restyle or otherwise alter other templates.

## Likely affected files (confirm for the named template)

- `src/components/agreements/<NamedTemplate>Wizard.tsx` — paired controls, repeater rendering, labels/errors, and responsive layout.
- `src/config/agreements/<namedTemplate>Config.ts` — explicit select types and role-specific option metadata, if field semantics are configured there.
- `src/types/<namedTemplate>WizardTypes.ts` or shared state type — only if existing field types cannot represent selected strings; preserve serialized compatibility.
- `src/utils/<NamedTemplate>Compiler.ts` — inspect and test mappings; change only if the existing separate values are not already composed correctly.
- Validation, persistence, migration/hydration, or localization modules — only where the named template’s current schema requires compatibility work.
- Focused component/config/compiler/persistence tests for the named template; do not modify tests for unrelated templates.

## Tests and verification

### Field and layout checks

- Confirm every applicable party identity has the correct honorific/name and relationship-prefix/relative-name pairing.
- Confirm each dropdown contains the approved complete list for that specific field and no unsupported values.
- Confirm dropdowns and adjacent name inputs are aligned and readable at wide desktop, narrow desktop, tablet, and mobile widths; verify labels, required markers, errors, and help text do not overlap or clip.
- Confirm repeaters render the same pair controls per row and preserve the row’s values through add/remove/reorder interactions.
- Confirm dark mode and disabled/read-only states retain adequate contrast and usable labels.

### Functional regression checks

- Select each option and verify it updates the existing state property with the exact approved value; enter names and verify they update only the corresponding name property.
- Hydrate existing saved data, including a legacy option not in the approved list; verify the value remains visible and unchanged until the user selects another value.
- Confirm current required/optional validation, conditional fields, defaults, tab navigation, and save/review actions still behave as before.
- Confirm compiler output preserves identity order, punctuation, spacing, and legal text, with selected values rendered beside the correct names.
- Confirm preview updates after changing either control and field focus/auto-scroll remains correct.
- Run the named template’s focused existing tests, TypeScript check, and `git diff --check`. Add tests only for regressions or new behavior not already covered by a suitable test.

## Acceptance criteria

- Each named-template identity that has separate honorific/title and name fields shows a dropdown beside its name input.
- Each named-template identity that has separate relationship type/prefix and relative-name fields shows a dropdown beside its relative-name input.
- The dropdown options are complete for the selected template’s approved field vocabulary, preserve exact output tokens, and are not guessed from examples.
- The form remains readable on mobile, with fields stacked only when the available width requires it.
- Existing state paths, saved values, validation, compiler output, legal document content, preview synchronization, and workflow remain compatible.
- Only the user-named template and strictly necessary neutral shared UI are changed.

## One-template-at-a-time workflow

For each follow-up that names a template, inspect and implement this plan for that template only. First establish its approved option lists and identity field map, then update the paired controls, preserve compatibility, verify the selected template, and report the exact files changed. Treat this document as a reusable plan, not blanket authorization to change all templates at once.
