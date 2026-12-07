import {
  Assignee,
  Filters,
  WorkItemType,
  workItemTypes,
} from "../domain/model";
import { unassignedId } from "../domain/assignee";

export interface FilterScope {
  hostId: string;
  projectId: string;
  userId: string;
}
export interface SavedFilters {
  excludedTypes: WorkItemType[];
  excludedStates: string[];
  excludedAssignees: string[];
  assigneeNames: Record<string, string>;
}
export const defaultFilters = (): SavedFilters => ({
  excludedTypes: ["Epic"],
  excludedStates: [],
  excludedAssignees: [],
  assigneeNames: {},
});
export function filterStorageKey(scope: FilterScope, teamId: string): string {
  return (
    "azdo-sprint-timeline.filters.v2:" +
    JSON.stringify([scope.hostId, scope.projectId, scope.userId, teamId])
  );
}
export function stringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((v) => typeof v === "string" && v.length > 0)
  );
}
export function validExclusions(
  value: unknown,
): value is Pick<
  Filters,
  "excludedTypes" | "excludedStates" | "excludedAssignees"
> {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    stringList(record["excludedTypes"]) &&
    record["excludedTypes"].every((t) =>
      workItemTypes.includes(t as WorkItemType),
    ) &&
    stringList(record["excludedStates"]) &&
    stringList(record["excludedAssignees"])
  );
}
export function parseFilters(raw: string | null): SavedFilters {
  try {
    const value = JSON.parse(raw || "null") as Record<string, unknown> | null;
    const names = value?.["assigneeNames"];
    if (!value || value["version"] !== 2 || !validExclusions(value))
      return defaultFilters();
    const excludedAssignees = [...new Set(value.excludedAssignees)];
    return {
      excludedTypes: [...new Set(value.excludedTypes)],
      excludedStates: [...new Set(value.excludedStates)],
      excludedAssignees,
      assigneeNames:
        names && typeof names === "object" && !Array.isArray(names)
          ? Object.fromEntries(
              Object.entries(names).filter(
                (entry): entry is [string, string] => {
                  const [id, name] = entry;
                  return (
                    excludedAssignees.includes(id) &&
                    id !== unassignedId &&
                    typeof name === "string" &&
                    name.length > 0
                  );
                },
              ),
            )
          : {},
    };
  } catch {
    return defaultFilters();
  }
}
export class FilterPreferences {
  private readonly memory = new Map<string, SavedFilters>();
  constructor(
    private readonly scope: FilterScope,
    private readonly storage: () => Pick<Storage, "getItem" | "setItem"> = () =>
      localStorage,
  ) {}
  read(teamId: string): SavedFilters {
    const key = filterStorageKey(this.scope, teamId),
      cached = this.memory.get(key);
    if (cached) return cached;
    let value = defaultFilters();
    try {
      value = parseFilters(this.storage().getItem(key));
    } catch {
      /* Browser storage may be blocked. */
    }
    this.memory.set(key, value);
    return value;
  }
  save(teamId: string, filters: Filters, people: Assignee[]): SavedFilters {
    const value: SavedFilters = {
      excludedTypes: [...filters.excludedTypes],
      excludedStates: [...filters.excludedStates],
      excludedAssignees: [...filters.excludedAssignees],
      assigneeNames: Object.fromEntries(
        people
          .filter(
            (p) =>
              p.id !== unassignedId && filters.excludedAssignees.includes(p.id),
          )
          .map((p) => [p.id, p.name]),
      ),
    };
    const key = filterStorageKey(this.scope, teamId);
    this.memory.set(key, value);
    try {
      this.storage().setItem(key, JSON.stringify({ version: 2, ...value }));
    } catch {
      /* Keep preferences in memory. */
    }
    return value;
  }
}
