import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../core/store.js";
import { cycle } from "../core/game-time.js";
import {
  migrateLegacy,
  valid,
  move,
  compare,
} from "../eorzea-journal/tasks.js";

function memory() {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
  };
}
const journal = (storage) =>
  createStore({
    key: "test",
    legacyKey: "legacy",
    storage,
    validate: valid,
    initial: () => [],
    migrations: [migrateLegacy],
  });
const wish = (name) => ({
  name,
  kind: "once",
  done: null,
  day: 0,
  time: "00:00",
  end: 0,
  mins: 0,
});
test("upgrading keeps custom wishes, IDs, order and deletions across reloads", () => {
  const db = memory();
  db.setItem(
    "legacy",
    JSON.stringify([wish("坐騎"), { ...wish("仙人彩"), done: 1 }]),
  );
  const store = journal(db);
  const list = store.read().data;
  assert.equal(list.length, 2);
  assert.equal(list[1].done, 1);
  assert.deepEqual(journal(db).read().data, list);
  assert.deepEqual(store.decode(store.encode(list)), list);
  store.write([]);
  assert.deepEqual(journal(db).read().data, []);
});
test("old gold trio merges once, custom copy remains", () => {
  const tasks = ["仙人彩", "時尚品鑑", "金碟小遊戲", "仙人彩"].map(
    (name, i) => ({ ...wish(name), kind: "weekly", day: 6, custom: i === 3 }),
  );
  const result = migrateLegacy(tasks);
  assert.equal(result.length, 2);
  assert.equal(result[0].source, "gold");
  assert.equal(result[1].name, "仙人彩");
});
test("last ten snapshots, mirror recovery and stale write protection", () => {
  const db = memory(),
    store = journal(db),
    stale = journal(db);
  store.read();
  stale.read();
  for (let i = 0; i < 12; i++) store.write(migrateLegacy([wish(String(i))]));
  assert.equal(store.snapshots().length, 10);
  assert.equal(store.snapshots()[0].data[0].name, "10");
  assert.throws(() => stale.write([]));
  db.setItem("test", "!");
  assert.equal(store.read().recovered, true);
  assert.equal(store.read().data[0].name, "11");
  db.setItem("test", JSON.stringify({ key: "test", version: 2, data: [] }));
  assert.throws(() => store.read(), RangeError);
  assert.throws(() => store.write([]));
});
test("manual ordering respects groups and survives completion and archive", () => {
  const list = migrateLegacy([wish("a"), wish("b"), wish("c")]);
  list[2].priority = 2;
  assert.equal(move(list, 0, 2), false);
  assert.equal(move(list, 0, 1), true);
  const ordered = () => [...list].sort(compare).map((t) => t.name);
  assert.deepEqual(ordered(), ["c", "b", "a"]);
  list[0].done = 1;
  assert.deepEqual(ordered(), ["c", "a", "b"]);
  assert.equal(move(list, 0, 1), false);
  list[0].archived = true;
  assert.deepEqual(
    journal(memory()).decode(journal(memory()).encode(list)),
    list,
  );
  list[0].archived = false;
  list[0].done = null;
  assert.deepEqual(ordered(), ["c", "b", "a"]);
});
test("Taiwan reset boundaries", () => {
  for (const [kind, time] of [
    ["daily", "04:00"],
    ["daily", "23:00"],
    ["weekly", "16:00"],
  ]) {
    const now = Date.parse("2026-12-29T" + time + ":00+08:00");
    const t = { kind, time, day: 2 };
    assert.equal(cycle(t, now) - cycle(t, now - 1), kind === "daily" ? 1 : 7);
  }
});
