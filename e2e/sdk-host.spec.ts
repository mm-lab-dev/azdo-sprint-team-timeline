import {
  backlogFixture,
  bugCategoriesFixture,
  typeMetadataFixture,
} from "../fixtures/backlogs";
import { expect, Page, test } from "@playwright/test";
import { items, sprints } from "../fixtures/mock";
import type { Item } from "../src/app/domain/model";

async function openSdkHost(
  page: Page,
  mode: "success" | "empty-once" | "forbidden" | "no-project" = "success",
  culture = "ja-JP",
  identity = { hostId: "host-id", userId: "user-id" },
  configuration = backlogFixture(),
  data: Item[] = [],
  metadata: {
    value: {
      name: string;
      color: string;
      states?: { name: string; color: string }[];
    }[];
  } = typeMetadataFixture,
) {
  let teamRequests = 0;
  await page.route("**/__api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/__api/_apis/projects/project-id/teams") {
      teamRequests++;
      if (mode === "forbidden") return route.fulfill({ status: 403, json: {} });
      const value =
        mode === "empty-once" && teamRequests === 1
          ? []
          : [{ id: "alpha", name: "Platform Team" }];
      return route.fulfill({ json: { count: value.length, value } });
    }
    if (path === "/__api/project-id/alpha/_apis/work/teamsettings/iterations")
      return route.fulfill({
        json: {
          value: sprints.map((s) => ({
            ...s,
            attributes: { startDate: s.start, finishDate: s.finish },
          })),
        },
      });
    if (
      path === "/__api/project-id/alpha/_apis/work/teamsettings/teamfieldvalues"
    )
      return route.fulfill({
        json: {
          field: { referenceName: "System.AreaPath" },
          values: [{ value: "Demo\\Platform", includeChildren: true }],
        },
      });
    if (path.endsWith("/backlogconfiguration"))
      return route.fulfill({ json: configuration });
    if (path.endsWith("/workitemtypecategories"))
      return route.fulfill({ json: bugCategoriesFixture });
    if (path.endsWith("/workitemtypes"))
      return route.fulfill({ json: metadata });
    if (path === "/__api/project-id/_apis/wit/wiql") {
      const query = route.request().postDataJSON().query as string;
      return route.fulfill({
        json: {
          workItems: data
            .filter(
              (i) =>
                query.includes(`'${i.type}'`) &&
                query.includes(`'${i.iterationPath}'`),
            )
            .map((i) => ({ id: i.id })),
        },
      });
    }
    if (path.endsWith("/workitemsbatch")) {
      const ids = route.request().postDataJSON().ids as number[];
      return route.fulfill({
        json: {
          value: data
            .filter((i) => ids.includes(i.id))
            .map((i) => ({
              id: i.id,
              fields: {
                "System.TeamProject": i.project,
                "System.WorkItemType": i.type,
                "System.Title": i.title,
                "System.State": i.state,
                "System.AreaPath": i.areaPath,
                "System.IterationPath": i.iterationPath,
                "System.Parent": i.parentId,
                "Microsoft.VSTS.Scheduling.OriginalEstimate":
                  i.originalEstimate,
                "Microsoft.VSTS.Scheduling.RemainingWork": i.remainingWork,
              },
            })),
        },
      });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await page.route("**/__sdk-host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><html><body></body></html>",
    }),
  );
  await page.goto("/__sdk-host");
  await page.evaluate(
    ({ culture, mode, identity }) => {
      const proxy = (id: number) => ({ __proxyFunctionId: id });
      window.addEventListener("message", (event) => {
        if (typeof event.data !== "string") return;
        let request: {
          id: number;
          methodName?: string;
          params?: unknown[];
          handshakeToken?: string;
        };
        try {
          request = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!request.methodName) return;
        let result: unknown = null;
        if (request.methodName === "initialHandshake")
          result = {
            contributionId:
              "mm-lab.azdo-sprint-timeline.azdo-sprint-timeline-hub",
            context: {
              pageContext: {
                globalization: { culture },
                webContext: { project: { id: "project-id", name: "Demo" } },
              },
              extension: {
                id: "mm-lab.azdo-sprint-timeline",
                publisherId: "mm-lab",
                extensionId: "azdo-sprint-timeline",
                version: "0.1.1",
              },
              host: {
                id: identity.hostId,
                name: "Demo",
                type: 4,
                isHosted: true,
              },
              user: { id: identity.userId, displayName: "Demo user" },
            },
          };
        else if (request.methodName === "getService") {
          if (request.params?.[0] === "ms.vss-tfs-web.tfs-page-data-service")
            result = { getProject: proxy(1) };
          else if (request.params?.[0] === "ms.vss-features.location-service")
            result = { getResourceAreaLocation: proxy(2) };
          else result = { openWorkItem: proxy(3) };
        } else if (request.methodName === "proxy1")
          result =
            mode === "no-project" ? null : { id: "project-id", name: "Demo" };
        else if (request.methodName === "proxy2") {
          result = location.origin + "/__api/";
        } else if (request.methodName === "getAccessToken")
          result = { token: "test-token" };
        (event.source as Window).postMessage(
          JSON.stringify({
            id: request.id,
            result,
            handshakeToken: request.handshakeToken,
          }),
          event.origin,
        );
      });
      const frame = document.createElement("iframe");
      frame.src = "/";
      frame.title = "Extension";
      frame.style.cssText = "width:100%;height:900px;border:0";
      document.body.appendChild(frame);
    },
    { culture, mode, identity },
  );
  return { app: page.frameLocator("iframe"), teamRequests: () => teamRequests };
}

