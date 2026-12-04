import { sprints } from "../../../fixtures/mock";
import {
  defaultWidgetOptions,
  parseWidgetOptions,
  validSprintCount,
  widgetRange,
} from "./settings";

test("現在のSprintを含めて先へN件、未来しかない場合・最後・空の範囲も扱う", () => {
  expect(widgetRange(sprints, 1, "2026-11-20")).toEqual([2, 2]);
  expect(widgetRange(sprints, 4, "2026-11-20")).toEqual([2, 5]);
  expect(widgetRange(sprints, 12, "2026-11-20")).toEqual([2, 5]);
  expect(widgetRange(sprints, 2, "2026-10-01")).toEqual([0, 1]);
  expect(widgetRange(sprints, 4, "2027-02-01")).toEqual([5, 5]);
  expect(widgetRange([], 4, "2026-11-20")).toEqual([0, 0]);
});
test.each([0, 13, -1, 1.5, NaN, Infinity])(
  "無効なSprint件数を拒否: %s",
  (count) => {
    expect(validSprintCount(count)).toBe(false);
  },
);
test("表示設定を復元し、全解除・全選択・未取得の選択肢を保持する", () => {
  const settings = {
    ...defaultWidgetOptions(),
    teamId: "team",
    filters: { search: "demo", types: [], states: [], assignees: ["person-a"] },
    assigneeNames: { "person-a": "Aki", "person-b": "Not selected" },
  };
  expect(parseWidgetOptions(JSON.stringify(settings))).toEqual({
    ...settings,
    assigneeNames: { "person-a": "Aki" },
  });
  expect(
    parseWidgetOptions(
      JSON.stringify({ ...defaultWidgetOptions(), teamId: "team" }),
    ),
  ).toEqual({ ...defaultWidgetOptions(), teamId: "team" });
});
test.each([
  "",
  "bad json",
  "null",
  "[]",
  '{"version":2}',
  JSON.stringify({ ...defaultWidgetOptions(), teamId: "team", sprintCount: 0 }),
  JSON.stringify({
    ...defaultWidgetOptions(),
    teamId: "team",
    filters: { search: "", types: ["Other"], states: null, assignees: null },
  }),
])("未設定・破損・非対応の設定は未設定として扱う: %s", (data) => {
  expect(parseWidgetOptions(data)).toBeNull();
});
