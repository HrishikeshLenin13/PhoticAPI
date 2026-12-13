import type { Device, Observation, Region, Source } from "./types.js";
import { graph } from "./insight.js";
import { el, put, esc, input } from "./ui.js";
import { eventFor } from "./model.js";
import { unknown } from "./optics.js";
export const display = (e: Observation) =>
  e.reading !== null ? e.reading + " " + e.unit : (e.match.label ?? "Unknown");
let lastMarkup = "";
export function twin(
  d: Device,
  observations: Map<string, Observation>,
  source: Source | null,
  monitoring: boolean,
) {
  put("twinStatus", source ? source + " · " + (monitoring ? "monitoring" : "preview") : "Disconnected");
  const types = [...new Set(d.events.map((e) => e.event_type))];
  put(
    "twinDetails",
    d.name +
      " · " +
      d.id +
      " · " +
      (types.length ? "Logged types · " + types.join(", ") : "No logged events"),
  );
  const markup =
    d.regions
      .map((a) => {
        const o = observations.get(a.id);
        const last = d.events.find((e) => e.region_id === a.id && e.event_type === "state.changed");
        const latest = d.events.find((e) => e.region_id === a.id && e.event_type === "signal.observed");
        const info = o
          ? o.match.reason +
            (o.match.similarity === null
              ? ""
              : " · " + (o.match.similarity * 100).toFixed(1) + "% similar")
          : latest
            ? "Last logged · " + new Date(latest.timestamp).toLocaleString()
            : "No samples yet";
        return (
          '<button data-focus="' +
          a.id +
          '" class="signal"><span class="lamp" style="background:' +
          (o?.evidence ? "rgb(" + o.evidence.rgb.join(",") + ")" : "#52616b") +
          '"></span><span><strong>' +
          esc(a.name) +
          "</strong><small>" +
          esc(info) +
          "</small><small>" +
          esc(
            a.mode === "color"
              ? [...new Set(a.examples.filter((e) => !e.held).map((e) => e.label))].join(" / ") ||
                  "No learned labels"
              : a.mode + " · " + a.unit,
          ) +
          "</small>" +
          (monitoring && o?.state_duration_ms !== undefined
            ? "<small>Confirmed · " +
              esc(o.current_state ?? "Unknown") +
              " · " +
              (o.state_duration_ms / 1000).toFixed(1) +
              " s</small>"
            : last
              ? "<small>Last confirmed · " + esc(last.current_state ?? "Unknown") + "</small>"
              : "") +
          '</span><b class="' +
          (o && !o.match.reliable ? "amber" : "") +
          '">' +
          (o ? esc(display(o)) : "Offline") +
          "</b></button>"
        );
      })
      .join("") || "<p>Define a region to see its readings here.</p>";
  if (lastMarkup !== markup) {
    el("signals").innerHTML = markup;
    lastMarkup = markup;
  }
}
export function fixtureEvents(d: Device, a: Region) {
  const transitions = [
    ["Standby", "Ready"],
    ["Ready", "Warning"],
    ["Warning", null],
    [null, "Ready"],
    ["Ready", "Warning"],
  ];
  return transitions
    .map(([previous, current], i) => ({
      ...eventFor(d, a, "synthetic", unknown("Graph fixture"), null, null, {
        previous,
        current,
        at: i * 4000,
      }),
      timestamp: new Date(1700000000000 + i * 4000).toISOString(),
    }))
    .reverse();
}
export function drawGraph(
  d: Device,
  regionId: string,
  example: boolean,
  enabled: boolean,
  target = "edges",
) {
  const a = d.regions.find((x) => x.id === regionId);
  if (!a) {
    put(target, "Add a region first.");
    return;
  }
  const data = example ? fixtureEvents(d, a) : d.events;
  const { last, edges } = graph(data, regionId);
  const names = [
    ...new Set([
      ...(example ? [] : a.examples.filter((e) => !e.held).map((e) => e.label)),
      ...edges.flatMap((e) => [e.from, e.to]),
      null,
    ]),
  ];
  const name = (v: string | null) => esc(v ?? "Unknown");
  const count = names.length;
  const h = Math.max(220, 80 * count);
  function coord(i: number) {
    return {
      x: 320 + 205 * Math.sin((2 * Math.PI * i) / count),
      y: h / 2 - (h / 2 - 44) * Math.cos((2 * Math.PI * i) / count),
    };
  }
  const links = edges
    .map((e) => {
      const p = coord(names.indexOf(e.from)),
        q = coord(names.indexOf(e.to));
      const dx = q.x - p.x,
        dy = q.y - p.y,
        len = Math.hypot(dx, dy) || 1;
      const cx = (p.x + q.x) / 2 + (dy / len) * 54,
        cy = (p.y + q.y) / 2 - (dx / len) * 54;
      const d = Math.max(Math.abs(q.x - cx) / 86, Math.abs(q.y - cy) / 25, 1);
      const tx = q.x - (q.x - cx) / d,
        ty = q.y - (q.y - cy) / d;
      return (
        '<path d="M' +
        p.x +
        " " +
        p.y +
        " Q" +
        cx +
        " " +
        cy +
        " " +
        tx +
        " " +
        ty +
        '" stroke="#7a889b" stroke-width="2" fill="none" marker-end="url(#tip)"/><text x="' +
        cx +
        '" y="' +
        cy +
        '" fill="#515158">×' +
        e.times.length +
        "</text>"
      );
    })
    .join("");
  const nodes = names
    .map((n, i) => {
      const { x, y } = coord(i),
        active = last && n === last.current_state;
      return (
        '<g transform="translate(' +
        x +
        " " +
        y +
        ')"><rect x="-82" y="-21" width="164" height="42" rx="10" fill="' +
        (active ? "#0071e3" : "#f5f5f7") +
        '" stroke="' +
        (n === null ? "#995503" : "#6585aa") +
        '"/><text y="6" fill="' +
        (active ? "#ffffff" : "#1d1d1f") +
        '">' +
        esc((n ?? "Unknown").slice(0, 16)) +
        "</text></g>"
      );
    })
    .join("");
  const sample = data.find((e) => e.region_id === regionId && e.event_type === "signal.observed");
  const elapsed =
    sample?.state_duration_ms !== undefined &&
    last &&
    sample.timestamp >= last.timestamp &&
    sample.current_state === last.current_state
      ? " · " + (sample.state_duration_ms / 1000).toFixed(1) + " s at last observation"
      : "";
  const note = last
    ? (example ? "Example edge · " : "Last confirmed · ") +
      name(last.current_state ?? null) +
      " from " +
      name(last.previous_state ?? null) +
      " at " +
      esc(last.timestamp) +
      elapsed
    : enabled
      ? "No confirmed transitions recorded."
      : "Confirmed transitions require the participant module and profile setting. Observations are excluded.";
  const description = example
    ? '<b class="amber">Synthetic graph fixture · excluded from events and exports</b>'
    : "";
  el(target).innerHTML =
    description +
    "<p>" +
    note +
    '</p><svg viewBox="0 0 640 ' +
    h +
    '" role="img" aria-label="Directed state graph with counts" text-anchor="middle"><defs><marker id="tip" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="#7a889b"/></marker></defs>' +
    links +
    nodes +
    "</svg>" +
    edges
      .map(
        (e) =>
          "<details><summary>" +
          name(e.from) +
          " → " +
          name(e.to) +
          " · " +
          e.times.length +
          "</summary><pre>" +
          e.times.map(esc).join("\n") +
          "</pre></details>",
      )
      .join("");
}
export function timeline(events: Observation[]) {
  const points = events
    .filter((e) => e.event_type === "signal.observed")
    .slice(0, 100)
    .reverse();
  const reliable = points.filter((x) => x.match.reliable).length;
  put(
    "coverage",
    points.length
      ? reliable + " matched or readable · " + (points.length - reliable) + " uncertain · oldest on left"
      : "No observations in this filter",
  );
  el("timeline").innerHTML = points
    .map(
      (o) =>
        '<span title="' +
        esc([new Date(o.timestamp).toLocaleTimeString(), o.region, display(o)].join(" · ")) +
        '" style="background:' +
        (o.match.reliable ? "#0071e3" : "#ae6306") +
        ";height:" +
        (o.evidence ? 12 + o.evidence.mean / 4 : 12) +
        '%"></span>',
    )
    .join("");
}
export function savings(
  checks: number,
  minutes: number,
  days: number,
  hourly: number,
  remains: number,
  cost: number,
) {
  const baseline = (checks * minutes * days) / 60;
  return { hours: baseline * (1 - remains / 100), net: baseline * (1 - remains / 100) * hourly - cost };
}
export function calculator() {
  const fields = ["checks", "minutes", "days", "hourly", "remaining", "cost"].map(input);
  const update = () => {
    if (fields.some((f) => !f.value || !f.checkValidity())) {
      put("hours", "—");
      put("savings", "Check the assumptions");
      return;
    }
    const [checks, mins, days, rate, percent, cost] = fields.map((f) => Number(f.value)),
      result = savings(checks, mins, days, rate, percent, cost);
    put("hours", result.hours.toFixed(1) + " h");
    put(
      "savings",
      result.net.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    );
  };
  for (const f of fields) f.oninput = update;
  update();
}
