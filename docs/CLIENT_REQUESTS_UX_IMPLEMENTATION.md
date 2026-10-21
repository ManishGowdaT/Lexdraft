# Client Requests UX improvement

Scope: Partner Client Requests workspace (`/partner/client-requests`), catalogue manager and partner intake builder. The separate client account's My Requests page is unchanged.

## Findings and implementation

- Previously every request displayed contact details, submitted answers, review controls and permissions inline. Replaced this with compact searchable/filterable rows and a focused modal drawer per request.
- Catalogue management was below the entire inbox. Added top-level inbox/catalogue navigation and separate listing/intake configuration views. Hidden views remain mounted after first access so unsaved selections and listing edits survive switching.
- Added a full-height responsive drawer with a persistent close control, keyboard focus containment, Escape handling, background interaction blocking and focus restoration. Mutations prevent closing while busy. Request actions stay near the top and remain sticky during answer review.
- Retained all original response, decline, revision-review, self/lawyer assignment, permission and invitation controls and handlers. Errors and success feedback appear inside the active drawer rather than behind it.
- Intake lists use side-by-side panels on desktop and available/selected navigation on smaller screens. Bounded lists and sticky save/publish controls reduce page scrolling. Existing dependencies, ordering, validation, preview and publication requirements are unchanged.
- Preserved LexDraft's shared colors, borders, dark styles and responsive shell. Added explicit accessible names and visible focus indicators.

## Verification

Frontend TypeScript, scoped lint, whitespace checks and nine-agreement source parity passed. Browser tests use mocked APIs only and do not start the backend, migrate a database or modify customer data.

Responsive browser coverage: desktop 1440×1000, tablet 820×1180 and mobile 390×844. Checks cover search/filter empty states, drawer keyboard focus/Escape/restoration, horizontal overflow, assignment validation and duplicate prevention, saved-action/refresh failure distinction, forbidden access clearing data, catalogue read-only/removal confirmation, retained unsaved intake changes across navigation, mobile field panel switching and response/decline forms. Screenshots were inspected for desktop, tablet and mobile layouts.

Run with a frontend-only Vite server on 127.0.0.1:5174:

```powershell
npx playwright test --config=playwright.requests-ui.config.ts
```

Set `REQUESTS_UI_CHROMIUM_PATH` if the local Chromium path differs. This verification does not claim live backend or full browser/assistive-technology compatibility. No backend, database, business-rule or client intake form schema changes were made.
