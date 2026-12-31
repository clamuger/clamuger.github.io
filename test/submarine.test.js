import test from "node:test";
import assert from "node:assert/strict";
import { plan, ids, chains } from "../src/submarine.js";
function simulate(minutes, cycle = 0, level = 95, buffer = 2) {
  const points = {};
  for (const id of [0, 2, 5, 10])
    points[id] = {
      id,
      map: 0,
      level: 1,
      x: 0,
      y: 0,
      z: 0,
      cost: 5,
      xp: id,
      minutes: id === 5 ? minutes : 20,
    };
  const parts = {};
  for (const n of [3, 11, 4, 5, 10]) {
    parts[n] = [0, 0, 25, 5, 0, 0, 25, 25];
    parts[n + 20] = [0, 0, 50, 20, 0, 0, 35, 30];
  }
  return plan(
    { points, parts, ranks: { [level]: [0, 80, 0, 0, 0, 0, 0] } },
    { id: 5, cycle, level, buffer },
  );
}
test("six main chains, no branches or duplicate sectors", () => {
  assert.deepEqual(
    chains.map((c) => c.at(-1)),
    [30, 49, 72, 93, 114, 135],
  );
  assert.equal(new Set(ids).size, 52);
});
test("required sector and only discovered stops within daily cap", () => {
  assert.deepEqual(
    simulate(800).best.path.map((p) => p.id),
    [2, 5],
  );
  assert.equal(simulate(857).best.path.length, 1);
  assert.equal(simulate(858).hours, 48);
  assert.equal(simulate(858).slack, 1.5);
  assert.equal(simulate(858).upgrade.names.length, 1);
  assert.equal(simulate(858, 24).best, undefined);
  assert.equal(simulate(858, 0, 95, 1.5).hours, 24);
});
test("level, 46-hour cap, and forced cycles", () => {
  assert.equal(simulate(800, 0, 24).best, undefined);
  assert.equal(simulate(800, 48).hours, 48);
  assert.equal(simulate(2914).best.path.length, 1);
  assert.equal(simulate(2915).best, undefined);
});
