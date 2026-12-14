import {
  agreement,
  colors,
  decide,
  predict,
  reviewable,
  validEvidence,
  type Color,
} from "./adaptive.js";
import { canvas, show, click, el, input, put, select } from "./ui.js";
import { images, model, report } from "./weights.js";
import type { Match } from "./types.js";

type Case = { condition: string; x: number[]; primary: Match; expected?: Color; source?: string };
type Result = {
  name: string;
  accuracy: number;
  macroF1: number;
  coverage: number;
  dim: number | null;
  unknownRejection: number | null;
  p95Ms: number | null;
  classes: (string | null)[];
  matrix: number[][];
};
const percent = (v: number | null) => (v === null ? "—" : (100 * v).toFixed(2) + "%");
const label = (value: string | null) => (value ? value[0].toUpperCase() + value.slice(1) : "Unknown");
const isColor = (x: unknown): x is Color => x === null || colors.some((c) => c === x);
function node(tag: string, content = "", className = "") {
  const item = document.createElement(tag);
  item.textContent = content;
  item.className = className;
  return item;
}
function comparison(results: Result[]) {
  const charts = el("reviewCharts"),
    method = select("reviewMethod");
  charts.replaceChildren();
  for (const key of ["accuracy", "p95Ms"] as const) {
    const latency = key === "p95Ms";
    const fig = node("figure");
    fig.append(node("figcaption", latency ? "95th percentile latency" : "Accuracy"));
    const max = latency ? Math.max(...results.map((r) => r.p95Ms ?? 0)) : 1;
    for (const result of results) {
      const value = result[key],
        row = node("div", "", "between"),
        track = node("div", "", "track"),
        bar = node("span");
      const formatted =
        value === null ? "Unmeasured" : latency ? Number(value.toPrecision(3)) + " ms" : percent(value);
      row.append(node("span", result.name), node("span", formatted));
      bar.style.width = (max ? ((value ?? 0) / max) * 100 : 0) + "%";
      track.append(bar);
      fig.append(row, track);
    }
    charts.append(fig);
  }
  method.replaceChildren(...results.map((r) => new Option(r.name)));
  method.selectedIndex = results.length - 1;
  const update = () => {
    const result = results[method.selectedIndex];
    const stats = el("reviewStats");
    stats.replaceChildren();
    for (const [name, value] of [
      ["Macro F1", result.macroF1.toFixed(3)],
      ["Dim accuracy", percent(result.dim)],
      ["Unknown rejection", percent(result.unknownRejection)],
      ["Coverage", percent(result.coverage)],
    ]) {
      const div = node("div");
      div.append(node("dt", name), node("dd", value));
      stats.append(div);
    }
    const table = document.createElement("table");
    table.createCaption().textContent = "Rows show the reference color. Columns show the prediction.";
    const head = table.createTHead().insertRow();
    head.append(node("td"));
    for (const c of result.classes) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = label(c);
      head.append(th);
    }
    const body = table.createTBody();
    result.matrix.forEach((cells, i) => {
      const row = body.insertRow(),
        th = document.createElement("th");
      th.scope = "row";
      th.textContent = label(result.classes[i]);
      row.append(th);
      cells.forEach((count, j) => {
        row.append(node("td", String(count), i === j ? "correct" : ""));
      });
    });
    el("reviewMatrix").replaceChildren(table);
  };
  method.onchange = update;
  update();
}
type Inference = { state: Color; ms: number };
type Pair = Case & {
  group: string;
  expected: Color;
  base: Inference;
  trained: Inference;
  hybrid: Color;
};
type Receipt = {
  model: string;
  run: string;
  baseModel: string;
  results: Result[];
  predictions: Map<string, Pair>;
};

