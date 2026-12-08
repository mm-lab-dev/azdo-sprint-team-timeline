import {
  aggregateEffort,
  completionPercent,
  emptyEffort,
  sumEffort,
  barEffort,
} from "./effort";
import { buildPlan, visibleRows } from "./plan";
import { items, sprints } from "../../../fixtures/mock";
const task = items.find((i) => i.id === 201)!;

test("USは子孫Taskの工数をSprintごとに合算し、US自身や他Sprintを混ぜない", () => {
  const story = {
    ...items[1],
    iterationPath: sprints[2].path,
    originalEstimate: 1000,
    remainingWork: 999,
  };
  const data = [
    items[0],
    story,
    { ...task, originalEstimate: 10, remainingWork: 5 },
    { ...task, id: 207, originalEstimate: 30, remainingWork: 0 },
    {
      ...task,
      id: 208,
      iterationPath: sprints[3].path,
      originalEstimate: 20,
      remainingWork: 15,
    },
    { ...task, id: 209, originalEstimate: undefined },
    {
      ...task,
      id: 210,
      parentId: 201,
      iterationPath: sprints[3].path,
      originalEstimate: 10,
      remainingWork: 15,
    },
    { ...story, id: 107 },
    {
      ...task,
      id: 211,
      parentId: 107,
      originalEstimate: 10,
      remainingWork: 10,
    },
  ];
  const plan = buildPlan(
    { items: data, seedIds: [201, 207, 208, 209, 210, 211], warnings: [] },
    sprints,
    [1, 3],
  );
  const node = plan.roots[0].children.find((n) => n.item.id === 101)!;
  expect(barEffort([node], 1)).toEqual({
    original: 40,
    remaining: 5,
    estimatedCount: 2,
    missingCount: 1,
  });
  expect(completionPercent(barEffort([node], 1))).toBe(87.5);
  expect(completionPercent(barEffort([node], 2))).toBeNull();
  expect(barEffort([node], 3)).toEqual({
    original: 30,
    remaining: 30,
    estimatedCount: 2,
    missingCount: 0,
  });
  expect(completionPercent(barEffort([node], 3))).toBe(0);
  const rows = visibleRows(
    plan,
    {
      search: "",
      excludedTypes: ["Epic", "Feature", "Bug", "Task"],
      excludedStates: [],
      excludedAssignees: [],
    },
    new Set(),
  );
  expect(rows).toHaveLength(1);
  expect(completionPercent(barEffort(rows[0].members, 1))).toBe(70);
  const before = [...node.taskEffortBySprint].map(([index, effort]) => [
    index,
    { ...effort },
  ]);
  visibleRows(
    plan,
    {
      search: "",
      excludedTypes: ["Epic", "Feature", "Bug", "Task"],
      excludedStates: ["Active", "New"],
      excludedAssignees: [],
    },
    new Set(),
  );
  expect([...node.taskEffortBySprint]).toEqual(before);
  for (const type of ["Epic", "Feature"])
    expect(
      completionPercent(
        barEffort(
          [{ ...node, item: { ...node.item, type, role: undefined } }],
          1,
        ),
      ),
    ).toBeNull();
});

test("子なし・全工数欠損・合計見積0のUSに割合を捏造しない", () => {
  const story = { ...items[1], originalEstimate: 10, remainingWork: 5 };
  const plan = buildPlan(
    {
      items: [
        items[0],
        story,
        { ...story, id: 107 },
        { ...story, id: 108 },
        { ...task, id: 207, parentId: 107, originalEstimate: undefined },
        {
          ...task,
          id: 208,
          parentId: 108,
          originalEstimate: 0,
          remainingWork: 0,
        },
      ],
      seedIds: [101, 207, 208],
      warnings: [],
    },
    sprints,
    [1, 3],
  );
  for (const node of plan.roots[0].children)
    expect(completionPercent(barEffort([node], 1))).toBeNull();
});
test("完了率はOriginalからRemainingを引く。負数・100%超も丸め込まない", () => {
  for (const [remainingWork, expected] of [
    [5, 50],
    [0, 100],
    [15, -50],
    [-2, 120],
  ]) {
    expect(
      completionPercent(
        aggregateEffort({ ...task, originalEstimate: 10, remainingWork }, []),
      ),
    ).toBe(expected);
  }
});
test("Originalが0・未設定、片方だけ設定なら割合を捏造しない", () => {
  expect(completionPercent(emptyEffort())).toBeNull();
  expect(
    completionPercent(
      aggregateEffort({ ...task, originalEstimate: 0, remainingWork: 0 }, []),
    ),
  ).toBeNull();
  expect(
    completionPercent(
      aggregateEffort({ ...task, originalEstimate: undefined }, []),
    ),
  ).toBeNull();
  expect(
    completionPercent(
      aggregateEffort({ ...task, remainingWork: undefined }, []),
    ),
  ).toBeNull();
  expect(
    completionPercent(aggregateEffort({ ...task, originalEstimate: -1 }, [])),
  ).toBeNull();
});
test("親は子Taskの値を加算し、割合の単純平均や親フィールドの二重計上をしない", () => {
  const one = aggregateEffort(
    { ...task, originalEstimate: 10, remainingWork: 5 },
    [],
  );
  const two = aggregateEffort(
    { ...task, id: 207, originalEstimate: 30, remainingWork: 0 },
    [],
  );
  const story = aggregateEffort(
    { ...items[1], originalEstimate: 1000, remainingWork: 999 },
    [one, two],
  );
  expect(story).toEqual({
    original: 40,
    remaining: 5,
    estimatedCount: 2,
    missingCount: 0,
  });
  expect(completionPercent(story)).toBe(87.5);
  expect(completionPercent(sumEffort([one, two]))).toBe(87.5);
});
test("見積なしTaskを数え、計算できる項目だけの参考値と区別する", () => {
  const effort = aggregateEffort(items[1], [
    aggregateEffort({ ...task, originalEstimate: 10, remainingWork: 5 }, []),
    aggregateEffort({ ...task, id: 207, originalEstimate: undefined }, []),
  ]);
  expect(effort).toMatchObject({ estimatedCount: 1, missingCount: 1 });
  expect(completionPercent(effort)).toBe(50);
});
test("表示種類・状態フィルター・行統合は元の期間と親の工数集約を変えない", () => {
  const story = items[1];
  const feature = items[0];
  const children = [
    { ...task, originalEstimate: 10, remainingWork: 5 },
    {
      ...task,
      id: 207,
      iterationPath: sprints[2].path,
      state: "Closed",
      originalEstimate: 30,
      remainingWork: 0,
    },
  ];
  const plan = buildPlan(
    { items: [feature, story, ...children], seedIds: [201, 207], warnings: [] },
    sprints,
    [1, 3],
  );
  const before = JSON.stringify(plan);
  visibleRows(
    plan,
    {
      search: "",
      excludedTypes: ["Epic", "Feature", "User Story", "Bug"],
      excludedStates: ["Active", "New"],
      excludedAssignees: [],
    },
    new Set(),
  );
  expect(completionPercent(plan.roots[0].effort)).toBe(87.5);
  expect(plan.roots[0].interval).toEqual([1, 2]);
  expect(JSON.stringify(plan)).toBe(before);
});
