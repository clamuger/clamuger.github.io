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
    p.setDefaultTimeout(10000);
    let calls = 0;
    await p.route("https://universalis.app/**", (r) => {
      calls++;
      if (r.request().url().endsWith("data-centers"))
        return r.fulfill({
          json: [{ name: "陸行鳥", region: "繁中服", worlds: [4035] }],
        });
      assert.equal(
        r.request().url().split("/").pop(),
        maps.map((x) => x.id).join(","),
      );
      return r.fulfill({
        json: {
          results: maps
            .slice(0, 17)
            .map(({ id }, i) => ({
              itemId: id,
              nq: {
                dailySaleVelocity: { region: { quantity: i } },
                averageSalePrice: { region: { price: 1000.5 + i } },
                minListing: { region: { price: 30 + i } },
                recentPurchase: { region: { price: 100 + i } },
              },
            }))
            .reverse(),
        },
      });
    });
    await p.goto(url);
    await p.locator("main").getByText("藏寶圖 →").click();
    await p.locator("tbody tr").nth(17).waitFor();
    assert.equal(calls, 0);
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
    await p.getByRole("button", { name: "搜尋" }).click();
    await p.getByText("1,001", { exact: true }).waitFor();
    assert.deepEqual(
      await p.locator("tbody tr").first().locator("td").allTextContents(),
      [maps[0].name, "0", "1,001", "30", "100"],
    );
    for (const mode of ["淺色", "深色"]) {
      await p.getByRole("button", { name: mode }).click();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      for (let i = 0; i < 5; i++) {
        const th = p.locator("th").nth(i);
        for (const asc of [false, true]) {
          await th.getByRole("button").click();
          assert.equal(
            await th.getAttribute("aria-sort"),
            asc ? "ascending" : "descending",
          );
          const order = maps.slice(0, i ? 17 : 18).map((x) => x.name);
          if (!asc) order.reverse();
          if (i) order.push(maps[17].name);
          assert.deepEqual(await names.allTextContents(), order);
        }
      }
      await p.reload();
      await p.locator("tbody tr").nth(17).waitFor();
    }
    await p.locator("aside").getByText("雇員最佳解").click();
    assert.equal(await p.locator("input").first().inputValue(), "50");
    await p.locator("aside").getByText("藏寶圖").click();
    await p.getByText("1,001", { exact: true }).waitFor();
    assert.equal(calls, 2);
    console.log(width, "map tests passed");
    await p.close();
  }
  if (!process.argv[2]) {
    const p = await browser.newPage();
    await p.goto(url + "#/maps");
    const [res] = await Promise.all([
      p.waitForResponse(
        (r) =>
          r.request().method() === "GET" &&
          decodeURIComponent(r.url()).includes("/aggregated/繁中服/"),
      ),
      p.getByRole("button", { name: "搜尋" }).click(),
    ]);
    assert(res.ok());
    const { results } = await res.json();
    await p.getByText(/更新時間/).waitFor();
    const format = (v) =>
      Number.isFinite(v) ? Math.round(v).toLocaleString("zh-TW") : "—";
    for (const [index, item] of maps.entries()) {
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
