import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(".cache/ms-playwright");
process.env.TEMP = process.env.TMP = resolve(".cache/tmp");
mkdirSync(".cache/tmp", { recursive: true });
mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 32, height: 32 } });
  const icons = {};
  for (const [theme, color] of [
    ["light", "#24292f"],
    ["dark", "#f0f3f6"],
  ]) {
    await page.setContent(`<style>html,body{margin:0;width:32px;height:32px;background:transparent}svg{display:block}</style>
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 16 16">
        <g fill="${color}">
          <rect x="2" y="2.5" width="9" height="2.5" rx=".7"/>
          <rect x="5" y="7" width="9" height="2.5" rx=".7"/>
          <rect x="2" y="11.5" width="6" height="2.5" rx=".7"/>
        </g>
      </svg>`);
    const file = resolve(`resources/hub-icon-${theme}.png`);
    await page.screenshot({ path: file, omitBackground: true });
    icons[theme] =
      `data:image/png;base64,${readFileSync(file).toString("base64")}`;
  }
  await page.setViewportSize({ width: 600, height: 180 });
  await page.setContent(`<!doctype html><html><style>
    *{box-sizing:border-box}body{margin:0;display:flex;font:14px system-ui}
    section{width:300px;height:180px;padding:20px;background:#ededed;color:#24292f}
    section.dark{background:#242424;color:#f0f3f6}
    h2{margin:0 0 20px;font-size:12px;font-weight:400;opacity:.7}
    .row{display:flex;align-items:center;gap:14px}.row img{width:16px;height:16px}
    .zoom{width:40px;height:40px;margin:20px 0 0 30px}
    </style><section><h2>Light · 16px</h2><div class="row"><img src="${icons.light}">Sprint Team Timeline</div><img class="zoom" src="${icons.light}"></section>
    <section class="dark"><h2>Dark · 16px</h2><div class="row"><img src="${icons.dark}">Sprint Team Timeline</div><img class="zoom" src="${icons.dark}"></section></html>`);
  await page.screenshot({ path: resolve("artifacts/hub-icon-preview.png") });
  console.log(
    "Generated monochrome timeline navigation icons and synthetic preview.",
  );
} finally {
  await browser.close();
}
