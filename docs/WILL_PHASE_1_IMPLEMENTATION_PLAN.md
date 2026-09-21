# Will Phase 1 Implementation Plan — Typed State

## Purpose

Define the dedicated TypeScript model and blank default state that later Will phases will use. The implementation will follow the supplied phased plan's HTML wizard direction, while keeping the conflict with the PDF-master specification explicit. Phase 1 is limited to types and defaults: it does not add a wizard, compiler, validation, template, route, persistence, or PDF renderer.

## Source of truth and scope

- `will_field_map.json` is authoritative for semantic field IDs, input types, requiredness, composition/derivation notes, and unsupported fields.
- `WILL_IMPLEMENTATION_SPEC.md` controls grouping and substantive constraints: one canonical execution date, derived pronouns, approved variable legal text only, and no editable witness inputs in v1.
- `WILL_CORRECTED_ALIGNED.docx` and the supplied PDFs are reference material for wording and source context. Do not copy sample identities, dates, property details, or registration information into types, defaults, or metadata.
- The pasted implementation plan proposes a repeatable beneficiary collection and HTML compilation. A beneficiary repeater is a deliberate product generalization beyond the map, which only defines `beneficiary.0.*`; identify that explicitly in the model documentation.
- The Will spec requires an immutable PDF master and coordinate filling. The pasted plan deliberately chooses HTML compilation. This phase only defines data types and does not resolve or implement rendering; retain the deviation in later phase plans.

## Target changes

Create a dedicated file following the existing agreement type naming pattern:

- `src/types/willWizardTypes.ts` — Will interfaces, discriminated/union types where useful, and `DEFAULT_WILL_STATE`.
- `src/types/index.ts` — export the Will types/default only if this barrel is the established import convention and doing so does not create a cycle.

Do not edit Gift Deed, Release Deed, SPA, Lease Agreement, House Rental, Agreement of Sale, or Manual DOCX Selection files. Do not add type definitions to a shared agreement model if that would widen unrelated contracts.

## Proposed model

Use nested domain objects matching the proposed wizard sections and keep names idiomatic to the repository. The precise identifiers may follow local conventions, but the model should represent:

```ts
type WillPronounProfile = 'male' | 'female';

interface WillExecution {
  date: string; // one canonical date; written and numeric renderings are derived later
  place: string;
}

interface WillTestator {
  title: string;
  fullName: string;
  relationshipType: string;
  relationshipName: string;
  ageYears: string;
  address: string;
  pronounProfile: WillPronounProfile;
}

interface WillGuardian {
  title: string;
  fullName: string;
  relationshipType: string;
  address: string;
  relationshipToTestator: string;
}

interface WillBeneficiary {
  id: string;
  fullName: string;
  relationshipLine: string;
  ageYears: string;
  isMinor: boolean;
  guardian?: WillGuardian;
}

interface WillRecitals {
  childBackground: string;
  guardianAppointment: string;
  propertyAcquisition: string;
  childEnjoyment: string;
}

interface WillSchedule {
  propertyDescription: string;
  boundaryEast: string;
  boundaryWest: string;
  boundaryNorth: string;
  boundarySouth: string;
}

interface WillWizardState {
  execution: WillExecution;
  testator: WillTestator;
  beneficiaries: WillBeneficiary[];
  recitals: WillRecitals;
  schedule: WillSchedule;
}
```

### Modeling decisions

1. **One date value.** Store one canonical date only. Written and numeric date occurrences are derived by a later compiler; no second editable date field.
2. **Composite values stay decomposed where user entry benefits.** The field map's `testator.identity_line` is composed from approved title, full name, relationship type, and relationship name, preserving source punctuation when rendered. The guardian identity line is similarly composed. Do not store both component inputs and a second independently editable composite string.
3. **Ages are strings in form state.** This avoids premature loss of partially entered input. Phase 3 validation will constrain them to valid integer values and enforce the approved age rules.
4. **Multiline values remain strings.** Testator and guardian addresses, recital blocks, property description, and boundaries must preserve user-entered line breaks until renderer-specific formatting is decided.
5. **Minor status is explicit.** Do not derive `isMinor` from age. Guardian data is conditionally applicable when a beneficiary is marked minor. Phase 3 must define completeness and consistency rules before use.
6. **Pronoun profile is internal data.** The map requires three derived pronoun occurrences and forbids separate pronoun fields. The type may hold the minimal canonical profile used by the implementation, but it must not become an exposed pronoun input or an unreviewed assumption about titles. The UI decision belongs to a later phase.
7. **Variable legal blocks are data, not authored defaults.** Recital strings may be editable state fields, but this phase supplies no legal text. The required approved starter text is absent from the provided spec/map; do not populate defaults until the user/team supplies approved wording.
8. **Beneficiary repeater is an explicit extension.** Use a stable per-entry `id`; preserve the first-entry mapping to `beneficiary.0.*`. Later compiler planning must state how additional entries are rendered and must not imply that map coordinates authorize repeat occurrences.
9. **Witnesses are absent.** Do not include witness names, witness arrays, or witness coordinates in the v1 model. A fixed witness heading is document content, not an editable field.
10. **Fixed `SCHEDULE` heading is absent from state.** It is static wording even though red in the source.

