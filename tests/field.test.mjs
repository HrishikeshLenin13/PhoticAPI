import { test } from "node:test";
import assert from "node:assert/strict";
import { measure, summarize, report } from "../dist/src/trials.js";
const trial = (expected, guesses, interrupted = null) => ({
  mode: "color",
  source: "synthetic",
  elapsedMs: 1000,
  expected,
  interrupted,
  rows: guesses.map((prediction, i) => ({ prediction, analysisMs: i + 1 })),
});
test("labeled fixture reports keep null distinct, preserve interrupted rows and exclude them from denominators", () => {
  const a = report([
    trial("A", ["A", "B", null]),
    trial(null, [null, "A"]),
    trial("B", ["B"], "source lost"),
  ]);
  const s = a.summary;
  assert.deepEqual(s.classes, ["A", "B", null]);
  assert.deepEqual(s.matrix, [
    [1, 1, 1],
    [0, 0, 0],
    [1, 0, 1],
  ]);
  assert.equal(s.frames, 5);
  assert.equal(s.accuracy, 0.4);
  assert.equal(s.unknownRejection, 0.5);
  assert.equal(s.missedKnown, 1);
  assert.equal(s.perClass[1].recall, null);
  assert.equal(s.framesPerSecond, 2.5);
  assert.equal(s.p95RegionAnalysisMs, 3);
  assert.equal(a.trials[2].rows.length, 1);
  assert.equal(a.trials[2].summary.frames, 0);
  assert.equal(a.trials[2].summary.macroF1, null);
});
test("unreliable fixture predictions abstain, zero is valid, unreadable numeric errors are never imputed", () => {
  const e = { match: { reliable: true }, reading: 0, evidence: { rgb: [1, 2, 3] } };
  assert.equal(measure(e, 1, 1).prediction, 0);
  assert.equal(measure({ ...e, match: { reliable: false } }, 1, 1).prediction, null);
  assert.ok(!("evidence" in measure(e, 1, 1)));
  const numeric = { ...trial(2, [0, 2, null, 3]), mode: "digits", unit: "V" };
  const s = summarize([numeric]);
  assert.equal(s.meanAbsoluteError, 1);
  assert.equal(s.readable, 3);
  assert.equal(s.unreadable, 1);
  assert.equal(s.exactMatches, 1);
  assert.equal(s.exactRate, 0.25);
  assert.equal(s.unknownRejection, null);
  assert.equal(summarize([{ ...numeric, rows: [] }]).meanAbsoluteError, null);
});
