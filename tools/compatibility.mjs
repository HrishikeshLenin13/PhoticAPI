import { firefox, webkit, expect } from "@playwright/test";
for (const browserType of [webkit, firefox]) {
  const browser = await browserType.launch({
    executablePath: process.env[browserType.name().toUpperCase() + "_PATH"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
    });
    await page.goto("http://127.0.0.1:" + (process.env.PORT || 4317) + "/", { timeout: 60000 });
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
    await page.selectOption("#pattern", { label: "Red" });
    await expect(page.locator("#result")).toHaveText("Warning");
    await page.click("#monitor");
    await expect(page.locator("#recent")).toContainText("Warning");
    await page.selectOption("#pattern", { label: "Digits" });
    await expect(page.locator("#result")).toHaveText(/^12\.4\d V$/);
    await page.reload();
    await expect(page.locator("#regions button")).toHaveCount(2);
    expect(errors).toEqual([]);
    console.log(
      browserType.name(),
      browser.version(),
      "judge API, evidence, synthetic color, events, digit reading and persistence passed",
    );
  } finally {
    await browser.close();
  }
}
