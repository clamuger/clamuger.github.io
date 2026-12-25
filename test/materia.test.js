import test from "node:test";
import assert from "node:assert/strict";
import { materia, materiaRows, groups, toggleChoice } from "../src/materia.js";

test("each grade contains seven combat and three crafting materia", () => {
  assert.equal(new Set(materia.map(x => x.id)).size, 120);
  assert.equal(new Set(materia.map(x => x.name)).size, 120);
  for (let i = 1; i <= 12; i++) {
    assert.equal(materiaRows([], groups[0].values, [i]).length, 7);
    assert.equal(materiaRows([], groups[1].values, [i]).length, 3);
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
  assert.equal(materiaRows([], [], [11, 12]).length, 20);
  assert.equal(materiaRows([], ["雄略"]).length, 12);
  assert.equal(materiaRows().length, 120);
});
test("clearing the last option or selecting all restores the whole group", () => {
  assert.deepEqual(toggleChoice([1], 1, 12), []);
  assert.deepEqual(toggleChoice([1], 12, 12), [1, 12]);
  assert.deepEqual(toggleChoice([1, 12], 1, 12), [12]);
  assert.deepEqual(toggleChoice([1, 2], 3, 3), []);
});