test("実SDKのiframeとブラウザー標準fetchでTeamとSprintを取得する", async ({
  page,
}) => {
  const host = await openSdkHost(page);
  await expect(host.app.getByLabel("Team", { exact: true })).toHaveValue(
    "alpha",
  );
  await expect(
    host.app.getByLabel("Team", { exact: true }).locator("option"),
  ).toHaveText(["Platform Team"]);
  await expect(
    host.app.getByLabel("開始 Sprint", { exact: true }).locator("option"),
  ).toHaveCount(sprints.length);
  await expect(host.app.getByText("READ ONLY", { exact: true })).toBeVisible();
  expect(host.teamRequests()).toBe(1);
});

test("Team一覧0件の表示と更新による再取得", async ({ page }) => {
  const host = await openSdkHost(page, "empty-once");
  await expect(
    host.app.getByText("チーム一覧が0件でした。", { exact: false }),
  ).toBeVisible();
  await host.app.getByRole("button", { name: "更新", exact: false }).click();
  await expect(host.app.getByLabel("Team", { exact: true })).toHaveValue(
    "alpha",
  );
  expect(host.teamRequests()).toBe(2);
});

test("Team取得403を空の計画として扱わない", async ({ page }) => {
  const host = await openSdkHost(page, "forbidden");
  await expect(host.app.getByRole("alert")).toContainText("チーム一覧");
  await expect(host.app.getByRole("alert")).toContainText("HTTP 403");
  await host.app.getByRole("button", { name: "更新", exact: false }).click();
  await expect.poll(host.teamRequests).toBe(2);
  await expect(host.app.getByRole("alert")).toContainText("HTTP 403");
});

test("ブラウザーよりホストの言語を優先し、手動選択と自動への復帰を保持する", async ({
  page,
}) => {
  let host = await openSdkHost(page, "success", "en-US");
  await expect(
    host.app.getByLabel("Start Sprint", { exact: true }),
  ).toBeVisible();
  await expect(host.app.locator("html")).toHaveAttribute("lang", "en");
  await host.app
    .getByLabel("Language / 言語", { exact: true })
    .selectOption("ja");
  await expect(
    host.app.getByLabel("開始 Sprint", { exact: true }),
  ).toBeVisible();
  expect(host.teamRequests()).toBe(1);
  host = await openSdkHost(page, "success", "en-US");
  await expect(
    host.app.getByLabel("開始 Sprint", { exact: true }),
  ).toBeVisible();
  await host.app
    .getByLabel("Language / 言語", { exact: true })
    .selectOption("auto");
  await expect(
    host.app.getByLabel("Start Sprint", { exact: true }),
  ).toBeVisible();
  expect(host.teamRequests()).toBe(1);
});

