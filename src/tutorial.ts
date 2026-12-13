import { el, input, select, put, click, show } from "./ui.js";
import { extractTemporal, temporalEnabled } from "../personal/temporal.js";
import { createMachine } from "../personal/transitions.js";
import { sample, train, classify } from "./optics.js";
import { device, region, eventFor } from "./model.js";
import type { Sample, Observation } from "./types.js";

// Fixed inputs and contract assertions only. All feature and decision outputs
// belong to the installed participant modules. This fixture has no routing.
function timingCheck() {
  if (!temporalEnabled) return "Pending · enable your timing module and rebuild.";
  const samples: Sample[] = [];
  for (let t = 0; t <= 3000; t += samples.length % 2 ? 42 : 58) {
    const data = new Uint8ClampedArray(16).fill(t % 500 < 250 ? 255 : 0);
    samples.push(sample({ data, width: 2, height: 2 }, t));
  }
  const result = extractTemporal(samples);
  if (!result?.reliable || !result.vector.length || !result.vector.every(Number.isFinite))
    return "Review · expected a reliable, finite vector on the irregular 2 Hz fixture.";
  if (result.hz === undefined || !Number.isFinite(result.hz) || Math.abs(result.hz - 2) >= 0.15)
    return "Review · check the reported Hz against the 2 Hz fixture.";
  const model = train(
    [
      {
        label: "Pulse",
        samples,
        id: "check",
        created: "",
        recording: "test",
        conditions: "tutorial",
        source: "synthetic",
      },
    ],
    true,
  );
  const match = classify(model, samples.at(-1)!, 0.85, result);
  if (match.label !== "Pulse") return "Review · the trained signature failed to match its own example.";
  return (
    "Passed · irregular 2 Hz fixture trained and matched. Vector length " + result.vector.length + "."
  );
}
function decisionCheck() {
  const machine = createMachine();
  if (!machine) return "Pending · return your own machine and rebuild.";
  const d = device("Tutorial", "Synthetic fixture"),
    r = region("Test"),
    events: Observation[] = [];
  for (let t = 0; t < 6000; t += 50) {
    const match = {
      label: t === 1500 || t >= 3000 ? "B" : "A",
      reliable: true,
      similarity: 1,
      reason: "Tutorial fixture",
    };
    const decision = machine(match, t);
    if (decision) events.push(eventFor(d, r, "synthetic", match, null, null, decision));
  }
  const changes = events.filter((e) => e.current_state === "B");
  const e = changes[0];
  if (
    changes.length !== 1 ||
    e.previous_state !== "A" ||
    !Number.isFinite(e.sample_ms) ||
    e.sample_ms < 3000 ||
    e.sample_ms >= 6000
  )
    return "Review · expected exactly one A → B confirmation after 3000 ms. Check the spike at 1500 ms.";
  return "Passed · one state.changed event for A → B at " + e.sample_ms + " ms.";
}
export function tutorial(available: boolean) {
  const lessons = [
    ["lessonTime", "timeTask"],
    ["lessonChange", "changeTask"],
    ["lessonReview", "reviewTask"],
  ];
  function lesson(id: string) {
    for (const [name, panel] of lessons) {
      el(name).setAttribute("aria-pressed", String(id === name));
      show(panel, id === name);
    }
  }
  for (const [name] of lessons) click(name, () => lesson(name));
  lesson("lessonTime");
  select("gapAnswer").onchange = () =>
    put(
      "gapFeedback",
      select("gapAnswer").value === "missing"
        ? "Correct · missing time carries no brightness evidence. Explain your policy for gaps."
        : "Check whether you actually measured any pixels during that interval.",
    );
  select("regionAnswer").onchange = () =>
    put(
      "regionFeedback",
      select("regionAnswer").value === "fresh"
        ? "Correct · isolation prevents one device’s history from changing another’s decisions."
        : "Check the lifetime of each closure from createMachine().",
    );
  el("timeQuiz").onsubmit = (e) => {
    e.preventDefault();
    put(
      "timeHelp",
      input("timeHz").valueAsNumber !== 2
        ? "Check the interval between rises. How many 500 ms intervals fit in one second?"
        : input("timeDuty").valueAsNumber !== 0.4
          ? "The light stays on for 200 ms of each 500 ms cycle. Enter a fraction."
          : "Correct · 2 Hz and 0.40 duty. Consider what changes if one frame is missing.",
    );
  };
  el("changeQuiz").onsubmit = (e) => {
    e.preventDefault();
    put(
      "changeHelp",
      select("changeAnswer").value === "signal.observed"
        ? "Correct · a single observation does not confirm B. Your machine controls confirmation."
        : "Check again. A noisy sample by itself does not establish a change.",
    );
  };
  put("timeResult", "Timing · " + (temporalEnabled ? "enabled" : "pending"));
  put("changeResult", "Changes · " + (available ? "installed" : "pending"));
  click("testHooks", () => {
    for (const [id, check] of [
      ["timeResult", timingCheck],
      ["changeResult", decisionCheck],
    ] as const) {
      try {
        put(id, check());
      } catch {
        put(id, "Module raised an error. Run npm run verify:personal to inspect the failure.");
      }
    }
  });
}
