import { el, put, show, esc, select, input } from "./ui.js";
import type { Device, Region } from "./types.js";
import { display, drawGraph } from "./views.js";
const tour = [
  [
    "What if your instrument has no API?",
    "StateLens learns what a light means from examples. Switch to Red to log a warning, or cover the light to see an unknown. Drag a box to sample a different area.",
    "Teach a color",
  ],
  [
    "Teach it what blue means",
    "Blue starts unrecognized. Name it, record three steady seconds and switch colors to test the new example. Fit region restores the LED crop.",
    "Try the API",
  ],
  [
    "From a light to a local event",
    "A log rule fires when the LED reads Warning, with a five-second cooldown. Share this synthetic feed with the local companion and fetch the latest event. No external actions.",
    "Read numbers",
  ],
  [
    "Read the instrument scale",
    "The digits change every two seconds. Select Dial and move the angle to test a calibrated red needle. Both readers use pixels inside the box.",
    "See evidence",
  ],
  [
    "What the prototype can prove",
    "Compare the saved synthetic run with a fresh browser check. The graph below uses a separate fixture until confirmed transitions are available.",
    "Back to start",
  ],
];
export function guide(step: number) {
  const [title, hint, next] = tour[step];
  document.body.dataset.step = String(step);
  for (const node of document.querySelectorAll<HTMLElement>("[data-step]")) {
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
    const response = await fetch("/evidence", { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.source !== "synthetic") throw Error();
    const { classification: c, digits, dials } = data.phase3;
    const pct = (n: number) => (100 * n).toFixed(2) + "%";
    el("jMetrics").innerHTML = [
      [pct(c.accuracy), "Accuracy · " + c.count + " crops"],
      [c.macroF1.toFixed(3), "Macro F1 · 5 classes"],
      [digits.correct + " / " + digits.total, "Exact numerical readings"],
      [dials.withinOneUnit + " / " + dials.total, "Dial within one unit"],
    ]
      .map(([v, k]) => "<div><strong>" + esc(v) + "</strong><span>" + esc(k) + "</span></div>")
      .join("");
  } catch {
    put("jMetrics", "Saved evidence unavailable. Try the local test bench.");
  }
}
export function resetGuide() {
  (el("jJson") as HTMLDetailsElement).open = false;
  put("jStatus", "Only the synthetic events and region metadata will be shared.");
  input("jAngle").value = "0";
  put("jValue", "0°");
  show("jResponse", false);
  put("jResponse", "");
  show("jStop", false);
  input("jRead").disabled = false;
  put("jRead", "Share & read local API");
}
