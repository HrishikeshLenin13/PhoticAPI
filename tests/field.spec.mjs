import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test.beforeEach(async ({ page: p }) => {
  await p.goto("/");
  await p.click("#demo");
  await expect(p.locator("#result")).toHaveText("Ready");
});
async function begin(p) {
  await p.click("#monitor");
  await p.click("[data-tab=field]");
  await p.fill("#fieldGroup", "test fixture");
  await p.fill("#fieldCondition", "controlled input");
  await p.fill("#fieldSeconds", "1");
}
async function results(p) {
  const [file] = await Promise.all([p.waitForEvent("download"), p.click("#fieldExport")]);
  return JSON.parse(await readFile(await file.path(), "utf8"));
}
test("guided fixture measurement uses the selected truth, protects calibration and separates interruptions", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 800 });
  await begin(p);
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await p.fill("#fieldTruth", "Nonexistent");
  await p.click("#fieldStart");
  await expect(p.locator("#fieldStatus")).toContainText("exact taught");
  await p.fill("#fieldTruth", "Warning");
  await p.click("#fieldStart");
  await expect(p.locator("#fieldStats")).toContainText("1 complete");
  await p.check("#fieldUnknown");
  await p.click("#fieldStart");
  await p.click("#fieldStop");
  await expect(p.locator("#fieldStats")).toContainText("1 interrupted");
  const a = await results(p);
  expect(a.summary.accuracy).toEqual(0);
  expect(a.summary.frames).toBeGreaterThan(1);
  expect(a.trials[0].origin).toBe("synthetic");
  expect(a.trials[0].category).toBe("Synthetic fixture");
  expect(a.trials[0].calibration.trainingCount).toBe(2);
  expect(a.trials[0].calibration.w).toBeGreaterThan(0);
  for (const row of a.trials[0].rows) {
    expect(Date.parse(row.timestamp)).toBeGreaterThan(0);
    expect(row.rejected).toBe(row.prediction === null);
  }
  expect(a.trials[1].interrupted).toBeTruthy();
  await p.click("#fieldBack");
  await p.selectOption("#pattern", { label: "Dial" });
  await expect(p.locator("#result")).toHaveText("50 %");
  await p.click("[data-tab=field]");
  await p.fill("#fieldTruth", "50");
  await p.click("#fieldStart");
  await expect(p.locator("#fieldStatus")).toContainText("Different input");
  p.once("dialog", (d) => d.accept());
  await p.click("#fieldReset");
  await expect(p.locator("#fieldExport")).toBeDisabled();
});
test("guided test keeps a fake browser camera explicitly labeled as a fixture and excludes loss", async ({
  page: p,
}) => {
  await p.click("#camera");
  await expect(p.locator("#source")).toContainText("Camera");
  await expect(p.locator("#rate")).toContainText("fps");
  await begin(p);
  await p.selectOption("#fieldOrigin", "test fixture");
  await p.check("#fieldUnknown");
  await p.click("#fieldStart");
  await expect(p.locator("#fieldStats")).toContainText("1 complete");
  await p.check("#fieldUnknown");
  await p.fill("#fieldSeconds", "12");
  await p.click("#fieldStart");
  await p.click("#monitor");
  const a = await results(p);
  expect(a.trials[0].origin).toBe("test fixture");
  expect(a.trials[0].source).toBe("camera");
  expect(a.trials[0].rows.length).toBeGreaterThan(0);
  expect(a.summary.excluded).toBe(1);
  expect(JSON.stringify(a)).not.toContain("rgb");
});
test("numeric fixture reports readable MAE with unit, no label score", async ({ page: p }) => {
  await p.selectOption("#pattern", { label: "Dial" });
  await expect(p.locator("#result")).toHaveText("50 %");
  await begin(p);
  await p.fill("#fieldTruth", "49");
  await p.click("#fieldStart");
  await expect(p.locator("#fieldStats")).toContainText("MAE 1.000 %");
  const a = await results(p);
  expect(a.summary.meanAbsoluteError).toBe(1);
  expect(a.summary.exactMatches).toBe(0);
  expect(a.summary.unreadable).toBe(0);
  expect(a.summary.accuracy).toBeUndefined();
});
