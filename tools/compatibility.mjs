import { firefox, webkit, expect } from "@playwright/test";
for (const browserType of [webkit, firefox]) {
  const browser = await browserType.launch({
    executablePath: process.env[browserType.name().toUpperCase() + "_PATH"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on("pageerror", (e) => console.error(browserType.name(), e.message));
    await page.goto("http://127.0.0.1:" + (process.env.PORT || 4317) + "/");
    await page.click("#demo");
    await expect(page.locator("#result")).toHaveText("Ready");
    await page.selectOption("#pattern", { label: "Red" });
    await expect(page.locator("#result")).toHaveText("Warning");
    await page.click("#monitor");
    await expect(page.locator("#recent")).toContainText("Warning");
    await page.selectOption("#pattern", { label: "Digits" });
    await expect(page.locator("#result")).toHaveText(/^12\.4\d V$/);
    await page.reload();
    await expect(page.locator("#regions button")).toHaveCount(2);
    console.log(
      browserType.name(),
      browser.version(),
      "synthetic color, events, digit reading and persistence passed",
    );
  } finally {
    await browser.close();
  }
}
