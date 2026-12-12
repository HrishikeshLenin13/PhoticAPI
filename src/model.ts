import type { Device, Observation, Region, Rule, Source, Match, Sample, Decision } from "./types.js";
export function region(name: string, x = 0.3, y = 0.3, w = 0.4, h = 0.4): Region {
  return {
    name,
    id: crypto.randomUUID(),
    x,
    y,
    w,
    h,
    examples: [],
    mode: "color",
    digits: 4,
    unit: "V",
    cutoff: 112,
    inverted: false,
  };
}
export function device(name: string, category: string): Device {
  return {
    name,
    category,
    id: crypto.randomUUID(),
    regions: [],
    threshold: 0.85,
    events: [],
    rules: [],
    created: new Date().toISOString(),
  };
}
export function constrain(r: Region) {
  r.w = Math.min(1, Math.max(0.012, r.w));
  r.h = Math.min(1, Math.max(0.012, r.h));
  r.x = Math.max(0, Math.min(1 - r.w, r.x));
  r.y = Math.max(0, Math.min(1 - r.h, r.y));
}
export function eventFor(
  d: Device,
  r: Region,
  source: Source,
  match: Match,
  s: Sample | null,
  reading: number | null,
  decision?: Decision | null,
  hz?: number,
): Observation {
  return {
    schema_version: "1.0",
    id: crypto.randomUUID(),
    device_id: d.id,
    region_id: r.id,
    region: r.name,
    event_type: decision ? "state.changed" : "signal.observed",
    timestamp: new Date().toISOString(),
    source,
    sample_ms: decision?.at ?? s?.t ?? 0,
    match,
    reading,
    unit: r.mode !== "color" ? r.unit : "",
    evidence: s ? { rgb: s.rgb.map(Math.round), mean: s.mean, hz } : null,
    ...(decision ? { previous_state: decision.previous, current_state: decision.current } : {}),
  };
}
// Annotate an observation with a supplied confirmation on the same clock.
// The participant decides if and when the confirmation changes.
export function annotateState(e: Observation, decision?: Decision) {
  if (
    !decision ||
    e.event_type !== "signal.observed" ||
    !Number.isFinite(decision.at) ||
    decision.at > e.sample_ms
  )
    return;
  e.current_state = decision.current;
  e.state_duration_ms = e.sample_ms - decision.at;
}
export function fires(rule: Rule, e: Observation, now: number) {
  if (
    !rule.enabled ||
    e.region_id !== rule.region ||
    e.event_type === "rule.fired" ||
    now - rule.last < rule.cooldown * 1000
  )
    return false;
  switch (rule.trigger) {
    case "observed":
      return e.event_type === "signal.observed" && e.match.label === rule.target && e.match.reliable;
    case "unknown":
      return e.event_type === "signal.observed" && !e.match.reliable;
    case "anomaly":
      return e.event_type === "signal.observed" && !!e.match.anomaly;
    case "low":
      return (
        e.event_type === "signal.observed" &&
        e.match.similarity !== null &&
        e.match.similarity < Number(rule.target) / 100
      );
    case "below":
      return e.event_type === "signal.observed" && e.reading !== null && e.reading < Number(rule.target);
    case "maintained":
      return e.event_type === "signal.observed" && e.current_state === rule.target;
    case "above":
      return e.reading !== null && e.reading > Number(rule.target) && e.event_type === "signal.observed";
    case "lost":
      return e.event_type === "source.lost";
    case "entered":
      return e.event_type === "state.changed" && e.current_state === rule.target;
    case "exited":
      return e.event_type === "state.changed" && e.previous_state === rule.target;
    case "changed":
      return e.event_type === "state.changed";
  }
}
export function append(d: Device, e: Observation) {
  d.events.unshift(e);
  if (d.events.length > 2000) d.events.length = 2000;
}
export function csv(events: Observation[]) {
  const rows: unknown[][] = [
    [
      "timestamp",
      "device_id",
      "source",
      "region_id",
      "region",
      "event_type",
      "match",
      "similarity",
      "reason",
      "reading",
      "unit",
      "sample_ms",
      "mean",
      "previous",
      "current",
      "state_duration_ms",
      "message",
    ],
  ];
  for (const e of events)
    rows.push([
      e.timestamp,
      e.device_id,
      e.source,
      e.region_id,
      e.region,
      e.event_type,
      e.match.label,
      e.match.similarity,
      e.match.reason,
      e.reading,
      e.unit,
      e.sample_ms,
      e.evidence?.mean,
      e.previous_state,
      e.current_state,
      e.state_duration_ms,
      e.message,
    ]);
  return rows
    .map((row) =>
      row
        .map((v) => {
          let s = String(v ?? "");
          if (typeof v === "string" && /^\s*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
export const schema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "StateLens event",
  type: "object",
  additionalProperties: false,
  required: [
    "schema_version",
    "id",
    "device_id",
    "event_type",
    "source",
    "timestamp",
    "region_id",
    "region",
    "sample_ms",
    "match",
    "evidence",
    "reading",
    "unit",
  ],
  properties: {
    schema_version: { const: "1.0" },
    id: { type: "string" },
    device_id: { type: "string" },
    region_id: { type: "string" },
    region: { type: "string" },
    event_type: { enum: ["signal.observed", "state.changed", "rule.fired", "source.lost"] },
    source: { enum: ["camera", "replay", "synthetic"] },
    timestamp: { type: "string", format: "date-time" },
    sample_ms: { type: "number" },
    match: {
      type: "object",
      additionalProperties: false,
      required: ["label", "similarity", "reliable", "reason"],
      properties: {
        label: { type: ["string", "null"] },
        similarity: { type: ["number", "null"], minimum: 0, maximum: 1 },
        reliable: { type: "boolean" },
        reason: { type: "string" },
        anomaly: {
          type: "object",
          additionalProperties: false,
          required: ["feature", "score", "examples"],
          properties: {
            feature: { type: "string" },
            score: { type: "number", minimum: 0 },
            examples: { type: "integer", minimum: 3 },
          },
        },
      },
    },
    evidence: {
      type: ["object", "null"],
      additionalProperties: false,
      required: ["mean", "rgb"],
      properties: {
        mean: { type: "number" },
        rgb: {
          type: "array",
          minItems: 3,
          maxItems: 3,
          items: { type: "number", minimum: 0, maximum: 255 },
        },
        hz: { type: "number" },
      },
    },
    reading: { type: ["number", "null"] },
    unit: { type: "string" },
    state_duration_ms: { type: "number", minimum: 0 },
    previous_state: { type: ["string", "null"] },
    current_state: { type: ["string", "null"] },
    message: { type: "string" },
    quality: {
      required: ["scene", "gain", "dx", "dy", "issue"],
      type: "object",
      additionalProperties: false,
      properties: {
        scene: { type: ["number", "null"] },
        gain: { type: "number" },
        dx: { type: "number" },
        dy: { type: "number" },
        issue: { type: "string" },
      },
    },
    rule_id: { type: "string" },
  },
  if: { properties: { event_type: { const: "state.changed" } } },
  // biome-ignore lint/suspicious/noThenProperty: required JSON Schema keyword
  then: { required: ["previous_state", "current_state"] },
};
