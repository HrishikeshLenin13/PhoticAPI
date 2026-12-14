import { review } from "./review.js";
import { features, reviewable } from "./adaptive.js";
import { workspace } from "./workspace.js";
import { clientExample } from "./clients.js";
import { landing } from "./landing.js";
import { standalone, savedEvidence } from "./environment.js";
import { tutorial } from "./tutorial.js";
import { field } from "./field.js";
import { guide, indicators, present, proof, resetGuide } from "./judge.js";
import { Publisher } from "./publisher.js";
import { lab } from "./lab.js";
import { twin, display, drawGraph, timeline, calculator } from "./views.js";
import { importProfile, validEvent } from "./profiles.js";
import { RuleClock } from "./automation.js";
import { defaults, renderFixture } from "./simulation.js";
import { anchor, register, correct, suggest, neutral, gauge } from "./vision.js";
import { compare } from "./insight.js";
import { el, input, select, canvas, show, put, click, esc, toast, download, plot } from "./ui.js";
import { all, save, exclusive } from "./storage.js";
import { sample, train, classify, unknown } from "./optics.js";
import { readDigits } from "./digits.js";
import { device, region, constrain, csv, eventFor, append, schema, annotateState } from "./model.js";
import { synthetic, Capture, cropFrame } from "./capture.js";
import { createMachine } from "../personal/transitions.js";
import { extractTemporal, temporalEnabled } from "../personal/temporal.js";
import type { Device, Source, Region, Observation, Sample, Rule, Machine, Decision } from "./types.js";
const capture = new Capture(),
  feed = canvas("feed"),
  video = capture.video;
let devices: Device[] = [],
  d: Device,
  r: Region | undefined,
  source: Source | null = null,
  monitoring = false,
  judging = false,
  sharing = false;
let publisher: Publisher | undefined;
const loadProfiles = () =>
  all(() => toast("Skipped a damaged local profile. Your other devices remain available."));
let run = "",
  session = "",
  record: { held: boolean; label: string; samples: Sample[]; region: Region } | null = null;
let lastTick = 0,
  lastFrameAt = 0,
  lastMedia = -1,
  lastLog = -Infinity,
  fpsStart = 0,
  nFrames = 0,
  lastUI = 0;
let ready = false,
  pending = false;
const observations = new Map<string, Observation>(),
  confirmed = new Map<string, Decision>(),
  clock = new RuleClock();
const peers = new Map<string, Observation>();
const channel =
  !standalone && "BroadcastChannel" in window ? new BroadcastChannel("statelens-local") : null;
function fleet() {
  const current = [...peers.values()].filter((o) => Date.now() - Date.parse(o.timestamp) < 3000);
  el("fleet").innerHTML = current.length
    ? "<h3>Monitoring in other windows</h3>" +
      current
        .map(
          (o) =>
            '<div class="between item"><strong>' +
            esc(devices.find((x) => x.id === o.device_id)?.name ?? "Device") +
            " · " +
            esc(o.region) +
            "</strong><code>" +
            esc(o.source) +
            " · " +
            esc(display(o)) +
            "</code></div>",
        )
        .join("")
    : "";
}
if (channel)
  channel.onmessage = async ({ data }) => {
    if (judging) return;
    if (data?.refresh) {
      try {
        devices = (await loadProfiles()).map((x) => (x.id === d?.id && !el("studio").hidden ? d : x));
        if (!el("devices").hidden) cards();
        else if (d) desk?.update(devices, d.id);
        if (!el("rules").hidden && d) rules();
      } catch {
        toast("Could not refresh device list.");
      }
      return;
    }
    if (data?.offline) {
      for (const [key, e] of peers) if (e.device_id === data.offline) peers.delete(key);
      return;
    }
    if (
      data &&
      peers.size < 512 &&
      validEvent(data, data.device_id) &&
      data.event_type === "signal.observed"
    )
      peers.set(data.device_id + "/" + data.region_id, data);
  };
setInterval(() => {
  for (const [key, event] of peers) {
    const age = Date.now() - Date.parse(event.timestamp);
    if (age > 3000 || age < 0) peers.delete(key);
  }
  if (!el("devices").hidden) fleet();
}, 1250);
const preview = document.createElement("canvas");
function smallFrame() {
  const height = Math.max(1, Math.min(1200, Math.round((400 * feed.height) / feed.width)));
  if (preview.width !== 400 || height !== preview.height) {
    preview.width = 400;
    preview.height = height;
  }
  const ctx = preview.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(feed, 0, 0, 400, height);
  return ctx.getImageData(0, 0, 400, height);
}
let reference: ReturnType<typeof anchor> = null,
  alignment = neutral,
  scene = { ...defaults },
  fixtureStart = 0;
function unlock() {
  reference = null;
  alignment = neutral;
  el("boxes").style.transform = "";
  put("lock", "Lock scene");
  el("lock").setAttribute("aria-pressed", "false");
  put("alignment", "Anchor lighting and position");
}
click("lock", () => {
  if (reference) {
    unlock();
    resetTrace();
    return;
  }
  if (!ready) return;
  reference = anchor(smallFrame(), d.regions);
  if (!reference) {
    toast("Keep some textured area around the signal to lock this scene.");
    return;
  }
  put("lock", "Unlock scene");
  el("lock").setAttribute("aria-pressed", "true");
  resetTrace();
});
click("find", () => {
  if (!ready) return;
  const pick = suggest(smallFrame()).find(
    (x) => !d.regions.some((a) => Math.abs(a.x - x.x) < 0.02 && Math.abs(a.y - x.y) < 0.02),
  );
  if (!pick) {
    toast("No new isolated color found. Draw a region manually.");
    return;
  }
  const a = region("Indicator " + (d.regions.length + 1), pick.x, pick.y, pick.w, pick.h);
  constrain(a);
  add(a);
  toast("Suggested a bright area. Verify the crop before teaching.");
});
click("stress", () => {
  show("scene", el("scene").hidden);
  el("stress").setAttribute("aria-expanded", String(!el("scene").hidden));
});
const knobs = ["light", "noise", "offset", "hz", "duty", "angle"] as const;
function resetScene() {
  scene = { ...defaults };
  fixtureStart = performance.now();
  for (const key of knobs) input(key).value = String(scene[key]);
  input("occluded").checked = false;
}
for (const key of knobs)
  input(key).onchange = () => {
    if (input(key).value && input(key).checkValidity()) scene[key] = Number(input(key).value);
    else input(key).value = String(scene[key]);
  };
input("occluded").onchange = () => {
  scene.occluded = input("occluded").checked;
};
click("resetScene", resetScene);
el("signals").onclick = (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-focus]")?.dataset.focus;
  if (id) choose(d.regions.find((a) => a.id === id));
};
function steps() {
  const done = [
    !!source,
    d.regions.length > 0,
    d.regions.length > 0 &&
      d.regions.every((a) => a.mode !== "color" || a.examples.some((x) => !x.held)),
    monitoring,
  ];
  for (const [i, node] of [...el("setup").children].entries()) {
    node.classList.toggle("done", done[i]);
    node.classList.toggle("next", done.indexOf(false) === i);
  }
}
calculator();
lab();
const advisor = standalone ? null : review();
const desk = standalone ? null : workspace();
const transitionReady = createMachine() !== null;
tutorial(transitionReady);
function newMachine() {
  return d.confirmations && transitionReady ? createMachine() : null;
}
function recognitionOptions() {
  show("timingControl", temporalEnabled || !!d.timing);
  show("stateControl", transitionReady || !!d.confirmations);
  input("timing").checked = !!d.timing;
  input("confirmations").checked = !!d.confirmations;
  const triggers = select("trigger");
  triggers.querySelectorAll("[data-decision]").forEach((item) => {
    item.remove();
  });
  if (transitionReady && d.confirmations)
    for (const trigger of ["changed", "entered", "exited", "maintained"]) {
      const option = new Option("State " + trigger, trigger);
      option.dataset.decision = "true";
      triggers.add(option);
    }
  triggers.selectedIndex = 0;
  triggers.dispatchEvent(new Event("change"));
}
for (const option of ["timing", "confirmations"] as const) {
  input(option).onchange = () => {
    if (input(option).checked && !(option === "timing" ? temporalEnabled : transitionReady)) {
      input(option).checked = false;
      return;
    }
    monitor(false);
    resetTrace();
    d[option] = input(option).checked;
    recognitionOptions();
    editor();
    void persist();
    toast("Recognition settings saved. Review examples and restart monitoring.");
  };
}
type Trace = {
  samples: Sample[];
  values: (number | null)[];
  machine: Machine | null;
  model: ReturnType<typeof train>;
  crop: HTMLCanvasElement;
};
const traces = new Map<string, Trace>();
function trace(target: Region) {
  let tr = traces.get(target.id);
  if (!tr) {
    tr = {
      samples: [],
      values: [],
      machine: newMachine(),
      model: train(target.examples, !!d.timing, target.checkAppearance),
      crop: document.createElement("canvas"),
    };
    traces.set(target.id, tr);
  }
  return tr;
}
const persist = (refresh = false) =>
  judging
    ? Promise.resolve()
    : save(d)
        .then(() => {
          if (refresh) channel?.postMessage({ refresh: true });
        })
        .catch(() => toast("Could not save. Export your data and check browser storage."));
