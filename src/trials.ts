import type { Observation, Region, Source } from "./types.js";

type Answer = string | number | null;
type Row = {
  timestamp: string;
  rejected: boolean;
  elapsedMs: number;
  sampleMs: number;
  prediction: Answer;
  similarity: number | null;
  reason: string;
  analysisMs: number;
};
export type Trial = {
  source: Source;
  origin: string;
  category: string;
  calibration: Pick<
    Region,
    "x" | "y" | "w" | "h" | "scale" | "inverted" | "checkAppearance" | "cutoff" | "autoCutoff" | "digits"
  > & { trainingCount: number; confirmedStates: boolean };
  group: string;
  condition: string;
  region: string;
  mode: Region["mode"];
  unit: string;
  threshold: number;
  temporal: boolean;
  targetFps: number;
  expected: Answer;
  seconds: number;
  started: string;
  elapsedMs: number;
  interrupted: string | null;
  rows: Row[];
};
export function measure(event: Observation, elapsedMs: number, analysisMs: number): Row {
  return {
    timestamp: event.timestamp,
    rejected: !event.match.reliable,
    elapsedMs,
    sampleMs: event.sample_ms,
    prediction: event.match.reliable ? (event.reading ?? event.match.label) : null,
    similarity: event.match.similarity,
    reason: event.match.reason,
    analysisMs,
  };
}

function ratio(n: number, d: number) {
  return d ? n / d : null;
}
export function summarize(trials: Trial[]) {
  const complete = trials.filter((t) => !t.interrupted && t.rows.length);
  const numeric = trials[0]?.mode !== "color";
  const pairs = complete.flatMap((t) =>
    t.rows.map((row) => ({ actual: row.prediction, expected: t.expected, ms: row.analysisMs })),
  );
  const known = pairs.filter((p) => p.expected !== null);
  const unknown = pairs.length - known.length;
  const misses = known.filter((p) => p.actual === null).length;
  const accepted = pairs.filter((p) => p.actual !== null && p.expected === null).length;
  const correct = pairs.filter((p) => p.expected === p.actual).length;
  const timing = pairs.map((p) => p.ms).sort((a, b) => a - b);
  const errors = known.flatMap((p) =>
    typeof p.actual === "number" && typeof p.expected === "number"
      ? [Math.abs(p.actual - p.expected)]
      : [],
  );
  const classes = [...new Set(pairs.flatMap((p) => [p.expected, p.actual]))];
  const matrix = numeric ? null : classes.map(() => classes.map(() => 0));
  if (matrix) {
    const indices = new Map(classes.map((key, i) => [key, i]));
    for (const pair of pairs) matrix[indices.get(pair.expected)!][indices.get(pair.actual)!]++;
  }
  const perClass = matrix?.map((row, i) => {
    const tp = row[i],
      support = row.reduce((a, b) => a + b, 0),
      predicted = matrix.reduce((a, b) => a + b[i], 0);
    return {
      label: classes[i],
      support,
      predicted,
      precision: ratio(tp, predicted),
      recall: ratio(tp, support),
      f1: (2 * tp) / (predicted + support),
    };
  });
  return {
    intervals: complete.length,
    excluded: trials.length - complete.length,
    frames: pairs.length,
    framesPerSecond: ratio(
      1000 * pairs.length,
      complete.reduce((a, b) => a + b.elapsedMs, 0),
    ),
    p95RegionAnalysisMs: timing[Math.ceil(timing.length * 0.95) - 1] ?? null,
    known: known.length,
    missedKnown: misses,
    unknown,
    falseAccepts: accepted,
    unknownRejection: ratio(unknown - accepted, unknown),
    ...(numeric
      ? {
          readable: errors.length,
          unreadable: misses,
          exactMatches: errors.filter((error) => error === 0).length,
          exactRate: ratio(errors.filter((error) => error === 0).length, known.length),
          meanAbsoluteError: ratio(
            errors.reduce((a, b) => a + b, 0),
            errors.length,
          ),
          unit: trials[0]?.unit,
        }
      : {
          correct,
          accuracy: ratio(correct, pairs.length),
          classes,
          matrix,
          perClass,
          macroF1: perClass
            ? ratio(
                perClass.reduce((a, b) => a + b.f1, 0),
                perClass.length,
              )
            : null,
        }),
  };
}
export function report(trials: Trial[]) {
  return {
    format: "statelens-benchmark-v1",
    created: new Date().toISOString(),
    scope:
      "User-labeled intervals. Camera input may be virtual. No hardware verification. Frame counts are correlated. Interrupted intervals excluded. No transition or end-to-end latency claims.",
    definitions:
      "Null denotes unknown or unreadable. Matrix rows are truth, columns predictions. Macro F1 includes all represented classes. Numeric exact rate includes unreadable known frames in its denominator. Numeric MAE uses readable known frames only. Timestamps use UTC, sampleMs is the media or capture clock. Analysis time covers one region from crop to prediction, excluding camera, registration and UI.",
    summary: summarize(trials),
    trials: trials.map((t) => ({ ...t, summary: summarize([t]) })),
  };
}
