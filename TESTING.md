# Verification record

## 0.5.2 — 2026-12-08

- Change scope: theme-aware Boards navigation icons and package metadata. Application behavior and settings are unchanged from 0.5.1.
- Both supplied navigation icons are transparent 32×32 PNGs, intended for 16px display. Light and dark variants are visually reviewed.
- Unit tests, ESLint, Prettier, production build, and local VSIX inspection pass. The packaged Hub icon references, addressable assets, publisher, extension ID, version, read-only scopes, asset hashes, and SHA-256 are checked. See artifacts/package-inspection-0.5.2.json.
- Application E2E coverage remains the 56 successful tests recorded for 0.5.1. Real Azure DevOps navigation rendering, Marketplace validation, and publication remain pending.

## 0.5.1 — 2026-12-08

Local checks pass: **105 unit tests**, **56 Playwright tests**, production build, ESLint, and Prettier.

- Basic, Agile, Scrum, CMMI, custom requirement/task types, and added portfolio levels: configuration retrieval, query escaping, actual parent links, Sprint periods, effort aggregation, and version 2 Hub/widget preference compatibility.
- Work item type and state colors: per-type state names and colors, missing/invalid color fallback, custom colors, and light/dark readability. User Story is displayed without abbreviation.
- Filter popups: outside-click and Escape dismissal, focus return, multiple selections across redraws, selection persistence, and expanded widget configuration sections.
- Progress: a 4px bottom gauge with consistent navy completion and pale track across work item types and themes. Existing percentage font, weight, position, background, values, and calculation rules are preserved. Tests include Bug/Task color consistency, missing estimates, negative/over-100% values, per-Sprint aggregation, and compact dashboard widgets.
- SDK iframe tests use synthetic API responses. They cover initialization, navigation, host culture, error handling, races, and settings isolation.
- English README screenshots for light/dark themes and the dashboard preview are regenerated from synthetic data and visually reviewed.
- The local VSIX is inspected for publisher/extension identity, version alignment, public flag, unchanged read-only scopes, contribution URIs, asset completeness, current source/asset hashes, excluded development files, and SHA-256. See artifacts/package-inspection-0.5.1.json.

Real-organization validation and Marketplace publication remain pending. Local tests do not establish full real-organization compatibility. See [manual checks](docs/manual-smoke.md).

## Previous release verification

Local verification: 2026-12-07, version 0.4.5, Windows, Node.js 22.23.4, npm 10, Chromium.

- 89 unit tests: extraction, Sprint aggregation, Bug retrieval and hierarchy, row grouping, effort calculations, REST response mapping, batching, retries, bilingual dictionaries, exclusion-list filtering and preference validation.
- 49 Playwright tests: checkbox filters, Bug periods and navigation, merged rows, assigned/unassigned avatars, Task progress and Sprint-specific Story completion, themes, errors, response races, performance, and real-SDK iframe startup with synthetic host/API responses. Language selection, reload persistence, excluded candidates outside the current range, blocked storage, and organization/user isolation are also covered. Both the Hub and dashboard verify that newly retrieved states, assignees and non-excluded supported types appear without reconfiguring filters.
- A classic-scrollbar regression reproduces the former zoom/overflow feedback loop at the height boundary and verifies stable width, scale, and overflow across nearby sizes.
- Dashboard tests cover native SDK load/reload, configuration preview and save, invalid settings, missing Teams, response races, and isolation from Hub preferences.
- ESLint, Prettier, strict production build, and local VSIX inspection, including no packaged SVG files and matching release metadata.
- Light/dark screenshots reviewed; layouts from 360 to 1920px checked with equal-width Sprint columns and horizontal scrolling confined to the chart.

Marketplace rejected 0.2.1 because of bundled SVG images. Avatars use PNG, source SVGs stay outside the package, and the package preflight rejects SVG files. Marketplace validation and the full real-organization smoke checklist for 0.4.5 remain pending.

The user previously reported successful Team selection and timeline display in Azure DevOps. Local tests use synthetic data and do not establish full real-organization compatibility.

[Development](docs/development.md) · [Acceptance](docs/acceptance.md) · [Publishing](PUBLISHING.md) · [Manual smoke test](docs/manual-smoke.md)
