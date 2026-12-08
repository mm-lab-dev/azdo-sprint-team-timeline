import {
  backlogFixture,
  bugCategoriesFixture,
  typeMetadataFixture,
} from "../fixtures/backlogs";
import { expect, Page, test } from "@playwright/test";
import { items, sprints } from "../fixtures/mock";
import {
  defaultWidgetOptions,
  WidgetOptions,
} from "../src/app/dashboard/settings";

type RpcResult = {
  result?: {
    statusType?: number;
    isValid?: boolean;
    customSettings?: { data: string };
  };
  error?: { message?: string; isValid?: boolean };
};

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

test("縦スクロール境界でもウィジェットの縮尺が振動しない", async ({ page }) => {
  const host = await openHost(page);
  await page.locator("iframe").evaluate((element) => {
    element.style.width = "480px";
  });
  await host.invoke("load", [
    settings({
      ...defaultWidgetOptions(),
      teamId: "alpha",
      filters: {
        ...defaultWidgetOptions().filters,
        excludedTypes: [] as WidgetOptions["filters"]["excludedTypes"],
      },
    }),
  ]);
  const viewport = host.app.locator(".timeline-scroll");
  // Force a classic scrollbar so headless/overlay scrollbar settings cannot
  // hide the width feedback loop exercised by this regression.
  const boundary = await viewport.evaluate(async (element) => {
    const frame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const settle = async () => {
      for (let i = 0; i < 8; i++) await frame();
    };
    element.style.scrollbarWidth = "auto";
    element.style.scrollbarGutter = "auto";
    element.style.overflowY = "hidden";
    await settle();
    const table = element.querySelector<HTMLElement>(".timeline")!;
    const wide = {
      width: element.clientWidth,
      height: table.getBoundingClientRect().height,
    };
    element.style.overflowY = "scroll";
    await settle();
    const narrow = {
      width: element.clientWidth,
      height: table.getBoundingClientRect().height,
    };
    const chrome = window.innerHeight - element.clientHeight;
    element.style.removeProperty("scrollbar-gutter");
    return {
      wide,
      narrow,
      height: Math.ceil(chrome + (wide.height + narrow.height) / 2),
    };
  });
  expect(boundary.wide.width - boundary.narrow.width).toBeGreaterThan(0);
  expect(boundary.wide.height - boundary.narrow.height).toBeGreaterThan(2);
  const overflowStates = new Set<boolean>();
  for (const offset of [0, -2, 2, -40, 40]) {
    await page.locator("iframe").evaluate((element, height) => {
      element.style.height = `${height}px`;
    }, boundary.height + offset);
    await viewport.evaluate((element) =>
      element.style.removeProperty("overflow-y"),
    );
    const samples = await viewport.evaluate(async (element) => {
      const values: string[] = [];
      const table = element.querySelector<HTMLElement>(".timeline")!;
      for (let i = 0; i < 60; i++) {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        if (i >= 15)
          values.push(
            `${element.clientWidth}:${getComputedStyle(table).zoom}:${element.scrollHeight > element.clientHeight}`,
          );
      }
      return [...new Set(values)];
    });
    expect(samples).toHaveLength(1);
    overflowStates.add(samples[0].endsWith(":true"));
    expect(
      await viewport.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);
  }
  expect([...overflowStates].sort()).toEqual([false, true]);
});

