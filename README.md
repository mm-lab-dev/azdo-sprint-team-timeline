# Sprint Team Timeline

View your Azure Boards work across Sprints. Sprint Team Timeline brings your configured portfolio, requirement, and task work item types into one read-only timeline, with one equal-width column per Sprint.

A Story's period includes its child Tasks' Sprints, even when the Story itself is unplanned or assigned to a different Sprint.

![Sprint Team Timeline with synthetic demo data](https://raw.githubusercontent.com/mm-lab-dev/azdo-sprint-team-timeline/main/resources/readme/overview.png)

## Install and open

Install [Sprint Team Timeline from Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=mm-lab.azdo-sprint-timeline) into your Azure DevOps organization. Installation requires an authorized administrator.

Open your project and choose **Boards → Sprint Team Timeline**. Select a **Team**, a start Sprint, and an end Sprint.

## Dashboard widget

In **Overview → Dashboards**, choose **Edit → Add a widget → Sprint Team Timeline**. Configure the Team, filters, hierarchy, and **1–12 Sprints** starting with the current Sprint. Sizes start at **3×3**. The chart scales to fit the tile width, with vertical scrolling for additional rows. The tile displays a compact chart; its settings are saved with that dashboard widget and do not change your Hub filters.

## Explore your plan

- Choose any combination of the work item types registered in your team’s backlog configuration. Hidden levels are skipped in the tree; their work still contributes to parent periods.
- Search by ID or title, and select types, states or assignees with the checkbox filters. Only unchecked candidates are excluded; newly retrieved candidates are included automatically. Clear all applies to the currently known candidates.
- Items of the same type, with the same actual parent and exactly the same title, share a row. Select the row or bar to choose an original Work Item and open its Azure DevOps form.
- State badges use each work item type’s configured state color for the dot and background tint. Missing state colors use a neutral fallback.
- Bars show avatars for assigned people. A thin gauge at the bottom shows completion in dark blue against a pale track, consistently across work item types and themes. Task completion is **(Original Estimate − Remaining Work) / Original Estimate × 100**. Story bars aggregate descendant Task progress **per Sprint**. Without usable estimates, no percentage is shown. Portfolio progress stays hidden. Bugs follow the team’s requirement/task setting, including progress calculations. Values below 0% or above 100% are preserved; an asterisk marks a partial estimate.

The timeline follows Azure DevOps light and dark themes. Use the language menu at the top right to choose **日本語**, **English**, or **Automatic**. Automatic follows your Azure DevOps display culture, falling back to the browser language; unsupported languages use English. Switching languages preserves your current plan and filters. Your language preference is saved in this browser when storage is available.

![Sprint Team Timeline in dark mode](https://raw.githubusercontent.com/mm-lab-dev/azdo-sprint-team-timeline/main/resources/readme/dark.png)

## Read the bars

Here, “Story” means a requirement-backlog type and “Task” means an iteration-backlog type, including custom types. Requirement and task items span their own valid Sprint and their fetched descendants’ Sprints. Portfolio items inherit their descendants’ periods; their own Iteration Paths do not determine their bars. Actual parent links determine the tree, including unusual type combinations. Ancestors are fetched independently of display filters, with cycle and depth protection.

Hatching marks Sprints without fetched Tasks within an aggregated period. A Story or Bug with no fetched Tasks still appears in its own Sprint, with a hatched bar. Arrows indicate known continuation beyond the selected range. Each Sprint has the same column width, regardless of its duration.

The plan covers the selected team's Areas and Sprint range. Tasks outside that range and unplanned siblings are not fetched. Filtering or collapsing rows does not recalculate the periods. If some data cannot be retrieved, available items remain visible with a warning.

## Compatibility and privacy

Targets **Azure DevOps Services**, one project and team at a time. Work item types and their roles come from **Backlog levels**, supporting Basic, Agile, Scrum, CMMI, custom types assigned to those levels, and added portfolio levels. Type names and colors come from project metadata. Bugs follow the team’s backlog setting; when disabled, they are excluded from selection and display. Types with no associated backlog are not selectable; fetched ancestors of those types are retained internally and skipped in the visible tree.

Progress uses the standard Original Estimate and Remaining Work fields. Missing fields do not prevent timeline display; no percentage is shown without usable estimates. Custom effort-field mapping is not supported. The process variants are covered by synthetic local tests; real-organization verification is pending.

The extension requests read-only Work Item and project access. It does not modify Work Items, require a PAT, cache Work Item contents or tokens, send work data to an external backend, or collect telemetry. Hub language and filter preferences are stored in your browser. Dashboard display settings are saved with each widget in Azure DevOps. Filter settings include the IDs and display names of excluded assignees.

Version 0.5.1 preserves Hub and dashboard filter settings from 0.4.5. Newly configured work item types are included automatically unless excluded. Upgrading directly from 0.4.4 or earlier resets the old filter format; choose your Hub filters again and reopen each widget’s configuration and save it.

For help, [report an issue](https://github.com/mm-lab-dev/azdo-sprint-team-timeline/issues).

Independent project; not affiliated with or endorsed by Microsoft. [MIT License](https://github.com/mm-lab-dev/azdo-sprint-team-timeline/blob/main/LICENSE).
