import {
  Filters,
  Interval,
  Sprint,
  workItemTypes,
  WorkItemType,
} from "../domain/model";
import { initialRange } from "../domain/plan";
import { parseFilters } from "../preferences/filter-preferences";

export const maxWidgetSprints = 12;
export interface WidgetOptions {
  version: 1;
  teamId: string;
  sprintCount: number;
  expandAll: boolean;
  filters: Filters;
  assigneeNames: Record<string, string>;
}
export const defaultWidgetOptions = (): WidgetOptions => ({
  version: 1,
  teamId: "",
  sprintCount: 4,
  expandAll: true,
  filters: {
    search: "",
    types: ["Feature", "User Story", "Bug"],
    states: null,
    assignees: null,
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
    const list = (v: unknown): v is string[] =>
      Array.isArray(v) && v.every((s) => typeof s === "string" && s.length > 0);
    const optionalList = (v: unknown) => v === null || list(v);
    if (
      !value ||
      value.version !== 1 ||
      typeof value.teamId !== "string" ||
      !value.teamId ||
      !validSprintCount(value.sprintCount!) ||
      typeof value.expandAll !== "boolean" ||
      !value.filters ||
      typeof value.filters.search !== "string" ||
      !list(value.filters.types) ||
      !value.filters.types.every((t) =>
        workItemTypes.includes(t as WorkItemType),
      ) ||
      !optionalList(value.filters.states) ||
      !optionalList(value.filters.assignees)
    )
      return null;
    const saved = parseFilters(
      JSON.stringify({
        version: 1,
        ...value.filters,
        assigneeNames: value.assigneeNames,
      }),
    );
    return {
      version: 1,
      teamId: value.teamId,
      sprintCount: value.sprintCount!,
      expandAll: value.expandAll,
      filters: {
        search: value.filters.search,
        types: saved.types,
        states: saved.states,
        assignees: saved.assignees,
      },
      assigneeNames: saved.assigneeNames,
    };
  } catch {
    return null;
  }
}
