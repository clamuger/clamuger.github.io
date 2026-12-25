import test from "node:test";
import assert from "node:assert/strict";
import { rank, parseMarket, isShardOrCrystal } from "../src/market.js";

test("gap in gil is strict, symmetric and independent of the pricing basis", () => {
  const rows = [[1,101],[101,0],[0,101],[null,500],[500,null],[5,5]]
    .map(([low,last], volume) => ({low,last,volume}));
  const ids = (gap, basis = "last", min = "") =>
    rank(rows,basis,min,"","volume","ascending",gap).map(r => r.volume);
  assert.deepEqual(ids(""), [0,1,2,3,4,5]);
  assert.deepEqual(ids("0"), [0,1,2]);
  assert.deepEqual(ids("100"), [1,2]);
  assert.deepEqual(ids("100","low","2"), [2]);
  assert.deepEqual(ids("101"), []);
});
test("omit average price when parsing retainer results", () => {
  const item = {nq: {averageSalePrice: {region: {price: 2}}}};
  assert.equal("avg" in parseMarket(item, false), false);
  assert.equal(parseMarket(item).avg, 2);
});

test("only hide elemental shards and crystals, keeping clusters", () => {
  const items = Array.from({length: 19}, (_, i) => ({id: i + 1}));
  assert.deepEqual(items.filter(x => !isShardOrCrystal(x)).map(x => x.id),
    [1,14,15,16,17,18,19]);
});
