import { firstEvent } from "./stream.mjs";
import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
const token = "statelens-test-fixture-private-loopback-only";
const headers = { Authorization: "Bearer " + token };
const errors = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.click("#demo");
  await expect(page.locator("#result")).toHaveText("Ready");
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});
test("scene lock compensates for motion, dimming and noise and rejects severe occlusion", async ({
  page: p,
}) => {
  await p.click("#lock");
  await expect(p.locator("#alignment")).toContainText("Offset");
  await p.click("#stress");
  for (const [id, value] of [
    ["light", "68"],
    ["offset", "12"],
    ["noise", "8"],
  ]) {
    await p.fill("#" + id, value);
    await p.press("#" + id, "Tab");
  }
  await expect(p.locator("#alignment")).toContainText("Offset 12");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.check("#occluded");
  await expect(p.locator("#result")).toHaveText("Unknown");
  await expect(p.locator("#reason")).toContainText("Scene changed");
  await p.click("#resetScene");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.click("#lock");
  await p.selectOption("#pattern", { label: "Pulse" });
  await p.fill("#hz", "1");
  await p.fill("#duty", "50");
  await p.press("#duty", "Tab");
  await expect(p.locator("#result")).toHaveText("Unknown");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.selectOption("#pattern", { label: "Dial" });
  await expect(p.locator("#result")).toHaveText("50 %");
  await p.fill("#angle", "81");
  await p.press("#angle", "Tab");
  // 81° maps to 80% of the calibrated span. Check both sides of the target
  // within the bench's half-unit tolerance, including fractional readings.
  await expect
    .poll(async () => Math.abs(parseFloat(await p.locator("#result").textContent()) - 80))
    .toBeLessThanOrEqual(0.5);
  await expect(p.locator("#result")).toContainText("%");
  await p.selectOption("#pattern", { label: "Digits" });
  await p.check("#autoCutoff");
  await p.fill("#light", "42");
  await p.press("#light", "Tab");
  await expect(p.locator("#result")).toHaveText(/^12\.4\d V$/);
});
test("restores a calibration to a different device, clear data boundaries and active LED discovery", async ({
  page: p,
}) => {
  const old = p.url();
  await p.click("#monitor");
  await expect(p.locator("#recent")).toContainText("Ready");
  await p.click("[data-tab=api]");
  const [file] = await Promise.all([p.waitForEvent("download"), p.click("#profile")]);
  const path = await file.path();
  await p.click(".title a");
  await p.setInputFiles("#profileFile", {
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(p.locator("#toast")).toContainText("Invalid calibration");
  await p.setInputFiles("#profileFile", path);
  await expect(p.locator("#examples button")).toHaveCount(2);
  expect(p.url()).not.toBe(old);
  await expect(p.locator("#recent")).toContainText("Start monitoring");
  await p.click("#fixture");
  await expect(p.locator("#result")).toHaveText("Ready");
  p.once("dialog", (d) => d.accept());
  await p.click("#remove");
  await p.click("#find");
  await expect(p.locator("#regions")).toContainText("Indicator 1");
  await expect(p.locator("#reason")).toContainText("Teach a state");
});
test("separate visible studios combine fresh labels and stop on peer disconnect", async ({
  context,
  page: p,
}) => {
  const peer = await context.newPage();
  await peer.goto("/");
  await peer.click("#demo");
  await expect(peer.locator("#result")).toHaveText("Ready");
  await p.click("[data-tab=rules]");
  await expect(p.locator("#peer option")).toHaveCount(2);
  await p.selectOption("#peer", { index: 1 });
  await p.fill("#peerLabel", "Warning");
  await p.fill("#target", "Ready");
  await p.fill("#cooldown", "1");
  await p.click("#rule button");
  await peer.click("#monitor");
  await p.click("#monitor");
  await p.waitForTimeout(1300);
  await expect(p.locator("#recent")).not.toContainText("Status LED · Ready");
  await peer.selectOption("#pattern", { label: "Red" });
  await expect(p.locator("#recent")).toContainText("Status LED · Ready", { timeout: 7000 });
  await peer.click("#disconnect");
  await p.waitForTimeout(1500);
  await p.click("[data-tab=events]");
  await p.fill("#search", "rule.fired");
  const count = await p.locator("#history details").count();
  await p.waitForTimeout(2300);
  await expect(p.locator("#history details")).toHaveCount(count);
  await peer.close();
});
test("interactive graph fixture is isolated, timeline and calculator update", async ({ page: p }) => {
  await p.click("[data-tab=events]");
  await p.click("#graph>summary");
  await p.check("#graphDemo");
  await expect(p.locator("#edges svg g")).toHaveCount(4);
  await expect(p.locator("#edges")).toContainText("Synthetic graph fixture");
  await p.locator("#edges summary").first().click();
  await expect(p.locator("#edges pre").first()).toBeVisible();
  await expect(p.locator("#total")).toContainText("0 events");
  await p.click("#monitor");
  await expect(p.locator("#timeline span")).toHaveCount(1);
  await p.click(".brand");
  await p.click('[href="#calculator"]');
  await expect(p.locator("#savings")).toHaveText("$190");
  await p.fill("#remaining", "100");
  await expect(p.locator("#savings")).toHaveText("-$50");
  await p.fill("#remaining", "101");
  await expect(p.locator("#savings")).toContainText("Check");
});
test("read-only MCP lifecycle and all seven tools against a live shared device", async ({
  page: p,
  request,
}) => {
  await p.selectOption("#pattern", { label: "Digits" });
  await expect(p.locator("#result")).toContainText(" V");
  await p.click("[data-tab=api]");
  await p.click("#share");
  await p.click("#monitor");
  const id = p.url().split("/").pop();
  const get = async (uri) => request.get("/devices/" + id + "/" + uri, { headers });
  await expect.poll(async () => (await get("readings")).status()).toBe(200);
  await expect.poll(async () => (await (await get("readings")).json()).length).toBeGreaterThan(0);
  expect((await get("events?limit=-1")).status()).toBe(400);
  expect((await get("events?since=bad")).status()).toBe(400);
  expect((await (await get("events?limit=1")).json()).length).toBe(1);
  const child = spawn(process.execPath, ["tools/mcp.mjs"], {
    env: { ...process.env, PORT: "4398", STATELENS_TOKEN: token },
  });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let n = 0;
  async function call(method, params = {}) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: ++n, method, params }) + "\n");
    const answer = JSON.parse((await lines.next()).value);
    expect(answer.id).toBe(n);
    return answer;
  }
  try {
    const hello = await call("initialize", {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    });
    expect(hello.result.protocolVersion).toBe("2025-11-25");
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    const { tools } = (await call("tools/list")).result;
    expect(tools).toHaveLength(7);
    for (const item of tools) {
      expect(item.annotations.readOnlyHint).toBe(true);
      const result = await call("tools/call", {
        name: item.name,
        arguments: item.name === "list_devices" ? {} : { device_id: id },
      });
      expect(result.result.isError).toBe(false);
      const value = JSON.parse(result.result.content[0].text);
      if (item.name === "get_device_twin") {
        expect(value.monitoring).toBe(true);
        expect(value.regions).toHaveLength(2);
      }
      if (item.name === "query_device_readings") expect(value[0].reading).toBeGreaterThan(12);
    }
    expect((await call("tools/call", { name: "delete", arguments: {} })).error.code).toBe(-32602);
    expect(
      (await call("tools/call", { name: "get_recent_events", arguments: { device_id: id, limit: 999 } }))
        .error.code,
    ).toBe(-32602);
  } finally {
    child.stdin.end();
    await p.click("#share");
  }
});
test("narrow onboarding, simulation controls and graph fit the viewport", async ({ page: p }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 850 });
    await p.click("[data-tab=observe]");
    if (await p.locator("#scene").isHidden()) await p.click("#stress");
    for (const tab of ["observe", "rules", "events", "api"]) {
      await p.click("[data-tab=" + tab + "]");
      if (tab === "events" && (await p.locator("#graphDemo").isHidden())) {
        await p.click("#graph>summary");
        await p.check("#graphDemo");
      }
      expect(await p.evaluate(() => document.documentElement.scrollWidth), tab + " width " + width).toBe(
        width,
      );
    }
  }
});
test("synthetic bench, valid and invalid offline score reports and held-out calibration", async ({
  page: p,
}) => {
  await p.selectOption("#pattern", { label: "Blue" });
  await p.check("#held");
  await p.fill("#label", "Reserved sample");
  await p.click("#record");
  await expect(p.locator("#examples")).toContainText("held out", { timeout: 6000 });
  await expect(p.locator("#result")).toHaveText("Unknown");
  await p.click("[data-tab=lab]");
  await p.click("#runChecks");
  await expect(p.locator("#checkResults")).toContainText("31 / 31");
  await expect(p.locator("#checkResults")).toContainText("20 / 20");
  const [download] = await Promise.all([p.waitForEvent("download"), p.click("#saveChecks")]);
  expect(await download.failure()).toBeNull();
  const report = {
    partition: "validation",
    baseline: { overall: { accuracy: 0.5, macroF1: 0.4, count: 2, unknownRejection: null } },
  };
  const load = async (obj) =>
    p.setInputFiles("#scoreFile", {
      name: "report.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(obj)),
    });
  await load(report);
  await expect(p.locator("#scores")).toContainText("Accuracy 50.0%");
  report.sources = ["synthetic"];
  report.candidate = {
    overall: { ...report.baseline.overall, p50Ms: 4, p95Ms: 6 },
    byCondition: [{ condition: "<fixture>", accuracy: 0.5, macroF1: 0.4, count: 2 }],
  };
  await load(report);
  await expect(p.locator("#scores")).toContainText("synthetic");
  await expect(p.locator("#scores")).toContainText("p95 6.00 ms");
  await p.locator("#scores summary").click();
  await expect(p.locator("#scores")).toContainText("<fixture>");
  await load({});
  await expect(p.locator("#scores")).toContainText("unmodified JSON");
});
test("duplicate studios are prevented and the calibration can be reopened after release", async ({
  page: p,
  context,
}) => {
  const address = p.url();
  const duplicate = await context.newPage();
  await duplicate.goto(address);
  await expect(duplicate.locator("#devices")).toBeVisible();
  await expect(duplicate.locator("#toast")).toContainText("another window");
  await p.click(".title a");
  await duplicate.goto(address);
  await expect(duplicate.locator("#studio")).toBeVisible();
  await duplicate.close();
});
test("filtered subscriptions and invalid write boundaries", async ({ page: p, request }) => {
  const id = p.url().split("/").pop();
  const base = "http://127.0.0.1:4398";
  const bad = await request.post("/sync", {
    headers: { Origin: base },
    data: {
      id,
      name: "Fixture",
      category: "Test",
      regions: [],
      monitoring: true,
      source: "synthetic",
      events: [{ device_id: id, event_type: "signal.observed", match: {} }],
    },
  });
  expect(bad.status()).toBe(400);
  expect((await request.get("/capabilities")).ok()).toBe(true);
  const stream = await fetch(base + "/stream?device=" + id + "&type=rule.fired", {
    headers,
    signal: AbortSignal.timeout(12000),
  });
  expect(stream.status).toBe(200);
  const reader = stream.body.getReader();
  try {
    await p.click("[data-tab=rules]");
    await p.fill("#target", "Ready");
    await p.click("#rule button");
    await p.click("[data-tab=api]");
    await p.click("#share");
    await p.click("#monitor");
    const event = await firstEvent(reader);
    expect(event.device_id).toBe(id);
    expect(event.event_type).toBe("rule.fired");
    await p.click("#share");
  } finally {
    await reader.cancel();
  }
});

