# Agreement of Sale Auto-Scroll — Phase 0 Trace Report

**Target:** Agreement of Sale  
**Reference:** Residential Rental Agreement / House Rental  
**Status:** Phase 0 complete; implementation intentionally not started.

## 1. House Rental trigger side

In `src/components/agreements/HouseRentalWizard.tsx`:

- `QuestionRenderer` receives `onFocusField` at the question renderer definition.
- Text, textarea, date, number, and select controls call the callback on focus; text-like controls also call it on click.
- Radio controls call it on focus.
- Yes/no and yes/no-with-don't-know controls wrap their controls with focus/click handlers.
- Checkbox controls call it from the label/input focus path.
- Repeater fields call it from their container focus path.
- The wizard passes `onFocusField={scrollToFieldInPreview}` at line 1095.
- The callback is defined at lines 723–725 and remembers `lastFocusedFieldRef`.

The callback sends the preview message at line 801.

## 2. House Rental message contract

The message posted by `scrollToFieldInPreview` is:

```ts
{
  type: 'lexdraft-scroll-to',
  targetId: target?.targetId,
  targetText: target?.targetText,
  fieldKey,
  smooth,
  flash,
}
```

The field map supplies section IDs/text anchors for ordinary fields, and custom variables use their configured insertion target. The iframe height message is `{ type: 'lexdraft-iframe-height', height }`.

## 3. House Rental receiving side

The listener is emitted by `src/utils/HouseAgreementCompiler.ts` in the compiled iframe HTML:

- `scrollToTarget(targetId, targetText, fieldKey, smooth, flash)` starts at line 1177.
- If a `targetId` is present, the listener resolves element ID, `data-section`, `sec-`, and `clause-` forms.
- It then searches inside that section for `[data-field="fieldKey"]`.
- It falls back to the first document-wide `[data-field="fieldKey"]`.
- It then falls back to the section itself and finally a case-insensitive `targetText` search.
- The `message` listener starts at line 1300 and accepts `lexdraft-scroll-to` from the parent window.

The primary selector is `data-field`; section IDs and text anchors are fallbacks.

## 4. Highlight and scrolling behavior

House Rental:

- Clears previous `.draft-var-active` classes at lines 1210–1213.
- Highlights every matching occurrence at lines 1217–1223.
- Flashes the target for approximately 1.2 seconds.
- Uses an 80px comfort margin and scrolls the target toward 30% of the iframe viewport at lines 1264–1269.
- Uses the `smooth` flag to select smooth versus immediate scroll.
- Saves/restores active target and preview scroll position using iframe `sessionStorage`.
- On iframe reload, the wizard reissues the last target with `smooth: false`, `flash: false` at lines 1270–1271.

## 5. Tab-switch behavior

House Rental tab buttons update `currentTabIndex` at line 969. There is no tab-change effect that posts a preview scroll message. Tab switching therefore does not independently scroll the preview in the reference implementation.

The Agreement of Sale requirement for tab-switch scrolling is an explicit new behavior and will be handled in Phase 2 after review.

## 6. House Rental repeaters and multi-occurrence fields

House Rental resolves and scrolls to the first matching occurrence, while highlighting all matching occurrences for the field key. It does not use a row-specific repeater index in the shared listener.

## 7. Agreement of Sale comparison

In `src/components/agreements/AgreementOfSaleWizard.tsx`:

- The preview is an iframe using `srcDoc={compiledHtml}` at line 579.
- `scrollToFieldInPreview` is defined at lines 383–385 and sends the same `lexdraft-scroll-to` message with `fieldKey`, `smooth: true`, and `flash: true`.
- Regular fields pass `onFocusField` from the `Field` renderer at lines 548 and 557.
- Payment inputs emit dotted keys such as `paymentInstallments.0.amount`, `paymentInstallments.1.bank`, and `paymentInstallments.1.date` at lines 174–201.
- The last focused field is preserved and replayed on iframe load at line 579.
- Tab navigation updates `currentTabIndex` at lines 418, 425, 429, and 437, but does not post a preview scroll.

In `src/templates/agreement-of-sale/agreement-of-sale.html` and the Kannada counterpart:

- Dynamic values use `data-field` markers.
- The iframe reports height using `lexdraft-iframe-height`.
- The listener receives `lexdraft-scroll-to` and applies `.field-active`.
- It currently truncates dotted keys at the first dot, so a payment-row focus resolves to the generic `paymentInstallments` wrapper instead of the selected row.

## Phase 0 conclusion

The Agreement of Sale preview uses the compatible iframe/message architecture, but two implementation gaps are confirmed:

1. Tab changes do not independently scroll the preview.
2. Dotted payment-row keys are reduced to the generic repeater wrapper, so later payment rows cannot be targeted precisely.

Phase 0 is complete. No implementation files were changed during this trace. Phase 1 review is required before wiring changes.
