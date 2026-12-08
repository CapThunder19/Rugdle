import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PUZZLE_SIZE,
  commitmentHash,
  commitmentPreimage,
  dayMix,
  dayNumber,
  daySalt,
  puzzleIds,
  type PoolByOutcome,
} from "../src/lib/puzzles.ts";

const SECRET = "test-secret-that-is-long-enough";
const pool: PoolByOutcome = {
  rug: Array.from({ length: 400 }, (_, i) => `rug${i}`),
  neither: Array.from({ length: 400 }, (_, i) => `nei${i}`),
  rocket: Array.from({ length: 400 }, (_, i) => `roc${i}`),
};

test("every day has 5 tokens with each outcome 1-3 times", () => {
  for (let d = 1; d <= 60; d++) {
    const m = dayMix(SECRET, d);
    assert.equal(m.rug + m.neither + m.rocket, PUZZLE_SIZE);
    for (const n of Object.values(m)) assert.ok(n >= 1 && n <= 3);
  }
});

test("tokens never repeat across days", () => {
  const seen = new Set<string>();
  for (let d = 1; d <= 60; d++) {
    const ids = puzzleIds(SECRET, pool, d)!;
    assert.equal(ids.length, PUZZLE_SIZE);
    for (const id of ids) {
      assert.ok(!seen.has(id), `${id} repeated on day ${d}`);
      seen.add(id);
    }
  }
});

test("selection is deterministic per secret and differs across secrets", () => {
  assert.deepEqual(puzzleIds(SECRET, pool, 7), puzzleIds(SECRET, pool, 7));
  assert.notDeepEqual(puzzleIds(SECRET, pool, 7), puzzleIds("another-secret-long-enough", pool, 7));
});

test("returns null when the dataset runs out", () => {
  const tiny: PoolByOutcome = { rug: ["a", "b"], neither: ["c"], rocket: ["d"] };
  assert.equal(puzzleIds(SECRET, tiny, 3), null);
});

test("commitment hash verifies against the published preimage", () => {
  const salt = daySalt(SECRET, 9);
  const pre = commitmentPreimage(9, ["x", "y"], ["rug", "rocket"], salt);
  assert.equal(commitmentHash(pre), commitmentHash(`rugdle:v1:9:x,y:rug,rocket:${salt}`));
  assert.match(commitmentHash(pre), /^[0-9a-f]{64}$/);
});

test("day 1 is 1 Dec 2026 UTC", () => {
  assert.equal(dayNumber(Date.UTC(2026, 11, 1, 0, 0, 1)), 1);
  assert.equal(dayNumber(Date.UTC(2026, 11, 8, 12)), 8);
});
