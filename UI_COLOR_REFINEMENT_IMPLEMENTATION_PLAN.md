# LexDraft UI Color Refinement — Revised Implementation Plan

## Current status

**Implementation status: color migration completed; authenticated visual coverage remains limited by the local API.** Phases 0–4 are complete. Phase 5 completed the production build, token-pair scan, and public-page visual review. The local authentication API at `127.0.0.1:5001` was not listening. The server environment points to a remote Supabase database, so I did not start it for visual review. Authenticated dashboard, role, and tab-route screenshots therefore could not be captured.

The reference image is a **palette sample**, not a page layout. Its labelled colors are Sand `#E5E1DD`, Teal `#407E8C`, Gold `#A58D66`, and Navy `#083A4F`. The dark area around the swatches is presentation background, not a fifth labelled brand color. The migration changes UI colors only; it preserves dimensions, fonts, layout, radii, labels, and placeholders.

## What failed in the previous implementation

The previous pass assigned all Tailwind shades and hardcoded colors to whichever reference swatch was numerically closest. This destroyed color roles: muted text became Gold, light borders and card surfaces collapsed to Sand, status colors lost their meanings, and Navy was used as a large page canvas. The supplied dashboard screenshot shows the resulting unreadable metadata, weak sidebar icons, and cards without visual hierarchy.

Measured contrast for the exact reference swatches explains the failure:

| Foreground / background | Ratio | Rule |
| --- | ---: | --- |
| Navy on Sand, or Sand on Navy | 9.34:1 | Safe for normal text |
| Near-black `#0A0B0D` on Sand | 15.14:1 | Safe for normal text |
| Near-black on Gold | 6.19:1 | Safe for normal text |
| Teal on Sand, or Sand on Teal | 3.52:1 | Large text or non-text accent only |
| Gold on Sand | 2.45:1 | Never for normal text or critical icons |
| Gold on Teal | 1.44:1 | Do not pair |
| Navy on Teal | 2.65:1 | Do not use for normal text |

Text must reach at least 4.5:1 for normal size, 3:1 for large text. Focus indicators and meaningful non-text controls must reach at least 3:1 against adjacent colors. Check final computed colors, including opacity and hover states.

## Color system to implement

Use the four exact swatches for recognizable brand color. Create only neutral tints and shades derived from Sand or Navy for elevation, borders, and dark surfaces. Do not remap Tailwind's existing `slate`, `blue`, `rose`, or other full color families.

| UI role | Light theme | Dark theme |
| --- | --- | --- |
| Page canvas | Sand `#E5E1DD` or a subtle Sand tint | Existing dark neutral, adjusted toward Navy if needed |
| Cards, dialogs, inputs | A lighter neutral derived from Sand; clear edge against canvas | Deep Navy-derived surface with a visible edge |
| Primary text | Navy `#083A4F` | Sand `#E5E1DD` |
| Secondary text | A verified darker Navy neutral | A verified lighter Sand neutral |
| Primary button | Navy fill with Sand text | Sand fill with Navy text |
| Secondary button | Sand-derived surface with Navy text and border | Dark surface with Sand text and border |
| Selected navigation / focus | Teal used in an outline, edge, or tint with Navy/Sand text chosen by contrast | Teal or Sand indicator with Sand text |
| Gold | Restrained accent, border, icon, or Gold fill with near-black text | Same role; no small Gold text on Navy |
| Status | Semantic icon and label plus palette treatment; each state remains distinguishable | Same semantic distinction at dark contrast |

Keep the existing light/dark toggle and saved theme preference. Do not force a different default. Do not use Navy as a full light-theme content background. Gold must never become the default muted text color. Teal can be a substantial decorative surface, but text on exact Teal must use a separately verified treatment.

Implement named semantic tokens, such as `--ui-canvas`, `--ui-surface`, `--ui-text`, `--ui-text-muted`, `--ui-border`, `--ui-primary`, `--ui-primary-text`, `--ui-focus`, and status tokens. If Tailwind aliases are needed, map them to differently named source variables with `@theme inline`; avoid self-referential custom properties. Retain temporary legacy aliases only where a component still uses them.

## Scope inventory

The app has 22 tab-routed views in `src/App.tsx`, a landing page, and three standalone pages. The central stylesheet is `src/index.css`. `src/App.css` is not imported by the app and is outside the active UI path. The active source contains about 680 explicit hex references and 3,200 Tailwind color-utility references, so every use must be classified by **role**, not replaced by color name alone.

