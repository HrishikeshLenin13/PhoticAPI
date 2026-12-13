import { test } from "node:test";
import assert from "node:assert/strict";
import { sample, train, classify } from "../dist/src/optics.js";
function patch(rgb) {
  const data = new Uint8ClampedArray(16 * 16 * 4);
  for (let i = 0; i < data.length; i += 4) data.set([...rgb, 255], i);
  return sample({ width: 16, height: 16, data }, 1);
}
const example = (rgb, label = "run") => ({ label, samples: [patch(rgb)] });
test("new hues can be close in raw distance, while neutral offsets retain the color direction", () => {
  const model = train([example([125, 60, 60])]);
  assert.match(classify(model, patch([125, 105, 60]), 0.85).reason, /color direction/);
  assert.equal(classify(model, patch([140, 75, 75]), 0.85).label, "run");
  assert.equal(classify(train([example([105, 105, 105])]), patch([114, 107, 101]), 0.85).label, "run");
  assert.equal(
    classify(train([example([125, 60, 60]), example([125, 105, 60])]), patch([125, 105, 60]), 0.85)
      .label,
    "run",
  );
});
test("stronger gain requires near-uniform light, a unique label and sufficient raw agreement", () => {
  const ref = example([200, 59, 20]),
    model = train([ref]);
  const dim = patch([116, 34, 12]);
  assert.equal(classify(model, dim, 0.85).label, "run");
  assert.equal(classify(model, dim, 0.99).label, null);
  assert.equal(classify(train([ref, example([193, 57, 18], "wait")]), dim, 0.85).label, null);
  assert.equal(classify(model, { ...dim, contrast: 0.55 }, 0.85).label, null);
  assert.equal(classify(model, patch([80, 23, 8]), 0.85).label, null);
  assert.equal(classify(model, dim, 0.85, null).label, null);
});
