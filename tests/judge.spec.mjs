import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { device, region, eventFor } from "../dist/src/model.js";
const origin = "http://127.0.0.1:4398";
const headers = { Authorization: "Bearer statelens-test-fixture-private-loopback-only" };
let errors = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

test("Judge Mode processes real pixels, teaches, reads a scoped live feed and leaves no saved device", async ({
  page: p,
  request,
}) => {
  const addresses = [];
  p.on("request", (r) => addresses.push(r.url()));
  await p.goto("/");
  await p.click("#judge");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.click('[data-pattern="3"]');
  await expect(p.locator("#result")).toHaveText("Unknown");
  await p.click('[data-pattern="1"]');
  await expect(p.locator("#jAlert")).toContainText("Last alert");
  await expect(p.locator("#jPayload")).toContainText("synthetic", { useInnerText: false });
  const b = await p.locator("#boxes").boundingBox();
  await p.mouse.move(b.x + 45, b.y + 35);
  await p.mouse.down();
  await p.mouse.move(b.x + 90, b.y + 60);
  await p.mouse.up();
  await expect(p.locator("#result")).toHaveText("Unknown");
  await p.click("#jFit");
  await expect(p.locator("#result")).toHaveText("Warning");
  await p.click("#jNext");
  await expect(p.locator("#result")).toHaveText("Unknown");
  await p.fill("#label", "Calibrated blue");
  await p.click("#record");
  await expect(p.locator("#result")).toHaveText("Calibrated blue", { timeout: 6000 });
  await p.click('[data-pattern="0"]');
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.click('[data-pattern="2"]');
  await expect(p.locator("#result")).toHaveText("Calibrated blue");
  expect(addresses.some((x) => x.endsWith("/sync"))).toBe(false);
  await p.click("#jNext");
  await expect(p.locator("#result")).toHaveText("Warning");
  await expect(p.locator("#jList .item").first()).toContainText("Warning");
  await p.click("#jRead");
  await expect(p.locator("#jStatus")).toContainText("HTTP 200");
  const event = JSON.parse(await p.locator("#jResponse").textContent());
  expect(event.source).toBe("synthetic");
  expect(event.match.label).toBe("Warning");
  const url = "/devices/" + event.device_id + "/events";
  expect((await request.get(url)).status()).toBe(401);
  expect((await (await request.get(url, { headers })).json()).some((x) => x.id === event.id)).toBe(true);
  await p.click("#jNext");
  await expect.poll(async () => (await request.get(url, { headers })).status()).toBe(404);
  await expect(p.locator("#result")).toHaveText(/^12\.4\d V$/);
  await p.click('[data-pattern="6"]');
  await p.locator("#jAngle").press("End");
  await expect
    .poll(async () => parseFloat(await p.locator("#result").textContent()))
    .toBeGreaterThan(99);
  await p.click("#jNext");
  await expect(p.locator("#jMetrics")).toContainText("3600");
  await expect(p.locator("#jEdges")).toContainText("excluded from events");
  await expect(p.locator("#jEdges svg")).toBeVisible();
  await p.click("#runChecks");
  await expect(p.locator("#checkResults")).toContainText("31 / 31");
  await p.click("#jNext");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.click(".judgeTitle a");
  await expect(p.locator("#cards")).toContainText("No profiles");
  expect(addresses.every((x) => x.startsWith(origin))).toBe(true);
});
test("walkthrough fits desktop, tablet and phone widths including responses and graph", async ({
  page: p,
}) => {
  await p.goto("/#judge");
  await expect(p.locator("#result")).toHaveText("Ready");
  for (const width of [320, 375, 520, 768, 820, 912, 1024, 1440]) {
    await p.setViewportSize({ width, height: 860 });
    for (let step = 0; step < 5; step++) {
      await p.click('button[data-step="' + step + '"]');
      if (step === 2) {
        await p.click("#jRead");
        await expect(p.locator("#jStatus")).toContainText("HTTP 200");
      }
      if (step === 3) await p.click('[data-pattern="6"]');
      if (step === 4) await expect(p.locator("#jMetrics")).toContainText("3600");
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
        "step " + step + " at " + width,
      ).toEqual(width);
    }
  }
});
test("malformed feeds, ownership, duplicate IDs, revocation and filters", async ({ request }) => {
  const d = device("Synthetic", "Fixture"),
    r = region("Status");
  const e = eventFor(
    d,
    r,
    "synthetic",
    { label: "A", similarity: 1, reliable: true, reason: "Fixture" },
    null,
    null,
  );
  const body = {
    id: d.id,
    name: d.name,
    category: d.category,
    source: "synthetic",
    monitoring: true,
    events: [e],
    regions: [{ ...r, labels: ["A"] }],
  };
  const key = randomUUID();
  const post = async (data, k = key) =>
    (await request.post("/sync", { headers: { Origin: origin, "X-StateLens-Feed": k }, data })).status();
  for (const changed of [
    { events: [e, e] },
    { events: [{ ...e, evidence: { ...e.evidence, frame: "fixture" } }] },
    { regions: [{ ...r, labels: [], h: 0 }] },
    { regions: [...body.regions, ...body.regions] },
    { events: [{ ...e, source: "camera" }] },
    { webhooks: [e.id] },
    { source: null },
    { events: [{ ...e, region_id: "other" }] },
    { preview: "yes" },
    { events: [{ ...e, match: { ...e.match, label: null } }] },
    { events: [{ ...e, timestamp: "3/5" }] },
  ]) {
    expect(await post({ ...body, ...changed })).toBe(400);
  }
  expect(await post(body, "invalid")).toBe(403);
  expect(await post(body)).toBe(200);
  const twin = await (await request.get("/devices/" + d.id + "/twin", { headers })).json();
  expect(twin.regions[0]).not.toHaveProperty("examples");
  expect(twin.regions[0]).not.toHaveProperty("inverted");
  expect(await post(body)).toBe(200);
  expect(await post(body, randomUUID())).toBe(403);
  expect(await post({ id: d.id, remove: true }, randomUUID())).toBe(403);
  const url = "/devices/" + d.id + "/events";
  expect((await request.get(url, { headers: { "X-StateLens-Feed": key } })).status()).toBe(401);
  expect(await (await request.get(url, { headers })).json()).toHaveLength(1);
  for (const suffix of [
    "?since=1",
    "?limit=2e2",
    "?limit=0",
    "?region=",
    "?type=invalid",
    "?limit=1&limit=2",
    "?invalid=yes",
  ]) {
    expect((await request.get(url + suffix, { headers })).status()).toBe(400);
  }
  expect((await request.get("/stream?type=bogus", { headers })).status()).toBe(400);
  expect(await post({ id: d.id, remove: true })).toBe(200);
  expect(await post(body)).toBe(403);
  expect((await request.get(url, { headers })).status()).toBe(404);
});
test("local sharing recovers from server failure without losing the monitoring session", async ({
  page: p,
}) => {
  await p.goto("/#judge");
  await p.click('button[data-step="2"]');
  await expect(p.locator("#jList")).toContainText("Warning");
  await p.route("**/sync", (route) => route.fulfill({ status: 503, body: "offline" }));
  await p.click("#jRead");
  await expect(p.locator("#jStatus")).toContainText("Sharing stopped");
  await p.unroute("**/sync");
  await p.click("#jRead");
  await expect(p.locator("#jStatus")).toContainText("HTTP 200");
  await p.click("#jStop");
  await expect(p.locator("#jStatus")).toContainText("stopped");
  await expect(p.locator("#result")).toHaveText("Warning");
});
test("old inline history migrates atomically, corrupt sibling stays isolated and clearing persists", async ({
  page: p,
}) => {
  const d = device("Migrated", "Fixture"),
    r = region("Lamp");
  d.regions.push(r);
  d.events.push(
    eventFor(
      d,
      r,
      "synthetic",
      { label: "Original", similarity: 1, reliable: true, reason: "Fixture" },
      null,
      null,
    ),
  );
  await p.goto("/logo.svg");
  await p.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("statelens", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("profiles", { keyPath: "id" });
        req.onsuccess = () => {
          const tx = req.result.transaction("profiles", "readwrite");
          tx.objectStore("profiles").put(data);
          tx.objectStore("profiles").put({ ...data, id: "corrupt", regions: [{}] });
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    d,
  );
  await p.goto("/#devices");
  await expect(p.locator("#cards")).toContainText("Migrated");
  await expect(p.locator("#toast")).toContainText("damaged");
  await p.goto("/#device/" + d.id);
  await expect(p.locator("#recent")).toContainText("Original");
  await p.click("#fixture");
  await p.click("#monitor");
  await expect(p.locator("#recent .item")).toHaveCount(2);
  await p.click("#monitor");
  await p.reload();
  await expect(p.locator("#recent")).toContainText("Original");
  await p.click("[data-tab=events]");
  p.once("dialog", (dialog) => dialog.accept());
  await p.click("#clear");
  await expect(p.locator("#total")).toContainText("0 events");
  await p.reload();
  await expect(p.locator("#recent")).toContainText("Start monitoring");
});
test("camera enumeration can fail or resolve after disconnect, and removing the last region stops logging", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.click("#demo");
  await p.evaluate(() => {
    navigator.mediaDevices.enumerateDevices = async () => {
      throw new Error("fixture denied");
    };
  });
  await p.click("#camera");
  await expect(p.locator("#source")).toContainText("Camera");
  await p.click("#disconnect");
  await p.evaluate(() => {
    navigator.mediaDevices.enumerateDevices = () =>
      new Promise((resolve) => {
        window.releaseCamera = resolve;
      });
  });
  await p.click("#camera");
  await p.waitForFunction(() => !!window.releaseCamera);
  await p.click("#disconnect");
  await p.click("#fixture");
  await p.evaluate(() =>
    window.releaseCamera([{ kind: "videoinput", deviceId: "late", label: "expired" }]),
  );
  await expect(p.locator("#result")).toHaveText("Ready");
  await expect(p.locator("#cameras")).not.toContainText("expired");
  await p.click("#monitor");
  p.once("dialog", (d) => d.accept());
  await p.click("#remove");
  await expect(p.locator("#monitor")).toHaveText("Start monitoring");
});