test("3×3を含むウィジェット幅にチャートを縮小し、縦スクロールを維持する", async ({
  page,
}) => {
  const host = await openHost(page);
  const options = {
    ...defaultWidgetOptions(),
    teamId: "alpha",
    sprintCount: 4,
    filters: {
      ...defaultWidgetOptions().filters,
      excludedTypes: [] as WidgetOptions["filters"]["excludedTypes"],
    },
  };
  await host.invoke("load", [
    { ...settings(options), size: { rowSpan: 3, columnSpan: 3 } },
  ]);
  const viewport = host.app.locator(".timeline-scroll");
  const table = host.app.getByRole("table");
  const fitted = () =>
    viewport.evaluate((element) => element.scrollWidth - element.clientWidth);
  for (const width of [480, 320, 960, 480]) {
    await page.locator("iframe").evaluate((frame, width) => {
      frame.style.width = `${width}px`;
      frame.style.height = "480px";
    }, width);
    await expect.poll(fitted).toBeLessThanOrEqual(1);
    await expect
      .poll(async () =>
        Number(
          await table.evaluate((element) => getComputedStyle(element).zoom),
        ),
      )
      .toBeLessThanOrEqual(1);
    if (width < 640) {
      await expect
        .poll(async () =>
          Number(
            await table.evaluate((element) => getComputedStyle(element).zoom),
          ),
        )
        .toBeLessThan(1);
    }
  }
  await page.locator("iframe").evaluate((element) => {
    element.style.height = "360px";
  });
  await expect
    .poll(() =>
      viewport.evaluate(
        (element) => element.scrollHeight > element.clientHeight,
      ),
    )
    .toBe(true);
  await viewport.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  expect(
    await viewport.evaluate((element) => element.scrollTop),
  ).toBeGreaterThan(0);
  await viewport.evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.locator("iframe").screenshot({ path: "artifacts/widget-3x3.png" });
  await host.invoke("reload", [settings({ ...options, sprintCount: 1 })]);
  await expect
    .poll(async () =>
      Number(await table.evaluate((element) => getComputedStyle(element).zoom)),
    )
    .toBe(1);
  await expect.poll(fitted).toBeLessThanOrEqual(1);
});

