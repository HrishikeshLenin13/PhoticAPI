import { test } from "node:test";
import assert from "node:assert/strict";
import { audit } from "../tools/timing-audit.mjs";
import { agreement, predict } from "../dist/src/adaptive.js";
import { report, model } from "../dist/src/weights.js";
test("agreement flags the mixed false accept without changing the primary", () => {
  const { primary, x } = report.cases.at(-1);
  assert.equal(agreement(primary, predict(model, x), x), null);
  assert.equal(primary.label, "amber");
  assert.equal(agreement(primary, "green", x), null);
  assert.equal(agreement(primary, null, [230, 155, 30, 160, 160, 160, 160, 2]), "amber");
  assert.equal(agreement(primary, null, []), null);
});
test("classifier phase and alias diagnostics cover every trial and preserve transition boundaries", () => {
  const { trials, transitions: t } = audit();
  assert.equal(trials.length, 12);
  for (const trial of trials) {
    if (trial.hz === 18) {
      // At 20 fps the generated samples alias. Do not mistake this for 18 Hz detection.
      assert.equal(trial.estimate, 2);
      continue;
    }
    assert.equal(trial.correct, true, JSON.stringify(trial));
    if (trial.hz === 2 && trial.mode === "regular") assert.equal(trial.similarity, 1);
  }
  assert.equal(trials[9].label, null);
  for (const trial of trials) assert.ok(trial.similarity === null || Number.isFinite(trial.similarity));
  assert.deepEqual(t.clean, [{ previous: "A", current: "B", at: 500 }]);
  assert.deepEqual(t.duplicate, t.clean);
  assert.deepEqual(
    t.interrupted.map((e) => e.current),
    [null, "B"],
  );
  assert.deepEqual(t.reset, []);
  assert.deepEqual(t.spike, []);
});
