import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = await mkdtemp(join(tmpdir(), "photicapi-demo-"));
const browser = await chromium.launch({ channel: "chrome" });
const size = { width: 1440, height: 1000 };
const page = await browser.newPage({ viewport: size, recordVideo: { dir, size } });
const caption = async (text, ms) => {
  await page.locator("#caption").evaluate((node, value) => {
    node.textContent = value;
  }, text);
  await page.waitForTimeout(ms);
};
const choose = async (label, expected) => {
  await page.selectOption("#pattern", { label });
  await expect(page.locator("#result")).toHaveText(expected);
};
try {
  await page.goto("http://127.0.0.1:4317/");
  await page.evaluate(() => {
    const bar = document.createElement("aside"),
      tag = document.createElement("strong"),
      caption = document.createElement("span");
    bar.style.cssText =
      "position:fixed;bottom:116px;left:50%;transform:translateX(-50%);width:max-content;max-width:95%;display:flex;align-items:center;justify-content:center;gap:20px;background:#fffffff7;box-shadow:0 4px 28px #1d1d1f24;border:1px solid #dedee3;border-radius:30px;color:#1d1d1f;font:20px/1.4 -apple-system,system-ui,sans-serif;padding:12px 24px;z-index:100;pointer-events:none";
    tag.style.color = "#0066cc";
    tag.textContent = "Photic Studio · Synthetic";
    caption.id = "caption";
    bar.append(tag, caption);
    document.body.append(bar);
  });
  await caption("Teach a visual signal, then inspect the events it produces.", 2500);
  await page.click(".pitch .studioLink");
  await page.click("#try");
  await expect(page.locator("#result")).toHaveText("Ready");
  await caption("Two example colors are already labeled. Green matches Ready.", 3000);
  await choose("Red", "Warning");
  await caption("Red matches Warning.", 2400);
  await choose("Blue", "Unknown");
  await caption("Blue has no close match. The studio reports Unknown.", 2800);
  await page.locator("#label").pressSequentially("Standby", { delay: 160 });
  await page.click("#record");
  await caption("Record a three-second example of the new appearance.", 3300);
  await expect(page.locator("#result")).toHaveText("Standby");
  await caption("Standby is now a learned label for this region.", 2200);
  await page.click("#monitor");
  await choose("Green", "Ready");
  await caption("Start logging observations from the selected region.", 2400);
  await page.click("#lock");
  await page.click("#stress");
  for (const [id, v] of [
    ["light", "68"],
    ["offset", "12"],
    ["noise", "8"],
  ]) {
    await page.fill("#" + id, v);
    await page.press("#" + id, "Tab");
  }
  await expect(page.locator("#alignment")).toContainText("Offset 12");
  await expect(page.locator("#result")).toHaveText("Ready");
  await page.evaluate(() => window.scrollTo(0, 155));
  await caption("A locked reference tracks the shifted, dimmed scene.", 3300);
  await page.check("#occluded");
  await expect(page.locator("#result")).toHaveText("Unknown");
  await caption("Blocking the scene stops recognition.", 2600);
  await page.click("#resetScene");
  await page.click("#stress");
  await page.click("#lock");
  await choose("Blue", "Standby");
  await page.evaluate(() => window.scrollTo(0, 0));
  await caption("The classifier recognizes blue again using the recorded example.", 2600);
  await page.click("[data-tab=events]");
  await page.locator("#history summary").first().click();
  await page
    .locator("#history summary")
    .first()
    .evaluate((row) => row.scrollIntoView({ block: "center" }));
  await caption("Check the source, timestamp and similarity of this color observation.", 4300);
  await page.click("[data-tab=observe]");
  await choose("Digits", /^12\.4\d V$/);
  await caption("The aligned seven-segment fixture exercises numerical sampling.", 3600);
  await choose("Dial", "50 %");
  await caption("The dial reader measures a centered red needle against a linear scale.", 3200);
  await page.click("#monitor");
  await page.click("[data-tab=events]");
  await page.fill("#search", "Voltage");
  await caption("Filter readings by region and export them as CSV or JSON.", 2800);
  await page.click("#graph>summary");
  await page.selectOption("#graphRegion", { label: "Status LED" });
  await page.check("#graphDemo");
  await expect(page.locator("#edges")).toContainText("Synthetic graph fixture");
  await page.locator("#edges").evaluate((node) => node.scrollIntoView({ block: "center" }));
  await caption("This isolated graph preview uses example transitions only.", 3700);
  await page.click("[data-tab=lab]");
  await page.click("#runChecks");
  await page.waitForSelector("#checkResults .item");
  await caption("These checks run on generated frames. Physical validation is pending.", 4500);
} finally {
  await page.close();
  await browser.close();
}
const path = await page.video().path();
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-i",
  path,
  "-vf",
  "crop=1440:900:0:0",
  "-pix_fmt",
  "yuv420p",
  "-vcodec",
  "libx264",
  "-threads",
  "2",
  "-preset",
  "veryfast",
  "-crf",
  "20",
  "-movflags",
  "+faststart",
  "-y",
  "docs/synthetic-demo.mp4",
]);
