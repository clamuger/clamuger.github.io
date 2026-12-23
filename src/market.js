export const jobs = ["戰鬥", "採礦", "園藝", "捕魚"];
export function profit(row, basis = "avg") {
  return Number.isFinite(row.qty) && Number.isFinite(row[basis])
    ? row.qty * row[basis]
    : null;
}
export function rank(rows, basis, min, max, sort) {
  return rows
    .filter(
      (r) =>
        (min === "" || (r.volume != null && r.volume >= Number(min))) &&
        (max === "" || (r.volume != null && r.volume <= Number(max))),
    )
    .sort((a, b) =>
      sort === "volume"
        ? (b.volume ?? -1) - (a.volume ?? -1)
        : (profit(b, basis) ?? -1) - (profit(a, basis) ?? -1) ||
          (b.volume ?? -1) - (a.volume ?? -1),
    );
}
// Targeted ventures return normal quality materials.
export function parseMarket(item) {
  const number = (v) => (Number.isFinite(v) && v >= 0 ? v : null);
  const q = item.nq;
  return {
    avg: number(q?.averageSalePrice?.region?.price),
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
export async function refresh(items, progress = () => {}) {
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
      if (!row?.nq && !data.failedItems?.includes(x.id))
        throw Error("市場回應不完整");
      result.push({ ...x, ...parseMarket(row ?? {}), failed: !row });
    }
  }
  if (result.every((x) => x.failed)) throw Error("查無可用市場回應");
  return result;
}
