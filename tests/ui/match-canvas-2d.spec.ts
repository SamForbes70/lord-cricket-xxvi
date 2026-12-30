import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * P1 item 1: the 2D match canvas (apps/web/src/match/MatchCanvas.tsx, docs/design/MATCH_CANVAS_2D.md). It appears on
 * the live match screen, animates a delivery, never blocks the next click, honours the system's reduced motion
 * request, the match's Highlight motion setting and the game's Reduced motion setting by drawing the end state at once,
 * keeps a text equivalent, and logs no console error.
 */

async function startToReady(page: Page) {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await page.getByRole("button", { name: "Bat first" }).click();
  for (let pick = 0; pick < 3; pick++) {
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
  }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
}

async function nextDelivery(page: Page): Promise<string> {
  const surface = page.getByTestId("match-canvas-surface");
  const before = (await surface.getAttribute("data-anim-sequence")) ?? "";
  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  // Match seeds vary, so a ball can be a wicket or end an over and leave a choice: take the first offered choice.
  for (let n = 0; n < 20; n += 1) {
    if (await decision.getByRole("button", { name: "Next delivery", exact: true }).isEnabled().catch(() => false)) break;
    await decision.locator("button:not([disabled])").first().click();
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  }
  await decision.getByRole("button", { name: "Next delivery", exact: true }).click();
  // Wait for a new, non-empty sequence. Before the first animation the attribute can be absent, and
  // `not.toHaveAttribute(name, "")` is then true at once, which returned "" before the play had started.
  let sequence = "";
  await expect
    .poll(async () => {
      sequence = (await surface.getAttribute("data-anim-sequence")) ?? "";
      return sequence !== "" && sequence !== before;
    }, { timeout: 30_000 })
    .toBe(true);
  return sequence;
}

test("P1 2D match canvas appears, animates a delivery, never blocks input and honours reduced motion", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(String(error)));

  await startToReady(page);

  // 1. It appears, with a text equivalent, and takes no pointer input.
  const figure = page.getByTestId("match-canvas");
  const surface = page.getByTestId("match-canvas-surface");
  await expect(figure).toBeVisible();
  await expect(surface).toBeVisible();
  await expect(surface).toHaveAttribute("role", "img");
  await expect(figure).toHaveAttribute("data-reduced-motion", "false");
  expect(await surface.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  const size = await surface.boundingBox();
  expect(size!.width).toBeGreaterThan(150);
  expect(Math.abs(size!.width - size!.height)).toBeLessThanOrEqual(1);

  // 2. A delivery animates: the canvas plays, its pixels change between two moments of the play, and it finishes.
  const sequence = await nextDelivery(page);
  const frameA = await surface.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.waitForTimeout(250);
  const frameB = await surface.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  expect(frameB).not.toBe(frameA);
  await expect(surface).toHaveAttribute("data-anim-state", "done", { timeout: 10_000 });
  await expect(surface).toHaveAttribute("data-done-sequence", sequence);
  const played = await surface.evaluate((el) => ({ ...el.dataset }));
  expect(Number(played.frames)).toBeGreaterThanOrEqual(10);
  expect(Number(played.fps)).toBeGreaterThan(0);
  expect(played.latencySequence).toBe(sequence);
  // The directive's target is 150 ms from the reply to the first frame; this guard is looser so a slow hosted runner
  // does not fail it, and the measured values are recorded with the test.
  expect(Number(played.latencyMs)).toBeLessThan(1000);
  test.info().annotations.push({
    type: "canvas-timing",
    description: `sequence ${sequence}: fps ${played.fps}, frames ${played.frames}, max frame gap ${played.maxFrameGapMs} ms, latency ${played.latencyMs} ms`,
  });
  const text = page.getByTestId("match-canvas-text");
  await expect(text).toContainText(/^Ball \d+\.\d/);
  await expect(text).not.toContainText(/[\u2013\u2014]/);
  expect(await surface.getAttribute("aria-label")).toContain(await text.textContent());

  // 3. It never blocks input: the next ball can be asked for while the last one is still playing.
  const playing = await nextDelivery(page);
  const following = await nextDelivery(page);
  expect(Number(following)).toBeGreaterThan(Number(playing));
  await expect(surface).toHaveAttribute("data-anim-state", "done", { timeout: 10_000 });

  // 4. The system's reduced motion request: the end state, drawn at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(figure).toHaveAttribute("data-reduced-motion", "true");
  await nextDelivery(page);
  await expect(surface).toHaveAttribute("data-anim-state", "static");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(figure).toHaveAttribute("data-reduced-motion", "false");

  // 5. The match's Highlight motion setting.
  const fieldPanel = page.getByTestId("live-field-panel");
  await openMatchTab(page, "Field");
  await fieldPanel.getByLabel("Highlight motion").selectOption("REDUCED");
  await openMatchTab(page, "Ground");
  await expect(figure).toHaveAttribute("data-reduced-motion", "true");
  await nextDelivery(page);
  await expect(surface).toHaveAttribute("data-anim-state", "static");
  await openMatchTab(page, "Field");
  await fieldPanel.getByLabel("Highlight motion").selectOption("AUTO");
  await openMatchTab(page, "Ground");
  await expect(figure).toHaveAttribute("data-reduced-motion", "false");

  // 6. The game's Reduced motion setting (Settings page), read from this browser's stored preference.
  await page.evaluate(() => localStorage.setItem("lcxxvi-career-motion", "reduced"));
  await nextDelivery(page);
  await expect(figure).toHaveAttribute("data-reduced-motion", "true");
  await expect(surface).toHaveAttribute("data-anim-state", "static");
  await page.evaluate(() => localStorage.setItem("lcxxvi-career-motion", "full"));
  await nextDelivery(page);
  await expect(surface).toHaveAttribute("data-anim-state", /playing|done/);

  expect(consoleErrors).toEqual([]);
});
