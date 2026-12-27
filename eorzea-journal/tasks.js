import { cycle, done, presets } from "../core/game-time.js";
const [daily, weekly, supply] = presets;
function template(id, name, { time, day }) {
  return {
    id,
    name,
    time,
    day: day ?? 0,
    kind: day === undefined ? "daily" : "weekly",
  };
}
export const catalog = [
  template("mini", "金碟迷你彩", daily),
  template("squad", "冒險者分隊", daily),
  template("map", "藏寶圖", daily),
  template("sub", "收潛艇", daily),
  template("supply", "軍團籌備任務", supply),
  template("gold", "仙人彩、時尚品鑑、金碟小遊戲", { day: 6, time: "00:00" }),
  template("tax", "查稅", { day: 0, time: "00:00" }),
  template("blue", "假面狂歡", weekly),
  template("doma", "多瑪飛地", weekly),
  template("tails", "天書奇談", weekly),
];
export function migrateLegacy(list) {
  if (!Array.isArray(list)) throw Error("Expected journal list");
  const used = new Set();
  const tasks = list.map((t) => {
    const copy = {
      ...t,
      id: crypto.randomUUID(),
      archived: false,
      priority: t.priority ?? 1,
    };
    if (
      t.priority === undefined &&
      t.kind === "timer" &&
      ["藏寶圖", "收潛艇"].includes(t.name)
    )
      Object.assign(copy, {
        kind: "daily",
        time: daily.time,
        mins: 0,
        end: 0,
        done: null,
      });
    const source = catalog.find(
      (x) => x.name === copy.name && x.kind === copy.kind && !used.has(x.id),
    );
    if (source && !t.custom) {
      copy.source = source.id;
      used.add(source.id);
    }
    return copy;
  });
  const group = ["仙人彩", "時尚品鑑", "金碟小遊戲"].map((name) =>
    tasks.find((t) => t.kind === "weekly" && t.name === name && !t.custom),
  );
  if (used.has("gold") || group.some((t) => !t)) return tasks;
  const merged = {
    ...group[0],
    name: catalog.find((t) => t.id === "gold").name,
    source: "gold",
    priority: Math.max(...group.map((t) => t.priority)),
  };
  merged.done = group.every(done) ? cycle(merged) : null;
  return tasks.flatMap((t) =>
    t === group[0] ? [merged] : group.includes(t) ? [] : [t],
  );
}
export function valid(items) {
  return (
    Array.isArray(items) &&
    items.every(
      (t) =>
        t &&
        typeof t.id === "string" &&
        t.id &&
        typeof t.name === "string" &&
        [0, 1, 2].includes(t.priority) &&
        ["daily", "weekly", "once", "timer"].includes(t.kind) &&
        Number.isInteger(t.day) &&
        t.day >= 0 &&
        t.day < 7 &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time) &&
        Number.isInteger(t.mins) &&
        t.mins >= 0 &&
        t.mins < 600000 &&
        Number.isFinite(t.end) &&
        (t.done === null || Number.isFinite(t.done)) &&
        typeof t.archived === "boolean" &&
        (!t.archived || (t.kind === "once" && t.done === 1)),
    ) &&
    new Set(items.map((t) => t.id)).size === items.length
  );
}
export const compare = (a, b) =>
  Number(done(a)) - Number(done(b)) || b.priority - a.priority;
export function canMove(a, b) {
  return (
    a &&
    b &&
    a !== b &&
    a.kind === b.kind &&
    !a.archived &&
    !b.archived &&
    compare(a, b) === 0
  );
}
// The array preserves manual order. Display sorting never mutates it.
export function move(items, from, to) {
  if (!canMove(items[from], items[to])) return false;
  items.splice(to, 0, items.splice(from, 1)[0]);
  return true;
}
