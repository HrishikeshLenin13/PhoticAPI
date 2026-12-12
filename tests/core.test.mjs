import { test } from "node:test";
import assert from "node:assert/strict";
import { sample, train, classify, unknown } from "../dist/src/optics.js";
import { device, region, constrain, eventFor, append, fires, csv, schema } from "../dist/src/model.js";
import { readDigits, segments } from "../dist/src/digits.js";
const frame = (r, g, b) => ({
  width: 2,
  height: 2,
  data: new Uint8ClampedArray(Array(4).fill([r, g, b, 255]).flat()),
});
const red = sample(frame(255, 0, 0), 0),
  blue = sample(frame(0, 0, 255), 102.4);
test("spatial features, normalized bounds and timestamps", () => {
  assert.deepEqual(red.rgb, [255, 0, 0]);
  assert.deepEqual(red.hsv, [0, 1, 1]);
  assert.equal(red.mean, 54);
  assert.equal(red.median, 54);
  assert.equal(red.deviation, 0);
  assert.equal(blue.t, 102.4);
  assert.deepEqual(blue.cells, [18, 18, 18, 18]);
  assert.equal(sample(frame(255, 255, 255), 1).bright, 1);
  const a = region("test", -0.1, 0.85, 0.6, 1.5);
  constrain(a);
  assert.deepEqual([a.x, a.y, a.w, a.h], [0, 0, 0.6, 1]);
  assert.throws(() => sample(frame(1, 2, 3), NaN));
  assert.throws(() => sample({ width: 1, height: 1, data: [] }, 0));
});
test("independent examples classify and reject ambiguous, unseen and empty cases", () => {
  const a = { label: "Red", samples: [red, red] },
    b = { label: "Blue", samples: [blue] };
  const model = train([a, b]);
  assert.equal(classify(model, red, 0.85).label, "Red");
  assert.equal(classify(model, sample(frame(0, 255, 0), 45), 0.85).label, null);
  assert.equal(classify(train([a, { ...a, label: "Other" }]), red, 0.85).reason, "Ambiguous match");
  assert.equal(classify([], blue, 0.85).reliable, false);
});
test("event contract transports a supplied decision without inferring it", () => {
  const d = device("Synthetic", "test"),
    r = region("LED");
  const e = eventFor(d, r, "synthetic", unknown("Covered"), red, null);
  assert.equal(e.event_type, "signal.observed");
  assert.equal(e.current_state, undefined);
  assert.ok(schema.required.every((k) => k in e));
  assert.ok(Number.isFinite(Date.parse(e.timestamp)));
  const decision = { previous: "Ready", current: "Warning", at: 41 };
  const change = eventFor(d, r, "synthetic", unknown("fixture"), blue, null, decision);
  assert.equal(change.current_state, "Warning");
  assert.equal(change.sample_ms, 41);
  for (let i = 0; i < 2010; i++) append(d, e);
  assert.equal(d.events.length, 2000);
});
test("safe CSV strings preserve numeric negatives", () => {
  const e = eventFor(device("a", "b"), region("=SUM(1,2)"), "replay", unknown('a"b'), blue, -3);
  assert.match(csv([e]), /"'=SUM\(1,2\)"/);
  assert.match(csv([e]), /"a""b"/);
  assert.match(csv([e]), /"-3"/);
});
test("rule conditions, cooldown, disabled rules, source loss and region isolation", () => {
  const e = eventFor(device("a", "b"), region("LED"), "synthetic", unknown("Unknown"), blue, null);
  const rule = { enabled: true, trigger: "unknown", region: e.region_id, last: 10000, cooldown: 2 };
  assert.ok(fires(rule, e, 12000));
  assert.ok(!fires(rule, e, 11999));
  assert.ok(!fires({ ...rule, region: "else" }, e, 13000));
  assert.ok(!fires({ ...rule, enabled: false }, e, 13000));
  assert.ok(fires({ ...rule, trigger: "above", target: "10" }, { ...e, reading: 11 }, 13000));
  assert.ok(fires({ ...rule, trigger: "lost" }, { ...e, event_type: "source.lost" }, 13000));
  for (const trigger of ["entered", "exited", "changed"])
    assert.ok(
      fires(
        { ...rule, trigger, target: "X" },
        { ...e, event_type: "state.changed", current_state: "X", previous_state: "X" },
        13000,
      ),
    );
});
function digits(cells) {
  const width = cells.length * 40,
    height = 60,
    data = new Uint8ClampedArray(width * height * 4);
  cells.forEach((lit, i) => {
    for (const k of lit) {
      const [x, y] = segments[Number(k)];
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const at = ((Math.floor(y * height) + a) * width + 40 * i + Math.floor(x * 40) + b) * 4;
          data.fill(255, at, at + 4);
        }
    }
  });
  return { width, height, data };
}
test("signed decimal template, inverse polarity and invalid cells", () => {
  const a = digits(["6", "12", "013467", "1256", "0123456"]);
  assert.equal(readDigits(a, 5, false, 120), -12.48);
  assert.equal(readDigits({ ...a, data: a.data.map((x) => 255 - x) }, 5, true, 100), -12.48);
  for (const cell of ["", "0", "6", "127"])
    assert.equal(readDigits(digits([cell]), 1, false, 120), null);
  assert.equal(readDigits(a, 0, false, 120), null);
});
import { compare, graph } from "../dist/src/insight.js";
test("state view groups only externally supplied transition fixtures", () => {
  const a = region("test"),
    d = device("demo", "Synthetic");
  a.examples = [
    { label: "A", samples: [red] },
    { label: "B", samples: [blue] },
  ];
  assert.ok(compare(a)[0].distance > 0);
  const event = eventFor(d, a, "synthetic", unknown("Test"), blue, null, {
    previous: "A",
    current: "B",
    at: 12,
  });
  const data = graph([event, { ...event, event_type: "signal.observed" }, event], a.id);
  assert.equal(data.edges.length, 1);
  assert.equal(data.edges[0].times.length, 2);
  assert.equal(graph([event], "wrong").edges.length, 0);
});
import { rows } from "../tools/dataset.mjs";
test("offline training export excludes held-out sessions, fixtures and identifiers", () => {
  const example = {
    samples: [blue],
    source: "camera",
    recording: "one",
    label: "ON",
    conditions: "dim",
  };
  const profile = {
    regions: [
      {
        examples: [
          example,
          { ...example, recording: "two", label: "PRIVATE" },
          { ...example, source: "synthetic" },
        ],
      },
    ],
  };
  const manifest = [
    { session: "one", recording: "original1", split: "train" },
    { session: "two", recording: "original2", split: "test" },
  ];
  const exported = rows(profile, manifest);
  assert.equal(exported.length, 1);
  assert.doesNotMatch(JSON.stringify(exported), /PRIVATE|original1/);
  assert.throws(() => rows(profile, manifest.slice(0, 1)));
  assert.throws(() => rows(profile, [manifest[0], { ...manifest[1], recording: "original1" }]));
});
