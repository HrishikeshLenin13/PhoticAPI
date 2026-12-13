import { test, expect } from "@playwright/test";
const widths = [390, 768, 1024, 1440];
async function open(page, width = 1440) {
  await page.setViewportSize({ width, height: 880 });
  await page.goto("/#devices");
  await page.click("#try");
  await expect(page.locator("#result")).toHaveText("Ready");
}
test("Product controls sample the rendered indicator, aligned digits and analog pointer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("#exampleValue")).toHaveText("Ready");
  await page.click("#menuToggle");
  await expect(page.locator("#siteNav")).toBeVisible();
  await page.click("#siteNav a[href='#uses']");
  await expect(page.locator("#siteNav")).toBeHidden();
  await page.click("#changeExample");
  await expect(page.locator("#exampleValue")).toHaveText("Warning");
  await page.click("#changeExample");
  await expect(page.locator("#exampleValue")).toHaveText("Unknown");
  await page.click('[data-reader="1"]');
  await expect(page.locator("#exampleValue")).toHaveText("12.45 V");
  await page.click("#changeExample");
  await expect(page.locator("#exampleValue")).toHaveText("12.46 V");
  await page.click('[data-reader="2"]');
  await expect(page.locator("#exampleValue")).toHaveText("50.0 %");
  await page.click("#changeExample");
  await expect(page.locator("#exampleValue")).toHaveText(/^75\.\d %$/);
  await expect(page.locator("#heroState")).toHaveText("Ready");
  await expect(page.locator(".showcase img")).toHaveJSProperty("naturalWidth", 1440);
});
test("Resizing and collapsing panels preserves active monitoring and the sampled crop", async ({
  page,
}) => {
  await open(page);
  await page.click("#monitor");
  await expect(page.locator("#recent")).toContainText("Ready");
  const feed = page.locator("#feed");
  const width = async () => Math.round((await feed.boundingBox()).width);
  const initial = await width();
  await page.locator("#sideSplitter").press("ArrowRight");
  await expect.poll(width).toBe(initial - 8);
  await page.locator("#sideSplitter").press("Enter");
  const split = page.locator("#inspectSplitter");
  const r = await split.boundingBox();
  await page.mouse.move(r.x + 4, r.y + 100);
  await page.mouse.down();
  await page.mouse.move(r.x - 36, r.y + 100, { steps: 6 });
  await page.mouse.up();
  await expect.poll(width).toBe(initial - 40);
  await split.press("Enter");
  await expect.poll(width).toBe(initial);
  await page.click("#toggleInspector");
  await expect(page.locator("#inspector")).toBeHidden();
  await expect.poll(width).toBeGreaterThan(initial);
  await page.click("#toggleInspector");
  await page.click("#toggleSide");
  await expect(page.locator("#deviceList")).toBeHidden();
  await page.keyboard.press("Control+Backslash");
  await expect(page.locator("#deviceList")).toBeVisible();
  await expect.poll(width).toBe(initial);
  await expect(page.locator("#monitor")).toHaveText("Stop monitoring");
  await expect(page.locator("#result")).toHaveText("Ready");
  await expect
    .poll(() => page.locator("#studio").evaluate((node) => node.getAnimations().length))
    .toBe(0);
  const f = await feed.boundingBox(),
    boxes = await page.locator("#boxes").boundingBox();
  // A percentage width can round to a neighboring layout unit (1/64 CSS pixel).
  for (const key of ["width", "height", "x", "y"]) expect(boxes[key]).toBeCloseTo(f[key], 1);
  expect(f.width / f.height).toBeCloseTo(800 / 480, 2);
});
test("Commands and sidebar searches navigate saved profiles and leave typing alone", async ({
  page,
}) => {
  await open(page);
  await page.fill("#deviceSearch", "missing");
  await expect(page.locator("#deviceList")).toContainText("No matching devices.");
  await page.fill("#deviceSearch", "bench");
  await expect(page.locator("#deviceList a")).toHaveAttribute("aria-current", "page");
  await page.click("#quickSearch");
  await expect(page.locator("#commandSearch")).toBeFocused();
  await page.fill("#commandSearch", "something missing");
  await expect(page.locator("#commandResults")).toContainText("No matching commands");
  await page.fill("#commandSearch", "utomation");
  await page.keyboard.press("Enter");
  await expect(page.locator("#rules")).toBeVisible();
  await page.keyboard.press("Meta+k");
  await page.fill("#commandSearch", "event log");
  await page.keyboard.press("Enter");
  await expect(page.locator("#events")).toBeVisible();
  await page.fill("#search", "Ready");
  await page.keyboard.press("Alt+Digit1");
  await expect(page.locator("#events")).toBeVisible();
  await page.click("#total");
  await page.keyboard.press("Alt+Digit1");
  await expect(page.locator("#observe")).toBeVisible();
  await page.click(".title a");
  await page.fill("#profileSearch", "elsewhere");
  await expect(page.locator("#noDevices")).toBeVisible();
  await page.fill("#profileSearch", "bench");
  await expect(page.locator("#cards .item")).toBeVisible();
  await page.click("#create");
  await page.fill("#device", "Second fixture");
  await page.click("#newForm button.primary");
  await expect(page.locator("#name")).toHaveText("Second fixture");
  await page.click("#deviceList a:not([aria-current])");
  await expect(page.locator("#name")).toHaveText("Bench power supply");
  await expect(page.locator("#regions")).toContainText("Status LED");
});
test("The toolbar and contextual menus stay onscreen and operate at every supported size", async ({
  page,
}) => {
  await open(page);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 825 });
    await page.click("#moreActions");
    const menu = page.locator("#contextMenu");
    await expect(menu).toBeInViewport({ ratio: 1 });
    await page.click('[data-jump="settings"]');
    await expect(page.locator("#options")).toBeVisible();
    await page.click("#settings");
    await page.locator("#stage").click({ button: "right", position: { x: 20, y: 10 } });
    await expect(menu).toBeInViewport({ ratio: 1 });
    await page.click('[data-jump="events"]');
    await expect(page.locator("#events")).toBeVisible();
    await page.click('[data-tab="observe"]');
    await page.click("#toggleSide");
    if (width <= 1040) {
      await expect(page.locator("#deviceList")).toBeVisible();
      await expect(page.locator("#closeSide")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.locator("#deviceList")).toBeHidden();
    } else await page.click("#toggleSide");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.click("#moreActions");
  await page.click('[data-jump="add"]');
  await expect(page.locator("#regions button")).toHaveCount(2);
  await page.click("#moreActions");
  const file = page.waitForEvent("download");
  await page.click('[data-jump="profile"]');
  expect((await file).suggestedFilename()).toBe("device.json");
});
test("Reduced motion keeps home, sidebar and command controls still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.click("#toggleSide");
  await page.keyboard.press("Control+k");
  await expect(page.locator("#commandsDialog")).toBeVisible();
  const motion = await page.evaluate(() =>
    ["#studio", "#sidebar", "#commandsDialog"].map((id) => {
      const style = getComputedStyle(document.querySelector(id));
      return [style.animationName, style.transitionDuration];
    }),
  );
  expect(motion.every(([name, time]) => name === "none" && time === "0s")).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#commandsDialog")).toBeHidden();
});
