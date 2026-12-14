import type { Sample, Match } from "./types.js";

// Fixed vocabulary for appearance review. Device semantics always remain with the operator.
export const colors = ["red", "green", "amber"] as const;
export type Color = (typeof colors)[number] | null;
export type Evidence = number[];
export type Reviewer = {
  centers: { color: Color; point: number[] }[];
  radius: number;
  margin: number;
  version: string;
};
export function features(s: Sample): Evidence {
  return [...s.rgb, ...s.cells, s.deviation].map((x) => Math.round(x * 10) / 10);
}
export function validEvidence(x: unknown): x is Evidence {
  return (
    Array.isArray(x) &&
    x.length === 8 &&
    x.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 255)
  );
}
export function instruction(x: Evidence) {
  if (!validEvidence(x)) throw Error("Expected bounded crop measurements");
  return (
    'Identify the visible indicator color. Return only JSON with key "state" and value "red", "green", "amber" or null for an unfamiliar, ambiguous, obscured or unlit lamp. Mean RGB, quadrant lumas TL TR BL BR, luma deviation (0-255): ' +
    JSON.stringify(x)
  );
}
export function point(x: Evidence) {
  const [r, g, b, ...rest] = x,
    scale = Math.max(r, g, b, 16);
  return [r / scale, g / scale, b / scale, scale / 510, ...rest.map((v) => v / 255)];
}
export function distance(a: number[], b: number[]) {
  return Math.sqrt(a.reduce((sum, x, i) => sum + (x - b[i]) ** 2, 0));
}
export function predict(m: Reviewer, x: Evidence): Color {
  if (!validEvidence(x) || Math.max(...x.slice(0, 3)) < 18) return null;
  const p = point(x),
    scores = new Map<Color, number>();
  for (const { color, point: v } of m.centers)
    scores.set(color, Math.min(scores.get(color) ?? Infinity, distance(p, v)));
  const [a, b] = [...scores].sort((a, b) => a[1] - b[1]);
  if (!a || !b || a[1] > m.radius || b[1] - a[1] < m.margin) return null;
  return a[0];
}
export function reviewable(primary: Match) {
  return (
    !primary.reliable &&
    primary.label === null &&
    ["Below similarity threshold", "Outside learned appearances", "Ambiguous match"].includes(
      primary.reason,
    )
  );
}
export function decide(primary: Match, secondary: Color): string | null {
  if (primary.reliable) return primary.label;
  if (!reviewable(primary) || !secondary || !colors.includes(secondary)) return null;
  return secondary;
}

// Reference lamp palette only. A reliable primary may survive an abstaining
// prototype if the crop is uniform and its hue remains close under scalar gain.
export function agreement(primary: Match, secondary: Color, x: Evidence): Color {
  if (!validEvidence(x)) return null;
  if (secondary && colors.includes(secondary))
    return primary.reliable
      ? primary.label === secondary
        ? secondary
        : null
      : reviewable(primary)
        ? secondary
        : null;
  if (!primary.reliable || secondary !== null) return null;
  const [r, g, b, ...cells] = x;
  const hi = Math.max(r, g, b),
    range = hi - Math.min(r, g, b);
  const deviation = cells.pop()!;
  if (
    range < 24 ||
    range < 0.45 * hi ||
    deviation > 0.12 * range ||
    Math.max(...cells) - Math.min(...cells) > 0.15 * range
  )
    return null;
  const hue = 60 * (hi === r ? (g - b) / range : hi === g ? 2 + (b - r) / range : 4 + (r - g) / range);
  const lamp =
    Math.abs(hue) <= 12
      ? "red"
      : Math.abs(hue - 36) <= 10
        ? "amber"
        : Math.abs(hue - 130) <= 20
          ? "green"
          : null;
  return primary.label === lamp ? lamp : null;
}
