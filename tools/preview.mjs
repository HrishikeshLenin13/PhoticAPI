import { chromium, expect } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 960 } });
p.on("pageerror", (e) => console.error(e));
p.on("console", (m) => console.log(m.text()));
await p.goto("http://127.0.0.1:4317/");
const shot = async (name) => {
  await p.waitForTimeout(350);
  await p.screenshot({
    path: (process.env.PREVIEW_PATH ?? "docs") + "/" + name + ".png",
    animations: "disabled",
  });
};
await expect(p.locator("#heroState")).toHaveText("Ready");
await shot("home");
await p.click("#judge");
await p.waitForSelector("#jList .item");
await p.waitForTimeout(2150);
await shot("judge");
await p.setViewportSize({ width: 390, height: 844 });
await shot("judge-mobile");
await p.setViewportSize({ width: 1440, height: 960 });
await p.click('[data-step="1"]');
await p.waitForFunction(() => document.getElementById("result").textContent === "Unknown");
await shot("teaching");
await p.click('[data-step="2"]');
await p.waitForSelector("#jAlert.triggered");
await p.click("#jRead");
await p.waitForSelector("#jResponse:not([hidden])");
await shot("judge-api");
await p.click('[data-step="4"]');
await p.click("#runChecks");
await p.waitForSelector("#checkResults .item");
await p.screenshot({ path: (process.env.PREVIEW_PATH ?? "docs") + "/evidence.png", fullPage: true });
await p.click(".brand");
await p.waitForSelector("#home:not([hidden])");
await p.setViewportSize({ width: 390, height: 844 });
await shot("phone");
await p.click("#demo");
await expect(p.locator("#result")).toHaveText("Ready");
await shot("mobile");
await p.setViewportSize({ width: 1440, height: 960 });
await p.click("#monitor");
await expect(p.locator("#recent")).toContainText("Ready");
await shot("studio");
await p
  .locator(".chart")
  .evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
await shot("signal");
await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await p.screenshot({ path: (process.env.PREVIEW_PATH ?? "docs") + "/twin.png", fullPage: true });
await p.click("[data-tab=field]");
await p.fill("#fieldGroup", "Synthetic fixture");
await p.fill("#fieldCondition", "Generated green reference");
await p.fill("#fieldTruth", "Ready");
await p.fill("#fieldSeconds", "1");
await p.click("#fieldStart");
await p.waitForFunction(() => document.getElementById("fieldStats").textContent.includes("1 complete"));
await p.screenshot({ path: (process.env.PREVIEW_PATH ?? "docs") + "/field.png", fullPage: true });
await p.click("[data-tab=tutorial]");
await p.click("#testHooks");
await p.screenshot({ path: (process.env.PREVIEW_PATH ?? "docs") + "/tutorial.png", fullPage: true });
await p.click("[data-tab=observe]");
await p.selectOption("#pattern", { label: "Digits" });
await expect(p.locator("#result")).toHaveText(/^12\.4\d V$/);
await expect(p.locator("#recent")).toContainText(" V");
await p.click("[data-tab=events]");
await p.locator("#history summary").first().click();
await p
  .locator("#history summary")
  .first()
  .evaluate((row) => row.scrollIntoView({ block: "center" }));
await shot("inspector");
await p.click("#graph>summary");
await p.selectOption("#graphRegion", { label: "Status LED" });
await p.check("#graphDemo");
await p.locator("#edges svg").evaluate((svg) => svg.scrollIntoView({ block: "center" }));
await shot("graph");
await p.click("[data-tab=rules]");
await p.selectOption("#trigger", "above");
await p.fill("#target", "12");
await p.selectOption("#action", "log");
await p.click("#rule button");
await p.waitForSelector("#alerts .item");
await p.click("#monitor");
await shot("rules");
await p.click("[data-tab=lab]");
await p.click("#runChecks");
await p.waitForSelector("#checkResults .item");
await shot("lab");
await p.click("[data-tab=api]");
await shot("api");
await p.click(".title a");
await shot("devices");
await p.click(".brand");
await p.click('[href="#calculator"]');
await p.waitForTimeout(800);
await shot("calculator");
await b.close();
