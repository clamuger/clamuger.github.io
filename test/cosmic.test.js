import test from "node:test";
import assert from "node:assert/strict";
import { et, bell, sky, period, forecast, estimate, notices, hour } from "../src/cosmic.js";
const timed = {
  p: 1,
  id: 10,
  jobs: ["採礦", "刻木"],
  steps: [{ id: 10, name: "第一階段" }, { id: 11 }],
  from: 0,
  to: 4,
};
const meta = {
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
  const s = { ...meta, p: 0, jobs: [], only: true };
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
test("estimates remain local to world and planet", () => {
  const [a, b, c, d] = estimate(0);
  assert.deepEqual([a, b, c, d], [3 * hour, 3.75 * hour, 4.75 * hour, 6 * hour]);
  const s = { ...meta, eventNotice: true, log: [{ world: "甲", p: 0, at: 0, type: "磁暴" }] };
  assert.equal(notices([], s, b - 1, b).length, 1);
  assert.equal(notices([], { ...s, world: "乙" }, b - 1, b).length, 0);
});
