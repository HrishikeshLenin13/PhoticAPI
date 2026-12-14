// Synthetic fixtures only, fresh browser profile at each width. The server must be running locally.
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const output = "release/layout";
const home = pathToFileURL("site/index.html").href;
const local = "http://127.0.0.1:4317/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  await mkdir(output, { recursive: true });
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [768, 1024],
    [1024, 820],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(9000);
    let count = 0;
    const shot = async (name, fullPage = false) => {
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, name + " at " + width).toBeLessThanOrEqual(1);
      await page.screenshot({
        path: output + "/" + width + "-" + name + ".png",
        animations: "disabled",
        fullPage,
      });
      count++;
    };
    await page.goto(home);
    await expect(page.locator("#heroState")).toHaveText("Ready");
    await page.locator(".showcase img").evaluate((img) => img.decode());
    await shot("home");
    await shot("product", true);
    for (const [i, name] of ["light", "display", "dial"].entries()) {
      await page.click('[data-reader="' + i + '"]');
      await page.locator("#uses").evaluate((s) => s.scrollIntoView());
      await shot(name);
    }
    await page.locator("#calculator").evaluate((s) => s.scrollIntoView());
    await shot("calculator");
    await page.locator("#secondLook").evaluate((s) => s.scrollIntoView());
    await shot("second-look");
    await page.locator("#developers").evaluate((s) => s.scrollIntoView());
    await shot("developers");
    await page.goto(home + "#judge");
    await expect(page.locator("#result")).toHaveText("Ready");
    for (const [i, name] of ["judge", "teach", "connect", "measure", "evidence"].entries()) {
      await page.click('button[data-step="' + i + '"]');
      if (i === 0) await expect(page.locator("#result")).toHaveText("Ready");
      if (i === 1) await expect(page.locator("#result")).toHaveText("Unknown");
      if (i === 2) {
        await expect(page.locator("#result")).toHaveText("Warning");
        await page.click("#jRead");
        await expect(page.locator("#jResponse")).toContainText("Warning");
      }
      if (i === 3) await expect(page.locator("#result")).toHaveText(/^12\.4\d V$/);
      if (i === 4) await expect(page.locator("#jMetrics")).toContainText("97.60%");
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(name, true);
    }
    await page.goto(local + "#devices");
    await expect(page.locator("#cards")).toContainText("No profiles");
    await shot("empty");
    await page.click("#create");
    await shot("sheet");
    await page.click("#cancel");
    await page.click("#try");
    await expect(page.locator("#result")).toHaveText("Ready");
    await page.click("#monitor");
    await expect(page.locator("#recent")).toContainText("Ready");
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("studio");
    await shot("inspector", true);
    await page.click("#toggleSide");
    await shot("sidebar");
    await page.click(width <= 1040 ? "#closeSide" : "#toggleSide");
    await page.click("#moreActions");
    await expect(page.locator("#contextMenu")).toBeInViewport({ ratio: 1 });
    await shot("actions");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Meta+k");
    await expect(page.locator("#commandsDialog")).toBeVisible();
    await shot("commands");
    await page.keyboard.press("Escape");
    await page.click("#settings");
    await shot("settings");
    await page.click("#settings");
    for (const key of ["events", "rules", "api", "lab", "field", "tutorial", "adaptive"]) {
      await page.click('[data-tab="' + key + '"]');
      await expect(page.locator("#" + key)).toBeVisible();
      if (key === "events") {
        await page.click("#graph>summary");
        await page.check("#graphDemo");
      }
      if (key === "lab") {
        await page.click("#runChecks");
        await page.waitForSelector("#checkResults .item");
      }
      if (key === "tutorial") await page.click("#testHooks");
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(key, true);
    }
    await page.goto(local + "#devices");
    await expect(page.locator("#cards")).toContainText("Bench power supply");
    await shot("devices");
    expect(errors).toEqual([]);
    console.log(width + "px · " + count + " captures. No page errors or horizontal document overflow.");
    await page.close();
  }
} finally {
  await browser.close();
}
