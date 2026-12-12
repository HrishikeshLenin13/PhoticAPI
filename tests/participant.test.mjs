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

test("participant timing interface · constant timestamp shift and finite output units", {
  skip: !temporalEnabled,
}, () => {
  const series = [];
  for (let t = 0; t <= 3000; t += 40) {
    if (t === 920 || t === 1960) continue;
    const data = new Uint8ClampedArray(16).fill(t % 1000 < 400 ? 195 : 35);
    series.push(sample({ width: 2, height: 2, data }, t));
  }
  const a = extractTemporal(series);
  const b = extractTemporal(series.map((x) => ({ ...x, t: x.t + 80000 })));
  assert.ok(a?.reliable && b?.reliable);
  assert.ok(Math.abs(a.hz - 1) < 0.15);
  assert.ok(Math.abs(a.hz - b.hz) < 0.01);
  assert.equal(a.vector.length, b.vector.length);
  if (a.duty !== undefined) assert.ok(a.duty >= 0 && a.duty <= 1);
  if (a.pulseMs !== undefined) assert.ok(a.pulseMs > 0 && a.pulseMs <= 1000);
  assert.ok(!extractTemporal([])?.reliable);
});
test("participant transition interface · two independent regions use supplied clock", {
  skip: !createMachine(),
}, () => {
  const [left, right] = [createMachine(), createMachine()];
  assert.notEqual(left, right);
  const changes = [];
  for (let t = 12000; t <= 20000; t += 50) {
    for (const [machine, label] of [
      [left, t < 16000 ? "A" : "B"],
      [right, "C"],
    ]) {
      const event = machine({ label, reason: "Synthetic", reliable: true, similarity: 0.99 }, t);
      if (event === null) continue;
      assert.ok(Number.isFinite(event.at) && event.at >= 12000 && event.at <= t);
      if (machine === right) assert.equal(event.current, "C");
      else changes.push(event);
    }
  }
  assert.equal(changes.filter((e) => e.previous === "A" && e.current === "B").length, 1);
});
