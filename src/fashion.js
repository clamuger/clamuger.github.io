import translations from "./fashion-zh-TW.json" with { type: "json" };

export function fashionText(group, original) {
  const table = translations[group];
  return Object.hasOwn(table, original) ? table[original] : original;
}

export function gearUrl(record, names) {
  const name = names?.[record.id];
  if (record.slot === "染劑" || !name) return undefined;
  return "https://ff14.huijiwiki.com/wiki/物品:" + encodeURIComponent(name);
}

export const slots = {
  weapon: "武器",
  head: "頭部",
  body: "身體",
  hands: "手部",
  legs: "腿部",
  feet: "腳部",
  ear: "耳飾",
  neck: "項鍊",
  wrist: "手環",
  ring: "戒指",
  left_ring: "左戒指",
  right_ring: "右戒指",
};
const weekMs = 7 * 86400000;
export const start = (week) =>
  Date.UTC(2026, 11, 22, 8) + (week - 465) * weekMs;
export const currentWeek = (now) =>
  465 + Math.floor((now - start(465)) / weekMs);
export const date = (t) => new Date(t).toISOString().slice(0, 10);

export function weekView(weeks, selected, now) {
  const current = currentWeek(now);
  const report = weeks.find(w => w.week === (selected || current))
    ?? weeks.find(w => w.week === current);
  return {
    report: report ?? { week: current, hints: [], dyes: {} },
    missing: !report,
    beforeJudging: (!report || report.week === current) && now < start(current) + 3 * 86400000,
  };
}

export function historyOf(weeks) {
  const items = new Map();
  for (const w of weeks) {
    function add(id, slot) {
      if (!items.has(id)) items.set(id, { id, slot, weeks: new Set() });
      const entry = items.get(id);
      entry.weeks.add(w.week);
      if (!entry.sources && Array.isArray(w.sources?.[id])) entry.sources = w.sources[id];
    }
    for (const h of w.hints) for (const id of h.ids) add(id, h.slot);
    for (const id of Object.values(w.dyes)) add(id, "染劑");
    for (const recipe of [w[80], w[100]]) {
      if (!recipe) continue;
      for (const [slot, id] of Object.entries(recipe.gear)) add(id, slot);
      for (const id of Object.values(recipe.dyes)) add(id, "染劑");
    }
  }
  return items;
}

const jobOrder = [
  27, 28,
  ...Array.from({ length: 42 }, (_, i) => i + 1).filter(
    (i) => i !== 27 && i !== 28,
  ),
];

// Preserve the published IDs even if the local item catalog is incomplete.
export function originalPlan(w, catalog, owned) {
  const recipe = w[100];
  if (!recipe) return;
  const ids = Object.values(recipe.gear);
  return {
    ...recipe,
    job: jobOrder.find((job) => ids.every((id) => catalog[id]?.jobs?.includes(job))),
    missing: ids.filter((id) => !owned.includes(id)).length,
  };
}

// Candidate gear shares a hint, but the resulting score is unverified.
// A one-piece recipe also permits a different, undyed target slot.
export function plans(w, goal, catalog, owned, prices) {
  const recipe = w[goal];
  if (!recipe) return [];
  const dyes = Object.values(recipe.dyes);
  const cost = (id) => (owned.includes(id) ? 0 : (prices[id] ?? Infinity));
  function choices(slot, original, job) {
    const hint = w.hints.find((h) => h.slot === slot);
    const ids = [...new Set([original, ...(hint?.ids || [])])].filter(
      (id) =>
        catalog[id]?.jobs?.includes(job) &&
        (!recipe.dyes[slot] || catalog[id].dyeable),
    );
    return ids.sort(
      (a, b) =>
        Number(owned.includes(b)) - Number(owned.includes(a)) ||
        cost(a) - cost(b) ||
        Number(b === original) - Number(a === original),
    );
  }
  const options = [recipe.gear];
  if (goal === "80" && Object.keys(recipe.gear).length === 1) {
    for (const { slot } of w.hints) {
      if (!recipe.gear[slot] && !recipe.dyes[slot] && !slot.includes("ring"))
        options.push({ [slot]: null });
    }
  }
  const results = new Map();
  for (const job of jobOrder) {
    const pair = w.hints
      .filter((h) => !h.slot.includes("ring"))
      .map((h) => [
        h.slot,
        h.ids.find((i) => owned.includes(i) && catalog[i]?.jobs?.includes(job)),
      ])
      .filter(([, id]) => id);
    if (goal === "80" && new Set(pair.map((x) => x[0])).size >= 2) {
      const gear = Object.fromEntries(pair.slice(0, 2));
      if (Object.keys(gear).length === 2)
        if (!results.has(JSON.stringify(gear)))
          results.set(JSON.stringify(gear), {
            gear,
            dyes: {},
            missing: 0,
            price: 0,
            job,
          });
    }
    for (const option of options) {
      const gear = Object.fromEntries(
        Object.entries(option).map(([slot, id]) => [
          slot,
          choices(slot, id, job)[0],
        ]),
      );
      const ids = Object.values(gear);
      if (ids.some((id) => !id) || dyes.some((id) => !catalog[id])) continue;
      const key = JSON.stringify([gear, recipe.dyes]);
      if (!results.has(key))
        results.set(key, {
          gear,
          job,
          dyes: recipe.dyes,
          substitutions: Object.entries(gear).filter(
            ([slot, id]) => recipe.gear[slot] !== id,
          ).length,
          missing: ids.filter((id) => !owned.includes(id)).length,
          price: ids.reduce((sum, id) => sum + cost(id), 0),
        });
    }
  }
  return [...results.values()].sort(
    (a, b) =>
      a.missing - b.missing ||
      Object.keys(a.dyes).length - Object.keys(b.dyes).length ||
      a.price - b.price ||
      (a.substitutions ?? 0) - (b.substitutions ?? 0),
  );
}
