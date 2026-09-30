# Agreement of Sale Auto-Scroll — Implementation Plan

**Status:** Audit complete; plan only. No source files were changed for this request.  
**Target:** Agreement of Sale (`tpl_agreement_of_sale`)  
**Reference:** Residential Rental Agreement (`tpl_house_rental`)

## Audit findings

| Area | Rental reference | Agreement of Sale today | Exact gap |
|---|---|---|---|
| Form scroll | The question panel is its own `overflow-y-auto` region. When `goNext` finds an invalid field, it scrolls that field into view. | The question panel is also independently scrollable, and `goNext` validates before navigation. | Normal step changes leave the form pane at its prior scroll offset; it does not reset to the new step heading. The invalid-field reveal is already present. |
| Preview scroll | Form controls invoke one field callback; the iframe resolves a stable `data-field`/section target, applies highlight, and scrolls within its own document. | Controls and payment-row inputs invoke one callback; the iframe listens for the same message. It has exact dotted-key selectors and visible-target checks. | The form callback posts a message, but target resolution/highlight is simpler than Rental’s: no section/text fallback or field grouping. No demonstrated need to duplicate control handlers. |
| Step navigation | Tab selection changes the step; Back/Continue update the same state. It does not automatically scroll the form to the new step heading, nor does Rental post a preview target on tab change. | AOS navigation scrolls preview to the tab’s first field through `firstPreviewFieldForTab`; Continue validates and Back/tab buttons update the index. | AOS has preview-on-tab sync already. Its form scroll is not aligned/reset on step change. Keep AOS’s extra preview behavior. |
| Preview/form synchronization | `lastFocusedFieldRef` replays a target after iframe reload. Compiler emits field wrappers and the iframe remembers active target/scroll Y in `sessionStorage`. | `lastFocusedFieldRef` replays after iframe load; current and Kannada template listeners accept `lexdraft-scroll-to`, and the compiler emits `data-field` markers including indexed payment fields. | AOS preserves the selected field across iframe rebuilds but does not preserve the iframe’s manual scroll position/active target independently. Add equivalent position handling only if needed to avoid a stale tab target overriding restored manual position. |
| Responsive behavior | Fixed header, independently scrollable panes, horizontal step tabs, and a preview hide/show control; split desktop workspace has a 500px preview minimum. | Fixed header, horizontal tabs, independently scrollable form and preview, and hide/show preview; split layout also uses fixed form widths and a 480px minimum. | Narrow viewport behavior is not adaptive: the fixed-width split panels can overflow/squeeze rather than stack or switch to a single-pane mode. The template itself remains a fixed page preview, as Rental does. |

### Code locations checked

- Rental form/navigation and field callback: `src/components/agreements/HouseRentalWizard.tsx` (`QuestionRenderer`, `scrollToFieldInPreview`, `goNext`, pane layout, iframe `onLoad`).
- Rental iframe resolver and scroll persistence: `src/utils/HouseAgreementCompiler.ts` (`scrollToTarget`, message listener, `sessionStorage` restore/save).
- AOS form/navigation and message sender: `src/components/agreements/AgreementOfSaleWizard.tsx` (`Field`, `PaymentInstallmentRepeater`, `firstPreviewFieldForTab`, tab effect, pane layout, iframe `onLoad`).
- AOS document listeners: `src/templates/agreement-of-sale/agreement-of-sale.html` and `src/templates/agreement-of-sale/agreement-of-sale.kn.html`.
- AOS generated field markers, including indexed payment-row keys: `src/utils/AgreementOfSaleCompiler.ts`.

## Implementation approach

1. **Keep the existing AOS message contract and single callback.** Retain `lexdraft-scroll-to`, `scrollToFieldInPreview`, all existing `onFocusField` wiring, dotted payment keys, tab-to-first-field behavior, and iframe-height reporting. Do not add per-field scroll handlers or change Rental.
2. **Align the form pane on step navigation.** Add a ref to the AOS question scroller and a stable ref/anchor for the step heading. On a committed tab change, reset that pane to the heading/top with smooth scrolling; on validation failure, keep the existing first-invalid-field scroll. Ensure direct tab selection, Back, and Continue use the same navigation path. Do not scroll the whole page or the preview pane as a side effect.
3. **Make preview targeting match Rental’s robust behavior.** In the inline listener in both AOS HTML templates, retain exact `data-field` lookup first (important for indexed payments), then resolve optional section/target text fallbacks, highlight all exact occurrences, and scroll the containing clause only when outside a comfort margin. Keep message source checks and safe selector escaping. Do not truncate dotted keys before trying the exact match.
4. **Handle preview position deliberately.** Port only the useful Rental persistence contract into the AOS inline listener: store manual iframe `scrollY` and active target; restore once after document layout/height settles; a fresh form focus or tab navigation takes precedence and updates the active target. On iframe rebuild, replay the last form target as today. Avoid scroll-position restoration racing with that replay.
5. **Preserve UI on narrow screens with responsive pane layout.** Keep current desktop split view. At narrow widths, use a single-column/single-pane arrangement with an explicit Form/Preview toggle (reuse the existing `showPreview` state and controls where possible); preserve independent pane scrolling and horizontally scrollable steps. Do not alter the compiled legal document’s page or print styles.
6. **Limit edits to AOS.** Expected files: `src/components/agreements/AgreementOfSaleWizard.tsx`, `src/templates/agreement-of-sale/agreement-of-sale.html`, and `src/templates/agreement-of-sale/agreement-of-sale.kn.html`. Add or update focused tests in `tests/unit/AgreementOfSaleCompiler.test.ts` and a wizard/preview bridge test if an existing harness supports it. Do not edit House Rental or shared compiler/workflow code.

## Tests and verification

- Unit-test both localized template listeners for exact indexed payment targeting, all-occurrence highlighting, section/text fallback, and source-window rejection.
- Component/browser-test form-pane top alignment on direct tab selection, Back, Continue, and validation failure; assert the form scroll container is the only one moved by form navigation.
- Browser-test field focus in each tab, including a second payment row, to verify the correct preview element is visible and highlighted.
- Test iframe rebuild replay and manual preview scroll restoration ordering; ensure a new focus/tab command wins over a saved stale target.
- Check wide desktop and narrow viewport behavior, preview hide/show, keyboard navigation, and long document scrolling.
- Run the focused AOS tests, `npm run typecheck`, and `git diff --check`; inspect the diff to confirm only the three AOS runtime files and focused tests changed.

## Acceptance criteria

- Form and preview are separately scrollable and remain synchronized through field focus and step navigation.
- Moving between steps brings the new form step heading into view; invalid submission still reveals the first invalid field.
- Focusing any field scrolls the corresponding preview content into view through the shared callback/message path; payment row N resolves row N, not the generic wrapper.
- Preview focus survives compiler-driven iframe reloads, and manual preview position is restored without overriding a newer field/tab target.
- Desktop UI and document content/compiler/save workflow remain unchanged; narrow screens remain usable without horizontal pane overflow.
- No changes to other templates, especially Residential Rental Agreement.
