import { test } from "node:test";
import assert from "node:assert/strict";
import { device, region, eventFor } from "../dist/src/model.js";
import { validEvent, importProfile, restoreStored } from "../dist/src/profiles.js";
import { sample, train, classify } from "../dist/src/optics.js";
import { Publisher } from "../dist/src/publisher.js";
import { RuleClock } from "../dist/src/automation.js";
import { gauge } from "../dist/src/vision.js";
import { readDigits } from "../dist/src/digits.js";

const d = device("Synthetic profile", "Test");
const r = region("Output");
d.regions.push(r);
const frame = { width: 8, height: 8, data: new Uint8ClampedArray(256).fill(146) };
const s = sample(frame, 0);
r.examples.push({
  id: "example",
  source: "synthetic",
  label: "On",
  held: false,
  recording: "s",
  created: d.created,
  conditions: "",
  samples: [s, { ...s, t: 42 }],
});
const event = eventFor(
  d,
  r,
  "synthetic",
  { label: "On", reason: "test", reliable: true, similarity: 1 },
  s,
  null,
);
d.events.push(event);
d.rules.push({
  id: "rule",
  region: r.id,
  enabled: true,
  trigger: "observed",
  target: "On",
  action: "log",
  last: 34,
  hold: 1,
  cooldown: 2,
});
test("trusted local restore keeps IDs and cooldowns, transferred profiles rekey and disarm", () => {
  const local = restoreStored(structuredClone(d));
  assert.equal(local.id, d.id);
  assert.deepEqual(local.events, d.events);
  assert.equal(local.rules[0].last, 34);
  assert.equal(local.rules[0].enabled, true);
  assert.equal(local.regions[0].examples[0].id, "example");
  const copy = importProfile(JSON.stringify(d));
  assert.notEqual(copy.id, local.id);
  assert.deepEqual(copy.events, []);
  assert.equal(copy.rules[0].enabled, false);
  assert.equal(copy.rules[0].region, copy.regions[0].id);
  assert.deepEqual(copy.regions[0].examples[0].samples, r.examples[0].samples);
  const hostile = structuredClone(d);
  hostile.regions[0].id = hostile.rules[0].region = '" title="untrusted';
  assert.throws(() => restoreStored(hostile));
});
test("malformed booleans, clock, calibration, rule targets and evidence fail closed", () => {
  for (const corrupt of [
    (x) => {
      x.regions[0].examples[0].held = "false";
    },
    (x) => {
      x.regions[0].examples[0].samples.reverse();
    },
    (x) => {
      x.regions[0].examples[0].created = "last year";
    },
    (x) => {
      x.regions[0].scale = [-135, 135, 0, 100, 220];
    },
    (x) => {
      x.regions[0].scale = [-180, 180, 0, 10];
    },
    (x) => {
      x.timing = 2;
    },
    (x) => {
      x.rules[0].trigger = "above";
    },
    (x) => {
      x.rules[0].trigger = "changed";
    },
    (x) => {
      x.format = 0;
    },
    (x) => {
      x.regions[0].digits = 2.5;
    },
  ]) {
    const copy = structuredClone(d);
    corrupt(copy);
    assert.throws(() => importProfile(JSON.stringify(copy)));
  }
  for (const override of [
    { timestamp: "2020-02-31T00:00:00.000Z" },
    { id: " " },
    { frame: "unapproved fixture field" },
    { match: { ...event.match, extra: true } },
    { evidence: { ...event.evidence, notes: "fixture" } },
    { quality: { scene: null, gain: 1, dx: 0, dy: 0, issue: "", location: "fixture" } },
    { event_type: "rule.fired" },
    { match: { ...event.match, reliable: false } },
    { reading: 1 },
    { match: { ...event.match, label: null } },
    { evidence: { ...event.evidence, rgb: [0, 0, 256] } },
  ])
    assert.equal(validEvent({ ...event, ...override }, d.id), false);
});
test("novel quadrant shadow is rejected without removing taught split patterns", () => {
  const shadow = structuredClone(s);
  shadow.cells[0] = 60;
  assert.equal(classify(train(r.examples), shadow, 0.85).reliable, false);
  assert.equal(classify(train([{ ...r.examples[0], samples: [shadow] }]), shadow, 0.85).label, "On");
  assert.equal(readDigits(frame, 1, false, Infinity), null);
  assert.equal(gauge(frame, 0, 360, 0, 10), null);
});
test("independent opposing rules, delayed sample and cooldown under irregular clocks", () => {
  const x = new RuleClock(),
    a = structuredClone(d.rules[0]),
    b = { ...a, id: "other", target: "Off" };
  for (const now of [10000, 10421, 11100, 11120, 15900, 16300, 17000]) {
    if (x.check(a, event, now)) a.last = now;
    if (x.check(b, event, now)) b.last = now;
    assert.equal(a.last, now < 11100 ? 34 : now < 17000 ? 11100 : 17000);
    assert.equal(b.last, 34);
  }
});
test("ordered publisher splits bursts, preserves source snapshot and ignores late failures", async (t) => {
  const sent = [];
  let resolveFirst;
  const first = new Promise((resolve) => {
    resolveFirst = resolve;
  });
  t.mock.method(globalThis, "fetch", async (_, options) => {
    sent.push(JSON.parse(options.body));
    if (sent.length === 1) await first;
    return Response.json({ failed: 0 });
  });
  let errors = 0;
  const pub = new Publisher(
    d,
    false,
    () => {
      errors++;
    },
    () => {},
  );
  pub.send(
    Array.from({ length: 101 }, (_, i) => ({ ...event, id: String(i) })),
    "synthetic",
    true,
  );
  pub.send([], null, false);
  assert.equal(sent.length, 1);
  resolveFirst();
  await pub.ready();
  assert.deepEqual(
    sent.map((b) => b.events.length),
    [48, 48, 5, 0],
  );
  assert.deepEqual(
    sent.slice(0, 3).map((b) => b.events[0].id),
    ["0", "48", "96"],
  );
  assert.equal(sent[3].source, null);
  pub.close();
  pub.close();
  assert.equal(sent.length, 5);
  assert.equal(sent[4].remove, true);
  assert.equal(errors, 0);
});
test("stalled local companion bounds the pending queue and stale work cannot restart it", async (t) => {
  let finish;
  const delayed = new Promise((resolve) => {
    finish = resolve;
  });
  t.mock.method(globalThis, "fetch", async () => {
    await delayed;
    return Response.json({}, { status: 503 });
  });
  let errors = 0;
  const pub = new Publisher(
    d,
    false,
    () => {
      errors++;
      pub.close();
    },
    () => assert.fail("unexpected receipt"),
  );
  for (let i = 0; i < 60; i++) pub.send([event], "synthetic", true);
  finish();
  await pub.ready();
  assert.equal(errors, 1);
});

