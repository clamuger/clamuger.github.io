import test from "node:test";
import assert from "node:assert/strict";
import { profit, rank, parseMarket } from "../src/market.js";
test("missing versus zero", () => {
  assert.equal(profit({ qty: 15, last: 0 }), 0);
  assert.equal(profit({ qty: 15, last: null }), null);
});
test("ranking", () =>
  assert.equal(
    rank(
      [
        { qty: 2, avg: 5 },
        { qty: 3, avg: 5 },
      ],
      "avg",
      "",
      "",
      "profit",
    )[0].qty,
    3,
  ));
test("empty market", () =>
  assert.deepEqual(parseMarket({}), {
    avg: null,
    low: null,
    last: null,
    volume: null,
  }));
import { refresh } from "../src/market.js";
test("regional NQ fields retain fractions and zero", () => {
  const row = parseMarket({
    nq: {
      averageSalePrice: { region: { price: 2.45 }, dc: { price: 3 } },
      minListing: { region: { price: 0 } },
      recentPurchase: { region: { price: 23 } },
      dailySaleVelocity: { region: { quantity: 0 } },
    },
    hq: { recentPurchase: { region: { price: 1 } } },
  });
  assert.deepEqual(row, { avg: 2.45, low: 0, last: 23, volume: 0 });
  assert.equal(profit({ ...row, qty: 10 }, "avg"), 24.5);
});
test("tie break, inclusive range, missing volume", () => {
  const rows = [null, 0, 3, 4].map((volume) => ({ volume, qty: 3, avg: 5 }));
  assert.deepEqual(
    rank(rows, "avg", "", "", "profit").map((x) => x.volume),
    [4, 3, 0, null],
  );
  assert.deepEqual(
    rank(rows, "avg", "0", "3", "volume").map((x) => x.volume),
    [3, 0],
  );
});
test("batch size, verification and partial response", async (t) => {
  const items = Array.from({ length: 51 }, (_, i) => ({ id: i + 1 }));
  let calls = 0,
    valid = false,
    missing = false;
  t.mock.method(globalThis, "fetch", async (url) => {
    calls++;
    if (url.endsWith("data-centers"))
      return Response.json(
        valid ? [{ name: "陸行鳥", region: "繁中服", worlds: [4035] }] : [],
      );
    assert.match(decodeURIComponent(url), /aggregated\/繁中服\//);
    const ids = url.split("/").pop().split(",");
    assert(ids.length <= 50);
    return Response.json({
      results: missing ? [] : ids.map((id) => ({ itemId: +id, nq: {} })),
    });
  });
  await assert.rejects(refresh(items), /區域/);
  valid = true;
  assert.equal((await refresh(items)).length, 51);
  assert.equal(calls, 4);
  missing = true;
  await assert.rejects(refresh(items), /不完整/);
});
import { fmt } from "../src/market.js";
test("rounded display never affects filters, profit or ordering", () => {
  assert.deepEqual([1234.5, 0, null, 2.49].map(fmt), ["1,235", "0", "—", "2"]);
  const rows = [null, 2.4, 2.1, 0].map((avg) => ({
    avg,
    volume: avg,
    last: avg,
    low: avg,
    qty: 10,
  }));
  for (const key of ["avg", "low", "last", "volume", "profit"]) {
    for (const dir of ["ascending", "descending"]) {
      assert.deepEqual(
        rank(rows, "avg", "", "", key, dir).map((r) => r.avg),
        dir === "ascending" ? [0, 2.1, 2.4, null] : [2.4, 2.1, 0, null],
      );
    }
  }
  assert.deepEqual(
    rank(rows, "avg", "2.3", "2.5", "profit").map((r) => profit(r, "avg")),
    [24],
  );
});

test("default profit uses the latest purchase without falling back to average", () => {
  const rows = [
    { qty: 10, avg: 100, last: 1 },
    { qty: 2, avg: 5, last: 20 },
    { qty: 5, avg: 999, last: null },
  ];
  assert.deepEqual(
    rank(rows, undefined, "", "", "profit").map((r) => profit(r)),
    [40, 10, null],
  );
});

test("volume floor checks raw values, including zero and missing", () => {
  const rows = [null, 0, 49.99, 50, 50.01].map((volume) => ({ volume }));
  const volumes = (min) =>
    rank(rows, "last", min, "", "volume").map((r) => r.volume);
  assert.deepEqual(volumes("50"), [50.01, 50]);
  assert.deepEqual(volumes("0"), [50.01, 50, 49.99, 0]);
  assert.deepEqual(volumes(""), [50.01, 50, 49.99, 0, null]);
});
