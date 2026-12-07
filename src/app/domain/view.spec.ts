import { items, sprints } from "../../../fixtures/mock";
import { buildPlan, visibleRows } from "./plan";
import { Filters, Item } from "./model";
const filters: Filters = {
  search: "",
  excludedTypes: ["Epic", "Bug"],
  excludedStates: [],
  excludedAssignees: [],
};
function data() {
  const base = (id: number) => items.find((i) => i.id === id)!;
  const value: Item[] = [
    base(1),
    base(101),
    { ...base(101), id: 107 },
    {
      ...base(201),
      title: "共通Task",
      assignedTo: "同じ名前",
      assignedToId: "person-a",
    },
    {
      ...base(201),
      id: 207,
      title: "共通Task",
      iterationPath: sprints[3].path,
      state: "Closed",
      assignedTo: "同じ名前",
      assignedToId: "person-b",
    },
    {
      ...base(201),
      id: 208,
      title: "共通Task",
      parentId: 107,
      iterationPath: sprints[2].path,
    },
    { ...base(101), id: 401, title: "独立した計画", parentId: undefined },
    {
      ...base(101),
      id: 402,
      title: "独立した計画",
      parentId: undefined,
      state: "Closed",
      iterationPath: sprints[3].path,
    },
    { ...base(201), id: 403, title: "独立した計画", parentId: undefined },
    { ...base(101), id: 404, title: "独立した計画 ", parentId: undefined },
  ];
  const plan = buildPlan(
    {
      items: value,
      seedIds: [201, 207, 208, 401, 402, 403, 404],
      warnings: [],
    },
    sprints,
    [1, 3],
  );
  return { plan, expanded: new Set(value.map((i) => i.id)) };
}
test("同種・同じ実親・完全一致タイトルを統合し、元のIDと期間を保持", () => {
  const { plan, expanded } = data();
  const before = JSON.stringify(plan);
  const rows = visibleRows(plan, filters, expanded);
  expect(
    rows.find((r) => r.node.item.id === 101)?.members.map((n) => n.item.id),
  ).toEqual([101, 107]);
  const tasks = rows.filter((r) => r.node.item.title === "共通Task");
  expect(tasks.map((r) => r.members.map((n) => n.item.id))).toEqual([
    [201, 207],
    [208],
  ]);
  expect(tasks[0].members.map((n) => n.interval)).toEqual([
    [1, 1],
    [3, 3],
  ]);
  expect(
    rows.find((r) => r.node.item.id === 401)?.members.map((n) => n.item.id),
  ).toEqual([401, 402]);
  expect(rows.find((r) => r.node.item.id === 403)?.members).toHaveLength(1);
  expect(rows.find((r) => r.node.item.id === 404)?.members).toHaveLength(1);
  expect(
    rows.flatMap((r) => r.members.map((n) => n.item.id)).sort((a, b) => a - b),
  ).toEqual([1, 101, 107, 201, 207, 208, 401, 402, 403, 404]);
  expect(JSON.stringify(plan)).toBe(before);
});
test("中間の種類を省略しても、実際の親が違う同タイトルは統合しない", () => {
  const { plan, expanded } = data();
  const rows = visibleRows(
    plan,
    { ...filters, excludedTypes: ["Epic", "User Story", "Bug"] },
    expanded,
  );
  expect(rows.find((r) => r.node.item.id === 201)?.depth).toBe(1);
  expect(rows.filter((r) => r.node.item.title === "共通Task")).toHaveLength(2);
  expect(rows.some((r) => r.node.item.type === "User Story")).toBe(false);
  expect(
    visibleRows(
      plan,
      { ...filters, excludedTypes: ["Epic", "Feature", "User Story", "Bug"] },
      new Set(),
    ).every((r) => r.depth === 0 && !r.hasChildren),
  ).toBe(true);
  expect(
    visibleRows(
      plan,
      {
        ...filters,
        excludedTypes: ["Epic", "Feature", "User Story", "Bug", "Task"],
      },
      expanded,
    ),
  ).toEqual([]);
});
test("状態と担当者は除外リストでAND判定し、同名担当者はIDで区別", () => {
  const { plan, expanded } = data();
  const before = JSON.stringify(plan);
  const rows = visibleRows(
    plan,
    {
      ...filters,
      excludedStates: ["New"],
      excludedAssignees: [
        "Aki",
        "Ren",
        "Mina",
        "Kai",
        "person-a",
        "__unassigned__",
      ],
    },
    expanded,
  );
  expect(rows.flatMap((r) => r.members.map((n) => n.item.id))).toEqual([
    1, 101, 207,
  ]);
  expect(rows.find((r) => r.node.item.id === 101)?.members[0].interval).toEqual(
    [1, 3],
  );
  expect(
    visibleRows(
      plan,
      { ...filters, excludedStates: ["Active", "Closed", "New"] },
      expanded,
    ),
  ).toEqual([]);
  expect(
    visibleRows(
      plan,
      {
        ...filters,
        excludedAssignees: [
          "Aki",
          "Ren",
          "Mina",
          "Kai",
          "person-a",
          "person-b",
          "__unassigned__",
        ],
      },
      expanded,
    ),
  ).toEqual([]);
  expect(JSON.stringify(plan)).toBe(before);
});

