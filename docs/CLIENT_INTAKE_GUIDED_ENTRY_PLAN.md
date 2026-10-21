# Client intake guided-entry audit and implementation plan

## Audit findings (current code)

- `IntakeFormFields` maps every repeating row to a native disclosure. Multiple rows remain open, and validation forcibly opens **all** invalid rows on every render. Thus the long-form problem remains even with section steps.
- The add control follows all rows. No single current-entry concept exists; users must find their place after editing/removing. Invalid-entry summaries appear only after global review. Counting answered fields does not identify remaining required work.
- `ClientIntakeWorkspace` provides root-section navigation but no explicit section completion state before review, and error navigation stops at a section rather than identifying an entry/control.
- The save/review bar is discoverable, but “Continue” does not name its destination. Private saving and final submission need more explicit guidance.
- Existing parent state, draft revision, active-only submission, correction and idempotency handlers already preserve data and should be reused unchanged. Existing definitions/mappings/requirements and backend are out of scope.

## Chosen architecture

Use **one guided editor per repeating collection**, with a bounded compact list of all entries, explicit `Edit entry N` controls, readiness indicators and a persistent add control above the list. At most one entry editor is rendered per collection. Editing happens against the existing parent answers immediately; “Done with entry” closes the editor and **does not claim private server persistence**. Previous/next entry controls expose progression. Users may close an incomplete entry or navigate sections; remaining required work stays visible. No new transport metadata or answers are invented.

Add presentation-only helpers using the existing validation function to classify entry/section readiness. Never use labels for mapping or alter legal validation. Labels are used only for displayed messages as they already are. Invalid entry navigation opens just the chosen entry and focuses its first invalid control. Respect root/row conditions and retain hidden answers. Row identity remains the existing `_rowId` or legacy positional fallback; no reordering is introduced.

## Incremental phases

1. **Guided repeaters:** implement a reusable client-only collection editor, compact summary list, entry count/required work, add/edit/previous/next/done/remove. Preserve the default partner preview renderer. Keep controls reachable at supported bounds. On removal, confirm populated data, preserve remaining IDs/order and return focus to an available control.
2. **Journey clarity:** show section readiness/remaining fields, a progressbar for sections that pass existing client validation, next-section destination and clear private-draft versus send language. Provide a “Find next unfinished section” action. Initial forms should guide without dumping red errors on untouched fields; errors appear after explicit review or entry checking.
3. **Error recovery/accessibility:** error summaries open the relevant section and entry; mark existing invalid controls, announce entry changes, use explicit control names, focus headings/first invalid input, reserve docked-action space and preserve mobile/keyboard usability. No claim of formal WCAG conformance without a full audit.
4. **Verification:** update regression browser tests to the new editor semantics; test 1/2/5/10 entries (within actual source limits), add/edit/remove, incomplete navigation, focus, unchanged row IDs/order, private save/resume, conditional fields, review, retry/correction and all nine published contracts. Run unit checks and desktop/tablet/mobile mocked browser tests, inspect screenshots and production build. Record any uncovered combinations rather than claiming exhaustive proof.

## User journeys / measurable acceptance

- First use: section instructions → add first person → enter details → next person/done → visible summary/readiness → next named section → contact → review → send.
- Incomplete work: save private draft at any time; unfinished counts remain accurate; resume existing API draft; find next incomplete section/entry without opening every row.
- Correction: open the existing revision, edit only necessary sections, review and submit through the original correction endpoint.
- Every entry remains reachable and editable. The number of open editor bodies is at most one per collection, independent of entry count. Add and collection-navigation controls precede long editor content. No answer/ID disappears from state merely because its editor unmounts.
- Final submission still requires the original full validation and review; UI readiness never grants approval or alters permissions.

## Known pre-existing boundary

The published Will beneficiary descriptor is currently typed as text despite containing children. Preserve this contract under the restriction against definition changes; document it as a separate compatibility-sensitive defect, not a solved repeater workflow.
