# Agreement of Sale — Click-to-Scroll Auto-Scroll Implementation Plan

**Status:** Plan for review only  
**Target template:** Agreement of Sale  
**Reference template:** Residential Rental Agreement (House Rental)  
**Scope:** Wizard form focus/click → live preview scroll and highlight, tab navigation, repeated payment rows, and multi-occurrence fields.

## Phase 0 — Trace the existing House Rental mechanism

### 0.1 Trigger side

**Reference file:** `src/components/agreements/HouseRentalWizard.tsx`

House Rental passes `onFocusField={scrollToFieldInPreview}` into its question renderer. The renderer calls the callback from text, textarea, date, number, select, radio, yes/no, checkbox, and repeater controls. Several controls use both `onFocus` and `onClick`; repeater containers use parent focus.

### 0.2 Message contract

House Rental posts this message to the preview iframe:

```ts
{
  type: 'lexdraft-scroll-to',
  targetId?: string,
  targetText?: string,
  fieldKey: string,
  smooth: boolean,
  flash: boolean,
}
```

The iframe height uses a separate `{ type: 'lexdraft-iframe-height', height: number }` message.

### 0.3 Receiving side and resolution order

**Reference file:** `src/utils/HouseAgreementCompiler.ts`

The iframe script accepts only `lexdraft-scroll-to` messages from `window.parent`. It resolves a target in this order:

1. Resolve `targetId` through an element ID, `data-section`, `sec-`, or `clause-` selector.
2. Within that section, find `[data-field="fieldKey"]`.
3. Fall back to the first document-wide `[data-field="fieldKey"]`.
4. Fall back to the section itself.
5. Fall back to a case-insensitive `targetText` search across headings, clauses, preambles, party names, and draft values.

`data-field` is the primary stable selector; section IDs and text anchors are fallbacks.

### 0.4 Highlight and scroll behavior

When a target is found, House Rental clears previous `.draft-var-active` highlights, highlights every matching occurrence, and flashes a translucent blue background for about 1.2 seconds when `flash !== false`. It scrolls the containing clause/preamble when the target is outside an 80px comfort margin, positioning the target around 30% from the top of the iframe viewport. `smooth: false` is used during iframe reload restoration. The iframe also stores/restores the active target and scroll Y position in `sessionStorage`.

### 0.5 Tab-switch behavior

House Rental's tab buttons currently only update `currentTabIndex`; there is no tab-change effect that posts a preview-scroll message. Therefore the reference implementation does not currently auto-scroll merely because a tab changed.

For Agreement of Sale, tab-change scrolling will be an explicit enhancement required by this plan: after selecting a tab and allowing the iframe to render, the wizard will post a scroll message for that tab's first visible field.

### 0.6 Repeater and multi-occurrence behavior

House Rental's generic listener highlights all matching occurrences but scrolls to the first resolved occurrence.

Agreement of Sale currently sends dotted payment keys such as `paymentInstallments.1.bank`, while its iframe script truncates at the first dot and searches `data-field="paymentInstallments"`. This lands on the repeater wrapper instead of the selected payment row. It also highlights the base field rather than the specific row. This is a confirmed divergence that must be corrected.

**Phase 0 stop point:** the full reference trace and the AOS repeater divergence are documented here for review.

## Phase 1 — Confirm Agreement of Sale preview compatibility

### 1.1 Rendering approach

Agreement of Sale uses the same iframe approach:

- `src/components/agreements/AgreementOfSaleWizard.tsx`
- `iframeRef` and `srcDoc={compiledHtml}`
- `src/templates/agreement-of-sale/agreement-of-sale.html`
- `src/templates/agreement-of-sale/agreement-of-sale.kn.html`

The preview is compatible with the House Rental `postMessage` contract.

### 1.2 Existing AOS trigger coverage

The AOS `Field` renderer already receives `onFocusField={scrollToFieldInPreview}`. Regular fields trigger on focus. Payment fields trigger on focus with row-specific dotted keys. Checkbox buttons currently do not invoke the callback and need explicit focus/click wiring if they are included in tab coverage.

### 1.3 Existing AOS iframe listener

Both AOS templates already listen for `lexdraft-scroll-to`, resolve `data-field`, apply `.field-active`, and call smooth `scrollIntoView`. They also report iframe height. The listener is compatible in principle but is simpler than House Rental's content-aware implementation and does not correctly resolve dotted repeater keys.

