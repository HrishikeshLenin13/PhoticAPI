import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:" + (process.env.PORT || 4317) + "/");
  const result = await page.evaluate(async () => {
    const { syntheticChecks } = await import("/src/lab.js");
    return syntheticChecks();
  });
  await page.click("#demo");
  await page.waitForFunction(() => document.querySelector("#result").textContent === "Ready");
  await page.click("#lock");
  await page.click("#monitor");
  const live = await page.evaluate(async () => {
    const frameRates = [];
    for (let i = 0; i < 6; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      const label = document.querySelector("#rate").textContent;
      const rate = label.match(/([0-9.]+) fps/);
      if (rate) frameRates.push(Number(rate[1]));
    }
    return { frameRates, average: frameRates.reduce((a, v) => a + v, 0) / frameRates.length };
  });
  if (live.frameRates.length < 5) throw Error("Insufficient live samples");
  const report = {
    ...result,
    chrome: browser.version(),
    platform: process.platform,
    architecture: process.arch,
    live: {
      ...live,
      description:
        "Synthetic bench supply, 20 fps target, one region with lock, logging in foreground Chrome, six UI samples at 1.1 s intervals",
    },
  };
  console.log(JSON.stringify(report, null, 2));
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(report, null, 2) + "\n");
} finally {
  await browser.close();
}