const pattern = () => select("pattern").selectedIndex;
const fixtureMode = () => (pattern() === 4 ? "digits" : pattern() === 6 ? "gauge" : "color");
const currentSource = () =>
  source === "camera"
    ? "Camera"
    : source === "replay"
      ? "Video replay"
      : source === "synthetic"
        ? "Synthetic"
        : "Disconnected";
const bench = field(
  () => ({
    device: d,
    region: r,
    source,
    session,
    monitoring,
    recording: !!record,
    ready: ready && !(source === "replay" && video.paused),
  }),
  () => tab("observe"),
);
function blank() {
  el("result").classList.remove("uncertain");
  put("channels", "");
  put("captureTip", "");
  put("result", "Sampling…");
  put("reason", "Select a source and region");
  canvas("crop").getContext("2d")!.clearRect(0, 0, 32, 32);
  plot([], false);
}
function resetTrace() {
  bench.stop("Capture reset");
  traces.clear();
  confirmed.clear();
  observations.clear();
  clock.reset();
  lastMedia = -1;
  lastLog = -Infinity;
  lastTick = 0;
  lastFrameAt = 0;
  fpsStart = performance.now();
  nFrames = 0;
  put("rate", "");
  blank();
  if (record) {
    record = null;
    put("record", "Record 3s");
    lessonAction();
    toast("Example canceled because the input changed.");
  }
}
function monitor(on: boolean) {
  monitoring = on;
  if (!on) bench.stop("Monitoring stopped");
  if (!el("field").hidden) bench.refresh();
  clock.reset();
  confirmed.clear();
  if (!on && d && !judging) channel?.postMessage({ offline: d.id });
  steps();
  if (d) twin(d, observations, source, monitoring);
  if (sharing) sync([]);
  for (const [key, kind] of [
    ["camera", "camera"],
    ["upload", "replay"],
    ["fixture", "synthetic"],
  ])
    el(key).setAttribute("aria-pressed", String(source === kind));
  put("monitor", on ? "Stop monitoring" : "Start monitoring");
  el("monitor").classList.toggle("primary", !on);
  put(
    "health",
    on ? currentSource() + " · Logging" : source ? currentSource() + " · Preview" : "Disconnected",
  );
  put("source", currentSource() + (on ? " · Logging" : source ? " · Preview" : ""));
  lastLog = -Infinity;
  for (const tr of traces.values()) tr.machine = newMachine();
}
function disconnect() {
  drag = null;
  capture.close();
  unlock();
  show("visionControls", false);
  observations.clear();
  source = null;
  pending = false;
  el("stage").removeAttribute("aria-busy");
  ready = false;
  monitor(false);
  resetTrace();
  feed.width = 800;
  feed.height = 480;
  show("blank");
  show("boxes", false);
  show("sim", false);
  show("transport", false);
  input("disconnect").disabled = true;
}
function sync(events: Observation[]) {
  publisher?.send(events, source, monitoring);
}
el("dispatchForm").onsubmit = (e) => e.preventDefault();
const dispatchKey = () =>
  /^[0-9a-f]{40}$/.test(input("dispatchKey").value) ? input("dispatchKey").value : "";
