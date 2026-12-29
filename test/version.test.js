import test from "node:test";
import assert from "node:assert/strict";
import { nextVersion, isNewer } from "../core/version.js";

test("builds for a single push use the same published baseline", () => {
  const ids = ["maps"];
  assert.equal(nextVersion(null, 1, ids), "1.0.0");
  const previous = { version: "1.3.9", tools: ids };
  assert.equal(nextVersion(previous, 1, ids), "1.3.10");
  assert.equal(nextVersion(previous, 1, ids), "1.3.10");
  assert.equal(nextVersion(previous, 1, [...ids, "craft"]), "1.4.0");
  assert.equal(nextVersion(previous, 1, [...ids, "craft", "journal"]), "1.5.0");
  assert.equal(nextVersion(previous, 2, [...ids, "craft"]), "2.0.0");
  assert.throws(() => nextVersion(previous, 3, ids));
});

test("release comparison is numeric and rejects invalid versions", () => {
  for (const [older, newer] of [["1.0.9", "1.0.10"], ["1.9.99", "1.10.0"], ["1.99.99", "2.0.0"]]) {
    assert.ok(isNewer(newer, older));
    assert.equal(isNewer(older, newer), false);
    assert.equal(isNewer(newer, newer), false);
  }
  for (const value of [2, null, "2.0", "2.0.0-beta", "2.0.01"])
    assert.equal(isNewer(value, "1.0.0"), false);
});