### 1.4 Dynamic marker coverage

The AOS compiler emits `data-field` markers for execution, party, narrative, consideration, schedule, boundary, witness, and payment values. The implementation will preserve these markers and add exact row-specific markers/targets where needed. No field will rely only on rendered text.

### 1.5 Tab first-field mapping

The five tabs and proposed first preview targets are:

| Tab | First wizard field | Preview target |
|---|---|---|
| Parties | `executionDate` | first `executionDate` marker |
| Title History | first visible title-history field, normally `propertyOwnershipNarrative` or `titleAcquisitionNarrative` | first visible WHEREAS paragraph |
| Consideration & Payments | `totalSaleConsideration` | first `totalSaleConsiderationText` occurrence |
| Schedule Property | `surveyNumber` | schedule description/survey marker |
| Witnesses & Signing | `witness1Name` | first witness-name marker |

If an optional title-history section is disabled, the resolver will choose the first enabled field in tab order.

**Phase 1 stop point:** compatibility and divergence are documented here for review.

## Phase 2 — Wire Agreement of Sale

### 2.1 Reuse the established contract

Keep `type: 'lexdraft-scroll-to'` and the existing `fieldKey`, `targetId`, `targetText`, `smooth`, and `flash` fields. Do not introduce another message type. Upgrade the AOS iframe listener to the House Rental resolution/highlight behavior, with the AOS row-targeting rules below.

### 2.2 Wizard trigger coverage

Ensure every AOS interactive field calls the scroll callback: text, textarea, number, date, select, checkbox/toggle, payment method selector, and all payment inputs. Keep `lastFocusedFieldRef` so iframe reloads can restore the last target.

### 2.3 Field map and tab scrolling

Add an AOS field-to-section map using `data-field` as the primary target and section/text anchors only for generated content. Add a tab-change effect or navigation helper that updates the tab, waits for the compiled iframe DOM, then posts the first visible field with `smooth: true` and `flash: true`.

### 2.4 Repeater row targeting

Keep exact keys such as `paymentInstallments.0.amount` and `paymentInstallments.1.bank`. The iframe resolver must try the exact selector first:

```css
[data-field="paymentInstallments.1.bank"]
```

Only if the exact marker is unavailable should it fall back to the base field/wrapper. The compiler must emit exact row-specific markers on payment output spans. The selected row will be scrolled into view and its exact occurrences highlighted.

### 2.5 Multi-occurrence fields

For fields such as `executionDate`, `executionCity`, `totalSaleConsiderationText`, `advanceReceivedText`, `vendorPronoun`, and `purchaserPronoun`, scroll to the first exact occurrence and highlight every exact occurrence, matching the established House Rental pattern.

### 2.6 Preview lifecycle

After each `srcDoc` rebuild, preserve `lastFocusedFieldRef`. On iframe load, reissue the last target with `smooth: false` and `flash: false`. Retain iframe height reporting and keep preview scrolling separate from the outer wizard form scroll.

### 2.7 Implementation checks

Before Phase 3:

- run `npx tsc --noEmit`
- inspect compiled English and Kannada HTML for all AOS field markers
- confirm no House Rental file or behavior is modified

**Phase 2 stop point:** implementation and typecheck complete, then review before verification.

## Phase 3 — Verification evidence

Use real browser screenshots or recordings to confirm:

1. A field in each of the five AOS tabs scrolls to and highlights the correct preview location.
2. Switching tabs without focusing a field scrolls to that tab's first field.
3. With at least two payment rows, focusing a field in row two scrolls to row two rather than the wrapper or row one.
4. A multi-occurrence field such as `executionDate` or `totalSaleConsiderationText` scrolls to its first occurrence and highlights all exact occurrences.
5. House Rental focus, repeater, and preview scrolling remain unchanged.

Any environment limitation, such as an unavailable authenticated backend, will be reported separately from local compiler/iframe verification.

## Expected files after approval

- `src/components/agreements/AgreementOfSaleWizard.tsx`
- `src/utils/AgreementOfSaleCompiler.ts`
- `src/templates/agreement-of-sale/agreement-of-sale.html`
- `src/templates/agreement-of-sale/agreement-of-sale.kn.html`
- `tests/unit/AgreementOfSaleCompiler.test.ts` and/or a focused auto-scroll test
- optionally a shared scroll-message helper, only if it can be extracted without changing House Rental behavior

No implementation changes are made by this plan.
