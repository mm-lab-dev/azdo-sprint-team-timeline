import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { URL } from "node:url";
process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(".cache/ms-playwright");
process.env.TEMP = resolve(".cache/tmp");
process.env.TMP = process.env.TEMP;
const { chromium } = await import("@playwright/test");
mkdirSync("resources/readme", { recursive: true });
mkdirSync(".cache/tmp", { recursive: true });
const browser = await chromium.launch();
try {
  const icon = await browser.newPage({
    viewport: { width: 128, height: 128 },
    deviceScaleFactor: 1,
  });
  await icon.setContent(readFileSync("resources/icon.svg", "utf8"));
  await icon.addStyleTag({
    content:
      "html,body{margin:0;width:128px;height:128px;background:transparent}svg{display:block}",
  });
  await icon.screenshot({ path: "resources/icon.png", omitBackground: true });
  await icon.close();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1200 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    locale: "en-US",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(15000);
  await page.goto(
    new URL(
      "?scenario=bugs",
      process.env.LISTING_BASE_URL || "http://127.0.0.1:4200",
    ).href,
  );
  await page.getByRole("table").waitFor();
  await page.getByLabel("Language / 言語", { exact: true }).selectOption("en");
  await page.getByLabel("Start Sprint", { exact: true }).selectOption("1");
  await page.getByLabel("End Sprint", { exact: true }).selectOption("3");
  await page.getByRole("checkbox", { name: "Type Epic", exact: true }).check();
  await page.locator('[data-item-id="900"]').waitFor();
  await page.getByRole("table").waitFor();
  await page.getByRole("button", { name: "Expand all", exact: true }).click();
  await page.locator('[data-item-id="205"]').waitFor();
  await page
    .getByRole("button", { name: "Collapse #102", exact: true })
    .click();
  await page.getByRole("button", { name: "Collapse #2", exact: true }).click();
  await page.locator('[data-item-id="501"]').waitFor();
  // Translate synthetic titles only in the listing captures; fixtures remain bilingual test data.
  await page.locator(".item-link > span").evaluateAll((titles) => {
    const english = {
      プラットフォーム改善: "Platform improvements",
      認証基盤の刷新: "Modernize authentication",
      安全にサインインする: "Sign in securely",
      認証フローの設計: "Design authentication flow",
      認証APIの実装: "Implement authentication API",
      セッションを保護する: "Protect user sessions",
      入力エラーを修正する: "Fix input validation errors",
      通知の重複を修正する: "Fix duplicate notifications",
      通知の重複テスト: "Test duplicate notifications",
      通知の修正: "Implement notification fix",
      運用体験を整える: "Improve operations",
      独立した不具合: "Standalone defect",
      監査ログを確認する: "Review audit logs",
      運用手順を整備する: "Document operating procedures",
      運用ガイドの執筆: "Write operations guide",
      トークン更新: "Refresh access tokens",
      セキュリティ検証: "Verify security",
      "将来の認証改善（未計画）": "Future authentication improvements",
      未計画の兄弟Story: "Unplanned sibling story",
      アクセスできない親のStory: "Story with unavailable parent",
      別チームの計画: "Another team's plan",
      サブAreaの作業: "Subarea work",
    };
    for (const title of titles) {
      const original = title.textContent.trim();
      if (!(original in english))
        throw new Error(`Untranslated listing title: ${original}`);
      title.textContent = english[original];
    }
  });
  await page.locator("h1").click();
  await page.screenshot({
    path: "resources/readme/overview.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({
    path: "resources/readme/dark.png",
    fullPage: true,
    animations: "disabled",
  });
  const widget = await browser.newPage({
    viewport: { width: 640, height: 480 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    locale: "ja-JP",
    reducedMotion: "reduce",
  });
  await widget.goto(
    new URL(
      "?view=widget&scenario=bugs",
      process.env.LISTING_BASE_URL || "http://127.0.0.1:4200",
    ).href,
  );
  await widget.getByRole("table").waitFor();
  await widget.screenshot({
    path: "resources/dashboard-preview.png",
    animations: "disabled",
  });
} finally {
  await browser.close();
}
