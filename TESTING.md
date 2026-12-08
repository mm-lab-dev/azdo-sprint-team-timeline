# Verification record

## 0.5.0 backlog configuration support — 2026-12-08

- 104 unit tests and 54 Playwright tests pass locally. Added coverage for Basic, Agile, Scrum, CMMI, custom requirement/task types, added portfolio levels, Bug behavior, unusual parent links, query escaping, metadata errors, and version 2 Hub/widget preference compatibility.
- Browser tests use real SDK iframe messaging with synthetic API responses. Each standard requirement type and a custom type are exercised through retrieval, periods, progress, filtering, and reload persistence.
- Custom colors are checked for readable text; light/dark custom-type screenshots are generated under `artifacts/`.
- Production build, ESLint, and Prettier checks pass. The 0.5.0 VSIX is prepared locally and inspected for identity, version, scopes, packaged assets, and SHA-256. Marketplace publication remains pending. Real-organization checks remain pending; see the added checklist in `docs/manual-smoke.md`.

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
