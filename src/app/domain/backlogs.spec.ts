import { backlogFixture } from "../../../fixtures/backlogs";
import { items, sprints } from "../../../fixtures/mock";
import { backlogTypes, seedTypes, stateColor } from "./backlogs";
import { buildPlan, seedItems, visibleRows } from "./plan";
import { barEffort, completionPercent } from "./effort";
import { parseFilters } from "../preferences/filter-preferences";
import {
  defaultWidgetOptions,
  parseWidgetOptions,
} from "../dashboard/settings";

const filters = {
  search: "",
  excludedTypes: [],
  excludedStates: [],
  excludedAssignees: [],
};

test("同名状態の色をタイプごとに解決し、未定義・不正な色を固定名で補完しない", () => {
  const types = backlogTypes(
    backlogFixture("Request", "off", "Activity"),
    [],
    new Map(),
    new Map([
      [
        "Request",
        [
          { name: "Review", color: "ABCDEF" },
          { name: "Active", color: "url(bad)" },
        ],
      ],
      ["Activity", [{ name: "Review", color: "#123456" }]],
    ]),
  );
  expect(stateColor(types, "Request", "Review")).toBe("#ABCDEF");
  expect(stateColor(types, "Activity", "Review")).toBe("#123456");
  expect(stateColor(types, "Request", "Active")).toBeUndefined();
  expect(stateColor(types, "Request", "Closed")).toBeUndefined();
  expect(stateColor(types, "Unknown", "Review")).toBeUndefined();
});

test.each([
  ["Basic", "Issue", "off"],
  ["Agile", "User Story", "asRequirements"],
  ["Scrum", "Product Backlog Item", "asRequirements"],
  ["CMMI", "Requirement", "asRequirements"],
])(
  "%sの要件タイプを起点に取得し、実際の親子と期間を表示する",
  (_process, requirement, behavior) => {
    const types = backlogTypes(
      backlogFixture(requirement, behavior),
      ["Bug"],
      new Map(),
    );
    const data = [
      {
        ...items[1],
        type: requirement,
        parentId: undefined,
        iterationPath: "Demo",
      },
      { ...items[2], originalEstimate: undefined, remainingWork: 3 },
    ];
    const seeds = seedItems(
      data,
      "Demo",
      [{ path: "Demo\\Platform", includeChildren: true }],
      sprints,
      seedTypes(types),
    );
    expect(seeds.map((i) => i.id)).toEqual([201]);
    const plan = buildPlan(
      { items: data, seedIds: [201], warnings: [] },
      sprints,
      [1, 3],
      { types },
    );
    const rows = visibleRows(plan, filters, new Set([101]));
    expect(rows.map((r) => [r.node.item.type, r.depth])).toEqual([
      [requirement, 0],
      ["Task", 1],
    ]);
    expect(plan.roots[0].interval).toEqual([1, 1]);
    expect(completionPercent(barEffort(rows[0].members, 1))).toBeNull();
  },
);

test.each(["asRequirements", "asTasks", "off", "1", "2", "0"])(
  "Bug設定 %s を取得・進捗・表示に反映する",
  (behavior) => {
    const types = backlogTypes(
      backlogFixture("User Story", behavior),
      ["Defect"],
      new Map(),
    );
    const taskRole = behavior === "asTasks" || behavior === "2";
    const off = behavior === "off" || behavior === "0";
    expect(types.find((t) => t.name === "Defect")?.role).toBe(
      off ? undefined : taskRole ? "task" : "requirement",
    );
    const data = [
      {
        ...items[1],
        type: "Defect",
        parentId: undefined,
        originalEstimate: 100,
        remainingWork: 0,
      },
      { ...items[2], originalEstimate: 10, remainingWork: 5 },
    ];
    const plan = buildPlan(
      { items: data, seedIds: [201], warnings: [] },
      sprints,
      [1, 3],
      { types },
    );
    const rows = visibleRows(plan, filters, new Set([101]));
    expect(rows.map((r) => r.node.item.type)).toEqual(
      off ? ["Task"] : ["Defect", "Task"],
    );
    if (!off)
      expect(completionPercent(barEffort(rows[0].members, 1))).toBe(
        taskRole ? (105 / 110) * 100 : 50,
      );
  },
);

test("追加ポートフォリオ・複数カスタムタイプ・タイプ変更後の親子を保持する", () => {
  const config = backlogFixture("Request", "off", "Activity");
  config.requirementBacklog.workItemTypes.push({ name: "Change", url: "" });
  config.portfolioBacklogs.push({
    ...config.portfolioBacklogs[0],
    id: "Custom.Top",
    name: "Initiatives",
    rank: 5,
    workItemTypes: [{ name: "Initiative", url: "" }],
  });
  const types = backlogTypes(
    config,
    ["Bug"],
    new Map([
      ["Change", "ABCDEF"],
      ["Activity", "url(bad)"],
    ]),
  );
  expect(types[0].name).toBe("Initiative");
  expect(types.find((t) => t.name === "Change")?.color).toBe("#ABCDEF");
  expect(types.find((t) => t.name === "Activity")?.color).toBe("#808080");
  const data = [
    { ...items[0], type: "Initiative", parentId: undefined },
    { ...items[1], type: "Activity", originalEstimate: 0, remainingWork: 0 },
    { ...items[2], type: "Change", originalEstimate: 900, remainingWork: 0 },
    {
      ...items[2],
      id: 202,
      type: "Activity",
      parentId: 201,
      originalEstimate: 10,
      remainingWork: 2,
    },
  ];
  const plan = buildPlan(
    { items: data, seedIds: [202], warnings: [] },
    sprints,
    [1, 3],
    { types },
  );
  const rows = visibleRows(
    plan,
    { ...filters, excludedTypes: ["Activity"] },
    new Set([1, 101, 201]),
  );
  expect(rows.map((r) => [r.node.item.type, r.depth])).toEqual([
    ["Initiative", 0],
    ["Change", 1],
  ]);
  expect(plan.roots[0].interval).toEqual([1, 1]);
  expect(
    plan.hierarchyWarnings.some(
      (w) => typeof w !== "string" && w.key === "unexpectedHierarchy",
    ),
  ).toBe(true);
  expect(completionPercent(barEffort(rows[1].members, 1))).toBe(80);
  expect(plan.roots[0].effort.original).toBe(10);
});

test("カスタムタイプの除外と既存version 2設定をHub・Widgetで復元する", () => {
  const excludedTypes = ["Request", "Activity", "Epic"];
  expect(
    parseFilters(JSON.stringify({ version: 2, ...filters, excludedTypes }))
      .excludedTypes,
  ).toEqual(excludedTypes);
  expect(
    parseWidgetOptions(
      JSON.stringify({
        ...defaultWidgetOptions(),
        teamId: "team",
        filters: { ...filters, excludedTypes },
      }),
    )?.filters.excludedTypes,
  ).toEqual(excludedTypes);
});

test("不正なバックログ設定をAgileとして扱わず取得エラーにする", () => {
  const config = backlogFixture();
  config.bugsBehavior = "unknown" as unknown as typeof config.bugsBehavior;
  expect(() => backlogTypes(config, [], new Map())).toThrow();
});
