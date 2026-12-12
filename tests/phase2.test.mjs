import { test } from "node:test";
import assert from "node:assert/strict";
import { anchor, register, correct, pulse, addNoise, suggest, gauge } from "../dist/src/vision.js";
import { sample, classify, train } from "../dist/src/optics.js";
import { importProfile, validEvent } from "../dist/src/profiles.js";
import { device, region, eventFor } from "../dist/src/model.js";
import { RuleClock } from "../dist/src/automation.js";
import { destination, routable, signed } from "../dist/backend/webhook.js";
import { metrics, compare, localModel, eventMetrics } from "../tools/score.mjs";
import { createServer } from "node:http";
import { readDigits, segments } from "../dist/src/digits.js";
import { createHmac } from "node:crypto";
const frame = (width = 160, height = 128) => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4),
});
function scene(dx = 0, dy = 0, gain = 1) {
  const f = frame();
  for (let y = 0; y < f.height; y++)
    for (let x = 0; x < f.width; x++) {
      const a = x - dx,
        b = y - dy,
        k = 4 * (y * f.width + x);
      const grey =
        30 + ((Math.floor(a / 8) * 71 + Math.floor(b / 11) * 29 + Math.floor((a * b) / 80)) % 170);
      f.data.set([gain * grey, gain * grey, gain * grey, 255], k);
    }
  return f;
}
test("fixture generator exercises multiple frequencies and duty cycles without recognition", () => {
  for (const hz of [0.5, 1, 2, 4, 8])
    for (const duty of [0.1, 0.25, 0.5, 0.9]) {
      const total = Array.from({ length: 1000 }, (_, i) => pulse((i + 0.5) / hz, hz, duty)).filter(
        Boolean,
      ).length;
      assert.equal(total, duty * 1000);
    }
});
test("template registration resists deterministic noise and simultaneous exposure and pose changes", () => {
  const a = anchor(scene(), [region("ROI")]);
  assert.ok(a);
  for (const [dx, dy, gain] of [
    [0, 0, 1],
    [4, 7, 0.7],
    [-6, 3, 1.1],
    [8, -4, 0.5],
  ]) {
    const f = scene(dx, dy, gain);
    addNoise(f, 1234, 6);
    const match = register(f, a);
    assert.equal(match.issue, "");
    assert.equal(match.dx * f.width, dx);
    assert.equal(match.dy * f.height, dy);
    assert.ok(Math.abs(match.gain - 1 / gain) < 0.04);
  }
  assert.equal(anchor(frame(), []), null);
  assert.ok(register(frame(), a).issue);
  assert.ok(register(scene(20, 20), a).issue);
  assert.ok(register(scene(0, 0, 0.2), a).issue);
});
test("normalization, dark rejection, unknown rejection and LED suggestion", () => {
  const f = frame(32, 32);
  for (let k = 0; k < f.data.length; k += 4) f.data.set([10, 100, 40, 255], k);
  correct(f, 2);
  const s = sample(f, 12);
  assert.deepEqual(s.rgb, [20, 200, 80]);
  const model = train([{ label: "A", samples: [s] }]);
  addNoise(f, 22, 20);
  assert.equal(classify(model, sample(f, 15), 0.85).label, "A");
  assert.equal(classify(model, sample(frame(), 2), 0.5).reliable, false);
  const g = frame(120, 120);
  for (let x = 20; x < 30; x++) for (let y = 20; y < 30; y++) g.data[4 * (y * 120 + x)] = 250;
  assert.equal(suggest(g).length, 1);
});
test("dial reads a centered red needle and rejects missing and conflicting needles", () => {
  const f = frame(120, 120);
  const read = () => gauge(f, -135, 135, 0, 100);
  assert.equal(read(), null);
  for (let y = 10; y <= 59; y++) for (let x = 58; x <= 61; x++) f.data[(y * 120 + x) * 4] = 220;
  assert.ok(Math.abs(read() - 50) < 0.5);
  for (let x = 60; x <= 110; x++) for (let y = 58; y <= 62; y++) f.data[(y * 120 + x) * 4] = 220;
  assert.equal(read(), null);
});
test("automatic contrast and median patch tolerate dim digits and isolated bad pixels", () => {
  const f = frame(36, 60);
  for (const [x, y] of segments.slice(0, 7)) {
    const center = Math.floor(y * 60) * 36 + Math.floor(x * 36);
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) f.data.set([70, 80, 90, 255], 4 * (center + dx + dy * 36));
    f.data.set([0, 0, 0, 255], center * 4);
  }
  assert.equal(readDigits(f, 1, false, 0), 8);
  assert.equal(readDigits(f, 1, false, 125), null);
  assert.equal(readDigits(frame(), 1, false, 0), null);
});
const profile = device("Test", "Fixture"),
  a = region("A");
