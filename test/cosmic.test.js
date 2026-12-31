import test from "node:test";
import assert from "node:assert/strict";
import { et, bell, sky, period, forecast, plusChains, notices, target } from "../src/cosmic.js";
const timed = {
  p: 1,
  id: 10,
  jobs: ["採礦", "刻木"],
  steps: [{ id: 10, name: "第一階段", rank: "A" }, { id: 11, name: "【高難+】目標", rank: "高難+" }],
  from: 0,
  to: 4,
};
const meta = {
  p: 1,
  world: "甲",
  log: [],
  lead: 60,
  skip: true,
  watch: [],
  roles: ["刻木"],
  sky: [],
  done: [10],
};
test("ET midnight and four-hour opening use half-open boundaries", () => {
  assert.equal(et(24 * bell - 1), "23:59");
  assert.equal(et(24 * bell), "00:00");
  assert.equal(forecast([timed], 1, 4 * bell, 24 * bell).length, 0);
  const [r] = forecast([timed], 1, 23 * bell, 25 * bell);
  assert.equal(r.start, 24 * bell);
  assert.equal(r.end, 28 * bell);
});
test("weather merges adjacent slots and is specific to each planet", () => {
  assert.deepEqual(sky(0, 0, 3 * period), [
    { name: "晴朗", start: 0, end: period },
    { name: "月塵", start: period, end: 3 * period },
  ]);
  assert.equal(sky(1, 3 * period, 4 * period)[0].name, "陰雲");
});
test("an emergency blocks weather for 20 minutes but recruitment closes after 19", () => {
  const data = [
    { p: 0, required: "月塵" },
    { p: 0, event: "磁暴", label: "磁暴 1" },
    { p: 0, event: "磁暴", label: "磁暴 2" },
  ];
  const at = period + 10000;
  const rows = forecast(data, 0, period, 3 * period, [{ type: "磁暴", at, variant: "1" }]);
  assert.deepEqual(
    rows.map((r) => [r.start, r.end]),
    [
      [period, at],
      [at + 1200000, 3 * period],
      [at, at + 1140000],
    ],
  );
});
test("alerts match secondary jobs regardless of display filters, once per crossing", () => {
  const at = 24 * bell - 60000;
  const s = { ...meta, jobs: [], only: true };
  assert.equal(notices([timed], s, at - 500, at).length, 1);
  assert.equal(notices([timed], s, at, at + 500).length, 0);
  assert.equal(notices([timed], { ...s, done: [10, 11] }, at - 1, at).length, 0);
});
test("master switch silences subscriptions without clearing them", () => {
  const at = 24 * bell - 60000;
  const s = {...meta, reminders:false};
  assert.deepEqual(notices([timed],s,at-1,at),[]);
  assert.equal(notices([timed],{...s,reminders:true},at-1,at).length,1);
});
test("only EX+ targets trigger alerts, at the prerequisite opening", () => {
  const at = 24 * bell - 60000;
  const regular = { ...timed, steps: [{ rank: "高難", name: "普通高難" }] };
  const chains = [regular, timed, { ...timed, p: 0 }];
  assert.equal(plusChains(chains).length, 2);
  assert.equal(target(timed).id, 11);
  assert.deepEqual(notices(chains, { ...meta, done: [], sky: ["1晴朗"], eventNotice: true,
    log: [{ world: "甲", p: 1, at: at + 60000, type: "雷雨" }] }, at - 1, at),
    ["行星法恩娜 · 採礦＋刻木 【高難+】目標（先接「第一階段」）"]);
  assert.deepEqual(notices(chains, { ...meta, done: [11] }, at - 1, at), []);
});
test("server progress gates reminders even when a prerequisite is open", () => {
  const at = 24 * bell - 60000;
  const chain = { ...timed, minLog: 14 };
  const run = (world, level) => notices([chain],
    { ...meta, world, progress: { "1:甲": level, "0:乙": 13 } }, at - 1, at);
  assert.equal(run("甲", 13).length, 0);
  assert.equal(run("甲", 14).length, 1);
  assert.equal(run("乙", 14).length, 0);
});

import { projects, unlockLevel } from "../src/cosmicStages.js";
test("construction stages follow game order and only unlock at completion", () => {
  const ids = projects.map(list => list.flatMap(p => p.stages.map(stage => stage.id)));
  assert.deepEqual(ids.map(list => list.length), [63, 68]);
  assert.deepEqual(ids.flat(), Array.from({length:131}, (_,i) => i+1));
  assert.deepEqual([29,30,54,55,114,115,122,123].map(unlockLevel), [0,8,8,13,12,13,13,14]);
});

test("construction menus group rounds and completed facilities without duplicate choices", () => {
  for (const list of projects) {
    assert.equal(new Set(list.map(p => p.name)).size, list.length);
    for (const {name, stages} of list) {
      assert.doesNotMatch(name, /^第.+次/);
      assert.equal(new Set(stages.map(s => s.status)).size, stages.length);
      assert.ok(stages.length > 1);
    }
  }
  const energy = projects[1].find(p => p.name === "能量積蓄設施建設工程");
  assert.deepEqual(energy.stages.map(s => s.status), [
    "物資收集中", "第一次聯合工程準備中", "第一次聯合工程進行中",
    "第二次聯合工程準備中", "第二次聯合工程進行中", "已竣工（超級光能站）",
  ]);
  assert.deepEqual(energy.stages.map(s => unlockLevel(s.id)), [12,12,12,12,12,13]);
});
