import assert from "node:assert/strict";
import { refresh, jobs } from "../src/market.js";
import { loadItems } from "../src/ventures.js";
const items = await loadItems();
assert.deepEqual(
  jobs.map((job) => items.filter((x) => x.job === job).length),
  [168, 267, 406, 130],
);
assert(items.every((r) => Number.isInteger(r.icon) && r.icon > 0));
const rows = await refresh(
  items.filter((x) => [5106, 5291, 5509, 4925].includes(x.id)),
);
console.table(rows);
assert(rows.every((r) => !("avg" in r)));
for (const key of ["low", "last", "volume"])
  assert(
    rows.some((r) => Number.isFinite(r[key])),
    key,
  );

import { read } from "../src/ventures.js";
import { maps } from "../src/maps.js";
import { materia } from "../src/materia.js";
const names = new Map();
const icons = new Map();
await read("Item", (r) => {
  if (/魔晶石.*型$/.test(r[10])) icons.set(+r[0], +r[11]);
  if (/^陳舊的地圖G\d+$|魔晶石.*型$/.test(r[10])) names.set(+r[0], r[10]);
});
for (const item of materia) {
  assert.equal(names.get(item.id), item.name);
  assert.equal(icons.get(item.id), item.icon, item.name);
}
for (const item of maps)
  assert.equal(names.get(item.id), item.name.replace(" ", ""));
const prices = await refresh(maps);
console.table(prices);
assert.equal(prices.length, 18);
for (const row of prices) {
  assert(!row.failed, row.name);
  const missing = ["volume", "low", "last"].filter(
    (k) => row[k] == null,
  );
  if (missing.length)
    console.log(
      "::notice::" + row.name + " " + row.id + " missing " + missing.join(","),
    );
}
assert(prices.some((r) => r.last != null));

import { loadSealCatalog, sealRows } from "../src/seals.js";
const sealItems = await loadSealCatalog();
assert.equal(sealItems.filter(r => r.marketable).length, 104);
const darkMatter = sealItems.find(r => r.id === 10386);
assert.equal(darkMatter.name, "6級黑暗物質");
assert(darkMatter.offers.every(o => o.seals === 345 && o.required === 9));
const vendorRows = sealRows(sealItems, [], {mode:"vendor", budget:"90000"});
assert.equal(vendorRows[0].per1000, 600);
assert.equal(vendorRows[0].estimate, 54000);
const sealPrices = await refresh(sealItems.filter(r => [10386,17837,33916].includes(r.id)));
assert(sealPrices.some(r => r.last != null));
