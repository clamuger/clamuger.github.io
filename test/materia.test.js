import test from "node:test";
import assert from "node:assert/strict";
import { materia, materiaRows, groups, salesHeat, toggleChoice } from "../src/materia.js";

test("each grade contains seven combat, three crafting and three gathering materia", () => {
  assert.equal(new Set(materia.map(x => x.id)).size, 156);
  assert.equal(new Set(materia.map(x => x.name)).size, 156);
  for (let i = 1; i <= 12; i++) {
    assert.equal(materiaRows([], groups[0].values, [i]).length, 7);
    assert.equal(materiaRows([], groups[1].values, [i]).length, 3);
    assert.equal(materiaRows([], groups[2].values, [i]).length, 3);
  }
});
test("cached prices match by ID and absent entries remain visible", () => {
  const rows = materiaRows([{ id: 41780, volume: 0 }], groups[1].values, [12]);
  assert.equal(rows.length, 3);
  assert.equal(rows.find(x => x.name === "巨匠魔晶石拾貳型").volume, 0);
  assert.equal(rows[0].volume, undefined);
});

test("multiple types and grades form an intersection without mixing I and XI", () => {
  const rows = materiaRows([], ["武略", "巨匠"], [1, 12]);
  assert.deepEqual(rows.map(x => x.id), [5669, 5709, 41772, 41780]);
  assert.equal(materiaRows([], [], [11, 12]).length, 26);
  assert.equal(materiaRows([], ["雄略"]).length, 12);
  assert.equal(materiaRows().length, 156);
});
test("clearing the last option or selecting all restores the whole group", () => {
  assert.deepEqual(toggleChoice([1], 1, 12), []);
  assert.deepEqual(toggleChoice([1], 12, 12), [1, 12]);
  assert.deepEqual(toggleChoice([1, 12], 1, 12), [12]);
  assert.deepEqual(toggleChoice([1, 2], 3, 3), []);
});

test("gathering group contains all three green series and filters by grade", () => {
  const { values } = groups.find(g => g.label === "大地採集");
  assert.deepEqual(values, ["達識", "博識", "器識"]);
  const rows = materiaRows([], values);
  assert.equal(rows.length, 36);
  assert.equal(new Set(rows.map(r => r.icon)).size, 12);
  assert.deepEqual(materiaRows([], values, [12]).map(r => r.id), [41775, 41776, 41777]);
  assert.deepEqual(materiaRows([], ["器識", "武略"], [1]).map(r => r.id), [5669, 5694]);
});

test("sales heat distinguishes low sales, preserves ties and handles missing data", () => {
  for (const volume of [undefined, null, NaN, 0]) assert.equal(salesHeat(volume, 100), 0);
  assert.equal(salesHeat(0, 0), 0);
  assert.ok(salesHeat(0.1, 100) > 0);
  assert.ok(salesHeat(1, 100) < salesHeat(10, 100));
  assert.equal(salesHeat(100, 100), 1);
});
