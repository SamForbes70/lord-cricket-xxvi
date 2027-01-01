import { test, expect, type Page, type Locator } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { closeSupport, openSupport } from "../helpers/support-page.js";
import { acceptReviews, reviewsAccepted } from "../helpers/accept-reviews.js";
import { beforeAppeal, openSave } from "../helpers/review-saves.js";

test.beforeEach(({ page }) => acceptReviews(page));
const dir = process.env.LCXXVI_UI_EVIDENCE_DIR ?? "docs/verification-pass08";
async function ready(page: Page) {
  await page.goto("/#exhibition");
  // Fresh Windows Firefox profiles can initialise the match worker slowly.
  await expect(
    page.getByRole("button", { name: "Confirm XIs and start" }),
  ).toBeEnabled({ timeout: 30_000 });
}
async function settle(page: Page) {
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("alert")).toHaveCount(0);
}
async function keyboardActivate(page: Page, target: Locator) {
  // Use actual sequential keyboard navigation, no DOM focus injection or mouse.
  // The target is looked up by role once, and again only if the page replaces it: a lookup before every Tab took more than
  // half the test's time on Windows Firefox.
  let element = await target.elementHandle();
  for (let n = 0; n < 180; n++) {
    let state = await element!.evaluate((el) => (!el.isConnected ? "replaced" : document.activeElement === el ? "focused" : "elsewhere"));
    if (state === "replaced") {
      element = await target.elementHandle();
      state = await element!.evaluate((el) => (document.activeElement === el ? "focused" : "elsewhere"));
    }
    if (state === "focused") {
      await page.keyboard.press("Enter");
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error("Target unreachable by keyboard");
}
async function advance(page: Page, keyOnly = false) {
  const phase = await page.locator("#decision").getAttribute("data-phase");
  const target =
    phase === "TOSS"
      ? page.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS"
        ? page.getByRole("button", { name: "Bat first" })
        : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER"
          ? page.locator("button[data-candidate]:enabled").first()
          : page.getByRole("button", { name: "Finish over" });
  if (keyOnly) await keyboardActivate(page, target);
  else await target.click();
  await settle(page);
}
async function startReady(page: Page, format = "T20") {
  await ready(page);
  await page.getByLabel("Format", { exact: true }).selectOption(format);
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await settle(page);
  while (
    (await page.locator("#decision").getAttribute("data-phase")) !== "READY"
  )
    await advance(page);
}
for (const format of ["T20", "ODI", "RED_BALL"]) test(`${format} bounded advances stop at decisions and survive reload`, async ({ page }) => {
  await startReady(page, format);
  for (const name of ["Next decision", "Finish innings", "Finish match"]) {
    while (await page.locator("#decision").getAttribute("data-phase") !== "READY") await advance(page);
    const before = Number(await page.locator("#decision").getAttribute("data-revision"));
    // ADR 053: a review the player's side is sure of is a stop too, and the player then presses again.
    for (let stops = -1; (await reviewsAccepted(page)) > stops && (stops < 0 || (await page.locator("#decision").getAttribute("data-phase")) === "READY");) {
      stops = await reviewsAccepted(page);
      await page.getByRole("button", { name, exact: true }).click();
      await settle(page);
    }
    const phase = await page.locator("#decision").getAttribute("data-phase");
    const revision = Number(await page.locator("#decision").getAttribute("data-revision"));
    expect(revision).toBeGreaterThan(before);
    expect(phase).not.toBe("READY");
    await page.reload();
    await settle(page);
    await expect(page.locator("#decision")).toHaveAttribute("data-revision", String(revision));
    await expect(page.locator("#decision")).toHaveAttribute("data-phase", phase!);
  }
});
/** Holds every advance until a second after "Stop simulation" is pressed, so that the stop always comes while one is under way and its message can be read. */
async function holdAdvancesUntilStopped(page: Page) {
  await page.addInitScript(() => {
    const original = Worker.prototype.postMessage;
    const held: (() => void)[] = [];
    Worker.prototype.postMessage = function (message: unknown, ...options: unknown[]) {
      const request = message as { type?: string; command?: { kind?: string } };
      const send = () => { Reflect.apply(original, this, [message, ...options]); };
      // Every advance is one ADVANCE_WITH_CAPTAINS request (docs/pavilion/UNIFIED_ADVANCE.md).
      if (request.type === "ADVANCE_WITH_CAPTAINS" || (request.type === "COMMAND" && request.command?.kind === "ADVANCE")) held.push(send);
      else send();
      if (request.type === "STOP_ADVANCE") setTimeout(() => { for (const release of held.splice(0)) release(); }, 1_000);
    };
  });
}
/**
 * With no computer side an over is one command, so "Finish match" stops by the end of the over it is in. The revision is not
 * counted: a review adds an answer (ADR 053), a wicket after the player's answer sends in the next batter, and a review the
 * players are unsure of is answered for them and the over goes on.
 */
async function stopFinishMatch(page: Page) {
  const revision = async () => Number(await page.locator("#decision").getAttribute("data-revision"));
  const balls = async () => {
    const [, over, ball] = /(\d+)(?:\.(\d))? \/ 20 overs/.exec(await page.locator(".match-score").innerText())!;
    return Number(over) * 6 + Number(ball ?? 0);
  };
  const before = await revision(), from = await balls();
  await page.getByRole("button", { name: "Finish match", exact: true }).click();
  await page.getByRole("button", { name: "Stop simulation" }).click();
  await expect(page.getByText("Stopping after this ball…")).toBeVisible();
  await settle(page);
  await expect(page.getByRole("button", { name: "Stop simulation" })).toHaveCount(0);
  await expect(page.getByText("Play is saved as it goes.")).toHaveAttribute("data-events", /^\d+-\d+$/);
  const stopped = await revision();
  expect(stopped).toBeGreaterThan(before);
  const bowled = await balls();
  expect(bowled).toBeLessThanOrEqual((Math.floor(from / 6) + 1) * 6);
  await page.reload();
  await settle(page);
  await expect(page.locator("#decision")).toHaveAttribute("data-revision", String(stopped));
  expect(await balls()).toBe(bowled);
  return stopped - before;
}
test("cancellation waits for the current command to commit", async ({ page }) => {
  await holdAdvancesUntilStopped(page);
  await startReady(page);
  await stopFinishMatch(page);
});
test("a stop in an over that asks for a review and takes a wicket still stops there", async ({ page }) => {
  await holdAdvancesUntilStopped(page);
  // The next ball is given out leg before, and the batter is sure it was not.
  await openSave(page, beforeAppeal(44, 0), { mine: "BOTH" });
  await expect(page.getByRole("button", { name: "Next delivery", exact: true })).toBeEnabled({ timeout: 60_000 });
  // The over, the answer and the next batter: the old check allowed two commands.
  expect(await stopFinishMatch(page)).toBe(3);
});
async function shot(page: Page, browser: string, name: string) {
  mkdirSync(dir, { recursive: true });
  await page.screenshot({
    path: `${dir}/${browser}-${name}.png`,
    fullPage: false,
  });
}

test("a full keyboard-only human-command match, replay identity and terminal controls", async ({
  page,
  browserName,
}) => {
  // Each run is a new random match (46 to 107 steps so far), at 1 to 2.1 s a step on Windows Firefox (owner item 358).
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ready(page);
  await keyboardActivate(
    page,
    page.getByRole("button", { name: "Confirm XIs and start" }),
  );
  await settle(page);
  let steps = 0,
    disabledBowlerSeen = false;
  while (
    (await page.locator("#decision").getAttribute("data-phase")) !== "COMPLETE"
  ) {
    if (
      (await page.locator("#decision").getAttribute("data-phase")) ===
      "AWAITING_BOWLER"
    ) {
      const disabled = page.locator("button[data-candidate]:disabled");
      expect(await disabled.count()).toBeGreaterThan(0);
      disabledBowlerSeen = true;
      await expect(
        page.getByText("Designated keeper", { exact: true }),
      ).toBeVisible();
    }
    await advance(page, true);
    if (steps % 10 === 0)
      console.log(
        browserName,
        "keyboard step",
        steps,
        await page.locator("#decision").getAttribute("data-phase"),
      );
    if (++steps > 450) throw new Error("Unfinished match");
  }
  expect(disabledBowlerSeen).toBe(true);
  // Pavilion B3: at full time the advance buttons give way to the result moment.
  await expect(page.getByTestId("result-moment")).toBeVisible();
  await expect(page.locator("#decision").getByRole("button", { name: "Next delivery" })).toHaveCount(0);
  await expect(page.locator("#decision").getByRole("button", { name: "Finish over" })).toHaveCount(0);
  const revision = await page
    .locator("#decision")
    .getAttribute("data-revision");
  // The replay check is on the About and support page.
  await openSupport(page);
  await keyboardActivate(
    page,
    page.getByRole("button", { name: "Verify replay and scorecard" }),
  );
  await settle(page);
  await expect(page.getByTestId("verification")).toBeVisible();
  const events = await page.getByTestId("events-hash").textContent(),
    card = await page.getByTestId("card-hash").textContent();
  await closeSupport(page);
  // Presentation changes send no engine commands. Replay the same chain with different rendering preferences.
  await openMatchTab(page, "Settings");
  await page.getByLabel("Commentary", { exact: true }).selectOption("off");
  await page.getByLabel("Layout", { exact: true }).selectOption("compact");
  await page.getByLabel("Text scale").selectOption("150");
  await openMatchTab(page, "Report");
  // The replay check is on the About and support page.
  await openSupport(page);
  await page
    .getByRole("button", { name: "Verify replay and scorecard" })
    .click();
  await settle(page);
  await expect(page.getByTestId("events-hash")).toHaveText(events!);
  await expect(page.getByTestId("card-hash")).toHaveText(card!);
  await closeSupport(page);
  await expect(page.locator("#decision")).toHaveAttribute(
    "data-revision",
    revision!,
  );
  expect(errors).toEqual([]);
  await shot(page, browserName, "complete");
  writeFileSync(
    `${dir}/${browserName}-completion.json`,
    JSON.stringify(
      {
        status: "PASS",
        input: "keyboard-only until match completion and first replay",
        steps,
        revision,
        eventBytesHash: events,
        scorecardHash: card,
        renderModes: ["full/comfortable/100", "off/compact/150"],
        humanBrowserTester: false,
        automation:
          "Playwright keyboard navigation; production UI human-command route",
        disabledBowlerSeen,
      },
      null,
      2,
    ),
  );
});

test("desktop essential strip, 150% scale, reduced motion, narrow view and long names", async ({
  page,
  browserName,
}) => {
  await startReady(page);
  const desktop: Record<string, Record<string, { top: number; bottom: number }>> = {};
  for (const scale of ["100", "150"]) {
    const bounds: Record<string, { top: number; bottom: number }> = {};
    desktop[scale] = bounds;
    await openMatchTab(page, "Settings");
    await page.getByLabel("Text scale").selectOption(scale);
    await openMatchTab(page, "Ground");
    await page.evaluate(() => window.scrollTo(0, 0));
    for (const [name, locator] of [
      ["scorestrip", page.getByTestId("scorestrip")],
      ["active", page.getByTestId("active")],
      ["target", page.getByTestId("target")],
      ["decision-top", page.locator(".decision-top")],
      ["next-delivery", page.getByRole("button", { name: "Next delivery" })],
      ["finish-over", page.getByRole("button", { name: "Finish over" })],
    ] as const) {
      const box = await locator.boundingBox();
      expect(box, `${name} has a box`).not.toBeNull();
      bounds[name] = { top: box!.y, bottom: box!.y + box!.height };
      expect(box!.y, `${name} starts in viewport`).toBeGreaterThanOrEqual(0);
      expect(
        box!.y + box!.height,
        `${name} ends in viewport at ${scale}%`,
      ).toBeLessThanOrEqual(768);
    }
    await shot(page, browserName, `desktop-${scale}`);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(
    page.getByRole("button", { name: "Next delivery" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Next delivery" }).click();
  await settle(page);
  // That ball can take a wicket, and then the next batter is picked before the ball buttons return.
  while ((await page.locator("#decision").getAttribute("data-phase")) !== "READY") await advance(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const narrow = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(narrow.scrollWidth, "150% narrow document width").toBeLessThanOrEqual(narrow.width);
  for (const control of [
    page.getByRole("button", { name: "Next delivery" }),
    page.getByRole("button", { name: "Finish over" }),
    page.locator(".decision-top"),
  ]) {
    const box = await control.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(narrow.width);
  }
  await shot(page, browserName, "narrow-150");
  // Presentation-only stress fixture: never changes the frozen world or worker session.
  await page
    .locator(".active strong")
    .first()
    .evaluate(
      (el) =>
        (el.textContent =
          "Alexanderson Montgomery-Wetherington Chandrasekhar van der Westhuizen"),
    );
  const longName = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(longName.scrollWidth, "150% long-name document width").toBeLessThanOrEqual(longName.width);
  await shot(page, browserName, "long-name-150");
  await openMatchTab(page, "Saves");
  await page
    .getByRole("button", { name: "Save copy" })
    .scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Save copy" })).toBeEnabled();
  await expect(page.getByTestId("save-status")).toContainText("Saved");
  writeFileSync(`${dir}/${browserName}-layout.json`, JSON.stringify({
    status: "PASS", desktop, narrow, longName, humanBrowserTester: false,
  }, null, 2) + "\n");
});

test("selection validity, tactics acceptance and explicit rejection of invalid named fields", async ({
  page,
  browserName,
}) => {
  await ready(page);
  await page.getByLabel("Opponent", { exact: true }).selectOption("team-01");
  await expect(
    page.getByRole("button", { name: "Confirm XIs and start" }),
  ).toBeDisabled();
  await expect(page.getByText("Choose two different teams.")).toBeVisible();
  await page.getByLabel("Opponent", { exact: true }).selectOption("team-02");
  const first = page.getByTestId("setup-squad").first().locator("input").first();
  await first.uncheck();
  await expect(
    page.getByRole("button", { name: "Confirm XIs and start" }),
  ).toBeDisabled();
  await first.check();
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await settle(page);
  while (
    (await page.locator("#decision").getAttribute("data-phase")) !== "READY"
  )
    await advance(page);
  const before = await page.locator("#decision").getAttribute("data-revision");
  await openMatchTab(page, "Tactics");
  const fields = page.getByRole("combobox", { name: /Field for/ });
  const value = await fields.nth(1).inputValue();
  await fields.first().selectOption(value);
  await page.getByRole("button", { name: "Apply this field" }).click();
  await expect(page.getByRole("alert")).toContainText("FIELD");
  await expect(page.locator("#decision")).toHaveAttribute(
    "data-revision",
    before!,
  );
  await shot(page, browserName, "invalid-field");
  await fields.first().selectOption("slip-1");
  await page.getByRole("button", { name: "Apply this field" }).click();
  await settle(page);
  await page.getByLabel("Effort", { exact: true }).selectOption("MAXIMUM");
  await page.getByRole("button", { name: "Apply bowling plan" }).click();
  await settle(page);
  await expect(page.getByLabel("Effort", { exact: true })).toHaveValue(
    "MAXIMUM",
  );
  await expect(page.getByLabel("Variation", { exact: true })).toBeDisabled();
  await expect(page.getByTestId("ball-choice-note")).toContainText("The bowler chooses each ball.");
  await expect(page.getByLabel("Length", { exact: true })).toHaveCount(0);
  // A second plan change in the same over: the editor remounts from the stored plan, which after a change within the
  // over also carries the event's `type`. The command must still send only the plan's own fields and be accepted.
  const beforeSecondPlan = await page.locator("#decision").getAttribute("data-revision");
  await page.getByLabel("Line", { exact: true }).selectOption("LEG");
  await page.getByRole("button", { name: "Apply bowling plan" }).click();
  await settle(page);
  await expect(page.locator("#decision")).not.toHaveAttribute("data-revision", beforeSecondPlan!);
  await expect(page.getByLabel("Line", { exact: true })).toHaveValue("LEG");
  await expect(page.getByLabel("Effort", { exact: true })).toHaveValue("MAXIMUM");
  await page
    .locator(".tactic-grid>div")
    .first()
    .getByRole("combobox")
    .first()
    .selectOption("4");
  await settle(page);
  await expect(
    page.locator(".tactic-grid>div").first().getByRole("combobox").first(),
  ).toHaveValue("4");
});
