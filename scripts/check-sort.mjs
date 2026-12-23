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
          volume: [50, 49.99, null][i],
          low: v,
          last: [3, 50, null][i],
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
    (process.argv[2] || "https://clamuger.github.io/?v=" + Date.now()) +
      "#/retainer",
  );
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  const floor = page.getByRole("spinbutton").first();
  await page.getByRole("button", { name: "搜尋", exact: true }).waitFor();
  await page.getByRole("button", { name: "物品", exact: true }).waitFor();
  assert.equal(await floor.inputValue(), "50");
  for (const job of jobs) {
    await page.getByRole("button", { name: job, exact: true }).click();
    assert.deepEqual(
      await page.locator("tbody td:first-child").allTextContents(),
      [job + "B"],
    );
  }
  await floor.fill("0");
  assert.equal(await page.locator("tbody tr").count(), 2);
  await floor.fill("");
  assert.equal(await page.locator("tbody tr").count(), 3);
  const profitHeader = page.locator("th").last();
  const basis = page.locator("select").first();
  const revenues = page.locator("tbody td:last-child");
  for (const job of jobs) {
    await page.getByRole("button", { name: job, exact: true }).click();
    assert.equal(await basis.inputValue(), "last");
    assert.equal(await page.locator("select").count(), 1);
    assert.equal(await page.getByLabel("反轉排序方向").count(), 0);
    assert.equal(await page.locator("th button").count(), 7);
    assert.match(await profitHeader.innerText(), /單次收益.*↓/);
    assert.equal(await profitHeader.getAttribute("aria-sort"), "descending");
    assert.deepEqual(await revenues.allTextContents(), ["100", "30", "—"]);
    await basis.selectOption("avg");
    assert.deepEqual(await revenues.allTextContents(), [
      "12,344",
      "2,468",
      "—",
    ]);
    await basis.selectOption("low");
    await basis.selectOption("last");
    assert.deepEqual(await revenues.allTextContents(), ["100", "30", "—"]);
  }
  await basis.selectOption("avg");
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
        assert.equal(await page.locator('th[aria-sort="none"]').count(), 6);
        const labels = await page
          .locator("tbody td:first-child")
          .allTextContents();
        const order =
          field === "last"
            ? asc
              ? "BAC"
              : "ABC"
            : asc
              ? "ABC"
              : i < 2
                ? "CBA"
                : "BAC";
        assert.deepEqual(
          labels,
          [...order].map((c) => job + c),
        );
      }
    }
    await page.locator("th button").nth(3).click();
    assert.equal(
      await page.locator("th").nth(3).getAttribute("aria-sort"),
      "descending",
    );
    assert.deepEqual(
      await page.locator("tbody tr").first().locator("td").allTextContents(),
      [job + "B", "10", "50", "1,234", "1,234", "3", "12,344"],
    );
    console.log(job, "7 columns × 2 directions passed");
  }

  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    for (const title of ["工具箱首頁", "雇員最佳解"]) {
      await page.locator("aside").getByText(title).click();
      for (const [mode, name] of [
        ["light", "淺色"],
        ["dark", "深色"],
      ]) {
        await page.getByRole("button", { name, exact: true }).click();
        await page.reload();
        await page
          .getByRole("button", { name, exact: true, pressed: true })
          .waitFor();
        assert.equal(
          await page.locator("html").getAttribute("data-theme"),
          mode,
        );
        if (title === "雇員最佳解") {
          for (const selected of jobs) {
            await page
              .getByRole("button", { name: selected, exact: true })
              .click();
            await page.mouse.move(0, 0);
            const buttons = await page
              .locator(".controls button[aria-pressed]")
              .evaluateAll((elements) =>
                elements.map((el) => ({
                  name: el.textContent,
                  pressed: el.ariaPressed,
                  color: getComputedStyle(el).backgroundColor,
                })),
              );
            assert.deepEqual(
              buttons.filter((b) => b.pressed === "true").map((b) => b.name),
              [selected],
            );
            const inactive = new Set(
              buttons.filter((b) => b.name !== selected).map((b) => b.color),
            );
            assert.equal(inactive.size, 1);
            assert(
              !inactive.has(buttons.find((b) => b.name === selected).color),
            );
          }
          assert.equal(await floor.inputValue(), "50");
          assert.equal(await page.locator("tbody tr").count(), 1);
        }
        const min = await page.evaluate(() => {
          if (document.documentElement.scrollWidth > innerWidth)
            throw Error("page overflow");
          function luminance(rgb) {
            const [r, g, b] = rgb
              .match(/\d+/g)
              .map((n) => n / 255)
              .map((v) =>
                v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
              );
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          }
          return Math.min(
            ...Array.from(
              document.querySelectorAll(
                "button,input,select,td,th span,label,h1,a",
              ),
              (el) => {
                let parent = el;
                while (
                  getComputedStyle(parent).backgroundColor ===
                  "rgba(0, 0, 0, 0)"
                )
                  parent = parent.parentElement;
                const fg = luminance(getComputedStyle(el).color),
                  bg = luminance(getComputedStyle(parent).backgroundColor);
                const ratio =
                  (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
                if (ratio < 4.5)
                  throw Error(el.outerHTML + " contrast " + ratio);
                return ratio;
              },
            ),
          );
        });
        console.log(title, width, mode, min);
      }
    }
  }
} finally {
  await browser.close();
}
