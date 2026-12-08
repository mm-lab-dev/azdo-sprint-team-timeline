# 0.5.1 public release preparation

Extension ID: `azdo-sprint-timeline`. Display name: **Sprint Team Timeline**. Publisher: `mm-lab`.

Source repository: https://github.com/mm-lab-dev/azdo-sprint-team-timeline

The manifest is prepared for a public Marketplace listing (`public:true`). No recipient Azure DevOps organization is specified. Packaging is local; uploading and making the extension available through Marketplace are separate operations and have not been performed.

Version 0.5.1 builds on the backlog-driven work item type support introduced in 0.5.0. Publisher, extension ID and contribution IDs remain unchanged so the VSIX updates the existing Marketplace listing. Version 2 Hub and widget settings from 0.4.5 remain compatible; no reset or widget reconfiguration is required. New work item types are included unless explicitly excluded. Bug display and progress now follow the team’s backlog setting. This package also includes configured state colors, full User Story labels, outside-click/Escape dismissal of filter popups, and the approved bottom progress gauge with unchanged percentage styling. Upload this VSIX through the existing listing’s update action; do not create a separate extension.

## Build and review

```powershell
npm run package:vsix
```

This generates `artifacts/mm-lab.azdo-sprint-timeline-0.5.1.vsix`. The default publisher is taken from the manifest. Use `AZDO_PUBLISHER` only when building for a different authorized publisher.

Review the README, listing images, icon, MIT license, third-party notices, and [verification record](TESTING.md). The package contains production web assets and listing documentation. Tests, fixtures, dependency directories, caches, credentials, customer organization names, and local absolute paths are excluded. README images use absolute public GitHub URLs; push the updated screenshots to `main` before uploading the VSIX so the listing shows the matching UI.

README screenshots use English UI labels and English synthetic work item titles in both light and dark mode. The generator keeps this language choice on regeneration.

Regenerate the icon and screenshots with synthetic data:

```powershell
npm run start:mock
# In another terminal:
npm run assets:avatars
npm run assets:listing
```

SVG source artwork stays outside the packaged directories. The package command rejects SVG files in manifest file paths before creating a VSIX.

## Publish through Marketplace

1. Sign in to [Marketplace publisher management](https://marketplace.visualstudio.com/manage) using an account that can publish under `mm-lab`.
2. Select `mm-lab`, open the existing `azdo-sprint-timeline` listing, and use its update action to upload the reviewed VSIX. Its display name becomes **Sprint Team Timeline**.
3. Confirm the public listing settings and complete any Marketplace validation or additional review.
4. Once available, an authorized administrator can install the extension into their Azure DevOps organization from the public listing.

No recipient organization or private sharing step is needed. Publisher access is managed separately from an organization's extension-installation permissions.

An optional CLI alternative, when publishing has been explicitly authorized:

```powershell
npx tfx extension publish `
  --publisher mm-lab `
  --vsix artifacts/mm-lab.azdo-sprint-timeline-0.5.1.vsix `
  --auth-type pat
```

The PAT belongs to an identity with publishing rights under `mm-lab` and needs the Marketplace Publish scope. Never save it in repository files, scripts, command examples, or distributable packages.

## Release verification

- Confirm that the source repository, README/support links, package and lockfile names, publisher, version, and extension manifest match.
- Check the VSIX file list, public flag, Hub URI, local asset references, and SHA-256. A local package inspection record is stored under `artifacts/` and is excluded from Git.
- Complete the [real-organization smoke test](docs/manual-smoke.md) before declaring A14 passed. It remains unverified. If pre-release installation requires a separate private development extension, configure its recipient interactively outside tracked files.
- Increment the extension version for every Marketplace update.

Preparing this source commit does not push it to GitHub or upload the VSIX. Actual publication and installation remain pending.

Official instructions: [Package and publish extensions](https://learn.microsoft.com/en-us/azure/devops/extend/publish/overview?view=azure-devops).
