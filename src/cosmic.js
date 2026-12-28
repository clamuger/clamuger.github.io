import { read, version } from "./ventures.js";

export const planets = [
  {
    name: "渴望灣",
    weather: ["月塵", "晴朗", "靈風"],
    thresholds: [15, 85],
    events: ["磁暴", "流星雨", "孢子霧"],
  },
  {
    name: "行星法恩娜",
    weather: ["晴朗", "陰雲", "小雨"],
    thresholds: [60, 80],
    events: ["雷雨", "寒冷氣流", "玻璃雨"],
  },
];
export const jobs = "刻木 鍛造 甲冑 雕金 製革 裁縫 鍊金 烹調 採礦 園藝 捕魚".split(" ");
export const ranks = ["", "D", "C", "B", "A", "高難", "高難+"];
export const rewards = [
  "票據",
  "宇宙信用點",
  "星球信用點",
  "研究 I",
  "研究 II",
  "研究 III",
  "研究 IV",
  "研究 V",
];
export const hour = 3600000,
  bell = 175000,
  period = 8 * bell;
export const et = (ms) =>
  new Date(Math.floor((ms * 60) / bell) * 60000).toISOString().slice(11, 16);
export function weather(p, slot) {
  // Each day has three slots. The seed uses the next ET boundary, modulo 24.
  const seed = Math.floor(slot / 3) * 100 + ((slot + 1) % 3) * 8;
  const mix = ((seed << 11) ^ seed) >>> 0;
  const roll = (((mix >>> 8) ^ mix) >>> 0) % 100;
  const {
    thresholds: [a, b],
    weather,
  } = planets[p];
  return weather[roll < a ? 0 : roll < b ? 1 : 2];
}
export function sky(p, now, end) {
  const out = [];
  for (let i = Math.floor(now / period); i * period < end; i++) {
    const name = weather(p, i);
    if (out.at(-1)?.name === name) out.at(-1).end += period;
    else out.push({ name, start: i * period, end: (i + 1) * period });
  }
  return out;
}
export function catalog({
  MissionUnit,
  MissionReward,
  MissionLotterySpecialCond,
  EmergencyMission,
  EmergencyMissionGroup,
}) {
  const index = (rows) => new Map(rows.map((row) => [+row[0], row]));
  const pay = index(MissionReward),
    cond = index(MissionLotterySpecialCond);
  const groups = new Map(EmergencyMission.map(([key, id]) => [id, Math.floor(+key)]));
  const events = new Map(
    EmergencyMissionGroup.map(([key, id]) => [+id, groups.get(key.split(".")[0])]),
  );
  const chains = [],
    byId = new Map();
  // Some gathering missions precede their prerequisites in the sheet.
  const units = index(MissionUnit);
  function append(row) {
    if (byId.has(+row[0])) return;
    if (+row[17]) append(units.get(+row[17]));
    const id = +row[0],
      p = +(id > 544),
      r = pay.get(+row[9]);
    const amounts = [+r[17], +r[4], +r[5], 0, 0, 0, 0, 0];
    for (const i of [8, 11, 14]) if (+r[i]) amounts[2 + Number(r[i])] += +r[i + 1];
    const step = {
      id,
      name: row[1].replace(/^\uE0BE\s*/, ""),
      rank: row[6] === "True" ? "緊急" : ranks[row[7]],
      amounts,
    };
    let chain = byId.get(+row[17]);
    if (!chain) {
      const [, from, to, w] = (cond.get(+row[16]) || [0, 0, 0, 0]).map(Number);
      const required = { 49: "靈風", 148: "月塵", 3: "陰雲", 7: "小雨" }[w];
      const group = events.get(id),
        variant = group - (p ? 8 : 1);
      const event = group ? planets[p].events[Math.floor(variant / 2)] : "";
      const type = event ? "緊急" : required ? "天氣" : to ? "時間" : "一般";
      const label = event
        ? event + " " + ((variant % 2) + 1)
        : required || (to ? "ET " + from + "–" + to : "依遊戲進度");
      chain = {
        id,
        p,
        type,
        from,
        to,
        required,
        event,
        label,
        jobs: row
          .slice(3, 5)
          .filter(Number)
          .map((v) => jobs[v - 9]),
        steps: [],
        total: Array(8).fill(0),
      };
      chains.push(chain);
    }
    byId.set(id, chain);
    chain.steps.push(step);
    amounts.forEach((v, i) => (chain.total[i] += v));
  }
  for (const row of MissionUnit) if (row[1]) append(row);
  if (byId.size !== 1039 || chains.length !== 874 || chains.filter((c) => c.event).length !== 66)
    throw Error("任務資料不完整");
  return chains;
}
export async function loadCatalog() {
  const key = "cosmic-catalog-v1-" + version;
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (data?.length === 874 && data.every((c) => c.steps?.length && c.total?.length === 8))
      return data;
  } catch {}
  const tables = {};
  await Promise.all(
    [
      "MissionUnit",
      "MissionReward",
      "MissionLotterySpecialCond",
      "EmergencyMission",
      "EmergencyMissionGroup",
    ].map(async (name) => {
      tables[name] = [];
      await read("WKS" + name, (row) => tables[name].push(row));
    }),
  );
  const data = catalog(tables);
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
  return data;
}
export function forecast(chains, p, now, end, records = []) {
  const skies = sky(p, now, end);
  const out = [];
  for (const c of chains) {
    if (c.p !== p) continue;
    function add(start, stop) {
      if (start < end && stop > now) out.push({ c, start, end: stop });
    }
    if (c.to) {
      for (let d = Math.floor(now / (24 * bell)) * 24; d * bell < end; d += 24)
        add((d + c.from) * bell, (d + c.to) * bell);
    } else if (c.required) {
      for (const s of skies.filter((s) => s.name === c.required)) {
        let start = s.start;
        for (const r of records) {
          if (r.at >= s.end || r.at + 1200000 <= start) continue;
          if (start < r.at) add(start, r.at);
          start = r.at + 1200000;
        }
        if (start < s.end) add(start, s.end);
      }
    } else if (c.event) {
      for (const r of records)
        if (r.type === c.event && (!r.variant || c.label === r.type + " " + r.variant))
          add(r.at, r.at + 19 * 60000);
    }
  }
  return out;
}
export function estimate(at) {
  return [3, 3.75, 4.75, 6].map((h) => at + h * hour);
}
export const complete = (c, s) => c.steps.every((m) => s.done.includes(m.id));
export const subscribed = (c, s) =>
  s.watch.includes(c.id) || c.jobs.some((j) => s.roles.includes(j));
