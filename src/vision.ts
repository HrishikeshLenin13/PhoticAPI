import type { Region } from "./types.js";
type Frame = Pick<ImageData, "width" | "height" | "data">;
type Bounds = Pick<Region, "x" | "y" | "w" | "h">;
export type Alignment = { dx: number; dy: number; gain: number; score: number; issue: string };
export const neutral: Alignment = { dx: 0, dy: 0, gain: 1, score: 1, issue: "" };
type Anchor = {
  indices: number[];
  values: number[];
  width: number;
  height: number;
  mean: number;
  energy: number;
};
function grey({ data, width, height }: Frame) {
  const out = new Uint8Array(width * height);
  for (let i = 0; i < out.length; i++)
    out[i] = (54 * data[4 * i] + 183 * data[4 * i + 1] + 19 * data[4 * i + 2]) >> 8;
  return out;
}
// A session-local spatial reference excludes the signals that are allowed to change.
export function anchor(frame: Frame, regions: Bounds[]): Anchor | null {
  const { width, height } = frame,
    g = grey(frame),
    indices: number[] = [],
    values: number[] = [];
  const step = Math.max(3, Math.floor(Math.sqrt((width * height) / 650)));
  const border = 14;
  for (let y = border; y < height - border; y += step)
    for (let x = border; x < width - border; x += step) {
      if (
        regions.some(
          (a) =>
            x / width > a.x - 0.015 &&
            x / width < a.x + a.w + 0.015 &&
            y / height > a.y - 0.015 &&
            y / height < a.y + a.h + 0.015,
        )
      )
        continue;
      const k = y * width + x;
      if (g[k] > 8 && g[k] < 244) {
        indices.push(k);
        values.push(g[k]);
      }
    }
  if (values.length < 30) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const centered = values.map((v) => v - mean),
    energy = centered.reduce((a, v) => a + v * v, 0);
  if (energy < values.length * 64) return null;
  return { width, height, indices, values: centered, mean, energy };
}
export function register(frame: Frame, a: Anchor): Alignment {
  const lost = { ...neutral, score: 0, issue: "Scene changed · reset lock" };
  if (frame.width !== a.width || frame.height !== a.height) return lost;
  const g = grey(frame),
    n = a.indices.length;
  let score = -1,
    dx = 0,
    dy = 0,
    brightness = 0;
  // Normalized cross-correlation is invariant to positive linear brightness scaling.
  for (let y = -12; y <= 12; y++)
    for (let x = -12; x <= 12; x++) {
      const offset = y * a.width + x;
      let dot = 0,
        sum = 0,
        sq = 0;
      for (let i = 0; i < n; i++) {
        const v = g[a.indices[i] + offset];
        sum += v;
        sq += v * v;
        dot += v * a.values[i];
      }
      const energy = sq - (sum * sum) / n;
      if (energy < n * 9) continue;
      const corr = dot / Math.sqrt(a.energy * energy);
      if (corr > score) {
        score = corr;
        dx = x;
        dy = y;
        brightness = sum / n;
      }
    }
  if (score < 0.6 || Math.abs(dx) === 12 || Math.abs(dy) === 12) return lost;
  // Small occluders outside a signal should not bias its gain. Retest the best
  // offset on the visible reference pixels and require broad spatial support.
  let referenceMean = a.mean;
  if (score < 0.92) {
    const offset = dy * a.width + dx;
    let active = 0,
      ref = 0,
      sum = 0,
      sum2 = 0,
      cross = 0,
      energy = 0;
    for (let i = 0; i < n; i++) {
      const b = g[a.indices[i] + offset],
        v = a.mean + a.values[i];
      if (b < 5 || b > 250) continue;
      active++;
      ref += v;
      sum += b;
      sum2 += b * b;
      cross += b * v;
      energy += v * v;
    }
    if (active < n * 0.83) return lost;
    const corr =
      (cross - (ref * sum) / active) /
      Math.sqrt((energy - (ref * ref) / active) * (sum2 - (sum * sum) / active));
    if (!Number.isFinite(corr) || corr < 0.82) return lost;
    score = corr;
    referenceMean = ref / active;
    brightness = sum / active;
  }
  const gain = referenceMean / brightness;
  if (gain < 0.54 || gain > 2.4) return { ...lost, issue: "Exposure outside calibration" };
  return { dx: dx / a.width, dy: dy / a.height, gain, score: Math.min(1, score), issue: "" };
}
export function correct(frame: Frame, gain: number) {
  if (Math.abs(gain - 1) < 0.015) return;
  for (let i = 0; i < frame.data.length; i += 4) {
    frame.data[i] *= gain;
    frame.data[i + 1] *= gain;
    frame.data[i + 2] *= gain;
  }
}
export function suggest(frame: Frame): Bounds[] {
  const { width, height, data } = frame;
  const hot = new Uint8Array(width * height);
  for (let i = 0; i < hot.length; i++) {
    const r = data[4 * i],
      g = data[4 * i + 1],
      b = data[4 * i + 2],
      hi = Math.max(r, g, b);
    if (hi >= 180 && hi - Math.min(r, g, b) > 85) hot[i] = 1;
  }
  const results: (Bounds & { weight: number })[] = [];
  for (let i = 0; i < hot.length; i++) {
    if (!hot[i]) continue;
    const work = [i];
    hot[i] = 0;
    let x0 = width,
      y0 = height,
      x1 = 0,
      y1 = 0;
    for (let j = 0; j < work.length; j++) {
      const k = work[j],
        x = k % width,
        y = Math.floor(k / width);
      x0 = Math.min(x, x0);
      x1 = Math.max(x, x1);
      y0 = Math.min(y, y0);
      y1 = Math.max(y, y1);
      for (const next of [k - width, k + width, x > 0 ? k - 1 : -1, x < width - 1 ? k + 1 : -1])
        if (hot[next]) {
          hot[next] = 0;
          work.push(next);
        }
    }
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1;
    if (work.length < 6 || w > width * 0.15 || h > height * 0.2 || w / h < 0.45 || w / h > 2.2) continue;
    results.push({
      x: (x0 + 0.12 * w) / width,
      y: (y0 + 0.12 * h) / height,
      w: (0.76 * w) / width,
      h: (0.76 * h) / height,
      weight: work.length ** 2 / (w * h),
    });
  }
  return results.sort((a, b) => b.weight - a.weight).slice(0, 5);
}
// Synthetic input schedule only. It never inspects observations or supplies labels to classification.
export function pulse(ms: number, hz: number, duty: number) {
  return ((ms * hz) / 1000) % 1 < duty;
}
export function addNoise(frame: Frame, seed: number, amplitude: number) {
  let state = seed >>> 0;
  for (let i = 0; i < frame.data.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const delta = ((state >>> 24) / 127.5 - 1) * amplitude;
    for (let j = 0; j < 3; j++) frame.data[i + j] += delta;
  }
}
// Straight-on centered gauge with a red needle and an increasing clockwise scale.
export function gauge(frame: Frame, start: number, end: number, min: number, max: number) {
  if (end <= start || end - start >= 360 || max <= min) return null;
  const { width: w, height: h, data } = frame;
  let best = -1,
    angle = 0,
    second = 0;
  const scores = [];
  for (let deg = start; deg <= end; deg++) {
    const rad = (deg * Math.PI) / 180;
    let score = 0;
    for (let k = 15; k <= 39; k++) {
      const x = Math.floor(w * (0.5 + (Math.sin(rad) * k) / 100)),
        y = Math.floor(h * (0.5 - (Math.cos(rad) * k) / 100)),
        p = 4 * (y * w + x);
      if (data[p] - Math.max(data[p + 1], data[p + 2]) > 60) score++;
    }
    scores.push({ deg, score });
    if (score > best) {
      best = score;
      angle = deg;
    }
  }
  for (const x of scores) if (Math.abs(x.deg - angle) > 10) second = Math.max(second, x.score);
  if (best < 19 || second > best * 0.78) return null;
  // Fit the direction of the shaft, allowing the pivot to be slightly off-center.
  let sx = 0,
    sy = 0,
    xx = 0,
    yy = 0,
    xy = 0,
    mass = 0;
  const rad = (angle * Math.PI) / 180;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w - 0.5,
        v = 0.5 - (y + 0.5) / h,
        rr = u * u + v * v;
      if (rr < 0.02 || rr > 0.16 || u * Math.sin(rad) + v * Math.cos(rad) < 0.96 * Math.sqrt(rr))
        continue;
      const p = 4 * (y * w + x),
        weight = Math.max(0, data[p] - Math.max(data[p + 1], data[p + 2]) - 30);
      sx += u * weight;
      sy += v * weight;
      xx += u * u * weight;
      yy += v * v * weight;
      xy += u * v * weight;
      mass += weight;
    }
  if (!mass) return null;
  xx -= (sx * sx) / mass;
  yy -= (sy * sy) / mass;
  xy -= (sx * sy) / mass;
  if (xx + yy < 1e-9 || Math.hypot(2 * xy, yy - xx) < 0.55 * (xx + yy)) return null;
  const axis = (Math.atan2(2 * xy, yy - xx) * 90) / Math.PI;
  const refined = axis + 180 * Math.round((angle - axis) / 180);
  if (Math.abs(refined - angle) > 10 || refined < start - 2 || refined > end + 2) return null;
  angle = Math.min(end, Math.max(start, refined));
  return Number((min + ((angle - start) / (end - start)) * (max - min)).toFixed(2));
}
