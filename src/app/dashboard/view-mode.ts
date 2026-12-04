import { InjectionToken } from "@angular/core";
export type ViewMode = "hub" | "widget" | "configuration";
export const VIEW_MODE = new InjectionToken<ViewMode>("view mode", {
  providedIn: "root",
  factory: () => "hub",
});
