import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { loadSealCatalog } from "../src/seals.js";

const items = await loadSealCatalog();
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH, args:["--no-sandbox"] } : { channel:"chrome" });
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({viewport:{width,height:800}});
    await page.addInitScript(({key,items}) => localStorage.setItem(key, JSON.stringify(items)),
      {key:"gc-seals-catalog-v1-8adc04cbe4eb469017025a80d9a439451805523d",items});
    await page.route("https://universalis.app/**", async route => {
      const path = route.request().url().split("/").pop();
      if (path === "data-centers") return route.fulfill({json:[{name:"陸行鳥",region:"繁中服",worlds:[4035]}]});
      return route.fulfill({json:{results:path.split(",").map(Number).map(itemId=>({
        itemId,nq:{minListing:{region:{price:itemId===10386?119:10}},
          recentPurchase:{region:{price:itemId===10386?175:20}},
          dailySaleVelocity:{region:{quantity:itemId===10386?5000:5}}}
      }))}});
    });
    await page.route("https://xivapi.com/**", route=>route.abort());
    await page.goto(new URL("/seals", process.argv[2] || "https://clamuger.github.io/").href);
    assert.equal(new URL(page.url()).pathname, "/seals");
    await page.getByRole("button",{name:"更新",exact:true}).waitFor();
    const minimum = page.getByLabel("日均銷量下限");
    assert.equal(await minimum.inputValue(),"20");
    assert.equal(await page.getByRole("spinbutton",{name:"上限",exact:true}).count(),0);
    assert.equal(await page.locator("tbody tr").count(),1);
    assert.equal(await page.getByLabel("持有軍票").count(),0);
    assert.doesNotMatch(await page.locator("thead").innerText(),/可換數量|剩餘軍票|預估收益/);
    await minimum.fill("");
    assert.equal(await page.locator("tbody tr").count(),104);
    await page.getByRole("searchbox").fill("6級黑暗物質");
    assert.equal(await page.locator("tbody tr").count(),1);
    assert.match(await page.locator("tbody tr").innerText(),/345/);
    const rate = page.locator("tbody tr td").nth(1);
    assert.equal(await rate.innerText(),"482");
    await page.getByLabel("計價基準").selectOption("low");
    assert.equal(await page.locator("th.price-basis").innerText().then(s=>s.includes("最低在售價")),true);
    assert.equal(await rate.innerText(),"328");
    await page.getByRole("button",{name:"商店直售"}).click();
    await page.getByRole("searchbox").fill("冰河水晶");
    assert.equal(await page.locator("tbody tr").count(),1);
    assert.equal(await rate.innerText(),"600");
    assert.equal(await page.locator("tbody tr td").nth(3).innerText(),"360");
    await page.getByLabel("目前軍銜").selectOption("8");
    assert.equal(await page.locator("tbody tr").count(),0);
    await page.getByLabel("目前軍銜").selectOption("11");
    await page.getByRole("button",{name:"市場轉賣"}).click();
    await page.getByRole("searchbox").fill("");
    assert.equal(await page.locator("tbody tr").count(),104);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if (process.env.SEAL_SCREENSHOTS) await page.screenshot({path:process.env.SEAL_SCREENSHOTS + "/seals-" + width + ".png"});
    await page.getByRole("button",{name:"魔晶石",exact:true}).click();
    await page.getByRole("heading",{name:"魔晶石",exact:true}).waitFor();
    await page.getByRole("button",{name:"軍票最佳變現",exact:true}).click();
    await page.getByRole("heading",{name:"軍票最佳變現",exact:true}).waitFor();
    console.log(width,"seal board verified");
    await page.close();
  }
} finally { await browser.close(); }
