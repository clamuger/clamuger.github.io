import test from "node:test";
import assert from "node:assert/strict";
import { currentWeek, start, historyOf, plans } from "../src/fashion.js";
import seed from "../fashion-weeks.json" with { type: "json" };
const w = seed.find((x) => x.week === 465);
const catalog = Object.fromEntries(
  [...historyOf([w]).keys()].map((id) => [id, { jobs: [27], dyeable: true }]),
);
test("Taipei Tuesday reset", () => {
  assert.equal(currentWeek(Date.parse("2026-12-29T15:59:59+08:00")), 465);
  assert.equal(currentWeek(start(466)), 466);
});
test("Reuse shoes with two pots, one appearance per week", () => {
  const p = plans(w, "80", catalog, [26743], {})[0];
  assert.deepEqual(p.gear, { feet: 26743 });
  assert.deepEqual(p.dyes, { head: 5734, body: 5734 });
  assert.equal(historyOf([w, w]).get(5734).weeks.size, 1);
  assert.equal(historyOf([w, { ...w, week: 466 }]).get(26743).weeks.size, 2);
});
test("Two compatible owned pieces avoid dyes, incompatible jobs do not", () => {
  const owned = [22361, 26743];
  assert.deepEqual(plans(w, "80", catalog, owned, {})[0].dyes, {});
  const other = { ...catalog, 26743: { jobs: [20] } };
  assert.equal(Object.keys(plans(w, "80", other, owned, {})[0].dyes).length, 2);
  assert.equal(plans(w, "100", other, owned, {})[0].missing, 2);
});
test("Prefer known low prices, but prioritize owned and do not fill missing results", () => {
  assert.deepEqual(
    plans(w, "80", catalog, [], { 26743: 100, 22361: 500 })[0].gear,
    { feet: 26743 },
  );
  assert.deepEqual(plans(w, "80", catalog, [22361], { 26743: 100 })[0].gear, {
    hands: 22361,
  });
  assert.deepEqual(plans({ ...w, 80: null }, "80", catalog, [], {}), []);
});

import names from "../src/fashion-gear-cn.json" with { type: "json" };
import { fashionText, gearUrl } from "../src/fashion.js";
test("繁中服週題與提示可重用，未知字串保留英文", () => {
  assert.equal(fashionText("titles", "The Fashions of the Father"), "破損的啟動");
  assert.equal(fashionText("hints", "The Father"), "啟動");
  assert.equal(fashionText("hints", "Distressed and Damaged"), "破損的");
  assert.equal(fashionText("hints", "New hint"), "New hint");
  assert.equal(fashionText("titles", w.title), "Genji of the Flowered Crest");
  for (const { hint } of w.hints) assert.equal(fashionText("hints", hint), hint);
});
test("灰機依裝備 ID 取得簡中頁名，染劑與缺漏 ID 不產生連結", () => {
  const gear = { id: 11454, slot: "head" };
  assert.equal(decodeURI(gearUrl(gear, names)), "https://ff14.huijiwiki.com/wiki/物品:戈耳狄原型咏咒王冠");
  assert.equal(gearUrl({ id: 5731, slot: "染劑" }, { 5731: "古菩灰染剂" }), undefined);
  assert.equal(gearUrl(gear, {}), undefined);
  for (const r of historyOf(seed).values())
    assert.equal(Boolean(gearUrl(r, names)), r.slot !== "染劑");
});
import { frequentGear, originalPlan } from "../src/fashion.js";

test("排行排除染劑及只出現一週的裝備，按不同週次排序", () => {
  const week = (week, ids) => ({week, hints: [{slot: "head", ids}], dyes: {head: 5734}});
  const a = week(465, [10, 10, 20, 30]);
  const ranked = frequentGear(historyOf([a, a, week(466, [10, 20]), week(467, [20])]));
  assert.deepEqual(ranked.map(r => [r.id, ...r.weeks]), [[20,465,466,467],[10,465,466]]);
  assert.deepEqual(frequentGear(historyOf([a, a])), []);
});

test("466 原始攻略固定用煤煙黑，衣櫃能換裝但不能改動攻略或精準色", () => {
  const report = seed.find(r => r.week === 466);
  const history = historyOf([report]);
  assert.equal(history.get(5734).slot, "染劑");
  assert.equal(report.dyes.legs, 30122);
  const items = Object.fromEntries([...history.keys()].map(id => [id, {jobs:[27], dyeable:true}]));
  const owned = [11530];
  const recommendation = plans(report, "100", items, owned, {})[0];
  assert.equal(recommendation.gear.head, 11530);
  assert.equal(recommendation.substitutions, 1);
  assert.equal(recommendation.dyes.legs, 5734);
  const original = originalPlan(report, items, owned);
  assert.deepEqual(original.gear, {head:11454, legs:19024, feet:11489});
  assert.deepEqual(original.dyes, {weapon:5796, body:5796, hands:5731, legs:5734});
  assert.equal(original.missing, 3);
  assert.equal(originalPlan({}, items, owned), undefined);
});
