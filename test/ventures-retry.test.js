import test from "node:test";
import assert from "node:assert/strict";
import { read } from "../src/ventures.js";

function simulate(t, ...responses) {
  const delays = [];
  t.mock.method(globalThis, "setTimeout", (resolve, ms) => {
    delays.push(ms);
    resolve();
  });
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    const status = responses.shift();
    return new Response("invalid data", { status });
  });
  return delays;
}

test("temporary outage retries, then still enforces the original digest", async t => {
  const delays = simulate(t, 503, 200);
  await assert.rejects(read("RetainerTask", assert.fail), /資料校驗失敗/);
  assert.deepEqual(delays, [1000]);
});

test("persistent 503 names the sheet and fails after bounded backoff", async t => {
  const delays = simulate(t, 503, 503, 503, 503);
  await assert.rejects(read("Item", assert.fail), /Item\.csv.*HTTP 503/);
  assert.deepEqual(delays, [1000, 2000, 4000]);
});

test("permanent HTTP errors fail immediately", async t => {
  const delays = simulate(t, 404);
  await assert.rejects(read("Item", assert.fail), /HTTP 404/);
  assert.deepEqual(delays, []);
});

import { refresh } from "../src/market.js";
test("Universalis 504 retries only the failed market query", async t => {
  const delays = [];
  t.mock.method(globalThis, "setTimeout", (resolve, ms) => {
    delays.push(ms);
    resolve();
  });
  t.mock.method(console, "warn", () => {});
  const replies = [
    Response.json([{name:"陸行鳥", region:"繁中服", worlds:[4035]}]),
    new Response(null, {status:504}),
    Response.json({results:[{itemId:1,nq:{recentPurchase:{region:{price:23}}}}]}),
  ];
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    calls.push(url);
    return replies.shift();
  });
  const [row] = await refresh([{id:1}]);
  assert.equal(row.last, 23);
  assert.deepEqual(delays, [1000]);
  assert.equal(calls[1], calls[2]);
});