profile.regions.push(a);
a.examples.push({
  id: "fixture",
  source: "synthetic",
  samples: [sample(scene(), 10)],
  label: "Standby",
  created: new Date().toISOString(),
  recording: "s1",
  conditions: "fixture",
});
const rule = {
  id: "alert",
  region: a.id,
  target: "Standby",
  trigger: "observed",
  action: "log",
  enabled: true,
  last: 0,
  cooldown: 5,
  hold: 2,
};
profile.rules.push(rule);
const event = eventFor(
  profile,
  a,
  "synthetic",
  { label: "Standby", reliable: true, reason: "Fixture", similarity: 0.95 },
  sample(scene(), 100),
  null,
);
test("profile import isolates identity, rejects malformed input, forgets history and disarms alerts", () => {
  const restored = importProfile(JSON.stringify({ ...profile, events: [event] }));
  assert.notEqual(restored.id, profile.id);
  assert.notEqual(restored.regions[0].id, a.id);
  assert.equal(restored.events.length, 0);
  assert.equal(restored.rules[0].region, restored.regions[0].id);
  assert.equal(restored.rules[0].enabled, false);
  for (const mutate of [
    (d) => {
      d.regions[0].w = 2;
    },
    (d) => {
      d.regions[0].examples[0].samples[0].rgb[0] = "bad";
    },
    (d) => {
      d.rules[0].action = "bad";
    },
    (d) => {
      d.regions.push(a);
    },
  ]) {
    const copy = structuredClone(profile);
    mutate(copy);
    assert.throws(() => importProfile(JSON.stringify(copy)));
  }
  assert.ok(validEvent(event, profile.id));
  assert.equal(validEvent({ ...event, match: { ...event.match, similarity: 2 } }, profile.id), false);
});
test("rule holds reset on interruption and cross-device predicate expires", () => {
  const clock = new RuleClock(),
    other = { ...event, device_id: "peer", timestamp: new Date(10000).toISOString() };
  const linked = { ...rule, peer: { device: "peer", region: a.id, label: "Standby" } };
  assert.equal(clock.check(linked, event, 10000, other), false);
  assert.equal(clock.check(linked, event, 11000, other), false);
  assert.equal(clock.check(linked, event, 12000, other), true);
  assert.equal(clock.check(linked, event, 14000, other), false);
  assert.equal(clock.check(rule, event, 15000), false);
  assert.equal(
    clock.check(rule, { ...event, match: { ...event.match, reliable: false } }, 16000),
    false,
  );
  assert.equal(clock.check(rule, event, 17500), false);
  assert.equal(clock.check({ ...rule, trigger: "low", target: "99", hold: 0 }, event, 18000), true);
  assert.equal(
    clock.check({ ...rule, trigger: "below", target: "3", hold: 0 }, { ...event, reading: 1 }, 18000),
    true,
  );
});
test("webhook requires fixed HTTPS DNS destination and rejects local or special addresses", () => {
  for (const url of [
    "file:///tmp/x",
    "http://example.org",
    "https://127.0.0.1",
    "https://[::1]",
    "https://a:b@example.org",
    "https://example.org:88",
  ])
    assert.throws(() => destination(url));
  for (const address of [
    "10.0.0.1",
    "100.64.1.1",
    "169.254.0.1",
    "0.0.0.0",
    "127.0.0.1",
    "192.168.0.1",
    "192.0.2.1",
    "172.30.0.5",
    "198.19.0.1",
    "224.0.0.1",
    "::1",
    "invalid",
  ])
    assert.equal(routable(address), false);
  assert.ok(routable("1.1.1.1"));
  const { signature, body } = signed(event, "fixture");
  assert.equal(signature, "sha256=" + createHmac("sha256", "fixture").update(body).digest("hex"));
});
test("participant-supplied trial table and loopback inference adapter use identical held-out samples", async (t) => {
  const copy = structuredClone(profile),
    e = copy.regions[0].examples[0];
  copy.regions[0].examples.push({ ...e, id: "case", recording: "s2", label: "SECRET_REFERENCE" });
  const plan = {
    manifest: [
      { session: "s1", recording: "r1", split: "train" },
      { session: "s2", recording: "r2", split: "test" },
    ],
    region: a.id,
    partition: "test",
    trials: [{ example: "case", frame: 0, expected: "Standby" }],
  };
  const fake = createServer(async (req, res) => {
    let text = "";
    for await (const part of req) text += part;
    assert.equal(req.url, "/v1/chat/completions");
    assert.doesNotMatch(text, /SECRET_REFERENCE/);
    res.end(JSON.stringify({ choices: [{ message: { content: '{"state":"Standby"}' } }] }));
  });
  await new Promise((resolve) => fake.listen(0, "127.0.0.1", resolve));
  t.after(() => fake.close());
  const result = await compare(copy, plan, localModel(fake.address().port, "synthetic-mock"));
  assert.deepEqual(result.candidate.overall.matrix, result.baseline.overall.matrix);
  assert.equal(result.baseline.overall.count, 1);
  await assert.rejects(() => compare(copy, { ...plan, partition: "validation" }));
  const m = metrics([
    { expected: null, predicted: null },
    { expected: null, predicted: "on" },
    { expected: "on", predicted: "on" },
  ]);
  assert.equal(m.unknownRejection, 0.5);
  assert.equal(m.accuracy, 2 / 3);
  assert.equal(eventMetrics({ hits: 1, extras: 2, misses: 1, minutes: 2 }).missRate, 0.5);
});

