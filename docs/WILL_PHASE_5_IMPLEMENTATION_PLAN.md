# Will Phase 5 Implementation Plan — App Routing

## Purpose

Connect the completed Will wizard component to the application's existing in-app navigation switch, following the same route pattern used by Gift Deed. This phase makes the view renderable when the active tab is `will_wizard`; it does not add a user-facing entry point, register a template, or connect document persistence.

## Current routing pattern

- `src/context/AppContext.tsx` defines the `NavTab` union used for active in-app views.
- `src/App.tsx` imports wizard components and switches on `activeTab` in `MainContent.renderView()`.
- Long-form wizards that own their scrolling are included in the `isSelfScrolling` list so the parent uses a fixed flex container with `overflow-hidden`.
- Gift Deed uses the `gift_deed_wizard` active-tab ID and routes to `<GiftDeedWizard />`.

Use the parallel Will ID `will_wizard` consistently across the `NavTab` type, switch case, and self-scrolling list. Do not create a URL path or browser-history route; the current application uses a typed active-tab switch.

## Scope and planned edits

1. **`src/context/AppContext.tsx`**
   - Add `'will_wizard'` to the `NavTab` union next to the other agreement wizard IDs.
   - Do not change `AppContextType` behavior or add new storage/API state.

2. **`src/App.tsx`**
   - Import `WillWizard` from `src/components/agreements/WillWizard`.
   - Add `case 'will_wizard': return <WillWizard />;` to `MainContent.renderView()` beside the other guided wizards.
   - Add `'will_wizard'` to `isSelfScrolling` so the wizard and preview own their scrolling and fit the application viewport.
   - Preserve the existing role-based default view behavior and routing of every other tab.

No other files are expected to change in this phase.

## Navigation boundary

- Phase 6 owns the Document Generator featured card, generic-grid filtering, and task-assignment template picker. Do not add any navigation controls or template list entries in this phase.
- The wizard currently has no `setActiveTab` call. Routing enables a future active-tab selection but does not make the Will discoverable from the product UI by itself.
- Do not add a Sidebar item, dashboard link, browser pathname, deep link, role bypass, or automatic entry into the Will view.
- Preserve the Phase 4 wizard's local state and live HTML preview behavior when rendered through `MainContent`.

## Implementation sequence

1. Confirm the Phase 4 component file exists and is exported as `WillWizard`.
2. Add `will_wizard` to `NavTab` in `AppContext.tsx`.
3. Add the import and render switch case in `App.tsx`.
4. Add the tab ID to the `isSelfScrolling` array, matching the other full-height wizard views.
5. Search for all active-tab unions/switch exhaustiveness sites; update only those that require the new valid value.
6. Run `npx tsc --noEmit` and report actual output.
7. Review the diff to confirm no Document Generator, task picker, template registration, backend, or unrelated wizard files changed.
8. Stop after the route is wired. Report the exact changed paths and note that user-facing entry remains Phase 6. Wait for the user's next `PROCEED` before Phase 6.

## Acceptance and stop gate

- TypeScript accepts `'will_wizard'` anywhere a `NavTab` is expected.
- The App switch returns `<WillWizard />` for `will_wizard`.
- The Will view is included in the self-scrolling layout and retains its internal scroll/preview arrangement.
- Existing routes continue to use their current cases and default behavior.
- No new UI entry, template picker option, template registration, backend call, or persistence behavior is introduced.
- `npx tsc --noEmit` passes, or the exact failure/environment constraint is reported.

## Explicit exclusions

- No Document Generator featured card or generic grid changes.
- No task-assignment picker/template filtering changes.
- No seed, organization registration, template metadata, API, server allowlist, sanitizer, or database changes.
- No save, submit, review, client approval, signing, or Vault changes.
- No direct browser URL route or sidebar/dashboard item.
- No changes to other agreement wizard routing behavior.