test("設定iframeの高さが読み込み・フィルター開閉・横幅に追従する", async ({
  page,
}) => {
  const host = await openHost(page, true);
  await host.invoke("load", [
    settings({ ...defaultWidgetOptions(), teamId: "alpha" }),
    { notify: { __proxyFunctionId: 4 } },
  ]);
  const content = host.app.locator("main.widget-configuration");
  const fitted = async () => {
    const bounds = await content.boundingBox();
    const frame = await page.locator("iframe").boundingBox();
    return Math.abs(bounds!.height - frame!.height);
  };
  await expect.poll(fitted).toBeLessThanOrEqual(1);
  const expanded = (await page.locator("iframe").boundingBox())!.height;
  expect(expanded).toBeGreaterThan(500);
  const summary = host.app.locator("details.multi-filter summary").first();
  await summary.click();
  await expect.poll(fitted).toBeLessThanOrEqual(1);
  await expect
    .poll(async () => (await page.locator("iframe").boundingBox())!.height)
    .toBeLessThan(expanded);
  await summary.click();
  await expect
    .poll(async () => (await page.locator("iframe").boundingBox())!.height)
    .toBe(expanded);
  await page.locator("iframe").evaluate((frame) => {
    frame.style.width = "320px";
  });
  await expect.poll(fitted).toBeLessThanOrEqual(1);
  await expect
    .poll(() =>
      page.evaluate(() => (window as TestHost).dashboardResizes.at(-1)?.[0]),
    )
    .toBe(320);
  const calls = await page.evaluate(
    () => (window as TestHost).dashboardResizes.length,
  );
  await page.waitForTimeout(150);
  expect(
    await page.evaluate(() => (window as TestHost).dashboardResizes.length),
  ).toBe(calls);
});
type TestHost = Window & {
  dashboardReady: boolean;
  dashboardEvents: { event: string; payload: { data: { data: string } } }[];
  dashboardOpened: number[];
  dashboardResizes: number[][];
  dashboardCall: (
    method: string,
    args: unknown[],
    short?: boolean,
  ) => Promise<RpcResult>;
};
const settings = (
  options: WidgetOptions | null,
  name = "Sprint Team Timeline",
) => ({
  name,
  size: { rowSpan: 3, columnSpan: 4 },
  customSettings: { data: options ? JSON.stringify(options) : "" },
});
async function openHost(
  page: Page,
  configuration = false,
  forbidden = false,
  delayBeta = false,
  data = { items },
) {
  const batches: number[][] = [];
  const queries: string[] = [];
  const settingsRequests: string[] = [];
  await page.clock.setFixedTime(new Date("2026-11-20T12:00:00Z"));
  await page.route("**/__api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/teams"))
      return route.fulfill({
        json: {
          value: [
            { id: "alpha", name: "Platform Team" },
            { id: "beta", name: "Experience Team" },
          ],
        },
      });
    if (path.endsWith("/iterations")) {
      settingsRequests.push(path);
      if (delayBeta && path.includes("/beta/"))
        await new Promise((resolve) => setTimeout(resolve, 250));
      return route.fulfill({
        json: {
          value: sprints.map((s) => ({
            ...s,
            attributes: { startDate: s.start, finishDate: s.finish },
          })),
        },
      });
    }
    if (path.endsWith("/teamfieldvalues"))
      return route.fulfill({
        json: {
          field: { referenceName: "System.AreaPath" },
          values: [
            {
              value: path.includes("/beta/")
                ? "Demo\\Experience"
                : "Demo\\Platform",
              includeChildren: true,
            },
          ],
        },
      });
    if (path.endsWith("/backlogconfiguration"))
      return route.fulfill({ json: backlogFixture() });
    if (path.endsWith("/workitemtypecategories"))
      return route.fulfill({ json: bugCategoriesFixture });
    if (path.endsWith("/workitemtypes"))
      return route.fulfill({ json: typeMetadataFixture });
    if (path.endsWith("/wiql")) {
      if (forbidden) return route.fulfill({ status: 403, json: {} });
      const query = (route.request().postDataJSON() as { query: string }).query;
      queries.push(query);
      const sprint = sprints.find((s) =>
        query.includes("[System.IterationPath] = '" + s.path + "'"),
      );
      const area = query.includes("Demo\\Experience")
        ? "Demo\\Experience"
        : "Demo\\Platform";
      return route.fulfill({
        json: {
          workItems: data.items
            .filter(
              (i) =>
                i.id !== 106 &&
                ["User Story", "Bug", "Task"].includes(i.type) &&
                i.iterationPath === sprint?.path &&
                (i.areaPath === area || i.areaPath.startsWith(area + "\\")),
            )
            .map((i) => ({ id: i.id })),
        },
      });
    }
    if (path.endsWith("/workitemsbatch")) {
      const ids = (route.request().postDataJSON() as { ids: number[] }).ids;
      batches.push(ids);
      return route.fulfill({
        json: {
          value: data.items
            .filter((i) => ids.includes(i.id))
            .map((i) => ({
              id: i.id,
              fields: {
                "System.WorkItemType": i.type,
                "System.Title": i.title,
                "System.State": i.state,
                "System.TeamProject": i.project,
                "System.IterationPath": i.iterationPath,
                "System.AreaPath": i.areaPath,
                "System.AssignedTo": i.assignedTo
                  ? { id: "person-" + i.assignedTo, displayName: i.assignedTo }
                  : undefined,
                "Microsoft.VSTS.Scheduling.OriginalEstimate":
                  i.originalEstimate,
                "Microsoft.VSTS.Scheduling.RemainingWork": i.remainingWork,
              },
              relations: i.parentId
                ? [
                    {
                      rel: "System.LinkTypes.Hierarchy-Reverse",
                      url:
                        "https://dev.azure.com/demo/_apis/wit/workItems/" +
                        i.parentId,
                    },
                  ]
                : [],
            })),
        },
      });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await page.route("**/__dashboard-host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><html><body style='margin:0'></body></html>",
    }),
  );
  await page.goto("/__dashboard-host");
  await page.evaluate(
    ({ configuration }) => {
      const host = window as TestHost;
      host.dashboardReady = false;
      host.dashboardEvents = [];
      host.dashboardOpened = [];
      const contribution =
        "mm-lab.azdo-sprint-timeline.azdo-sprint-timeline-widget" +
        (configuration ? "-configuration" : "");
      const pending = new Map<number, (result: RpcResult) => void>();
      let nextId = 100000;
      let token: string | undefined;
      const frame = document.createElement("iframe");
      frame.title = "Dashboard extension";
      frame.src = "/?view=" + (configuration ? "widget-config" : "widget");
      frame.style.cssText =
        "display:block;width:" +
        (configuration ? "420px" : "660px") +
        (configuration ? ";height:200px;border:0" : ";height:540px;border:0");
      host.dashboardResizes = [];
      window.addEventListener("message", (event) => {
        if (typeof event.data !== "string") return;
        let request: {
          id: number;
          methodName?: string;
          params?: unknown[];
          handshakeToken?: string;
          result?: RpcResult["result"];
          error?: RpcResult["error"];
        };
        try {
          request = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!request.methodName) {
          const resolve = pending.get(request.id);
          if (resolve) {
            pending.delete(request.id);
            resolve({ result: request.result, error: request.error });
          }
          return;
        }
        token = request.handshakeToken || token;
        let result: unknown = null;
        if (request.methodName === "initialHandshake")
          result = {
            contributionId: contribution,
            context: {
              pageContext: {
                globalization: { culture: "ja-JP" },
                webContext: { project: { id: "project-id", name: "Demo" } },
              },
              extension: {
                id: "mm-lab.azdo-sprint-timeline",
                publisherId: "mm-lab",
                extensionId: "azdo-sprint-timeline",
                version: "0.3.2",
              },
              host: { id: "host-id", name: "Demo", type: 4, isHosted: true },
              user: { id: "user-id", displayName: "Demo user" },
            },
          };
        else if (request.methodName === "getService") {
          const name = request.params?.[0];
          result =
            name === "ms.vss-tfs-web.tfs-page-data-service"
              ? { getProject: { __proxyFunctionId: 1 } }
              : name === "ms.vss-features.location-service"
                ? { getResourceAreaLocation: { __proxyFunctionId: 2 } }
                : { openWorkItem: { __proxyFunctionId: 3 } };
        } else if (request.methodName === "proxy1")
          result = { id: "project-id", name: "Demo" };
        else if (request.methodName === "proxy2")
          result = location.origin + "/__api/";
        else if (request.methodName === "proxy3")
          host.dashboardOpened.push(Number(request.params?.[0]));
        else if (request.methodName === "proxy4")
          host.dashboardEvents.push({
            event: String(request.params?.[0]),
            payload: request.params?.[1] as { data: { data: string } },
          });
        else if (request.methodName === "getAccessToken")
          result = { token: "test-token" };
        else if (request.methodName === "resize") {
          const dimensions = request.params as number[];
          host.dashboardResizes.push(dimensions);
          frame.style.height = dimensions[1] + "px";
        } else if (request.methodName === "notifyLoadSucceeded")
          host.dashboardReady = true;
        (event.source as Window).postMessage(
          JSON.stringify({
            id: request.id,
            result,
            handshakeToken: request.handshakeToken,
          }),
          event.origin,
        );
      });
      host.dashboardCall = (method, args, short = false) =>
        new Promise((resolve) => {
          const id = nextId++;
          pending.set(id, resolve);
          frame.contentWindow!.postMessage(
            JSON.stringify({
              id,
              instanceId: short ? contribution.split(".").at(-1) : contribution,
              methodName: method,
              params: args,
              handshakeToken: token,
            }),
            location.origin,
          );
        });
      document.body.appendChild(frame);
    },
    { configuration },
  );
  await page.waitForFunction(() => (window as TestHost).dashboardReady);
  const invoke = (method: string, args: unknown[] = [], short = false) =>
    page.evaluate(
      ({ method, args, short }) =>
        (window as TestHost).dashboardCall(method, args, short),
      { method, args, short },
    );
  return {
    app: page.frameLocator("iframe"),
    invoke,
    batches,
    queries,
    settingsRequests,
  };
}

