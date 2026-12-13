// Synthetic software fixture. Independent of the supply renderer and the Phase 3 lamps.
// Baseline and candidate see the same samples, with no temporal features.
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { metrics } from "./score.mjs";
const baseline = process.argv[2];
if (!baseline || resolve(baseline) === process.cwd())
  throw Error("Supply a separately built baseline directory");
const readers = await Promise.all(
  [baseline, "."].map((root) => import(pathToFileURL(resolve(root, "dist/src/optics.js")))),
);
const split = process.argv[4] ?? "legacy";
const sets = {
  legacy: [540823, 191107, 220665, 937741],
  replay: [540823, 191107, 220665, 937741],
  develop: [1490971, 7311023],
  holdout: [7031547, 2710493, 6317309, 5512039],
};
if (!Object.hasOwn(sets, split)) throw Error("Unknown light split");
const seeds = sets[split];
const extended = split === "develop" || split === "holdout";
const cases = [[], []];
const palette = ["A", "B", "C", "D"];
for (const seed of seeds) {
  let x = seed;
  function random() {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  }
  const vary = (span) => span * (random() * 2 - 1);
  // HSV wheel with different chroma, brightness and hue for every synthetic device.
  const color = (h, contrast, peak) =>
    [0, 4, 2].map((i) => {
      const k = (i + h / 60 + 12) % 6;
      return peak * (1 - contrast * Math.max(0, Math.min(k, 4 - k, 1)));
    });
  function lamp(rgb, gain, ambient, cover = 0) {
    const width = extended ? 18 + Math.floor(random() * 11) : 21,
      height = extended ? 16 + Math.floor(random() * 9) : 23,
      data = new Uint8ClampedArray(width * height * 4);
    const balance = [1 + vary(0.035), 1 + vary(0.035), 1 + vary(0.035)];
    const tilt = vary(0.1),
      noise = 3 + random() * 17;
    for (let y = 0, i = 0; y < height; y++)
      for (let u = 0; u < width; u++, i += 4) {
        const a = u / (width - 1) - 0.5,
          b = y / (height - 1) - 0.5;
        const exposure = gain * (1 - 0.32 * (a * a + b * b) + tilt * b);
        for (let k = 0; k < 3; k++)
          data[i + k] = (cover < 0 ? u < -width * cover : y < height * cover)
            ? 6 + vary(3)
            : rgb[k] * exposure * balance[k] + ambient + (vary(noise) + vary(noise)) * 0.65;
        data[i + 3] = 255;
      }
    return { width, height, data };
  }
  for (let device = 0; device < 12; device++) {
    const origin = random() * 360;
    const hues = palette.map((_, k) => origin + k * 90 + vary(8));
    const signals = hues.map((h) => color(h, 0.7 + random() * 0.24, 190 + random() * 55));
    const training = signals.map((rgb, k) => ({
      label: palette[k],
      frames: [0.9, 1].map((gain) => lamp(rgb, gain, 4)),
    }));
    const models = readers.map((reader) =>
      reader.train(
        training.map(({ label, frames }) => ({
          label,
          samples: frames.map((f, i) => reader.sample(f, i)),
        })),
      ),
    );
    function trial(group, rgb, gain, expected, cover = 0) {
      const f = lamp(rgb, gain, vary(10) + 6, cover);
      for (let i = 0; i < 2; i++) {
        const reader = readers[i];
        const match = reader.classify(models[i], reader.sample(f, 0), 0.85);
        cases[i].push({ seed, expected, predicted: match.label, group, reason: match.reason });
      }
    }
    for (let i = 0; i < 25; i++) {
      const k = i % 4,
        rgb = signals[k];
      trial("dim", rgb, (extended ? 0.42 : 0.45) + random() * 0.35, palette[k]);
      trial("ordinary", rgb, 0.85 + random() * 0.24, palette[k]);
      trial(
        "unseen hue",
        color(hues[k] + (extended ? 40 + vary(10) : 45), 0.85, 221),
        0.58 + random() * 0.42,
        null,
      );
      trial("partial shadow", rgb, 0.65 + random() * 0.4, null, 0.3 + random() * 0.45);
      trial("unlit", color(hues[k], 0.75, 220), random() * 0.09, null);
      trial("near neutral", color(hues[k], 0.08, 170), 0.6 + random() * 0.4, null);
      if (extended) {
        trial("lateral cover", rgb, 0.76 + random() * 0.35, null, -0.28 - random() * 0.39);
        trial(
          "ambient wash",
          rgb.map((c) => c + 22 + vary(9)),
          0.74 + random() * 0.23,
          palette[k],
        );
      }
    }
  }
}
function summary(rows) {
  const result = metrics(rows);
  delete result.p50Ms;
  delete result.p95Ms;
  const counts = (a) => ({
    n: a.length,
    correct: a.filter((r) => r.predicted === r.expected).length,
    wrongLabel: a.filter(
      (r) => r.predicted !== null && r.expected !== null && r.expected !== r.predicted,
    ).length,
    missed: a.filter((r) => r.predicted === null && r.expected !== null).length,
    falseAccept: a.filter((r) => r.expected === null && r.predicted !== null).length,
  });
  const groups = Object.fromEntries(
    [...new Set(rows.map((r) => r.group))].map((g) => [g, counts(rows.filter((r) => r.group === g))]),
  );
  const perSeed = Object.fromEntries(seeds.map((s) => [s, counts(rows.filter((r) => r.seed === s))]));
  return { classification: result, counts: counts(rows), groups, perSeed };
}
const report = {
  source: "synthetic",
  seeds,
  threshold: 0.85,
  scope:
    "Randomized four-color palettes, two references per label. Independent spatial crops, no physical camera or timing claims.",
  split,
  [split === "legacy" ? "phase3" : "phase4"]: summary(cases[0]),
  [split === "legacy" ? "phase4" : "photic"]: summary(cases[1]),
};
for (const result of [report.phase3 ?? report.phase4, report.photic ?? report.phase4])
  console.log(result.groups, result.classification.accuracy, result.classification.macroF1);
if (process.argv[3]) await writeFile(process.argv[3], JSON.stringify(report, null, 2) + "\n");
