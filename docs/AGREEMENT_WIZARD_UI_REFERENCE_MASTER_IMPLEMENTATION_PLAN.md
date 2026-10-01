# Master Implementation Plan: Match the Residential Rental Agreement Wizard UI

## Purpose and rollout rule

Use the existing **Residential Rental Agreement** wizard as the visual and layout reference whenever a user names another agreement template. Apply this plan to the named template only, one template at a time. Do not batch changes across templates that the user has not named.

The goal is to align form and preview space, step navigation, progress, input sizing, spacing, and preview framing with the reference while preserving the selected template’s field set, legal text, validation, compiler, save workflow, and template-specific interactions.

## Reference layout measurements

The reference wizard fills the space remaining after the application shell/navigation and uses a two-panel desktop layout:

| Element | Reference behavior |
|---|---|
| Wizard shell | Fills available height; flex column; clips outer overflow so header/nav stay fixed while content panes scroll. |
| Form pane with preview visible | Fixed width: `480px` base, `540px` at `lg`, `580px` at `xl`; does not shrink. |
| Form pane without preview | Centered, full available width, capped around `max-w-3xl`. |
| Preview pane | Uses remaining horizontal space; desktop minimum width `500px`; separate header and independent scrolling paper area. |
| Paper sheet | Centered in a neutral gray desk area; white page, border, subtle shadow, max width around `850px`. |
| Form inner padding | `32px` horizontal and vertical (`px-8 py-8`). |
| Field groups | Clear heading and bottom divider; group spacing around `32px`; fields spaced around `20px`. |
| Controls | Full available form width, compact padding, consistent border/radius/focus treatment, readable `14px` text. |
| Step navigation | Fixed top tab row with horizontal overflow; active blue tab, completed green indicator, thin completion bar. |
| Step progress | “Step n of m”, percentage complete, segmented progress blocks, then current step heading. |
| Preview header | Separate fixed header with “Live Agreement Preview”, auto-scroll synchronization status, and real-time/translation status. |

These widths are reference values. Keep the same form/preview balance on ordinary desktop screens. If a target’s surrounding app shell or viewport differs, preserve the visual proportions and ensure both panes remain usable.

## Visual language to reproduce

- Use the reference’s warm off-white header (`#F7F5F2`), white form surface, charcoal text, blue accent (`#2563eb`), light gray borders, and slate text hierarchy. Support dark mode with the target’s existing theme mechanism.
- Keep the utility header compact. Put template identity and applicable template/version/language controls on the left; preview toggle and exit/back action on the right.
- Put the horizontal step tabs directly under the utility header. Keep them on one line with horizontal scrolling when needed.
- Keep the slim completion bar below the tabs. In the form pane, show step count, percentage, segmented progress, and current step title.
- Break the form into labeled groups with a divider. Keep question labels, required indicators, help text, FAQ/help entry points, and validation messages visually consistent.
- Make ordinary inputs, selects, date controls, and text areas fill the content width. Use consistent control height, padding, border, corner radius, and focus ring. Template-specific control semantics remain unchanged.
- Give the preview its own header and scroll area. Center the document sheet in a neutral desk background; do not stretch the page content to fill the pane width beyond its established paper maximum.
- Keep footer/navigation actions in the form pane and visually consistent with the reference’s compact Back and prominent Continue actions.

## Responsive behavior

- On large screens, use the reference side-by-side composition and fixed form widths. The preview takes the remaining space.
- Preserve independent form and preview scrolling. The outer wizard shell should not become a third competing scroll container.
- On small screens, avoid forcing the desktop `500px` preview minimum into the viewport. Use the target’s existing preview toggle or a reference-like Form/Preview switch, show one pane at a time, and let each pane use the available width.
- Keep tab navigation horizontally scrollable and controls full width at every breakpoint.
- When preview is hidden, center the form and cap its width; when preview is shown on mobile, the preview must occupy the available width and remain scrollable.
- Respect safe viewport height and existing parent layout constraints. Avoid fixed document heights that cause clipping or nested scroll traps.

