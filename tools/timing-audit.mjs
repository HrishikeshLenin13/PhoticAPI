import { sample, train, classify } from "../dist/src/optics.js";
import { extractTemporal } from "../dist/personal/temporal.js";
import { createMachine } from "../dist/personal/transitions.js";
function wave(hz, phase = 0, mode = "regular") {
  const frames = [];
  for (let i = 0; i <= 60; i++) {
    if (mode === "drop" && i % 7 === 3) continue;
    const t = i * 50 + (mode === "jitter" && i % 2 ? 12 : 0);
    const on = ((t * hz) / 1000 + phase + 1e-9) % 1 < 0.5;
    frames.push(sample({ width: 4, height: 4, data: new Uint8ClampedArray(64).fill(on ? 221 : 40) }, t));
  }
  return frames;
}
export function audit() {
  const model = train([{ label: "2 Hz", samples: wave(2) }], true);
  const trials = [
    [2],
    [2, 0.25],
    [2, 0.5],
    [2, 0.75],
    [1],
    [2.5],
    [3],
    [4],
    [18],
    [0],
    [2, 0, "jitter"],
    [2, 0, "drop"],
  ].map(([hz, phase = 0, mode = "regular"]) => {
    const frames = wave(hz, phase, mode),
      timing = extractTemporal(frames);
    const result = classify(model, frames.at(-1), 0.85, timing ?? null);
    return {
      hz,
      phase,
      mode,
      frames: frames.length,
      estimate: timing?.hz ?? null,
      duty: timing?.duty ?? null,
      pulseMs: timing?.pulseMs ?? null,
      absError:
        timing && hz
          ? [Math.abs(timing.hz - hz), Math.abs(timing.duty - 0.5), Math.abs(timing.pulseMs - 500 / hz)]
          : null,
      similarity: result.similarity,
      label: result.label,
      correct: (hz === 2) === (result.label === "2 Hz"),
    };
  });
  const transitions = {};
  for (const [key, times] of Object.entries({
    clean: [0, 100, 200, 300, 400, 500, 600, 700],
    duplicate: [0, 100, 200, 300, 300, 400, 500, 600],
    interrupted: [0, 100, 200, 300, 1600, 1700, 1800, 1900],
    reset: [0, 100, 200, 300, 0, 100, 200, 300],
    spike: [0, 100, 200, 300, 400, 500, 600, 700],
  })) {
    const step = createMachine();
    transitions[key] = times
      .map((t, i) =>
        step(
          {
            label: i < 3 || (key === "spike" && i > 3) ? "A" : "B",
            reliable: true,
            reason: "Synthetic",
            similarity: 1,
          },
          t,
        ),
      )
      .filter(Boolean);
  }
  return { trials, transitions };
}
if (import.meta.main) console.log(JSON.stringify(audit(), null, 2));