test("保存後に見つかる状態・担当者・種類は表示し、除外した値はreload後も隠す", async ({
  page,
}) => {
  const data = { items: [...items] };
  const config = await openHost(page, true, false, false, data);
  const options: WidgetOptions = {
    ...defaultWidgetOptions(),
    teamId: "alpha",
    sprintCount: 2,
    filters: {
      search: "",
      excludedTypes: ["Epic", "Feature"],
      excludedStates: ["Closed"],
      excludedAssignees: ["person-Aki"],
    },
  };
  await config.invoke("load", [
    settings(options),
    { notify: { __proxyFunctionId: 4 } },
  ]);
  const saved = JSON.parse(
    (await config.invoke("onSave")).result!.customSettings!.data,
  ) as WidgetOptions;
  expect(saved.version).toBe(2);
  expect(saved.filters.excludedStates).toEqual(["Closed"]);
  expect(saved.filters.excludedAssignees).toEqual(["person-Aki"]);
  const base = items.find((i) => i.id === 202)!;
  data.items.push(
    {
      ...base,
      id: 808,
      parentId: undefined,
      title: "New state and person",
      state: "Review",
      assignedTo: "Zoe",
    },
    {
      ...base,
      id: 809,
      parentId: undefined,
      type: "Bug",
      title: "New type",
      state: "Review",
      assignedTo: "Zoe",
    },
    {
      ...base,
      id: 810,
      parentId: undefined,
      title: "Excluded state",
      state: "Closed",
      assignedTo: "Zoe",
    },
    {
      ...base,
      id: 811,
      parentId: undefined,
      title: "Excluded person",
      state: "Review",
      assignedTo: "Aki",
    },
  );
  const viewer = await openHost(page, false, false, false, data);
  await viewer.invoke("load", [settings(saved)]);
  await expect(viewer.app.locator('[data-item-id="808"]')).toBeVisible();
  await expect(viewer.app.locator('[data-item-id="809"]')).toBeVisible();
  await expect(
    viewer.app.locator('[data-item-id="810"],[data-item-id="811"]'),
  ).toHaveCount(0);
  data.items = data.items.map((item) =>
    item.id === 808 ? { ...item, state: "Closed" } : item,
  );
  await viewer.invoke("reload", [settings(saved)]);
  await expect(viewer.app.locator('[data-item-id="808"]')).toHaveCount(0);
  data.items = data.items.map((item) =>
    item.id === 808
      ? { ...item, state: "Testing", assignedTo: "Another new person" }
      : item,
  );
  await viewer.invoke("reload", [settings(saved)]);
  await expect(viewer.app.locator('[data-item-id="808"]')).toBeVisible();
});

