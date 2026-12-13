import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { clientExample } from "../dist/src/clients.js";

test("developer samples read a shared synthetic profile without embedding credentials", async ({
  page: p,
}) => {
  const base = "http://127.0.0.1:4398",
    token = "statelens-test-fixture-private-loopback-only";
  expect(() => clientExample("curl", "https://example.org", "id")).toThrow();
  expect(() => clientExample("curl", base, "not a device")).toThrow();
  await p.goto("/");
  await p.click("#demo");
  await expect(p.locator("#result")).toHaveText("Ready");
  const id = p.url().split("/").at(-1);
  await expect(p.locator("#exampleSummary")).toContainText("2 training");
  await p.click("#monitor");
  await p.click("[data-tab=api]");
  await expect(p.locator("#shareStatus")).toHaveText("Private");
  await p.click("#share");
  await expect(p.locator("#shareStatus")).toContainText("Sharing");
  const env = { PATH: process.env.PATH, STATELENS_TOKEN: token };
  await expect
    .poll(async () => {
      const r = await p.request.get(base + "/devices/" + id + "/events", {
        headers: { Authorization: "Bearer " + token },
      });
      return r.ok() && (await r.json()).length > 0;
    })
    .toBe(true);
  for (const language of ["curl", "node", "python", "stream"]) {
    await p.selectOption("#client", language);
    const example = await p.locator("#commands").textContent();
    expect(example).toEqual(clientExample(language, base, id));
    expect(example).not.toContain(token);
    // Exercise clipboard via a page-local stub. Keep the operator clipboard intact.
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (value) => {
            window.copied = value;
          },
        },
      }),
    );
    await p.click("#copyExample");
    await expect(p.locator("#copyStatus")).toContainText("Copied");
    expect(await p.evaluate(() => window.copied)).toBe(example);
    if (language === "stream") {
      expect(example).toContain("/stream");
      continue;
    }
    const [program, args] =
      language === "node"
        ? [process.execPath, ["--input-type=module", "-e", example]]
        : language === "python"
          ? ["python3", ["-c", example]]
          : ["sh", ["-c", example]];
    const received = JSON.parse(execFileSync(program, args, { env, timeout: 7000, encoding: "utf8" }));
    expect(received[0].device_id).toBe(id);
    expect(received[0].source).toBe("synthetic");
  }
  await p.click("#share");
  await expect(p.locator("#shareStatus")).toHaveText("Private");
});
