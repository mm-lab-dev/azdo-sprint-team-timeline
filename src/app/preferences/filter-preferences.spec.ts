import { Filters } from "../domain/model";
import { unassignedId } from "../domain/assignee";
import {
  defaultFilters,
  FilterPreferences,
  filterStorageKey,
  parseFilters,
} from "./filter-preferences";
const scope = { hostId: "host", projectId: "project", userId: "user" };
function storage() {
  const values = new Map<string, string>();
  return {
    values,
    api: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    },
  };
}
const filters: Filters = {
  search: "not saved",
  excludedTypes: ["Epic"],
  excludedStates: ["Closed"],
  excludedAssignees: ["person-a", unassignedId],
};
test("除外項目だけを保存し、担当者名は除外したIDに限る", () => {
  const data = storage();
  new FilterPreferences(scope, () => data.api).save("team", filters, [
    {
      id: "person-a",
      name: "Aki",
      imageUrl: "https://example.test/avatar.png",
    },
    { id: "person-b", name: "Other person" },
    { id: unassignedId, name: "Unassigned" },
  ]);
  expect(new FilterPreferences(scope, () => data.api).read("team")).toEqual({
    excludedTypes: ["Epic"],
    excludedStates: ["Closed"],
    excludedAssignees: ["person-a", unassignedId],
    assigneeNames: { "person-a": "Aki" },
  });
  const raw = data.values.get(filterStorageKey(scope, "team"))!;
  expect(JSON.parse(raw).version).toBe(2);
  expect(raw).not.toMatch(/not saved|avatar|Other person|Unassigned/);
});
test("空の除外リストは全表示、保存した除外値は再起動後も復元する", () => {
  const data = storage(),
    preferences = new FilterPreferences(scope, () => data.api);
  preferences.save(
    "all",
    {
      search: "",
      excludedTypes: [],
      excludedStates: [],
      excludedAssignees: [],
    },
    [],
  );
  preferences.save("none", filters, []);
  const restored = new FilterPreferences(scope, () => data.api);
  expect(restored.read("all")).toEqual({
    excludedTypes: [],
    excludedStates: [],
    excludedAssignees: [],
    assigneeNames: {},
  });
  expect(restored.read("none").excludedStates).toEqual(["Closed"]);
});
test("組織・プロジェクト・利用者・Teamの設定が混ざらない", () => {
  const data = storage();
  new FilterPreferences(scope, () => data.api).save("team", filters, []);
  for (const separate of [
    { ...scope, hostId: "other" },
    { ...scope, projectId: "other" },
    { ...scope, userId: "other" },
  ])
    expect(
      new FilterPreferences(separate, () => data.api).read("team"),
    ).toEqual(defaultFilters());
  expect(
    new FilterPreferences(scope, () => data.api).read("other-team"),
  ).toEqual(defaultFilters());
});
test.each([
  null,
  "{broken",
  "[]",
  "null",
  '{"version":9}',
  JSON.stringify({
    version: 1,
    types: ["Task"],
    states: ["Active"],
    assignees: ["a"],
  }),
  JSON.stringify({
    version: 2,
    excludedTypes: ["Future type"],
    excludedStates: [],
    excludedAssignees: [],
  }),
  JSON.stringify({
    version: 2,
    excludedTypes: [],
    excludedStates: null,
    excludedAssignees: [],
  }),
])("旧形式・不正な設定を既定値へ戻す: %s", (raw) => {
  expect(parseFilters(raw)).toEqual(defaultFilters());
});
test("除外値の重複と無関係な担当者名を除く", () => {
  expect(
    parseFilters(
      JSON.stringify({
        version: 2,
        ...filters,
        excludedStates: ["Closed", "Closed"],
        assigneeNames: {
          "person-a": "Aki",
          "person-b": "Other",
          [unassignedId]: "Unassigned",
        },
      }),
    ),
  ).toEqual({
    excludedTypes: ["Epic"],
    excludedStates: ["Closed"],
    excludedAssignees: ["person-a", unassignedId],
    assigneeNames: { "person-a": "Aki" },
  });
});
test("ストレージ拒否・容量超過でも同じタブのTeam間で除外設定を維持する", () => {
  const preferences = new FilterPreferences(scope, () => {
    throw new Error("Blocked");
  });
  expect(preferences.read("team")).toEqual(defaultFilters());
  expect(() => preferences.save("team", filters, [])).not.toThrow();
  expect(preferences.read("other")).toEqual(defaultFilters());
  expect(preferences.read("team").excludedStates).toEqual(["Closed"]);
  const quota = new FilterPreferences(scope, () => ({
    getItem: () => null,
    setItem: () => {
      throw new Error("Quota exceeded");
    },
  }));
  expect(() => quota.save("team", filters, [])).not.toThrow();
  expect(quota.read("team").excludedTypes).toEqual(["Epic"]);
});
