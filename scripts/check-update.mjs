import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const { version } = JSON.parse(readFileSync("version.json"));
const newer = Number(version.split(".")[0]) + 1 + ".0.0";
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
try {
  for (const path of ["/?keep=1#/home", "/eorzea-journal/?keep=1"]) {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    page.setDefaultTimeout(5000);
    let latest = version;
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== "https://tools.test") return route.abort();
      if (url.pathname === "/version.json") return route.fulfill({ json: { version: latest } });
      const file = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
      if (file.endsWith(".html")) {
        const html = readFileSync("." + file, "utf8");
        assert.ok(html.includes(`data-release="${version}"`));
        return route.fulfill({ contentType: "text/html", body: url.searchParams.has("v")
          ? html.replace(`data-release="${version}"`, `data-release="${latest}"`) : html });
      }
      return route.fulfill({ path: "." + file });
    });
    const refresh = page.getByRole("button", { name: "重新整理", exact: true });
    const url = new URL(path, "https://tools.test");
    await page.goto(url.href, { waitUntil: "networkidle" });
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
    await refresh.click();
    url.searchParams.set("v", latest);
    await page.waitForURL(url.href, { waitUntil: "networkidle" });
    assert.equal(await refresh.count(), 0);
    console.log("Passed", path);
    await page.close();
  }
} finally {
  await browser.close();
}
