// Contract checks only. The participant chooses algorithm and experiment parameters.
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractTemporal, temporalEnabled } from "../dist/personal/temporal.js";
import { createMachine } from "../dist/personal/transitions.js";
import { distance, sample, unknown } from "../dist/src/optics.js";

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

test("participant module · estimates frequency duty pulse and rejects noise or constant light", {
  skip: !temporalEnabled,
}, () => {
  const square = (hz, duty, duration = 2400, dt = 20) => {
    const period = 1000 / hz;
    const samples = [];
    for (let t = 0; t <= duration; t += dt) {
      const phase = (t % period) / period;
      const level = phase < duty ? 220 : 40;
      const noise = t % 200 === 0 ? 3 : 0;
      const data = new Uint8ClampedArray(16).fill(level + noise);
      samples.push(sample({ data, width: 2, height: 2 }, t));
    }
    return samples;
  };

  const fast = extractTemporal(square(4, 0.25));
  assert.ok(fast?.reliable);
  assert.ok(Math.abs(fast.hz - 4) < 0.25);
  assert.ok(fast.duty !== undefined);
  assert.ok(Math.abs(fast.duty - 0.25) < 0.12);
  assert.ok(fast.pulseMs !== undefined);
  assert.ok(Math.abs(fast.pulseMs - 62.5) < 50);

  const slow = extractTemporal(square(1, 0.7, 3200));
  assert.ok(slow?.reliable);
  assert.ok(Math.abs(slow.hz - 1) < 0.15);
  assert.ok(slow.duty !== undefined);
  assert.ok(Math.abs(slow.duty - 0.7) < 0.12);

  const constant = Array.from({ length: 100 }, (_, i) => {
    const data = new Uint8ClampedArray(16).fill(128);
    return sample({ data, width: 2, height: 2 }, i * 30);
  });
  assert.equal(extractTemporal(constant), null);

  const descending = [...square(2, 0.5)].reverse();
  assert.equal(extractTemporal(descending), null);

  const missing = square(2, 0.5).filter((_, i) => i < 10 || i > 118);
  assert.ok(!extractTemporal(missing)?.reliable);
});