test("bounded dim-light recovery keeps brightness ambiguity, shadow and threshold safeguards", () => {
  const lamp = (rgb) => {
    const data = new Uint8ClampedArray(12 * 12 * 4);
    for (let i = 0; i < data.length; i += 4) data.set([...rgb, 255], i);
    return sample({ width: 12, height: 12, data }, 0);
  };
  const example = (label, rgb) => ({ label, samples: [lamp(rgb)] });
  const known = example("A", [204, 62, 22]),
    model = train([known]);
  const dark = lamp([132, 40, 14]);
  const recovered = classify(model, dark, 0.85);
  assert.equal(recovered.label, "A");
  assert.match(recovered.reason, /gain adjusted/);
  assert.ok(recovered.similarity < 1);
  assert.equal(classify(model, dark, 0.99).label, null);
  assert.equal(classify(model, lamp([64, 20, 7]), 0.85).label, null);
  assert.equal(classify(model, lamp([118, 108, 116]), 0.85).label, null);
  assert.equal(classify(model, { ...dark, cells: [10, 70, 70, 70] }, 0.85).label, null);
  assert.equal(classify(train([known, example("B", [211, 64, 24])]), dark, 0.85).label, null);
  assert.equal(classify(model, known.samples[0], 0.85).reason, "Single frame");
  assert.equal(classify(model, dark, 0.85, null).label, null);
});

test("SSE fixture ignores heartbeat comments, handles split UTF-8, and validates the first complete event", async () => {
  const { firstEvent } = await import("./stream.mjs");
  const bytes = new TextEncoder().encode(
    ': connected\n\n: heartbeat\r\n\r\ndata: {"label":"Prêt",\r\ndata: "signal":1}\r\n\r\ndata: {"later":true}\n\n',
  );
  function reader(chunks) {
    return new ReadableStream({
      start(controller) {
        for (const c of chunks) controller.enqueue(c);
        controller.close();
      },
    }).getReader();
  }
  for (const chunks of [[bytes], Array.from(bytes, (b) => Uint8Array.of(b))]) {
    assert.deepEqual(await firstEvent(reader(chunks)), { label: "Prêt", signal: 1 });
  }
  await assert.rejects(firstEvent(reader([bytes.slice(0, 33)])), /closed/);
  await assert.rejects(firstEvent(reader([new TextEncoder().encode("data: invalid\n\n")])), SyntaxError);
});
test("closing reports unacknowledged state changes including the in-flight request exactly once", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ failed: 0 }));
  const pub = new Publisher(
    d,
    false,
    () => assert.fail(),
    () => {},
  );
  const change = { ...event, event_type: "state.changed" };
  pub.send([change], "synthetic", true);
  await pub.ready();
  pub.send([change, event], "synthetic", true);
  pub.send([change], "synthetic", true);
  assert.equal(pub.close(), 2);
  assert.equal(pub.close(), 0);
  await pub.ready();
});