test("後から見つかった状態・担当者・未除外の種類を表示し、指定した項目だけ除外する", () => {
  const base = items.find((i) => i.type === "Task")!;
  const values: Item[] = [
    {
      ...base,
      id: 801,
      parentId: undefined,
      state: "Review",
      assignedToId: "new-person",
      assignedTo: "New person",
    },
    {
      ...base,
      id: 802,
      parentId: undefined,
      state: "Closed",
      assignedToId: "new-person",
    },
    {
      ...base,
      id: 803,
      parentId: undefined,
      state: "Review",
      assignedToId: "excluded-person",
    },
    {
      ...base,
      id: 804,
      parentId: undefined,
      type: "Bug",
      state: "Review",
      assignedToId: "new-person",
    },
  ];
  const plan = buildPlan(
    { items: values, seedIds: values.map((i) => i.id), warnings: [] },
    sprints,
    [1, 3],
  );
  const exclusions: Filters = {
    search: "",
    excludedTypes: ["Feature", "Epic"],
    excludedStates: ["Closed"],
    excludedAssignees: ["excluded-person"],
  };
  expect(
    visibleRows(plan, exclusions, new Set()).map((r) => r.node.item.id),
  ).toEqual([801, 804]);
  expect(
    visibleRows(
      plan,
      { ...exclusions, excludedTypes: [...exclusions.excludedTypes, "Bug"] },
      new Set(),
    ).map((r) => r.node.item.id),
  ).toEqual([801]);
  expect(
    visibleRows(
      plan,
      {
        search: "",
        excludedTypes: [],
        excludedStates: [],
        excludedAssignees: [],
      },
      new Set(),
    ).flatMap((row) => row.members),
  ).toHaveLength(4);
});
test("未割当の担当者もフィルターで選択できる", () => {
  const item = {
    ...items[2],
    parentId: undefined,
    assignedTo: undefined,
    assignedToId: undefined,
  };
  const plan = buildPlan(
    { items: [item], seedIds: [item.id], warnings: [] },
    sprints,
    [1, 3],
  );
  expect(
    visibleRows(
      plan,
      {
        ...filters,
        excludedAssignees: [
          "Aki",
          "Ren",
          "Mina",
          "Kai",
          "person-a",
          "person-b",
        ],
      },
      new Set(),
    ).map((r) => r.node.item.id),
  ).toEqual([item.id]);
});
test("統合した親を一度展開すれば全メンバーの子を表示する", () => {
  const { plan } = data();
  const rows = visibleRows(plan, filters, new Set([1, 107]));
  expect(rows.filter((r) => r.node.item.title === "共通Task")).toHaveLength(2);
  expect(rows.filter((r) => r.node.item.id === 101)).toHaveLength(1);
});
test("Epic選択時に祖先を含め、Featureを飛ばしてUSへつなぐ", () => {
  const value = items.map((i) =>
    i.type === "Feature" ? { ...i, parentId: 900 } : i,
  );
  value.push({
    ...items[0],
    id: 900,
    type: "Epic",
    parentId: 999,
    iterationPath: sprints[5].path,
  });
  const plan = buildPlan(
    { items: value, seedIds: [202, 302], warnings: [] },
    sprints,
    [1, 3],
    { includeEpics: true },
  );
  const rows = visibleRows(
    plan,
    { ...filters, excludedTypes: ["Feature", "Bug"] },
    new Set([900, 1, 2, 101, 104]),
  );
  expect(plan.roots.map((n) => n.item.id)).toEqual([900]);
  expect(plan.roots[0].interval).toEqual([1, 3]);
  expect(plan.warnings).toEqual([]);
  expect(rows.map((r) => [r.node.item.id, r.depth])).toEqual([
    [900, 0],
    [101, 1],
    [202, 2],
    [104, 1],
    [302, 2],
  ]);
});
