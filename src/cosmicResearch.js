import { read, version } from "./ventures.js";
import { forecast, progress } from "./cosmic.js";

export const researchTypes = ["I", "II", "III", "IV", "V"];
const il = [10, 30, 55, 150, 290, 430, 560, 690, 720, 725, 730, 735, 740, 750];
export const stageNames = il.map((level, i) =>
  (i < 8 ? "原型 v0." + (i + 1) : i === 8 ? "宇宙工具" : i === 13 ? "最終階段" : "宇宙工具 v1." + (i - 8)) + " · IL" + level
);
export const defaultProfile = () => ({ stage: -1, points: [], estimates: {} });

// The fixed TC sheet has 14 cumulative upgrade thresholds followed by 14
// storage caps for each of the five data types. Row 1 is common to all classes.
export function parseResearchStages(row) {
  const n = row?.slice(1).map(Number);
  if (+row?.[0] !== 1 || n?.length !== 140 || n.some(v => !Number.isInteger(v) || v < 0))
    throw Error("宇宙工具階段資料不完整");
  const stages = stageNames.map((name, i) => ({
    name,
    goal: researchTypes.map((_, j) => n[j * 28 + i]),
    cap: researchTypes.map((_, j) => n[j * 28 + 14 + i]),
  }));
  if (stages[8].goal[0] !== 2800 || stages[13].goal[4] !== 1500 ||
      stages.some((s, i) => s.goal.some((g, j) => g > s.cap[j] || (i > 0 && g < stages[i - 1].goal[j]))))
    throw Error("宇宙工具階段資料與繁中版本不符");
  return stages;
}
export async function loadResearchStages() {
  const key = "cosmic-research-stages-" + version;
  try {
    const row = JSON.parse(localStorage.getItem(key));
    if (row) return parseResearchStages(row);
  } catch {}
  let row;
  await read("WKSCosmoToolDataAmount", r => { if (+r[0] === 1) row = r; });
  const stages = parseResearchStages(row);
  try { localStorage.setItem(key, JSON.stringify(row)); } catch {}
  return stages;
}
export const bonusPercent = n => n >= 5 ? 150 : n >= 3 ? 100 : n >= 1 ? 50 : 0;

export function researchState(stages, profile, counts = [0, 0]) {
  const stage = stages[profile.stage];
  if (!stage) return null;
  const next = stages[profile.stage + 1];
  const points = stage.goal.map((g, i) => Math.max(g, Math.min(stage.cap[i], Number(profile.points[i]) || 0)));
  const tier = profile.stage <= 8 ? 0 : 1;
  return { stage, next, points, tier, bonus: bonusPercent(counts[tier]),
    gap: points.map((p, i) => Math.max(0, (next?.goal[i] ?? p) - p)),
    space: points.map((p, i) => Math.max(0, stage.cap[i] - p)),
  };
}
export function researchRows(chains, s, options) {
  const {job, rank, rating, state, estimates, now, alerts, liveOnly, usefulOnly, sort, scope} = options;
  const out = [];
  for (const c of chains) {
    if (c.p !== s.p || !c.jobs.includes(job) || c.event) continue;
    let gate = 0;
    const window = c.type === "一般" ? null : forecast([c], s.p, now, now + 24 * 3600000, alerts)[0];
    const live = c.type === "一般" || !!window && window.start <= now;
    if (liveOnly && !live) continue;
    for (const [i, m] of c.steps.entries()) {
      if (options.skipHard && ["高難", "高難+"].includes(m.rank)) break;
      gate = Math.max(gate, m.minLog ?? c.minLog ?? 0);
      if (gate > progress(s)) break;
      const a = ["A", "高難", "高難+"].includes(m.rank);
      if (rank === "A級全部" ? !a : rank !== "全部等級" && m.rank !== rank) continue;
      // A chain's earlier steps must be gold. A gold-only target is never estimated
      // as silver/bronze. row[10]/row[11] are thresholds, not reward multipliers.
      const goldOnly = !m.silver && m.gold > 0;
      if (goldOnly && rating !== 5) continue;
      const prefix = c.steps.slice(0, i + 1);
      const amounts = m.amounts.map(v => v * rating);
      const route = amounts.map((v, j) => v + prefix.slice(0, -1).reduce((sum, p) => sum + p.amounts[j] * 5, 0));
      const raw = (scope === "single" ? amounts : route).slice(3, 8);
      // Estimate each mission separately before applying shared storage and goal caps.
      const factor = 1 + (state?.bonus ?? 0) / 100;
      const steps = scope === "single" ? [m] : prefix;
      const earned = raw.map((v, j) => {
        if (!state) return v;
        const boosted = steps.reduce((sum, step) =>
          sum + Math.floor(step.amounts[j + 3] * (step === m ? rating : 5) * factor), 0);
        return Math.min(boosted, state.space[j]);
      });
      const useful = earned.map((v, j) => state ? Math.min(v, state.gap[j]) : v);
      const measured = estimates[scope + ":" + m.id] ?? {};
      const minutes = +measured.minutes || 0;
      const chance = measured.chance === "" || measured.chance == null ? 1 : Math.max(0, Math.min(1, +measured.chance / 100));
      const weight = useful.reduce((sum, v, j) => sum + v * (j + 1), 0);
      const score = weight * chance;
      if (usefulOnly && !weight) continue;
      out.push({c, m, prefix, amounts, route, raw, earned, useful, score, minutes, chance, live, window,
        rate: minutes > 0 ? score / minutes : null, goldOnly});
    }
  }
  const value = r => sort === "rate" ? r.rate ?? -1 : sort === "sum" ? r.useful.reduce((a,b) => a+b,0) :
    sort === "priority" ? r.score : r.useful[Number(sort)] ?? 0;
  return out.sort((a,b) => value(b)-value(a) || b.score-a.score || Number(b.live)-Number(a.live) || a.m.id-b.m.id);
}
