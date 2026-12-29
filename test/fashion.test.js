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
