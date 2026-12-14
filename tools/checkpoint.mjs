// Paired, offline comparison. Use the original model and the exported checkpoint
// in separate reviewed local runtimes or under distinct served model IDs.
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { configured, verify } from "../dist/backend/checkpoint.js";
import { decide } from "../dist/src/adaptive.js";
import { metrics } from "./score.mjs";
import { compact, lines, digest, partition as synthetic } from "./optical-data.mjs";

function summary(cases) {
  const unknown = cases.filter((c) => c.expected === null);
  const known = cases.filter((c) => c.expected !== null);
  const dim = cases.filter((c) => c.condition.includes("dim"));
  const share = (rows, predicate) => (rows.length ? rows.filter(predicate).length / rows.length : null);
  return {
    ...metrics(cases),
    coverage: share(cases, (c) => c.predicted !== null),
    abstention: share(cases, (c) => c.predicted === null),
    falsePositiveRate: share(unknown, (c) => c.predicted !== null),
    falseNegativeRate: share(known, (c) => c.predicted === null),
    wrongColorRate: share(known, (c) => c.predicted !== null && c.predicted !== c.expected),
    dimAccuracy: share(dim, (c) => c.expected === c.predicted),
  };
}

function models(partition, env) {
  const trained = configured(env),
    base = configured(env, true);
  if (!trained || !base || trained.model === base.model)
    throw Error("Configure two reviewed loopback runtimes with distinct model IDs");
  if (!["validation", "audit", "final"].includes(partition))
    throw Error("Select validation, audit or final");
  if (partition === "final" && env.PHOTIC_FROZEN_RUN !== trained.run)
    throw Error("Freeze both model versions and the policy before confirming PHOTIC_FROZEN_RUN");
  return { trained, base };
}

export async function paired(raw, partition, env = process.env) {
  const { trained, base } = models(partition, env);
  // Rebuild the named split to reject cherry-picked subsets, reordered or
  // duplicated rows, edited targets and cross-split files before any inference.
  const rows = synthetic(partition).map(compact);
  const inputSha256 = digest(raw);
  if (inputSha256 !== digest(lines(rows)))
    throw Error("Input must match the complete generated partition");
  const cases = [];
  for (const { group, condition, x, expected, primary } of rows) {
    const a = await verify(base, x);
    const b = await verify(trained, x);
    cases.push({
      group,
      condition,
      x,
      expected,
      primary,
      base: { state: a.state, ms: a.ms },
      trained: { state: b.state, ms: b.ms },
      hybrid: decide(primary, b.state),
    });
  }
  const score = (name) =>
    summary(
      cases.map((c) => ({
        expected: c.expected,
        condition: c.condition,
        predicted: name === "primary" ? c.primary.label : name === "hybrid" ? c.hybrid : c[name].state,
        ms: c[name]?.ms,
      })),
    );
  return {
    schema: "photic.paired.1",
    partition,
    inputSha256,
    source: "synthetic",
    model: trained.model,
    run: trained.run,
    baseModel: base.model,
    primary: score("primary"),
    base: score("base"),
    trained: score("trained"),
    hybrid: score("hybrid"),
    cases,
  };
}

if (import.meta.main) {
  const [input, out] = process.argv.slice(2);
  if (!input?.endsWith(".jsonl") || !out?.endsWith(".json"))
    throw Error(
      "Expected validation.jsonl, audit.jsonl or approved final.jsonl, then a fresh output.json",
    );
  const split = basename(input, ".jsonl");
  models(split, process.env); // Validate consent before reading any held-out data.
  const report = await paired(await readFile(input), split);
  await writeFile(out, JSON.stringify(report, null, 2), { flag: "wx", mode: 0o600 });
  console.log(report.partition, report.cases.length, "paired cases · SHA-256", report.inputSha256);
}
