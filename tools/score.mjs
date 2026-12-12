import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { classify, train } from "../dist/src/optics.js";
import { extractTemporal, temporalEnabled } from "../dist/personal/temporal.js";
import { instruction, partitions, negatives } from "./dataset.mjs";

export function metrics(cases) {
  if (!cases.length) throw Error("No cases");
  const classes = [...new Set(cases.flatMap((x) => [x.expected, x.predicted]))];
  const matrix = classes.map(() => classes.map(() => 0));
  for (const x of cases) matrix[classes.indexOf(x.expected)][classes.indexOf(x.predicted)]++;
  const perClass = classes.map((label, i) => {
    const tp = matrix[i][i],
      total = matrix[i].reduce((a, b) => a + b, 0),
      called = matrix.reduce((n, row) => n + row[i], 0);
    return {
      label,
      total,
      precision: called ? tp / called : 0,
      recall: total ? tp / total : 0,
      f1: (2 * tp) / (total + called),
    };
  });
  const supported = perClass.filter((x) => x.total > 0);
  const unknown = perClass.find((row) => row.label === null);
  const timing = cases
    .map((x) => x.ms)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  return {
    count: cases.length,
    accuracy: cases.filter((x) => x.predicted === x.expected).length / cases.length,
    classes,
    matrix,
    perClass,
    macroF1: supported.reduce((n, x) => n + x.f1, 0) / supported.length,
    unknownRejection: unknown?.total ? unknown.recall : null,
    p50Ms: timing.length ? timing[Math.floor(timing.length * 0.5)] : null,
    p95Ms: timing.length ? timing[Math.ceil(timing.length * 0.95) - 1] : null,
  };
}
export function eventMetrics({ hits, extras, misses, minutes, latencyMs = [], readingErrors = [] }) {
  if (
    ![hits, extras, misses].every((x) => Number.isSafeInteger(x) && x >= 0) ||
    !Number.isFinite(minutes) ||
    minutes <= 0 ||
    !latencyMs.every(Number.isFinite) ||
    !readingErrors.every(Number.isFinite)
  )
    throw Error("Invalid adjudicated counts");
  const mean = (values) => (values.length ? values.reduce((n, v) => n + v, 0) / values.length : null);
  return {
    falseEventsPerMinute: extras / minutes,
    missRate: hits + misses ? misses / (hits + misses) : null,
    meanLatencyMs: mean(latencyMs),
    meanAbsoluteReadingError: mean(readingErrors.map(Math.abs)),
  };
}
// The participant supplies every split, trial, time index and target, including null for unknown.
export async function compare(profile, plan, infer) {
  const { mapping, splits } = partitions(plan.manifest);
  if (!["validation", "test"].includes(plan.partition)) throw Error("Select a held-out partition");
  const region = profile.regions.find((x) => x.id === plan.region);
  if (region?.mode !== "color") throw Error("Select one visual region");
  const partition = (e) => {
    const key = mapping.get(e.recording);
    if (!key) throw Error("Unassigned recording");
    return splits.get(key);
  };
  const unknowns = negatives(plan.manifest, region);
  const sources = new Set(region.examples.map((e) => e.source));
  if (sources.has("synthetic") && sources.size > 1) throw Error("Use a separate profile for fixtures");
  const examples = region.examples.filter((e) => partition(e) === "train" && !unknowns.has(e.id));
  if (examples.some((x) => x.held)) throw Error("Held-out example in training");
  if (!examples.length) throw Error("No training sessions");
  const useTiming = profile.timing === true;
  if (useTiming && !temporalEnabled) throw Error("Profile requires the participant timing module");
  const model = train(examples, useTiming, region.checkAppearance);
  const baseline = [],
    candidate = [],
    labels = new Set(examples.map((x) => x.label));
  const seen = new Set();
  if (!plan.trials.length) throw Error("No trials supplied");
  for (const trial of plan.trials) {
    const key = JSON.stringify([trial.example, trial.frame]);
    if (seen.has(key)) throw Error("Duplicate trial");
    seen.add(key);
    const example = region.examples.find((x) => x.id === trial.example);
    if (
      !example ||
      (trial.condition !== undefined &&
        (typeof trial.condition !== "string" || trial.condition.length > 100)) ||
      partition(example) !== plan.partition ||
      !Number.isInteger(trial.frame) ||
      !example.samples[trial.frame] ||
      !(trial.expected === null || labels.has(trial.expected))
    )
      throw Error("Invalid held-out trial");
    const frame = example.samples[trial.frame];
    const samples = example.samples.slice(0, trial.frame + 1).filter((s) => s.t >= frame.t - 3000);
    const start = performance.now();
    const prediction = classify(
      model,
      frame,
      profile.threshold,
      useTiming ? (extractTemporal(samples) ?? null) : undefined,
    );
    const row = {
      expected: trial.expected,
      condition: trial.condition ?? "unspecified",
      id: trial.example,
      frame: trial.frame,
    };
    baseline.push({ ...row, predicted: prediction.label, ms: performance.now() - start });
    if (infer) {
      const prompt = instruction({ ...example, samples }, useTiming);
      const tick = performance.now();
      const value = await infer(prompt);
      if (value !== null && !labels.has(value)) throw Error("Out-of-vocabulary model output");
      candidate.push({ ...row, predicted: value, ms: performance.now() - tick });
    }
  }
  const report = (cases) => ({
    overall: metrics(cases),
    byCondition: [...new Set(cases.map((x) => x.condition))].map((condition) => ({
      condition,
      ...metrics(cases.filter((x) => x.condition === condition)),
    })),
    cases,
  });
  return {
    partition: plan.partition,
    sources: [...sources],
    temporalEnabled: useTiming,
    checkAppearance: !!region.checkAppearance && !useTiming,
    threshold: profile.threshold,
    region: region.id,
    inputSha256: createHash("sha256")
      .update(JSON.stringify([profile, plan]))
      .digest("hex"),
    macroDefinition:
      "Mean F1 over classes with nonzero ground truth support, including null when tested",
    baseline: report(baseline),
    candidate: infer ? report(candidate) : null,
    events: plan.adjudication ? eventMetrics(plan.adjudication) : null,
  };
}
export function localModel(port, model) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !model)
    throw Error("Supply a local model name and port");
  return async (prompt) => {
    const res = await fetch("http://127.0.0.1:" + port + "/v1/chat/completions", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(120000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        max_tokens: 80,
      }),
    });
    if (!res.ok) throw Error("Local model server status " + res.status);
    const obj = JSON.parse((await res.json()).choices[0].message.content);
    if (
      !Object.hasOwn(obj, "state") ||
      Object.keys(obj).length !== 1 ||
      !(obj.state === null || typeof obj.state === "string")
    )
      throw Error("Invalid structured model output");
    return obj.state;
  };
}
if (import.meta.main) {
  const [profile, plan, dest, port, model] = process.argv.slice(2);
  if (!dest) throw Error("Expected profile.json plan.json output.json [localPort modelName]");
  const read = async (path) => JSON.parse(await readFile(path, "utf8"));
  const report = await compare(
    await read(profile),
    await read(plan),
    port ? localModel(Number(port), model) : undefined,
  );
  if (port) report.candidateModel = model;
  await writeFile(dest, JSON.stringify(report, null, 2), { flag: "wx", mode: 0o600 });
  console.log(report.partition, report.baseline.overall.count, "trials. Output saved locally.");
}
