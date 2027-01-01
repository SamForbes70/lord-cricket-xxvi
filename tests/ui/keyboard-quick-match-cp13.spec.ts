import { expect, test, type Page } from "@playwright/test";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

// CP13 (accessibility): a Quick match T20 played from the title screen to the result with the keyboard alone, against
// the computer captain, using the game's own fast-advance control (Finish match, which stops at the player's
// decisions). No pointer event reaches the page: every action is a Tab or Enter key press, and a recorder in the page
// fails the test if a mouse, pointer or touch event arrives. After each action the decision panel settles with focus
// still on a control or the decision heading, never dropped to the page body.

/** Records pointer, mouse and touch events, so the test can prove none were used. */
async function recordPointer(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __cp13Pointer: string[] }).__cp13Pointer = seen;
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "touchstart"]) {
      window.addEventListener(type, (event) => {
        // A key press on a button fires a synthetic click with no pointer (detail 0); only a real pointer click counts.
        if (type === "click" && (event as MouseEvent).detail === 0) return;
        seen.push(type);
      }, true);
    }
  });
}
const pointerEvents = (page: Page) => page.evaluate(() => (window as unknown as { __cp13Pointer: string[] }).__cp13Pointer);
/** What has keyboard focus, as "TAG text"; "BODY" when focus was lost. */
const focused = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return "BODY";
  return `${el.tagName} ${(el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60)}`;
});
/** Presses Tab until `matches` is focused; returns the number of presses. */
async function tabTo(page: Page, matches: () => boolean, what: string, limit = 200): Promise<number> {
  let open = false, tabbed = false;
  for (let presses = 0; presses <= limit; presses += 1) {
    if (await page.evaluate(matches)) return presses;
    // A replay can open on the way and takes the keyboard to its Skip button. Enter skips it, and focus must come back to
    // where it was: from anywhere else the rest of the way is too long for the limit at the end of the match. When it
    // opens during a Tab press, that press can carry on past Skip; Shift+Tab then steps back to it, as a player would.
    const skip = await page.evaluate(() => {
      const button = document.querySelector("[data-testid='scene-skip']");
      return { open: button !== null, held: button !== null && button === document.activeElement };
    });
    const key: "Enter" | "Shift+Tab" | "Tab" = skip.held ? "Enter" : skip.open && !open && tabbed ? "Shift+Tab" : "Tab";
    open = skip.open; tabbed = key === "Tab";
    await page.keyboard.press(key);
  }
  throw new Error(`${what} is not reachable with the Tab key`);
}
async function settled(page: Page) {
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
}

test("a Quick match T20 is played from the title to the result with the keyboard only", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordPointer(page);

  await page.goto("/");
  await expect(page).toHaveTitle("Lord Penwright KC Cricket 2027");
  await expect(page.getByRole("button", { name: "Keep sound off" })).toBeVisible();
  await tabTo(page, () => document.activeElement?.textContent?.trim() === "Keep sound off", "Keep sound off");
  await page.keyboard.press("Enter");
  // CP12: answering the sound question puts focus on the first action, Quick match.
  await expect(page.getByRole("button", { name: /Quick match/ })).toBeFocused();
  await page.keyboard.press("Enter");

  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("data-phase", /.+/, { timeout: 60_000 });
  await expect(page).toHaveTitle("Match | Lord Penwright KC Cricket 2027");
  await settled(page);

  const tabs: number[] = [];
  let actions = 0;
  for (; actions < 120; actions += 1) {
    await settled(page);
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") break;
    // The control for this decision, found only by moving focus with the Tab key.
    const target =
      phase === "TOSS" ? () => document.activeElement?.textContent?.trim() === "Call heads"
        : phase === "AWAITING_INNINGS" ? () => document.activeElement?.textContent?.trim() === "Bat first"
          : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER"
            ? () => { const el = document.activeElement as HTMLButtonElement | null; return Boolean(el?.matches("#decision button[data-candidate]") && !el.disabled); }
            : () => document.activeElement?.closest("#decision") !== null && document.activeElement?.textContent?.trim() === "Finish match";
    tabs.push(await tabTo(page, target, `the control for ${phase}`));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    await settled(page);
    // Focus is kept: on the control just used, or on the decision heading when the decision changed. After an umpire's film
    // the game hands it back 60 ms after the film closes (MatchReviews.tsx), so it is given two seconds to arrive.
    await expect.poll(() => focused(page), { message: `focus after ${phase}`, timeout: 2_000 }).not.toBe("BODY");
  }
  await expect(decision).toHaveAttribute("data-phase", "COMPLETE");
  await expect(page.getByTestId("result-moment")).toBeVisible();
  await expect(decision.locator("h2")).toBeFocused();
  // The result is also spoken through the match announcer, a polite live region that stays in the page.
  await expect(page.getByTestId("match-announcer")).toHaveAttribute("role", "status");
  await expect(page.getByTestId("match-announcer")).toContainText("Full time.");

  expect(await pointerEvents(page)).toEqual([]);
  expect(pageErrors).toEqual([]);
  // With focus kept on the control, a decision is a few Tab presses away, not the length of the page.
  console.log(`CP13 keyboard quick match: ${actions} actions, Tab presses per action ${JSON.stringify(tabs)}`);
  expect(Math.max(...tabs)).toBeLessThan(20);
});

