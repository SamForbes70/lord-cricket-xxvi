import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { expectCareerOpponentLocked } from "./computer-opponent-helpers.js";
import { dryStart } from "./tiered-career-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";
import { formatGameDate } from "../../apps/web/src/career/format.js";

/**
 * Plan step 5, stage 4C (docs/pavilion/step5/STAGE4C_PLAY_OWN_MATCHES.md): the user plays the club's tier fixtures
 * (the owner's items 34 and 35). A tier 3 club picks a changed eleven, plays round 1 on the match screen to the end and
 * returns the result; the result shows as kept. Three match days later the selection room for round 5 cannot pick the
 * players on international duty, and "Pick for me" leaves them out. The career is exported mid-season, imported into
 * a fresh profile and continued there. Stage 5A: the user's match opens in the replay viewer, before and after the import.
 *
 * Items 230 to 234 (docs/pavilion/step5/TIER_BATTING_ORDER_STAGE1.md): in round 1 the player sets the batting order from
 * the keyboard and names a captain, and their openers go in on their own. In round 5, in the fresh profile, a reload at
 * the choice of openers moves nothing on, and a match already started keeps its eleven and says so.
 *
 * Items 235 to 239 (docs/pavilion/step5/TIER_SAVED_ORDER_STAGE2.md): once round 1 is over the order is remembered, so
 * round 2 starts from it, a reload included, and so does round 5 in the fresh profile, from the exported file.
 */

/** Moves a player with the keyboard, focus staying on the button pressed. */
async function moveInOrder(page: Page, id: string, word: "up" | "down", presses: number) {
  const button = page.locator(`#tiered-order-${word}-${id}`);
  await button.focus();
  for (let i = 0; i < presses; i++) {
    await page.keyboard.press("Enter");
    await expect(button).toBeFocused();
  }
}

const battingOrder = (page: Page) => page.getByTestId("tiered-order").locator("li").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-player")!));

const playerName = async (page: Page, id: string) => (await page.getByTestId(`tiered-pick-${id}`).getAttribute("aria-label"))!.replace("Pick ", "");
/** The two batters at the crease on the match screen. */
const atCrease = (page: Page) => page.getByTestId("active").locator(":scope > div").first();

/** Plays the user's side with the match screen's own controls ("Finish match" when the user has no decision). */
async function playToEnd(page: Page) {
  const decision = page.locator("#decision");
  for (let steps = 0; ; steps++) {
    expect(steps).toBeLessThan(400);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") return;
    const revision = await decision.getAttribute("data-revision");
    const target = phase === "TOSS" ? decision.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? decision.getByRole("button", { name: "Bat first" })
      : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? decision.locator("button[data-candidate]:enabled").first()
      : decision.getByRole("button", { name: "Finish match", exact: true });
    if ((await target.count()) > 0 && (await target.isEnabled())) await target.click();
    else await expect.poll(async () => decision.getAttribute("data-revision"), { timeout: 60_000 }).not.toBe(revision);
  }
}

async function picked(page: Page): Promise<string[]> {
  const boxes = page.locator("[data-testid^='tiered-pick-p']");
  // The squad list loads as its own chunk, and all() does not wait for it.
  await expect(boxes.first()).toBeVisible();
  const ids: string[] = [];
  for (const box of await boxes.all()) if (await box.isChecked()) ids.push((await box.getAttribute("data-testid"))!.replace("tiered-pick-", ""));
  return ids.sort();
}

// Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

/** Owner item 342: the computer captain each saved match names. A world state V27 career's is V9, which knows bowlers who choose the ball (ADR 051 and 054). */
const savedCaptains = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => { const r = indexedDB.open("lord-cricket-xxvi"); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const names = Array.from(db.objectStoreNames), tx = db.transaction(names, "readonly");
  const rows = await Promise.all(names.map((name) => new Promise<unknown[]>((resolve) => { const q = tx.objectStore(name).getAll(); q.onsuccess = () => resolve(q.result); })));
  db.close();
  return [...new Set(rows.flat().flatMap((row) => [...JSON.stringify(row).matchAll(/"captain":"(LC_T20_TACTICAL_CAPTAIN_V\d+)"/g)].map((m) => m[1]!)))];
});

