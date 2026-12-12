import { renderFixture, defaults } from "./simulation.js";
import { instrument, cropFrame } from "./capture.js";
import { sample, train, classify } from "./optics.js";
import { readDigits } from "./digits.js";
import { region } from "./model.js";
import { anchor, register, correct, gauge } from "./vision.js";
import { click, el, put, show, download, input, esc } from "./ui.js";

// Controlled component checks. No contact with saved profiles, user video, or a sponsor.
export async function syntheticChecks() {
  await instrument.decode();
  const c = document.createElement("canvas");
  c.width = 800;
  c.height = 480;
  const out = document.createElement("canvas"),
    preview = document.createElement("canvas");
  preview.width = 400;
  preview.height = 240;
  const ctx = preview.getContext("2d", { willReadFrequently: true })!;
  const small = () => {
    ctx.drawImage(c, 0, 0, 400, 240);
    return ctx.getImageData(0, 0, 400, 240);
  };
  const led = region("Test", 0.421, 0.68, 0.015, 0.024);
  renderFixture(c, 0, defaults, 0);
  const fixed = anchor(small(), [led]);
  if (!fixed) throw Error("No anchor");
  const model = train(
    ["green", "red"].map((label, i) => {
      renderFixture(c, i, defaults, 0);
      return {
        label,
        created: "",
        id: String(i),
        conditions: "fixture",
        source: "synthetic",
        recording: "fixture",
        samples: [sample(cropFrame(c, led, out), 0)],
      };
    }),
  );
  const checks: { name: string; passed: number; total: number }[] = [];
  const result = (name: string, passed: number, total: number) => {
    checks.push({ name, passed, total });
  };
  const timings: number[] = [];
  let correctLabels = 0,
    shifts = 0;
  const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
  for (let i = 0; i < 48; i++) {
    const offset = 2 * (((i * 7) % 17) - 8),
      light = [60, 78, 92, 100][Math.floor(i / 4) % 4],
      noise = (i % 3) * 5;
    const index = i % 4,
      expected = ["green", "red", null, null][index];
    renderFixture(c, index, { ...defaults, offset, light, noise }, i * 50);
    const begin = performance.now();
    const pose = register(small(), fixed);
    const patch = cropFrame(c, { ...led, x: led.x + pose.dx, y: led.y + pose.dy }, out);
    correct(patch, pose.gain);
    const match = classify(model, sample(patch, i * 50), 0.85);
    timings.push(performance.now() - begin);
    if (!pose.issue && match.label === expected) correctLabels++;
    if (!pose.issue && Math.abs(pose.dx * 800 - offset) <= 2 && Math.abs(pose.dy * 480) <= 2) shifts++;
    if (i % 4 === 0) await pause();
  }
  result("Position within 2 px", shifts, 48);
  result("Color or rejection under stress", correctLabels, 48);
  renderFixture(c, 0, { ...defaults, occluded: true }, 0);
  result("Blocked scene rejected", Number(!!register(small(), fixed).issue), 1);
  const dial = region("Dial", 0.25, 1 / 12, 0.5, 5 / 6);
  dial.mode = "gauge";
  const digits = region("Digits", 0.2, 1 / 3, 0.6, 1 / 3);
  digits.mode = "digits";
  let good = 0,
    maxError = 0;
  for (let i = 0; i <= 30; i++) {
    renderFixture(c, 6, { ...defaults, angle: -135 + i * 9 }, 0);
    const num = gauge(cropFrame(c, dial, out), -135, 135, 0, 100);
    if (num !== null) {
      const error = Math.abs(num - (i / 30) * 100);
      maxError = Math.max(maxError, error);
      if (error <= 0.5) good++;
    }
    if (i % 5 === 0) await pause();
  }
  result("Dial within 0.5 units", good, 31);
  good = 0;
  for (let i = 0; i < 20; i++) {
    renderFixture(c, 4, { ...defaults, light: i >= 10 ? 45 : 100 }, i * 2000);
    const num = readDigits(cropFrame(c, digits, out), 4, false, 0);
    if (num !== null && Math.abs(num - (12.4 + (i % 10) * 0.01)) < 0.001) good++;
  }
  result("Aligned digit strings", good, 20);
  timings.sort((a, b) => a - b);
  return {
    source: "synthetic",
    checks,
    workload: "48 single-LED frames, 800x480, registration + ROI + classification only",
    medianMs: timings[24],
    p95Ms: timings[45],
    dialMaxAbsoluteError: maxError,
    temporalEnabled: false,
  };
}

