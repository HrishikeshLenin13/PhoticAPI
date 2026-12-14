// Fresh, unauthenticated browser against the published static site. No cookies or access bypass.
import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium, expect } from "@playwright/test";
const url = "https://photicapi.vercel.app/";
const config = JSON.parse(await readFile("site/vercel.json", "utf8"));
const axe = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 768, 1024]) {
    const p = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const issues = [];
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => issues.push(e.message));
    p.on("request", (req) => {
      if (!req.isNavigationRequest() && !/^(data|blob):/.test(req.url()))
        issues.push(new URL(req.url()).pathname);
    });
    const response = await p.goto(url);
    assert.equal(response.status(), 200);
    assert.equal(p.url(), url);
    assert.ok(
      (await response.body()).equals(await readFile("site/index.html")),
      "Served document differs",
    );
    const headers = response.headers();
    for (const { key, value } of config.headers[0].headers) {
      const actual = headers[key.toLowerCase()];
      if (key === "Cache-Control") assert.match(actual, /no-cache|must-revalidate/);
      else assert.equal(actual, value, key);
    }
    await p.evaluate(axe);
    async function audit(surface) {
      const violations = await p.evaluate(async () =>
        (
          await window.axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
          })
        ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      );
      assert.deepEqual(violations, [], surface + " " + JSON.stringify(violations));
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), surface);
    }
    await expect(p.locator("#heroState")).toHaveText("Ready");
    await expect(p.locator("#adaptive,[data-tab=adaptive]")).toHaveCount(0);
    await expect(p.locator("#auditAnswer")).toHaveText(/Unknown.*amber/);
    await p.selectOption("#auditChoice", { label: "Mixed" });
    await expect(p.locator("#auditAnswer")).toHaveText(/Unknown.*Unknown/);
    await p.selectOption("#auditChoice", { label: "Steady" });
    await expect(p.locator("#auditAnswer")).toHaveText(/red.*red/);

    await p.locator(".showcase img").evaluate((img) => img.decode());
    await expect(p.locator(".showcase img")).toHaveJSProperty("naturalWidth", 1440);
    await p.click('[data-reader="1"]');
    await expect(p.locator("#exampleValue")).toHaveText("12.45 V");
    await p.click('[data-reader="2"]');
    await expect(p.locator("#exampleValue")).toHaveText("50.0 %");
    await p.click("#changeExample");
    await expect(p.locator("#exampleValue")).toHaveText(/^75\.\d %$/);
    await p.click('[data-reader="0"]');
    await expect(p.locator("#exampleValue")).toHaveText("Ready");
    await audit("Home");
    await p.locator('[data-lamp="1"]').press("Enter");
    await expect(p.locator("#heroState")).toHaveText("Warning");
    await p.click(".studioLink:visible");
    await expect(p.locator("#studioSetup")).toBeInViewport();
    await p.click(".brand");
    await p.locator("#judge").press("Enter");
    await expect(p.locator("#result")).toHaveText("Ready");
    await audit("Observe");
    await p.click('[data-pattern="3"]');
    await expect(p.locator("#result")).toHaveText("Unknown");
    await p.click("#jNext");
    await expect(p.locator("#result")).toHaveText("Unknown");
    await audit("Teach");
    await p.fill("#label", "Idle blue");
    await p.click("#jNext");
    await expect(p.locator("#result")).toHaveText("Idle blue", { timeout: 8500 });
    await p.click('[data-pattern="0"]');
    await expect(p.locator("#result")).toHaveText("Ready");
    await p.click('[data-pattern="2"]');
    await expect(p.locator("#result")).toHaveText("Idle blue");
    await p.evaluate(() => {
      window.consumed = [];
      window.unsubscribe = window.photicAPI.subscribe((e) => window.consumed.push(e.id));
    });
    await p.click("#jNext");
    await p.click("#jRead");
    const event = JSON.parse(await p.locator("#jResponse").textContent());
    assert.ok(
      event.device_id &&
        event.id &&
        event.evidence &&
        event.timestamp &&
        event.match.label === "Warning",
    );
    assert.ok(
      await p.evaluate((id) => {
        window.unsubscribe();
        return window.consumed.includes(id);
      }, event.id),
    );
    await audit("Connect");
    await p.click("#jNext");
    await expect(p.locator("#result")).toHaveText(/^12\.4\d V$/);
    await p.click('[data-pattern="6"]');
    await expect(p.locator("#result")).toHaveText("50 %");
    await p.locator("#jAngle").press("End");
    await expect
      .poll(async () => parseFloat(await p.locator("#result").textContent()))
      .toBeGreaterThan(99);
    await audit("Measure");
    await p.click("#advanced");
    await expect(p.locator("#jMetrics")).toContainText("97.60%");
    await p.click("#runChecks");
    await expect(p.locator("#checkResults")).toContainText("31 / 31");
    await audit("Evidence");
    await p.click("#jReset");
    await expect(p.locator("#result")).toHaveText("Ready");
    await p.click('[data-step="1"]');
    await expect(p.locator("#result")).toHaveText("Unknown");
    assert.deepEqual(issues, []);
    const missing = await p.goto(url + "missing-page");
    assert.equal(missing.status(), 404);
    await expect(p.locator("h1")).toHaveText("Page not found");
    await p.click('[href="/#judge"]');
    await expect(p.locator("#result")).toHaveText("Ready");
    assert.ok(
      (await (await p.request.get(url + "social.png")).body()).equals(await readFile("site/social.png")),
    );
    console.log(
      "Signed out",
      width,
      "passed",
      await p.evaluate(() => performance.getEntriesByType("navigation")[0].duration),
      "ms navigation",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
