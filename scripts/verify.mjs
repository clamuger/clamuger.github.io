import assert from "node:assert/strict";
import { refresh, jobs } from "../src/market.js";
import { loadItems } from "../src/ventures.js";
const items = await loadItems();
assert.deepEqual(
  jobs.map((job) => items.filter((x) => x.job === job).length),
  [168, 267, 406, 130],
);
const rows = await refresh(
  items.filter((x) => [5106, 5291, 5509, 4925].includes(x.id)),
);
console.table(rows);
for (const key of ["avg", "low", "last", "volume"])
  assert(
    rows.some((r) => Number.isFinite(r[key])),
    key,
  );
