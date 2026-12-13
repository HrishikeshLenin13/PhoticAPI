import { standalone, savedEvidence } from "./environment.js";
import { el, put, show, esc, select, input } from "./ui.js";
import type { Device, Region } from "./types.js";
import { display, drawGraph } from "./views.js";
const tour = [
  [
    "Watch a light become an event",
    "Select Red to log a warning. Cover the light to get Unknown. The outline marks the pixels the reader sees.",
    "Teach a color",
  ],
  [
    "Teach it what blue means",
    "Blue starts as Unknown. Record three seconds as Standby or edit the label below. Switch to Green and back to test it.",
    "Try the API",
  ],
  [
    standalone ? "From a light to a browser event" : "From a light to a local event",
    standalone
      ? "Warning triggers a log rule with a five-second cooldown. Select Read browser API for a live event. The full studio also supports HTTP and streaming."
      : "Warning triggers a log rule with a five-second cooldown. Select Share & read local API to fetch this session’s event from the local server.",
    "Read numbers",
  ],
  [
    "Read the instrument scale",
    "Watch the last digit change. Select Dial and move the angle to compare the needle with the reading.",
    "Advanced evidence",
  ],
  [
    "Inside the Optical State Compiler",
    "Compare the new light test with the original set. Run a fresh optical check in this browser. The graph uses separate sample events.",
    "Back to start",
  ],
];
export function guide(step: number) {
  const [title, hint, next] = tour[step];
  document.body.dataset.step = String(step);
  for (const node of document.querySelectorAll<HTMLElement>("button[data-step]")) {
    if (node.dataset.step === String(step)) node.setAttribute("aria-current", "step");
    else node.removeAttribute("aria-current");
  }
  put("jTitle", title);
  put("jHint", hint);
  put("jNextName", next);
}
export function indicators(r?: Region) {
  const i = select("pattern").selectedIndex;
  for (const button of document.querySelectorAll<HTMLElement>("[data-pattern]"))
    button.setAttribute("aria-pressed", String(button.dataset.pattern === String(i)));
  show("jDial", i === 6);
  put(
    "jInstrument",
    i === 6 ? "Calibrated dial" : i === 4 ? "Seven-segment voltmeter" : "Bench power supply",
  );
  put("jGroup", r?.name ?? "");
}
export function present(d: Device) {
  const last = d.events[0];
  put("jCount", d.events.length + " retained");
  const alert = d.events.find((e) => e.event_type === "rule.fired");
  put(
    "jAlert",
    alert
      ? "Last alert · " + alert.message + " · " + new Date(alert.timestamp).toLocaleTimeString()
      : "Rule armed · Warning → log alert",
  );
  el("jAlert").classList.toggle("triggered", !!alert);
  put("jPayload", last ? JSON.stringify(last, null, 2) : "Waiting for the first observation…");
  el("jList").innerHTML = d.events
    .slice(0, 3)
    .map(
      (e) =>
        '<div class="item between"><code>' +
        esc(e.event_type) +
        "</code><strong>" +
        esc(display(e)) +
        "</strong><time>" +
        esc(new Date(e.timestamp).toLocaleTimeString()) +
        "</time></div>",
    )
    .join("");
}
export async function proof(d: Device) {
  drawGraph(d, d.regions[0].id, true, false, "jEdges");
  put("jMetrics", "Reading saved results…");
  try {
    const data = await savedEvidence();
    if (data.source !== "synthetic") throw Error();
    const c = data.holdout.photic,
      old = data.holdout.phase4;
    const pct = (n: number) => (100 * n).toFixed(2) + "%";
    el("jMetrics").innerHTML = [
      [
        pct(c.classification.accuracy),
        "Holdout · " + c.counts.correct + " / " + c.counts.n + " synthetic crops",
      ],
      [
        old.groups.dim.correct + " → " + c.groups.dim.correct,
        "Dim matches / " + c.groups.dim.n + " · " + c.groups.dim.missed + " missed",
      ],
      [old.counts.falseAccept + " → " + c.counts.falseAccept, "False accepts / 6000 unknowns"],
      [
        pct(data.replay.phase4.classification.accuracy) +
          " → " +
          pct(data.replay.photic.classification.accuracy),
        "Earlier 7200 crops · separate original set of " + data.phase4.classification.count + " in JSON",
      ],
    ]
      .map(([v, k]) => "<div><strong>" + esc(v) + "</strong><span>" + esc(k) + "</span></div>")
      .join("");
  } catch {
    put("jMetrics", "Saved evidence unavailable. Try the local test bench.");
  }
}
export function resetGuide() {
  (el("jJson") as HTMLDetailsElement).open = false;
  put(
    "jStatus",
    standalone
      ? "In this tab only · no server connection"
      : "Only the synthetic events and region metadata will be shared.",
  );
  input("jAngle").value = "0";
  put("jValue", "0°");
  show("jResponse", false);
  put("jResponse", "");
  show("jStop", false);
  input("jRead").disabled = false;
  put("jRead", standalone ? "Read browser API" : "Share & read local API");
}