## Default state requirements

Export `DEFAULT_WILL_STATE` with all user-entered strings empty, no sample data, and an empty beneficiary array (or one blank beneficiary only if later UI flow requires it; choose and document one convention before implementation). If an initial beneficiary row is used, its `id` must be generated without embedding personal data, and all fields must be blank. Do not include sample names, places, dates, addresses, relationship details, property/registration facts, or sample recital prose. The pronoun profile may use a neutral unset state if the later UI requires explicit selection; avoid silently defaulting to a profile that could yield incorrect legal pronouns.

Recommended safer shape is `pronounProfile: '' | 'male' | 'female'` with an explicit unset default, unless repository type conventions make a separate nullable selection clearer. Do not add `'other'` until approved pronoun behavior for that value is specified; a third category with no defined legal-language output is misleading. Record this as an open decision if the existing product needs broader pronoun support.

## Field-map coverage checklist

The new type/default contract must cover these semantic inputs, with derived/fixed items represented appropriately:

| Map fields | Typed-state representation |
|---|---|
| `execution.date`, `execution.place` | One date string and place string |
| `testator.identity_line` | Title, name, relationship components; composed later |
| `testator.age_years`, `testator.address` | Age string and multiline address string |
| `beneficiary.0.name`, `.relation_line`, `.age_years`, `.minor_status` | First item of beneficiary collection |
| `beneficiary.0.guardian.identity_line`, `.address`, `.relationship_text` | Optional guardian components/address tied to that beneficiary |
| `recital.child_background`, `.guardian_appointment`, `.property_acquisition`, `.child_enjoyment` | Four separate approved-content state strings |
| `schedule.property_description`, four `schedule.boundary_*` fields | Description and four boundary strings |
| Three `derived.testator_pronoun_*` entries | No input properties; compiler derives from canonical profile |
| `unsupported_fields.witnesses` | Deliberately no state property |
| `fixed_red_regions` `SCHEDULE` | Deliberately no state property |

The field map has 24 field entries: 16 required user/composed inputs, 3 derived pronoun occurrences, and 5 optional entries. Preserve these distinctions in code comments or adjacent type documentation; do not count repeater instances as additional field-map definitions.

## Implementation sequence

1. Inspect the closest current type files and barrel export conventions; keep the Will model isolated.
2. Add `src/types/willWizardTypes.ts` with exported interfaces/types and a blank default state.
3. Check every map field against the coverage table above. Document which source IDs are composed, derived, optional, fixed, or unsupported.
4. Ensure the default has no sample content and no invented recital language. Keep beneficiary extension and pronoun-profile limitations explicit.
5. Export through `src/types/index.ts` only if consistent with repository imports; otherwise import the dedicated module directly.
6. Run the Phase 1 acceptance check specified by the user's phased plan: `npx tsc --noEmit`. Report the command output and any environment limitation. This is a planned execution check, not part of preparing this plan.
7. Stop after types/default state and report exact changed paths, field-map coverage, typecheck result, and remaining decisions. Wait for the user's next `PROCEED` before Phase 2.

## Exclusions

- No wizard UI, field configuration, section definitions, validation functions, compiler, HTML/PDF preview, template registration, seed, route, API/backend bypass, or lifecycle changes.
- No edits to the source DOCX/PDFs or field map.
- No sample fixtures or sample-derived defaults.
- No witness inputs or extra pronoun inputs.
- No claim that the proposed HTML model satisfies the PDF-master specification.
- No implementation of later-phase behavior while preparing Phase 1 types.

## Stop gate and completion report

Phase 1 is complete when:

- The dedicated Will state/type file exists and has no unrelated agreement edits.
- `DEFAULT_WILL_STATE` is blank and contains no source sample values or unapproved recital copy.
- Every user/composed field is represented, derived pronouns are not editable state, and fixed/unsupported content is absent from state.
- The beneficiary repeater generalization is called out as beyond the field map's literal index-0 entry.
- `npx tsc --noEmit` passes, or its failure/environment limitation is reported accurately.

After reporting, stop. Phase 2 configuration requires a new explicit `PROCEED`.

## Open decisions to carry forward

- Which approved starter wording should populate the four recital blocks? No wording is invented in Phase 1.
- What exact approved title and relationship choices compose the testator and guardian identity lines, including punctuation?
- How should profile/pronouns be selected in the user flow, and what should happen if the profile is unset or unsupported?
- Should a beneficiary list start empty or with one blank row? The model supports the repeater, but the UI should determine the initial interaction.
- What supported policy allows additional beneficiaries beyond the one occurrence in the authoritative field map, especially under the PDF-master specification?