test("ホスト言語で取得エラーを表示し、再取得せず翻訳を切り替える", async ({
  page,
}) => {
  const host = await openSdkHost(page, "forbidden", "en-US");
  await expect(host.app.getByRole("alert")).toContainText(
    "Team list: Access denied",
  );
  await expect(host.app.getByRole("alert")).toContainText("HTTP 403");
  await host.app
    .getByLabel("Language / 言語", { exact: true })
    .selectOption("ja");
  await expect(host.app.getByRole("alert")).toContainText(
    "チーム一覧: 権限不足",
  );
  expect(host.teamRequests()).toBe(1);
});

test("SDK接続中の初期化失敗もホスト言語で表示する", async ({ page }) => {
  const host = await openSdkHost(page, "no-project", "en-US");
  await expect(host.app.locator("body")).toHaveText(
    "Initialization failed. Reload this extension from its Azure DevOps hub.",
  );
  await expect(host.app.locator("html")).toHaveAttribute("lang", "en");
});

test("実SDKの利用者・組織情報ごとにフィルター設定を分離する", async ({
  page,
}) => {
  let host = await openSdkHost(page);
  await expect(
    host.app.getByLabel("開始 Sprint", { exact: true }),
  ).toBeVisible();
  await host.app
    .getByRole("checkbox", { name: "種類 Feature", exact: true })
    .uncheck();
  host = await openSdkHost(page, "success", "ja-JP", {
    hostId: "host-id",
    userId: "other-user",
  });
  await expect(
    host.app.getByRole("checkbox", { name: "種類 Feature", exact: true }),
  ).toBeChecked();
  host = await openSdkHost(page, "success", "ja-JP", {
    hostId: "other-host",
    userId: "user-id",
  });
  await expect(
    host.app.getByRole("checkbox", { name: "種類 Feature", exact: true }),
  ).toBeChecked();
  host = await openSdkHost(page);
  await expect(
    host.app.getByRole("checkbox", { name: "種類 Feature", exact: true }),
  ).not.toBeChecked();
});

for (const requirement of [
  "Issue",
  "User Story",
  "Product Backlog Item",
  "Requirement",
  "Request",
]) {
  test(
    requirement + "の設定からフィルター・期間・進捗・保存を反映する",
    async ({ page }) => {
      await page.clock.setFixedTime(new Date("2026-12-08T00:00:00Z"));
      const custom = requirement === "Request";
      const task = custom ? "Activity" : "Task";
      const config = backlogFixture(requirement, "off", task);
      if (custom) {
        config.requirementBacklog.color = "101010";
        config.taskBacklog.color = "f0e000";
      }
      const data: Item[] = [
        {
          ...items[1],
          type: requirement,
          parentId: undefined,
          iterationPath: "Demo",
        },
        {
          ...items[2],
          type: task,
          iterationPath: sprints[4].path,
          originalEstimate: 10,
          remainingWork: 5,
        },
      ];
      let host = await openSdkHost(
        page,
        "success",
        "ja-JP",
        { hostId: "host-id", userId: "user-id" },
        config,
        data,
      );
      const label = requirement;
      await expect(
        host.app.getByRole("checkbox", { name: "種類 " + label, exact: true }),
      ).toBeChecked();
      await expect(
        host.app.getByRole("checkbox", { name: "種類 Bug", exact: true }),
      ).toHaveCount(0);
      await expect(
        host.app.locator('[data-item-id="101"] .progress-value'),
      ).toContainText("50%");
      await host.app
        .getByRole("button", { name: "すべて展開", exact: true })
        .click();
      await expect(host.app.locator('[data-item-id="201"]')).toBeVisible();
      if (custom) {
        await expect(
          host.app.locator('[data-item-id="101"] .bar').first(),
        ).toHaveCSS("background-color", "rgb(16, 16, 16)");
        await expect(
          host.app.locator('[data-item-id="101"] .progress-value').first(),
        ).toHaveCSS("color", "rgb(255, 255, 255)");
        await expect(
          host.app.locator('[data-item-id="201"] .bar').first(),
        ).toHaveCSS("color", "rgb(24, 32, 48)");
        await host.app
          .locator("body")
          .screenshot({ path: "artifacts/custom-backlog-light.png" });
        await host.app.locator("html").evaluate((html) => {
          (html as HTMLElement).dataset["hostTheme"] = "dark";
        });
        await host.app
          .locator("body")
          .screenshot({ path: "artifacts/custom-backlog-dark.png" });
      }
      await host.app
        .getByRole("checkbox", { name: "種類 " + label, exact: true })
        .uncheck();
      await expect(host.app.locator('[data-item-id="101"]')).toHaveCount(0);
      await expect(host.app.locator('[data-item-id="201"]')).toBeVisible();
      host = await openSdkHost(
        page,
        "success",
        "ja-JP",
        { hostId: "host-id", userId: "user-id" },
        config,
        data,
      );
      await expect(
        host.app.getByRole("checkbox", { name: "種類 " + label, exact: true }),
      ).not.toBeChecked();
      await expect(host.app.locator('[data-item-id="101"]')).toHaveCount(0);
      await expect(host.app.locator('[data-item-id="201"]')).toBeVisible();
    },
  );
}

