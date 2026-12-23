import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { version } from "../src/ventures.js";
import { jobs } from "../src/market.js";
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.addInitScript(
    ({ jobs, version }) => {
      for (const job of jobs) {
        const rows = [1234.4, 1234.1, null].map((v, i) => ({
          id: i,
          name: job + ["B", "A", "C"][i],
          level: 12,
          qty: [10, 2, 15][i],
          volume: v,
          low: v,
          last: v,
          avg: v,
        }));
        localStorage.setItem(
          "retainer-v2-" + version + job,
          JSON.stringify({ time: new Date(), rows }),
        );
      }
    },
    { jobs, version },
  );
  await page.goto(
    (process.argv[2] || "https://clamuger.github.io/?v=" + Date.now()) + "#/retainer",
  );
  const menu = page.getByLabel("排序", { exact: true });
  for (const job of jobs) {
    await page.getByRole("button", { name: job, exact: true }).click();
    const fields = ["name", "qty", "volume", "avg", "low", "last", "profit"];
    for (const [i, field] of fields.entries()) {
      const th = page.locator("th").nth(i);
      for (const asc of [i === 0, i !== 0]) {
        await th.getByRole("button").click();
        assert.equal(
          await th.getAttribute("aria-sort"),
          asc ? "ascending" : "descending",
        );
        assert((await th.innerText()).includes(asc ? "↑" : "↓"));
        assert.equal(await menu.inputValue(), field);
        const labels = await page
          .locator("tbody td:first-child")
          .allTextContents();
        const order = asc ? "ABC" : i < 2 ? "CBA" : "BAC";
        assert.deepEqual(
          labels,
          [...order].map((c) => job + c + " (Lv.12)"),
        );
      }
    }
    await menu.selectOption("avg");
    assert.equal(
      await page.locator("th").nth(3).getAttribute("aria-sort"),
      "descending",
    );
    assert.deepEqual(
      await page.locator("tbody tr").first().locator("td").allTextContents(),
      [job + "B (Lv.12)", "10", "1,234", "1,234", "1,234", "1,234", "12,344"],
    );
    console.log(job, "7 columns × 2 directions passed");
  }
} finally {
  await browser.close();
}
