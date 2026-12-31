import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser=await chromium.launch({ ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:"chrome"}), args:["--no-sandbox"] });
try {
  const page=await browser.newPage({viewport:{width:1250,height:900}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("http://localhost/**",route=>{
    const path=new URL(route.request().url()).pathname;
    return route.fulfill({path:path==="/"?"index.html":path.endsWith("/")?"."+path+"index.html":path==="/cosmic"?"cosmic/index.html":"."+path});
  });
  if (process.env.COSMIC_CSV) await page.route("https://raw.githubusercontent.com/**",route=>route.fulfill({
    path:process.env.COSMIC_CSV+"/"+route.request().url().split("/").pop(),headers:{"access-control-allow-origin":"*"}
  }));
  await page.goto("http://localhost/#/cosmic");
  await page.getByRole("button",{name:"宇宙工具升級",exact:true}).click();
  const stage=page.getByLabel("目前宇宙工具");
  await page.locator(".cx-research-table tbody tr").first().waitFor();
  await page.evaluate(() => {
    const key="clamuger-cosmic", doc=JSON.parse(localStorage.getItem(key));
    doc.data.research.sort="priority";
    localStorage.setItem(key,JSON.stringify(doc));
  });
  await page.reload();
  await page.locator(".cx-research-table tbody tr").first().waitFor();
  assert.equal(await page.getByLabel("排序",{exact:true}).inputValue(),"sum");
  assert.equal(await page.locator(".cx-research").getByText(/加權/).count(),0);
  const skip = page.getByLabel(/略過高難/);
  assert(await skip.isChecked());
  assert.equal(await page.locator(".cx-research-table tbody tr").count(),8);
  await skip.uncheck();
  assert.equal(await page.locator(".cx-research-table tbody tr").count(),17);
  await stage.selectOption("8");
  await page.getByLabel("初級完成數").selectOption("1");
  await page.getByText("目前套用初級 +50%").waitFor();
  await page.getByLabel("職業",{exact:true}).selectOption("刻木");
  assert.equal(await page.getByLabel("初級完成數").inputValue(),"1");
  await page.getByLabel("職業",{exact:true}).selectOption("烹調");
  assert.equal(await page.getByLabel("研究 V",{exact:true}).isDisabled(),true);
  await stage.selectOption("9");
  await page.getByText("目前套用中級 +0%").waitFor();
  assert.equal(await page.getByLabel("研究 V",{exact:true}).isEnabled(),true);
  await page.getByLabel("研究 V",{exact:true}).fill("95");
  await page.getByLabel("研究 V",{exact:true}).blur();
  await page.getByText("缺 5",{exact:true}).waitFor();
  await page.getByLabel("只看能補缺口的任務").uncheck();
  await page.getByRole("button",{name:"按研究 V 排序"}).click();
  await page.getByLabel(/乳製品的長期保存化 耗時/).fill("2");
  await page.getByLabel(/乳製品的長期保存化 成功率/).fill("75");
  await page.getByLabel("排序",{exact:true}).selectOption("rate");
  assert.match(await page.locator(".cx-research-table tbody tr").first().innerText(),/乳製品的長期保存化/);
  await page.reload();
  await page.locator(".cx-research-table tbody tr").first().waitFor();
  assert.equal(await stage.inputValue(),"9");
  assert.equal(await page.getByLabel("初級完成數").inputValue(),"1");
  assert.equal(await page.getByLabel("研究 V",{exact:true}).inputValue(),"95");
  await page.locator("summary").filter({hasText:"建設進度"}).click();
  await page.getByLabel("建設工程").selectOption({label:"冷卻熔融玻璃大作戰"}).catch(async()=>{
    const options=await page.getByLabel("建設工程").locator("option").allTextContents();throw Error(options.join(","));
  });
  await page.getByLabel("工程狀態").selectOption("123");
  await page.getByText(/改・探求完美營養食品/).first().waitFor();
  await page.setViewportSize({width:375,height:800});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole("button",{name:"高難＋預報",exact:true}).click();
  await page.getByRole("button",{name:"任務庫",exact:true}).click();
  assert.equal(await page.locator(".cx-mission").count(),4);
  assert.deepEqual(errors,[]);
  console.log("Cosmic research browser checks passed");
} finally {await browser.close();}