test("rule history and device summaries show real logged alerts with source", async ({ page: p }) => {
  await p.click("[data-tab=rules]");
  await p.fill("#target", "Ready");
  await p.selectOption("#action", "log");
  await p.click("#rule button");
  await p.click("[data-test]");
  await expect(p.locator("#alerts")).toContainText("No alerts");
  await p.click("#monitor");
  await expect(p.locator("#alerts")).toContainText("Status LED · Ready");
  await expect(p.locator("#alerts")).toContainText("synthetic");
  await p.click(".title a");
  await expect(p.locator("#cards")).toContainText("Last alert · Status LED · Ready");
  await expect(p.locator("#cards")).toContainText("Last observed");
});

test("fixed participant-interface fixtures exercise profile switches, state rules, duration and graph", async ({
  page: p,
}) => {
  // Only this isolated browser test receives literal outputs. No signal analysis or transition logic.
  await p.route("**/personal/temporal.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "export const temporalEnabled=true;export function extractTemporal(){return {reliable:true,vector:[0.42],hz:2}}",
    }),
  );
  await p.route("**/personal/transitions.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "export function createMachine(){return ()=>window.syntheticDecisions?.shift()??null}",
    }),
  );
  await p.reload();
  await p.click("#fixture");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.locator("#examples button").last().click();
  await p.click("#settings");
  await p.check("#timing");
  await p.check("#confirmations");
  await expect(p.locator("#reason")).toContainText("Temporal match");
  await p.click("[data-tab=rules]");
  await p.selectOption("#trigger", "entered");
  await p.fill("#target", "Ready");
  await p.selectOption("#action", "log");
  await p.click("#rule button");
  await p.evaluate(() => {
    window.syntheticDecisions = [{ previous: "Standby", current: "Ready", at: 0 }];
  });
  await p.click("#monitor");
  await expect(p.locator("#alerts")).toContainText("Status LED");
  await p.click("[data-tab=events]");
  await p.click("#graph>summary");
  await expect(p.locator("#edges")).toContainText("Ready from Standby");
  await expect(p.locator("#edges")).toContainText("s at last observation");
  await p.fill("#search", "state.changed");
  await expect(p.locator("#history details")).toHaveCount(1);
  await expect(p.locator("#history pre")).toContainText('"hz": 2');
  await p.reload();
  await p.click("#settings");
  await expect(p.locator("#timing")).toBeChecked();
  await expect(p.locator("#confirmations")).toBeChecked();
  await p.uncheck("#timing");
  await p.uncheck("#confirmations");
  await p.click("[data-tab=rules]");
  await expect(p.locator("#trigger option[value=entered]")).toHaveCount(0);
});

