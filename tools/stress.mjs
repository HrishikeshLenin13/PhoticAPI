// Independent software stress generator. No imports from the studio renderer or its masks.
// These seeds are for software checks only. No participant experimental choices are made here.
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { writeFile } from "node:fs/promises";
import { metrics } from "./score.mjs";
import assert from "node:assert/strict";
const load = (name) =>
  import(pathToFileURL(join(resolve(process.env.BENCH_ROOT || "."), "dist", "src", name + ".js")));
const { train, classify, sample } = await load("optics"),
  { gauge, register, anchor } = await load("vision"),
  { readDigits } = await load("digits"),
  { RuleClock } = await load("automation");
function generate(seed) {
  let state = seed >>> 0;
  const rnd = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const int = (n) => Math.floor(rnd() * n);
  const jitter = (x) => (rnd() * 2 - 1) * x;
  function raster(w, h, fn) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        const rgb = fn(x, y);
        data[i] = rgb[0];
        data[i + 1] = rgb[1];
        data[i + 2] = rgb[2];
        data[i + 3] = 255;
      }
    return { data, width: w, height: h };
  }
  const colors = [
    [50, 222, 99],
    [230, 52, 39],
    [76, 111, 231],
    [245, 149, 31],
    [202, 76, 198],
    [48, 206, 212],
    [100, 104, 96],
  ];
  const labels = ["green", "red", "blue", "amber"];
  function lamp(color, gain, light, noise, cover = 0) {
    return raster(16, 16, (x, y) => {
      const signal = 1 - (0.12 * ((x - 7.5) ** 2 + (y - 7.5) ** 2)) / 112;
      return x < 16 * cover ? [5, 8, 9] : color.map((v) => v * signal * gain + light + jitter(noise));
    });
  }
  const examples = labels.flatMap((label, i) =>
    [0.84, 1, 1.05].map((gain, k) => ({ label, samples: [sample(lamp(colors[i], gain, 3, 5), k)] })),
  );
  const model = train(examples);
  const close = train(
    [
      [210, 114, 37],
      [230, 112, 35],
    ].map((rgb, i) => ({ label: String(i), samples: [sample(lamp(rgb, 1, 2, 4), 0)] })),
  );
  const cases = [],
    times = [];
  const misses = new Map();
  let rejectedSimilar = 0,
    skips = 0,
    simultaneous = 0,
    allFour = 0,
    t = 0,
    previous = -1,
    wrong = 0,
    fired = 0,
    observedRed = 0;
  const rules = [new RuleClock(), new RuleClock()];
  const timers = rules.map((_, id) => ({
    id: String(id),
    trigger: "observed",
    target: "red",
    region: "0",
    last: 0,
    enabled: true,
    cooldown: 1,
    hold: 0,
  }));
  for (let i = 0; i < 300; i++) {
    const skip = int(6) === 0 ? 1 + int(3) : 0;
    skips += skip;
    t += 1000 + int(251) + skip * 1000;
    assert.ok(t > previous);
    previous = t;
    const gain = 0.6 + rnd() * 0.58,
      light = jitter(12) + 7;
    let correct = 0;
    for (let k = 0; k < 4; k++) {
      const choice = int(10);
      const key = choice < 6 ? int(4) : choice < 8 ? 4 + int(3) : int(4);
      const cover = choice === 9 ? 1 : choice === 8 ? 0.3 + rnd() * 0.36 : 0;
      const group =
        cover === 1
          ? "covered"
          : cover
            ? "partial"
            : key >= 4
              ? "untrained"
              : gain < 0.78
                ? "dim"
                : "lit";
      const expected = cover || key >= 4 ? null : labels[key];
      const actual = lamp(colors[key], gain, light, 3 + int(28), cover);
      const tick = performance.now();
      const s = sample(actual, t),
        match = classify(model, s, 0.85);
      const ms = performance.now() - tick;
      times.push(ms);
      cases.push({ expected, predicted: match.label, group, ms });
      if (expected !== match.label) {
        const key = [group, expected ?? "unknown", match.reason].join(" / ");
        misses.set(key, (misses.get(key) ?? 0) + 1);
      }
      if (expected === match.label) correct++;
      if (k === 0) {
        if (expected === "red") observedRed++;
        const event = { event_type: "signal.observed", region_id: "0", match };
        const decisions = rules.map((clock, n) => clock.check(timers[n], event, t));
        assert.equal(decisions[0], decisions[1]);
        if (decisions[0]) {
          for (const r of timers) r.last = t;
          fired++;
          if (expected !== "red") wrong++;
        }
      }
    }
    simultaneous++;
    if (correct === 4) allFour++;
    const similar = sample(lamp([220 + jitter(5), 113, 36], 1, 2, 10), t);
    if (!classify(close, similar, 0.85).reliable) rejectedSimilar++;
  }
  // Independently painted seven-segment bars. Each row is a random signed-free ddd.d display.
  const shapes = [
    "abcdef",
    "bc",
    "abged",
    "abgcd",
    "fgbc",
    "afgcd",
    "afgecd",
    "abc",
    "abcdefg",
    "abfgcd",
  ];
  const digits = { total: 240, correct: 0, abstained: 0, wrong: 0 };
  for (let i = 0; i < digits.total; i++) {
    const code = Array.from({ length: 4 }, () => int(10)).join(""),
      negative = i % 2 === 1;
    const dx = jitter(1.7),
      dy = jitter(2),
      hi = 125 + int(116),
      lo = 5 + int(51),
      noise = 10 + int(46);
    const f = raster(144, 60, (x, y) => {
      const n = Math.floor(x / 36),
        u = (x % 36) - dx,
        v = y - dy;
      const mask = shapes[Number(code[n])];
      const horizontal = (ch, h) => mask.includes(ch) && Math.abs(v - h) < 3.7 && u >= 5 && u < 27;
      const vertical = (ch, l, h) => mask.includes(ch) && Math.abs(u - l) < 3.1 && Math.abs(v - h) < 9.6;
      const on =
        horizontal("a", 5) ||
        horizontal("g", 30) ||
        horizontal("d", 54) ||
        vertical("b", 27, 17) ||
        vertical("c", 27, 43) ||
        vertical("e", 4, 43) ||
        vertical("f", 4, 17) ||
        (n === 2 && (u - 33) ** 2 + (v - 54) ** 2 < 8);
      const value = (on !== negative ? hi : lo) + jitter(noise);
      return [value, value, value];
    });
    const value = readDigits(f, 4, negative, 0);
    digits[value === null ? "abstained" : value === Number(code) / 10 ? "correct" : "wrong"]++;
  }
  const dials = { total: 180, withinOneUnit: 0, abstained: 0, absoluteError: 0 },
    shifts = { total: 120, withinOnePixel: 0, abstained: 0 };
  for (let i = 0; i < dials.total; i++) {
    const deg = jitter(132),
      angle = (deg * Math.PI) / 180,
      dx = jitter(1.7),
      dy = jitter(1.7),
      width = 1.7 + rnd() * 1.7;
    const f = raster(120, 120, (x, y) => {
      const u = x - 59.5 - dx,
        v = 59.5 - y + dy;
      const l = u * Math.sin(angle) + v * Math.cos(angle),
        across = Math.abs(u * Math.cos(angle) - v * Math.sin(angle));
      if (across < width && l > 0 && l < 49) return [195 + jitter(28), 35 + jitter(21), 41];
      return [165 + jitter(20), 160 + jitter(20), 166 + jitter(20)];
    });
    const read = gauge(f, -135, 135, 0, 100);
    if (read === null) {
      dials.abstained++;
      continue;
    }
    const diff = Math.abs(read - (deg + 135) / 2.7);
    if (diff <= 1) dials.withinOneUnit++;
    dials.absoluteError += diff;
  }
  dials.maeReadable = dials.absoluteError / (dials.total - dials.abstained);
  delete dials.absoluteError;
  const raw = Array.from({ length: 160 * 140 }, () => 52 + int(164));
  const wall = (dx, dy, gain, block) =>
    raster(128, 108, (x, y) => {
      const tone = x < block ? 0 : raw[(y + 16 - dy) * 160 + x + 16 - dx] * gain + jitter(9);
      return [tone, tone, tone];
    });
  const ref = anchor(wall(0, 0, 1, 0), []);
  for (let i = 0; i < shifts.total; i++) {
    const dx = int(21) - 10,
      dy = int(21) - 10;
    const a = register(wall(dx, dy, 0.56 + rnd() * 0.6, int(20)), ref);
    if (a.issue) shifts.abstained++;
    else if (Math.abs(a.dx * 128 - dx) <= 1 && Math.abs(a.dy * 108 - dy) <= 1) shifts.withinOnePixel++;
  }
  const result = metrics(cases);
  return {
    seed,
    classification: result,
    misses: Object.fromEntries(misses),
    groups: Object.fromEntries(
      [...new Set(cases.map((e) => e.group))].map((g) => {
        const a = cases.filter((e) => e.group === g);
        return [g, { correct: a.filter((e) => e.expected === e.predicted).length, count: a.length }];
      }),
    ),
    simultaneous: { groups: simultaneous, allFour },
    similar: { ambiguousRejected: rejectedSimilar, count: 300 },
    digits,
    dials,
    shifts,
    automation: {
      simulatedMs: t,
      skippedIntervals: skips,
      eligibleRed: observedRed,
      firedPerRule: fired,
      falsePerRule: wrong,
      falsePerSimulatedMinute: wrong / (t / 60000),
      independentRules: 2,
    },
  };
}
const seed = Number(process.argv[2] ?? 3107);
if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error("Expected a 32-bit seed");
const result = {
  source: "synthetic",
  scope:
    "Independent, generated software fixtures. No physical accuracy or confirmed transitions. CPU latency in ms for per-crop sample + spatial classification.",
  node: process.version,
  ...generate(seed),
};
console.log(JSON.stringify(result, null, 2));
if (process.argv[3]) await writeFile(process.argv[3], JSON.stringify(result, null, 2) + "\n");