function scorePanel(data: unknown) {
  function rate(v: unknown) {
    if (v === null) return "N/A";
    if (typeof v !== "number" || v < 0 || v > 1) throw Error("Invalid metric");
    return (v * 100).toFixed(1) + "%";
  }
  if (
    !data ||
    typeof data !== "object" ||
    !("partition" in data) ||
    !["test", "validation"].includes(String(data.partition))
  )
    throw Error();
  const report = data as {
    partition: string;
    sources?: string[];
    temporalEnabled?: boolean;
    baseline?: { overall: Record<string, number> };
    candidate?: { overall: Record<string, number> };
  };
  if (!report.baseline?.overall) throw Error();
  const items = [
    ["Baseline", report.baseline],
    ["Candidate", report.candidate],
  ] as const;
  return (
    "<p>Imported " +
    esc(report.partition) +
    " report · " +
    (report.sources ? esc(report.sources.join(", ")) + " · " : "") +
    (report.temporalEnabled ? "temporal baseline · " : "") +
    "verify provenance before citing.</p>" +
    items
      .map(([label, model]) => {
        if (!model) return "<p>No candidate in this report.</p>";
        const m = model.overall;
        if (!Number.isSafeInteger(m.count) || m.count <= 0 || m.count !== report.baseline?.overall.count)
          throw Error();
        const ms = (val: unknown) =>
          typeof val === "number" && Number.isFinite(val) && val >= 0 ? val.toFixed(2) + " ms" : "N/A";
        const groups = (
          model as {
            byCondition?: { condition: string; count: number; accuracy: number; macroF1: number }[];
          }
        ).byCondition;
        const details = groups?.length
          ? "<details><summary>By condition</summary>" +
            groups
              .slice(0, 100)
              .map((c) => {
                if (typeof c.condition !== "string" || !Number.isSafeInteger(c.count) || c.count < 1)
                  throw Error();
                return (
                  "<p>" +
                  esc(c.condition) +
                  " · " +
                  c.count +
                  " cases · Accuracy " +
                  rate(c.accuracy) +
                  " · Macro F1 " +
                  rate(c.macroF1) +
                  "</p>"
                );
              })
              .join("") +
            "</details>"
          : "";
        return (
          '<div class="item"><strong>' +
          label +
          " · " +
          m.count +
          " cases</strong><p>Accuracy " +
          rate(m.accuracy) +
          " · Macro F1 " +
          rate(m.macroF1) +
          " · Unknown rejection " +
          rate(m.unknownRejection) +
          "</p><p>Latency · median " +
          ms(m.p50Ms) +
          " · p95 " +
          ms(m.p95Ms) +
          "</p>" +
          details +
          "</div>"
        );
      })
      .join("")
  );
}
export function lab() {
  let output: Awaited<ReturnType<typeof syntheticChecks>> | undefined;
  click("runChecks", async () => {
    input("runChecks").disabled = true;
    show("saveChecks", false);
    put("checkResults", "Processing synthetic frames…");
    try {
      output = await syntheticChecks();
      el("checkResults").innerHTML =
        output.checks
          .map(
            (c) =>
              '<div class="item between"><span>' +
              c.name +
              '</span><meter aria-label="' +
              esc(c.name) +
              '" min="0" max="' +
              c.total +
              '" value="' +
              c.passed +
              '"></meter><strong class="' +
              (c.passed === c.total ? "" : "amber") +
              '">' +
              c.passed +
              " / " +
              c.total +
              "</strong></div>",
          )
          .join("") +
        "<p>Registration and classification · median " +
        output.medianMs.toFixed(2) +
        " ms · p95 " +
        output.p95Ms.toFixed(2) +
        " ms per fixture frame. Excludes capture, drawing and event delivery.</p>";
      show("saveChecks");
    } catch {
      put("checkResults", "Unable to process the synthetic fixture. Reload the local app.");
    } finally {
      input("runChecks").disabled = false;
    }
  });
  click("saveChecks", () => download("synthetic-checks.json", output));
  click("loadScore", () => input("scoreFile").click());
  input("scoreFile").onchange = async () => {
    const file = input("scoreFile").files?.[0];
    if (!file) return;
    try {
      if (file.size > 8 * 1024 * 1024) throw Error();
      el("scores").innerHTML = scorePanel(JSON.parse(await file.text()));
    } catch {
      put("scores", "Choose an unmodified JSON report from tools/score.mjs under 8 MB.");
    }
    input("scoreFile").value = "";
  };
}
