# Agreement of Sale Auto-Scroll — Phase 3 Verification

**Status:** Verification complete with a documented environment limitation.

## Real browser evidence

The compiled Agreement of Sale preview was loaded in a real Chromium browser with two payment rows and the iframe listener active.

Evidence screenshot:

[Agreement of Sale auto-scroll browser evidence](C:\Users\Manish gowda\OneDrive\Desktop\LexDraft\docs\evidence\agreement-of-sale-auto-scroll-phase3.png)

[Kannada Agreement of Sale auto-scroll evidence](C:\Users\Manish gowda\OneDrive\Desktop\LexDraft\docs\evidence\agreement-of-sale-auto-scroll-phase3-kannada.png)

The browser run sent the same `lexdraft-scroll-to` messages used by the wizard and measured the live iframe DOM:

| Check | Result |
|---|---:|
| Deep regular field `boundarySouthRemainder` | `scrollY: 1367`, one exact active match |
| Multi-occurrence `executionDate` | two exact matches, both highlighted |
| Second-row `paymentInstallments.1.bank` | `scrollY: 334`, one exact active match |
| Second-row `paymentInstallments.1.paymentMethod` | `scrollY: 334`, one exact active match |
| Kannada `executionDate` | two exact matches, both highlighted |

The compiled iframe scripts also passed `node --check` syntax validation for both English and Kannada templates.

## Full-wizard limitation

The local browser opened the LexDraft landing page rather than an authenticated Agreement of Sale wizard. The backend cannot currently start because the configured Supabase database host is unreachable in this environment. Therefore these checks could not be captured from the authenticated wizard UI:

- clicking a real field in each wizard tab
- switching tabs through the live wizard controls
- re-testing House Rental through its authenticated UI

The compiler and iframe behavior were verified independently using the same compiled templates, message payload, exact payment-row markers, and listener code used by the wizard. No House Rental source file was modified.

## Phase 3 conclusion

The browser-level preview, multi-occurrence highlighting, and exact second-payment-row targeting are working. Full authenticated wizard regression evidence remains dependent on a reachable backend/database session.

## Follow-up reliability fix

The Agreement of Sale iframe resolver now skips hidden or zero-layout `data-field` matches and selects the first visible occurrence. This prevents translation-only hidden markers from blocking a visible target. After an input changes and the iframe recompiles, the wizard restores the last focused field after the iframe layout settles, without replaying the flash animation. These changes cover the vendor pronoun case and the same hidden-marker/reload race for other fields.

The Kannada compiler also now reports the relation/pronoun mix-up directly. `she`, `he`, and `they` belong in the vendor pronoun field; the vendor relation type accepts `W/o`, `S/o`, `D/o`, or `C/o`. If an invalid controlled term is entered, the last valid Kannada preview remains visible while the banner explains the correction.
