import type { Region, Observation } from "./types.js";
import { spatial, distance } from "./optics.js";
export function compare(r: Region) {
  const labels = new Map<string, number[][]>();
  for (const example of r.examples) {
    if (example.held) continue;
    const rows = labels.get(example.label) ?? [];
    rows.push(...example.samples.map(spatial));
    labels.set(example.label, rows);
  }
  const means = [...labels].map(([name, rows]) => ({
    name,
    mean: rows[0].map((_, i) => rows.reduce((sum, x) => sum + x[i], 0) / rows.length),
  }));
  return means.flatMap((a, i) =>
    means.slice(i + 1).map((b) => ({ a: a.name, b: b.name, distance: distance(a.mean, b.mean) })),
  );
}
// This view can only aggregate explicit decisions supplied by the participant's module.
export function graph(events: Observation[], region: string) {
  const edges = new Map<string, { from: string | null; to: string | null; times: string[] }>();
  const changes = events.filter((e) => e.region_id === region && e.event_type === "state.changed");
  for (const event of changes) {
    const from = event.previous_state ?? null,
      to = event.current_state ?? null,
      key = JSON.stringify([from, to]);
    const edge = edges.get(key) ?? { from, to, times: [] };
    edge.times.push(event.timestamp);
    edges.set(key, edge);
  }
  return { last: changes[0], edges: [...edges.values()] };
}
