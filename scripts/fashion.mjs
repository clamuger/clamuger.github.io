import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import Papa from "papaparse";
import { sources } from "../src/fashion-sources.js";
import { currentWeek, slots, historyOf } from "../src/fashion.js";

const source = "https://fashionreportxiv.com/api/";
const archive = "fashion-weeks.json";
const local = process.argv[2];
async function load(path, file) {
  if (local) return JSON.parse(readFileSync(local + "/" + file));
  const res = await fetch(source + path, {
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw Error("Report HTTP " + res.status);
  return res.json();
}
const state = await load("report-state", "report");
const { week, reportTitle, hints } = state.lastOptions;
const n = Number(week);
if (
  !Number.isSafeInteger(n) ||
  n > currentWeek(Date.now()) ||
  !hints.length ||
  !hints.every((h) => Object.hasOwn(slots, h.slot) && h.hint)
)
  throw Error("Invalid report");
const data = JSON.parse(readFileSync(archive));
const previous = data.find((w) => w.week === n);
if (!local && n !== currentWeek(Date.now()))
  throw Error("Source still shows previous week");
const csv = local
  ? readFileSync(local + "/fixed.csv")
  : Buffer.from(
      await (
        await fetch(
          "https://raw.githubusercontent.com/xivapi/ffxiv-datamining/5d45773d35a859bf2ea25c20616554cb508bc5ae/csv/en/Item.csv",
        )
      ).arrayBuffer(),
    );
if (
  createHash("sha256").update(csv).digest("hex") !==
  "bea47a186c8d9533808d2436610c866a4dc22590455eca11973a289ffe470dd2"
)
  throw Error("Unexpected Item.csv");
const norm = (name) => name.trim().toLowerCase().replaceAll("’", "'");
const names = new Map();
Papa.parse(csv.toString(), {
  delimiter: ",",
  step: ({ data: r }) => {
    if (+r[0] > 0 && r[4]) {
      const key = norm(r[4]);
      names.set(key, names.has(key) ? null : +r[0]);
    }
  },
});
const id = (name) => names.get(norm(name)) || null;
const w = { week: n, title: reportTitle, hints: [], dyes: {} };
for (const { slot, hint, ringNote } of hints) {
  if (!local) await sleep(13000);
  const result = await load(
    "hint?hint=" + encodeURIComponent(hint) + "&slot=" + slot,
    slot + ".json",
  );
  if (result.found && (result.hint !== hint || result.slot !== slot))
    throw Error("Hint mismatch");
  const items = (result.items || []).map((item) => id(item.name));
  const prior = data
    .filter((x) => x.week <= n)
    .flatMap((x) => x.hints)
    .find((h) => h.slot === slot && h.hint === hint && h.ids.length);
  if (!items.some(Boolean) && prior) {
    w.hints.push({
      ...prior,
      ringNote,
      reused: prior.reused || data.find((x) => x.hints.includes(prior)).week,
    });
    continue;
  }
  w.hints.push({
    slot,
    hint,
    ringNote,
    ids: [...new Set(items.filter(Boolean))],
    missing: items.filter((x) => !x).length,
  });
}
const valid = (part) => part && currentWeek(part._updatedAt) === n;
if (valid(state.dyeData) && (state.dyesFresh || n < currentWeek(Date.now()))) {
  for (const [slot, d] of Object.entries(state.dyeData))
    if (slots[slot] && d.plus2 && id(d.plus2 + " Dye"))
      w.dyes[slot] = id(d.plus2 + " Dye");
}
for (const goal of ["80", "100"]) {
  const plan = state["easy" + goal];
  if (
    !valid(plan) ||
    (n === currentWeek(Date.now()) && !state["easy" + goal + "Fresh"])
  )
    continue;
  const gear = Object.fromEntries(
    plan.itemPairs.map((p) => [p.slot, id(p.name)]),
  );
  const dyes = Object.fromEntries(
    Object.entries(plan.dyes)
      .filter(([, color]) => color)
      .map(([s, c]) => [s, id(c + " Dye")]),
  );
  if (
    Object.keys(gear).length !== plan.itemPairs.length ||
    Object.entries(gear).some(([s, i]) => !w.hints.some((h) => h.slot === s) || !i) ||
    // A published 100-point recipe can use a cheaper dye than the +2 chart.
    // Keep the two lists independent; never infer the score of a substitution.
    Object.entries(dyes).some(([s, i]) =>
      !i || !Object.hasOwn(w.dyes, s) || (goal === "80" && w.dyes[s] !== i)
    ) ||
    !Object.keys({ ...gear, ...dyes }).length
  )
    continue;
  w[goal] = { gear, dyes };
  for (const h of w.hints)
    if (gear[h.slot] && !h.ids.includes(gear[h.slot])) h.ids.push(gear[h.slot]);
}
if (
  previous &&
  (["80", "100"].some((g) => previous[g] && !w[g]) ||
    previous.hints.some(
      (h) =>
        h.ids.length &&
        w.hints.some(
          (b) => b.slot === h.slot && b.hint === h.hint && !b.ids.length,
        ),
    ))
)
  throw Error("Incomplete update, keeping previous snapshot");
// Optional acquisition metadata must not block a weekly report.
const known = historyOf(data);
let deadline = Date.now() + 90000;
const methods = {
  instances: "副本", tradeShops: "兌換", craft: "製作", quests: "任務",
  vendors: "商店", treasure: "寶箱", mog: "商城",
};
for (const {id, slot} of historyOf([w]).values()) {
  if (sources.has(id) || slot === "染劑") continue;
  let kinds = known.get(id)?.sources;
  if (!kinds && !local && Date.now() < deadline) {
    try {
      await sleep(600);
      const res = await fetch("https://www.garlandtools.org/db/doc/item/en/3/" + id + ".json", {
        signal: AbortSignal.timeout(5000),
      });
      if (res.status === 429 || res.status === 403) deadline = 0;
      if (!res.ok) continue;
      const {item} = await res.json();
      if (Number(item.id) !== id) continue;
      kinds = Object.entries(methods)
        .filter(([key]) => Array.isArray(item[key]) ? item[key].length : item[key])
        .map(([, label]) => label);
    } catch {
      console.warn("Acquisition unavailable for", id);
    }
  }
  if (kinds?.length) (w.sources ??= {})[id] = kinds;
}
writeFileSync(
  archive,
  JSON.stringify(
    [w, ...data.filter((x) => x.week !== n)].sort((a, b) => b.week - a.week),
    null,
    2,
  ) + "\n",
);