test("duration only reflects a supplied confirmation in source time", async () => {
  const { annotateState } = await import("../dist/src/model.js");
  const d = device("Test", "Fixture"),
    a = region("Signal");
  const e = eventFor(
    d,
    a,
    "synthetic",
    { label: "blue", reason: "Test", similarity: 1, reliable: true },
    null,
    null,
  );
  e.sample_ms = 9300;
  annotateState(e);
  assert.equal(e.current_state, undefined);
  annotateState(e, { previous: "red", current: "green", at: 9500 });
  assert.equal(e.current_state, undefined);
  annotateState(e, { previous: "red", current: "green", at: 4000 });
  assert.equal(e.current_state, "green");
  assert.equal(e.state_duration_ms, 5300);
  assert.ok(validEvent(e, d.id));
  assert.ok(!validEvent({ ...e, state_duration_ms: -1 }, d.id));
  assert.ok(!validEvent({ ...e, quality: { scene: "bad" } }, d.id));
});
test("review index, adjudicated negatives, duplicate trials and comparable F1 denominators", async () => {
  const { inventory } = await import("../tools/inventory.mjs");
  const { rows } = await import("../tools/dataset.mjs");
  const c = structuredClone(profile),
    r = c.regions[0];
  const good = { ...r.examples[0], source: "replay", id: "good" };
  r.examples = [
    good,
    { ...good, id: "negative", label: "do-not-leak" },
    { ...good, id: "other", recording: "s2", held: true },
  ];
  const meta = inventory(c);
  assert.equal(meta[0].examples[2].held, true);
  assert.equal(meta[0].examples[1].frames, 1);
  const manifest = [
    { session: "s1", recording: "1", split: "train", unknownExamples: ["negative"] },
    { session: "s2", recording: "2", split: "test" },
  ];
  const set = rows(c, manifest);
  assert.equal(set.length, 2);
  assert.equal(set[1].response, '{"state":null}');
  assert.doesNotMatch(JSON.stringify(set), /do-not-leak/);
  const plan = {
    region: r.id,
    manifest,
    partition: "test",
    trials: [{ example: "other", frame: 0, expected: "Standby" }],
  };
  const report = await compare(c, plan);
  assert.equal(report.baseline.overall.accuracy, 1);
  assert.equal(report.inputSha256.length, 64);
  await assert.rejects(
    () => compare(c, { ...plan, trials: [...plan.trials, ...plan.trials] }),
    /Duplicate/,
  );
  assert.equal(
    metrics([
      { expected: "a", predicted: "a" },
      { expected: "a", predicted: "b" },
    ]).macroF1,
    2 / 3,
  );
  manifest[0].unknownExamples = ["other"];
  assert.throws(() => rows(c, manifest), /negative/);
});
test("webhook sends signed bytes to the checked address, refuses redirects and mixed DNS (transport stub)", async (t) => {
  const { syncBuiltinESMExports } = await import("node:module");
  const { default: dns } = await import("node:dns/promises");
  const { default: https } = await import("node:https");
  const { EventEmitter } = await import("node:events");
  const { deliver } = await import("../dist/backend/webhook.js");
  let answer = [{ address: "1.1.1.1", family: 4 }],
    code = 204;
  const requests = [];
  t.mock.method(dns, "lookup", async () => answer);
  t.mock.method(https, "request", (opts, cb) => {
    const stream = new EventEmitter();
    stream.end = (data) => {
      requests.push({ opts, data });
      cb({ statusCode: code, destroy: () => {} });
    };
    return stream;
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const url = destination("https://receiver.example/events?engine=1");
  const secret = "test-fixture";
  assert.equal(await deliver(url, secret, event), true);
  assert.equal(requests[0].opts.hostname, "1.1.1.1");
  assert.equal(requests[0].opts.servername, url.hostname);
  assert.equal(requests[0].opts.path, "/events?engine=1");
  assert.equal(requests[0].opts.headers["X-StateLens-Signature"], signed(event, secret).signature);
  assert.equal(requests[0].data, JSON.stringify(event));
  code = 302;
  assert.equal(await deliver(url, secret, event), false);
  answer = [...answer, { address: "127.0.0.1", family: 4 }];
  await assert.rejects(() => deliver(url, secret, event), /Invalid/);
  assert.equal(requests.length, 2);
});
test("history retains the newest 2,000 events independently of input volume", async () => {
  const { append } = await import("../dist/src/model.js");
  const d = device("bounded", "fixture");
  for (let i = 0; i < 2103; i++) append(d, { ...event, id: String(i) });
  assert.equal(d.events.length, 2000);
  assert.equal(d.events.at(-1).id, "103");
  assert.equal(d.events[0].id, "2102");
});

test("spatial outlier checks require three examples and exclude held-out evidence", () => {
  const pixels = (red) =>
    sample(
      { width: 2, height: 2, data: new Uint8ClampedArray(Array(4).fill([red, 200, 80, 255]).flat()) },
      0,
    );
  const refs = [18, 20, 22, 110].map((red, i) => ({
    label: "Green",
    samples: [pixels(red)],
    held: i === 3,
  }));
  const unusual = pixels(65);
  assert.equal(classify(train(refs), unusual, 0.85).label, "Green");
  assert.equal(classify(train(refs.slice(0, 2), false, true), unusual, 0.85).label, "Green");
  const checked = train(refs, false, true);
  assert.equal(classify(checked, pixels(33), 0.85).label, "Green");
  const rejected = classify(checked, unusual, 0.85);
  assert.equal(rejected.label, null);
  assert.equal(rejected.anomaly.examples, 3);
  assert.equal(rejected.anomaly.feature, "red");
  const outlier = { ...event, match: rejected };
  assert.ok(validEvent(outlier, profile.id));
  assert.ok(new RuleClock().check({ ...rule, trigger: "anomaly", hold: 0 }, outlier, 10000));
  assert.ok(!validEvent({ ...outlier, match: { ...rejected, reliable: true } }, profile.id));
});
