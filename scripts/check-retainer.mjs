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
  for (const width of [1280, 360]) {
    const p = await browser.newPage({
      viewport: { width, height: 800 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    p.setDefaultTimeout(8000);
    const names = ["柔軟的粗皮", "銅礦", "乳膠", "小龍蝦"];
    await p.addInitScript(
      ({ version, jobs, names }) => {
        const items = jobs.map((job, i) => ({
          job,
          name: names[i],
          id: i + 1,
          qty: 10,
          icon: 20001,
        }));
        while (items.length < 971) items.push({ icon: 20001 });
        localStorage.setItem(version, JSON.stringify(items));
      },
      { version, jobs, names },
    );
    const calls = [];
    const gate = Promise.withResolvers();
    await p.route("https://universalis.app/**", async (r) => {
      const path = r.request().url().split("/").pop();
      if (path === "data-centers")
        return r.fulfill({
          json: [{ name: "陸行鳥", region: "繁中服", worlds: [4035] }],
        });
      const id = Number(path);
      calls.push(id);
      if (calls.length === 1) await gate.promise;
      return r.fulfill({
        json: {
          results: [
            {
              itemId: id,
              nq: {
                dailySaleVelocity: { region: { quantity: 750 } },
                recentPurchase: { region: { price: 12 } },
              },
            },
          ],
        },
      });
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const ready = () =>
      p.getByRole("button", { name: "搜尋", exact: true }).waitFor();
    const started = p.waitForRequest((r) => r.url().endsWith("/1"));
    await p.goto(
      (process.argv[2] || "https://clamuger.github.io/?v=" + Date.now()) +
        "#/retainer",
    );
    await started;
    assert.equal(await p.getByLabel("日均銷量下限").inputValue(), "500");
    assert.equal(await p.getByRole("spinbutton", { name: "上限", exact: true }).count(), 0);
    await click(jobs[1]);
    await ready();
    await click(jobs[0]);
    await click(jobs[2]);
    await ready();
    gate.resolve();
    await p.waitForFunction(
      (k) => !!localStorage.getItem(k),
      "retainer-v3-" + version + jobs[0],
    );
    assert.equal(await p.locator(".item-name").innerText(), names[2]);
    assert.deepEqual(calls, [1, 2, 3]);
    for (const i of [3, 0, 1, 2]) {
      await click(jobs[i]);
      await ready();
      await click("複製");
      await p.getByText("已複製", { exact: true }).waitFor();
      assert.equal(
        await p.evaluate(() => navigator.clipboard.readText()),
        names[i],
      );
    }
    await p.getByText("複製", { exact: true }).waitFor();
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", { value: null }),
    );
    await click("複製");
    await p.getByText(/複製失敗/).waitFor();
    await p.locator("th button").first().click();
    await p.locator("input").first().fill("0");
    await p.locator("select").selectOption("low");
    await click("搜尋");
    await ready();
    await click("工具箱首頁");
    const returned = p.waitForResponse((r) => r.url().endsWith("/3"));
    await click("雇員最佳解");
    await returned;
    await ready();
    const reloaded = p.waitForResponse((r) => r.url().endsWith("/1"));
    await p.reload();
    await reloaded;
    await ready();
    assert.deepEqual(calls, [1, 2, 3, 4, 1, 2, 3, 3, 3, 1]);
    console.log(width, "copy and refresh passed");
    await p.close();
  }
} catch (e) {
  console.log("::error::" + e.stack.replaceAll("\n", " ").slice(0, 700));
  throw e;
} finally {
  await browser.close();
}
