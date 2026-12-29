import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.host === "tools.test")
      return route.fulfill({
        path:
          "." +
          (u.pathname === "/fashion" ? "/fashion/index.html" : u.pathname),
      });
    if (u.pathname.endsWith(".csv"))
      return route.fulfill({
        path: process.env.FASHION_CSV + "/" + u.pathname.split("/").at(-1),
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    if (u.pathname.endsWith("fashion-weeks.json"))
      return route.fulfill({
        json: JSON.parse(readFileSync("fashion-weeks.json")),
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    return route.abort();
  });
  await page.goto("https://tools.test/fashion");
  await page
    .getByText("腳部", { exact: false })
    .filter({ hasText: "水晶都風尚" })
    .first()
    .click();
  await page.getByLabel("收藏水晶都脛甲", { exact: true }).last().check();
  const card = page.locator(".fr-card");
  await card.getByText("水晶都脛甲", { exact: true }).waitFor();
  assert.equal(await card.getByText("煤煙黑染劑", { exact: true }).count(), 2);
  await page.reload();
  await card.getByText("水晶都脛甲", { exact: true }).waitFor();
  await page.getByRole("button", { name: "100 分" }).click();
  await card.getByText("甲片", { exact: true }).waitFor();
  await page.getByRole("button", { name: /我的衣櫃/ }).click();
  assert.equal(
    await page
      .locator(".fashion")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(await card.innerText());
} finally {
  await browser.close();
}
