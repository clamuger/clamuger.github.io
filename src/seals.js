import { read, version } from "./ventures.js";
import { rank } from "./market.js";

export const companies = { 1: "黑渦團", 2: "雙蛇黨", 3: "不滅隊" };
const catalogKey = "gc-seals-catalog-v1-" + version;

// The pinned GC shop lists one item per purchase. Category maps the shop to its company.
export function sealCatalog(categories, offers, items) {
  const byCategory = new Map(categories.map(r => [+r[0], +r[1]]));
  const byItem = new Map();
  for (const row of offers) {
    const company = byCategory.get(Number(row[0].split(".")[0]));
    const [id, required, seals] = row.slice(1, 4).map(Number);
    if (!companies[company] || !id || !seals || required < 1 || required > 11) continue;
    const item = byItem.get(id) ?? [];
    if (!item.some(o => o.company === company && o.required === required && o.seals === seals))
      item.push({ company, required, seals });
    byItem.set(id, item);
  }
  return items.flatMap(r => {
    const id = +r[0];
    if (!byItem.has(id) || !r[10]) return [];
    const marketable = r[23] === "False" && +r[17] > 0;
    const vendor = r[24] === "False" ? +r[27] : 0;
    return marketable || vendor > 0 ? [{
      id, name: r[10], icon: +r[11], marketable, vendor, offers: byItem.get(id),
    }] : [];
  });
}
let pending;
export function loadSealCatalog() {
  if (pending) return pending;
  pending = (async () => {
    try {
      const saved = JSON.parse(localStorage.getItem(catalogKey));
      if (Array.isArray(saved) && saved.length > 100 && saved.every(r => Number.isInteger(r.id) && r.offers?.length))
        return saved;
    } catch {}
    const categories = [], offers = [], items = [];
    await Promise.all([
      read("GCScripShopCategory", r => categories.push(r)),
      read("GCScripShopItem", r => offers.push(r)),
    ]);
    const ids = new Set(offers.map(r => +r[1]));
    await read("Item", r => { if (ids.has(+r[0])) items.push(r); });
    const result = sealCatalog(categories, offers, items);
    if (result.filter(r => r.marketable).length !== 104 ||
        !result.some(r => r.id === 10386 && r.offers.every(o => o.seals === 345)) ||
        !result.some(r => r.id === 10122 && r.vendor === 360))
      throw Error("軍票商店資料不完整");
    try { localStorage.setItem(catalogKey, JSON.stringify(result)); } catch {}
    return result;
  })().catch(e => { pending = undefined; throw e; });
  return pending;
}

export function sealRows(catalog, prices, {
  company = "", maxRank = 11, mode = "market", basis = "last", tax = true, budget = "",
  min = "", max = "", gap = "", query = "", sort = "per1000", direction = "descending",
} = {}) {
  const priceMap = new Map((prices ?? []).map(r => [r.id, r]));
  const validBudget = budget !== "" && Number.isSafeInteger(Number(budget)) && Number(budget) >= 0;
  const rows = catalog.flatMap(item => {
    if ((mode === "market" ? !item.marketable : !(item.vendor > 0)) ||
        !item.name.includes(query.trim())) return [];
    const offers = item.offers.filter(o => (!company || o.company === Number(company)) && o.required <= Number(maxRank));
    if (!offers.length) return [];
    const seals = Math.min(...offers.map(o => o.seals));
    const matched = offers.filter(o => o.seals === seals);
    const required = Math.min(...matched.map(o => o.required));
    const factions = [...new Set(matched.map(o => o.company))].sort();
    const price = priceMap.get(item.id) ?? {};
    const unit = mode === "vendor" ? item.vendor : price[basis];
    const rate = mode === "market" && tax ? 95 : 100;
    const net = Number.isFinite(unit) && unit >= 0 ? unit * rate / 100 : null;
    const quantity = validBudget ? Math.floor(Number(budget) / seals) : null;
    return [{
      ...item, ...price, seals, required,
      company: factions.length === 3 ? "通用" : factions.map(c => companies[c]).join("、"),
      per1000: net == null ? null : net * 1000 / seals,
      quantity,
      estimate: quantity == null || net == null ? null : Math.floor(quantity * unit * rate / 100),
      remainder: quantity == null ? null : Number(budget) - quantity * seals,
    }];
  });
  return rank(rows, null, mode === "market" ? min : "", mode === "market" ? max : "",
    sort, direction, mode === "market" ? gap : "");
}
