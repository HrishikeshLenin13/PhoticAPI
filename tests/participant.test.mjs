// Contract checks only. The participant chooses algorithm and experiment parameters.
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractTemporal, temporalEnabled } from "../dist/personal/temporal.js";
import { createMachine } from "../dist/personal/transitions.js";
import { sample, unknown } from "../dist/src/optics.js";

test("participant module · irregular 2 Hz synthetic train", { skip: !temporalEnabled }, () => {
  const samples = [];
  for (let t = 0; t <= 3000; t += samples.length % 2 ? 42 : 58) {
    const data = new Uint8ClampedArray(16).fill(t % 500 < 250 ? 255 : 0);
    samples.push(sample({ data, width: 2, height: 2 }, t));
  }
  const signature = extractTemporal(samples);
  assert.ok(signature?.reliable);
  assert.ok(Math.abs(signature.hz - 2) < 0.15);
  assert.ok(signature.vector.length > 0 && signature.vector.every(Number.isFinite));
  assert.ok(!extractTemporal(samples.slice(0, 1))?.reliable);
});
test("participant module · rejects a one-frame spike and repeated decisions", {
  skip: !createMachine(),
}, () => {
  const next = createMachine();
  const observed = (label) => ({ label, reason: "Synthetic", similarity: 1, reliable: true });
  const changes = [];
  for (let t = 0; t < 6000; t += 50) {
    const event = next(
      t === 1000 ? unknown("Synthetic") : observed(t === 1500 || t >= 3000 ? "B" : "A"),
      t,
    );
    if (event) changes.push(event);
  }
  assert.equal(changes.filter((x) => x.current === "B").length, 1);
  assert.ok(changes.find((x) => x.current === "B").at >= 3000);
});
