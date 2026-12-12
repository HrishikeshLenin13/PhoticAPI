import type { Example, Sample } from "./types.js";

// A label-specific spatial envelope. Sample order and timestamps have no influence.
const names = [
  "red",
  "green",
  "blue",
  "upper left",
  "upper right",
  "lower left",
  "lower right",
  "contrast",
];
const measurements = (s: Sample) => [...s.rgb, ...s.cells, s.deviation];
const median = (values: number[]) => {
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid] + values[mid - 1]) / 2;
};
type Reference = { center: number[]; scale: number[]; examples: number };
export function references(examples: Example[]) {
  const classes = new Map<string, number[][][]>();
  for (const e of examples) {
    if (e.held || !e.samples.length) continue;
    const rows = classes.get(e.label) ?? [];
    rows.push(e.samples.map(measurements));
    classes.set(e.label, rows);
  }
  const result = new Map<string, Reference>();
  for (const [label, groups] of classes) {
    if (groups.length < 3) continue;
    // Give each example equal influence even when sampling rates differ.
    const center = names.map((_, i) => median(groups.map((rows) => median(rows.map((r) => r[i])))));
    const scale = center.map((v, i) =>
      Math.max(8, 1.4826 * median(groups.map((rows) => median(rows.map((r) => Math.abs(r[i] - v)))))),
    );
    result.set(label, { center, scale, examples: groups.length });
  }
  return result;
}
export function unusual(reference: Reference | undefined, sample: Sample) {
  if (!reference) return;
  let score = 0,
    index = 0;
  const v = measurements(sample);
  for (let i = 0; i < names.length; i++) {
    const delta = Math.abs(v[i] - reference.center[i]) / reference.scale[i];
    if (delta > score) {
      score = delta;
      index = i;
    }
  }
  if (score > 4)
    return { feature: names[index], score: Number(score.toFixed(2)), examples: reference.examples };
}
