import { execFileSync, spawn } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
const folder = await mkdtemp(join(tmpdir(), "photicapi-review-"));
execFileSync("tar", ["-xzf", "release/photicapi-local.tgz", "-C", folder]);
const port = Number(process.env.REVIEW_PORT ?? 4397);
const server = spawn(process.execPath, ["dist/server.js"], {
  cwd: folder,
  env: { PORT: String(port) },
  stdio: "ignore",
});
try {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    if (server.exitCode !== null) throw Error("Local smoke server failed");
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:" + port + "/");
    await page.click("#judge");
    await expect(page.locator("#result")).toHaveText("Ready");
    await page.click('[data-step="2"]');
    await expect(page.locator("#jList")).toContainText("Warning");
    await page.click("#jRead");
    await expect(page.locator("#jStatus")).toContainText("HTTP 200");
    await page.click('[data-step="4"]');
    await expect(page.locator("#jMetrics")).toContainText("3600");
    await expect(page.locator("#jEdges svg")).toBeVisible();
    await page.click(".brand");
    await page.click("#demo");
    await expect(page.locator("#result")).toHaveText("Ready");
    await page.click("#monitor");
    await expect(page.locator("#recent")).toContainText("Ready");
    await page.selectOption("#pattern", { label: "Dial" });
    await expect(page.locator("#result")).toHaveText("50 %");
    console.log(
      "Verified extracted runtime, Judge Mode, scoped API, evidence, synthetic demo, local event log and dial",
    );
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
