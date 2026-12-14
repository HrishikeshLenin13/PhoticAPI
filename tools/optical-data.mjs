// Every derived crop, including the auxiliary signals, belongs to one source group.
import { createHash } from "node:crypto";
import { sample, train, classify } from "../dist/src/optics.js";
import { features, colors, instruction } from "../dist/src/adaptive.js";
import { readDigits } from "../dist/src/digits.js";
import { gauge } from "../dist/src/vision.js";
import { extractTemporal } from "../dist/personal/temporal.js";

export const counts = { train: 100, validation: 30, audit: 60, final: 60 };
export const digest = (data) => createHash("sha256").update(data).digest("hex");
export const lines = (rows) => rows.map((r) => JSON.stringify(r) + "\n").join("");
function generator(id) {
  let state = parseInt(digest("photic-optical-v1/" + id).slice(0, 8), 16);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function raster(size, render) {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      const [r, g, b] = render((x + 0.5) / size, (y + 0.5) / size);
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = b;
      data[p + 3] = 255;
    }
  return { width: size, height: size, data };
}
const lamps = [
  [228, 42, 32],
  [38, 221, 74],
  [231, 154, 27],
];
const references = train(
  lamps.map((c, i) => ({
    label: colors[i],
    samples: [
      sample(
        raster(16, () => c),
        0,
      ),
    ],
  })),
);
export const conditions = [
  "steady",
  "dim",
  "very dim",
  "overexposure",
  "glare",
  "noise",
  "background",
  "obstructed",
  "mixed",
  "unfamiliar",
  "reflection",
  "unlit",
];
export function groupRows(group) {
  const rnd = generator(group),
    jitter = (n) => n * (2 * rnd() - 1);
  const bias = lamps[0].map(() => jitter(12)),
    ambient = rnd() * 13;
  const rotate = Math.floor(rnd() * 3);
  return conditions.map((condition, i) => {
    const index = (i + rotate) % 3;
    let base = lamps[index].map((n, k) => n + bias[k] + jitter(7));
    const expected = i < 7 ? colors[index] : null;
    let gain = 0.85 + 0.25 * rnd(),
      noise = 2 + 7 * rnd();
    const cut = 0.32 + 0.26 * rnd(),
      glow = 0.24 + 0.5 * rnd(),
      side = rnd() < 0.5;
    if (i === 1) gain = 0.38 + 0.29 * rnd();
    if (i === 2) gain = 0.11 + 0.25 * rnd();
    if (i === 3) gain = 1.15 + 0.38 * rnd();
    if (i === 5) noise = 38 + 72 * rnd();
    if (i === 9)
      base = [
        [22, 86, 216],
        [216, 57, 156],
        [44, 204, 208],
        [184, 203, 52],
        [237, 101, 38],
      ][Math.floor(rnd() * 5)];
    if (i === 11) base = [3, 3, 3];
    const noiseBias = base.map(() => jitter(5));
    const frame = raster(16, (x, y) => {
      const u = side ? x : 1 - x;
      let light = base;
      if (i === 7 && u < cut) light = [4, 4, 4];
      if (i === 8 && u < cut) light = lamps[(index + 1) % 3];
      if (i === 6 && u < 0.06 + glow * 0.16) light = [31, 52, 63];
      if (i === 10) light = u < cut ? [210, 218, 224] : base.map((v) => v * 0.4);
      const flare = i === 4 ? 220 * Math.exp(-((u - glow) ** 2 + (y - cut) ** 2) / 0.036) : 0;
      return light.map((c, k) => c * gain + ambient + flare + noiseBias[k] + jitter(noise));
    });
    const s = sample(frame, 0);
    return { group, condition, x: features(s), expected, primary: primaryFor(s), sample: s, frame };
  });
}
export function partition(split) {
  if (!Object.hasOwn(counts, split)) throw Error("Unknown split");
  return Array.from({ length: counts[split] }, (_, i) => groupRows(split + "-" + i)).flat();
}
export function training(rows) {
  if (rows.some((r) => !/^train-\d+$/.test(r.group))) throw Error("Training groups only");
  return rows.map(({ x, expected }) => ({
    instruction: instruction(x),
    response: JSON.stringify({ state: expected }),
  }));
}
// Independent graphics for the auxiliary measurement tasks. No digit reader masks imported.
const glyphs = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
export function instruments(group) {
  const rnd = generator(group + "/instruments"),
    hz = [1, 1.5, 2, 2.5, 3][Math.floor(rnd() * 5)];
  const phase = rnd(),
    duty = 0.3 + rnd() * 0.4;
  const samples = Array.from({ length: 61 }, (_, i) => {
    const level = (phase + i * 0.05 * hz) % 1 < duty ? 175 + rnd() * 70 : 5 + rnd() * 20;
    return sample(
      raster(4, () => [level * 0.15, level, level * 0.24]),
      50 * i,
    );
  });
  const digit = Math.floor(rnd() * 10),
    angle = Math.round(rnd() * 240 - 120),
    power = 100 + rnd() * 150;
  const display = raster(48, (x, y) => {
    const segments = [0.09, 0.5, 0.91].map((pos) => Math.abs(y - pos) < 0.055 && x > 0.1 && x < 0.79);
    const on = [
      segments[0],
      x > 0.71 && x < 0.83 && y > 0.09 && y < 0.5,
      x > 0.71 && x < 0.83 && y > 0.5 && y < 0.91,
      segments[2],
      x > 0.05 && x < 0.17 && y > 0.5 && y < 0.91,
      x > 0.05 && x < 0.17 && y > 0.09 && y < 0.5,
      segments[1],
    ];
    const v = on.some((b, i) => b && glyphs[digit].includes("abcdefg"[i])) ? power : 12;
    return [v, v, v].map((n) => n + rnd() * 10);
  });
  const rad = (angle * Math.PI) / 180;
  const dial = raster(96, (x, y) => {
    const dx = x - 0.5,
      dy = 0.5 - y,
      along = dx * Math.sin(rad) + dy * Math.cos(rad);
    const hit = along > 0 && along < 0.43 && Math.abs(dx * Math.cos(rad) - dy * Math.sin(rad)) < 0.014;
    return (hit ? [power, 12, 10] : [219, 222, 225]).map((c) => c + rnd() * 8);
  });
  return [
    {
      group,
      kind: "blink Hz",
      truth: hz,
      value: extractTemporal(samples)?.hz ?? null,
      input: samples.map((s) => [s.t, ...features(s)]),
    },
    {
      group,
      kind: "digit",
      truth: digit,
      value: readDigits(display, 1, false, 120),
      input: Buffer.from(display.data).toString("base64"),
    },
    {
      group,
      kind: "dial degrees",
      truth: angle,
      value: gauge(dial, -135, 135, -135, 135),
      input: Buffer.from(dial.data).toString("base64"),
    },
  ];
}

export const primaryFor = (s) => classify(references, s, 0.85);

export const compact = ({ group, condition, x, expected, primary }) => ({
  group,
  condition,
  x,
  expected,
  primary,
});
