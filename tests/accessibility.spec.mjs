import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const axe = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
test("automated WCAG A and AA audit across primary workspaces, dialogs and walkthrough", async ({
  page: p,
}) => {
  test.setTimeout(120000);
  const errors = [];
  await p.goto("/");
  await p.evaluate(axe);
  async function check(name) {
    const issues = await p.evaluate(async () => {
      // Audit the settled UI. The per-width checks below also measure during resize.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await Promise.allSettled(
        document
          .getAnimations()
          .filter(
            (a) => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime),
          )
          .map((a) => a.finished),
      );
      const { violations } = await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });
      return violations.map((v) => [
        v.id,
        v.nodes.map((n) => n.target.join(" ")),
        v.nodes[0]?.failureSummary,
      ]);
    });
    for (const issue of issues) errors.push([name, ...issue]);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (name === "dial" || name === "digits") {
        const sizes = await p
          .locator(name === "dial" ? "#dial input" : "#numeric .row input")
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const { width, height } = node.getBoundingClientRect();
              return { id: node.id, width, height };
            }),
          );
        expect(sizes).toHaveLength(name === "dial" ? 5 : 3);
        for (const size of sizes)
          if (size.width < 24 || size.height < 24) errors.push([name, width, size]);
      }
      if (overflow > 1) errors.push([name, width, "overflow", overflow]);
    }
  }
  await check("home");
  await p.click("#judge");
  await expect(p.locator("#result")).toHaveText("Ready");
  for (let i = 0; i < 5; i++) {
    await p.click('button[data-step="' + i + '"]');
    if (i === 2) {
      await p.click("#jRead");
      await expect(p.locator("#jStatus")).toContainText("HTTP 200");
    }
    if (i === 4) {
      await p.click("#runChecks");
      await expect(p.locator("#checkResults .item").first()).toBeVisible();
    }
    await check("judge-" + i);
  }
  await p.click(".judgeTitle a");
  await check("profiles");
  await p.click("#create");
  await check("new");
  await p.click("#cancel");
  await p.click(".brand");
  await p.click("#demo");
  await expect(p.locator("#result")).toHaveText("Ready");
  await p.click("#quickSearch");
  await expect(p.locator("#commandSearch")).toBeFocused();
  await check("commands");
  await p.keyboard.press("Escape");
  await p.click("#moreActions");
  await expect(p.locator("#contextMenu")).toBeInViewport({ ratio: 1 });
  await check("actions");
  await p.keyboard.press("Escape");
  await p.click("#settings");
  await p.click("#stress");
  await p.click("#monitor");
  await check("monitor");
  await p.selectOption("#pattern", { label: "Digits" });
  await check("digits");
  await p.selectOption("#pattern", { label: "Dial" });
  await check("dial");
  for (const panel of ["events", "rules", "api", "lab", "field", "tutorial", "adaptive"]) {
    await p.click("[data-tab=" + panel + "]");
    await check(panel);
  }
  for (const error of errors) console.log(JSON.stringify(error));
  expect(errors.length).toBe(0);
});