test("Next delivery keeps keyboard focus, and only settled news is announced", async ({ page }) => {
  test.setTimeout(180_000);
  await recordPointer(page);
  await page.goto("/");
  await tabTo(page, () => document.activeElement?.textContent?.trim() === "Keep sound off", "Keep sound off");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("data-phase", /.+/, { timeout: 60_000 });
  // Play to the first ball by keyboard.
  for (let n = 0; n < 12 && (await decision.getAttribute("data-phase")) !== "READY"; n += 1) {
    await settled(page);
    const phase = await decision.getAttribute("data-phase");
    if (phase === "READY") break;
    const target =
      phase === "TOSS" ? () => document.activeElement?.textContent?.trim() === "Call heads"
        : phase === "AWAITING_INNINGS" ? () => document.activeElement?.textContent?.trim() === "Bat first"
          : () => { const el = document.activeElement as HTMLButtonElement | null; return Boolean(el?.matches("#decision button[data-candidate]") && !el.disabled); };
    await tabTo(page, target, `the control for ${phase}`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
  }
  await settled(page);
  await expect(decision).toHaveAttribute("data-phase", "READY");
  await tabTo(page, () => document.activeElement?.textContent?.trim() === "Next delivery", "Next delivery");
  const revision = Number(await decision.getAttribute("data-revision"));
  // Every decision the panel shows while the ball is applied. A wicket on this ball passes through the next batter's
  // decision (the computer's, when it bats) and back to READY: a change of decision, which moves focus to the heading. So does
  // a review the player is asked for (ADR 053), during which the phase stays READY and the heading asks the question.
  await page.evaluate(() => {
    const panel = document.querySelector("#decision")!;
    const shown: string[] = [];
    (window as unknown as { __cp13Phases: string[] }).__cp13Phases = shown;
    new MutationObserver(() => shown.push(panel.getAttribute("data-phase") ?? "")).observe(panel, { attributes: true, attributeFilter: ["data-phase"] });
    new MutationObserver(() => { if (/review or accept/.test(panel.querySelector("h2")?.textContent ?? "")) shown.push("REVIEW"); }).observe(panel, { subtree: true, childList: true, characterData: true });
  });
  await page.keyboard.press("Enter");
  await expect(decision).not.toHaveAttribute("data-revision", String(revision), { timeout: 30_000 });
  await settled(page);
  const shownPhases = await page.evaluate(() => (window as unknown as { __cp13Phases: string[] }).__cp13Phases);
  if ((await decision.getAttribute("data-phase")) === "READY" && shownPhases.every((phase) => phase === "READY")) {
    // The same decision: focus stays on Next delivery, so Enter bowls the next ball with no Tab at all.
    await expect(decision.getByRole("button", { name: "Next delivery" })).toBeFocused();
  } else {
    await expect(decision.locator("h2")).toBeFocused();
  }
  // Busy text and the field legality card are shown but no longer announced on every ball; the verdict line is.
  await expect(decision.locator(".working")).not.toHaveAttribute("role", "status");
  await expect(page.getByTestId("field-legality-feedback")).not.toHaveAttribute("role", "status");
  await expect(page.getByTestId("field-legality-verdict")).toHaveAttribute("role", "status");
  // The ball is announced once, as a sentence in the match announcer: bowler, batter, what happened and the score.
  // The audio caption still shows its short text but is not a live region, so the ball is not said twice.
  const announcer = page.getByTestId("match-announcer");
  await expect(announcer).toHaveAttribute("role", "status");
  await expect(announcer).toHaveAttribute("aria-atomic", "true");
  await expect(announcer).toHaveText(/^.+ to .+, [a-z].*\. .+ \d+ for \d+(, before the first legal ball| after 0\.1 overs)\./);
  const banner = page.getByTestId("audio-caption-banner");
  await expect(banner).toBeVisible();
  await expect(banner).not.toHaveAttribute("role", /.+/);
  await expect(banner).not.toHaveAttribute("aria-live", /.+/);
  // Nothing else beside the stage speaks the ball: the announcer is the only live region there with text.
  const liveWithText = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[aria-live]:not([aria-live=off]), [role=status], [role=alert], [role=log]"))
      .filter((node) => (node.textContent ?? "").trim() !== "" && node.closest(".stage-slot") !== null)
      .map((node) => node.getAttribute("data-testid") ?? node.className),
  );
  expect(liveWithText).toEqual(["match-announcer"]);
  expect(await pointerEvents(page)).toEqual([]);
});

test("moving between screens names the screen in the tab and puts focus on its heading", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Lord Penwright KC Cricket 2027");
  await page.getByRole("button", { name: "Keep sound off" }).press("Enter");
  // Follow the Tournaments card with the keyboard: the old screen goes, so focus would otherwise fall to the page.
  await tabTo(page, () => document.activeElement?.getAttribute("href") === "#tournaments", "Tournaments");
  await page.keyboard.press("Enter");
  await expect(page).toHaveTitle("Tournaments | Lord Penwright KC Cricket 2027");
  await expect(page.getByRole("heading", { level: 1, name: "Tournaments" })).toBeFocused();
  // The masthead's back link returns to the title, whose heading then has focus.
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("link", { name: "Title screen" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveTitle("Lord Penwright KC Cricket 2027");
  await expect(page.getByRole("heading", { level: 1, name: "Lord Penwright KC Cricket 2027" })).toBeFocused();
  // One more screen by keyboard, then Tab moves on from the heading into the screen.
  await tabTo(page, () => document.activeElement?.getAttribute("href") === "#scenarios", "Scenarios");
  await page.keyboard.press("Enter");
  await expect(page).toHaveTitle("Scenario challenges | Lord Penwright KC Cricket 2027");
  await expect(page.getByRole("heading", { level: 1, name: "Scenario challenges" })).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await focused(page)).not.toBe("BODY");
});
