export const jobs = ["戰鬥", "採礦", "園藝", "捕魚"];
export const defaultBasis = "last";
export function profit(row, basis = defaultBasis) {
  return Number.isFinite(row.qty) && Number.isFinite(row[basis])
    ? row.qty * row[basis]
    : null;
}
const names = new Intl.Collator("zh-TW", { numeric: true });
const integers = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 0 });
export const fmt = (v) => (Number.isFinite(v) ? integers.format(v) : "—");

function compare(a, b, ascending, text = false) {
  const missing = (x) => (text ? !x : !Number.isFinite(x));
  if (missing(a) || missing(b)) return Number(missing(a)) - Number(missing(b));
  return (ascending ? 1 : -1) * (text ? names.compare(a, b) : a - b);
}
export function rank(rows, basis, min, max, sort, direction = "descending", gap = "") {
  const asc = direction === "ascending";
  const value = (r) => (sort === "profit" ? profit(r, basis) : r[sort]);
  return rows
    .filter(
      (r) =>
        (min === "" || (r.volume != null && r.volume >= Number(min))) &&
        (max === "" || (r.volume != null && r.volume <= Number(max))) &&
        (gap === "" || (Number.isFinite(r.low) && Number.isFinite(r.last) &&
          Math.abs(r.low - r.last) > Number(gap))),
    )
    .sort((a, b) => {
      const order = compare(value(a), value(b), asc, sort === "name");
      if (order) return order;
      if (sort === "profit") return compare(a.volume, b.volume, false);
      return 0;
    });
}
// Targeted ventures return normal quality materials.
export function parseMarket(item, includeAverage = true) {
  const number = (v) => (Number.isFinite(v) && v >= 0 ? v : null);
  const q = item.nq;
  return {
    ...(includeAverage ? { avg: number(q?.averageSalePrice?.region?.price) } : {}),
    low: number(q?.minListing?.region?.price),
    last: number(q?.recentPurchase?.region?.price),
    volume: number(q?.dailySaleVelocity?.region?.quantity),
  };
}
async function get(path) {
  const res = await fetch("https://universalis.app/api/v2/" + path, {
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  if (!res.ok) throw Error("Universalis HTTP " + res.status);
  return res.json();
}
export async function refresh(
  items,
  progress = () => {},
  { allowMissing = false, includeAverage = true } = {},
) {
  const dcs = await get("data-centers");
  const region = dcs.find(
    (dc) =>
      dc.name === "陸行鳥" &&
      dc.region === "繁中服" &&
      dc.worlds?.includes(4035),
  )?.region;
  if (!region) throw Error("無法確認繁中服區域");
  const result = [];
  for (let i = 0; i < items.length; i += 50) {
    const batch = items.slice(i, i + 50);
    progress(
      "查價中 " + (i + 1) + "–" + (i + batch.length) + " / " + items.length,
    );
    const data = await get(
      "aggregated/" +
        encodeURIComponent(region) +
        "/" +
        batch.map((x) => x.id).join(","),
    );
    const map = new Map(data.results.map((x) => [x.itemId, x]));
    for (const x of batch) {
      const row = map.get(x.id);
      if (!allowMissing && !row?.nq && !data.failedItems?.includes(x.id))
        throw Error("市場回應不完整");
      result.push({ ...x, ...parseMarket(row ?? {}, includeAverage), failed: !row?.nq });
    }
  }
  if (result.every((x) => x.failed)) throw Error("查無可用市場回應");
  return result;
}

// TC Item IDs 2–7 are shards, 8–13 crystals, 14–19 clusters.
export function isShardOrCrystal({ id }) {
  return id >= 2 && id <= 13;
}
