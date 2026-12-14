import { createHash } from "node:crypto";
import { chromium, firefox, webkit, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { once } from "node:events";
import assert from "node:assert/strict";
const file = pathToFileURL("release/PhoticAPI-Judge.html");
const content = await readFile("site/index.html", "utf8");
const offline = await readFile(file, "utf8");
assert.ok(content.includes("data-website>") && !offline.includes("data-website>"));
assert.equal(content.split("<script>").at(-1), offline.split("<script>").at(-1));
const headers = Object.fromEntries(
  (await readFile("site/_headers", "utf8"))
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => {
      const i = line.indexOf(":");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
);
assert.match(headers["Content-Security-Policy"], /connect-src 'none'/);
assert.match(headers["Permissions-Policy"], /camera=\(\)/);
const config = JSON.parse(await readFile("site/vercel.json", "utf8"));
assert.deepEqual(
  Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value])),
  headers,
);
const hash = createHash("sha256")
  .update(content.split("<script>").at(-1).split("</script>")[0])
  .digest("base64");
assert.ok(headers["Content-Security-Policy"].includes("sha256-" + hash));
assert.doesNotMatch(
  content,
  /-----BEGIN |gh[pousr]_[a-zA-Z0-9_]{25,}|ADAPTION_API_KEY|process\.env\.STATELENS_/,
);
const host = createServer((req, res) => {
  if (req.url !== "/preview/") {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { ...headers, "content-type": "text/html;charset=utf-8" });
  res.end(content);
}).listen(0, "127.0.0.1");
await once(host, "listening");
const url = "http://127.0.0.1:" + host.address().port + "/preview/";
try {
  for (const engine of [chromium, webkit, firefox]) {
    const browser = await engine.launch(
      engine === chromium
        ? { channel: "chrome" }
        : { executablePath: process.env[engine.name().toUpperCase() + "_PATH"] },
    );
    try {
      for (const address of [file.href, url]) {
        const page = await browser.newPage({
          viewport: { width: address === url ? 390 : 1280, height: 850 },
        });
        const requests = [],
          errors = [];
        page.on("pageerror", (e) => {
          errors.push(e.message);
          console.error(e.message.slice(0, 180));
        });
        page.on("console", (m) => {
          if (m.type() === "error") console.error(m.text().slice(0, 180));
        });
        page.on("request", (r) => {
          if (!r.url().startsWith("data:") && !r.url().startsWith("blob:"))
            requests.push(r.url().slice(0, 160));
        });
        await page.addInitScript(() => {
          window.accesses = [];
          document.addEventListener("securitypolicyviolation", (e) =>
            window.accesses.push(e.violatedDirective),
          );
          for (const [proto, name] of [
            [globalThis.IDBFactory?.prototype, "open"],
            [globalThis.MediaDevices?.prototype, "getUserMedia"],
            [window, "fetch"],
          ]) {
            if (!proto) continue;
            const original = proto[name];
            proto[name] = function (...args) {
              window.accesses.push(name);
              return original.apply(this, args);
            };
          }
        });
        await page.goto(address, { timeout: 60000 });
        assert.equal(page.url(), address);
        if (address === url) {
          await expect(page.locator("#heroState")).toHaveText("Ready");
          await expect(page.locator("#adaptive,[data-tab=adaptive]")).toHaveCount(0);
          await expect(page.locator("#auditAnswer")).toHaveText(/Unknown.*amber/);
          await page.selectOption("#auditChoice", { label: "False accept" });
          await expect(page.locator("#auditReason")).toContainText("Agreement · Unknown");
          await page.selectOption("#auditChoice", { label: "Mixed" });
          await expect(page.locator("#auditAnswer")).toHaveText(/Unknown.*Unknown/);
          await page.selectOption("#auditChoice", { label: "Steady" });
          await expect(page.locator("#auditAnswer")).toHaveText(/red.*red/);

          await page.locator(".showcase img").evaluate((img) => img.decode());
          await expect(page.locator(".showcase img")).toHaveJSProperty("naturalWidth", 1440);
          await page.click('[data-reader="1"]');
          await expect(page.locator("#exampleValue")).toHaveText("12.45 V");
          await page.click('[data-reader="2"]');
          await expect(page.locator("#exampleValue")).toHaveText("50.0 %");
          await page.click("#changeExample");
          await expect(page.locator("#exampleValue")).toHaveText(/^75\.\d %$/);
          await page.click('[data-reader="0"]');
          await expect(page.locator("#exampleValue")).toHaveText("Ready");
          await page.click('[data-lamp="2"]');
          await expect(page.locator("#heroState")).toHaveText("Unknown");
          await page.click("#inspect");
          assert.equal(JSON.parse(await page.locator("#heroJson").textContent()).match.label, null);
          await page.click(".pitch .studioLink");
          await expect(page.locator("#studioSetup")).toBeInViewport();
          await page.click(".brand");
          await page.click("#judge");
        }
        await expect(page.locator("#result")).toHaveText("Ready");
        await page.click('[data-pattern="1"]');
        await expect(page.locator("#jAlert")).toContainText("Last alert");
        await page.click('[data-pattern="3"]');
        await expect(page.locator("#result")).toHaveText("Unknown");
        await page.click("#jNext");
        await page.click("#jNext");
        await expect(page.locator("#result")).toHaveText("Standby", { timeout: 7500 });
        await page.click("#jNext");
        await page.click("#jRead");
        await expect(page.locator("#jStatus")).toContainText("window.photicAPI.events(1)");
        const response = JSON.parse(await page.locator("#jResponse").textContent());
        assert.equal(response.source, "synthetic");
        assert.equal(response.match.label, "Warning");
        await expect(page.locator("#receipt")).toContainText("Warning");
        assert.equal(await page.evaluate(() => window.photicAPI === window.stateLens), true);
        assert.equal(
          await page.evaluate(() => {
            const api = window.stateLens;
            const e = api.events(1)[0];
            e.match.label = "changed";
            return (
              Object.isFrozen(api) &&
              api.events(1)[0].match.label === "Warning" &&
              api.events(-1).length === 0
            );
          }),
          true,
        );
        await page.click("#jNext");
        await expect(page.locator("#result")).toHaveText(/^12\.4\d V$/);
        await page.click('[data-pattern="6"]');
        await expect(page.locator("#result")).toHaveText("50 %");
        await page.click("#jNext");
        await expect(page.locator("#jMetrics")).toContainText("94.68%");
        await page.click("#runChecks");
        await expect(page.locator("#checkResults")).toContainText("31 / 31");
        if (engine === chromium) {
          const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.click("#jReport a"),
          ]);
          assert.equal(
            JSON.parse(await readFile(await download.path(), "utf8")).light.phase4.counts.n,
            7200,
          );
        }
        await page.click("#jReset");
        await expect(page.locator("#result")).toHaveText("Ready");
        await page.click('[data-step="1"]');
        await expect(page.locator("#result")).toHaveText("Unknown");
        await page.evaluate(() => {
          location.hash = "devices";
        });
        await expect(page.locator("#tour [data-step='0']")).toHaveAttribute("aria-current", "step");
        await expect(page.locator("#devices")).toBeHidden();
        assert.deepEqual(await page.evaluate(() => window.accesses), []);
        // Firefox may omit the top-level file navigation from network events.
        // Still require the right document and forbid every secondary request.
        if (address === file.href && engine === firefox)
          assert.ok(requests.length === 0 || (requests.length === 1 && requests[0] === address));
        else assert.deepEqual(requests, [address]);
        assert.deepEqual(errors, []);
        console.log(
          engine.name(),
          browser.version(),
          address === url ? "static HTTP" : "file",
          "passed · no secondary requests, camera, database or CSP violations",
        );
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  host.close();
}
