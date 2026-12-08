import type { BacklogConfiguration } from "azure-devops-extension-api/Work";
import { BacklogRole, BacklogType, Item } from "./model";

// Used by offline fixtures. Live projects always load their own configuration.
export const agileTypes: BacklogType[] = [
  {
    name: "Epic",
    role: "portfolio",
    levelId: "Microsoft.EpicCategory",
    levelName: "Epics",
    rank: 4,
    color: "#ff7b00",
  },
  {
    name: "Feature",
    role: "portfolio",
    levelId: "Microsoft.FeatureCategory",
    levelName: "Features",
    rank: 3,
    color: "#773b93",
  },
  {
    name: "User Story",
    role: "requirement",
    levelId: "Microsoft.RequirementCategory",
    levelName: "Stories",
    rank: 2,
    color: "#009ccc",
  },
  {
    name: "Bug",
    role: "requirement",
    levelId: "Microsoft.RequirementCategory",
    levelName: "Stories",
    rank: 2,
    color: "#cc293d",
  },
  {
    name: "Task",
    role: "task",
    levelId: "Microsoft.TaskCategory",
    levelName: "Tasks",
    rank: 1,
    color: "#c8ad55",
  },
].map((type) => ({
  ...type,
  role: type.role as BacklogRole,
  states: [
    { name: "New", color: "#b2b2b2" },
    { name: "Active", color: "#007acc" },
    { name: "Resolved", color: "#ff9d00" },
    { name: "Closed", color: "#339933" },
  ],
}));

export function stateColor(
  types: readonly BacklogType[],
  type: string,
  state: string,
): string | undefined {
  const color = types
    .find((t) => t.name === type)
    ?.states?.find((s) => s.name === state)?.color;
  if (!color) return undefined;
  const hex = color.replace(/^#/, "");
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex}` : undefined;
}

export function roleOf(item: Item): BacklogRole {
  return (
    item.role ??
    agileTypes.find((t) => t.name === item.type)?.role ??
    "unsupported"
  );
}

export function seedTypes(types: readonly BacklogType[]): string[] {
  return types
    .filter((t) => t.role === "requirement" || t.role === "task")
    .map((t) => t.name);
}

export function backlogTypes(
  config: BacklogConfiguration,
  bugNames: readonly string[],
  colors: ReadonlyMap<string, string>,
  states: ReadonlyMap<string, BacklogType["states"]> = new Map(),
): BacklogType[] {
  if (
    !config.requirementBacklog ||
    !config.taskBacklog ||
    !Array.isArray(config.portfolioBacklogs)
  )
    throw new Error("Invalid backlog configuration");
  const behavior = String(config.bugsBehavior).toLowerCase();
  const bugRole =
    behavior === "1" || behavior === "asrequirements"
      ? "requirement"
      : behavior === "2" || behavior === "astasks"
        ? "task"
        : behavior === "0" || behavior === "off"
          ? undefined
          : null;
  if (bugRole === null) throw new Error("Invalid bugs behavior");
  const entries = [
    ...config.portfolioBacklogs.map((level) => ({
      level,
      role: "portfolio" as const,
    })),
    { level: config.requirementBacklog, role: "requirement" as const },
    { level: config.taskBacklog, role: "task" as const },
  ].sort((a, b) => b.level.rank - a.level.rank);
  const result = new Map<string, BacklogType>();
  for (const { level, role } of entries) {
    const names = [
      ...level.workItemTypes
        .map((t) => t.name)
        .filter((name) => !bugNames.includes(name)),
      ...(role === bugRole ? bugNames : []),
    ];
    for (const name of names) {
      const color = (colors.get(name) || level.color || "808080").replace(
        /^#/,
        "",
      );
      result.set(name, {
        name,
        role,
        levelId: level.id,
        levelName: level.name,
        rank: level.rank,
        color: /^[0-9a-f]{6}$/i.test(color) ? `#${color}` : "#808080",
        states: states.get(name) ?? [],
      });
    }
  }
  return [...result.values()];
}
