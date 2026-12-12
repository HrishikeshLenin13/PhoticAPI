export type Source = "camera" | "replay" | "synthetic";
export type Sample = {
  t: number;
  rgb: number[];
  hsv: number[];
  mean: number;
  median: number;
  deviation: number;
  contrast: number;
  dominant: number[];
  bright: number;
  cells: number[];
};
export type Temporal = {
  vector: number[];
  reliable: boolean;
  hz?: number;
  duty?: number;
  pulseMs?: number;
};
export type Match = {
  anomaly?: { feature: string; score: number; examples: number };
  label: string | null;
  similarity: number | null;
  reason: string;
  reliable: boolean;
};
export type Decision = { previous: string | null; current: string | null; at: number };
export type Machine = (observation: Match, t: number) => Decision | null;
export type Example = {
  id: string;
  label: string;
  samples: Sample[];
  recording: string;
  created: string;
  source: Source;
  conditions: string;
  held?: boolean;
};
export type Region = {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  examples: Example[];
  mode: "color" | "digits" | "gauge";
  checkAppearance?: boolean;
  autoCutoff?: boolean;
  scale?: [number, number, number, number];
  digits: number;
  unit: string;
  inverted: boolean;
  cutoff: number;
};
export type Rule = {
  id: string;
  trigger:
    | "observed"
    | "unknown"
    | "anomaly"
    | "above"
    | "lost"
    | "entered"
    | "exited"
    | "changed"
    | "below"
    | "low"
    | "maintained";
  hold?: number;
  peer?: { device: string; region: string; label: string };
  target: string;
  action: "banner" | "speak" | "sound" | "browser" | "log" | "webhook";
  cooldown: number;
  enabled: boolean;
  last: number;
  region: string;
};
export type Observation = {
  schema_version: "1.0";
  id: string;
  device_id: string;
  region_id: string;
  region: string;
  event_type: "signal.observed" | "state.changed" | "rule.fired" | "source.lost";
  source: Source;
  timestamp: string;
  sample_ms: number;
  match: Match;
  reading: number | null;
  unit: string;
  evidence: { rgb: number[]; mean: number; hz?: number } | null;
  state_duration_ms?: number;
  previous_state?: string | null;
  current_state?: string | null;
  message?: string;
  quality?: { scene: number | null; gain: number; dx: number; dy: number; issue: string };
  rule_id?: string;
};
export type Device = {
  id: string;
  name: string;
  category: string;
  threshold: number;
  timing?: boolean;
  confirmations?: boolean;
  regions: Region[];
  rules: Rule[];
  events: Observation[];
  created: string;
};
