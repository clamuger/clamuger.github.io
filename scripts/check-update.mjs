import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { paths } from "../src/tools.js";

const { version } = JSON.parse(readFileSync("version.json"));
const newer = Number(version.split(".")[0]) + 1 + ".0.0";
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
try {
  for (const path of ["/?v=1.1.0#/seals", "/eorzea-journal/?keep=1"]) {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    page.setDefaultTimeout(5000);
    let latest = version;
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== "https://tools.test") return route.abort();
      if (url.pathname === "/version.json") return route.fulfill({ json: { version: latest } });
      if (url.pathname !== "/" && Object.values(paths).includes(url.pathname)) {
        url.pathname += "/";
      }
      const file = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
      if (file.endsWith(".html")) {
        const html = readFileSync("." + file, "utf8");
        assert.ok(html.includes(`data-release="${version}"`));
        return route.fulfill({ contentType: "text/html", body: url.searchParams.get("v") === newer
          ? html.replace(`data-release="${version}"`, `data-release="${latest}"`) : html });
      }
      return route.fulfill({ path: "." + file });
    });
    const refresh = page.getByRole("button", { name: "重新整理", exact: true });
    const url = new URL(path, "https://tools.test");
    await page.goto(url.href, { waitUntil: "networkidle" });
    if (url.hash) {
      const seals = page.getByRole("heading", { name: "軍票最佳變現" });
      await seals.waitFor();
      assert.equal(page.url(), "https://tools.test/seals");
      await page.goto("https://tools.test/seals/");
      await seals.waitFor();
      assert.equal(page.url(), "https://tools.test/seals");
      await page.getByRole("button", { name: "工具箱首頁" }).click();
      assert.equal(page.url(), "https://tools.test/");
      await page.goBack();
      await seals.waitFor();
      await page.goForward();
      await page.getByRole("button", { name: "軍票最佳變現", exact: true }).click();
      await seals.waitFor();
      assert.equal(page.url(), "https://tools.test/seals");
    }
    const clean = page.url();
    assert.equal(await refresh.count(), 0);
    await page.getByRole("button", { name: "開發者日誌 v" + version, exact: true }).click();
    const log = page.getByRole("dialog", { name: "開發者日誌" });
    await log.waitFor();
    const dates = await log.locator("time").allTextContents();
    assert.ok(dates.length >= 3);
    assert.deepEqual(dates, [...dates].sort().reverse());
    await log.getByRole("button", { name: /關閉/ }).click();
    await log.waitFor({ state: "hidden" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: /開發者日誌/ }).click();
    await log.waitFor();
    await page.keyboard.press("Escape");
    await log.waitFor({ state: "hidden" });
    for (latest of ["0.0.0", "invalid", newer]) {
      const response = page.waitForResponse(r => r.url().includes("/version.json"));
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await (await response).finished();
      await page.waitForLoadState("networkidle");
      assert.equal(await refresh.count(), Number(latest === newer));
    }
    await page.getByRole("button", { name: "稍後", exact: true }).click();
    assert.equal(await refresh.count(), 0);
    await page.reload();
    assert.equal(page.url(), clean);
    await refresh.click();
    await page.getByRole("button", { name: "開發者日誌 v" + latest, exact: true }).waitFor();
    assert.equal(page.url(), clean);
    assert.equal(await refresh.count(), 0);
    console.log("Passed", path);
    await page.close();
  }
} finally {
  await browser.close();
}
