# Agreement of Sale Wizard Production Implementation Plan

This revised plan incorporates the decisions made after Phase 0 inspection. It supersedes conflicting instructions in the original pasted plan.

## Decisions locked before Phase 1

### Payment installment repeater

Create `PaymentInstallmentRepeater` as a wizard-local sub-component inside the new Agreement of Sale wizard file, using the same local-sub-component pattern as `RepeaterField` in `src/components/agreements/HouseRentalWizard.tsx`.

The component must manage `PaymentInstallment[]` rows with add/remove behavior and fields for amount, amount in words, cheque number, date, and bank. Do not modify, generalize, or retrofit House Rental's existing string-only `RepeaterField`.

### Seed registration

Register the new template with a re-runnable existence-guarded create:

1. `findUnique` by the new template ID.
2. If found, reuse it and do not create a duplicate.
3. If absent, `create` the template and its variables/version snapshot using the existing seed structure.

Do not change the existing House Rental seed entry to `upsert` or otherwise modify it solely for this feature.

The seed must also guard related variable and version creation so running the seed twice does not duplicate or fail. Use the narrowest guard consistent with the actual Prisma relations and existing seed behavior discovered during implementation.

### Backend bypass-condition audit

Before Phase 8 changes, search the entire backend service—not only the first match—for every occurrence of `tpl_house_rental` and every content assignment involving `__content__`, wizard-generated markers, or base compiled HTML.

The Phase 0 audit found exactly two occurrences in:

`server/src/services/documents.service.ts`

```text
327: ... template.id === 'tpl_house_rental' ...
360: ... template.id === 'tpl_house_rental' ...
```

Phase 8 must evaluate both locations independently and add the Agreement of Sale template ID to both only if the same bypass behavior is required there. The final report must paste the full search command and raw output, plus the resulting code context for every changed occurrence.

### Release Deed status

No Release Deed wizard or Release Deed identifier currently exists in the codebase. The direct search returned no matches for `release deed`, `release_deed`, `release-deed`, or `releaseDeed` under `src` or `server`.

Therefore:

- Phase 6 applies to the existing House Rental guided wizard only; do not add or preserve Release Deed-specific wording.
- Phase 8 regression scope is House Rental only.
- Any original-plan wording that says “and Release Deed, if present” should be read as inapplicable for this implementation.
- Do not create a Release Deed card, route, template, seed entry, or regression test as part of this feature.

## Phase gate remains unchanged

The original hard-stop rule remains active: do not begin the next phase until the user explicitly types `PROCEED`. Every phase report must include raw evidence, actual paths, commands, test names/assertions, and any blocker or deviation.

## Phase-specific corrections

### Phase 4 — Wizard UI

Add the local `PaymentInstallmentRepeater` directly in the new wizard component file. The question renderer should dispatch to it for the custom payment-repeater question type. Existing House Rental components and behavior remain untouched.

### Phase 7 — Seed / template registration

Use the existence-guarded `findUnique` then `create` strategy defined above. Confirm by running the seed/setup step twice against an already-populated database and report the raw output of both runs.

### Phase 8 — Backend handling

Audit and handle both existing House Rental bypass-condition locations in `server/src/services/documents.service.ts`. Also search the entire repository for additional occurrences before editing. The final report must distinguish:

- occurrences inspected and intentionally unchanged;
- occurrences modified to include the new template ID;
- any unrelated Release Deed wording, which should be absent based on the Phase 0 audit.

Final regression verification covers the existing House Rental wizard and the new Agreement of Sale wizard. Release Deed verification is not applicable because no such wizard exists.
