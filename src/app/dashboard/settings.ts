import { Filters, Interval, Sprint } from "../domain/model";
import { initialRange } from "../domain/plan";
import {
  parseFilters,
  validExclusions,
} from "../preferences/filter-preferences";
export const maxWidgetSprints = 12;
export interface WidgetOptions {
  version: 2;
  teamId: string;
  sprintCount: number;
  expandAll: boolean;
  filters: Filters;
  assigneeNames: Record<string, string>;
}
export const defaultWidgetOptions = (): WidgetOptions => ({
  version: 2,
  teamId: "",
  sprintCount: 4,
  expandAll: true,
  filters: {
    search: "",
    excludedTypes: ["Epic", "Task"],
    excludedStates: [],
    excludedAssignees: [],
  },
  assigneeNames: {},
});
export function validSprintCount(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= maxWidgetSprints;
}
export function widgetRange(
  sprints: Sprint[],
  count: number,
  today?: string,
): Interval {
  if (!sprints.length) return [0, 0];
  const [start] = initialRange(sprints, today);
  return [start, Math.min(start + count - 1, sprints.length - 1)];
}
export function parseWidgetOptions(data: string): WidgetOptions | null {
  try {
    const value = JSON.parse(data) as Partial<WidgetOptions> | null;
    if (
      !value ||
      value.version !== 2 ||
      typeof value.teamId !== "string" ||
      !value.teamId ||
      !validSprintCount(value.sprintCount!) ||
      typeof value.expandAll !== "boolean" ||
      !validExclusions(value.filters) ||
      typeof value.filters.search !== "string"
    )
      return null;
    const saved = parseFilters(
      JSON.stringify({
        version: 2,
        ...value.filters,
        assigneeNames: value.assigneeNames,
      }),
    );
    return {
      version: 2,
      teamId: value.teamId,
      sprintCount: value.sprintCount!,
      expandAll: value.expandAll,
      filters: {
        search: value.filters.search,
        excludedTypes: saved.excludedTypes,
        excludedStates: saved.excludedStates,
        excludedAssignees: saved.excludedAssignees,
      },
      assigneeNames: saved.assigneeNames,
    };
  } catch {
    return null;
  }
}
