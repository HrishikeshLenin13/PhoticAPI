import { groupRows, primaryFor, instruments, digest } from "./optical-data.mjs";
import { model } from "../dist/src/weights.js";
import { predict, agreement, decide, reviewable } from "../dist/src/adaptive.js";
import { metrics } from "./score.mjs";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const keys = new Set();
for (const split of [
  "development",
  "validation",
  ...(process.argv.includes("--evaluate") ? ["evaluation"] : []),
]) {
  const groups = Array.from(
    { length: split === "evaluation" ? 100 : 30 },
    (_, i) => "release2-" + split + "-" + i,
  );
  const rows = groups.flatMap(groupRows);
  for (const r of rows) {
    for (const k of [digest(r.frame.data), JSON.stringify(r.x)]) {
      assert(!keys.has(k));
      keys.add(k);
    }
  }
  const methods = {};
  for (const method of ["primary", "prototype", "hybrid", "agreement"]) {
    const results = rows.map(({ expected, x, sample, condition }) => {
      const start = performance.now();
      const p = method === "prototype" ? null : primaryFor(sample);
      const predicted =
        method === "primary"
          ? p.label
          : method === "prototype"
            ? predict(model, x)
            : method === "hybrid"
              ? decide(p, reviewable(p) ? predict(model, x) : null)
              : agreement(p, predict(model, x), x);
      return { expected, predicted, condition, ms: performance.now() - start };
    });
    const errors = results.filter((r) => r.expected !== r.predicted);
    const dim = results.filter((r) => r.condition.includes("dim"));
    const out = {
      ...metrics(results),
      p99Ms: results.map((r) => r.ms).sort((a, b) => a - b)[Math.ceil(0.99 * rows.length) - 1],
      correct: rows.length - errors.length,
      dim: [dim.filter((r) => r.expected === r.predicted).length, dim.length],
      falseAccepts: errors.filter((r) => r.expected === null).length,
      falseRejects: errors.filter((r) => r.predicted === null).length,
      errors: Object.fromEntries(
        [...new Set(errors.map((r) => r.condition))].map((k) => [
          k,
          errors.filter((r) => r.condition === k).length,
        ]),
      ),
    };
    methods[method] = out;
    console.log(split, method, out.correct, out.dim, out.falseAccepts, out.falseRejects, out.errors);
  }
  const auxiliary = Object.fromEntries(
    Object.entries(Object.groupBy(groups.flatMap(instruments), (r) => r.kind)).map(([k, rs]) => {
      const valid = rs.filter((r) => Number.isFinite(r.value));
      return [
        k,
        {
          total: rs.length,
          read: valid.length,
          mae: valid.length
            ? valid.reduce((s, r) => s + Math.abs(r.truth - r.value), 0) / valid.length
            : null,
        },
      ];
    }),
  );
  const report = {
    split,
    groups: groups.length,
    synthetic: true,
    inputs: digest(JSON.stringify(rows.map((r) => [r.group, r.expected, r.x]))),
    methods,
    auxiliary,
  };
  writeFileSync("docs/FINAL-" + split + ".json", JSON.stringify(report, null, 2) + "\n");
}
