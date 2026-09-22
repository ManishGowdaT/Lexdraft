# Agreement of Sale Auto-Scroll — Phase 1 Compatibility Report

**Target:** Agreement of Sale  
**Status:** Phase 1 complete; Phase 2 implementation not started.

## Preview architecture

The Agreement of Sale wizard uses the same preview architecture as House Rental:

- `src/components/agreements/AgreementOfSaleWizard.tsx` renders `iframeRef` with `srcDoc={compiledHtml}`.
- `scrollToFieldInPreview` posts the existing `lexdraft-scroll-to` message.
- The iframe sends `lexdraft-iframe-height` back to the wizard.
- Both English and Kannada templates contain an iframe message listener and `data-field` markers.

This is a confirmed match. A second preview architecture is not required.

## Marker audit

The real template audit was run against:

- `src/templates/agreement-of-sale/agreement-of-sale.html`
- `src/templates/agreement-of-sale/agreement-of-sale.kn.html`

The command found **30 unique static `data-field` keys in each file**. The English and Kannada key sets have no differences. The shared keys cover execution, parties, consideration, schedule, boundaries, and witnesses.

The compiler additionally emits row-specific payment keys at runtime, for example:

- `paymentInstallments.0.amountInWords`
- `paymentInstallments.1.instrumentNumber`
- `paymentInstallments.1.bank`

Those runtime repeater markers are not present in the static template until payment rows are compiled.

## Confirmed gaps before Phase 2

1. The AOS field renderer forwards ordinary field focus to the scroll callback, but payment mode selectors and checkbox/toggle buttons do not consistently emit a focus message.
2. AOS tab navigation changes `currentTabIndex` but does not post a preview-scroll message. Tab-switch scrolling must be added as a new AOS behavior.
3. The AOS iframe listener truncates dotted keys at the first period. A second payment row therefore resolves to the generic `paymentInstallments` wrapper instead of the exact row field.
4. The AOS listener currently performs simple first-match scrolling. It should be aligned with the House Rental resolution order and occurrence highlighting while preserving AOS behavior.

## Phase 1 conclusion

Agreement of Sale is compatible with the established House Rental iframe/message mechanism, and the English/Kannada static templates have matching field markers. Phase 2 can wire the shared contract, tab-first-field behavior, exact payment-row targeting, and multi-occurrence highlighting.

No implementation code was changed during Phase 1.
