import { bootstrapApplication } from "@angular/platform-browser";
import { providePrimeNG } from "primeng/config";
import Aura from "@primeuix/themes/aura";
import {
  App,
  FILTER_SCOPE,
  MOCK_MODE,
  REPOSITORY,
} from "./app/features/execution-plan/app";
import { FilterScope } from "./app/preferences/filter-preferences";
import { MockRepository } from "./app/data/mock-repository";
import { Localization } from "./app/i18n/localization";
import { VIEW_MODE, ViewMode } from "./app/dashboard/view-mode";
import { defaultWidgetOptions } from "./app/dashboard/settings";

const i18n = new Localization();

async function main() {
  const params = new URLSearchParams(location.search);
  const mock = window.self === window.top || params.get("mock") === "1";
  const viewMode: ViewMode =
    params.get("view") === "widget"
      ? "widget"
      : params.get("view") === "widget-config"
        ? "configuration"
        : "hub";
  document.body.classList.toggle("dashboard-widget", viewMode === "widget");
  let filterScope: FilterScope = {
    hostId: "mock",
    projectId: "demo",
    userId: "local",
  };
  const repository = mock
    ? new MockRepository(params.get("scenario") || "")
    : await (
        await import("./app/core/azure-devops/bootstrap")
      ).connect(
        (culture) => i18n.setCulture(culture),
        (scope) => {
          filterScope = scope;
        },
      );
  const appRef = await bootstrapApplication(App, {
    providers: [
      providePrimeNG({ theme: { preset: Aura } }),
      { provide: REPOSITORY, useValue: repository },
      { provide: MOCK_MODE, useValue: mock },
      { provide: Localization, useValue: i18n },
      { provide: FILTER_SCOPE, useValue: filterScope },
      { provide: VIEW_MODE, useValue: viewMode },
    ],
  });
  if (viewMode !== "hub") {
    const app = appRef.components[0].instance as App;
    if (mock) {
      const options = { ...defaultWidgetOptions(), teamId: "alpha" };
      await app.loadDashboard(
        params.get("unconfigured") === "1" ? "" : JSON.stringify(options),
      );
    } else {
      const dispose = (
        await import("./app/dashboard/bridge")
      ).registerDashboard(app);
      appRef.onDestroy(dispose);
    }
  }
  if (!mock)
    await (await import("azure-devops-extension-sdk")).notifyLoadSucceeded();
}
void main().catch(async () => {
  document.body.textContent = i18n.t("initializationError");
  if (window.self !== window.top)
    await (
      await import("azure-devops-extension-sdk")
    ).notifyLoadFailed(i18n.t("initializationError"));
});