test("カスタム状態の色はタイプ別のAPI設定に従い、欠損時は中立色で表示する", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-08T00:00:00Z"));
  const data: Item[] = [
    {
      ...items[1],
      type: "Request",
      state: "Review",
      parentId: undefined,
      iterationPath: "Demo",
    },
    {
      ...items[2],
      type: "Activity",
      state: "Review",
      iterationPath: sprints[4].path,
    },
    {
      ...items[2],
      id: 202,
      title: "Unknown state",
      type: "Activity",
      state: "Unlisted",
      iterationPath: sprints[4].path,
    },
  ];
  const host = await openSdkHost(
    page,
    "success",
    "en-US",
    { hostId: "host-id", userId: "user-id" },
    backlogFixture("Request", "off", "Activity"),
    data,
    {
      value: [
        {
          name: "Request",
          color: "009ccc",
          states: [{ name: "Review", color: "18A020" }],
        },
        {
          name: "Activity",
          color: "f0e000",
          states: [{ name: "Review", color: "C01280" }],
        },
      ],
    },
  );
  await host.app
    .getByRole("button", { name: "Expand all", exact: true })
    .click();
  const request = host.app.locator('[data-item-id="101"] .item-state');
  const activity = host.app.locator('[data-item-id="201"] .item-state');
  const unknown = host.app.locator('[data-item-id="202"] .item-state');
  await expect(request).toHaveText("Review");
  await expect(activity).toHaveText("Review");
  await expect(request).toHaveCSS("--state-color", "#18A020");
  await expect(activity).toHaveCSS("--state-color", "#C01280");
  await expect(unknown).toHaveText("Unlisted");
  expect(
    await unknown.evaluate((el) =>
      (el as HTMLElement).style.getPropertyValue("--state-color"),
    ),
  ).toBe("");
  expect(
    await request.evaluate(
      (el) => getComputedStyle(el, "::before").backgroundColor,
    ),
  ).toBe("rgb(24, 160, 32)");
  expect(
    await activity.evaluate(
      (el) => getComputedStyle(el, "::before").backgroundColor,
    ),
  ).toBe("rgb(192, 18, 128)");
  await host.app.locator("html").evaluate((el) => {
    (el as HTMLElement).dataset["hostTheme"] = "dark";
  });
  expect(
    await request.evaluate(
      (el) => getComputedStyle(el, "::before").backgroundColor,
    ),
  ).toBe("rgb(24, 160, 32)");
  await expect(unknown).toBeVisible();
});