function startSharing(events: Observation[] = []) {
  if (sharing || standalone) return;
  sharing = true;
  put("share", "Disable sharing");
  put("shareStatus", "Sharing on loopback");
  publisher = new Publisher(
    d,
    judging,
    (message) => {
      turnOff();
      toast(message);
      if (judging) put("jStatus", message);
    },
    (failed) => {
      if (failed) toast("Webhook delivery failed. Inspect the receiver before retrying.");
    },
    dispatchKey,
  );
  sync(events);
}
function turnOff() {
  input("dispatchKey").value = "";
  const outstanding = publisher?.close();
  publisher = undefined;
  sharing = false;
  put("share", "Enable sharing");
  const warning = outstanding
    ? outstanding + " state changes unacknowledged. Check local history before retrying."
    : "";
  if (warning) toast(warning);
  put("shareStatus", warning || "Private");
  if (judging) {
    input("jRead").disabled = false;
    put("jRead", "Share & read local API");
    show("jStop", false);
  }
}
let release: (() => void) | null = null;
let routing = 0;
function exit() {
  advisor?.reset();
  routing++;
  release?.();
  release = null;
  if (d) {
    turnOff();
    disconnect();
  }
}
window.addEventListener("pagehide", exit);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) void route();
});
function lastSeen(entry: Device) {
  const observation = entry.events.find((e) => e.event_type === "signal.observed");
  const alert = entry.events.find((e) => e.event_type === "rule.fired");
  return (
    (observation
      ? "<small>Last observed · " +
        esc(observation.region) +
        " · " +
        esc(display(observation)) +
        " · " +
        esc(observation.source) +
        " · " +
        new Date(observation.timestamp).toLocaleString() +
        "</small>"
      : "") +
    (alert
      ? "<small>Last alert · " +
        esc(describe(alert)) +
        " · " +
        new Date(alert.timestamp).toLocaleString() +
        "</small>"
      : "")
  );
}
function cards() {
  fleet();
  el("cards").innerHTML =
    devices
      .map(
        (x) =>
          '<div class="item between"><div><h3>' +
          esc(x.name) +
          "</h3><p>" +
          esc(x.category) +
          " · " +
          x.regions.length +
          (x.regions.length === 1 ? " region · " : " regions · ") +
          x.events.length +
          (x.events.length === 1 ? " event · " : " events · ") +
          x.rules.filter((rule) => rule.enabled).length +
          " rules enabled</p>" +
          lastSeen(x) +
          '</div><div class="actions"><button data-del="' +
          x.id +
          '">Delete</button><a class="btn" href="#device/' +
          x.id +
          '">Open studio</a><a class="btn" target="_blank" rel="noopener" href="#device/' +
          x.id +
          '">New window</a></div></div>',
      )
      .join("") ||
    "<p>No profiles yet. Choose New device for a camera or video. Pick Try demo below to work with synthetic pixels.</p>";
  desk?.update(devices, "");
}
el("cards").onclick = async (e) => {
  const id = (e.target as HTMLElement).dataset.del,
    entry = devices.find((x) => x.id === id);
  if (!entry || !confirm("Delete this profile, its training examples and all local history?")) return;
  try {
    const finish = await exclusive(entry.id);
    if (!finish) {
      toast("Close this device in the other window before deleting it.");
      return;
    }
    try {
      await save(entry, true);
    } finally {
      finish();
    }
    channel?.postMessage({ refresh: true });
    devices = devices.filter((x) => x.id !== id);
    cards();
  } catch {
    toast("Delete failed. Check browser storage.");
  }
};
function tab(id: string) {
  desk?.tab(id);
  if (id !== "adaptive") advisor?.leave();
  show("setup", id === "observe");
  for (const b of document.querySelectorAll<HTMLElement>("[data-tab]"))
    b.setAttribute("aria-pressed", String(b.dataset.tab === id));

  for (const panel of document.querySelectorAll<HTMLElement>(".panel")) panel.hidden = panel.id !== id;
  for (const btn of document.querySelectorAll<HTMLElement>("[data-tab]"))
    btn.classList.toggle("selected", btn.dataset.tab === id);
  if (id === "adaptive") advisor?.enter();
  if (id === "field") bench.refresh();
  else bench.stop("Left device test");
  if (id === "events") {
    select("graphRegion").replaceChildren(...d.regions.map((a) => new Option(a.name, a.id)));
    if (r) select("graphRegion").value = r.id;
    history();
  }
  if (id === "rules") rules();
  if (id === "api") {
    renderExample();
    payload();
  }
}
function renderExample() {
  put("commands", clientExample(select("client").value, location.origin, d.id));
  put("copyStatus", "");
}
select("client").onchange = renderExample;
click("copyExample", async () => {
  try {
    await navigator.clipboard.writeText(el("commands").textContent ?? "");
    put("copyStatus", "Copied · no token included.");
  } catch {
    el("commands").focus();
    put("copyStatus", "Select and copy the example manually.");
  }
});
async function route() {
  exit();
  desk?.enter();
  const generation = routing;
  const [requested, id] = location.hash.slice(1).split("/");
  const homeSections = [
    "workflow",
    "uses",
    "calculator",
    "developers",
    "studioSetup",
    "performance",
    "secondLook",
    "overview",
  ];
  const page =
    standalone &&
    !(
      requested === "home" ||
      homeSections.includes(requested) ||
      (!requested && document.documentElement.hasAttribute("data-website"))
    )
      ? "judge"
      : requested;
  if (page === "device" && id) {
    const finish = await exclusive(id).catch(() => null);
    if (generation !== routing) {
      finish?.();
      return;
    }
    if (!finish) {
      toast("That profile is open in another window. Choose a different device.");
      location.hash = "devices";
      return;
    }
    release = finish;
  }
  if (page === "device" || page === "devices") {
    try {
      const saved = await loadProfiles();
      if (generation !== routing) return;
      devices = saved;
    } catch {
      if (generation !== routing) return;
      devices = [];
      toast("Could not reload profiles from this browser.");
    }
  }
  judging = page === "judge";
  document.body.classList.toggle("judging", judging);
  show("judging", judging);
  const entry = judging
    ? demoDevice()
    : page === "device"
      ? devices.find((x) => x.id === id)
      : undefined;
  const home = !entry && page !== "devices" && page !== "device";
  document.body.classList.toggle("working", !!entry && !judging);
  if (entry && !judging) desk?.update(devices, entry.id);
  show("home", home);
  show("devices", !home && !entry);
  show("studio", !!entry);
  show("siteNav", home);
  show("topActions", home);
  if (!entry && page === "device") {
    release?.();
    release = null;
    toast("Device unavailable. Choose a saved profile.");
  }
  if (entry) {
    d = entry;
    put("edges", "");
    put("jEdges", "");
    input("graphDemo").checked = false;
    r = d.regions[0];
    put("name", d.name);
    (el("rule") as HTMLFormElement).reset();
    select("which").replaceChildren();
    select("peer").replaceChildren();
    disconnect();
    input("threshold").value = String(Math.round(d.threshold * 100));
    put("level", input("threshold").value + "%");
    input("held").checked = false;
    input("conditions").value = "";
    input("label").value = "";
    input("search").value = "";
    select("period").selectedIndex = 0;
    settings(false);
    recognitionOptions();
    tab("observe");
    editor();
    recent();
    put("scores", "");
    if (judging) {
      await connect("synthetic");
      if (generation !== routing) return;
      startJudge();
    } else if (run === d.id) {
      run = "";
      select("pattern").selectedIndex = 0;
      void connect("synthetic");
    }
  } else if (!home) cards();
  if (home && homeSections.includes(page)) el(page).scrollIntoView();
  else window.scrollTo(0, 0);
}
async function create(entry: Device) {
  const generation = routing;
  try {
    await save(entry);
    if (generation !== routing) return false;
    devices.unshift(entry);
    channel?.postMessage({ refresh: true });
    location.hash = "device/" + entry.id;
    return true;
  } catch {
    toast("Browser storage unavailable. Enable IndexedDB to create profiles.");
  }
}
click("import", () => input("profileFile").click());
input("profileFile").onchange = async () => {
  const file = input("profileFile").files?.[0];
  if (!file) return;
  try {
    if (file.size > 24 * 1024 * 1024) throw Error();
    const restored = importProfile(await file.text());
    if (await create(restored)) toast("Imported calibration. Review disabled rules before use.");
  } catch {
    toast("Invalid calibration file. Choose a PhoticAPI profile under 24 MB.");
  } finally {
    input("profileFile").value = "";
  }
};
const dialog = el("new") as HTMLDialogElement;
click("create", () => dialog.showModal());
click("cancel", () => dialog.close());
el("newForm").onsubmit = (e) => {
  e.preventDefault();
  const name = input("device").value.trim();
  if (!name) return;
  dialog.close();
  input("device").value = "";
  void create(device(name, input("category").value.trim()));
};
function fixtureRegion() {
  if (pattern() === 6)
    return Object.assign(region("Dial", 0.25, 1 / 12, 0.5, 5 / 6), {
      mode: "gauge" as const,
      unit: "%",
      scale: [-135, 135, 0, 100] as [number, number, number, number],
    });
  return pattern() === 4
    ? Object.assign(region("Voltage", 0.2, 1 / 3, 0.6, 1 / 3), { mode: "digits" as const })
    : region("Status LED", 0.421, 0.68, 0.015, 0.024);
}
function demoDevice() {
  select("pattern").selectedIndex = 0;
  const entry = device("Bench power supply", "Synthetic fixture"),
    roi = fixtureRegion();
  const c = document.createElement("canvas");
  c.width = 800;
  c.height = 480;
  for (const [i, label] of ["Ready", "Warning"].entries()) {
    synthetic(c, i);
    const s = sample(cropFrame(c, roi, document.createElement("canvas")), 0);
    roi.examples.push({
      label,
      source: "synthetic",
      created: new Date().toISOString(),
      recording: "fixture-" + i,
      samples: [s],
      id: crypto.randomUUID(),
      conditions: "Generated color reference",
    });
  }
  entry.regions.push(roi);
  return entry;
}
function demo() {
  const entry = demoDevice();
  run = entry.id;
  void create(entry);
}
let currentStep = 0;
let waitingForFrame = false;
function needsLesson() {
  return currentStep === 1 && !r?.examples.some((e) => !e.recording.startsWith("fixture-"));
}
function lessonAction() {
  if (!judging || currentStep !== 1) return;
  input("jNext").disabled = !!record;
  if (needsLesson()) guide(1);
  else
    put(
      "jHint",
      "Your example is in memory. Try Green and then Blue to see the label return. Select Try the API to inspect an event.",
    );
  put("jNextName", record ? "Recording…" : needsLesson() ? "Record blue · 3s" : "Try the API");
}
function fixtureAt(index: number) {
  select("pattern").selectedIndex = index;
  select("pattern").dispatchEvent(new Event("change"));
  indicators(r);
  put("jLive", "Sampling…");
  if (currentStep === 2) {
    waitingForFrame = true;
    input("jRead").disabled = true;
    show("jResponse", false);
  }
  lastLog = -Infinity;
}
function changeStep(step: number) {
  if (!judging) return;
  if (record) resetTrace();
  if (currentStep === 2 && sharing) turnOff();
  currentStep = step;
  input("jNext").disabled = false;
  waitingForFrame = false;
  guide(step);
  tab(step === 4 ? "lab" : "observe");
  if (step === 4) {
    monitor(false);
    resetTrace();
    void proof(d);
  } else {
    if (step === 2) {
      put("receipt", "Waiting for an event…");
      resetGuide();
      input("jAngle").value = String(scene.angle);
      put("jValue", scene.angle + "°");
    }
    fixtureAt([0, 2, 1, 4][step]);
    // A moved crop is a useful experiment within a step. Start each new lesson aligned.
    el("align").click();
    if (step === 1 && needsLesson() && !input("label").value) input("label").value = "Standby";
    lessonAction();
    if (!monitoring) monitor(true);
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}
function startJudge() {
  d.rules.push({
    id: crypto.randomUUID(),
    enabled: true,
    region: d.regions[0].id,
    trigger: "observed",
    target: "Warning",
    hold: 0,
    action: "log",
    last: 0,
    cooldown: 5,
  });
  resetGuide();
  changeStep(0);
  present(d);
}
click("advanced", () => changeStep(4));
click("jReset", () => {
  if (judging) void route();
});
el("tour").onclick = (e) => {
  const next = (e.target as HTMLElement).closest<HTMLElement>("[data-step]")?.dataset.step;
  if (next !== undefined && Number(next) !== currentStep) changeStep(Number(next));
};
click("jNext", () => {
  if (needsLesson()) {
    if (pattern() !== 2) fixtureAt(2);
    if (!input("label").value.trim()) input("label").value = "Standby";
    el("align").click();
    (el("train") as HTMLFormElement).requestSubmit();
    return;
  }
  changeStep((currentStep + 1) % 5);
});
el("jPatterns").onclick = (e) => {
  const selected = (e.target as HTMLElement).closest<HTMLElement>("[data-pattern]")?.dataset.pattern;
  if (selected !== undefined) fixtureAt(Number(selected));
};
input("jAngle").oninput = () => {
  scene.angle = input("jAngle").valueAsNumber;
  put("jValue", scene.angle + "°");
};
click("jFit", () => el("align").click());
click("jStop", () => {
  turnOff();
  show("jStop", false);
  show("jResponse", false);
  put("jRead", "Share & read local API");
  input("jRead").disabled = false;
  put("jStatus", "Local sharing stopped.");
});
click("jRead", async () => {
  if (!judging || currentStep !== 2) return;
  if (standalone) {
    const [event] = browserApi.events(1);
    if (!event) return put("jStatus", "Waiting for an observation. Try again.");
    put("jStatus", "window.photicAPI.events(1) · browser only");
    put("jResponse", JSON.stringify(event, null, 2));
    show("jResponse");
    return;
  }
  if (!sharing) startSharing(d.events.slice(0, 8).reverse());
  const pub = publisher;
  if (!pub) return;
  show("jStop");
  show("jResponse", false);
  input("jRead").disabled = true;
  put("jStatus", "Reading from the local companion…");
  try {
    await pub.ready();
    if (pub !== publisher) return;
    const { event, path, status } = await pub.readPreview();
    if (pub !== publisher) return;
    if (!event || !validEvent(event, d.id) || event.source !== "synthetic") throw Error();
    put("jStatus", "GET " + path + " · HTTP " + status);
    put("jResponse", JSON.stringify(event, null, 2));
    show("jResponse");
  } catch {
    if (pub === publisher) put("jStatus", "No response yet. Check the companion and retry.");
  } finally {
    if (pub === publisher) {
      input("jRead").disabled = false;
      put("jRead", "Fetch latest event");
    }
  }
});

click(
  "demo",
  standalone
    ? () => {
        location.hash = "judge";
      }
    : demo,
);
click("try", demo);
el("tabs").onclick = (e) => {
  const id = (e.target as Element).closest<HTMLElement>("[data-tab]")?.dataset.tab;
  if (id) tab(id);
};
click("view", () => tab("events"));
function settings(open: boolean) {
  show("options", open);
  el("settings").setAttribute("aria-expanded", String(open));
}
click("settings", () => settings(el("options").hidden));
click("monitor", () => {
  if (monitoring) {
    monitor(false);
    return;
  }
  if (!source || !ready || !d.regions.length || (source === "replay" && video.paused)) {
    tab("observe");
    toast("Start a source and add a region to monitor.");
    return;
  }
  if (record) {
    toast("Finish or cancel the example before logging.");
    return;
  }
  if ((d.timing && !temporalEnabled) || (d.confirmations && !transitionReady)) {
    settings(true);
    tab("observe");
    toast("This profile requires an unavailable module. Disable it in Capture settings.");
    return;
  }
  const empty = d.regions.filter((a) => a.mode === "color" && !a.examples.some((e) => !e.held));
  if (empty.length) toast(empty.length + " untrained · logging Unknown until you teach an example.");
  monitor(!monitoring);
});
click("disconnect", disconnect);
function lost() {
  if (monitoring && source)
    logBatch(
      d.regions.map((a) => ({
        ...eventFor(d, a, source!, unknown("Source lost"), null, null),
        event_type: "source.lost",
      })),
    );
  disconnect();
  toast("Source disconnected. Reconnect to resume.");
}
async function connect(kind: Source, file?: File) {
  if (standalone && kind !== "synthetic") return;
  disconnect();
  pending = true;
  el("stage").setAttribute("aria-busy", "true");
  input("disconnect").disabled = false;
  put("source", "Connecting…");
  put("health", "Connecting…");
  const gen = capture.generation;
  try {
    if (kind === "camera") {
      await capture.camera(select("cameras").value, Number(select("width").value), () => {
        if (capture.generation === gen) lost();
      });
      if (gen !== capture.generation) return;
      const cameras = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(
        (x) => x.kind === "videoinput",
      );
      if (gen !== capture.generation) return;
      const list = select("cameras");
      list.replaceChildren(new Option("Default", ""));
      cameras.forEach((x, i) => {
        list.add(new Option(x.label || "Camera " + (i + 1), x.deviceId));
      });
      list.value = capture.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? "";
    }
    if (file) await capture.file(file);
    if (gen !== capture.generation) return;
    session = crypto.randomUUID();
    if (kind === "synthetic") {
      resetScene();
      select("pattern").selectedIndex = 0;
      show("scene", false);
      el("stress").setAttribute("aria-expanded", "false");
    }
    show("visionControls");

    pending = false;
    el("stage").removeAttribute("aria-busy");
    source = kind;
    resetTrace();
    monitor(false);
    show("blank", false);
    show("boxes");
    show("sim", kind === "synthetic");
    show("transport", kind === "replay");
    put("play", "Pause");
    boxes();
  } catch (err) {
    if (gen !== capture.generation) return;
    disconnect();
    toast(
      kind === "camera"
        ? err instanceof DOMException && err.name === "NotAllowedError"
          ? "Camera permission denied. Allow camera access for this site in browser settings or open a video."
          : "Camera unavailable. Check the device and permissions."
        : "Cannot play this recording. Try another video format.",
    );
  }
}
click("camera", () => void connect("camera"));
click("fixture", () => void connect("synthetic"));
click("upload", () => input("file").click());
input("file").onchange = () => {
  const file = input("file").files?.[0];
  if (file) void connect("replay", file);
  input("file").value = "";
};
video.onended = () => {
  monitor(false);
  put("play", "Replay");
  if (record) resetTrace();
};
video.onerror = () => {
  if (source === "replay") lost();
};
click("play", async () => {
  if (video.paused) {
    resetTrace();
    try {
      await video.play();
      put("play", "Pause");
    } catch {
      if (source === "replay") {
        toast("Unable to resume this video.");
        disconnect();
      }
    }
  } else {
    video.pause();
    monitor(false);
    put("play", "Play");
    if (record) resetTrace();
  }
});
input("seek").oninput = () => {
  monitor(false);
  resetTrace();
  if (Number.isFinite(video.duration)) {
    capture.frameTime = null;
    video.currentTime = Number(input("seek").value) * video.duration;
  } else toast("Seeking requires a recording with a known duration.");
};
select("pattern").onchange = () => {
  const mode = fixtureMode();
  if (judging) blank();
  // Keep the continuous observation clock and participant state across color changes.
  if (record || mode !== r?.mode) resetTrace();
  boxes();
  if (mode !== r?.mode) {
    unlock();
    const existing = d.regions.find((a) => a.mode === mode);
    if (existing) choose(existing);
    else add(fixtureRegion());
  }
};
click("align", () => {
  const a = fixtureRegion();
  if (!r || r.mode !== a.mode) {
    add(a);
    return;
  }
  Object.assign(r, { x: a.x, y: a.y, w: a.w, h: a.h });
  unlock();
  resetTrace();
  editor();
  void persist();
});
function geometryChanged() {
  unlock();
  resetTrace();
  steps();
}
function boxes() {
  el("boxes").innerHTML = d.regions
    .map(
      (a) =>
        "<div " +
        (source === "synthetic" && a.mode !== fixtureMode() ? "hidden " : "") +
        'class="box ' +
        (a.w < 0.05 || a.h < 0.05 ? "compact " : "") +
        (a === r ? "active" : "") +
        '" data-id="' +
        a.id +
        '" style="left:' +
        a.x * 100 +
        "%;top:" +
        a.y * 100 +
        "%;width:" +
        a.w * 100 +
        "%;height:" +
        a.h * 100 +
        '%"><span style="' +
        (a.y < 0.09 ? "top:100%;bottom:auto" : "") +
        '">' +
        esc(a.name) +
        "</span><b></b></div>",
    )
    .join("");
}
function choose(a: Region | undefined) {
  if (record) resetTrace();
  r = a;
  blank();
  editor();
}
function add(a: Region) {
  if (d.regions.length >= 8) {
    toast("A profile supports up to eight regions.");
    return;
  }
  d.regions.push(a);
  geometryChanged();
  choose(a);
  void persist(true);
}
click("add", () => add(region("Signal " + (d.regions.length + 1))));
click("remove", () => {
  if (!r || !confirm("Delete this region and its examples and rules?")) return;
  d.regions = d.regions.filter((a) => a !== r);
  if (!d.regions.length) monitor(false);
  d.rules = d.rules.filter((a) => a.region !== r?.id);
  geometryChanged();
  choose(d.regions[0]);
  void persist(true);
});
el("regions").onclick = (e) => {
  const a = d.regions.find((a) => a.id === (e.target as HTMLElement).dataset.id);
  if (a) choose(a);
};
const layer = el("boxes");
let drag: { x: number; y: number; initial: Region; kind: "move" | "new" | "resize" } | null = null;
function point(e: PointerEvent) {
  const bounds = layer.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width)),
    y: Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height)),
  };
}
layer.onpointerdown = (e) => {
  if (!ready || record || !e.isPrimary || e.button !== 0) return;
  if (reference) {
    toast("Unlock the scene before editing regions.");
    return;
  }
  const { x, y } = point(e),
    target = e.target as HTMLElement;
  const a = d.regions.find((a) => a.id === target.closest<HTMLElement>(".box")?.dataset.id);
  if (a) choose(a);
  else if (judging && r) {
    Object.assign(r, { x, y, w: 0.012, h: 0.012 });
    constrain(r);
  } else {
    if (d.regions.length >= 8) {
      toast("Remove a region first.");
      return;
    }
    const fresh = region("Signal " + (d.regions.length + 1), x, y, 0.012, 0.012);
    constrain(fresh);
    add(fresh);
  }
  if (!r) return;
  drag = { x, y, initial: { ...r }, kind: a ? (target.tagName === "B" ? "resize" : "move") : "new" };
  layer.setPointerCapture(e.pointerId);
};
layer.onpointermove = (e) => {
  if (!drag || !r) return;
  const { x, y } = point(e),
    a = drag.initial;
  if (drag.kind === "move") {
    r.x = a.x + x - drag.x;
    r.y = a.y + y - drag.y;
  } else if (drag.kind === "resize") {
    r.w = Math.min(1 - a.x, x - a.x);
    r.h = Math.min(1 - a.y, y - a.y);
  } else {
    r.x = Math.min(x, drag.x);
    r.y = Math.min(y, drag.y);
    r.w = Math.abs(x - drag.x);
    r.h = Math.abs(y - drag.y);
  }
  constrain(r);
  boxes();
};
function drop() {
  if (drag) {
    drag = null;
    geometryChanged();
    void persist();
  }
}
layer.onpointerup = drop;
layer.onpointercancel = drop;
el("regions").onkeydown = (e) => {
  if (!r || record || !["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault();
  const selected = d.regions.find((a) => a.id === (e.target as HTMLElement).dataset.id);
  if (selected && selected !== r) {
    choose(selected);
    el("regions").querySelector<HTMLElement>(".active")?.focus();
  }
  const dx = (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft")) * 0.005,
    dy = (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")) * 0.005;
  if (e.shiftKey) {
    r.w += dx;
    r.h += dy;
  } else {
    r.x += dx;
    r.y += dy;
  }
  constrain(r);
  geometryChanged();
  boxes();
  void persist();
};
function editor() {
  steps();
  twin(d, observations, source, monitoring);

  boxes();
  show("editor", !!r);
  put(
    "guide",
    r
      ? "Drag to move or resize. On a selected region button, use arrows to move or Shift + arrows to resize."
      : "Draw on the preview or add a centered region.",
  );
  el("regions").innerHTML = d.regions
    .map(
      (a) =>
        '<button class="' +
        (a === r ? "active" : "") +
        '" data-id="' +
        a.id +
        '">' +
        esc(a.name) +
        "</button>",
    )
    .join("");
  if (!r) return;
  input("regionName").value = r.name;
  show("appearance", !d.timing);
  input("checkAppearance").checked = !!r.checkAppearance;
  if (r.checkAppearance && !d.timing) {
    const readyLabels = [
      ...new Set(
        trace(r)
          .model.filter((item) => item.guard)
          .map((item) => item.label),
      ),
    ];
    put(
      "appearanceInfo",
      readyLabels.length
        ? "Checking " + readyLabels.join(", ") + ". Other labels need three examples each."
        : "Record three examples of the same label to activate this check.",
    );
  } else put("appearanceInfo", "");
  select("mode").value = r.mode;
  show("numeric", r.mode === "digits");
  show("dial", r.mode === "gauge");
  input("autoCutoff").checked = r.autoCutoff === true;
  input("cutoff").disabled = !!r.autoCutoff;
  input("gaugeUnit").value = r.unit;
  const scale = r.scale ?? [-135, 135, 0, 100];
  ["begin", "end", "minDial", "maxDial"].forEach((id, i) => {
    input(id).value = String(scale[i]);
  });

  show("teach", r.mode === "color");
  input("count").value = String(r.digits);
  input("unit").value = r.unit;
  input("invert").checked = r.inverted;
  input("cutoff").value = String(r.cutoff);
  put("range", r.mode !== "color" ? r.unit : "Brightness · 0–255");
  put(
    "method",
    (d.timing
      ? temporalEnabled
        ? "Temporal signatures enabled."
        : "Timing module unavailable. Disable temporal signatures in Capture settings to use spatial matches."
      : "Single-frame similarity is a distance score. Blink timing is off.") +
      (transitionReady && d.confirmations
        ? " State confirmation on."
        : " Confirmed transitions are disabled."),
  );
  el("comparison").innerHTML =
    compare(r)
      .map(
        (x) =>
          '<div class="item between"><span>' +
          esc(x.a) +
          " / " +
          esc(x.b) +
          '</span><meter min="0" max="1.1" value="' +
          x.distance +
          '"></meter><code>' +
          x.distance.toFixed(3) +
          "</code></div>",
      )
      .join("") || "<p>Teach two different labels to compare them.</p>";
  const training = r.examples.filter((e) => !e.held);
  put(
    "exampleSummary",
    training.length +
      " training · " +
      (r.examples.length - training.length) +
      " held out · " +
      new Set(training.map((e) => e.label)).size +
      " learned labels",
  );
  el("examples").innerHTML = r.examples
    .map(
      (e) =>
        '<div class="item between"><div><span class="swatch" style="background:rgb(' +
        e.samples[0].rgb.join(",") +
        ')"></span><strong>' +
        esc(e.label) +
        (e.held ? " · held out" : "") +
        '</strong><div class="tiny">' +
        e.source +
        " · " +
        e.samples.length +
        (e.samples.length === 1 ? " frame" : " frames") +
        (!judging && e.conditions ? " · " + esc(e.conditions) : "") +
        "</div></div>" +
        (judging && e.recording.startsWith("fixture-")
          ? '<span class="tiny">Reference</span>'
          : '<button data-example="' + e.id + '">Remove</button>') +
        "</div>",
    )
    .join("");
}
for (const id of [
  "regionName",
  "mode",
  "count",
  "unit",
  "invert",
  "cutoff",
  "autoCutoff",
  "gaugeUnit",
  "begin",
  "end",
  "minDial",
  "maxDial",
])
  el(id).onchange = () => {
    if (!r) return;
    r.name = input("regionName").value.trim() || r.name;
    r.mode = select("mode").value as Region["mode"];
    r.unit = input(r.mode === "gauge" ? "gaugeUnit" : "unit").value.trim();
    r.autoCutoff = input("autoCutoff").checked;
    if (r.mode === "gauge") {
      const [start, end, min, max] = ["begin", "end", "minDial", "maxDial"].map(
        (x) => input(x).valueAsNumber,
      );
      if (
        end > start &&
        end - start < 360 &&
        min < max &&
        start >= -360 &&
        end <= 360 &&
        Math.abs(min) <= 1e9 &&
        Math.abs(max) <= 1e9
      )
        r.scale = [start, end, min, max];
      else toast("Check the gauge range. End and maximum must exceed start and minimum.");
    }
    r.inverted = input("invert").checked;
    if (input("count").checkValidity() && input("count").value) r.digits = Number(input("count").value);
    if (input("cutoff").checkValidity() && input("cutoff").value)
      r.cutoff = Number(input("cutoff").value);
    resetTrace();
    editor();
    void persist();
  };
input("checkAppearance").onchange = () => {
  if (!r) return;
  r.checkAppearance = input("checkAppearance").checked;
  resetTrace();
  editor();
  void persist();
};
input("threshold").oninput = () => {
  d.threshold = Number(input("threshold").value) / 100;
  put("level", input("threshold").value + "%");
};
input("threshold").onchange = () => {
  resetTrace();
  void persist();
};
el("examples").onclick = (e) => {
  const id = (e.target as HTMLElement).dataset.example;
  if (!r || !id) return;
  r.examples = r.examples.filter((x) => x.id !== id);
  lessonAction();
  resetTrace();
  editor();
  void persist();
};
el("train").onsubmit = (e) => {
  e.preventDefault();
  if (record) {
    resetTrace();
    return;
  }
  if (r && r.examples.length >= 50) {
    toast("Remove an example first. Each region holds 50 examples.");
    return;
  }
  const label = input("label").value.trim();
  if (judging && r?.examples.some((x) => x.label === label && x.recording.startsWith("fixture-"))) {
    toast("Choose a new name for blue. Ready and Warning are the green and red references.");
    input("label").focus();
    return;
  }
  if (judging && pattern() !== 2) {
    toast("Select Blue to teach the new example.");
    return;
  }
  if (source === "synthetic" && fixtureMode() !== "color") {
    toast("Choose a colored fixture to record a visual example.");
    return;
  }
  if (!ready || !source || !r || !label || (source === "replay" && video.paused)) {
    toast("Play a source and enter a state name first.");
    return;
  }
  record = { held: input("held").checked, label, samples: [], region: r };
  put("record", "Cancel");
  lessonAction();
};
let lastTwin = 0;
function analyze(now: number) {
  if (judging && currentStep === 4) return;
  if (!source || pending || drag) return;
  const interval = 1000 / Number(select("fps").value);
  if (now - lastTick < interval - 2) return;
  // Keep the sampling deadline aligned across refresh jitter. Never replay missed frames.
  lastTick = lastTick && now - lastTick < interval * 1.5 ? lastTick + interval : now;
  if (source === "synthetic") {
    renderFixture(feed, pattern(), scene, Math.max(0, now - fixtureStart));
    const fps = Number(select("fps").value);
    const limited = pattern() === 5 && (fps * Math.min(scene.duty, 100 - scene.duty)) / 100 <= scene.hz;
    show("aliasWarning", limited);
  } else {
    const media = capture.frameTime ?? video.currentTime;
    if (!Number.isFinite(media) || media < 0 || media === lastMedia || !capture.draw(feed)) {
      if (source === "camera" && now - fpsStart > 3500) lost();
      return;
    }
    if (lastMedia >= 0 && (media < lastMedia || media - lastMedia > 1.5)) resetTrace();
    lastMedia = media;
    if (source === "replay") {
      input("seek").disabled = !Number.isFinite(video.duration);
      if (!input("seek").disabled) input("seek").value = String(video.currentTime / video.duration);
      put("position", video.currentTime.toFixed(1) + " s");
    }
  }
  // A suspended tab can resume with unrelated frames. Never save an example across that gap.
  const wall = Date.now();
  if (lastFrameAt && wall - lastFrameAt > 1500) {
    const wasRecording = !!record,
      decoded = lastMedia;
    resetTrace();
    lastMedia = decoded;
    if (wasRecording)
      toast("Recording canceled after a gap in capture. Keep the studio visible and try again.");
    else if (monitoring) toast("Capture resumed after a gap. The signal history window has restarted.");
  }
  lastFrameAt = wall;
  const t = source === "synthetic" ? now : lastMedia * 1000;
  if (!ready) {
    ready = true;
    if (!el("field").hidden) bench.refresh();
  }
  nFrames++;
  if (now - fpsStart >= 1000) {
    put(
      "rate",
      feed.width +
        " × " +
        feed.height +
        " · " +
        ((nFrames * 1000) / (now - fpsStart)).toFixed(1) +
        " fps",
    );
    fpsStart = now;
    nFrames = 0;
  }
  const log = monitoring && t - lastLog >= 1000,
    ui = now - lastUI > 90;
  if (reference) {
    alignment = register(smallFrame(), reference);
    if (ui) {
      const { dx, dy, gain, issue } = alignment;
      el("boxes").style.transform = "translate(" + dx * 100 + "%," + dy * 100 + "%)";
      put(
        "alignment",
        issue ||
          "Offset " +
            Math.round(dx * feed.width) +
            ", " +
            Math.round(dy * feed.height) +
            " px · gain " +
            gain.toFixed(2) +
            "×",
      );
    }
  }
  const batch: Observation[] = [];
  for (const a of d.regions) {
    if (judging && a !== r) continue;
    const tr = trace(a),
      numeric = a.mode !== "color";
    const { dx, dy, gain } = alignment;
    const bounds = { ...a, x: a.x + dx, y: a.y + dy };
    const measuring = bench.active && a === r;
    const origin = measuring ? performance.now() : 0;
    const frame = cropFrame(feed, bounds, tr.crop);
    correct(frame, gain);
    const s = sample(frame, t);
    const undersized =
      feed.width * a.w < (a.mode === "digits" ? a.digits * 16 : a.mode === "gauge" ? 60 : 4) ||
      feed.height * a.h < (numeric ? 24 : 4);
    const issue =
      (source === "synthetic" && a.mode !== fixtureMode() ? "Different fixture selected" : "") ||
      alignment.issue ||
      (bounds.x < 0 || bounds.y < 0 || bounds.x + a.w > 1.00001 || bounds.y + a.h > 1.00001
        ? "Outside frame"
        : undersized
          ? "Region too small"
          : "");
    if (issue) {
      tr.samples = [];
      if (record && record.region === a) {
        record = null;
        put("record", "Record 3s");
        lessonAction();
        toast("Recording canceled · " + issue);
      }
    } else {
      tr.samples.push(s);
      while (tr.samples.length > 1 && (tr.samples[0].t < t - 3000 || tr.samples.length > 140))
        tr.samples.shift();
    }
    if (record && record.region === a) {
      record.samples.push(s);
      const elapsed = t - record.samples[0].t;
      put("record", "Cancel · " + Math.max(0, 3 - elapsed / 1000).toFixed(1) + "s");
      if (elapsed >= 3000) {
        const { label, samples, held } = record;
        record = null;
        put("record", "Record 3s");
        lessonAction();
        if (samples.length < 8 || a.w * feed.width < 4 || a.h * feed.height < 4)
          toast("Too few usable pixels or frames. Enlarge the region or try another recording.");
        else {
          a.examples.push({
            id: crypto.randomUUID(),
            held,
            label,
            samples,
            source,
            created: new Date().toISOString(),
            recording: session,
            conditions: input("conditions").value.trim(),
          });
          tr.model = train(a.examples, !!d.timing, a.checkAppearance);
          input("label").value = "";
          lessonAction();
          editor();
          void persist();
          toast((held ? "Held out · " : "Example saved for ") + label);
          input("held").checked = false;
        }
      }
    }
    const timing =
      d.timing && !numeric
        ? temporalEnabled && !issue
          ? (extractTemporal(tr.samples) ?? null)
          : null
        : undefined;
    const reading =
      a.mode === "digits"
        ? readDigits(frame, a.digits, a.inverted, a.autoCutoff ? 0 : a.cutoff)
        : a.mode === "gauge"
          ? gauge(frame, ...(a.scale ?? ([-135, 135, 0, 100] as const)))
          : null;
    const match = issue
      ? unknown(issue)
      : numeric
        ? reading === null
          ? unknown("Unreadable display")
          : { label: null, similarity: null, reason: "Single-frame reading", reliable: true }
        : classify(tr.model, s, d.threshold, timing);
    const value = match.reliable ? reading : null;
    const analysisMs = measuring ? performance.now() - origin : 0;
    tr.values.push(issue ? null : numeric ? value : s.mean);
    if (tr.values.length > 240) tr.values.shift();
    if (a === r && ui) {
      if (advisor && !judging && !numeric && !d.timing && !issue && reviewable(match))
        advisor.observe(features(s), match, source);
      const crop = canvas("crop");
      crop.getContext("2d")!.drawImage(tr.crop, 0, 0, crop.width, crop.height);
      put(
        "result",
        match.reliable ? (numeric ? value + " " + a.unit : (match.label ?? "Unknown")) : "Unknown",
      );
      if (judging) put("jLive", el("result").textContent ?? "");
      el("result").classList.toggle("uncertain", !match.reliable);
      put(
        "reason",
        match.reason +
          (match.similarity === null ? "" : " · " + (match.similarity * 100).toFixed(1) + "% similar"),
      );
      put(
        "channels",
        numeric ? "" : "RGB " + s.rgb.map(Math.round).join(" · ") + "   /   luma " + Math.round(s.mean),
      );
      const span = t - (tr.samples[0]?.t ?? t);
      put(
        "captureTip",
        judging || source === "synthetic"
          ? ""
          : issue
            ? undersized
              ? "Move closer or enlarge the selection."
              : "Center the crop and reset scene lock."
            : Math.max(...s.rgb) < 24
              ? "Check for cover or low light. Compare with the powered state."
              : Math.min(...s.rgb) > 240
                ? "Reduce glare or lower exposure."
                : Math.abs(dx) + Math.abs(dy) > 0.025
                  ? "Stabilize the camera and check the crop."
                  : numeric
                    ? "Keep the full scale in frame. Verify against a second reading."
                    : d.timing && span > 1000 && (1000 * (tr.samples.length - 1)) / span < 15
                      ? "Low frame rate. Raise capture rate and check for missed pulses."
                      : match.reason === "Ambiguous match"
                        ? "Isolate one signal. Record distinct states again."
                        : tr.model.length < 2
                          ? "Teach a second example under different lighting."
                          : !a.examples.some((e) => e.held)
                            ? "Record a held-out example to check a fresh reading."
                            : "",
      );
      plot(tr.values, numeric);
    }
    const decision = monitoring && !numeric ? tr.machine?.(match, t) : null;
    if (decision) confirmed.set(a.id, decision);
    if (ui || log || decision || measuring) {
      const event = eventFor(d, a, source, match, s, value, null, timing?.hz);
      event.quality = { scene: reference ? alignment.score : null, gain, dx, dy, issue };
      annotateState(event, confirmed.get(a.id));
      if (measuring) bench.add(event, analysisMs);
      observations.set(a.id, event);
      if (log) batch.push(event);
      if (decision)
        batch.push({
          ...eventFor(d, a, source, match, s, value, decision, timing?.hz),
          quality: event.quality,
        });
    }
  }
  if (!judging && ui && now - lastTwin > 360 && !el("signals").contains(document.activeElement)) {
    twin(d, observations, source, monitoring);
    lastTwin = now;
  }
  if (log) lastLog = t;
  if (ui) lastUI = now;
  if (batch.length) logBatch(batch);
}
function frame(now: number) {
  try {
    analyze(now);
  } catch (err) {
    disconnect();
    toast("Processing stopped. Check the source and feature modules.");
    console.error(err);
  }
  requestAnimationFrame(frame);
}
function describe(e: Observation) {
  return (
    e.message ??
    (e.reading !== null
      ? e.reading + " " + e.unit
      : e.event_type === "state.changed"
        ? (e.current_state ?? "Unknown")
        : (e.match.label ?? e.match.reason))
  );
}
function recent() {
  el("recent").innerHTML =
    d.events
      .slice(0, 3)
      .map(
        (e) =>
          '<div class="item between"><strong>' +
          esc(describe(e)) +
          "</strong><code>" +
          new Date(e.timestamp).toLocaleTimeString() +
          "</code></div>",
      )
      .join("") || "<p>Start monitoring to log one observation per second for each region.</p>";
}
function filtered() {
  const q = input("search").value.trim().toLowerCase(),
    time = Number(select("period").value);
  return d.events.filter(
    (e) =>
      (!time || Date.now() - Date.parse(e.timestamp) <= time * 1000) &&
      [e.region, e.event_type, e.source, describe(e)].join(" ").toLowerCase().includes(q),
  );
}
function showGraph() {
  drawGraph(
    d,
    select("graphRegion").value,
    input("graphDemo").checked,
    transitionReady && !!d.confirmations,
  );
}
input("graphDemo").onchange = showGraph;
select("graphRegion").onchange = showGraph;
function history() {
  if (!el("edges").querySelector("details[open]")) showGraph();
  const rows = filtered();
  timeline(rows);
  put("total", rows.length + " events · showing latest 100");
  const columns = ["Time", "Source", "Region", "Event", "Reading"];
  const header =
    '<div class="eventColumns" aria-hidden="true">' +
    columns.map((label) => "<span>" + label + "</span>").join("") +
    "</div>";
  const items = rows.slice(0, 100).map((e) => {
    const values = [
      new Date(e.timestamp).toLocaleString(),
      e.source,
      e.region,
      e.event_type,
      describe(e),
    ];
    const cells = values
      .map((value, i) => '<span><span class="sr">' + columns[i] + " </span>" + esc(value) + "</span>")
      .join("");
    return (
      '<details><summary class="eventColumns">' +
      cells +
      '</summary><pre tabindex="0" aria-label="Event JSON">' +
      esc(JSON.stringify(e, null, 2)) +
      "</pre></details>"
    );
  });
  el("history").innerHTML = items.length ? header + items.join("") : "<p>No matching events.</p>";
}
function payload() {
  put(
    "payload",
    d.events.length ? JSON.stringify(d.events[0], null, 2) : "Start monitoring to inspect an event.",
  );
}
function logBatch(events: Observation[]) {
  const out: Observation[] = [];
  for (const e of events) {
    out.push(e);
    if (!judging && e.event_type === "signal.observed") channel?.postMessage(e);
    for (const rule of d.rules) {
      const now = Date.now();
      if (
        clock.check(
          rule,
          e,
          now,
          rule.peer ? peers.get(rule.peer.device + "/" + rule.peer.region) : undefined,
        )
      ) {
        rule.last = now;
        const message = e.region + " · " + describe(e);
        if (rule.action === "webhook" && (!sharing || !dispatchKey())) {
          toast("Webhook paused. Check sharing and the dispatch token in Developer.");
          continue;
        }
        notify(rule.action, message);
        out.push({ ...e, id: crypto.randomUUID(), event_type: "rule.fired", rule_id: rule.id, message });
      }
    }
  }
  out.forEach((e) => {
    append(d, e);
    if (standalone && judging && e.source === "synthetic")
      eventBus.dispatchEvent(new CustomEvent("observation", { detail: e }));
  });
  // Start the ordered write before rebuilding a potentially long visible log.
  if (sharing) sync(out);
  void persist();
  recent();
  if (judging) {
    present(d);
    if (waitingForFrame) {
      waitingForFrame = false;
      input("jRead").disabled = false;
    }
  }
  if (!el("api").hidden) payload();
  if (!el("rules").hidden && out.some((e) => e.event_type === "rule.fired")) ruleHistory();
  if (!el("events").hidden) {
    const active = el("history").querySelector("details[open]");
    if (!active) history();
    else put("total", filtered().length + " matching · refresh to update");
  }
}
click("refresh", history);
input("search").oninput = history;
select("period").onchange = history;
click("json", () => download("events.json", filtered()));
click("csv", () => download("events.csv", csv(filtered())));
click("clear", async () => {
  if (!confirm("Clear the entire log for this device?")) return;
  monitor(false);
  turnOff();
  const device = d,
    previous = device.events;
  const button = input("clear");
  button.disabled = true;
  put("total", "Clearing history…");
  device.events = [];
  try {
    if (!judging) await save(device);
  } catch {
    device.events = [...device.events, ...previous].slice(0, 2000);
    toast("Could not clear history. Check browser storage and try again.");
  } finally {
    button.disabled = false;
  }
  if (device === d) {
    recent();
    history();
  }
});
click("profile", () =>
  download("device.json", {
    ...d,
    format: "statelens/1",
    events: [],
    rules: d.rules.map((x) => ({ ...x, enabled: false, last: 0 })),
  }),
);
click("schema", () =>
  download("schema.json", {
    ...schema,
    properties: { ...schema.properties, device_id: { const: d.id } },
  }),
);
click("share", () => {
  if (sharing) {
    turnOff();
    return;
  }
  startSharing();
});
let audio: AudioContext | undefined;
function notify(action: Rule["action"], message: string) {
  try {
    if (action === "banner") toast(message);
    if (action === "sound") {
      audio ??= new AudioContext();
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      gain.gain.value = 0.06;
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 0.25);
    }
    if (action === "speak") speechSynthesis.speak(new SpeechSynthesisUtterance(message));
    if (action === "browser") {
      if (Notification.permission !== "granted") throw Error();
      new Notification("PhoticAPI", { body: message });
    }
  } catch {
    toast("Alert unavailable · " + message);
  }
}
select("trigger").onchange = () => {
  const trigger = select("trigger").value,
    needed = !["unknown", "anomaly", "lost", "changed"].includes(trigger);
  show("targetWrap", needed);
  input("target").required = needed;
  input("target").type = ["above", "below", "low"].includes(trigger) ? "number" : "text";
  input("target").min = trigger === "low" ? "0" : "";
  input("target").max = trigger === "low" ? "100" : "";
  show("holdLabel", !["changed", "entered", "exited", "lost"].includes(trigger));
  if (el("holdLabel").hidden) input("hold").value = "0";

  input("target").step = "any";
  const which = d.regions.find((a) => a.id === select("which").value);
  const number = input("target").type === "number";
  put(
    "targetCaption",
    trigger === "low"
      ? "Similarity (%)"
      : number
        ? ("Reading " + (which?.unit ?? "")).trim()
        : "State name",
  );
  if (number) input("target").removeAttribute("list");
  else input("target").setAttribute("list", "stateNames");
};
function configureTrigger() {
  const which = d.regions.find((a) => a.id === select("which").value);
  const numeric = which?.mode !== "color";
  const field = select("trigger");
  for (const option of field.options) {
    const value = option.value;
    option.disabled =
      !which ||
      (["above", "below"].includes(value)
        ? !numeric
        : ["lost", "unknown"].includes(value)
          ? false
          : numeric || (value === "anomaly" && (!which.checkAppearance || !!d.timing)));
  }
  field.disabled = !which;
  input("addRule").disabled = !which;
  if (!which || field.selectedOptions[0]?.disabled) {
    field.value = numeric ? "above" : "observed";
    input("target").value = "";
  }
  const names = new Set(which?.examples.filter((x) => !x.held).map((x) => x.label));
  el("stateNames").replaceChildren(...[...names].map((name) => new Option(name, name)));
  field.dispatchEvent(new Event("change"));
}
select("which").onchange = () => {
  input("target").value = "";
  configureTrigger();
};
function peerChange() {
  const active = !!select("peer").value;
  show("peerWrap", active);
  input("peerLabel").required = active;
}
select("peer").onchange = peerChange;
function ruleHistory() {
  const alerts = d.events.filter((e) => e.event_type === "rule.fired").slice(0, 10);
  el("alerts").innerHTML =
    alerts
      .map((e) => {
        const action = d.rules.find((rule) => rule.id === e.rule_id)?.action ?? "past rule";
        return (
          '<div class="between item"><strong>' +
          esc(describe(e)) +
          "</strong><code>" +
          esc(action) +
          " · " +
          esc(e.source) +
          " · " +
          new Date(e.timestamp).toLocaleString() +
          "</code></div>"
        );
      })
      .join("") || "<p>No alerts in this log. Rule tests are excluded.</p>";
}
function rules() {
  ruleHistory();
  const selected = select("peer").value;
  select("peer").replaceChildren(new Option("No other device", ""));
  for (const other of devices)
    if (other.id !== d.id)
      for (const reg of other.regions)
        if (reg.mode === "color")
          select("peer").add(new Option(other.name + " / " + reg.name, other.id + "/" + reg.id));
  if ([...select("peer").options].some((x) => x.value === selected)) select("peer").value = selected;
  peerChange();

  const current = select("which").value;
  select("which").replaceChildren(...d.regions.map((a) => new Option(a.name, a.id)));
  if (d.regions.some((a) => a.id === current)) select("which").value = current;
  else if (r) select("which").value = r.id;
  configureTrigger();
  el("ruleList").innerHTML =
    d.rules
      .map(
        (x) =>
          '<div class="between item"><strong>' +
          (x.enabled ? "Enabled · " : "Paused · ") +
          esc(
            [
              d.regions.find((a) => a.id === x.region)?.name,
              x.trigger,
              x.target,
              x.hold ? "for " + x.hold + " s" : "",
              x.peer
                ? "and " +
                  (devices.find((p) => p.id === x.peer?.device)?.name ?? "unavailable peer") +
                  " matches " +
                  x.peer.label
                : "",
              "→",
              x.action,
              "· " + x.cooldown + " s cooldown",
            ].join(" "),
          ) +
          '</strong><div class="actions"><button data-test="' +
          x.id +
          '">Test</button><button data-toggle="' +
          x.id +
          '">' +
          (x.enabled ? "Disable" : "Enable") +
          '</button><button data-delete="' +
          x.id +
          '">Delete</button></div></div>',
      )
      .join("") || "<p>Add a region and configure a rule. Alerts appear in the event log.</p>";
}
el("rule").onsubmit = async (e) => {
  e.preventDefault();
  if (!select("which").value || select("trigger").selectedOptions[0]?.disabled) return;
  const deviceId = d.id,
    generation = routing;
  const action = select("action").value as Rule["action"];
  if (
    action === "browser" &&
    (!("Notification" in window) ||
      (await Notification.requestPermission().catch(() => "denied")) !== "granted")
  ) {
    toast("Browser notifications need permission.");
    return;
  }
  if (
    generation !== routing ||
    deviceId !== d.id ||
    judging ||
    !d.regions.some((a) => a.id === select("which").value)
  )
    return;
  if (action === "sound") {
    audio ??= new AudioContext();
    void audio.resume();
  }
  if (d.rules.length >= 100) {
    toast("Remove an existing rule first.");
    return;
  }
  if (
    action === "webhook" &&
    (!sharing ||
      !dispatchKey() ||
      !confirm("Send matching rule events to the configured external receiver?"))
  ) {
    toast("Webhook paused. Check sharing and the dispatch token in Developer.");
    return;
  }
  if (input("target").required && !input("target").value.trim()) {
    toast("Enter a condition first.");
    return;
  }
  const [other, reg] = select("peer").value.split("/");
  if (other && !input("peerLabel").value.trim()) {
    toast("Enter the other device label.");
    return;
  }
  d.rules.push({
    hold: Number(input("hold").value),
    peer: other ? { device: other, region: reg, label: input("peerLabel").value.trim() } : undefined,
    id: crypto.randomUUID(),
    region: select("which").value,
    trigger: select("trigger").value as Rule["trigger"],
    target: input("target").required ? input("target").value.trim() : "",
    action,
    cooldown: Number(input("cooldown").value),
    enabled: true,
    last: 0,
  });
  rules();
  void persist();
};
el("ruleList").onclick = (e) => {
  const { test, toggle, delete: remove } = (e.target as HTMLElement).dataset;
  const x = d.rules.find((a) => a.id === (test || toggle || remove));
  if (!x) return;
  if (test) {
    if (x.action === "webhook") toast("Dry run only · No request sent.");
    else if (x.action === "log") toast("Test only · A real match will be logged.");
    else notify(x.action, "PhoticAPI test alert");
    return;
  }
  if (toggle) {
    if (
      !x.enabled &&
      x.action === "webhook" &&
      (!sharing ||
        !dispatchKey() ||
        !select("action").querySelector('[value="webhook"]') ||
        !confirm("Send matching rule events to the configured external receiver?"))
    ) {
      toast("Enable sharing on a configured server before enabling this rule.");
      return;
    }
    x.enabled = !x.enabled;
    clock.reset();
  }
  if (remove) {
    d.rules = d.rules.filter((a) => a !== x);
    clock.reset();
  }
  rules();
  void persist();
};
const eventBus = new EventTarget();
const browserApi = Object.freeze({
  subscribe(listener: (observation: Observation) => void) {
    if (typeof listener !== "function") throw new TypeError("Pass a function");
    const receive = (e: Event) => listener(structuredClone((e as CustomEvent<Observation>).detail));
    eventBus.addEventListener("observation", receive);
    return () => eventBus.removeEventListener("observation", receive);
  },
  events(limit = 1) {
    if (!standalone || !judging || !Number.isSafeInteger(limit) || limit <= 0) return [];
    return structuredClone(
      d.events.filter((e) => e.source === "synthetic").slice(0, Math.min(100, limit)),
    );
  },
});
async function boot() {
  landing(demoDevice);
  if (standalone) {
    Object.defineProperty(window, "stateLens", { value: browserApi });
    Object.defineProperty(window, "photicAPI", { value: browserApi });
    for (const link of document.querySelectorAll<HTMLAnchorElement>(".studioLink"))
      link.href = "#studioSetup";
    const homeLink = document.querySelector<HTMLAnchorElement>(".judgeTitle a")!;
    homeLink.href = "#home";
    homeLink.textContent = "Home";
    show("demo", false);
    show("receipt", true);
    browserApi.subscribe((event) => {
      if (currentStep !== 2) return;
      put(
        "receipt",
        "In-browser subscriber · " +
          event.event_type +
          " · " +
          display(event) +
          " · " +
          event.id.slice(0, 8) +
          " · " +
          new Date(event.timestamp).toLocaleTimeString(),
      );
    });
    const link = document.querySelector<HTMLAnchorElement>("#jReport a")!;
    link.onclick = async (e) => {
      e.preventDefault();
      download("PhoticAPI-evidence.json", await savedEvidence());
    };
  } else {
    void fetch("/capabilities")
      .then(async (resp) => {
        if (resp.ok && (await resp.json()).webhook) {
          show("dispatch");
          select("action").add(new Option("Signed webhook", "webhook"));
          put(
            "webStatus",
            "Use the per-launch webhook dispatch token from the local server terminal. Enable sharing and confirm the automation. Disabling sharing clears this token.",
          );
        } else
          put(
            "webStatus",
            "Off. Configure a fixed HTTPS endpoint and signing key on the companion server. See docs/API.md.",
          );
      })
      .catch(() => put("webStatus", "Local server unavailable."));
    try {
      devices = await loadProfiles();
    } catch {
      toast("Local storage unavailable. Enable IndexedDB.");
    }
  }
  window.addEventListener("hashchange", route);
  void route();
  requestAnimationFrame(frame);
}
void boot();
setInterval(() => {
  if (sharing) sync([]);
}, 8000);
el("skip").onclick = (e) => {
  e.preventDefault();
  el("content").focus();
};
