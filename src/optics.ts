import { references, unusual } from "./anomaly.js";
import type { Sample, Example, Match, Temporal } from "./types.js";
import { temporalEnabled, extractTemporal } from "../personal/temporal.js";
export const unknown = (reason: string, similarity: number | null = null): Match => ({
  label: null,
  reason,
  similarity,
  reliable: false,
});
export function sample(
  { data, width, height }: Pick<ImageData, "data" | "width" | "height">,
  t: number,
): Sample {
  const n = width * height;
  if (width < 2 || height < 2 || data.length !== n * 4 || !Number.isFinite(t))
    throw Error("Invalid sample");
  const rgb = [0, 0, 0],
    cells = [0, 0, 0, 0],
    counts = [0, 0, 0, 0],
    hist = new Uint32Array(256),
    bins = new Map<number, number>();
  let mean = 0,
    square = 0,
    bright = 0,
    peak = 0,
    dominant = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2],
      y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const k = (i % width >= width / 2 ? 1 : 0) + (Math.floor(i / width) >= height / 2 ? 2 : 0);
    cells[k] += y;
    counts[k]++;
    hist[y]++;
    mean += y;
    square += y * y;
    if (y >= 128) bright++;
    rgb[0] += r;
    rgb[1] += g;
    rgb[2] += b;
    const bin = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4),
      amount = (bins.get(bin) ?? 0) + 1;
    bins.set(bin, amount);
    if (amount > peak) {
      dominant = [r, g, b];
      peak = amount;
    }
  }
  mean /= n;
  const color = rgb.map((v) => v / n),
    [r, g, b] = color,
    hi = Math.max(...color),
    lo = Math.min(...color),
    delta = hi - lo;
  const h = !delta
    ? 0
    : hi === r
      ? (g - b) / delta
      : hi === g
        ? (b - r) / delta + 2
        : (r - g) / delta + 4;
  const deviation = Math.sqrt(Math.max(0, square / n - mean * mean));
  let median = 0,
    left = n / 2;
  while (left > hist[median]) {
    left -= hist[median];
    median++;
  }
  return {
    t,
    mean,
    median,
    deviation,
    rgb: color,
    hsv: [(60 * h + 360) % 360, hi ? delta / hi : 0, hi / 255],
    dominant,
    contrast: deviation / Math.max(1, mean),
    bright: bright / n,
    cells: cells.map((v, i) => v / counts[i]),
  };
}
export function spatial(s: Sample) {
  return [...s.rgb.map((v) => v / 255), ...s.cells.map((v) => v / 510), s.deviation / 255];
}
export function distance(a: number[], b: number[]) {
  if (a.length !== b.length || !a.length) return Infinity;
  let sq = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sq += diff * diff;
  }
  return Math.sqrt(sq) / 2;
}
export function train(examples: Example[], useTiming = false, checkAppearance = false) {
  const guards = checkAppearance && !useTiming ? references(examples) : undefined;
  return examples
    .filter((e) => !e.held)
    .map((e) => {
      const timing = useTiming && temporalEnabled ? extractTemporal(e.samples) : null;
      return {
        label: e.label,
        guard: guards?.get(e.label),
        vectors: useTiming ? (timing?.reliable ? [timing.vector] : []) : e.samples.map(spatial),
      };
    });
}
// One-frame fallback for a uniformly dimmed, saturated lamp. Preserve
// the raw distance ceiling and avoid changing raw scores. A second taught hue
// compatible with scalar dimming vetoes the correction, even at another level.
function dimMatch(
  model: ReturnType<typeof train>,
  current: Sample,
  v: number[],
  scores: Map<string, number>,
) {
  if (
    current.hsv[1] < 0.5 ||
    current.hsv[2] < 0.3 ||
    current.contrast > 0.25 ||
    current.cells.some((c) => Math.abs(c - current.mean) > current.mean * 0.18)
  )
    return;
  const norm = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
  if (!norm) return;
  let possible: string | undefined,
    best = 0;
  for (const { label, vectors } of model)
    for (const ref of vectors) {
      const dot = v[0] * ref[0] + v[1] * ref[1] + v[2] * ref[2];
      const refNorm = ref[0] ** 2 + ref[1] ** 2 + ref[2] ** 2;
      // A small angular residual allows mild color casts but excludes unrelated hues.
      if (!refNorm || dot * dot < 0.97 * norm * refNorm) continue;
      if (possible !== undefined && possible !== label) return;
      possible = label;
      const gain = dot / norm,
        raw = distance(v, ref);
      if (gain < 1.1 || gain > 1.85 || raw > 0.26 || dot * dot < 0.985 * norm * refNorm) continue;
      const residual = distance(
        v.map((c) => c * gain),
        ref,
      );
      // Stronger correction needs tighter agreement across all eight features.
      if (residual > (gain > 1.6 ? 0.05 : 0.075)) continue;
      // Retain a brightness penalty. Correction alone cannot yield a perfect match.
      best = Math.max(best, 1 - (0.4 * raw + 0.6 * residual));
    }
  if (!possible || best <= (scores.get(possible) ?? 0)) return;
  for (const [label, score] of scores) if (label !== possible && best - score < 0.04) return;
  return [possible, best] as const;
}

