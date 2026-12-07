# Sprint Team Timeline

View your Azure Boards work across Sprints. Sprint Team Timeline brings Epics, Features, User Stories, Bugs, and Tasks into one read-only timeline, with one equal-width column per Sprint.

A Story's period includes its child Tasks' Sprints, even when the Story itself is unplanned or assigned to a different Sprint.

![Sprint Team Timeline with synthetic demo data](https://raw.githubusercontent.com/mm-lab-dev/azdo-sprint-team-timeline/main/resources/readme/overview.png)

## Install and open

Install [Sprint Team Timeline from Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=mm-lab.azdo-sprint-timeline) into your Azure DevOps organization. Installation requires an authorized administrator.

Open an Agile project and choose **Boards → Sprint Team Timeline**. Select a **Team**, a start Sprint, and an end Sprint.

## Dashboard widget

In **Overview → Dashboards**, choose **Edit → Add a widget → Sprint Team Timeline**. Configure the Team, filters, hierarchy, and **1–12 Sprints** starting with the current Sprint. Sizes start at **3×3**. The chart scales to fit the tile width, with vertical scrolling for additional rows. The tile displays a compact chart; its settings are saved with that dashboard widget and do not change your Hub filters.

## Explore your plan

- Choose any combination of **Epic / Feature / US / Bug / Task**. Hidden levels are skipped in the tree; their work still contributes to parent periods.
- Search by ID or title, and select types, states or assignees with the checkbox filters. Only unchecked candidates are excluded; newly retrieved candidates are included automatically. Clear all applies to the currently known candidates.
- Items of the same type, with the same actual parent and exactly the same title, share a row. Select the row or bar to choose an original Work Item and open its Azure DevOps form.
- Bars show avatars for assigned people. Task completion is **(Original Estimate − Remaining Work) / Original Estimate × 100**. Story bars aggregate descendant Task progress **per Sprint**. Without usable estimates, no percentage is shown. Epic, Feature, and Bug progress stays hidden. Values below 0% or above 100% are preserved; an asterisk marks a partial estimate.

The timeline follows Azure DevOps light and dark themes. Use the language menu at the top right to choose **日本語**, **English**, or **Automatic**. Automatic follows your Azure DevOps display culture, falling back to the browser language; unsupported languages use English. Switching languages preserves your current plan and filters. Your language preference is saved in this browser when storage is available.

![Sprint Team Timeline in dark mode](https://raw.githubusercontent.com/mm-lab-dev/azdo-sprint-team-timeline/main/resources/readme/dark.png)

## Read the bars

A Task occupies its assigned Sprint. Stories and Bugs span their own valid Sprint and the Sprints of their fetched child Tasks. Bugs appear alongside Stories under Features. Features and Epics inherit their descendants' periods; their own Iteration Paths do not determine their bars.

Hatching marks Sprints without fetched Tasks within an aggregated period. A Story or Bug with no fetched Tasks still appears in its own Sprint, with a hatched bar. Arrows indicate known continuation beyond the selected range. Each Sprint has the same column width, regardless of its duration.

The plan covers the selected team's Areas and Sprint range. Tasks outside that range and unplanned siblings are not fetched. Filtering or collapsing rows does not recalculate the periods. If some data cannot be retrieved, available items remain visible with a warning.

## Compatibility and privacy

Supports **Azure DevOps Services**, one project and team at a time, and the standard **Agile** Epic → Feature → User Story / Bug → Task hierarchy. Scrum, Basic, and custom work item types are not supported.

The extension requests read-only Work Item and project access. It does not modify Work Items, require a PAT, cache Work Item contents or tokens, send work data to an external backend, or collect telemetry. Hub language and filter preferences are stored in your browser. Dashboard display settings are saved with each widget in Azure DevOps. Filter settings include the IDs and display names of excluded assignees.

When upgrading to 0.4.5, the old filter format is reset. Choose your Hub filters again, and reopen each dashboard widget's configuration and save it.

For help, [report an issue](https://github.com/mm-lab-dev/azdo-sprint-team-timeline/issues).

Independent project; not affiliated with or endorsed by Microsoft. [MIT License](https://github.com/mm-lab-dev/azdo-sprint-team-timeline/blob/main/LICENSE).
