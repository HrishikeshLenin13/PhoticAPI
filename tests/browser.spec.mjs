import { firstEvent } from "./stream.mjs";
import { test, expect } from "@playwright/test";
const token = "statelens-test-fixture-private-loopback-only";
const headers = { Authorization: "Bearer " + token };
const base = "http://127.0.0.1:4398";
const errors = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});
async function demo(p) {
  await p.click("#demo");
  await expect(p.locator("#result")).toHaveText("Ready");
}
test("synthetic classification, rejection, teaching, deletion, calibration and reload", async ({
  page: p,
}) => {
  await demo(p);
  const result = p.locator("#result");
  await p.click("#teach details summary");
  await expect(p.locator("#comparison")).toContainText("Ready / Warning");
  await p.fill("#conditions", "Synthetic test fixture");
  await p.selectOption("#pattern", { label: "Red" });
  await expect(result).toHaveText("Warning");
  await p.selectOption("#pattern", { label: "Covered" });
  await expect(result).toHaveText("Unknown");
  await p.selectOption("#pattern", { label: "Blue" });
  await expect(result).toHaveText("Unknown");
  await p.fill("#label", "Custom");
  await p.click("#record");
  await expect(result).toHaveText("Custom", { timeout: 6500 });
  await p.locator("#threshold").fill("94");
  await p.reload();
  await expect(p.locator("#threshold")).toHaveValue("94");
  await p.click("#fixture");
  await p.selectOption("#pattern", { label: "Blue" });
  await expect(result).toHaveText("Custom");
  await p.locator("#examples button").last().click();
  await expect(result).toHaveText("Unknown");
  await p.selectOption("#pattern", { label: "Digits" });
  await expect(result).toHaveText(/^12\.4\d V$/);
  await p.fill("#unit", "mA");
  await p.press("#unit", "Tab");
  await expect(result).toContainText("mA");
  await p.check("#invert");
  await expect(result).toHaveText("Unknown");
  await p.uncheck("#invert");
  await expect(result).toContainText("mA");
  await p.click("#disconnect");
  await expect(p.locator("#blank")).toBeVisible();
});
test("new profile, camera fixture, ROI draw/move/resize, keyboard and cleanup", async ({ page: p }) => {
  await p.click("#topActions a");
  await expect(p.locator("#cards")).toContainText("No profiles");
  await p.click("#create");
  await p.fill("#device", "Desk <test>");
  await p.click("#newForm .primary");
  await p.click("#monitor");
  await expect(p.locator("#toast")).toContainText("Start a source");
  await p.click("#settings");
  await p.selectOption("#width", "640");
  await p.selectOption("#fps", "15");
  await p.click("#camera");
  await expect(p.locator("#rate")).toContainText("fps");
  const rect = await p.locator("#feed").boundingBox();
  const drag = async (x, y, dx, dy) => {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, y + dy, { steps: 8 });
    await p.mouse.up();
  };
  await drag(rect.x + 80, rect.y + 80, 125, 105);
  const box = p.locator(".box");
  const first = await box.boundingBox();
  expect(first.width).toBeCloseTo(125, 0);
  await drag(first.x + 12, first.y + 12, 30, 20);
  const second = await box.boundingBox();
  expect(second.x - first.x).toBeCloseTo(30, 0);
  await drag(second.x + second.width, second.y + second.height, 25, 30);
  expect((await box.boundingBox()).width).toBeCloseTo(150, 0);
  await p.press("#regions button", "Shift+ArrowRight");
  expect((await box.boundingBox()).width).toBeGreaterThan(150);
  await p.fill("#regionName", "Test region");
  await p.press("#regionName", "Tab");
  await p.click("#add");
  await expect(box).toHaveCount(2);
  p.on("dialog", (dialog) => dialog.accept());
  await p.click("#remove");
  await expect(box).toHaveCount(1);
  await p.click("#monitor");
  await expect(p.locator("#recent")).toContainText("Teach a state");
  await p.click(".title a");
  await expect(p.locator("#cards")).toContainText("Desk <test>");
  await p.click("[data-del]");
  await expect(p.locator("#cards")).toContainText("No profiles");
});
test("permission denial, bad media, generated WebM playback, seek, pause and replay", async ({
  page: p,
}) => {
  await demo(p);
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await p.click("#camera");
  await expect(p.locator("#toast")).toContainText("permission denied");
  await p.setInputFiles("#file", {
    name: "broken.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("invalid"),
  });
  await expect(p.locator("#toast")).toContainText("Cannot play");
  await p.setInputFiles("#file", "tests/fixtures/colors.webm");
  await expect(p.locator("#source")).toContainText("Video replay");
  await p.click("#play");
  await expect(p.locator("#play")).toHaveText("Play");
  await p.locator("#seek").fill("0.7");
  await expect(p.locator("#position")).toHaveText("4.2 s");
  await p.click("#play");
  await expect(p.locator("#play")).toHaveText("Replay", { timeout: 5500 });
  await p.click("#play");
  await expect(p.locator("#play")).toHaveText("Pause");
});
test("API authorization, opt-in SSE, filtered REST reads and removal", async ({ page: p, request }) => {
  await demo(p);
  expect((await request.get("/devices")).status()).toBe(401);
  expect(
    (await request.post("/sync", { headers: { Origin: "https://example.org" }, data: {} })).status(),
  ).toBe(403);
  expect((await request.post("/sync", { headers: { Origin: base }, data: {} })).status()).toBe(400);
  expect((await request.get("/.env")).status()).toBe(404);
  await p.click("[data-tab=api]");
  await p.click("#share");
  const get = async (path) => (await request.get(path, { headers })).json();
  const id = p.url().split("/").pop(),
    prefix = "/devices/" + id;
  await expect.poll(async () => (await get("/devices")).length).toBe(1);
  const res = await fetch(base + "/stream", { headers, signal: AbortSignal.timeout(8000) });
  expect(res.status).toBe(200);
  const reader = res.body.getReader();
  try {
    await p.click("#monitor");
    const event = await firstEvent(reader);
    expect(event.device_id).toBe(id);
    expect(event.match.label).toBe("Ready");
  } finally {
    await reader.cancel();
  }
  expect((await get(prefix + "/events"))[0].source).toBe("synthetic");
  expect(await get(prefix + "/events?type=state.changed")).toEqual([]);
  expect((await get(prefix + "/signals")).length).toBeGreaterThan(0);
  expect((await get(prefix + "/state")).last_transition).toBeNull();
  expect((await get(prefix + "/schema")).properties.device_id.const).toBe(id);
  await p.click("#share");
  await expect.poll(async () => await get("/devices")).toEqual([]);
});
test("rules, cooldown, filtering, downloads and deletion", async ({ page: p }) => {
  await demo(p);
  await p.click("[data-tab=rules]");
  await p.fill("#target", "Ready");
  await p.click("#rule button");
  await p.click("[data-test]");
  await expect(p.locator("#toast")).toContainText("test alert");
  await p.click("[data-toggle]");
  await expect(p.locator("[data-toggle]")).toHaveText("Enable");
  await p.click("[data-toggle]");
  await p.click("#monitor");
  await expect(p.locator("#recent")).toContainText("Status LED · Ready");
  await p.waitForTimeout(1300);
  await p.click("#monitor");
  await p.click("[data-delete]");
  await p.click("[data-tab=events]");
  await p.click("#graph summary");
  await expect(p.locator("#edges")).toContainText("Observations are excluded");
  await p.fill("#search", "rule.fired");
  await p.selectOption("#period", "60");
  await expect(p.locator("#history details")).toHaveCount(1);
  await p.click("#history summary");
  await expect(p.locator("#history pre")).toContainText("synthetic");
  for (const id of ["csv", "json", "schema", "profile"]) {
    if (id === "schema") await p.click("[data-tab=api]");
    const download = p.waitForEvent("download");
    await p.click("#" + id);
    const file = await download;
    expect(await file.failure()).toBeNull();
    const text = await (await file.createReadStream()).toArray();
    expect(Buffer.concat(text).length).toBeGreaterThan(80);
  }
  await p.click("[data-tab=events]");
  p.once("dialog", (dialog) => dialog.accept());
  await p.click("#clear");
  await expect(p.locator("#total")).toContainText("0 events");
});
test("narrow viewport and navigation", async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 800 });
  await demo(p);
  for (const id of ["observe", "events", "rules", "api"]) {
    await p.click("[data-tab=" + id + "]");
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
  await p.click(".brand");
  await expect(p.locator("#home")).toBeVisible();
});
test("browser, voice and sound alerts invoke stubbed outputs, with a denied permission branch", async ({
  page: p,
}) => {
  await demo(p);
  await p.evaluate(() => {
    window.fixtureCalls = [];
    window.Notification = class {
      static permission = "denied";
      static async requestPermission() {
        return window.Notification.permission;
      }
      constructor(title, opts) {
        window.fixtureCalls.push([title, opts.body]);
      }
    };
    window.speechSynthesis.speak = (utterance) => {
      window.fixtureCalls.push(utterance.text);
    };
    window.AudioContext = class {
      resume() {}
      createOscillator() {
        return {
          connect: () => ({ connect: () => {} }),
          start: () => {
            window.fixtureCalls.push("tone");
          },
          stop: () => {},
        };
      }
      createGain() {
        return { gain: { value: 0 } };
      }
    };
  });
  await p.click("[data-tab=rules]");
  await p.fill("#target", "Ready");
  await p.selectOption("#action", "browser");
  await p.click("#rule button");
  await expect(p.locator("#toast")).toContainText("permission");
  await p.evaluate(() => {
    window.Notification.permission = "granted";
  });
  for (const action of ["browser", "sound", "speak", "log"]) {
    await p.selectOption("#action", action);
    await p.click("#rule button");
    await p.locator("[data-test]").last().click();
  }
  expect(await p.evaluate(() => window.fixtureCalls)).toEqual([
    ["PhoticAPI", "PhoticAPI test alert"],
    "tone",
    "PhoticAPI test alert",
  ]);
  await expect(p.locator("#toast")).toContainText("Test only");
});
test("camera source loss logs an alert and stops monitoring", async ({ page: p }) => {
  await demo(p);
  await p.evaluate(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await get(constraints);
      window.fixtureTrack = stream.getVideoTracks()[0];
      return stream;
    };
  });
  await p.click("#camera");
  await expect(p.locator("#rate")).toContainText("fps");
  await p.click("[data-tab=rules]");
  await p.selectOption("#trigger", "lost");
  await p.click("#rule button");
  await p.click("#monitor");
  await p.evaluate(() => window.fixtureTrack.dispatchEvent(new Event("ended")));
  await expect(p.locator("#health")).toHaveText("Disconnected");
  await p.click("[data-tab=events]");
  await expect(p.locator("#history")).toContainText("source.lost");
  await expect(p.locator("#history")).toContainText("rule.fired");
});