test("the user picks an eleven, plays a tier match on the match screen, exports mid-season and continues in a fresh profile", async ({ page, browser }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await acceptReviews(page);
  await dryStart(page);
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await club.click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });

  // Round 1: the policy's eleven is ticked; the user swaps a batter and a bowler.
  const count = page.getByTestId("tiered-xi-count");
  await expect(count).toContainText("11 of 11 picked.");
  await expect(page.getByTestId("tiered-match-settings")).toBeVisible();
  await page.getByTestId("tiered-pick-p336").uncheck();
  await expect(count).toContainText("10 of 11 picked.");
  await page.getByTestId("tiered-pick-p333").check();
  await page.getByTestId("tiered-pick-p326").uncheck();
  await page.getByTestId("tiered-pick-p330").check();
  await expect(count).toContainText("11 of 11 picked.");
  const xi = await picked(page);
  expect(xi).toContain("p333");
  expect(xi).not.toContain("p336");

  // The batting order: the suggestion first, then the last player to the top and the first one down a place.
  await page.getByTestId("tiered-set-order").click();
  await expect(page.getByTestId("tiered-order").locator("li")).toHaveCount(11);
  const suggested = await battingOrder(page);
  expect([...suggested].sort()).toEqual(xi);
  const [first, last] = [suggested[0]!, suggested[10]!];
  const orderStatus = page.getByTestId("tiered-order-status");
  await moveInOrder(page, last, "up", 10);
  await expect(orderStatus).toHaveText(/ now bats 1 of 11\.$/);
  await expect(page.locator(`#tiered-order-up-${last}`)).toHaveAttribute("aria-disabled", "true");
  await moveInOrder(page, last, "up", 1);
  await moveInOrder(page, first, "down", 1);
  await expect(orderStatus).toHaveText(/ now bats 3 of 11\.$/);
  const mine = [last, suggested[1]!, first, ...suggested.slice(2, 10)];
  expect(await battingOrder(page)).toEqual(mine);
  await page.getByTestId("tiered-order-captain").selectOption(suggested[4]!);
  // The suggestion is one press away, and changing the ticks refills the list.
  await page.getByTestId("tiered-order-reset").click();
  expect(await battingOrder(page)).toEqual(suggested);
  await page.getByTestId(`tiered-pick-${first}`).uncheck();
  await expect(page.getByTestId("tiered-order")).toHaveCount(0);
  await page.getByTestId(`tiered-pick-${first}`).check();
  await expect(page.getByTestId("tiered-order").locator("li")).toHaveCount(11);
  await moveInOrder(page, last, "up", 10);
  await moveInOrder(page, first, "down", 1);
  expect(await battingOrder(page)).toEqual(mine);
  await page.getByTestId("tiered-order-captain").selectOption(suggested[4]!);

  const openers = [await playerName(page, last), await playerName(page, suggested[1]!)];
  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  // The toss falls the player's way on this career's seed. Their two openers go in without another click.
  const decision = page.locator("#decision");
  await decision.getByRole("button", { name: "Call heads" }).click();
  await decision.getByRole("button", { name: "Bat first" }).click();
  for (const name of openers) await expect(atCrease(page)).toContainText(name, { timeout: 60_000 });
  await expect(decision).not.toHaveAttribute("data-phase", "AWAITING_BATTER");
  await expectCareerOpponentLocked(page);
  await expect(page.getByRole("button", { name: "Inspect career" })).toHaveCount(0);
  expect(await savedCaptains(page)).toEqual(["LC_T20_TACTICAL_CAPTAIN_V9"]);
  await playToEnd(page);
  await page.getByRole("button", { name: "Return result to career" }).click();
  await expect(page).toHaveURL(/#tiered-career$/, { timeout: 60_000 });
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 240_000 });
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 2 on Thu 4 March 2027");
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);

  // Round 2 starts from the order they used in round 1, after a reload too, with the list still closed.
  for (let load = 0; load < 2; load += 1) {
    await expect(page.getByTestId("tiered-order-notes")).toContainText("Your remembered order is filled in.", { timeout: 60_000 });
    if (load === 0) await page.reload();
  }
  await page.getByTestId("tiered-set-order").click();
  await expect(page.getByTestId("tiered-order").locator("li")).toHaveCount(11);
  const filled = await battingOrder(page);
  expect(filled.filter((id) => mine.includes(id))).toEqual(mine.filter((id) => filled.includes(id)));
  await page.getByTestId("tiered-order-reset").click();
  await expect(orderStatus).toHaveText("The suggested order is back. Play the match with it and your remembered order is forgotten.");
  await expect(page.getByTestId("tiered-order-notes")).toHaveCount(0);

  // The user's match keeps its ball-by-ball, as every match of the user's club does.
  await page.getByTestId("tiered-nav-results").click();
  const results = page.getByTestId("tiered-results");
  await expect(results.locator("caption")).toHaveText("Tier 3 results this season, 4 of 56 played");
  await expect(results.locator("tbody tr td:last-child")).toHaveText(Array(4).fill("Kept in this save"));
  // Stage 5A: the user's own match opens in the replay viewer, and Back returns to Results.
  await results.locator("tbody tr.managed-fixture").getByRole("button", { name: /^View replay, round 1: / }).click();
  await expect(page.getByTestId("tiered-replay")).toContainText("You played this match.", { timeout: 60_000 });
  await page.getByRole("button", { name: "Back to Results", exact: true }).click();
  await expect(results).toBeVisible();
  await page.getByTestId("tiered-nav-home").click();

  // Rounds 2 to 4 on auto: the club's matches play as before when the user does not play them.
  for (const date of ["2027-03-04", "2027-03-07", "2027-03-10"]) {
    await page.getByTestId("tiered-advance").click();
    await expect(status).toContainText(`Saved after the matches of ${formatGameDate(date)}.`, { timeout: 240_000 });
  }
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 5 on Sat 13 March 2027");

  // Round 5: the players on international duty cannot be picked, and "Pick for me" leaves them out.
  const away = page.getByTestId("tiered-squad").locator("li").filter({ has: page.getByTestId("international-duty") });
  expect(await away.count()).toBeGreaterThan(0);
  const awayIds: string[] = [];
  for (const row of await away.all()) awayIds.push((await row.getAttribute("data-testid"))!.replace("tiered-squad-", ""));
  for (const id of awayIds) {
    await expect(page.getByTestId(`tiered-pick-${id}`)).toBeDisabled();
    await expect(page.getByTestId(`tiered-pick-${id}`)).not.toBeChecked();
  }
  await page.getByTestId("tiered-pick-for-me").click();
  await expect(count).toContainText("11 of 11 picked.");
  expect((await picked(page)).some((id) => awayIds.includes(id))).toBe(false);

  // Export mid-season.
  await page.getByTestId("tiered-export").click();
  const link = page.getByRole("link", { name: /^Download / });
  await expect(link).toBeVisible({ timeout: 240_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const bytes = readFileSync((await download.path())!);
  expect(bytes.byteLength).toBeGreaterThan(0);
  expect(pageErrors).toEqual([]);

  // Import into a fresh profile, then continue there.
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await acceptReviews(other);
  const otherErrors: string[] = [];
  other.on("pageerror", (err) => otherErrors.push(err.message));
  await other.goto("/#tiered-career");
  await expect(other.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await other.getByTestId("tiered-import").setInputFiles({ name: download.suggestedFilename(), mimeType: "application/zip", buffer: bytes });
  const otherStatus = other.getByTestId("tiered-status");
  await expect(otherStatus).toContainText("Saved after the matches of Wed 10 March 2027.", { timeout: 240_000 });
  await expect(other.getByTestId("tiered-next-fixture")).toContainText("Round 5 on Sat 13 March 2027");
  for (const id of awayIds) await expect(other.getByTestId(`tiered-pick-${id}`)).toBeDisabled();
  // Stage 5A: the imported career's kept user match replays too.
  await other.getByTestId("tiered-nav-results").click();
  await other.getByTestId("tiered-results").locator("tbody tr.managed-fixture").getByRole("button", { name: /^View replay, round 1: / }).click();
  await expect(other.getByTestId("tiered-replay")).toContainText("You played this match.", { timeout: 60_000 });
  await other.getByTestId("tiered-nav-home").click();

  // Round 5 in the player's own order. A reload at the toss and at the choice of openers moves nothing on.
  await other.getByTestId("tiered-set-order").click();
  await expect(other.getByTestId("tiered-order").locator("li")).toHaveCount(11);
  // The export carried the remembered order, and the computer-run matches between left it alone.
  await expect(other.getByTestId("tiered-order-notes")).toContainText("Your remembered order is filled in.");
  const carried = await battingOrder(other);
  expect(carried.filter((id) => mine.includes(id))).toEqual(mine.filter((id) => carried.includes(id)));
  await moveInOrder(other, carried[10]!, "up", 10);
  const order = await battingOrder(other);
  const names = await Promise.all(order.map((id) => playerName(other, id)));
  await other.getByTestId("tiered-play-match").click();
  await expect(other).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  const choice = other.locator("#decision");
  const settled = async (phase: string) => {
    await expect(choice).toHaveAttribute("data-phase", phase, { timeout: 120_000 });
    await expect(choice).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  };
  await settled("TOSS");
  await other.reload();
  await settled("TOSS");
  await choice.getByRole("button", { name: "Call tails" }).click();
  await settled("AWAITING_INNINGS");
  // With routine picks off, the player is asked for every batter.
  const routine = other.getByTestId("routine-picks").getByRole("checkbox");
  await routine.uncheck();
  await choice.getByRole("button", { name: "Bat first" }).click();
  await settled("AWAITING_BATTER");
  await routine.check();
  const revision = await choice.getAttribute("data-revision");
  await other.reload();
  await settled("AWAITING_BATTER");
  await other.waitForTimeout(1_500);
  await expect(choice).toHaveAttribute("data-revision", revision!);
  await expect(choice.locator("button[data-candidate]:enabled")).toHaveCount(11);
  await expect(choice.locator(`#recommended-${order[0]}`)).toHaveText("Next in your order");
  // The player's own pick is an act in the match, so the second opener follows it.
  await choice.locator(`button[data-candidate="${order[0]}"]`).click();
  for (const name of names.slice(0, 2)) await expect(atCrease(other)).toContainText(name, { timeout: 60_000 });

  // The career says the started match keeps its eleven, and nothing about it can be changed.
  await other.goto("/#tiered-career");
  await expect(other.getByTestId("tiered-started")).toContainText(`Batting order: ${names.join(", ")}.`, { timeout: 60_000 });
  await expect(other.getByTestId(`tiered-pick-${order[0]}`)).toBeDisabled();
  await expect(other.getByTestId("tiered-set-order")).toHaveCount(0);
  await other.getByTestId("tiered-play-match").click();
  await expect(other).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  for (const name of names.slice(0, 2)) await expect(atCrease(other)).toContainText(name, { timeout: 60_000 });
  await other.goto("/#tiered-career");
  await expect(other.getByTestId("tiered-started")).toBeVisible({ timeout: 60_000 });
  await other.getByTestId("tiered-advance").click();
  await expect(otherStatus).toContainText("Saved after the matches of Sat 13 March 2027.", { timeout: 240_000 });
  await expect(other.getByTestId("tiered-problem")).toHaveCount(0);
  expect(otherErrors).toEqual([]);
  await fresh.close();
});
