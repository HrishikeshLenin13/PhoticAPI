import { device, region, schema } from "./model.js";
import type { Device, Example, Observation, Region, Rule, Sample, Source } from "./types.js";
function requireValue(valid: unknown): asserts valid {
  if (!valid) throw Error("Invalid or unsupported profile");
}
function text(v: unknown, max = 80) {
  requireValue(typeof v === "string" && v.trim().length > 0 && v.length <= max);
  return v;
}
function number(v: unknown, lo = 0, hi = Number.MAX_SAFE_INTEGER) {
  requireValue(typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi);
  return v;
}
function optionalBool(v: unknown) {
  requireValue(v === undefined || typeof v === "boolean");
  return v === true;
}
function identifier(value: unknown) {
  const id = text(value, 64);
  requireValue(/^[-a-z0-9]+$/i.test(id));
  return id;
}
function timestamp(v: unknown) {
  const t = text(v);
  requireValue(new Date(t).toISOString() === t);
  return t;
}
function vector(value: number[], size: number, max: number) {
  requireValue(Array.isArray(value) && value.length === size);
  return value.map((n) => number(n, 0, max));
}
function unpack(s: Sample): Sample {
  const hsv = vector(s.hsv, 3, 360);
  requireValue(hsv[1] <= 1 && hsv[2] <= 1);
  return {
    t: number(s.t),
    rgb: vector(s.rgb, 3, 255),
    cells: vector(s.cells, 4, 255),
    dominant: vector(s.dominant, 3, 255),
    hsv,
    mean: number(s.mean, 0, 255),
    median: number(s.median, 0, 255),
    deviation: number(s.deviation, 0, 255),
    contrast: number(s.contrast, 0, 255),
    bright: number(s.bright, 0, 1),
  };
}
function source(v: Source) {
  requireValue(schema.properties.source.enum.includes(v));
  return v;
}
function example(x: Example, local: boolean) {
  requireValue(Array.isArray(x.samples) && x.samples.length > 0 && x.samples.length <= 160);
  const samples = x.samples.map(unpack);
  requireValue(samples.every((s, i) => !i || s.t >= samples[i - 1].t));
  return {
    id: local ? identifier(x.id) : crypto.randomUUID(),
    held: optionalBool(x.held),
    label: text(x.label, 40),
    source: source(x.source),
    recording: text(x.recording, 100),
    created: timestamp(x.created),
    conditions: x.conditions ? text(x.conditions, 100) : "",
    samples,
  };
}
// Rebuild known fields. Never merge arbitrary JSON, restore events as evidence or enable imported actions.
export function importProfile(data: string) {
  requireValue(data.length <= 24 * 1024 * 1024);
  return reconstruct(JSON.parse(data), false);
}
// Local snapshots retain identity and valid history. Files never have this authority.
export function restoreStored(raw: Device) {
  return reconstruct(raw, true);
}
function reconstruct(raw: Device & { format?: string }, local: boolean) {
  requireValue(
    raw &&
      (raw.format === undefined || raw.format === "statelens/1") &&
      Array.isArray(raw.regions) &&
      raw.regions.length <= 8 &&
      Array.isArray(raw.rules) &&
      raw.rules.length <= 100,
  );
  const d = device(text(raw.name, 50), raw.category ? text(raw.category, 40) : "Instrument");
  d.threshold = number(raw.threshold, 0.5, 1);
  if (local) {
    d.id = identifier(raw.id);
    d.created = timestamp(raw.created);
    requireValue(
      Array.isArray(raw.events) &&
        raw.events.length <= 2000 &&
        raw.events.every((e) => validEvent(e, d.id)),
    );
    d.events = raw.events;
  }
  d.timing = optionalBool(raw.timing);
  d.confirmations = optionalBool(raw.confirmations);
  const ids = new Map<string, string>();
  for (const item of raw.regions as Region[]) {
    const id = text(item.id);
    requireValue(!ids.has(id) && ["color", "digits", "gauge"].includes(item.mode));
    const a = region(
      text(item.name, 36),
      number(item.x, 0, 1),
      number(item.y, 0, 1),
      number(item.w, 0.012, 1),
      number(item.h, 0.012, 1),
    );
    requireValue(
      a.x + a.w <= 1.000001 &&
        a.y + a.h <= 1.000001 &&
        Array.isArray(item.examples) &&
        item.examples.length <= 50,
    );
    if (local) a.id = identifier(id);
    ids.set(id, a.id);
    a.examples = item.examples.map((e) => example(e, local));
    a.unit = item.unit ? text(item.unit, 8) : "";
    a.mode = item.mode;
    a.checkAppearance = optionalBool(item.checkAppearance);
    a.digits = number(item.digits, 1, 8);
    requireValue(Number.isInteger(a.digits));
    a.inverted = optionalBool(item.inverted);
    a.cutoff = number(item.cutoff, 15, 240);
    a.autoCutoff = optionalBool(item.autoCutoff);
    if (item.scale !== undefined) {
      requireValue(Array.isArray(item.scale) && item.scale.length === 4);
      const [start, end, min, max] = item.scale.map((v) => number(v, -1e9, 1e9));
      requireValue(start >= -360 && end <= 360 && end > start && end - start < 360 && max > min);
      a.scale = [start, end, min, max];
    }
    d.regions.push(a);
  }
  for (const rule of raw.rules as Rule[]) {
    if (rule.peer && !local) continue;
    optionalBool(rule.enabled);
    if (["above", "below", "low"].includes(rule.trigger)) {
      const target = Number(text(rule.target, 40));
      number(target, rule.trigger === "low" ? 0 : -1e12, rule.trigger === "low" ? 100 : 1e12);
    }
    if (["observed", "entered", "exited", "maintained"].includes(rule.trigger)) text(rule.target, 40);
    if (rule.hold) requireValue(!["lost", "entered", "exited", "changed"].includes(rule.trigger));
    const regionId = ids.get(rule.region);
    requireValue(
      regionId &&
        [
          "unknown",
          "anomaly",
          "observed",
          "lost",
          "above",
          "below",
          "low",
          "entered",
          "exited",
          "changed",
          "maintained",
        ].includes(rule.trigger) &&
        ["sound", "speak", "banner", "log", "browser", "webhook"].includes(rule.action),
    );
    d.rules.push({
      id: local ? identifier(rule.id) : crypto.randomUUID(),
      region: regionId,
      peer: rule.peer
        ? {
            device: identifier(rule.peer.device),
            region: identifier(rule.peer.region),
            label: text(rule.peer.label, 40),
          }
        : undefined,
      enabled: local && rule.enabled === true,
      last: local ? number(rule.last) : 0,
      hold: number(rule.hold ?? 0, 0, 3600),
      cooldown: number(rule.cooldown, 1, 3600),
      target: rule.target ? text(rule.target, 40) : "",
      action: rule.action,
      trigger: rule.trigger,
    });
  }
  if (local) {
    for (const list of [d.rules, ...d.regions.map((r) => r.examples)])
      requireValue(new Set(list.map((x) => x.id)).size === list.length);
  }
  return d;
}
// Only documented measurement fields may leave this process through events.
// Reject additional keys at every object boundary, including nested payloads.
function documented(value: object, properties: object) {
  return !Array.isArray(value) && Object.keys(value).every((key) => Object.hasOwn(properties, key));
}
export function validEvent(value: Observation, id: string) {
  try {
    const e = value;
    if (
      e?.schema_version !== "1.0" ||
      e.device_id !== id ||
      !documented(e, schema.properties) ||
      !documented(e.match, schema.properties.match.properties) ||
      (e.match.anomaly !== undefined &&
        !documented(e.match.anomaly, schema.properties.match.properties.anomaly.properties)) ||
      (e.evidence !== null && !documented(e.evidence, schema.properties.evidence.properties)) ||
      (e.quality !== undefined && !documented(e.quality, schema.properties.quality.properties)) ||
      !schema.properties.event_type.enum.includes(e.event_type) ||
      !timestamp(e.timestamp)
    )
      return false;
    identifier(e.device_id);
    identifier(e.id);
    identifier(e.region_id);
    if (e.event_type === "rule.fired") {
      identifier(e.rule_id);
      text(e.message, 240);
    }
    if (e.event_type === "source.lost" && e.match.reliable) return false;
    if (
      e.match.reliable
        ? (e.match.label === null) === (e.reading === null)
        : e.match.label !== null || e.reading !== null
    )
      return false;
    text(e.region, 36);
    source(e.source);
    number(e.sample_ms);
    if (e.state_duration_ms !== undefined) number(e.state_duration_ms);
    if (e.quality !== undefined) {
      const q = e.quality;
      if (q.scene !== null) number(q.scene, 0, 1);
      number(q.gain, 0, 10);
      number(q.dx, -1, 1);
      number(q.dy, -1, 1);
      requireValue(typeof q.issue === "string" && q.issue.length <= 140);
    }
    if (e.message !== undefined) text(e.message, 240);
    if (e.rule_id !== undefined) text(e.rule_id);
    if (e.evidence?.hz !== undefined) number(e.evidence.hz);
    for (const label of [e.current_state, e.previous_state])
      if (label !== undefined && label !== null) text(label);
    if (e.match.label !== null) text(e.match.label);
    text(e.match.reason, 140);
    if (e.match.anomaly !== undefined) {
      text(e.match.anomaly.feature, 32);
      number(e.match.anomaly.score);
      requireValue(
        Number.isInteger(number(e.match.anomaly.examples, 3, 50)) &&
          !e.match.reliable &&
          e.match.label === null,
      );
    }
    if (e.match.similarity !== null) number(e.match.similarity, 0, 1);
    if (e.reading !== null) number(e.reading, -1e12, 1e12);
    if (e.evidence !== null) {
      number(e.evidence.mean, 0, 255);
      vector(e.evidence.rgb, 3, 255);
    }
    if (e.event_type === "state.changed") {
      for (const label of [e.current_state, e.previous_state]) if (label !== null) text(label);
    }
    return (
      typeof e.match.reliable === "boolean" &&
      typeof e.unit === "string" &&
      e.unit.length <= 8 &&
      JSON.stringify(e).length < 4096
    );
  } catch {
    return false;
  }
}
