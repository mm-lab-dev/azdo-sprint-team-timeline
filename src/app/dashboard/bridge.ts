import * as SDK from "azure-devops-extension-sdk";
import type {
  IConfigurableWidget,
  IWidgetConfiguration,
  IWidgetConfigurationContext,
  WidgetSettings,
} from "azure-devops-extension-api/Dashboard";
import {
  WidgetStatusHelper,
  WidgetConfigurationSave,
} from "azure-devops-extension-api/Dashboard";
import { ConfigurationEvent } from "azure-devops-extension-api/Dashboard";
import type { App } from "../features/execution-plan/app";

export function registerDashboard(app: App) {
  let context: IWidgetConfigurationContext | undefined;
  const load = async (settings: WidgetSettings) => {
    app.widgetTitle.set(settings.name || "Sprint Team Timeline");
    await app.loadDashboard(settings.customSettings?.data || "");
    if (app.widgetUnconfigured()) return WidgetStatusHelper.Unconfigured();
    return app.errorText() && !app.isConfiguration
      ? WidgetStatusHelper.Failure(app.errorText())
      : WidgetStatusHelper.Success();
  };
  app.dashboardChange = () => {
    if (!context || !app.dashboardValid()) return;
    void context
      .notify(
        ConfigurationEvent.ConfigurationChange,
        ConfigurationEvent.Args({
          data: JSON.stringify(app.dashboardOptions()),
        }),
      )
      .catch(() => {
        /* The host discards stale preview notifications. */
      });
  };
  const implementation: IConfigurableWidget | IWidgetConfiguration =
    app.isConfiguration
      ? {
          load: async (
            settings: WidgetSettings,
            configurationContext: IWidgetConfigurationContext,
          ) => {
            context = undefined;
            const result = await load(settings);
            context = configurationContext;
            app.dashboardChange?.();
            return result;
          },
          onSave: () =>
            app.dashboardValid()
              ? WidgetConfigurationSave.Valid({
                  data: JSON.stringify(app.dashboardOptions()),
                  version: { major: 1, minor: 0, patch: 0 },
                })
              : WidgetConfigurationSave.Invalid(),
        }
      : { preload: () => WidgetStatusHelper.Success(), load, reload: load };
  const contributionId = SDK.getContributionId();
  SDK.register(contributionId, implementation);
  const shortId = contributionId.split(".").at(-1)!;
  if (shortId !== contributionId) SDK.register(shortId, implementation);
  if (!app.isConfiguration) return () => {};

  // Configuration iframes start small. Measure the content, rather than the
  // viewport/body height, so the host can both grow and shrink the frame.
  const content = document.querySelector<HTMLElement>(
    "main.widget-configuration",
  )!;
  let pending = 0;
  let previous = "";
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      const width = document.documentElement.clientWidth;
      const height = Math.ceil(content.getBoundingClientRect().height);
      const size = `${width}:${height}`;
      if (size === previous) return;
      previous = size;
      SDK.resize(width, height);
    });
  });
  observer.observe(content);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(pending);
  };
}
