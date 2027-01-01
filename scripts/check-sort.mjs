import { assertDarkOnly } from "./check-theme.mjs";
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
  await page.route("https://raw.githubusercontent.com/**", (route) =>
    route.abort(),
  );
  page.setDefaultTimeout(10000);
  await page.addInitScript(
    ({ jobs, version }) => {
      for (const job of jobs) {
        const rows = [1234.4, 1234.1, null].map((v, i) => ({
          id: [2, 8, 14][i],
          name: job + ["B", "A", "C"][i],
          level: 12,
          qty: [10, 2, 15][i],
          volume: [500, 499.99, null][i],
          low: v,
          last: [3, 50, null][i],
          icon: 20001,
        }));
        localStorage.setItem(
          "retainer-v3-" + version + job,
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
  await assertDarkOnly(page);
  const floor = page.getByRole("spinbutton").first();
  await page.getByRole("button", { name: "搜尋", exact: true }).waitFor();
  await page.getByRole("button", { name: "物品", exact: true }).waitFor();
  assert.equal(await floor.inputValue(), "500");
  const crystals = page.getByRole("button", { name: /碎晶／水晶/ });
  const switchJob = job => page.getByRole("button", { name: job, exact: true }).click();
  for (const job of jobs) {
    await switchJob(job);
    assert.equal(await crystals.isEnabled(), ["採礦", "園藝"].includes(job));
    assert.deepEqual(await page.locator("tbody .item-name").allTextContents(), [
      job + "B",
    ]);
  }
  await floor.fill("0");
  assert.equal(await page.locator("tbody tr").count(), 2);
  await floor.fill("");
  assert.equal(await page.locator("tbody tr").count(), 3);
  await switchJob("採礦");
  await page.getByRole("button", {name: "隱藏碎晶／水晶"}).click();
  assert.deepEqual(await page.locator("tbody .item-name").allTextContents(), ["採礦C"]);
  await switchJob("捕魚");
  assert.equal(await page.locator("tbody tr").count(), 3);
  await switchJob("園藝");
  assert.deepEqual(await page.locator("tbody .item-name").allTextContents(), ["園藝C"]);
  await page.getByRole("button", {name: "顯示碎晶／水晶"}).click();
  await switchJob(jobs.at(-1));
  const gap = page.getByRole("spinbutton").last();
  assert.equal(await gap.inputValue(), "");
  await gap.fill("1200");
  assert.deepEqual(await page.locator("tbody .item-name").allTextContents(), [jobs.at(-1) + "A"]);
  await gap.fill("0");
  assert.equal(await page.locator("tbody tr").count(), 0);
  await gap.fill("");
  assert.equal(await page.locator("tbody tr").count(), 3);
  assert.equal(await page.locator("tbody img").count(), 3);
  assert.equal(await page.locator("select option").count(), 2);
  const profitHeader = page.locator("th").last();
  const basis = page.locator("select").first();
  const revenues = page.locator("tbody td:last-child");
  for (const job of jobs) {
    await page.getByRole("button", { name: job, exact: true }).click();
    assert.equal(await basis.inputValue(), "last");
    assert.match(await page.locator("th.price-basis").innerText(), /最近成交價/);
    assert.equal(await page.locator("select").count(), 1);
    assert.equal(await page.getByLabel("反轉排序方向").count(), 0);
    assert.equal(await page.locator("th button").count(), 6);
    assert.match(await profitHeader.innerText(), /單次收益.*↓/);
    assert.equal(await profitHeader.getAttribute("aria-sort"), "descending");
    assert.deepEqual(await revenues.allTextContents(), ["100", "30", "—"]);
    await basis.selectOption("low");
    assert.deepEqual(await revenues.allTextContents(), [
      "12,344",
      "2,468",
      "—",
    ]);
    assert.match(await page.locator("th.price-basis").innerText(), /最低在售價/);
    await basis.selectOption("last");
    assert.deepEqual(await revenues.allTextContents(), ["100", "30", "—"]);
  }
  await basis.selectOption("low");
  for (const job of jobs) {
    await page.getByRole("button", { name: job, exact: true }).click();
    const fields = ["name", "qty", "volume", "low", "last", "profit"];
    for (const [i, field] of fields.entries()) {
      const th = page.locator("th").nth(i);
      for (const asc of [i === 0, i !== 0]) {
        await th.getByRole("button").click();
        assert.equal(
          await th.getAttribute("aria-sort"),
          asc ? "ascending" : "descending",
        );
        assert((await th.innerText()).includes(asc ? "↑" : "↓"));
        assert.equal(await page.locator('th[aria-sort="none"]').count(), 5);
        const labels = await page.locator("tbody .item-name").allTextContents();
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
      await page
        .locator("tbody tr")
        .first()
        .locator(".item-name,td:not(:first-child)")
        .allTextContents(),
      [job + "B", "10", "500", "1,234", "3", "12,344"],
    );
    console.log(job, "6 columns × 2 directions passed");
  }

  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    for (const title of ["工具箱首頁", "雇員最佳解"]) {
      await page.locator("aside").getByRole("button", { name: title, exact: true }).click();
      await page.evaluate(() => localStorage.setItem("ffxiv-theme", "light"));
      await page.reload();
      await assertDarkOnly(page);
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
          assert(!inactive.has(buttons.find((b) => b.name === selected).color));
        }
        assert.equal(await floor.inputValue(), "500");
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
                getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)"
              )
                parent = parent.parentElement;
              const fg = luminance(getComputedStyle(el).color),
                bg = luminance(getComputedStyle(parent).backgroundColor);
              const ratio =
                (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
              if (ratio < 4.5) throw Error(el.outerHTML + " contrast " + ratio);
              return ratio;
            },
          ),
        );
      });
      console.log(title, width, min);
    }
  }
} finally {
  await browser.close();
}
