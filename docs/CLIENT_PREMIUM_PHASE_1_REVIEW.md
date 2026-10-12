# Phase 1 + Overview review

Completed for review: 8 October 2026. Scope: Client tokens, shell, reusable presentation primitives, and Overview. Later page redesign phases await approval.

## Changes

- Scoped warm neutral / navy light and dark tokens to `.client-ui`. No global theme or Partner/Lawyer components were edited.
- Added Client Button, Card, StatusChip, Field, PageHeader, and EmptyState primitives.
- Added keyboard-accessible workspace search, recent-update dialog, and avatar Account / Help / Sign out menu. Removed the standalone header Sign out button.
- Added action-count badges; replaced the sidebar privacy paragraph with a Help link to its existing explanation.
- Overview now uses ink primary actions, four compact metrics, a slim no-action notice, matters before requests, assigned-team initials, a current-stage guide, and consistent dates.
- The guide highlights known current stages only; it does not infer completed historical steps. Simulation records do not establish delivery completion.
- Counts use returned authorized records. Active matters use `MatterStatus.active`; open requests use SUBMITTED / UNDER_REVIEW / NEEDS_INFORMATION. Original total-record information remains in the metric captions.

## Files in this slice

Modified:
- `src/components/client/ClientLayout.tsx`
- `src/components/client/ClientOverviewExperience.tsx`
- `src/components/client/ClientNextSteps.tsx`
- `src/pages/client/ClientDashboardPage.tsx`

Added:
- `src/components/client/client-premium.css`
- `src/components/client/ClientPrimitives.tsx`
- `src/components/client/clientFormatting.ts`
- `src/components/client/ClientChromeContext.ts`
- `src/components/client/ClientHeaderTools.tsx`
- `src/components/client/ClientStageTracker.tsx`

Existing working-tree changes from earlier work were preserved.

## Behavior boundaries

API contracts, route guards, permissions, document release rules, decision/signature/payment mutations, consent, test-mode notices, and disclosures were not changed. The existing Overview 45-second polling hook is unchanged. The shell receives that snapshot through context; search/update overlays can request the same authorized GET endpoint when no snapshot is available, without another timer. The bell counts recorded updates and explicitly does not claim unread semantics. Search uses the available snapshot, not a new server-wide search endpoint. Logout calls the existing logout function.

## Checks

- Lint completed; repository warnings remain, with no warnings from the new/modified phase components in the final log.
- Application typecheck (`tsc -p tsconfig.app.json --noEmit`) passed.
- Production build passed; Vite's large-bundle advisory remains.
- Diff whitespace check passed.
- Fixture previews at 360px / 1440px in light / dark mode recorded no JavaScript errors or horizontal overflow. Search and avatar overlays were captured. These observations do not establish production provider behavior.

Artifacts: `output/client-phase1/` contains previews, logs, and layout observations.

Next approval gate: review the visual direction before Services + Requests and the later detail, fulfillment, and authentication phases.
