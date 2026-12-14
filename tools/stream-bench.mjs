// Exercise real browser storage, UI updates and a separate SSE consumer on an isolated port.

import { monitorEventLoopDelay } from "node:perf_hooks";
import { loadavg } from "node:os";
import { chromium, expect } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";

import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
const seconds = Number(process.env.BENCH_SECONDS ?? 120);
if (!Number.isInteger(seconds) || seconds < 5 || seconds > 3600) throw Error("Choose 5–3600 seconds");
const port = Number(process.env.REVIEW_PORT ?? 4396);
const token = randomBytes(24).toString("hex");
const base = "http://127.0.0.1:" + port;
const headers = { Authorization: "Bearer " + token };
const proc = spawn(process.execPath, ["dist/server.js"], {
  cwd: process.env.BENCH_ROOT || process.cwd(),
  env: { PORT: String(port), STATELENS_TOKEN: token },
  stdio: ["ignore", "pipe", "inherit"],
});
const ready = new Promise((resolve, reject) => {
  proc.stdout.once("data", resolve);
  proc.once("exit", () => reject(Error("Cannot start benchmark server")));
  proc.once("error", reject);
});
let browser;
const abort = new AbortController();
try {
  await ready;
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page.click("#demo");
  await expect(page.locator("#result")).toHaveText("Ready");
  for (let i = 1; i < 8; i++) await page.click("#add");
  await page.locator("#regions button").first().click();
  await page.click("#lock");
  await expect(page.locator("#alignment")).toContainText("Offset");
  await page.click("[data-tab=api]");
  await page.click("#share");
  const id = page.url().split("/").at(-1);
  const subscribe = async () => {
    const stream = await fetch(base + "/stream?device=" + id, { headers, signal: abort.signal });
    assert.equal(stream.status, 200);
    const lines = stream.body.pipeThrough(new TextDecoderStream()).getReader(),
      readings = new Map();
    const consume = (async () => {
      let buf = "";
      while (true) {
        const { done, value } = await lines.read();
        if (done) break;
        const parts = (buf + value).split("\n");
        buf = parts.pop();
        for (const line of parts) {
          if (!line.startsWith("data: ")) continue;
          const now = Date.now(),
            event = JSON.parse(line.slice(6));
          assert.equal(event.source, "synthetic");
          assert.equal(event.event_type, "signal.observed");
          assert.ok(!readings.has(event.id));
          readings.set(event.id, now - Date.parse(event.timestamp));
        }
      }
    })();
    return { lines, readings, consume };
  };
  const clients = await Promise.all(Array.from({ length: 4 }, subscribe));
  const readings = clients[0].readings;
  const cdp = await page.context().newCDPSession(page);
  const memory = [];
  const memorySample = async () => {
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const { nodes, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
    const rss = Number(execFileSync("ps", ["-o", "rss=", "-p", String(proc.pid)], { encoding: "utf8" }));
    memory.push({
      second: Math.round((Date.now() - start) / 1000),
      browserHeapMiB: +(usedSize / 1048576).toFixed(2),
      serverRssMiB: +(rss / 1024).toFixed(2),
      nodes,
      jsEventListeners,
    });
  };
  await page.click("[data-tab=observe]");
  const lag = monitorEventLoopDelay({ resolution: 20 });
  const startLoad = loadavg()[0];
  lag.enable();
  const start = Date.now();
  await page.click("#monitor");
  const rates = [];
  await memorySample();
  while (Date.now() - start < seconds * 1000) {
    await delay(1000);
    const sample = (await page.locator("#rate").textContent()).match(/([0-9.]+) fps/);
    if (sample) rates.push(Number(sample[1]));
    if (Date.now() - start >= memory.length * 30000) await memorySample();
  }
  await page.click("#monitor");
  const elapsedMs = Date.now() - start;
  lag.disable();
  await delay(400);
  const events = await (await fetch(base + "/devices/" + id + "/events", { headers })).json();
  await memorySample();
  await Promise.all(
    clients.map(async ({ lines, consume }) => {
      await lines.cancel();
      await consume;
    }),
  );
  for (const client of clients) assert.deepEqual([...client.readings.keys()], [...readings.keys()]);
  abort.abort();
  await page.click("[data-tab=api]");
  await page.click("#share");
  await page.reload();
  await page.click("[data-tab=events]");
  await expect(page.locator("#total")).toContainText(events.length + " events");
  assert.deepEqual(errors, []);
  assert.equal(Math.min(2000, readings.size), events.length);
  assert.deepEqual(
    events.map((e) => e.id),
    [...readings.keys()].reverse().slice(0, 2000),
  );
  assert.ok(events.every((e) => readings.has(e.id)));
  assert.equal(new Set(events.map((e) => e.region_id)).size, 8);
  assert.ok(rates.length);
  const latencies = [...readings.values()].sort((a, b) => a - b);
  const quantile = (v, q) => v[Math.ceil(v.length * q) - 1];
  const result = {
    source: "synthetic",
    chrome: browser.version(),
    platform: process.platform,
    architecture: process.arch,
    workload:
      "Foreground, 800x480, 20 fps target, scene lock, one learned LED and seven overlapping untrained crops. Same-host browser UTC event creation to Node SSE receipt. Millisecond resolution. Excludes camera acquisition and physical detection.",
    elapsedMs,
    regions: 8,
    received: readings.size,
    subscribers: clients.length,
    diagnostics: {
      scope:
        "Reader process timer intervals at 20 ms resolution and host one-minute load. Includes delays outside the application. All subscribers run in this same Node process.",
      hostLoad: { start: startLoad, end: loadavg()[0] },
      readerTimerMs: {
        p50: lag.percentile(50) / 1e6,
        p95: lag.percentile(95) / 1e6,
        max: lag.max / 1e6,
      },
      deliveryBySubscriberMs: clients.map((client) => {
        const times = [...client.readings.values()].sort((a, b) => a - b);
        return {
          p50: quantile(times, 0.5),
          p95: quantile(times, 0.95),
          p99: quantile(times, 0.99),
          max: times.at(-1),
          overOneSecond: times.filter((t) => t > 1000).length,
        };
      }),
    },
    identicalStreamIds: true,
    rssAndHeapSamples: memory,
    memoryScope:
      "Samples before explicit GC. Chrome page JS heap, DOM node and listener allocations, companion RSS. Excludes video/GPU memory. Not peak allocation or a leak test.",
    regionsPerSecond: (readings.size * 1000) / elapsedMs,
    serverCount: events.length,
    storageCountVerified: true,
    ms: {
      p50: quantile(latencies, 0.5),
      p95: quantile(latencies, 0.95),
      p99: quantile(latencies, 0.99),
      max: latencies.at(-1),
    },
    displayedFps: {
      samples: rates.length,
      mean: rates.reduce((a, b) => a + b, 0) / rates.length,
      min: Math.min(...rates),
      max: Math.max(...rates),
    },
  };
  console.log(JSON.stringify(result, null, 2));
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(result, null, 2) + "\n");
} finally {
  abort.abort();
  await browser?.close();
  proc.kill();
}
