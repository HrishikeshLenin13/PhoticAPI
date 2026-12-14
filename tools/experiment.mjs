import { mkdir, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { metrics } from "./score.mjs";
import {
  compact,
  digest,
  lines,
  partition,
  training,
  instruments,
  conditions,
  counts,
} from "./optical-data.mjs";
import { colors, point, distance, predict, decide, reviewable } from "../dist/src/adaptive.js";
import { primaryFor } from "./optical-data.mjs";

export function fit(rows) {
  if (rows.some((r) => !r.group.startsWith("train-"))) throw Error("Non-training group");
  // Farthest-first initialization, then Lloyd updates separately for each target.
  return [...colors, null].flatMap((color) => {
    const points = rows.filter((r) => r.expected === color).map((r) => point(r.x));
    const centers = points.slice(0, 1);
    for (let i = 1; i < 12; i++) {
      const errors = points.map((p) => Math.min(...centers.map((c) => distance(p, c))));
      centers.push(points[errors.indexOf(Math.max(...errors))]);
    }
    for (let i = 0; i < 16; i++) {
      const bins = centers.map(() => []);
      for (const p of points) {
        const d = centers.map((c) => distance(c, p));
        bins[d.indexOf(Math.min(...d))].push(p);
      }
      bins.forEach((bin, k) => {
        if (bin.length)
          centers[k] = centers[k].map((_, j) => bin.reduce((s, p) => s + p[j], 0) / bin.length);
      });
    }
    return centers.map((p) => ({ color, point: p.map((n) => +n.toFixed(6)) }));
  });
}
const unknowns = (rows) => rows.filter((r) => r.expected === null);
function rate(rows, f) {
  return rows.length ? rows.filter(f).length / rows.length : null;
}
export function score(name, rows, fn) {
  const trials = rows.map((row) => {
    const start = performance.now(),
      predicted = fn(row),
      ms = performance.now() - start;
    return { condition: row.condition, expected: row.expected, predicted, ms };
  });
  const known = trials.filter((r) => r.expected !== null);
  const correct = (r) => r.predicted === r.expected;
  return {
    name,
    ...metrics(trials),
    coverage: rate(trials, (r) => r.predicted !== null),
    abstention: rate(trials, (r) => r.predicted === null),
    falsePositiveRate: rate(unknowns(trials), (r) => r.predicted !== null),
    falseNegativeRate: rate(known, (r) => r.predicted === null),
    wrongColorRate: rate(known, (r) => r.predicted !== null && !correct(r)),
    dim: rate(
      trials.filter((r) => r.condition.includes("dim")),
      correct,
    ),
    byCondition: Object.fromEntries(
      conditions.map((c) => [
        c,
        rate(
          trials.filter((r) => r.condition === c),
          correct,
        ),
      ]),
    ),
  };
}
function hybrid(m, r) {
  return decide(r.primary, reviewable(r.primary) ? predict(m, r.x) : null);
}
function tune(centers, val) {
  const baseline = score("primary", val, (r) => r.primary.label);
  const candidates = [];
  for (const radius of [0.12, 0.2, 0.32, 0.5])
    for (const margin of [0.02, 0.05, 0.1, 0.15]) {
      const m = { centers, radius, margin };
      const { accuracy, macroF1, falsePositiveRate } = score("candidate", val, (r) => hybrid(m, r));
      candidates.push({ radius, margin, accuracy, macroF1, falsePositiveRate });
    }
  // No extra false accepts allowed on validation. Ties prefer greater separation.
  const best = candidates
    .filter((c) => c.falsePositiveRate <= baseline.falsePositiveRate)
    .sort((a, b) => b.macroF1 - a.macroF1 || b.margin - a.margin)[0];
  const model = { centers, radius: best?.radius ?? 0, margin: best?.margin ?? 1 };
  return {
    model: { ...model, version: "Lamp prototypes · " + digest(JSON.stringify(model)).slice(0, 12) },
    baseline,
    candidates,
    best,
  };
}
export function splitCheck(sets) {
  const measurements = new Set(),
    groups = new Set(),
    pixels = new Set();
  for (const rows of sets) {
    const local = new Set();
    for (const row of rows) {
      const x = JSON.stringify(row.x),
        hash = digest(row.frame.data);
      if (groups.has(row.group) || measurements.has(x) || pixels.has(hash))
        throw Error("Duplicate measurement, image or source across splits");
      local.add(row.group);
      measurements.add(x);
      pixels.add(hash);
    }
    for (const group of local) groups.add(group);
  }
}
function evaluate(rows, model) {
  const primary = (r) => primaryFor(r.sample);
  const fixed = (r) => {
    // Untuned rule using the strongest channels only.
    const [red, g, b] = r.x;
    if (Math.max(red, g, b) < 20) return null;
    if (g > 1.6 * Math.max(red, b)) return "green";
    if (red > 2 * Math.max(g, b)) return "red";
    return red > g && g > 2 * b ? "amber" : null;
  };
  return [
    score("Channel rule", rows, fixed),
    score("Photic Engine", rows, (r) => primary(r).label),
    score("Local prototypes", rows, (r) => predict(model, r.x)),
    score("Hybrid review", rows, (r) => hybrid(model, { x: r.x, primary: primary(r) })),
  ];
}
export async function experiment(dir, mode) {
  if (!["prepare", "audit", "final"].includes(mode)) throw Error("Choose prepare, audit or final");
  if (mode === "final" && process.env.PHOTIC_FROZEN_PAIR !== "approved")
    throw Error("Reserve final for the frozen base/checkpoint pair");
  await mkdir(dir, { recursive: true });
  const save = (path, data) => writeFile(join(dir, path), data, { flag: "wx", mode: 0o600 });
  const train = partition("train"),
    validation = partition("validation");
  splitCheck([train, validation]);
  const text = lines(training(train)),
    hash = digest(text);
  const auxiliary = async (split, rows) => {
    const groups = [...new Set(rows.map((r) => r.group))];
    const aux = groups.flatMap(instruments);
    await save(split + "-instruments.jsonl", lines(aux));
    await save(
      split + "-images.jsonl",
      lines(
        rows.map((r) => ({
          group: r.group,
          condition: r.condition,
          rgba: Buffer.from(r.frame.data).toString("base64"),
        })),
      ),
    );
    return ["blink Hz", "digit", "dial degrees"].map((kind, i) => {
      const a = aux.filter((x) => x.kind === kind),
        read = a.filter((x) => x.value !== null),
        tolerance = [0.2, 0, 2][i];
      return {
        kind,
        count: a.length,
        read: read.length,
        tolerance,
        correct: a.filter((x) => x.value !== null && Math.abs(x.value - x.truth) <= tolerance).length,
        mae: read.length
          ? read.reduce((s, x) => s + Math.abs(x.value - x.truth), 0) / read.length
          : null,
      };
    });
  };
  if (mode === "prepare") {
    const plan = tune(fit(train), validation);
    await save("train.jsonl", text);
    await save("train-manifest.jsonl", lines(train.map(compact)));
    await save("validation.jsonl", lines(validation.map(compact)));
    const record = {
      ...plan,
      trainSha256: hash,
      validationSha256: digest(lines(validation.map(compact))),
      trainingAux: await auxiliary("train", train),
      validationAux: await auxiliary("validation", validation),
    };
    await save("plan.json", JSON.stringify(record, null, 2) + "\n");
    console.log(
      hash,
      plan.model.version,
      plan.baseline.accuracy,
      plan.baseline.falsePositiveRate,
      plan.best,
    );
    return;
  }
  const plan = JSON.parse(await readFile(join(dir, "plan.json"), "utf8"));
  if (
    plan.trainSha256 !== hash ||
    plan.validationSha256 !== digest(lines(validation.map(compact))) ||
    JSON.stringify(plan.model) !== JSON.stringify(tune(fit(train), validation).model)
  )
    throw Error("Model or source drift");
  const rows = partition(mode);
  splitCheck([train, validation, ...(mode === "final" ? [partition("audit")] : []), rows]);
  const inputs = lines(rows.map(compact));
  await save(mode + ".jsonl", inputs);
  const results = evaluate(rows, plan.model);
  const review = rows.filter((r) => reviewable(r.primary));
  const cases = [
    "dim",
    "very dim",
    "glare",
    "mixed",
    "unfamiliar",
    "unlit",
    "overexposure",
    "obstructed",
    "noise",
    "reflection",
    "background",
    "steady",
  ]
    .map((c) => review.find((r) => r.condition === c) ?? rows.find((r) => r.condition === c))
    .map(compact);
  const report = {
    split: mode,
    source: "synthetic",
    training: train.length,
    validation: validation.length,
    groups: counts[mode],
    trainSha256: hash,
    inputSha256: digest(inputs),
    version: plan.model.version,
    results,
    cases,
    auxiliary: await auxiliary(mode, rows),
    eligible: review.length,
    recovered: review.filter((r) => r.expected !== null && hybrid(plan.model, r) === r.expected).length,
    addedErrors: review.filter(
      (r) => hybrid(plan.model, r) !== null && hybrid(plan.model, r) !== r.expected,
    ).length,
    credits: 0,
  };
  await save(mode + ".json", JSON.stringify(report, null, 2) + "\n");
  console.table(
    results.map(({ name, accuracy, dim, macroF1, falsePositiveRate, coverage }) => ({
      name,
      accuracy,
      dim,
      macroF1,
      falsePositiveRate,
      coverage,
    })),
  );
  console.log(report.auxiliary, report.eligible, report.recovered, report.addedErrors);
}
if (import.meta.main) await experiment(process.argv[3] ?? "datasets/adaptive", process.argv[2]);
