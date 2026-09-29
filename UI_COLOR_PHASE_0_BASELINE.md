# UI Color Refinement — Phase 0 Baseline

**Status: complete**  
**Scope: restore and diagnose only. No UI recoloring was performed in this phase.**

## Baseline verification

- `git diff --exit-code -- src` returns success: there are no unstaged textual changes under `src`.
- `git diff --cached --exit-code -- src` returns success: there are no staged changes under `src`.
- `git status --short` still reports 29 source paths as modified. Git also reports LF-to-CRLF normalization for those files. Treat the empty normalized diffs as the source-content check; do not use a broad restore to clear the status. The prior palette implementation was restored from `HEAD` before this audit.
- `src/index.css` still has its original Seline tokens and existing Tailwind mappings. It has no global mapping of every color family to the four new swatches.
- `src/App.tsx` retains the existing light/dark theme selection. `src/context/AppContext.tsx` continues to persist the selected preference under `lexdraft_theme`; Phase 0 makes no default or persistence change.
- Existing view geometry, labels, placeholders, and component dimensions were not edited in this phase.

## Reference palette

The supplied swatch image labels exactly four colors:

| Name | Hex | Intended use to refine in later phases |
| --- | --- | --- |
| Sand | `#E5E1DD` | Brand neutral and light surfaces |
| Teal | `#407E8C` | Brand accent |
| Gold | `#A58D66` | Restrained brand accent |
| Navy | `#083A4F` | Brand dark and high-contrast text/surface |

The dark frame around the swatches is not a labeled color. It is not added as a fifth brand token by inference.

## Contrast findings

Ratios below use the exact opaque swatch values and standard WCAG relative luminance calculation. Actual UI pairings must be recalculated after opacity, tinting, overlays, and hover/focus states are applied.

| Foreground on background | Contrast | Phase 0 finding |
| --- | ---: | --- |
| Navy on Sand | 9.34:1 | Passes normal text |
| `#0A0B0D` on Sand | 15.14:1 | Passes normal text |
| `#0A0B0D` on Gold | 6.19:1 | Passes normal text |
| Teal on Sand | 3.52:1 | Large text/non-text accent only |
| Gold on Sand | 2.45:1 | Fails normal text and meaningful small icons |
| Gold on Teal | 1.44:1 | Fails |
| Navy on Teal | 2.65:1 | Fails normal text and meaningful small icons |

Use at least 4.5:1 for normal text, 3:1 for large text, and 3:1 for meaningful non-text controls/focus indicators. This is why the prior screenshot's low-contrast gold labels and icons on pale cards cannot be retained as a color pairing.

## Regression diagnosis

The failed partner dashboard screenshot (`codex-clipboard-62a39936-234d-4d77-8522-cd3cf69eafb6.png`) is the regression reference. Its visible failures are:

- Navy fills nearly the whole content canvas, changing the page's surface hierarchy.
- Gold is used for small labels, helper text, counters, and icons on Sand, so those details lose contrast.
- Sand card surfaces against the large Navy canvas make the page feel inverted and visually disconnected from the existing interface.
- Teal and Navy accents are used on pairings that do not meet normal-text contrast.
- Status and navigation cues lose clarity when unrelated colors are replaced by nearest swatch matches.

Root cause: the previous pass replaced broad Tailwind color families and hardcoded colors based on numerical proximity to the swatches, instead of preserving the meaning of each color role. Later phases must assign colors by semantic role and actual foreground/background pairing.

## Screen references and coverage

`audit_screenshots_v3/` contains 26 existing captures. They include landing and authentication states, partner dashboard, lawyer workbench, document generator, document vault, template studio, kanban, activity log, analytics, settings, notifications, user menu, and lawyer dashboard/error states. Use these as layout references; they do not cover every route or every interaction state.

The app has 22 tab-routed views in `src/App.tsx`, plus `LandingPage` and three standalone flows: `AcceptInvitationPage`, `ResetPasswordPage`, and `SigningPage`. Those 26 total views are the scope baseline. Route-to-component mapping and ownership are in the revised [implementation plan](UI_COLOR_REFINEMENT_IMPLEMENTATION_PLAN.md), under **Scope inventory**.

## Active source owners

- **Global shell and theme:** `src/App.tsx`, `src/index.css`, `src/context/AppContext.tsx`.
- **Shared navigation and controls:** `src/components/common/` (Header, Sidebar, PageHeader, StatCard, CommandPalette, Toast, NumericInput, CreateClientModal).
- **Dashboards and workbench:** `src/components/dashboard/`, `src/components/workflow/LawyerWorkbench.tsx`.
- **Documents and delivery:** `src/components/documents/`, `src/components/generation/`, `src/components/delivery/`.
- **Templates:** `src/components/templates/`.
- **Editor and signing controls:** `src/components/editor/`, `src/components/signatures/`, `src/pages/SigningPage.tsx`.
- **Workflow, activity, analytics, settings:** `src/components/workflow/WorkflowKanban.tsx`, `src/components/activity/`, `src/components/analytics/`, `src/components/settings/`.
- **Nine agreement wizards:** `src/components/agreements/`.
- **Entry and account flows:** `src/components/auth/LandingPage.tsx`, `src/pages/AcceptInvitationPage.tsx`, `src/pages/ResetPasswordPage.tsx`.
- **Generated legal-document output:** `src/templates/`, agreement compilers/configuration under `src/utils/` and `src/config/agreements/`. Preserve legal paper/ink formatting while later phases audit surrounding app chrome.

`src/App.css` is not imported by the current app entry path, so it is not an active owner unless a later route starts importing it.

## Phase 0 gate

**Passed:** source content under `src` has no staged or unstaged textual diff against the current baseline; the known bad screenshot, exact swatches, contrast constraints, current theme behavior, screenshot coverage, and active source owners are recorded. Phase 1 can begin from this baseline.

## Phase 0 verification run

The preceding restore pass ran `npm run build` successfully. It reported Vite's large-chunk warning. Phase 0 introduces no application source changes, so no additional build was needed for this baseline record.