test("participant module · known frequencies duties boundaries and adversarial signals", {
  skip: !temporalEnabled,
}, () => {
  const square = ({
    hz,
    duty,
    dt = 10,
    duration = 4000,
    phaseOffset = 0,
  }) => {
    const period = 1000 / hz;
    return Array.from({ length: Math.floor(duration / dt) + 1 }, (_, i) => {
      const t = i * dt;
      const phase = ((t / period + phaseOffset) % 1 + 1) % 1;
      const data = new Uint8ClampedArray(16).fill(phase < duty ? 220 : 40);
      return sample({ data, width: 2, height: 2 }, t);
    });
  };

  for (const [hz, duty] of [[1, 0.25], [2, 0.5], [4, 0.1], [8, 0.75]]) {
    const result = extractTemporal(square({ hz, duty, dt: 10 }));
    assert.ok(result?.reliable, `${hz} Hz / ${duty} duty should be reliable`);
    assert.ok(Math.abs(result.hz - hz) < 0.2, `${hz} Hz estimate: ${result.hz}`);
    assert.ok(result.duty !== undefined, `${hz} Hz / ${duty} duty should expose pulse duty`);
    assert.ok(Math.abs(result.duty - duty) < 0.12, `${hz} Hz duty estimate: ${result.duty}`);
    assert.ok(result.pulseMs !== undefined);
    assert.ok(Math.abs(result.pulseMs - (1000 * duty) / hz) < 45);
  }

  const shortPulse = extractTemporal(square({ hz: 2, duty: 0.04, dt: 5, duration: 3000 }));
  assert.ok(shortPulse?.reliable);
  assert.ok(Math.abs(shortPulse.hz - 2) < 0.2);
  assert.ok(shortPulse.pulseMs !== undefined);
  assert.ok(Math.abs(shortPulse.pulseMs - 20) <= 15);

  const longPulse = extractTemporal(square({ hz: 1, duty: 0.9, dt: 10, duration: 4000 }));
  assert.ok(longPulse?.reliable);
  assert.ok(Math.abs(longPulse.hz - 1) < 0.15);
  assert.ok(longPulse.duty !== undefined);
  assert.ok(Math.abs(longPulse.duty - 0.9) < 0.12);

  const beginsOn = extractTemporal(square({
    hz: 2,
    duty: 0.5,
    dt: 20,
    duration: 3000,
    phaseOffset: 0.75,
  }));
  assert.ok(beginsOn?.reliable);
  assert.ok(Math.abs(beginsOn.hz - 2) < 0.15);
  assert.ok(beginsOn.duty !== undefined);
  assert.ok(Math.abs(beginsOn.duty - 0.5) < 0.12);

  const endsOn = extractTemporal(square({
    hz: 1,
    duty: 0.5,
    dt: 10,
    duration: 2250,
  }));
  assert.ok(endsOn?.reliable);
  assert.ok(Math.abs(endsOn.hz - 1) < 0.15);

  const irregular = square({ hz: 2, duty: 0.4, dt: 20, duration: 4000 });
  const irregularSamples = irregular.filter((_, i) => i % 3 !== 0);
  for (let i = 1; i < irregularSamples.length; i++) {
    if (i % 2 === 0) irregularSamples[i] = { ...irregularSamples[i], t: irregularSamples[i].t + 11 };
  }
  const irregularResult = extractTemporal(irregularSamples);
  assert.ok(irregularResult?.reliable);
  assert.ok(Math.abs(irregularResult.hz - 2) < 0.3);

  const withMissingFrames = square({ hz: 2, duty: 0.5, dt: 20, duration: 4000 })
    .filter((sample) => sample.t < 1200 || sample.t > 1800);
  const missingResult = extractTemporal(withMissingFrames);
  assert.ok(missingResult?.reliable);
  assert.ok(Math.abs(missingResult.hz - 2) < 0.15);
  assert.ok(missingResult.duty !== undefined);
  assert.ok(Math.abs(missingResult.duty - 0.5) < 0.12);

  const isolatedSpike = square({ hz: 2, duty: 0.5, dt: 20, duration: 3000 })
    .map((item, i) => i === 37 ? { ...item, mean: 255, median: 255, rgb: [255, 255, 255], bright: 1 } : item);
  const spikeResult = extractTemporal(isolatedSpike);
  assert.ok(spikeResult?.reliable);
  assert.ok(Math.abs(spikeResult.hz - 2) < 0.15);

  const consecutiveNoise = square({ hz: 2, duty: 0.5, dt: 20, duration: 3000 })
    .map((item) =>
      item.t >= 780 && item.t <= 900
        ? { ...item, mean: 220, median: 220, rgb: [220, 220, 220], bright: 1 }
        : item,
    );
  assert.equal(extractTemporal(consecutiveNoise), null);

  const gradualDrift = Array.from({ length: 241 }, (_, i) => {
    const level = 40 + i;
    const data = new Uint8ClampedArray(16).fill(Math.min(255, level));
    return sample({ data, width: 2, height: 2 }, i * 10);
  });
  assert.equal(extractTemporal(gradualDrift), null);

  const underSampled = square({ hz: 8, duty: 0.5, dt: 250, duration: 4000 });
  assert.equal(extractTemporal(underSampled), null);

  assert.equal(extractTemporal(square({ hz: 2, duty: 0.5, dt: 20, duration: 100 })), null);
  assert.equal(extractTemporal(Array.from({ length: 100 }, (_, i) => {
    const data = new Uint8ClampedArray(16).fill(128);
    return sample({ data, width: 2, height: 2 }, i * 30);
  })), null);
  assert.equal(extractTemporal([
    sample({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(40) }, 100),
    sample({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(220) }, 50),
  ]), null);
});

