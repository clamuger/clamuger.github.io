import test from "node:test";
import assert from "node:assert/strict";
import { maps, mapRows } from "../src/maps.js";
import { refresh, rank } from "../src/market.js";
test("map catalogue keeps all grades, including missing and zero sales", async (t) => {
  assert.equal(new Set(maps.map((x) => x.id)).size, 18);
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("data-centers"))
      return Response.json([
        { name: "陸行鳥", region: "繁中服", worlds: [4035] },
      ]);
    assert.equal(
      decodeURIComponent(url).split("/").slice(-2).join("/"),
      "繁中服/" + maps.map((x) => x.id).join(","),
    );
    return Response.json({
      results: [
        {
          itemId: 46185,
          nq: { dailySaleVelocity: { region: { quantity: 0 } } },
        },
        {
          itemId: 6688,
          nq: { dailySaleVelocity: { region: { quantity: 2.2 } } },
        },
      ],
      failedItems: [6689],
    });
  });
  const rows = await refresh(maps, undefined, { allowMissing: true });
  assert.equal(rows.length, 18);
  assert.equal(rows[1].volume, null);
  assert.equal(rows[17].volume, 0);
  assert.equal(rows[0].volume, 2.2);
  assert.deepEqual(
    rank(mapRows(rows.reverse()), null, "", "", "name", "ascending").map(
      (r) => r.id,
    ),
    maps.map((x) => x.id),
  );
  assert.equal(mapRows(rows.slice(0, 1)).length, 18);
});
