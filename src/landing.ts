import { agreement, predict, decide, reviewable } from "./adaptive.js";
import { model as reviewer, images, report } from "./weights.js";
import { renderFixture, defaults } from "./simulation.js";
import { readDigits } from "./digits.js";
import { gauge } from "./vision.js";
import { region } from "./model.js";
import { canvas, put, el, show, click } from "./ui.js";
import { instrument, synthetic, cropFrame } from "./capture.js";
import { train, sample, classify } from "./optics.js";
import { eventFor } from "./model.js";
import type { Device } from "./types.js";

export function landing(fixture: () => Device) {
  const choiceField = el("auditChoice") as HTMLSelectElement;
  for (const c of report.cases)
    choiceField.add(
      new Option(
        c.expected === null && c.primary.reliable
          ? "False accept"
          : c.condition[0].toUpperCase() + c.condition.slice(1),
      ),
    );
  function secondLook() {
    const i = choiceField.selectedIndex;
    const { x, primary, expected } = report.cases[i];
    const ctx = canvas("auditPixels").getContext("2d")!;
    const image = ctx.createImageData(16, 16);
    image.data.set(Uint8Array.from(atob(images[i]), (c) => c.charCodeAt(0)));
    ctx.putImageData(image, 0, 0);
    const next = decide(primary, reviewable(primary) ? predict(reviewer, x) : null);
    put(
      "auditAnswer",
      "Primary · " + (primary.label ?? "Unknown") + "   →   Review · " + (next ?? "Unknown"),
    );
    put(
      "auditReason",
      "Agreement · " +
        (agreement(primary, predict(reviewer, x), x) ?? "Unknown") +
        " · " +
        primary.reason +
        " · Reference · " +
        (expected ?? "Unknown"),
    );
  }
  choiceField.onchange = secondLook;
  secondLook();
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
  // Second hands-on demonstration. Keep its settings and samples independent of the tour.
  const sampleCanvas = canvas("instrumentDemo"),
    patchCanvas = document.createElement("canvas");
  const digits = Object.assign(region("Voltage", 0.2, 1 / 3, 0.6, 1 / 3), {
    mode: "digits" as const,
    digits: 4,
  });
  const dial = Object.assign(region("Dial", 0.25, 1 / 12, 0.5, 5 / 6), { mode: "gauge" as const });
  let example = 0,
    iteration = 0;
  function showExample() {
    const item = [roi, digits, dial][example];
    renderFixture(
      sampleCanvas,
      [iteration % 4, 4, 6][example],
      { ...defaults, angle: [0, 68, -54, 108][iteration % 4] },
      (iteration + 5) * 2000,
    );
    const frame = cropFrame(sampleCanvas, item, patchCanvas);
    let value: string | null;
    if (example === 0) value = classify(model, sample(frame, performance.now()), d.threshold).label;
    else if (example === 1) {
      const v = readDigits(frame, 4, false, 120);
      value = v === null ? null : v.toFixed(2) + " V";
    } else {
      const v = gauge(frame, -135, 135, 0, 100);
      value = v === null ? null : v.toFixed(1) + " %";
    }
    put("exampleName", ["Status light", "Seven-segment display", "Analog dial"][example]);
    put("exampleValue", value ?? "Unknown");
    put(
      "exampleText",
      [
        "Connect a visible indicator to a log or spoken alert, even on equipment without a data port.",
        "Read aligned digits and save timestamped voltage readings to a local file.",
        "Follow a red pointer on a calibrated scale. Readings depend on the angle and framing.",
      ][example],
    );
    put("changeExample", ["Change light", "Change digits", "Move needle"][example]);
    for (const b of el("examplesSwitch").querySelectorAll("button"))
      b.setAttribute("aria-pressed", String(b.dataset.reader === String(example)));
  }
  el("examplesSwitch").onclick = (event) => {
    const selected = (event.target as Element).closest("button")?.dataset.reader;
    if (selected === undefined) return;
    example = Number(selected);
    iteration = 0;
    showExample();
  };
  click("changeExample", () => {
    iteration++;
    showExample();
  });
  showExample();
  if (!instrument.complete) instrument.addEventListener("load", showExample, { once: true });
  const menu = el("menuToggle");
  const close = () => menu.setAttribute("aria-expanded", "false");
  click("menuToggle", () =>
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true")),
  );
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target as Node)) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      close();
      menu.focus();
    }
  });
  window.addEventListener("hashchange", close);
  const frame = document.querySelector(".showcase");
  if (frame && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          frame.classList.add("reveal");
          observer.disconnect();
        }
      },
      { threshold: 0.14 },
    );
    observer.observe(frame);
  }
  render();
  if (!instrument.complete) instrument.addEventListener("load", render, { once: true });
  instrument.addEventListener("error", () => put("heroType", "Artwork unavailable · synthetic lamp"), {
    once: true,
  });
}
