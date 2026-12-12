// Reuse the identical independent generator for two compiled checkouts.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { metrics } from "./score.mjs";
import { resolve } from "node:path";
const release = process.argv[4] === "--phase4";
const old = process.argv[2];
if (!old || resolve(old) === process.cwd()) throw Error("Supply a separate, built baseline checkout");
const seeds = [916247, 20261215, 78243];
function run(root) {
  const runs = seeds.map((seed) =>
    JSON.parse(
      execFileSync(process.execPath, ["tools/stress.mjs", String(seed)], {
        env: { ...process.env, BENCH_ROOT: root },
        encoding: "utf8",
      }),
    ),
  );
  const all = [];
  for (const {
    classification: { classes, matrix },
  } of runs) {
    matrix.forEach((row, i) => {
      row.forEach((n, j) => {
        for (let k = 0; k < n; k++) all.push({ expected: classes[i], predicted: classes[j] });
      });
    });
  }
  const classification = metrics(all);
  for (const k of ["precision", "recall"])
    classification["macro" + k[0].toUpperCase() + k.slice(1)] =
      classification.perClass.reduce((a, b) => a + b[k], 0) / classification.perClass.length;
  const sum = (fn) => runs.reduce((total, x) => total + fn(x), 0);
  const total = (key, keys) => Object.fromEntries(keys.map((k) => [k, sum((run) => run[key][k])]));
  const dials = total("dials", ["total", "withinOneUnit", "abstained"]);
  dials.maeReadable =
    sum((r) => r.dials.maeReadable * (r.dials.total - r.dials.abstained)) /
    (dials.total - dials.abstained);
  const groups = Object.fromEntries(
    Object.keys(runs[0].groups).map((name) => [
      name,
      { count: sum((r) => r.groups[name].count), correct: sum((r) => r.groups[name].correct) },
    ]),
  );
  const automation = total("automation", [
    "eligibleRed",
    "firedPerRule",
    "falsePerRule",
    "simulatedMs",
    "skippedIntervals",
  ]);
  automation.falsePerSimulatedMinute = automation.falsePerRule / (automation.simulatedMs / 60000);
  return {
    classification,
    groups,
    simultaneous: total("simultaneous", ["groups", "allFour"]),
    similar: total("similar", ["count", "ambiguousRejected"]),
    digits: total("digits", ["total", "correct", "wrong", "abstained"]),
    dials,
    shifts: total("shifts", ["total", "withinOnePixel", "abstained"]),
    automation,
    runs,
  };
}
const report = {
  source: "synthetic",
  node: process.version,
  seeds,
  developmentSeed: 3107,
  scope:
    "Pooled confusion matrices include null. Timing percentiles per seed only. Identical generated inputs. Two independent identical log rules. No physical or transition results.",
  [release ? "phase3" : "phase2"]: run(old),
  [release ? "phase4" : "phase3"]: run("."),
};
writeFileSync(
  process.argv[3] ?? (release ? "docs/RECOVERY.json" : "docs/STRESS.json"),
  JSON.stringify(report, null, 2) + "\n",
);
for (const { classification: c, runs, ...rest } of release
  ? [report.phase3, report.phase4]
  : [report.phase2, report.phase3])
  console.log(
    c.accuracy,
    c.macroPrecision,
    c.macroRecall,
    c.macroF1,
    c.unknownRejection,
    runs.map((x) => x.classification.p95Ms),
    rest,
  );