| Area | Views and source owners | Color states to inspect |
| --- | --- | --- |
| Shell | `src/App.tsx`; `src/components/common/Header.tsx`, `Sidebar.tsx`, `PageHeader.tsx` | App canvas, search, role switch, theme toggle, navigation, counters, menus, notifications |
| Shared controls | `src/components/common/`; signature and editor controls | Buttons, inputs, tooltips, modal overlays, toasts, badges, focus, disabled, validation |
| Dashboards | `BossDashboard.tsx`, `EmployeeDashboard.tsx`, `LawyerWorkbench.tsx` | Summary cards, metrics, review lists, team directory, audit feed, action links |
| Documents | `DocumentGenerator.tsx`, `PdfTemplateGenerator.tsx`, `DocumentsList.tsx`, `PaymentsDeliveryPage.tsx` | Template cards, tables, filters, PDF preview chrome, payment/delivery states |
| Templates | `TemplateStudio.tsx`, `TemplatePartnerReview.tsx`, manual PDF/DOCX creators | Library tabs, upload controls, field overlays, approval/rejection states |
| Editor | `LegalDocumentEditor.tsx`, floating toolbar and three editor modals | Toolbar, highlights, comments, version history, previews, selected text |
| Workflow and administration | `WorkflowKanban.tsx`, `ActivityLogView.tsx`, `AnalyticsView.tsx`, `SettingsView.tsx` | Cards, columns, charts, logs, filters, settings forms, access-denied states |
| Agreement wizards | House Rental, Agreement of Sale, Release Deed, Gift Deed, Mortgage Deed, Trust Deed, Will, Lease Agreement, Special Power of Attorney | Every step, fields, progress, validation, review, live preview, save/submit actions |
| Entry and external flows | `LandingPage.tsx`, `AcceptInvitationPage.tsx`, `ResetPasswordPage.tsx`, `SigningPage.tsx` | Landing sections, login modal, forms, invitation/reset results, e-sign status |

Print and generated legal-document HTML in `src/templates/`, `src/utils/*Compiler.ts`, and related agreement configuration has document-formatting colors. Keep conventional document paper/ink where required; scope the brand recolor to surrounding application controls and previews.

## Phased execution

### Phase 0 — Restore and diagnose (complete)

- Remove the broad palette override and direct color substitutions from the prior pass. Confirm `git diff -- src` has no content changes.
- Use the supplied failed dashboard screenshot as the regression example and existing `audit_screenshots_v3/` captures as layout references.
- Record the exact contrast failures and the list of active UI source owners above.

**Gate:** The starting UI source matches its pre-migration state; the new work starts from a known baseline. Evidence, current Git line-ending status, screenshot coverage, source owners, and contrast findings are recorded in [UI_COLOR_PHASE_0_BASELINE.md](UI_COLOR_PHASE_0_BASELINE.md).

### Phase 1 — Full color audit (complete)

- Inventory each visible color in the four theme/surface categories: canvas/surface, foreground/icon, interactive/selected, and semantic status.
- For every routed view and shared component, classify each hex, RGB, inline style, Tailwind class, and CSS variable by role. Include hover, focus, disabled, empty, loading, and error states.
- Flag theme-specific styles and embedded CSS in `LandingPage.tsx` and `SigningPage.tsx`. Identify export-only document colors separately.
- Produce a short route/state checklist and representative baseline captures before editing.

**Gate:** Each scanned color occurrence has a source owner and inferred role; preview chrome, inactive styles, and generated-document formatting are identified separately. No broad family replacement is planned. See [UI_COLOR_PHASE_1_AUDIT.md](UI_COLOR_PHASE_1_AUDIT.md) and the line-level [UI_COLOR_OCCURRENCES.csv](UI_COLOR_OCCURRENCES.csv).

### Phase 2 — Tokens and approved pairings (complete)

- Add the four exact swatches and semantic light/dark tokens in `src/index.css`.
- Define neutral elevation and border colors as Sand/Navy derivatives. Calculate contrast on the final rendered composites.
- Define status recipes with icon, text label, surface, and border. Keep destructive/error states recognizable without relying on color alone.
- Keep existing theme persistence and default behavior.

**Gate:** The token sheet has documented values and all foreground/background pairings meet the contrast rules above.

### Phase 3 — Shared shell and controls (source migration complete)

- Recolor `App.tsx`, Header, Sidebar, PageHeader, buttons, inputs, cards, stat cards, command palette, notifications, toasts, and common modals.
- Check the partner dashboard and employee dashboard at desktop and mobile widths after each shared change.
- Inspect every header and sidebar label, badge, icon, counter, and action for visibility on its actual surface.

**Gate:** Shell screenshots retain the original geometry and have no missing or low-contrast text/icons.

### Phase 4 — Feature routes in small batches (source migration complete)

1. Dashboards, lawyer workbench, workflow board, activity, analytics, settings.
2. Document generator, document vault, template studio and review, payments/delivery, manual template creators.
3. Document editor, its toolbars/modals, signature components, and signing flow.
4. All nine agreement wizards, step by step.
5. Landing, login, invitation, and password reset flows.

Edit only color declarations and color utility classes in the owning component. Inspect the rendered route after each batch before continuing. Preserve the current status wording, counts, placeholders, forms, layout, and document templates.