test("実SDKのウィジェットload/reloadでチャートだけ表示し、現在からN Sprintを取得する", async ({
  page,
}) => {
  const host = await openHost(page);
  const config = {
    ...defaultWidgetOptions(),
    teamId: "alpha",
    sprintCount: 2,
    filters: {
      ...defaultWidgetOptions().filters,
      excludedTypes: [
        "Feature",
        "Bug",
        "Task",
      ] as WidgetOptions["filters"]["excludedTypes"],
    },
  };
  expect(
    (await host.invoke("preload", [settings(config)])).result?.statusType,
  ).toBe(0);
  expect(host.queries).toHaveLength(0);
  expect(
    (await host.invoke("load", [settings(config, "Delivery")])).result
      ?.statusType,
  ).toBe(0);
  await expect(host.app.getByRole("table")).toBeVisible();
  await expect(host.app.locator(".widget-title")).toHaveText("Delivery");
  await expect(host.app.locator(".sprint-heading strong")).toHaveText([
    "Sprint 2",
    "Sprint 3",
  ]);
  await expect(
    host.app.locator(".control-panel, .page-heading, .plan-meta, footer"),
  ).toHaveCount(0);
  await expect(host.app.locator('[data-item-id="900"]')).toBeVisible();
  expect(host.batches.some((b) => b.includes(900))).toBe(true);
  await expect(host.app.locator('[data-item-id="1"]')).toHaveCount(0);
  await expect(host.app.locator('[data-item-id="201"]')).toHaveCount(0);
  await expect(
    host.app.locator('[data-item-id="101"] .progress-value'),
  ).toHaveText("50%");
  await host.app.locator('[data-item-id="101"] .bar').click();
  await expect
    .poll(() => page.evaluate(() => (window as TestHost).dashboardOpened))
    .toEqual([101]);
  await page.clock.setFixedTime(new Date("2026-12-03T12:00:00Z"));
  expect(
    (await host.invoke("reload", [settings(config)], true)).result?.statusType,
  ).toBe(0);
  await expect(host.app.locator(".sprint-heading strong")).toHaveText([
    "Sprint 3",
    "Sprint 4",
  ]);
  expect(
    (
      await host.invoke("reload", [
        settings({
          ...config,
          sprintCount: 1,
          filters: {
            ...config.filters,
            excludedTypes: [
              "Epic",
              "Feature",
              "User Story",
              "Bug",
              "Task",
            ] as WidgetOptions["filters"]["excludedTypes"],
          },
        }),
      ])
    ).result?.statusType,
  ).toBe(0);
  await expect(
    host.app.getByText("表示対象がありません。", { exact: false }),
  ).toBeVisible();
});

