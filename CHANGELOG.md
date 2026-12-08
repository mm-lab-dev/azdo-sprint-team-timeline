# Changelog

## 0.5.2

- Use a theme-aware monochrome timeline icon in the Boards navigation menu.

## 0.5.1

- Show progress in a thin, consistently colored gauge along the bottom of each bar. Preserve configured work item type colors and existing percentage labels.
- Close filter popups on outside clicks or Escape while preserving selections and expanded widget configuration sections.
- Use each work item type’s configured state colors for status dots and badge backgrounds; keep unknown states neutral. Display User Story without abbreviation.

## 0.5.0

- Discover backlog levels and participating work item types for Basic, Agile, Scrum, CMMI, and inherited custom processes. Use these types for queries, filters, legends, colors, periods, and progress.
- Follow the team’s Bug backlog behavior and fetch actual ancestors independently of display filters. Preserve parent links even for unusual type combinations.
- Preserve version 2 Hub and dashboard settings while allowing custom type exclusions. Types without a backlog and custom effort-field mappings remain outside the supported scope.

## 0.4.5

- Store excluded types, states and assignees in both the Hub and dashboard. Newly retrieved candidates are included automatically unless explicitly excluded.
- Reset the old inclusion-based filter format. Hub filters use fresh defaults; existing dashboard widgets must be configured and saved again.

## 0.4.4

- Rename the display name to Sprint Team Timeline and align repository links, build paths and listing images with `azdo-sprint-team-timeline`. Preserve the existing extension/contribution IDs and browser-preference keys for upgrades.

## 0.4.3

- Fix dashboard chart flickering at the vertical scrolling threshold by reserving scrollbar space during width fitting.

## 0.4.2

- Support 3×3 dashboard widgets and scale the chart to fit the available width while keeping vertical scrolling.

## 0.4.1

- Resize the dashboard settings area to fit its contents, including changes to filters and panel width.

## 0.4.0

- Add a compact dashboard widget with a settings panel for Team, filters, hierarchy, and 1–12 Sprints from the current Sprint.

## 0.3.2

- Show Story completion per Sprint from descendant Tasks; hide it when progress cannot be calculated.

## 0.3.1

- Add Japanese/English switching, automatic language detection, and a remembered language preference.
- Remember type, state, and assignee filters per organization, project, user, and team in the browser.
- Preserve selected filters when items are outside the current Sprint range, and keep the UI usable when browser storage is blocked.

## 0.3.0

- Refresh the layout, controls, and light/dark themes, with a compact layout for narrow screens.
- Add Bug alongside User Story, including Task-based periods and type selection.
- Hide unassigned avatars on bars and show progress only for Tasks.

## 0.2.2

- Replace bundled SVG avatars with PNG images to fix Marketplace validation.

## 0.2.1

- Repackage 0.2.0 with a new version for Marketplace upload; application behavior is unchanged.

## 0.2.0

- Choose multiple work item types, including Epic, and skip hidden levels in the tree.
- Combine same-type items with the same parent and title into one row, keeping access to each original item.
- Add checkbox filters for states and assignees, avatars, and completion percentages.
- Align item and state colors with Azure Boards and fix the search field's theme.
- Hatch bars without Tasks consistently, including Stories with no child Tasks.
- Show available data with separate retrieval warnings and hierarchy notices.
- Refresh the user guide and screenshots and fix Marketplace image links.

## 0.1.1

- Fix Team discovery failing before an HTTP request was sent, and allow retrying an empty or failed Team list.
- Show clearer retrieval errors and empty states.

## 0.1.0

- Add a read-only Azure Boards timeline with equal-width Sprint columns and periods aggregated from child Tasks.
- Add Sprint selection, search, filters, hierarchy controls, gap indicators, and Work Item navigation.
