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
  await page.clock.setFixedTime(new Date("2027-01-02T03:00:00Z"));
  const quotes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.host === "tools.test")
      return route.fulfill({
        path:
          "." +
          (u.pathname === "/fashion" ? "/fashion/index.html" : u.pathname),
      });
    if (u.host === "universalis.app") {
      const ids = u.pathname.split("/").at(-1);
      if (ids !== "data-centers") quotes.push(ids);
      return route.fulfill({
        headers: {"Access-Control-Allow-Origin":"*"},
        json: ids === "data-centers" ? [{name:"陸行鳥",region:"繁中服",worlds:[4035]}] :
          {results:ids.split(",").map(itemId=>({itemId:+itemId,nq:{minListing:{region:{price:1234}}}}))},
      });
    }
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
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {writeText: async text => { window.copiedName = text; }},
    });
  });
  await page.goto("https://tools.test/fashion");
  const card = page.locator(".fr-100");
  const easy = page.locator(".fr-80");
  const button = name => page.getByRole("button", {name, exact:true});
  await button("本週 · 第 466 週").waitFor();
  await easy.getByText("80 分搭配").waitFor();
  await card.getByText(/100 分搭配/).first().waitFor();
  assert.equal(await page.locator(".fr-hint").count(), 4);
  await card.getByText("1,234 Gil").first().waitFor();
  assert.equal(await page.locator(".fr-hint .fr-source svg").count() >= 4,true);
  assert.equal(await page.getByText(/出現 .* 週/).count(),0);
  assert.equal(await page.getByRole("button",{name:/查.*市價/}).count(),0);
  await card.locator(".fr-line").getByText("煤煙黑染劑", {exact:true}).waitFor();
  assert.equal(await card.locator(".fr-row input").count(), 3);
  for (const group of [page.locator(".fr-hint").first(), card, easy]) {
    const line = group.locator(".fr-line:has(input)").first();
    const name = (await line.locator("input").getAttribute("aria-label")).slice(2);
    await line.getByRole("button", {name:"複製", exact:true}).click();
    await line.getByText("已複製", {exact:true}).waitFor();
    assert.equal(await page.evaluate(() => window.copiedName), name);
    assert.equal(await line.locator("input").isChecked(), false);
  }
  assert.equal(await card.locator(".fr-row:not(:has(input))").count(), 4);
  assert.equal(await button("常用裝備排行").count(), 0);
  await page.getByRole("button", { name: /我的衣櫃/ }).click();
  await page.getByText(/衣櫃目前是空的/).waitFor();
  await button("第 466 週清單").click();
  const search = page.getByLabel("搜尋物品");
  await search.fill("11530");
  await page.locator(".fr-hint .fr-row").first().waitFor();
  assert.equal(await page.locator(".fr-hint .fr-row").count(),1);
  await search.fill("");
  await page.locator(".fr-hint .fr-more").first().click();
  const crown = encodeURIComponent("戈耳狄咏咒王冠");
  const alt = page.locator(".fr-hint .fr-row").filter({
    has: page.locator("a[href$='" + crown + "']"),
  });
  await alt.locator("input").check();
  await button("衣櫃推薦方案").click();
  await card.getByText(/替換裝備/).first().waitFor();
  assert.equal(await card.locator("input:checked").count(), 1);
  await button("攻略原始方案").click();
  assert.equal(await card.locator("input:checked").count(), 0);
  await alt.locator("input").uncheck();

  await page.getByLabel("週次",{exact:true}).selectOption("465");
  await page.locator(".fr-hint h3").filter({hasText:"Crystarium Couture"}).waitFor();
  await page.locator(".fr-hint").getByLabel("收藏水晶都脛甲", { exact: true }).check();
  await easy.locator(".fr-line").getByText(/水晶都脛甲/).first().waitFor();
  assert.equal(await easy.locator(".fr-line").getByText("煤煙黑染劑", { exact: true }).count(), 2);
  await card.getByText("1,234 Gil").first().waitFor();
  assert(quotes.length >= 2);
  await page.reload();
  await page.getByLabel("週次",{exact:true}).selectOption("465");
  await easy.locator(".fr-line").getByText(/水晶都脛甲/).first().waitFor();

  await card.getByText(/甲片/).first().waitFor();
  await page.getByRole("button", { name: /我的衣櫃/ }).click();
  assert.equal(
    await page
      .locator(".fashion")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  );
  assert.deepEqual(errors, []);
  await page.clock.setFixedTime(new Date("2027-01-05T09:00:00Z"));
  await page.reload();
  await page.locator(".fr-empty").getByText(/評分還沒開始/).waitFor();
  assert.equal(await card.locator(".fr-row").count(),0);
  await page.getByLabel("週次",{exact:true}).selectOption("466");
  await button("本週 · 第 467 週").click();
  await page.locator(".fr-empty").getByText(/評分還沒開始/).waitFor();
  await page.clock.setFixedTime(new Date("2027-01-08T09:00:00Z"));
  await page.reload();
  await page.locator(".fr-empty").getByText(/本週攻略尚未更新/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Fashion checks passed");
} finally {
  await browser.close();
}
