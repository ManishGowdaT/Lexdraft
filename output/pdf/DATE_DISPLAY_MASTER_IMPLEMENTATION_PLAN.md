# Master Implementation Plan: Date Display in Agreement Previews

## Purpose

Apply one consistent date-display experience to each agreement template as the user selects templates one at a time. When a user chooses a date in a date input, its corresponding live-preview date should update immediately in a readable legal form. The screenshot’s **“25th day of September, 2026”** is an example; the displayed date must always derive from the selected value.

This is a reusable plan, not an instruction to modify every template now. Apply it only to the template explicitly named in each follow-up request. No changes to other templates.

## Desired behavior

- Keep native date controls and store dates as normalized `YYYY-MM-DD` strings.
- In the live preview, render the selected calendar date as `25th day of September, 2026` (ordinal day, literal “day of”, full English month, comma, four-digit year).
- Use correct ordinal suffixes: `1st`, `2nd`, `3rd`, `4th` … `11th`, `12th`, `13th`, `21st`, `22nd`, `23rd`, `31st`.
- Update the preview as soon as form state changes; do not require blur, navigation, or save.
- Empty or invalid input must not produce a fabricated date or an “Invalid Date” string. Preserve the template’s current blank/validation behavior.
- Do not alter dates typed in narrative text, date-like identifiers, or unrelated values.
- Keep persistence, exports, validation, compiler behavior, and legal wording intact except where a preview-only presentation change is required.

## Architecture and implementation approach

1. **Inspect the selected template’s full date path.** Find date inputs, state shape, validation, preview field markers, compiler formatting, export/persistence call sites, localization paths, and tests. Build a mapping from each date control to all of its preview occurrences. Do not infer field mappings from labels alone.
2. **Use one shared pure formatter where architecture permits.** Prefer the existing `shared/legalDate.ts` parse/ordinal utilities or extend that shared module with a named long legal-date formatter (for example, `formatLongLegalDate(value)`). It should parse strict ISO calendar dates without timezone drift, return an empty string for empty input, and define a safe invalid-value behavior. Avoid hand-written per-field formatters.
3. **Format at the preview/compiler boundary.** Keep React form state and persisted values in ISO form. The selected template’s compiler should pass each mapped date through the shared formatter when producing preview HTML. Preserve a separate canonical/export path if the compiler currently serves both preview and saved document output. If exports are intended to match preview presentation, explicitly verify that contract before reusing preview output.
4. **Keep every occurrence synchronized.** All preview occurrences of the same selected date should derive from the same state value and same formatter. Keep the existing `data-field` keys and field/preview targeting stable so auto-scroll continues to resolve correctly.
5. **Respect template wording and language.** The screenshot establishes the English long-date style. If a template’s fixed sentence already includes “day of”, keep that phrase in the template and format only the date value to avoid duplicate wording. For other sentence structures, use the matching display variant or compose the phrase without changing substantive legal text. If a template supports another language, use that language’s existing localization architecture rather than injecting English into translated output.
6. **Preserve surrounding behavior.** Do not change template selection, wizard steps, auto-scroll, responsive layout, clause controls, compiler, or save workflow beyond what is necessary to format preview dates. Restrict edits to the selected template and a genuinely shared formatter/test when needed.

## Likely affected files (confirm per selected template)

- `shared/legalDate.ts` — shared strict parsing and long legal-date display helper, only if the current helper does not cover the required style.
- The selected template’s wizard component — date controls and state should generally remain unchanged; only add a formatting boundary if its architecture requires it.
- The selected template’s compiler / preview builder — format mapped ISO date values for the live preview while preserving canonical stored values.
- The selected template’s config/types/localization — only if the date field mapping or language-specific output requires an update.
- Focused unit tests for the shared formatter and selected template compiler. Add a component test only if preview update timing cannot be established through compiler/state tests.

## Test plan

### Shared formatter

- Valid cases: `2026-09-25` → `25th day of September, 2026`; cover 1st/2nd/3rd, 4th, 11th–13th, 21st–23rd, and 31st.
- Month/year boundaries and leap date (for example, `2024-02-29`).
- Empty string remains empty; impossible date such as `2026-02-30` does not roll into March or render as `Invalid Date`.
- Verify output does not vary with host timezone.

### Selected-template compiler / preview

- A representative selected date appears in the live preview in the required long form at every mapped occurrence.
- Changing the ISO value changes all occurrences to the new date; it does not leave stale preview text.
- Empty/invalid state retains the selected template’s expected blank/error behavior.
- ISO source values remain unchanged in form state and persisted state.
- Export output follows its established contract and does not include preview-only scripts or controls.
- Existing localized output and fixed legal sentence wording remain intact.

### Workflow regression

- Focused template compiler/config tests, formatter tests, TypeScript check, and `git diff --check`.
- Manual UI check for choosing a date: native input shows the selected date; corresponding live preview updates immediately without leaving the step; all matching occurrences agree; auto-scroll remains usable on desktop and mobile.

## Acceptance criteria

- Selecting a date updates the selected template’s live-preview date immediately in the long ordinal form, using the actual selected date.
- Ordinal suffixes are correct, including the 11th–13th exceptions; month names are full English names for English output.
- No timezone-induced day changes, invalid-date rollover, duplicated “day of”, or fabricated date text.
- ISO form/persistence values, validation, save/export workflows, and legal substance remain intact.
- Existing preview/form synchronization, auto-scroll, and responsive behavior continue to work.
- Only the explicitly selected template is changed; any shared utility modification is narrowly scoped and covered by tests.

## One-template-at-a-time rollout

For each follow-up naming a template: inspect that template’s paths, implement this plan only for that template, add focused tests, run the checks above, and report affected files and verification. Do not batch edits across unnamed templates.