test("a simulated browser suspension cancels an incomplete recording and allows a new one", async ({
  page: p,
}) => {
  await p.fill("#label", "Interrupted");
  await p.click("#record");
  await expect(p.locator("#record")).toContainText("Cancel ·");
  // Advance the wall clock only in this disposable synthetic browser context.
  await p.evaluate(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 2000;
  });
  await expect(p.locator("#toast")).toContainText("gap in capture");
  await expect(p.locator("#record")).toHaveText("Record 3s");
  await expect(p.locator("#examples button")).toHaveCount(2);
  await p.fill("#label", "Recovered");
  await p.check("#held");
  await p.click("#record");
  await expect(p.locator("#examples")).toContainText("Recovered · held out", { timeout: 6500 });
  await expect(p.locator("#examples")).not.toContainText("Interrupted");
});

test("optional spatial anomaly rejection survives import and routes unusual appearances to an alert", async ({
  page: p,
}) => {
  await p.locator("#appearance summary").click();
  await p.check("#checkAppearance");
  await expect(p.locator("#appearanceInfo")).toContainText("Record three");
  await p.click("[data-tab=api]");
  const [file] = await Promise.all([p.waitForEvent("download"), p.click("#profile")]);
  const profile = JSON.parse(
    await (await import("node:fs/promises")).readFile(await file.path(), "utf8"),
  );
  const examples = profile.regions[0].examples;
  // Duplicate a constant color as explicit synthetic calibration fixtures.
  examples.push({ ...examples[0], id: "synthetic-2" }, { ...examples[0], id: "synthetic-3" });
  await p.click(".title a");
  await p.setInputFiles("#profileFile", {
    name: "synthetic-references.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(profile)),
  });
  await expect(p.locator("#examples button")).toHaveCount(4);
  await p.click("#fixture");
  await expect(p.locator("#result")).toHaveText("Ready");
  await expect(p.locator("#appearanceInfo")).toContainText("Checking Ready");
  await p.click("#stress");
  await p.fill("#light", "85");
  await p.press("#light", "Tab");
  await expect(p.locator("#reason")).toContainText("Unusual appearance");
  await expect(p.locator("#result")).toHaveText("Unknown");
  await p.click("[data-tab=rules]");
  await p.selectOption("#trigger", "anomaly");
  await p.selectOption("#action", "log");
  await p.click("#rule button");
  await p.click("#monitor");
  await expect(p.locator("#alerts")).toContainText("Unusual appearance");
  await p.click("#monitor");
  await p.click("[data-tab=observe]");
  if (await p.locator("#checkAppearance").isHidden()) await p.locator("#appearance summary").click();
  await p.uncheck("#checkAppearance");
  await expect(p.locator("#result")).toHaveText("Ready");
});

