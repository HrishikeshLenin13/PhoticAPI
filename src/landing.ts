import { canvas, put, el, show, click } from "./ui.js";
import { instrument, synthetic, cropFrame } from "./capture.js";
import { train, sample, classify } from "./optics.js";
import { eventFor } from "./model.js";
import type { Device } from "./types.js";

export function landing(fixture: () => Device) {
  const feed = canvas("heroFeed"),
    crop = canvas("heroCrop");
  let choice = 0;
  const d = fixture(),
    roi = d.regions[0],
    model = train(roi.examples);
  function render() {
    synthetic(feed, choice, 0, true);
    const patch = sample(cropFrame(feed, roi, crop), performance.now());
    const match = classify(model, patch, d.threshold);
    const event = eventFor(d, roi, "synthetic", match, patch, null);
    put("heroRgb", event.evidence!.rgb.join(" "));
    put("heroType", event.event_type);
    put("heroState", match.label ?? "Unknown");
    el("heroState").classList.toggle("uncertain", !match.reliable);
    put("heroJson", JSON.stringify(event, null, 2));
    for (const b of el("switches").querySelectorAll<HTMLButtonElement>("button")) {
      b.setAttribute("aria-pressed", String(b.dataset.lamp === String(choice)));
    }
  }
  el("switches").onclick = (e) => {
    const i = (e.target as Element).closest("button")?.dataset.lamp;
    if (i === undefined) return;
    choice = Number(i);
    render();
  };
  click("inspect", () => {
    const open = el("heroJson").hidden;
    show("heroJson", open);
    el("inspect").setAttribute("aria-expanded", String(open));
  });
  render();
  if (!instrument.complete) instrument.addEventListener("load", render, { once: true });
  instrument.addEventListener("error", () => put("heroType", "Artwork unavailable · synthetic lamp"), {
    once: true,
  });
}