test("設定パネルの保存と変更通知をホストへ返し、Hubのブラウザー設定を上書きしない", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'azdo-sprint-timeline.filters.v2:["host-id","project-id","user-id","alpha"]',
      '{"version":2,"excludedTypes":["Feature"],"excludedStates":[],"excludedAssignees":[]}',
    ),
  );
  const host = await openHost(page, true);
  const result = await host.invoke("load", [
    settings(null),
    { notify: { __proxyFunctionId: 4 } },
  ]);
  expect(result.result?.statusType).toBe(0);
  await expect(
    host.app.getByLabel("表示するSprint数", { exact: true }),
  ).toHaveValue("4");
  await expect(host.app.getByRole("table")).toHaveCount(0);
  await host.app.getByLabel("表示するSprint数", { exact: true }).fill("2");
  await host.app
    .getByRole("checkbox", { name: "種類 Epic", exact: true })
    .check();
  await expect(
    host.app.getByRole("button", { name: "更新", exact: true }),
  ).toBeEnabled();
  await host.app
    .getByRole("checkbox", { name: "状態 Closed", exact: true })
    .uncheck();
  await expect(
    host.app.getByRole("checkbox", { name: "状態 Closed", exact: true }),
  ).not.toBeChecked();
  const saved = await host.invoke("onSave");
  expect(saved.result?.isValid).toBe(true);
  const value = JSON.parse(saved.result!.customSettings!.data) as WidgetOptions;
  expect(value.teamId).toBe("alpha");
  expect(value.sprintCount).toBe(2);
  expect(value.filters.excludedTypes).not.toContain("Epic");
  expect(value.filters.excludedStates).toEqual(["Closed"]);
  await expect
    .poll(() =>
      page.evaluate(() => (window as TestHost).dashboardEvents.length),
    )
    .toBeGreaterThan(0);
  const event = await page.evaluate(() =>
    (window as TestHost).dashboardEvents.at(-1)!,
  );
  expect(event.event).toBe("ms.vss-dashboards-web.configurationChange");
  expect(JSON.parse(event.payload.data.data).sprintCount).toBe(2);
  expect(
    await page.evaluate(
      () =>
        JSON.parse(
          localStorage.getItem(
            'azdo-sprint-timeline.filters.v2:["host-id","project-id","user-id","alpha"]',
          )!,
        ).excludedTypes,
    ),
  ).toEqual(["Feature"]);
  await host.app.getByLabel("表示するSprint数", { exact: true }).fill("0");
  await expect(host.app.getByRole("alert")).toContainText("1〜12");
  expect((await host.invoke("onSave")).error?.isValid).toBe(false);
  await host.app.getByLabel("表示するSprint数", { exact: true }).fill("2");
  await expect(
    host.app.getByRole("button", { name: "更新", exact: true }),
  ).toBeEnabled();
  const people = host.app.getByRole("group", {
    name: "担当者フィルター",
    exact: true,
  });
  await people.getByRole("button", { name: "全選択", exact: true }).click();
  const mina = people.getByRole("checkbox", {
    name: "担当者 Mina",
    exact: true,
  });
  await expect(mina).toBeChecked();
  await mina.uncheck();
  await expect(mina).not.toBeChecked();
  await page.clock.setFixedTime(new Date("2026-11-06T12:00:00Z"));
  await host.app.getByLabel("表示するSprint数", { exact: true }).fill("1");
  await expect(
    host.app.getByRole("button", { name: "更新", exact: true }),
  ).toBeEnabled();
  await expect(mina).not.toBeChecked();
  const outside = JSON.parse(
    (await host.invoke("onSave")).result!.customSettings!.data,
  ) as WidgetOptions;
  expect(outside.filters.excludedAssignees).toEqual(["person-Mina"]);
  expect(outside.assigneeNames).toEqual({ "person-Mina": "Mina" });
  const viewer = await openHost(page);
  expect(
    (await viewer.invoke("load", [settings(value)])).result?.statusType,
  ).toBe(0);
  await expect(viewer.app.locator(".sprint-heading strong")).toHaveText([
    "Sprint 2",
    "Sprint 3",
  ]);
  await expect(viewer.app.locator('[data-item-id="900"]')).toBeVisible();
});