**Gate for each batch:** Every page and visible interaction state in that batch has a screenshot and a contrast check; no accidental new hue or lost status distinction appears.

### Phase 5 — Visual and interaction review (partially verified)

- Review all 22 tab views plus landing, invitation, reset, and signing pages in both themes and both partner/associate roles where applicable.
- Inspect 1440×900 desktop and 390×844 mobile views. Check selected navigation, hover, keyboard focus, pressed, disabled, validation, success, warning, error, empty, loading, modal, dropdown, and notification states.
- Compare before/after geometry using element bounding boxes or screenshot overlays. Any change to dimensions, typography, spacing, radius, labels, or placeholders is a regression.
- Run the production build and typecheck after the visual corrections. Use existing checks where they verify real behavior; add no tests that merely mirror color assignments.

**Final gate:** No inaccessible text, disappearing icons, unreadable data, broken theme state, or color-only status cue remains. All UI surfaces follow the role matrix; exported legal documents retain their required formatting.

## Completion evidence

### Implementation

- Added semantic light/dark UI tokens in `src/index.css` and migrated app colors by role across the shell, shared controls, dashboards, documents, templates, editor, signatures, agreement wizards, and account flows. The source diff covers 48 application files.
- Preserved PDF/legal-document page colors, print rules, generated legal-document formatting, and signature ink. Recoloring applies to app chrome, status treatments, and previews around those document areas.
- Preserved existing geometry, spacing, font sizes, wording, counts, labels, placeholders, forms, and theme preference behavior. Color utilities and inline color declarations were the migration scope.
- The pre-change occurrence export is preserved in [UI_COLOR_OCCURRENCES_PHASE_1_BASELINE.csv](UI_COLOR_OCCURRENCES_PHASE_1_BASELINE.csv). The regenerated current inventory is [UI_COLOR_OCCURRENCES.csv](UI_COLOR_OCCURRENCES.csv): 1,098 color-related source references across 96 scanned files, with no manual role-check flags.

### Final token values

| UI role | Light theme | Dark theme |
| --- | --- | --- |
| Brand palette | Sand `#E5E1DD`, Teal `#407E8C`, Gold `#A58D66`, Navy `#083A4F` | Same exact four swatches |
| Canvas | Sand `#E5E1DD` | Navy-derived `#062D3D` |
| Raised surface | `#FAF8F5` | Navy `#083A4F` / raised `#0D465A` |
| Primary text | Navy `#083A4F` | Sand `#E5E1DD` |
| Muted text | `#3B6576` | `#96B2B8` |
| Primary button | Navy with Sand text | Sand with Navy text |
| Focus | Teal `#407E8C` | Sand/Teal tint `#8AAAB1` |
| Selected surface | Sand/Teal tint `#D3E1E1` | Navy/Teal tint `#164B5C` |

Gold remains an accent and warning hue; it is not used as small muted text. Statuses retain distinct labels/icons and use verified foreground/surface recipes. Dark overlays use a separate dark scrim.

### Contrast checks

| Pair | Ratio | Result |
| --- | ---: | --- |
| Navy on Sand / Sand on Navy | 9.34:1 | Passes normal text |
| Light muted `#3B6576` on Sand | 4.88:1 | Passes normal text |
| Teal focus on Sand | 3.52:1 | Passes non-text focus threshold |
| Success `#204F58` on `#D5E2DE` | 6.79:1 | Passes normal text |
| Warning `#4C3C26` on `#EEE5D7` | 8.49:1 | Passes normal text |
| Dark muted `#B5C8CB` on raised `#0D465A` | 5.92:1 | Passes normal text |
| Dark focus `#8AAAB1` on canvas `#062D3D` | 5.84:1 | Passes non-text focus threshold |

### Visual and build review

- Rendered and inspected the landing page and sign-in dialog in light and dark themes in the local browser at its available 920×600 viewport.
- Rendered invitation-invalid and password-reset-invalid states in both themes. The API-backed response displayed `Failed to fetch`, confirming the local backend is unavailable.
- Attempted the partner sign-in with the local seeded demo account and kept “Save password & credentials” unchecked. The API endpoint at `127.0.0.1:5001` did not respond, and the server environment points to remote Supabase. I did not start it; the 22 authenticated tab views and partner/associate states could not be opened for screenshot review. `SigningPage.tsx` is included in the source migration but is not dispatched by the active `src/App.tsx` app shell.
- `npm run build` passed (`tsc -b` and Vite production build; 1,889 modules transformed). Vite reports the existing large JavaScript chunk warning (about 2.15 MB); there were no build errors.

**Verification limit:** source recoloring is implemented across the listed views, but Phase 5's per-route screenshot gate remains incomplete until the local API is available. Do not infer authenticated visual coverage from the public-page screenshots.