// Only the frozen audit can be overlaid on these example crops. Rebuild metrics
// from every row instead of trusting an imported summary or HTML.
async function readPair(file: File): Promise<Receipt> {
  if (file.size > 2_000_000) throw Error();
  const data = JSON.parse(await file.text());
  if (
    data?.schema !== "photic.paired.1" ||
    data.source !== "synthetic" ||
    data.partition !== "audit" ||
    data.inputSha256 !== report.inputSha256 ||
    !Array.isArray(data.cases) ||
    data.cases.length !== report.results[0].count ||
    ![data.model, data.baseModel, data.run].every(
      (x) => typeof x === "string" && x.length > 0 && x.length <= 256,
    ) ||
    data.model === data.baseModel
  )
    throw Error();
  const rows: Pair[] = data.cases;
  const original = rows
    .map(({ group, condition, x, expected, primary, base, trained, hybrid }) => {
      if (
        ![base, trained].every((s) => s && isColor(s.state) && Number.isFinite(s.ms) && s.ms >= 0) ||
        hybrid !== decide(primary, trained.state)
      )
        throw Error();
      return JSON.stringify({ group, condition, x, expected, primary }) + "\n";
    })
    .join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(original));
  const hash = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
  if (hash !== report.inputSha256) throw Error();
  const summarize = (key: "base" | "trained" | "hybrid", name: string): Result => {
    const classes: Color[] = [...colors, null];
    const matrix = classes.map(() => classes.map(() => 0));
    let totalDim = 0,
      hitsDim = 0,
      covered = 0,
      hits = 0;
    const times: number[] = [];
    for (const row of rows) {
      const prediction = key === "hybrid" ? row.hybrid : row[key].state;
      if (key !== "hybrid") times.push(row[key].ms);
      matrix[classes.indexOf(row.expected)][classes.indexOf(prediction)]++;
      if (prediction !== null) covered++;
      if (row.expected === prediction) hits++;
      if (row.condition.includes("dim")) {
        totalDim++;
        if (row.expected === prediction) hitsDim++;
      }
    }
    times.sort((a, b) => a - b);
    const sum = (a: number[]) => a.reduce((t, n) => t + n, 0);
    const f = matrix.map((r, i) => (2 * r[i]) / (sum(r) + sum(matrix.map((t) => t[i]))));
    const unknown = classes.indexOf(null);
    return {
      name,
      classes,
      matrix,
      coverage: covered / rows.length,
      macroF1: sum(f) / f.length,
      unknownRejection: matrix[unknown][unknown] / sum(matrix[unknown]),
      dim: hitsDim / totalDim,
      accuracy: hits / rows.length,
      p95Ms: times[Math.ceil(times.length * 0.95) - 1] ?? null,
    };
  };
  return {
    model: data.model,
    run: data.run,
    baseModel: data.baseModel,
    results: [
      summarize("base", "Base checkpoint"),
      summarize("trained", "Trained checkpoint"),
      summarize("hybrid", "Checkpoint hybrid"),
    ],
    predictions: new Map(rows.map((r) => [JSON.stringify(r.x), r])),
  };
}

