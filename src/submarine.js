import { read } from "./ventures.js";

// Trace each exit back to its first required sector. The final sea stops at T.
export const chains = [
  [2, 5, 10, 14, 15, 19, 20, 25, 26, 27, 28, 30],
  [32, 33, 34, 37, 38, 39, 42, 43, 47, 49],
  [53, 55, 57, 59, 62, 65, 70, 72],
  [74, 75, 79, 83, 85, 89, 93],
  [95, 96, 100, 104, 106, 111, 114],
  [116, 117, 121, 124, 128, 129, 133, 135],
];
export const ids = chains.flat();
const ports = [0, 31, 52, 73, 94, 115];
export async function loadSea() {
  const rows = await Promise.all(
    ["Map", "Exploration", "Part", "Rank"].map(async (name) => {
      const table = {};
      await read("Submarine" + name, (r) => {
        table[r[0]] = r;
      });
      return table;
    }),
  );
  return catalog(...rows);
}
export function catalog(maps, exploration, parts, ranks) {
  const points = {};
  for (const id of [...ports, ...ids]) {
    const [, , code, x, y, z, map, , , level, , minutes, cost, xp] =
      exploration[id];
    points[id] = {
      id,
      code,
      name: exploration[id][1],
      x: +x,
      y: +y,
      z: +z,
      sea: maps[map][1],
      map: map - 1,
      level: +level,
      minutes: +minutes,
      cost: +cost,
      xp: +xp,
    };
  }
  return { points, parts, ranks };
}
const compare = (a, b) => b.xp - a.xp || a.time - b.time || a.used - b.used;
export function leg(a, b, speed) {
  const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  return {
    used: Math.floor(d * 0.035) + b.cost,
    time:
      Math.floor((d * 2394) / speed) + Math.floor((b.minutes * 4200) / speed),
  };
}
export function plan({ points, parts, ranks }, { id, level, cycle, buffer }) {
  const target = points[id],
    port = points[ports[target.map]],
    rank = ranks[level];
  const pool = chains[target.map]
    .filter((n) => n <= id && points[n].level <= level)
    .map((n) => points[n]);
  function build(code, mask = 0) {
    const pieces = [code === 1123 ? 3 : 11, 4, 5, 10].map(
      (n, i) => parts[n + ((mask >> i) & 1) * 20],
    );
    const sum = (k) => pieces.reduce((s, p) => s + Number(p[k]), 0);
    const speed = +rank[5] + sum(6),
      range = +rank[6] + sum(7);
    const single = leg(port, target, speed);
    const required = Math.max(target.level, ...pieces.map((p) => +p[2]));
    const reason =
      level < required
        ? "需 Lv." + required
        : sum(3) > +rank[1]
          ? "容量不足"
          : single.used > range
            ? "航程差 " + (single.used - range)
            : "";
    return { code, mask, speed, range, reason, single: single.time + 43200 };
  }
  const builds = [build(1123), build(3123)];
  const fastest = Math.min(
    ...builds.filter((b) => !b.reason).map((b) => b.single),
  );
  const hours = cycle || (fastest <= (24 - buffer) * 3600 ? 24 : 48);
  const limit = (hours - buffer) * 3600;
  for (const b of builds) {
    if (b.reason) continue;
    if (b.single > limit) {
      b.reason = "超時";
      continue;
    }
    const path = [];
    function visit(from, time, used, xp) {
      if (path.includes(target)) {
        const route = { time, used, xp, path: path.slice(), code: b.code };
        if (!b.best || compare(route, b.best) < 0) b.best = route;
      }
      if (path.length === 5) return;
      for (const p of pool) {
        if (path.includes(p)) continue;
        const l = leg(from, p, b.speed);
        if (time + l.time > limit || used + l.used > b.range) continue;
        path.push(p);
        visit(p, time + l.time, used + l.used, xp + p.xp);
        path.pop();
      }
    }
    visit(port, 43200, 0, 0);
  }
  const best = builds
    .map((b) => b.best)
    .filter(Boolean)
    .sort(compare)[0];
  const daily = cycle || 24;
  const slack = Math.floor((daily - fastest / 3600) * 2) / 2;
  const upgrades = [];
  if (fastest > (daily - buffer) * 3600 && level >= 50) {
    for (let mask = 1; mask < 16; mask++)
      for (const code of [1123, 3123]) {
        const u = build(code, mask);
        if (!u.reason && u.single <= (daily - buffer) * 3600)
          upgrades.push({
            ...u,
            names: ["船體", "船尾", "船首", "船橋"].filter(
              (_, i) => mask & (1 << i),
            ),
          });
      }
  }
  upgrades.sort(
    (a, b) => a.names.length - b.names.length || a.single - b.single,
  );
  return {
    best,
    builds,
    hours,
    slack: slack >= 0 && slack < buffer ? slack : null,
    upgrade: upgrades[0],
  };
}
