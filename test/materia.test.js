import test from "node:test";
import assert from "node:assert/strict";
import { materia, materiaRows } from "../src/materia.js";

test("each grade contains seven combat and three crafting materia", () => {
  assert.equal(new Set(materia.map(x => x.id)).size, 120);
  assert.equal(new Set(materia.map(x => x.name)).size, 120);
  for (let i = 1; i <= 12; i++) {
    assert.equal(materiaRows([], "戰鬥", String(i)).length, 7);
    assert.equal(materiaRows([], "能工巧匠", String(i)).length, 3);
  }
});
test("cached prices match by ID and absent entries remain visible", () => {
  const rows = materiaRows([{ id: 41780, volume: 0 }], "能工巧匠", "12");
  assert.equal(rows.length, 3);
  assert.equal(rows.find(x => x.name === "巨匠魔晶石拾貳型").volume, 0);
  assert.equal(rows[0].volume, undefined);
});
