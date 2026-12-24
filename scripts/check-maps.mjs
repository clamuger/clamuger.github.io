import { assertDarkOnly } from "./check-theme.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { maps } from "../src/maps.js";
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
try {
  const url = process.argv[2] || "https://clamuger.github.io/?v=" + Date.now();
  for (const width of [1280, 360]) {
    const p = await browser.newPage({ viewport: { width, height: 800 } });
    await p.route("https://raw.githubusercontent.com/**", (route) =>
      route.abort(),
    );
    p.setDefaultTimeout(10000);
    let calls = 0;
    let fail = false;
    const volume = (i) => (i === 15 ? 16.1 : i === 16 ? 16.2 : i === 9 ? 1 : i);
    const low = (i) => (i === 9 ? 45 : 46 - i);
    const byLow = (asc) =>
      [
        ...maps
          .slice(0, 17)
          .map((_, i) => i)
          .sort((a, b) => (asc ? 1 : -1) * (low(a) - low(b)) || a - b),
        17,
      ].map((i) => maps[i].name);
    const byVolume = (asc) =>
      [
        ...maps
          .slice(0, 17)
          .map((_, i) => i)
          .sort((a, b) => (asc ? 1 : -1) * (volume(a) - volume(b)) || a - b),
        17,
      ].map((i) => maps[i].name);
    const pause = () => Promise.withResolvers();
    let gate = pause();
    await p.route("https://universalis.app/**", async (r) => {
      calls++;
      if (r.request().url().endsWith("data-centers"))
        return r.fulfill({
          json: [{ name: "陸行鳥", region: "繁中服", worlds: [4035] }],
        });
      assert.equal(
        r.request().url().split("/").pop(),
        maps.map((x) => x.id).join(","),
      );
      await gate.promise;
      if (fail) return r.fulfill({ status: 503 });
      return r.fulfill({
        json: {
          results: maps
            .slice(0, 17)
            .map(({ id }, i) => ({
              itemId: id,
              nq: {
                dailySaleVelocity: { region: { quantity: volume(i) } },
                averageSalePrice: { region: { price: 1000.5 + i } },
                minListing: { region: { price: low(i) } },
                recentPurchase: { region: { price: 98 + calls + i } },
              },
            }))
            .reverse(),
        },
      });
    });
    await p.goto(url);
    await p.locator("main").getByText("藏寶圖 →").click();
    await p.locator("tbody tr").nth(17).waitFor();
    await p.getByText(/正在取得最新行情|更新中…/).waitFor();
    const update = p.getByRole("button", { name: "更新", exact: true });
    assert(await update.isDisabled());
    assert.doesNotMatch(await p.locator("main").innerText(), /搜尋|手動更新/);
    assert.equal(
      await p
        .locator("main input,main select,.controls [aria-pressed]")
        .count(),
      0,
    );
    const names = p.locator("tbody td:first-child");
    assert.deepEqual(
      await names.allTextContents(),
      maps.map((x) => x.name),
    );
    assert.equal(
      await p
        .locator("tbody td:not(:first-child)")
        .getByText("—", { exact: true })
        .count(),
      72,
    );
    await p.locator("aside").getByText("雇員最佳解").click();
    await p.locator("aside").getByText("藏寶圖").click();
    await p.getByText(/正在取得最新行情|更新中…/).waitFor();
    gate.resolve();
    await p.getByText("1,001", { exact: true }).waitFor();
    assert.deepEqual(
      await p.locator("tbody tr").nth(16).locator("td").allTextContents(),
      [maps[0].name, "0", "1,001", "46", "100"],
    );
    assert.equal(calls, 2);
    assert.deepEqual(await names.allTextContents(), byLow(true));
    const header = p.locator("th").nth(3);
    assert.equal(await header.getAttribute("aria-sort"), "ascending");
    assert.match(await header.innerText(), /最低在售價.*↑/);
    await assertDarkOnly(p);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    for (let i = 0; i < 5; i++) {
      const th = p.locator("th").nth(i);
      const firstAsc = i === 0;
      for (const asc of [firstAsc, !firstAsc]) {
        await th.getByRole("button").click();
        assert.equal(
          await th.getAttribute("aria-sort"),
          asc ? "ascending" : "descending",
        );
        const order = maps.slice(0, i ? 17 : 18).map((x) => x.name);
        if (!asc) order.reverse();
        if (i) order.push(maps[17].name);
        assert.deepEqual(
          await names.allTextContents(),
          i === 1 ? byVolume(asc) : i === 3 ? byLow(asc) : order,
        );
      }
    }
    assert.equal(calls, 2);
    const latest = p.locator("tbody tr").first().locator("td").last();
    gate = pause();
    await p.reload();
    await p.getByText(/更新中…/).waitFor();
    assert.deepEqual(await names.allTextContents(), byLow(true));
    await p.locator("th button").first().click();
    assert.equal(await latest.innerText(), "100");
    gate.resolve();
    await p.getByText("102", { exact: true }).first().waitFor();
    await p.getByText(/更新中…/).waitFor({ state: "hidden" });
    assert.equal(await latest.innerText(), "102");
    assert.deepEqual(
      await names.allTextContents(),
      maps.map((x) => x.name),
    );
    assert.equal(
      await p.locator("th").first().getAttribute("aria-sort"),
      "ascending",
    );
    assert.equal(calls, 4);
    await p.locator("aside").getByText("雇員最佳解").click();
    assert.equal(await p.locator("input").first().inputValue(), "50");
    fail = true;
    await p.locator("aside").getByText("藏寶圖").click();
    await p.getByText(/行情更新失敗/).waitFor();
    assert.doesNotMatch(
      await p.locator("main").innerText(),
      /搜尋|重試|手動更新/,
    );
    assert.equal(await latest.innerText(), "118");
    assert.equal(calls, 6);
    fail = false;
    gate = pause();
    await p.locator("th button").first().click();
    await update.click();
    await p.getByText(/更新中…/).waitFor();
    assert(await update.isDisabled());
    assert.equal(await latest.innerText(), "102");
    gate.resolve();
    await p.getByText(/更新中…/).waitFor({ state: "hidden" });
    assert.equal(await latest.innerText(), "106");
    assert.equal(await p.getByText(/行情更新失敗/).count(), 0);
    assert.deepEqual(
      await names.allTextContents(),
      maps.map((x) => x.name),
    );
    assert.equal(calls, 8);
    assert(await update.isEnabled());
    await update.click();
    await p
      .locator("tbody tr")
      .first()
      .getByText("108", { exact: true })
      .waitFor();
    assert.equal(calls, 10);
    console.log(width, "map tests passed");
    await p.close();
  }
  if (!process.argv[2]) {
    const p = await browser.newPage();
    const [res] = await Promise.all([
      p.waitForResponse(
        (r) =>
          r.request().method() === "GET" &&
          decodeURIComponent(r.url()).includes("/aggregated/繁中服/"),
      ),
      p.goto(url + "#/maps"),
    ]);
    assert(res.ok());
    const { results } = await res.json();
    await p.getByText(/更新時間/).waitFor();
    const format = (v) =>
      Number.isFinite(v) ? Math.round(v).toLocaleString("zh-TW") : "—";
    const price = (item) =>
      results.find((r) => r.itemId === item.id).nq.minListing?.region?.price ??
      Infinity;
    const expected = [...maps].sort(
      (a, b) => price(a) - price(b) || maps.indexOf(a) - maps.indexOf(b),
    );
    assert.equal(
      await p.locator("th").nth(3).getAttribute("aria-sort"),
      "ascending",
    );
    assert(
      await p.getByRole("button", { name: "更新", exact: true }).isEnabled(),
    );
    await assertDarkOnly(p);
    for (const [index, item] of expected.entries()) {
      const q = results.find((x) => x.itemId === item.id).nq;
      const values = [
        q.dailySaleVelocity?.region?.quantity,
        q.averageSalePrice?.region?.price,
        q.minListing?.region?.price,
        q.recentPurchase?.region?.price,
      ];
      assert.deepEqual(
        await p.locator("tbody tr").nth(index).locator("td").allTextContents(),
        [item.name, ...values.map(format)],
      );
    }
  }
} finally {
  await browser.close();
}
