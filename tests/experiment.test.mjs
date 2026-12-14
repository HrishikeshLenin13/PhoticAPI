import { test } from "node:test";
import assert from "node:assert/strict";
import { partition, compact, lines, digest, training, instruments } from "../tools/optical-data.mjs";
import { splitCheck, fit, score } from "../tools/experiment.mjs";
import { model, report, images } from "../dist/src/weights.js";
import { predict, features, decide, instruction, validEvidence } from "../dist/src/adaptive.js";
import { sample } from "../dist/src/optics.js";
const train = partition("train"),
  validation = partition("validation"),
  audit = partition("audit");
test("Group partitions are disjoint and the reviewed two-column prompts contain only crop measurements", () => {
  splitCheck([train, validation, audit]);
  assert.throws(() => splitCheck([train, [{ ...audit[0], group: train[1].group }]]));
  assert.throws(() => splitCheck([train, [{ ...audit[0], x: train[1].x }]]));
  assert.throws(() => training(validation));
  assert.throws(() => fit(audit));
  const rows = training(train);
  assert.equal(rows.length, 1200);
  assert.equal(new Set(rows.map((r) => r.instruction)).size, 1200);
  assert.equal(digest(lines(rows)), report.trainSha256);
  assert.equal(digest(lines(audit.map(compact))), report.inputSha256);
  assert.deepEqual(Object.keys(rows[0]), ["instruction", "response"]);
  assert.equal(rows[0].instruction, instruction(train[0].x));
  assert.deepEqual(model.centers, fit(train));
});
test("Frozen synthetic crop examples and all audit decisions reproduce without reading targets during inference", () => {
  report.cases.forEach((c, i) => {
    const data = new Uint8ClampedArray(Buffer.from(images[i], "base64"));
    assert.deepEqual(features(sample({ width: 16, height: 16, data }, 0)), c.x);
  });
  const stats = score("Hybrid review", audit, (r) => decide(r.primary, predict(model, r.x)));
  const { p50Ms, p95Ms, ...rest } = stats;
  assert.ok(p50Ms >= 0 && p95Ms >= p50Ms);
  assert.deepEqual({ ...report.results.at(-1), p50Ms, p95Ms }, { ...rest, p50Ms, p95Ms });
  for (const entry of report.auxiliary) {
    const rows = Array.from({ length: 60 }, (_, i) =>
      instruments("audit-" + i).find((r) => r.kind === entry.kind),
    );
    assert.equal(
      rows.filter((r) => r.value !== null && Math.abs(r.value - r.truth) <= entry.tolerance).length,
      entry.correct,
    );
  }
});
test("No automatic color override of reliable states or unsafe, invalid or unavailable samples", () => {
  const base = { reliable: true, label: "Ready", similarity: 1, reason: "Single frame" };
  assert.equal(decide(base, "red"), "Ready");
  for (const reason of [
    "Partial cover or new shadow",
    "Outside frame",
    "Unfamiliar color direction",
    "Insufficient timing evidence",
    "Insufficient light or covered",
  ]) {
    assert.equal(decide({ ...base, label: null, reliable: false, reason }, "green"), null);
  }
  for (const x of [[0], Array(8).fill(NaN), Array(8).fill(260), null]) {
    assert.equal(validEvidence(x), false);
    assert.throws(() => instruction(x));
    assert.equal(predict(model, x), null);
  }
  const rejected = { ...base, label: null, reliable: false, reason: "Below similarity threshold" };
  assert.equal(decide(rejected, null), null);
  assert.equal(decide(rejected, "Ready"), null);
  assert.equal(decide(rejected, "amber"), "amber");
});