// Project RGB onto the plane perpendicular to the gray axis. A neutral
// ambient offset or a scalar exposure change leaves this direction intact.
// Require evidence from both colors before vetoing a close Euclidean match.
function plausibleColor(v: number[], ref: number[]) {
  const [r, g, b] = ref;
  if (Math.max(r, g, b) - Math.min(r, g, b) < 0.22) return true;
  const x = v[0] - v[1],
    y = v[1] - v[2],
    z = v[2] - v[0];
  const a = r - g,
    c = g - b,
    d = b - r;
  const dot = x * a + y * c + z * d;
  // cos²(30°) = 3/4. Check the sign before squaring.
  return dot > 0 && dot * dot >= 0.75 * (x * x + y * y + z * z) * (a * a + c * c + d * d);
}
export function classify(
  model: ReturnType<typeof train>,
  current: Sample,
  threshold: number,
  timing?: Temporal | null,
): Match {
  if (!model.length) return unknown("Teach a state first");
  const useTiming = timing !== undefined;
  if (useTiming && !timing?.reliable) return unknown("Insufficient timing evidence");
  if (!useTiming) {
    const light = Math.max(...current.rgb);
    if (light < 14) return unknown("Insufficient light or covered");
    if (Math.min(...current.rgb) > 248) return unknown("Clipped highlights");
  }
  const v = useTiming && timing ? timing.vector : spatial(current);
  const scores = new Map<string, number>();
  let bestSpatial = Infinity;
  for (const { label, vectors } of model) {
    for (const ref of vectors) {
      const error = distance(v, ref);
      bestSpatial = Math.min(bestSpatial, error);
      const score = Math.max(0, 1 - error);
      if (Number.isFinite(score)) scores.set(label, Math.max(scores.get(label) ?? 0, score));
    }
  }
  const [raw, second] = [...scores].sort((a, b) => b[1] - a[1]);
  if (!useTiming && bestSpatial > 0.26) return unknown("Outside learned appearances", raw?.[1]);
  const weak = !raw || raw[1] < threshold;
  const ambiguous = !!second && raw[1] - second[1] < 0.04;
  const adjusted = !useTiming && (weak || ambiguous) ? dimMatch(model, current, v, scores) : undefined;
  if (!adjusted || adjusted[1] < threshold) {
    if (weak) return unknown("Below similarity threshold", raw?.[1]);
    if (ambiguous) return unknown("Ambiguous match", raw[1]);
  }
  const first = adjusted ?? raw;
  if (
    !useTiming &&
    Math.max(...current.rgb) - Math.min(...current.rgb) >= 42 &&
    !model.some(
      (entry) => entry.label === first[0] && entry.vectors.some((ref) => plausibleColor(v, ref)),
    )
  ) {
    return unknown("Unfamiliar color direction", first[1]);
  }
  // A partially covered bright indicator can retain a very close mean color.
  // Reject a new deep quadrant shadow only when the learned appearance is uniform.
  if (!useTiming && current.mean > 10 && Math.min(...current.cells) < 0.66 * current.mean) {
    const compatible = model.some(
      (entry) =>
        entry.label === first[0] &&
        entry.vectors.some((v) => {
          const cells = v.slice(3, 7);
          return Math.min(...cells) < 0.2 * cells.reduce((a, b) => a + b, 0);
        }),
    );
    if (!compatible) return unknown("Partial cover or new shadow", first[1]);
  }
  const anomaly = unusual(model.find((entry) => entry.label === first[0])?.guard, current);
  if (anomaly) return { ...unknown("Unusual appearance · " + anomaly.feature, first[1]), anomaly };
  return {
    label: first[0],
    similarity: first[1],
    reliable: true,
    reason: useTiming ? "Temporal match" : adjusted ? "Dim light · gain adjusted" : "Single frame",
  };
}