test("external actions require separate authorization and it is cleared on stop · intercepted receiver", async ({
  page: p,
  request,
}) => {
  const key = "c".repeat(40);
  const d = device("Example", "Synthetic"),
    r = region("Lamp");
  const fired = {
    ...eventFor(
      d,
      r,
      "synthetic",
      { label: "Ready", reliable: true, reason: "Fixture", similarity: 1 },
      null,
      null,
    ),
    event_type: "rule.fired",
    message: "Fixture alert",
    rule_id: randomUUID(),
  };
  const raw = {
    id: d.id,
    name: d.name,
    category: d.category,
    source: "synthetic",
    monitoring: true,
    regions: [{ ...r, labels: ["Ready"] }],
    events: [fired],
    webhooks: [fired.id],
  };
  const response = await request.post("/sync", {
    headers: { Origin: origin, "X-StateLens-Feed": randomUUID() },
    data: raw,
  });
  expect(response.status()).toBe(403);
  await p.route("**/capabilities", (route) => route.fulfill({ json: { webhook: true } }));
  let delivered = 0,
    wrong = false;
  await p.route("**/sync", (route) => {
    const req = route.request();
    if (req.postDataJSON().webhooks?.length) {
      if (req.headers()["x-statelens-dispatch"] !== key) wrong = true;
      delivered++;
    }
    return route.fulfill({ json: { failed: 0 } });
  });
  await p.goto("/");
  await p.click("#demo");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.click("[data-tab=api]");
  await p.click("#share");
  await p.click("[data-tab=rules]");
  await p.fill("#target", "Ready");
  await p.selectOption("#action", "webhook");
  await p.click("#rule button");
  await expect(p.locator("#toast")).toContainText("dispatch token");
  await p.click("[data-tab=api]");
  await p.locator("summary", { hasText: "Webhook delivery" }).click();
  await p.fill("#dispatchKey", key);
  await p.click("[data-tab=rules]");
  await p.selectOption("#action", "webhook");
  await p.fill("#target", "Ready");
  p.once("dialog", (dialog) => dialog.accept());
  await p.click("#rule button");
  await p.click("#monitor");
  await expect.poll(() => delivered).toBe(1);
  expect(wrong).toBe(false);
  await p.click("[data-tab=api]");
  await p.click("#share");
  await expect(p.locator("#dispatchKey")).toHaveValue("");
});

test("short tour recovers from a misplaced crop, protects references and teaches from its main action", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 815 });
  await p.goto("/#judge");
  await expect(p.locator("#jLive")).toHaveText("Ready");
  await p.locator("#boxes").click({ position: { x: 12, y: 15 } });
  await expect(p.locator("#result")).toHaveText("Unknown");
  await p.click("#jNext");
  await expect(p.locator("#examples button")).toHaveCount(0);
  await p.fill("#label", "Ready");
  await p.click("#jNext");
  await expect(p.locator("#toast")).toContainText("new name");
  await p.fill("#label", "");
  await p.click("#jNext");
  await expect(p.locator("#jNext")).toBeDisabled();
  await expect(p.locator("#jLive")).toHaveText("Standby", { timeout: 6500 });
  await p.click("#jNext");
  await p.click("#jRead");
  await expect(p.locator("#jStatus")).toContainText("HTTP 200");
  expect(JSON.parse(await p.locator("#jResponse").textContent()).match.label).toBe("Warning");
  await p.click('button[data-step="4"]');
  await expect(p.locator("#jMetrics")).toContainText("94.68%");
});