## Implementation approach

1. Inspect only the named target’s wizard component, field renderer, step/config model, preview container, theme handling, and focused tests. Record its current pane widths, scroll owners, component boundaries, and mobile behavior.
2. Map existing target UI structure to the reference: utility header, horizontal step tabs, progress bar, form pane, group/field rhythm, preview header, document desk, page sheet, and action footer.
3. Prefer existing shared layout/field components or style tokens if the target already uses them. Otherwise make the smallest template-local component/class changes necessary to match the measured reference.
4. Set the desktop form pane to the reference width tiers (`480px`, `540px` at `lg`, `580px` at `xl`) when the preview is visible. Let the preview flex into the remaining width with a desktop minimum near `500px`. Use a mobile one-pane toggle/stack that avoids horizontal overflow.
5. Normalize form typography, field width, spacing, headings, required/error/help states, tab styling, progress, and action placement. Keep specialized grids and repeaters usable; only align their outer spacing and control appearance.
6. Preserve the target’s state model, field IDs, field order, input types, default values, legal document content, validation rules, compiler/export path, save/review workflow, and feature-specific controls. Do not perform unrelated refactors.
7. Preserve template/preview synchronization and auto-scroll if already implemented. Verify focus and navigation still target the same document field and that preview scroll position is not reset by layout changes.
8. Restrict shared-component edits to genuine common UI infrastructure and confirm their impact. Do not modify another agreement template as a side effect.

## Likely affected files (confirm per selected template)

- `src/components/agreements/<NamedTemplate>Wizard.tsx` — primary shell, form/preview split, header/navigation/progress, responsive pane behavior.
- `src/components/agreements/<NamedTemplate>...` field renderer or local subcomponents — control sizing, label/help/error spacing, only if separate from the wizard.
- `src/config/agreements/<named-template>Config.ts` — only if layout uses step/group metadata already defined there; do not change field semantics.
- Existing shared UI primitives or theme tokens — only when they are truly shared and the change is intentionally safe across consumers.
- Focused wizard render/layout tests, with additions limited to the selected template.

## Tests and verification

### Layout and visual checks

- Render the selected template with preview visible at base, `lg`, and `xl` desktop sizes; confirm form widths match the reference tiers and the preview uses the remaining space.
- Confirm the document sheet stays centered, capped to its paper width, and scrolls inside the preview desk.
- Check the no-preview form width cap and responsive mobile Form/Preview behavior.
- Check long tabs and long field groups for horizontal overflow, clipping, and accessible scrolling.
- Compare header, progress, group/field spacing, controls, required/error/help states, and buttons against the Residential Rental Agreement reference.

### Functional regression checks

- Confirm every existing field renders once, keeps its original type/value, and updates the same state path.
- Confirm tab selection, Back/Continue, validation, repeaters, conditional fields, and final save/review actions still work.
- Confirm preview/form synchronization, field auto-scroll, manual preview scrolling, and preview refresh position remain intact.
- Confirm dark mode and any target-specific language/version/translation controls remain available.
- Run the selected template’s focused tests, TypeScript check, and `git diff --check`. Add browser-level checks only where the repository already has a suitable UI test harness.

## Acceptance criteria

- The named template has the same visible form/preview balance and core wizard UI rhythm as Residential Rental Agreement.
- Desktop form pane uses the reference width tiers when preview is shown; preview fills the remainder and presents a centered paper sheet.
- Form and preview scroll independently; mobile layouts fit the viewport without forced horizontal overflow.
- Field controls are consistently full-width and match the reference’s sizing, spacing, borders, and focus styling.
- Existing template content, state, validation, field order, compiler/export, workflow, theme support, and template-specific controls remain intact.
- Preview synchronization and auto-scroll remain functional.
- Only the user-named template is changed, with any shared UI edits narrowly justified and tested.

## One-template-at-a-time workflow

For each follow-up naming a template, inspect that template only, implement this layout/UI plan for that template, run the focused checks, and report changed files and results. Treat Residential Rental Agreement as the reference standard; do not audit against or modify another template.
