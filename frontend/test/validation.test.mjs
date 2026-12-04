import test from "node:test";
import assert from "node:assert/strict";
import { isAlgeriaCoordinate, parseAlgeriaCoordinates } from "../lib/validation.mjs";
import { getConfidenceBand } from "../lib/confidence.mjs";

test("accepts coordinates within Algeria bounds", () => {
  assert.equal(isAlgeriaCoordinate(36.75, 3.05), true);
});

test("rejects non-finite and out-of-country coordinates", () => {
  assert.equal(isAlgeriaCoordinate(Number.NaN, 3), false);
  assert.equal(isAlgeriaCoordinate(48.85, 2.35), false);
});

test("parses comma decimal marks into numeric coordinates", () => {
  assert.deepEqual(parseAlgeriaCoordinates("36,75", "3,05"), { latitude: 36.75, longitude: 3.05 });
});

test("rejects malformed or out-of-country form coordinates", () => {
  assert.equal(parseAlgeriaCoordinates("36,7,5", "3,05"), null);
  assert.equal(parseAlgeriaCoordinates("48.85", "2.35"), null);
});

test("keeps the public-map cutoff at 70 percent and labels the review band", () => {
  assert.equal(getConfidenceBand(0.70, 1, "detected"), "flagged");
  assert.equal(getConfidenceBand(0.99, 1, "detected"), "flagged");
  assert.equal(getConfidenceBand(0.30, 1, "detected"), "review");
  assert.equal(getConfidenceBand(0.6999, 1, "detected"), "review");
  assert.equal(getConfidenceBand(0.29, 1, "detected"), "low-confidence");
  assert.equal(getConfidenceBand(0.95, 0, "clear"), "clear");
});
