import { test } from "node:test";
import assert from "node:assert/strict";
import type { Candle } from "../src/lib/coingecko.ts";
import { computeFeatures, labelOutcome, priceAt, relativeSeries, stitchCandles } from "../src/lib/features.ts";

const H = 3600;
const LAUNCH = 1_700_000_000 - (1_700_000_000 % H);

/** Hourly candles with closes from `fn(hour)`; volume 1000 each. */
function series(hours: number, fn: (h: number) => number): Candle[] {
  return Array.from({ length: hours }, (_, h) => {
    const c = fn(h);
    return { t: LAUNCH + h * H, o: c, h: c, l: c, c, v: 1000 };
  });
}
const NOW = LAUNCH + 400 * H;

test("rocket: hourly close reaches 2x the T0 price within 7 days", () => {
  const candles = series(216, (h) => (h < 48 ? 1 : h === 100 ? 2.1 : 1.2));
  assert.equal(labelOutcome(candles, LAUNCH, NOW)?.outcome, "rocket");
});

test("rug: falls 90% and stays down", () => {
  const candles = series(216, (h) => (h < 48 ? 1 : h < 60 ? 0.5 : 0.05));
  assert.equal(labelOutcome(candles, LAUNCH, NOW)?.outcome, "rug");
});

test("dip that recovers is neither, not rug", () => {
  const candles = series(216, (h) => (h < 48 ? 1 : h < 80 ? 0.05 : 0.9));
  assert.equal(labelOutcome(candles, LAUNCH, NOW)?.outcome, "neither");
});

test("pump then dump counts as rocket (2x was reachable)", () => {
  const candles = series(216, (h) => (h < 48 ? 1 : h < 70 ? 3 : 0.01));
  assert.equal(labelOutcome(candles, LAUNCH, NOW)?.outcome, "rocket");
});

test("no label before the 7-day window has finished", () => {
  const candles = series(100, () => 1);
  assert.equal(labelOutcome(candles, LAUNCH, LAUNCH + 100 * H), null);
});

test("a token that stops trading keeps its last price (quiet, not rugged)", () => {
  const candles = series(48, () => 1);
  const r = labelOutcome(candles, LAUNCH, NOW);
  assert.equal(r?.outcome, "neither");
  assert.equal(r?.endMultiple, 1);
});

test("features never look past T0", () => {
  const base = series(216, (h) => (h < 48 ? 1 + h / 100 : 1));
  const spiked = series(216, (h) => (h < 48 ? 1 + h / 100 : 50));
  const args = { holders: [], launchTs: LAUNCH, supply: 1e9, graduatedAt: null };
  assert.deepEqual(computeFeatures({ ...args, candles: base }), computeFeatures({ ...args, candles: spiked }));
});

test("stitching keeps the higher-volume candle for each hour", () => {
  const a: Candle[] = [{ t: LAUNCH, o: 1, h: 1, l: 1, c: 1, v: 10 }];
  const b: Candle[] = [{ t: LAUNCH + 60, o: 2, h: 2, l: 2, c: 2, v: 500 }];
  const s = stitchCandles([a, b]);
  assert.equal(s.length, 1);
  assert.equal(s[0].c, 2);
  assert.equal(s[0].t, LAUNCH);
});

test("priceAt only uses fully closed candles", () => {
  const candles = series(3, (h) => h + 1);
  assert.equal(priceAt(candles, LAUNCH + H), 1);
  assert.equal(priceAt(candles, LAUNCH + H - 1), null);
});

test("relative series is anchored at 1.0 at T0", () => {
  const candles = series(216, (h) => (h < 48 ? 2 : 4));
  const rel = relativeSeries(candles, LAUNCH, 2, 216);
  assert.equal(rel.length, 216);
  assert.equal(rel[47], 1);
  assert.equal(rel[100], 2);
});
