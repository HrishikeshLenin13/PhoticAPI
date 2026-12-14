import { test, expect } from "@playwright/test";
import { report } from "../dist/src/weights.js";
import { compact, partition } from "../tools/optical-data.mjs";
const tab = '[data-tab="adaptive"]';
async function open(page) {
  await page.goto("/#devices");
  await page.click("#try");
  await expect(page.locator("#result")).toHaveText("Ready");
  await page.click(tab);
}
test("Adaptive Intelligence shows measured results and keeps decisions separate from active recognition", async ({
  page,
}) => {
  await open(page);
  await expect(page.locator("#reviewPrimary")).toHaveText("Unknown");
  await expect(page.locator("#reviewDecision")).toHaveText("Amber");
  await expect(page.locator("#reviewSwatch")).toHaveJSProperty("width", 16);
  await page.click("#reviewAccept");
  await expect(page.locator("#reviewNote")).toContainText("amber");
  await page.click("#reviewReject");
  await expect(page.locator("#reviewNote")).toContainText("Unknown");
  await page.click("#reviewClear");
  await expect(page.locator("#reviewClear")).toBeDisabled();
  await page.click("#reviewPrivacy summary");
  await expect(page.locator("#reviewConsent")).toBeDisabled();
  for (const [i, entry] of report.results.entries()) {
    await page.selectOption("#reviewMethod", { index: i });
    await expect(page.locator("#reviewMatrix tbody td")).toHaveText(entry.matrix.flat().map(String));
    await expect(page.locator("#reviewCharts")).toContainText((entry.accuracy * 100).toFixed(2) + "%");
  }
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.click('[data-tab="observe"]');
  await expect(page.locator("#result")).toHaveText("Ready");
  await page.selectOption("#pattern", { label: "Blue" });
  await expect(page.locator("#result")).toHaveText("Unknown");
  await page.click(tab);
  await expect(page.locator("#reviewSource")).toContainText("Frozen observation");
});
test("An intercepted checkpoint fixture needs fresh consent, rejects mismatched results and honors request caps", async ({
  page,
}) => {
  const status = { connected: true, model: "local-test-fixture", run: "fixture-run" };
  const requests = [];
  await page.route("**/adaptive/status", (route) => route.fulfill({ json: status }));
  await page.route("**/adaptive/verify", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: { ...status, state: "amber", ms: 8, run: requests.length === 1 ? status.run : "different" },
    });
  });
  await open(page);
  await expect(page.locator("#reviewStatus")).toContainText(status.model);
  await page.click("#reviewPrivacy summary");
  await page.selectOption("#reviewLimit", "1");
  await expect(page.locator("#reviewVerify")).toBeDisabled();
  await page.check("#reviewConsent");
  await page.selectOption("#reviewCase", { index: 1 });
  await expect(page.locator("#reviewConsent")).not.toBeChecked();
  await page.selectOption("#reviewCase", { index: 0 });
  await page.check("#reviewConsent");
  expect(requests).toHaveLength(0);
  await page.click("#reviewVerify");
  await expect(page.locator("#reviewResponse")).toContainText("Both reviewers");
  expect(requests).toEqual([{ consent: true, evidence: report.cases[0].x }]);
  await expect(page.locator("#reviewConsent")).toBeDisabled();
  await page.selectOption("#reviewLimit", "5");
  await page.check("#reviewConsent");
  await page.click("#reviewVerify");
  await expect(page.locator("#reviewResponse")).toContainText("Verification failed");
  await expect(page.locator("#reviewPrimary")).toHaveText("Unknown");
  await page.click("#reviewRefresh");
  await page.check("#reviewConsent");
  await page.click('[data-tab="observe"]');
  await page.click(tab);
  await expect(page.locator("#reviewConsent")).not.toBeChecked();
  expect(requests).toHaveLength(2);
});
test("Paired report viewer recomputes fixture metrics and rejects altered inputs", async ({ page }) => {
  await open(page);
  const cases = partition("audit")
    .map(compact)
    .map((c) => ({
      ...c,
      base: { state: null, ms: 1 },
      trained: { state: null, ms: 1 },
      hybrid: c.primary.label,
    }));
  const fixture = {
    schema: "photic.paired.1",
    source: "synthetic",
    model: "test-trained",
    baseModel: "test-base",
    run: "fixture-run",
    partition: "audit",
    inputSha256: report.inputSha256,
    cases,
  };
  const upload = () =>
    page.setInputFiles("#reviewFile", {
      name: "fixture.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(fixture)),
    });
  await upload();
  await expect(page.locator("#reviewReceipt")).toContainText("fixture-run");
  await expect(page.locator("#reviewPrediction")).toContainText("Trained Unknown");
  await expect(page.locator("#reviewMethod option")).toHaveCount(report.results.length + 3);
  await page.click("#reviewUnload");
  await expect(page.locator("#reviewPrediction")).toBeHidden();
  cases[0].x[0] += 1;
  await upload();
  await expect(page.locator("#reviewReceipt")).toContainText("Could not validate");
  await expect(page.locator("#reviewMethod option")).toHaveCount(report.results.length);
});

test("A conflicting synthetic checkpoint cannot turn disagreement into an accepted color", async ({
  page,
}) => {
  const status = { connected: true, model: "conflict-fixture", run: "fixture" };
  await page.route("**/adaptive/status", (r) => r.fulfill({ json: status }));
  await page.route("**/adaptive/verify", (r) => r.fulfill({ json: { ...status, state: "red", ms: 1 } }));
  await open(page);
  await expect(page.locator("#reviewStatus")).toContainText(status.model);
  await page.click("#reviewPrivacy summary");
  await page.selectOption("#reviewLimit", "1");
  await page.check("#reviewConsent");
  await page.click("#reviewVerify");
  await expect(page.locator("#reviewResponse")).toContainText("No agreement");
  await expect(page.locator("#reviewDecision")).toHaveText("Unknown");
  await expect(page.locator("#reviewAccept")).toBeDisabled();
  await page.selectOption("#reviewCase", { index: 1 });
  await page.selectOption("#reviewCase", { index: 0 });
  await expect(page.locator("#reviewAccept")).toBeDisabled();
});
