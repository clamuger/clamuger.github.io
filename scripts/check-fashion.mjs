import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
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
    if (u.pathname.endsWith(".csv") && !process.env.FASHION_CSV) return route.continue();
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
  const card = page.locator(".fr-card");
  const button = name => page.getByRole("button", {name, exact:true});
  await button("100 分").click();
  await card.getByText("煤煙黑染劑", {exact:true}).waitFor();
  assert.equal(await card.locator(".fr-row input").count(), 3);
  assert.equal(await card.locator(".fr-dye-slot").count(), 4);
  assert.equal(await button("常用裝備排行").count(), 0);
  await page.getByRole("button", { name: /我的衣櫃/ }).click();
  await page.getByText(/衣櫃目前是空的/).waitFor();
  await button("第 466 週清單").click();
  await page.locator("summary").first().click();
  const crown = encodeURIComponent("戈耳狄咏咒王冠");
  const alt = page.locator("details .fr-row").filter({
    has: page.locator("a[href$='" + crown + "']"),
  });
  await alt.locator("input").check();
  await button("衣櫃推薦方案").click();
  await card.getByText(/替換裝備/).first().waitFor();
  assert.equal(await card.locator("input:checked").count(), 1);
  await button("攻略原始方案").click();
  assert.equal(await card.locator("input:checked").count(), 0);
  await alt.locator("input").uncheck();
  await button("80 分").click();
  await page.getByLabel("週次",{exact:true}).selectOption("465");
  await page.locator("summary").filter({hasText:"Crystarium Couture"}).click();
  await page.getByLabel("收藏水晶都脛甲", { exact: true }).last().check();
  await card.getByText(/水晶都脛甲/).first().waitFor();
  assert.equal(await card.getByText("煤煙黑染劑", { exact: true }).count(), 2);
  await page.reload();
  await page.getByLabel("週次",{exact:true}).selectOption("465");
  await card.getByText(/水晶都脛甲/).first().waitFor();
  await page.getByRole("button", { name: "100 分" }).click();
  await card.getByText(/甲片/).first().waitFor();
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
