import { test, expect } from "@playwright/test";
import { temporalEnabled } from "../dist/personal/temporal.js";
import { createMachine } from "../dist/personal/transitions.js";
test("tutorial quizzes offer feedback and actual installed hooks report their status", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 800 });
  await p.goto("/");
  await p.click("#demo");
  await p.click("[data-tab=tutorial]");
  await p.fill("#timeHz", "1");
  await p.fill("#timeDuty", ".4");
  await p.click("#timeQuiz button");
  await expect(p.locator("#timeHelp")).toContainText("Check");
  await p.fill("#timeHz", "2");
  await p.click("#timeQuiz button");
  await expect(p.locator("#timeHelp")).toContainText("Correct");
  await p.click("#timeTask details summary");
  await p.selectOption("#gapAnswer", "dark");
  await expect(p.locator("#gapFeedback")).toContainText("Check");
  await p.selectOption("#gapAnswer", "missing");
  await expect(p.locator("#gapFeedback")).toContainText("Correct");
  await p.click("#lessonChange");
  await p.click("#changeTask details summary");
  await p.selectOption("#regionAnswer", "fresh");
  await expect(p.locator("#regionFeedback")).toContainText("Correct");
  await p.selectOption("#changeAnswer", "state.changed");
  await p.click("#changeQuiz button");
  await expect(p.locator("#changeHelp")).toContainText("Check");
  await p.selectOption("#changeAnswer", "signal.observed");
  await p.click("#changeQuiz button");
  await expect(p.locator("#changeHelp")).toContainText("Correct");
  await p.click("#lessonReview");
  await p.click("#testHooks");
  await expect(p.locator("#timeResult")).toContainText(temporalEnabled ? "Passed" : "Pending");
  await expect(p.locator("#changeResult")).toContainText(createMachine() ? "Passed" : "Pending");
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
test("isolated literal output fixtures verify workshop reporting without saving events", async ({
  page: p,
}) => {
  await p.route("**/personal/temporal.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: "export const temporalEnabled=true;export function extractTemporal(){return {reliable:true,hz:2,vector:[0.2]}}",
    }),
  );
  await p.route("**/personal/transitions.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: "export function createMachine(){return ()=>window.fixtureDecisions?.shift()??null}",
    }),
  );
  await p.goto("/");
  await p.click("#demo");
  await p.click("[data-tab=tutorial]");
  await p.click("#testHooks");
  await expect(p.locator("#timeResult")).toContainText("Passed");
  await expect(p.locator("#changeResult")).toContainText("Review");
  await p.evaluate(() => {
    window.fixtureDecisions = [...Array(65).fill(null), { previous: "A", current: "B", at: 3250 }];
  });
  await p.click("#testHooks");
  await expect(p.locator("#changeResult")).toContainText("3250");
  await p.click("[data-tab=events]");
  await expect(p.locator("#events")).not.toContainText("state.changed");
});