test("未設定・破損した設定、参照できないTeam、API権限エラーを区別する", async ({
  page,
}) => {
  const host = await openHost(page);
  expect((await host.invoke("load", [settings(null)])).result?.statusType).toBe(
    2,
  );
  await expect(
    host.app.getByText("ダッシュボードの設定メニューから", { exact: false }),
  ).toBeVisible();
  expect(host.queries).toHaveLength(0);
  const broken = { ...settings(null), customSettings: { data: "bad json" } };
  expect((await host.invoke("reload", [broken])).result?.statusType).toBe(2);
  const config = { ...defaultWidgetOptions(), teamId: "missing-team" };
  expect(
    (await host.invoke("reload", [settings(config)])).error?.message,
  ).toContain("Teamを参照できません");
  const forbidden = await openHost(page, false, true);
  expect(
    (await forbidden.invoke("load", [settings({ ...config, teamId: "alpha" })]))
      .error?.message,
  ).toContain("HTTP 403");
  await expect(forbidden.app.getByRole("alert")).toContainText("権限不足");
});

test("スタンドアロンで小さいウィジェットと設定パネルを表示できる", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await page.goto("/?view=widget&scenario=bugs");
  await expect(page.getByRole("table")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(640);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
  ).toBeLessThanOrEqual(480);
  await page.screenshot({
    path: "artifacts/widget-light.png",
    animations: "disabled",
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({
    path: "artifacts/widget-dark.png",
    animations: "disabled",
  });
  await page.setViewportSize({ width: 400, height: 1000 });
  await page.goto("/?view=widget-config&scenario=bugs");
  await expect(
    page.getByLabel("表示するSprint数", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "担当者 未割当", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(400);
  await page.screenshot({
    path: "artifacts/widget-configuration.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("遅いreloadの応答で新しいウィジェット設定を上書きしない", async ({
  page,
}) => {
  const host = await openHost(page, false, false, true);
  const base = defaultWidgetOptions();
  const slow = host.invoke("load", [
    settings({ ...base, teamId: "beta", sprintCount: 1 }, "Old"),
  ]);
  await expect
    .poll(() => host.settingsRequests.some((path) => path.includes("/beta/")))
    .toBe(true);
  const latest = await host.invoke("reload", [
    settings({ ...base, teamId: "alpha", sprintCount: 2 }, "Latest"),
  ]);
  expect(latest.result?.statusType).toBe(0);
  await slow;
  await expect(host.app.locator(".widget-title")).toHaveText("Latest");
  await expect(host.app.locator(".sprint-heading strong")).toHaveText([
    "Sprint 2",
    "Sprint 3",
  ]);
  await expect(host.app.locator('[data-item-id="1"]')).toBeVisible();
  await expect(host.app.locator('[data-item-id="301"]')).toHaveCount(0);
});

test("保存先Teamがなくても設定パネルで選び直して復旧できる", async ({
  page,
}) => {
  const host = await openHost(page, true);
  const loaded = await host.invoke("load", [
    settings({ ...defaultWidgetOptions(), teamId: "deleted" }),
    { notify: { __proxyFunctionId: 4 } },
  ]);
  expect(loaded.result?.statusType).toBe(0);
  await expect(host.app.getByRole("alert")).toContainText(
    "Teamを参照できません",
  );
  expect((await host.invoke("onSave")).error?.isValid).toBe(false);
  await host.app.getByLabel("Team", { exact: true }).selectOption("alpha");
  await expect(
    host.app.getByRole("button", { name: "更新", exact: true }),
  ).toBeEnabled();
  expect((await host.invoke("onSave")).result?.isValid).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => (window as TestHost).dashboardEvents.length),
    )
    .toBeGreaterThan(0);
});
