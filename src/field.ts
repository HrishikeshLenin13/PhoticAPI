import { el, input, select, put, show, click, download } from "./ui.js";
import { measure, report, summarize, type Trial } from "./trials.js";
import type { Device, Region, Observation, Source } from "./types.js";
type Context = {
  device: Device;
  region?: Region;
  source: Source | null;
  ready: boolean;
  recording: boolean;
  monitoring: boolean;
  session: string;
};
export function field(context: () => Context, back: () => void) {
  const trials: Trial[] = [];
  const form = el("fieldForm") as HTMLFormElement;
  let active: Trial | undefined,
    start = 0,
    timer = 0,
    scope = "",
    count = 0;
  const status = (s: string) => put("fieldStatus", s);
  function refresh() {
    const { device, region, source, ready, monitoring, recording } = context();
    const connected = !!source && ready;
    const trained = !!region && (region.mode !== "color" || region.examples.some((e) => !e.held));
    const ok = connected && trained && monitoring && !recording;
    put(
      "fieldSource",
      source === "camera"
        ? "Camera · verify target"
        : source === "synthetic"
          ? "Synthetic fixture"
          : source === "replay"
            ? "Video replay"
            : "Disconnected",
    );
    put(
      "fieldSetup",
      !connected
        ? "Connect a camera and wait for a live frame. Use a fixture only for rehearsal."
        : !region
          ? "Select or draw a region on the image."
          : recording
            ? "Finish teaching before measuring."
            : !trained
              ? "Record a labeled training example first."
              : !monitoring
                ? "Choose Start monitoring above, then return here."
                : device.name + " · " + region.name + " · " + region.mode,
    );
    put(
      "trialGuide",
      !region
        ? "Choose a region in Monitor to see alignment guidance."
        : region.mode === "digits"
          ? "Frame equal-width seven-segment cells. Read the value yourself before starting. A missing reading counts against exact agreement."
          : region.mode === "gauge"
            ? "Check the center, red pointer and two calibration endpoints. Enter a reference in the same unit."
            : device.timing
              ? "Use a separate recording of the pattern and a reference clock. Never infer the period from the model’s answer."
              : "Use a tight crop. Teach the verified appearance in a separate recording. For a cover or a new color, mark the reference unknown before starting.",
    );
    const numeric = region?.mode !== "color";
    input("fieldTruth").type = numeric ? "number" : "text";
    put("fieldLabel", numeric ? "Reference reading " + (region?.unit ?? "") : "Exact reference label");
    put(
      "fieldKnown",
      !numeric && region
        ? "Taught labels · " +
            [...new Set(region.examples.filter((e) => !e.held).map((e) => e.label))].join(" / ")
        : "Read the scale independently.",
    );
    show("fieldCamera", source === "camera");
    select("fieldOrigin").disabled = source !== "camera";
    input("fieldTruth").disabled = input("fieldUnknown").checked;
    (el("fieldInputs") as HTMLFieldSetElement).disabled = !!active;
    input("fieldStart").disabled = !ok || !!active;
    input("fieldExport").disabled = !trials.length || !!active;
    input("fieldReset").disabled = !trials.length || !!active;
    show("fieldStop", !!active);
    show("fieldProgress", !!active);
    show("fieldClock", !!active);
    if (!active) {
      const stats = summarize(trials);
      const detail =
        "accuracy" in stats && stats.accuracy != null
          ? " · " + (stats.accuracy * 100).toFixed(1) + "% exact"
          : "meanAbsoluteError" in stats && stats.meanAbsoluteError != null
            ? " · MAE " +
              stats.meanAbsoluteError.toFixed(3) +
              " " +
              stats.unit +
              " · " +
              stats.exactMatches +
              " exact · " +
              stats.unreadable +
              " unreadable"
            : "";
      put(
        "fieldStats",
        stats.intervals +
          " complete · " +
          stats.excluded +
          " interrupted · " +
          stats.frames +
          " scored frames" +
          detail,
      );
      put(
        "fieldErrors",
        stats.frames
          ? stats.missedKnown +
              " missed of " +
              stats.known +
              " known · " +
              stats.falseAccepts +
              " accepted of " +
              stats.unknown +
              " unknown"
          : "Waiting for a complete interval.",
      );
    }
  }
  function stop(reason: string | null) {
    if (!active) return;
    clearInterval(timer);
    const t = active;
    t.elapsedMs = performance.now() - start;
    t.interrupted =
      reason ||
      (!t.rows.length ||
      t.elapsedMs - (t.rows.at(-1)?.elapsedMs ?? 0) > 1500 ||
      t.elapsedMs > t.seconds * 1000 + 1500
        ? "Interrupted frame stream"
        : null);
    trials.push(t);
    active = undefined;
    status(
      t.interrupted
        ? "Excluded · " + t.interrupted
        : "Saved in this tab · " + t.rows.length + " frames. Enter the next reference or export.",
    );
    input("fieldTruth").value = "";
    input("fieldUnknown").checked = false;
    refresh();
  }
  function tick() {
    if (!active) return;
    const elapsed = performance.now() - start;
    if (document.hidden) return stop("Tab hidden");
    if (elapsed >= active.seconds * 1000) return stop(null);
    if (elapsed - (active.rows.at(-1)?.elapsedMs ?? 0) > 1500) return stop("Frame stream stalled");
    (el("fieldProgress") as HTMLProgressElement).value = elapsed / (1000 * active.seconds);
    put(
      "fieldClock",
      ((active.seconds * 1000 - elapsed) / 1000).toFixed(1) +
        " s left · " +
        active.rows.length +
        " frames",
    );
  }
  click("fieldBack", back);
  click("fieldStop", () => stop("Stopped by operator"));
  click("fieldExport", () => download("photicapi-benchmark.json", report(trials)));
  click("fieldReset", () => {
    if (active || !confirm("Clear this tab’s benchmark data? Export it first if needed.")) return;
    trials.length = 0;
    count = 0;
    scope = "";
    form.reset();
    refresh();
    status("Bench cleared.");
  });
  input("fieldUnknown").onchange = refresh;
  form.onsubmit = (e) => {
    e.preventDefault();
    const { device, region, source, ready, monitoring, recording, session } = context();
    if (active || !source || !region || !ready || !monitoring || recording || document.hidden) return;
    const origin = source === "camera" ? select("fieldOrigin").value : source;
    const group = input("fieldGroup").value.trim(),
      condition = input("fieldCondition").value.trim();
    const truth = input("fieldTruth").value.trim();
    const expected = input("fieldUnknown").checked
      ? null
      : region.mode === "color"
        ? truth
        : Number(truth);
    if (!origin || !condition || !group || (expected !== null && !truth))
      return status("Enter the source, recording group, condition and independent reference.");
    if (typeof expected === "string" && !region.examples.some((e) => !e.held && e.label === expected))
      return status("Use an exact taught label or mark the reference unknown.");
    const targetFps = Number(select("fps").value);
    const key = JSON.stringify([
      targetFps,
      device.confirmations,
      device.id,
      session,
      source,
      origin,
      region,
      device.threshold,
      device.timing,
    ]);
    if (scope && scope !== key)
      return status("Different input or calibration. Export and clear the previous report first.");
    const seconds = input("fieldSeconds").valueAsNumber;
    if (trials.length >= 200 || count + seconds * targetFps > 60000)
      return status("Session limit. Export and clear before continuing.");
    scope = key;
    const { x, y, w, h, scale, inverted, checkAppearance, cutoff, autoCutoff, digits } = region;
    active = {
      category: device.category,
      calibration: {
        x,
        y,
        w,
        h,
        scale: scale?.slice() as Region["scale"],
        inverted,
        checkAppearance,
        cutoff,
        autoCutoff,
        digits,
        trainingCount: region.examples.filter((e) => !e.held).length,
        confirmedStates: !!device.confirmations,
      },
      source,
      origin,
      group,
      condition,
      region: region.name,
      mode: region.mode,
      unit: region.unit,
      threshold: device.threshold,
      temporal: !!device.timing,
      targetFps,
      expected,
      seconds,
      started: new Date().toISOString(),
      elapsedMs: 0,
      interrupted: null,
      rows: [],
    };
    start = performance.now();
    status("Measuring · keep this tab visible and the target steady.");
    refresh();
    tick();
    timer = window.setInterval(tick, 100);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop("Tab hidden");
  });
  return {
    refresh,
    stop,
    get active() {
      return !!active;
    },
    add(event: Observation, ms: number) {
      if (!active) return;
      const elapsed = performance.now() - start;
      if (elapsed >= active.seconds * 1000) return stop(null);
      if (elapsed - (active.rows.at(-1)?.elapsedMs ?? 0) > 1500) return stop("Frame stream stalled");
      if (event.source !== active.source || count >= 60000)
        return stop("Input changed or session limit reached");
      active.rows.push(measure(event, elapsed, ms));
      count++;
    },
  };
}
