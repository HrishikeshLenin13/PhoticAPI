// Capture the active software pipeline. The overlay contains narration only.
import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const dir = await mkdtemp(join(tmpdir(), "photicapi-tour-"));
const browser = await chromium.launch({ channel: "chrome" });
const size = { width: 1440, height: 1040 };
const page = await browser.newPage({
  viewport: size,
  recordVideo: { dir, size },
  reducedMotion: "reduce",
});
const caption = async (text, ms = 2500) => {
  await page.locator("#narration").evaluate((node, copy) => {
    node.textContent = copy;
  }, text);
  await page.waitForTimeout(ms);
};
const pattern = async (n, expected) => {
  await page.click('[data-pattern="' + n + '"]');
  await expect(page.locator("#result")).toHaveText(expected);
};
try {
  await page.goto(pathToFileURL("release/PhoticAPI-Judge.html").href);
  await expect(page.locator("#result")).toHaveText("Ready");
  await page.evaluate(() => {
    const bar = document.createElement("aside");
    bar.style.cssText =
      "position:fixed;bottom:116px;left:50%;transform:translateX(-50%);width:max-content;max-width:95%;display:flex;align-items:center;justify-content:center;gap:20px;background:#fffffff7;box-shadow:0 4px 28px #1d1d1f24;border:1px solid #dedee3;border-radius:30px;color:#1d1d1f;font:20px/1.4 -apple-system,system-ui,sans-serif;padding:12px 24px;z-index:100;pointer-events:none";
    bar.innerHTML =
      '<strong style="color:#0066cc">PhoticAPI · Synthetic demo</strong><span id="narration"></span>';
    document.body.append(bar);
  });
  await caption("A bench supply has no data port. Its front panel already shows what matters.", 3900);
  await caption("Two labeled crops teach the reader what green and red mean.", 3000);
  await pattern(1, "Warning");
  await expect(page.locator("#jAlert")).toHaveClass(/triggered/);
  await caption("The sampled light matches Warning. A log rule records the alert.", 3100);
  await pattern(3, "Unknown");
  await caption("Without a close match the reader abstains.");
  await page.click("#jNext");
  await expect(page.locator("#result")).toHaveText("Unknown");
  await caption("Blue has no label yet. Teach it with a three-second example.");
  await page.fill("#label", "");
  await page.locator("#label").pressSequentially("Standby", { delay: 120 });
  await page.click("#record");
  await expect(page.locator("#result")).toHaveText("Standby", { timeout: 6500 });
  await caption("The stored samples are now available for comparison.");
  await pattern(0, "Ready");
  await page.waitForTimeout(1450);
  await pattern(2, "Standby");
  await caption("Switch back to blue. The new label comes from the measured crop.");
  await page.click("#jNext");
  await expect(page.locator("#result")).toHaveText("Warning");
  await caption("A second in-browser listener receives the event and displays its ID.");
  await page.click("#jRead");
  await expect(page.locator("#jStatus")).toContainText("window.photicAPI.events(1)");
  await page.locator("#jResponse").scrollIntoViewIfNeeded();
  await caption("This JSON comes from the browser API. No server or camera is connected.", 3450);
  await page.click("#jNext");
  await expect(page.locator("#result")).toHaveText(/^12\.4\d V$/);
  await caption("A separate seven-segment fixture tests the changing last digit.", 4400);
  await pattern(6, "50 %");
  await caption("A calibrated dial uses a red needle and a known angular span.", 2050);
  for (let i = 0; i < 6; i++) await page.locator("#jAngle").press("PageUp", { delay: 170 });
  await caption("Adjust the synthetic angle and compare the measured value.", 2200);
  await page.click("#jNext");
  await expect(page.locator("#jMetrics")).toContainText("97.60%");
  await page.click("#runChecks");
  await page.waitForSelector("#checkResults .item");
  await caption("The 9,600-crop synthetic holdout still had 188 dim misses and 42 false accepts.", 4200);
  await page.locator("#jGraph").scrollIntoViewIfNeeded();
  await caption(
    "A separate graph fixture illustrates transitions. The participant logic is pending.",
    4600,
  );
  await page.click("#jNext");
  await caption("Give the physical world an API. Physical validation is pending.", 3400);
} finally {
  await page.close();
  await browser.close();
}
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-i",
  await page.video().path(),
  "-vf",
  "crop=1440:948:0:0",
  "-pix_fmt",
  "yuv420p",
  "-vcodec",
  "libx264",
  "-threads",
  "2",
  "-preset",
  "veryfast",
  "-crf",
  "19",
  "-movflags",
  "+faststart",
  "-y",
  "docs/judge-demo.mp4",
]);
