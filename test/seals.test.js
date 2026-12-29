import test from "node:test";
import assert from "node:assert/strict";
import { sealCatalog, sealRows } from "../src/seals.js";

const row = (id, name, marketable, vendor) => {
  const r = Array(28).fill("");
  Object.assign(r, {0: String(id), 10: name, 11: "20401", 17: marketable ? "59" : "0",
    23: marketable ? "False" : "True", 24: "False", 27: String(vendor)});
  return r;
};
const categories = [["1","1"],["10","2"],["19","3"]];
const offers = [["1.0","10386","9","345"],["10.1","10386","9","345"],["19.2","10386","9","345"],
  ["1.1","10122","9","600"],["10.2","10122","9","600"],["19.3","10122","9","600"],
  ["10.3","999","11","200"],["10.4","4","1","200"],["1.5","5","1","500"]];
const catalog = sealCatalog(categories, offers, [
  row(10386,"6級黑暗物質",true,4), row(10122,"冰河水晶",false,360),
  row(999,"焦炭",true,7), row(4,"不可變現",false,0), row(5,"缺價",true,1),
]);
const prices = [{id:10386, low:150, last:200, volume:100}, {id:999, low:200, last:350, volume:10}];

test("GC catalog includes real prices and company/rank restrictions; excludes non-sale items", () => {
  assert.equal(catalog.length, 4);
  assert.deepEqual(catalog.find(r => r.id === 10386).offers.map(o => o.company), [1,2,3]);
  assert.deepEqual(sealRows(catalog, prices, {company:"1",maxRank:8}).map(r=>r.id), [5]);
  assert.deepEqual(sealRows(catalog, prices, {company:"2",maxRank:9}).map(r=>r.id), [10386]);
  assert.equal(sealRows(catalog, prices, {company:"2"})[0].id, 999);
});
test("per thousand seals, integer budget, tax, missing prices, and filter", () => {
  const [dark, missing] = sealRows(catalog, prices, {company:"1",budget:"1000"});
  assert.equal(dark.seals, 345);
  assert.equal(dark.quantity, 2);
  assert.equal(dark.remainder, 310);
  assert.equal(dark.estimate, 380);
  assert.equal(dark.per1000, 190000/345);
  assert.equal(missing.estimate, null);
  assert.equal(sealRows(catalog, [{id:999,last:348}], {company:"2",budget:"90000"})[0].estimate,148770);
  assert.equal(sealRows(catalog, prices, {company:"1",basis:"low",tax:false,budget:"1000"})[0].estimate,300);
  assert.deepEqual(sealRows(catalog,prices,{min:"11",gap:"50"}).map(r=>r.id), [10386]);
  assert.equal(sealRows(catalog,prices,{company:"1",budget:"1000.5"})[0].quantity,null);
});
test("NPC selling does not require marketability, market prices, demand filters or tax", () => {
  const [best] = sealRows(catalog,[],{mode:"vendor",budget:"90000",min:"500",gap:"0"});
  assert.equal(best.id,10122);
  assert.equal(best.per1000,600);
  assert.equal(best.quantity,150);
  assert.equal(best.estimate,54000);
  assert.equal(best.remainder,0);
});
