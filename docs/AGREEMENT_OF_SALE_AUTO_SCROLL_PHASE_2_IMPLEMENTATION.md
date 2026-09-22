# Agreement of Sale Auto-Scroll — Phase 2 Implementation Report

**Status:** Phase 2 implementation complete; Phase 3 browser verification pending.

## Implemented

- Added focus/click scroll triggers for Agreement of Sale text, date, number, textarea, checkbox, payment mode, and payment-row controls.
- Added tab-change scrolling to the first meaningful preview field for all five Agreement of Sale tabs.
- Preserved the existing `lexdraft-scroll-to` contract and `lastFocusedFieldRef` iframe reload behavior.
- Added exact payment-row `data-field` markers, including amount, amount-in-words, instrument number, date, bank, and payment method.
- Upgraded the English and Kannada iframe listeners to resolve exact dotted repeater keys first, then fall back to the generic repeater wrapper.
- Added target section/text fallback handling, occurrence highlighting, flash behavior, comfort-margin scrolling, and smooth/immediate scroll flags.
- Left House Rental files and behavior unchanged.

## Verification completed

- `npx tsc --noEmit` passed.
- Focused Agreement of Sale compiler and persistence tests passed: **10/10**.
- Extracted English and Kannada iframe scripts passed `node --check` syntax validation.
- Compiler regression coverage confirms exact markers such as `paymentInstallments.1.bank` are emitted.

## Phase 3 still required

Real browser evidence is still required for:

1. One focused field in each AOS tab.
2. Tab-only switching scroll behavior.
3. Second payment-row targeting.
4. Multi-occurrence highlighting.
5. House Rental regression behavior.

No Phase 3 claim is made until those browser checks are captured.