test("participant temporal signatures · phase, frequency, duty, boundaries, and sampling", {
  skip: !temporalEnabled,
}, () => {
  const signal = ({
    hz,
    duty = 0.5,
    duration = 4000,
    dt = 20,
    phase = 0,
    irregular = false,
    noise = false,
    missing = false,
    spike = false,
  }) => {
    const period = 1000 / hz;
    const samples = [];
    let t = 0;
    let i = 0;
    while (t <= duration) {
      const cyclePhase = ((t / period + phase) % 1 + 1) % 1;
      let level = cyclePhase < duty ? 220 : 40;
      if (noise) level += ((i * 17) % 7) - 3;
      if (spike && i === 47) level = 255;
      if (!(missing && t >= 1400 && t <= 1700)) {
        const data = new Uint8ClampedArray(16).fill(level);
        const item = sample({ data, width: 2, height: 2 }, t);
        samples.push(item);
      }
      const step = irregular ? dt * (i % 3 === 0 ? 0.75 : i % 3 === 1 ? 1.25 : 1) : dt;
      t += step;
      i++;
    }
    return samples;
  };
  const similarity = (a, b) => Math.max(0, 1 - distance(a.vector, b.vector));
  const extract = (options) => {
    const result = extractTemporal(signal(options));
    assert.ok(result?.reliable, `expected reliable signature for ${JSON.stringify(options)}`);
    return result;
  };

  const phases = [0, 0.17, 0.39, 0.63, 0.86].map((phase) =>
    extract({ hz: 2, duty: 0.4, duration: 3600, dt: 20, phase }),
  );
  const phaseSimilarities = phases.slice(1).map((other) => similarity(phases[0], other));
  assert.ok(Math.min(...phaseSimilarities) > 0.9, `phase similarities: ${phaseSimilarities}`);

  const hz2 = extract({ hz: 2, duty: 0.5, duration: 3600, dt: 20 });
  const hz3 = extract({ hz: 3, duty: 0.5, duration: 3600, dt: 20 });
  const hzSimilarity = similarity(hz2, hz3);
  const sameHzSimilarity = similarity(
    hz2,
    extract({ hz: 2, duty: 0.5, duration: 3600, dt: 20, phase: 0.37 }),
  );
  assert.ok(hzSimilarity < 0.8, `2 Hz / 3 Hz similarity: ${hzSimilarity}`);
  assert.ok(sameHzSimilarity - hzSimilarity > 0.2);

  const frequencies = [0.5, 1, 2, 3, 4, 8, 12].map((hz) =>
    extract({ hz, duty: 0.5, duration: Math.max(4000, 6 * (1000 / hz)), dt: 10 }),
  );
  for (let i = 0; i < frequencies.length; i++) {
    for (let j = i + 1; j < frequencies.length; j++) {
      const score = similarity(frequencies[i], frequencies[j]);
      assert.ok(score < 0.9, `frequency pair ${[0.5, 1, 2, 3, 4, 8, 12][i]} / ${[0.5, 1, 2, 3, 4, 8, 12][j]} similarity: ${score}`);
    }
  }

  const duty25 = extract({ hz: 2, duty: 0.25, duration: 4000, dt: 10 });
  const duty75 = extract({ hz: 2, duty: 0.75, duration: 4000, dt: 10 });
  assert.ok(similarity(duty25, duty75) < 0.85);

  const boundaryA = extract({
    hz: 2, duty: 0.4, duration: 3200, dt: 20, phase: 0.05,
  });
  const boundaryB = extract({
    hz: 2, duty: 0.4, duration: 3470, dt: 20, phase: 0.72,
  });
  assert.ok(similarity(boundaryA, boundaryB) > 0.9);

  const uniformSampling = extract({ hz: 2, duty: 0.4, duration: 3600, dt: 20 });
  const variedSampling = extract({
    hz: 2, duty: 0.4, duration: 3600, dt: 20, irregular: true,
  });
  assert.ok(similarity(uniformSampling, variedSampling) > 0.85);

  const noisy = extract({
    hz: 2, duty: 0.4, duration: 3600, dt: 20, noise: true, spike: true, missing: true,
  });
  assert.ok(similarity(uniformSampling, noisy) > 0.8);

  assert.equal(extractTemporal(signal({ hz: 2, duty: 0.5, duration: 500, dt: 20 })), null);
  assert.equal(extractTemporal(signal({ hz: 8, duty: 0.5, duration: 4000, dt: 250 })), null);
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

test("participant transition module · clock resets, gaps, duplicates, and unknown recovery", {
  skip: !createMachine(),
}, () => {
  const observed = (label) => ({ label, reason: "Synthetic", similarity: 1, reliable: true });

  const rewound = createMachine();
  assert.equal(rewound(observed("A"), 5000), null);
  assert.equal(rewound(observed("B"), 5050), null);
  assert.equal(rewound(observed("B"), 5100), null);
  assert.equal(rewound(observed("B"), 100), null);
  assert.equal(rewound(observed("B"), 150), null);
  assert.equal(rewound(observed("A"), 200), null);
  assert.equal(rewound(observed("A"), 300), null);
  const postResetChange = rewound(observed("A"), 400);
  assert.deepEqual(postResetChange, { previous: "B", current: "A", at: 400 });

  const interrupted = createMachine();
  assert.equal(interrupted(observed("A"), 0), null);
  assert.equal(interrupted(observed("B"), 50), null);
  assert.equal(interrupted(observed("B"), 100), null);
  assert.deepEqual(interrupted(observed("B"), 1200), {
    previous: "A",
    current: null,
    at: 1200,
  });
  assert.equal(interrupted(observed("B"), 1250), null);
  assert.equal(interrupted(observed("B"), 1350), null);
  assert.deepEqual(interrupted(observed("B"), 1450), {
    previous: null,
    current: "B",
    at: 1450,
  });

  const uncertain = createMachine();
  assert.equal(uncertain(observed("A"), 0), null);
  const unknown = { label: null, reason: "Uncertain", similarity: null, reliable: false };
  assert.equal(uncertain(unknown, 50), null);
  assert.equal(uncertain(unknown, 500), null);
  assert.deepEqual(uncertain(unknown, 1050), {
    previous: "A",
    current: null,
    at: 1050,
  });
  assert.equal(uncertain(observed("A"), 1100), null);
  assert.equal(uncertain(observed("A"), 1200), null);
  assert.deepEqual(uncertain(observed("A"), 1300), {
    previous: null,
    current: "A",
    at: 1300,
  });

  const duplicate = createMachine();
  assert.equal(duplicate(observed("A"), 0), null);
  assert.equal(duplicate(observed("B"), 50), null);
  assert.equal(duplicate(observed("B"), 50), null);
  assert.equal(duplicate(observed("A"), 100), null);
  assert.equal(duplicate(observed("A"), 200), null);
  assert.equal(duplicate(observed("A"), 300), null);
});

test("participant timing output reaches both training and prediction, held-out fixtures stay excluded", {
  skip: !temporalEnabled,
}, async () => {
  const { train, classify } = await import("../dist/src/optics.js");
  const samples = Array.from({ length: 61 }, (_, i) =>
    sample({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(i % 10 < 5 ? 240 : 30) }, i * 50),
  );
  const model = train(
    [
      { label: "Pulse", samples },
      { label: "Unseen", samples, held: true },
    ],
    true,
  );
  assert.equal(model.length, 1);
  const timing = extractTemporal(samples.map((x) => ({ ...x, t: x.t + 8000 })));
  assert.ok(timing?.reliable);
  const match = classify(model, samples.at(-1), 0.85, timing);
  assert.equal(match.label, "Pulse");
  assert.equal(classify(model, samples[0], 0.85, null).label, null);
});
test("participant decision reaches a typed change event with correct sample time", {
  skip: !createMachine(),
}, async () => {
  const { device, region, eventFor, annotateState } = await import("../dist/src/model.js");
  const d = device("Test", "Synthetic fixture"),
    r = region("Test"),
    next = createMachine();
  const changes = [];
  for (let t = 0; t < 8000; t += 50) {
    const match = { label: t < 4000 ? "A" : "B", reliable: true, similarity: 1, reason: "Fixture" };
    const decision = next(match, t);
    if (decision?.current !== "B") continue;
    const event = eventFor(d, r, "synthetic", match, null, null, decision);
    changes.push(event);
    assert.equal(event.event_type, "state.changed");
    assert.equal(event.previous_state, "A");
    assert.ok(event.sample_ms >= 4000 && event.sample_ms <= t);
    const observed = eventFor(d, r, "synthetic", match, { t: t + 250, rgb: [1, 2, 3], mean: 2 }, null);
    annotateState(observed, decision);
    assert.equal(observed.current_state, "B");
    assert.equal(observed.state_duration_ms, t + 250 - decision.at);
  }
  assert.equal(changes.length, 1);
});