export function review() {
  let paired: Receipt | undefined,
    loadGeneration = 0;
  const imported = () => {
    const result = !entry.source && paired?.predictions.get(JSON.stringify(entry.x));
    show("reviewPrediction", !!result);
    put(
      "reviewPrediction",
      result
        ? "Imported audit · Base " +
            label(result.base.state) +
            " · Trained " +
            label(result.trained.state) +
            " · Checkpoint hybrid " +
            label(result.hybrid)
        : "",
    );
  };
  const benchmark = (issue = "") => {
    comparison([...report.results, ...(paired?.results ?? [])]);
    show("reviewUnload", !!paired);
    put(
      "reviewReceipt",
      issue ||
        (paired
          ? "Local file · " +
            paired.baseModel +
            " → " +
            paired.model +
            " · Run " +
            paired.run +
            ". Inputs matched the frozen audit. Model provenance is self-reported. Checkpoint timings include local requests."
          : "Optional · Compare an exported checkpoint audit from tools/checkpoint.mjs. The file stays in this tab."),
    );
    imported();
  };
  click("reviewLoad", () => input("reviewFile").click());
  click("reviewUnload", () => {
    loadGeneration++;
    paired = undefined;
    benchmark();
  });
  input("reviewFile").onchange = async () => {
    const file = input("reviewFile").files?.[0];
    if (!file) return;
    input("reviewFile").value = "";
    const ticket = ++loadGeneration;
    try {
      const result = await readPair(file);
      if (ticket !== loadGeneration) return;
      paired = result;
      benchmark();
    } catch {
      if (ticket !== loadGeneration) return;
      paired = undefined;
      benchmark("Could not validate the complete paired synthetic audit. Showing the built-in results.");
    }
  };
  const cases: Case[] = report.cases;
  const disputed = new WeakSet<Case>();
  const reviews = new Map<Case, string>();
  const selection = select("reviewCase"),
    consent = input("reviewConsent"),
    limit = select("reviewLimit");
  let latest: Case | undefined, entry: Case, proposal: string | null;
  let checkpoint: { model: string; run: string } | null = null;
  let probe: AbortController | undefined,
    request: AbortController | undefined,
    attempts = 0;
  const controls = () => {
    const available = Number(limit.value) - attempts;
    consent.disabled = !checkpoint || available <= 0 || !reviewable(entry.primary) || !!request;
    input("reviewVerify").disabled = consent.disabled || !consent.checked;
    input("reviewRefresh").disabled = !!probe || !!request;
    put(
      "reviewCount",
      attempts +
        " attempted in this tab · " +
        Math.max(available, 0) +
        " remaining. The server also limits each launch to 20 attempts.",
    );
  };
  const cancel = () => {
    request?.abort();
    request = undefined;
    consent.checked = false;
    put("reviewResponse", "");
  };
  const note = () => {
    const decision = reviews.get(entry);
    input("reviewAccept").disabled = !proposal || !reviewable(entry.primary) || decision === proposal;
    input("reviewReject").disabled = entry.primary.reliable || decision === "Unknown";
    input("reviewClear").disabled = !decision;
    el("reviewNote").dataset.reviewed = String(!!decision);
    put(
      "reviewNote",
      decision
        ? "Your decision · " + decision + " · Stored for this device session only."
        : "Review only. Decisions stay in memory until you leave the device.",
    );
  };
  const inspect = (c: Case) => {
    cancel();
    entry = c;
    const secondary = reviewable(c.primary) ? predict(model, c.x) : null;
    proposal = decide(c.primary, secondary);
    const rgb = c.x.slice(0, 3);
    const tile = canvas("reviewSwatch"),
      context = tile.getContext("2d")!;
    if (c.source) {
      context.fillStyle = "rgb(" + rgb.join(",") + ")";
      context.fillRect(0, 0, tile.width, tile.height);
    } else {
      const pixels = Uint8ClampedArray.from(atob(images[cases.indexOf(c)]), (v) => v.charCodeAt(0));
      tile.width = tile.height = Math.sqrt(pixels.length / 4);
      context.putImageData(new ImageData(pixels, tile.width, tile.height), 0, 0);
    }
    imported();
    put(
      "reviewSource",
      c.source
        ? c.source + " · Frozen observation"
        : "Synthetic · " + c.condition + " · Reference " + label(c.expected ?? null),
    );
    put(
      "reviewRgb",
      "Mean RGB " +
        rgb.join(" / ") +
        " · Quadrant luma " +
        c.x.slice(3, 7).join(" / ") +
        " · Deviation " +
        c.x[7] +
        " · Lamp agreement (advisory) · " +
        label(agreement(c.primary, predict(model, c.x), c.x)),
    );
    put("reviewPrimary", label(c.primary.label));
    put("reviewLocal", reviewable(c.primary) ? label(secondary) : "Skipped");
    if (disputed.has(c)) proposal = null;
    put("reviewDecision", label(proposal));
    put(
      "reviewReason",
      c.primary.reason +
        ". " +
        (c.primary.reliable
          ? "Primary retained."
          : proposal
            ? "Confirm the color visually before accepting."
            : "Check for glare or obstruction. Recalibrate if the signal remains unfamiliar."),
    );
    controls();
    note();
  };
  const refresh = async () => {
    cancel();
    checkpoint = null;
    probe?.abort();
    const pending = new AbortController();
    probe = pending;
    put("reviewStatus", "Checking the local server…");
    controls();
    try {
      const response = await fetch("/adaptive/status", { signal: pending.signal, redirect: "error" });
      if (!response.ok) throw Error();
      const info = await response.json();
      if (pending.signal.aborted) return;
      if (
        info.connected === true &&
        typeof info.model === "string" &&
        info.model &&
        typeof info.run === "string" &&
        info.run
      ) {
        checkpoint = { model: info.model, run: info.run };
        put("reviewStatus", "Connected locally · " + info.model + " · Run " + info.run);
      } else put("reviewStatus", "Disconnected · Local reviewer available");
    } catch {
      if (!pending.signal.aborted)
        put("reviewStatus", "Checkpoint unavailable · Local reviewer available");
    } finally {
      if (probe === pending) {
        probe = undefined;
        controls();
      }
    }
  };
  async function verify() {
    if (
      !checkpoint ||
      !consent.checked ||
      consent.disabled ||
      request ||
      attempts >= Number(limit.value) ||
      !reviewable(entry.primary)
    )
      return;
    const pending = new AbortController();
    request = pending;
    consent.checked = false;
    attempts++;
    controls();
    put("reviewResponse", "Checking this observation…");
    try {
      const response = await fetch("/adaptive/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent: true, evidence: entry.x }),
        signal: pending.signal,
        redirect: "error",
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (pending.signal.aborted) return;
      if (
        !isColor(result.state) ||
        result.model !== checkpoint?.model ||
        result.run !== checkpoint?.run ||
        !Number.isFinite(result.ms) ||
        result.ms < 0
      )
        throw Error();
      const agreed = proposal && proposal === result.state;
      if (!agreed) {
        disputed.add(entry);
        proposal = null;
        put("reviewDecision", "Unknown");
        put("reviewReason", "Reviewers disagree or lack evidence. Check the crop and recalibrate.");
        note();
      }
      put(
        "reviewResponse",
        "Checkpoint · " +
          label(result.state) +
          " · " +
          result.ms.toFixed(1) +
          " ms. " +
          (agreed
            ? "Both reviewers suggest " + label(result.state) + ". Confirm visually."
            : "No agreement. Keep unknown and inspect the signal."),
      );
    } catch {
      if (!pending.signal.aborted) {
        checkpoint = null;
        put("reviewStatus", "Disconnected · Check the local model");
        put("reviewResponse", "Verification failed. Primary result unchanged.");
      }
    } finally {
      if (request === pending) {
        request = undefined;
        controls();
      }
    }
  }
  click("reviewVerify", verify);
  click("reviewRefresh", refresh);
  consent.onchange = controls;
  limit.onchange = () => {
    cancel();
    controls();
  };
  click("reviewAccept", () => {
    if (proposal) {
      reviews.set(entry, proposal);
      note();
    }
  });
  click("reviewReject", () => {
    reviews.set(entry, "Unknown");
    note();
  });
  click("reviewClear", () => {
    reviews.delete(entry);
    note();
  });
  const leave = () => {
    loadGeneration++;
    cancel();
    probe?.abort();
    probe = undefined;
    checkpoint = null;
    el("reviewPrivacy").removeAttribute("open");
  };
  return {
    leave,
    reset() {
      leave();
      reviews.clear();
      for (const c of cases) disputed.delete(c);
      paired = undefined;
      latest = undefined;
      selection.replaceChildren();
      limit.value = "0";
      inspect(cases[0]);
    },
    observe(x: number[], primary: Match, source: string) {
      if (!reviewable(primary) || !validEvidence(x) || !el("adaptive").hidden) return;
      if (latest) reviews.delete(latest);
      latest = {
        x: x.slice(),
        primary: { ...primary },
        condition: "",
        source: source + " · " + new Date().toLocaleTimeString() + " · Average color",
      };
    },
    enter() {
      const entries = latest ? [latest, ...cases] : cases;
      selection.replaceChildren(
        ...entries.map(
          (c, i) =>
            new Option(
              c.source
                ? "Last uncertain observation"
                : (c.primary.reliable && c.expected === null ? "False accept" : c.condition) +
                    " · Example " +
                    (i + 1 - (latest ? 1 : 0)),
            ),
        ),
      );
      selection.onchange = () => inspect(entries[selection.selectedIndex]);
      inspect(entries[0]);
      put(
        "reviewDataset",
        report.training.toLocaleString() +
          " training samples · " +
          report.validation +
          " validation samples · " +
          report.results[0].count +
          " compared in " +
          report.groups +
          " groups on the " +
          report.split +
          ". Generated lamps only. Local review recovered " +
          report.recovered +
          " decisions and added " +
          report.addedErrors +
          " errors. Timings exclude camera capture.",
      );
      put(
        "reviewVersion",
        "Local model " +
          model.version +
          " · Trained on synthetic lamps. It can suggest red, green or amber, or return unknown.",
      );
      benchmark();
      void refresh();
    },
  };
}