test("rule builder offers only compatible conditions and logs held numeric thresholds", async ({
  page: p,
}) => {
  await p.click("[data-tab=rules]");
  await expect(p.locator("#trigger option[value=above]")).toHaveJSProperty("disabled", true);
  await expect(p.locator("#trigger option[value=anomaly]")).toHaveJSProperty("disabled", true);
  await expect(p.locator("#stateNames option")).toHaveCount(2);
  await p.click("[data-tab=observe]");
  await p.selectOption("#pattern", { label: "Digits" });
  await expect(p.locator("#result")).toContainText(" V");
  await p.click("[data-tab=rules]");
  await p.selectOption("#which", { label: "Voltage" });
  await expect(p.locator("#trigger option[value=observed]")).toHaveJSProperty("disabled", true);
  await expect(p.locator("#trigger")).toHaveValue("above");
  await expect(p.locator("#targetCaption")).toHaveText("Reading V");
  await p.fill("#target", "12");
  await p.fill("#hold", "1");
  await p.selectOption("#action", "log");
  await p.click("#addRule");
  await p.click("#monitor");
  await expect(p.locator("#alerts")).toContainText("Voltage · 12.");
  await p.click("#monitor");
  await p.selectOption("#which", { label: "Status LED" });
  await expect(p.locator("#trigger")).toHaveValue("observed");
  await expect(p.locator("#target")).toHaveValue("");
});
