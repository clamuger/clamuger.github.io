import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" },
);
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://localhost/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ path: path === "/" ? "index.html" : path.startsWith("/cosmic") ? "." + path + "/index.html" : "." + path });
  });
  if (process.env.COSMIC_CSV)
    await page.route("https://raw.githubusercontent.com/**", (route) =>
      route.fulfill({
        path: process.env.COSMIC_CSV + "/" + route.request().url().split("/").pop(),
        headers: { "access-control-allow-origin": "*" },
      }),
    );
  const click = (name) => page.getByRole("button", { name, exact: true }).first().click();
  await page.goto("http://localhost/#/cosmic");
  await page.locator(".cx-mission").first().waitFor();
  const cache = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("cosmic-catalog"))),
    ),
  );
  assert.equal(cache.flatMap((c) => c.steps).length, 1039);
  assert.deepEqual(
    cache.find((c) => c.id === 355).steps.map((m) => m.rank),
    ["A", "高難", "高難+"],
  );
  await page.getByText(/艾 \d\d:\d\d\s+本 \d\d:\d\d/).waitFor();
  await page.locator(".cx-clock").first().waitFor();
  const toggle = page.getByRole("switch", { name: "提醒總開關" });
  await toggle.click();
  await click("音效與提醒設定");
  await page.getByLabel("音量").fill("25");
  await page.reload();
  assert.equal(await toggle.isChecked(), false);
  assert.equal(await page.getByLabel("音量").inputValue(), "25");
  await toggle.click();
  await click("← 返回預報");
  assert.equal(await toggle.isChecked(), true);
  await page.locator(".cx-mission").first().waitFor();
  assert.deepEqual(
    cache.find((c) => c.id === 400).steps.map((x) => x.id),
    [400, 402, 401],
  );
  assert.equal(cache.find((c) => c.id === 581).total[0], 45);
  assert.deepEqual(
    [0, 1].map((p) => cache.filter((c) => c.p === p && c.event).length),
    [33, 33],
  );
  if (process.env.COSMIC_SCREEN) await page.screenshot({ path: process.env.COSMIC_SCREEN });
  const cards = page.locator(".cx-mission");
  const plusOnly = async () => {
    const labels = await cards.evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
    assert(labels.length > 0 && labels.every(name => name.startsWith("【高難+】")));
  };
  await plusOnly();
  await click("任務庫");
  assert.equal(await cards.count(), 2);
  await page.getByRole("article", {name: /乳製品的長期保存化/}).waitFor();
  await page.getByRole("article", {name: /栽培實驗成果的利用/}).waitFor();
  const panel = page.locator("summary").filter({hasText:"伺服器進度"});
  await panel.click();
  const level = page.getByLabel("建設進度");
  await level.selectOption("13");
  assert.equal(await cards.count(), 2);
  await level.selectOption("14");
  assert.equal(await cards.count(), 4);
  await page.getByLabel("伺服器", {exact:true}).fill("測試服");
  await click("切換伺服器");
  assert.equal(await cards.count(), 2);
  await panel.click();
  await page.getByLabel("伺服器", {exact:true}).fill("陸行鳥");
  await click("切換伺服器");
  assert.equal(await cards.count(), 4);
  await plusOnly();
  const chain = page.getByRole("article", { name: "【高難+】製作究極營養補充品" });
  assert.match(await chain.innerText(), /ET 4–6/);
  assert.match(await chain.innerText(), /開發應急食品.*2000.*開發熬夜專用食品.*1000/);
  assert.match(await chain.innerText(), /銅 45.*銀 180.*金 225/);
  await chain.locator("input").first().check();
  await chain.getByRole("button", { name: "提醒我" }).click();
  await page.reload();
  await chain.waitFor();
  assert(await chain.locator("input").first().isChecked());
  await page.locator("summary").filter({ hasText: "篩選與排序" }).click();
  await click("全選");
  assert.equal(await cards.count(), 44);
  await plusOnly();
  await click("重設篩選");
  await click("渴望灣");
  await plusOnly();
  await click("行星法恩娜");
  await click("時間軸");
  await plusOnly();
  await page.setViewportSize({ width: 375, height: 800 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // Simulate reopening a v1.2.1 profile on the retired tab.
  await page.evaluate(() => {
    const key = "clamuger-cosmic";
    const profile = JSON.parse(localStorage.getItem(key));
    profile.version = 3;
    delete profile.data.progress;
    profile.data.mode = "職業表格";
    localStorage.setItem(key, JSON.stringify(profile));
  });
  await page.reload();
  await cards.first().waitFor();
  assert.equal(await page.getByRole("button", { name: "職業表格" }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "時間軸" }).getAttribute("aria-pressed"), "true");
  await plusOnly();
  assert.equal(await level.inputValue(), "12");
  await panel.click();
  await level.selectOption("14");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await click("工具箱首頁");
  await click("宇宙探索預報");
  await click("音效與提醒設定");
  await page.getByText(/高難＋提醒 · 1 個任務/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Cosmic browser checks passed");
} finally {
  await browser.close();
}