export function notices(chains, s, last, now) {
  if (s.reminders === false) return [];
  const lead = s.lead * 1000,
    out = new Set();
  const due = (t) => t > last && t <= now;
  planets.forEach(({ name, events }, p) => {
    const log = s.log.filter((r) => r.p === p && r.world === s.world);
    const alerts = log.filter((r) => events.includes(r.type));
    const end = now + lead + 1;
    for (const { c, start } of forecast(chains, p, last, end, alerts)) {
      if (!due(start - lead) || !subscribed(c, s) || (s.skip && complete(c, s))) continue;
      out.add(name + " · " + c.jobs.join("＋") + " " + c.steps[0].name);
    }
    for (const w of sky(p, last, end)) {
      if (
        due(w.start - lead) &&
        s.sky.includes(p + w.name) &&
        weather(p, w.start / period - 1) !== w.name &&
        !alerts.some((r) => r.at <= w.start && w.start < r.at + 1200000)
      )
        out.add(name + " · " + w.name);
    }
    if (s.eventNotice) {
      for (const r of log) if (due(r.at - lead)) out.add(name + " · " + r.type);
      const prev = alerts.filter((r) => r.at <= now).at(-1);
      if (prev && due(estimate(prev.at)[1])) out.add(name + " · 進入緊急事件常見區間（推估）");
    }
  });
  return [...out];
}
