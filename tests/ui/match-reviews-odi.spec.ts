import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { readPortableArchive } from "@lcxxvi/persistence";
import type { ODISessionV3 } from "@lcxxvi/simulation/odi-review";
import { ODI_REVIEW_ARCHIVE_PINS } from "../../apps/web/src/match/protocol.js";
import { playV3, startV3 } from "../../scripts/step13/umpires/odi-review-game.js";
import { ODI, openSave, reviewsIn } from "../helpers/review-saves.js";
import { openMatchTab } from "../helpers/match-tabs.js";

/**
 * ADR 053 in a one-day match, on the screens of match-reviews.spec.ts. The matches are fixed: each is played by the real engine up to
 * its appeal and then imported as a player would, so nothing here counts balls or commands to find one.
 */
test.use({ serviceWorkers: "block" });
test.setTimeout(240_000);
const OFF = { "lcxxvi-scenes": "off" };
const show = (page: Page) => page.getByTestId("review-show"), prompt = (page: Page) => page.getByTestId("review-prompt"), left = (page: Page) => page.getByTestId("reviews-left");
const decision = (page: Page) => page.locator("#decision"), score = (page: Page) => page.locator(".match-score"), words = (page: Page) => page.getByTestId("review-lines");
const button = (page: Page, name: string) => decision(page).getByRole("button", { name, exact: true });
const atShot = (page: Page, shot: string) => expect(page.getByTestId("review-canvas")).toHaveAttribute("data-shot", shot, { timeout: 60_000 });
const gone = (page: Page) => expect(show(page)).toHaveCount(0, { timeout: 60_000 });
const settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
const asked = (page: Page) => expect(page.getByRole("heading", { name: "Review or accept?" })).toBeVisible({ timeout: 60_000 });
const side = (s: ODISessionV3, id = s.core.reviews.pending!.reviewTeamId) => s.setup.teams.find((t) => t.teamId === id)!.name;
async function commentary(page: Page) { await openMatchTab(page, "Commentary"); return page.getByRole("tabpanel", { name: "Commentary" }).or(page.locator("#commentary")).first(); }
/** Given out leg before to a ball that would have missed. The batter is sure. */
const wrong = () => ODI.waitingAt(2, 0);

test("before the toss the umpires' form card shows three umpires, two with a grade and none with a number", async ({ page }) => {
  await openSave(page, playV3(startV3(2, 520, "match-odi-reviews-2"), { until: (s) => s.revision === 1 }));
  const card = page.getByTestId("umpires-today"), people = card.getByRole("listitem");
  await expect(card.getByRole("heading", { name: "Today\u2019s umpires" })).toBeVisible({ timeout: 60_000 });
  await expect(people).toHaveCount(3);
  await expect(people.nth(0)).toContainText("Nalini"); await expect(people.nth(0)).toContainText("Steady.");
  await expect(people.nth(2)).toContainText("Has the cameras.");
  await expect(card).not.toContainText(/\d\s?%|in 100|out of/);
});

test("a new one-day match has umpires who can be wrong, named before the toss", async ({ page }) => {
  await page.goto("/#exhibition");
  await page.getByLabel("Format", { exact: true }).selectOption("ODI", { timeout: 60_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click({ timeout: 60_000 });
  const people = page.getByTestId("umpires-today").getByRole("listitem");
  await expect(people).toHaveCount(3, { timeout: 60_000 });
  for (const n of [0, 1]) await expect(people.nth(n)).toContainText(/Sharp\.|Steady\.|Bold\./);
  await page.getByRole("button", { name: "Call heads" }).click();
  await page.getByRole("button", { name: "Bat first" }).or(decision(page).getByRole("button").first()).first().click();
  await expect(left(page)).toBeVisible({ timeout: 60_000 });
});

test("a review won: nothing is given away before the verdict, the batter stays and the review is kept", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  const s = wrong();
  await openSave(page, s); await asked(page);
  await expect(prompt(page)).toContainText("Given OUT, leg before.");
  await expect(prompt(page)).toContainText("Your batter is sure it was not. Reviews left: 2.");
  const before = await score(page).innerText();
  await expect(page.locator("body")).not.toContainText(/ball tracking|got it wrong/i);
  await page.keyboard.press("1");
  await atShot(page, "tracking");
  expect(await score(page).innerText()).toBe(before);
  await atShot(page, "signal");
  await expect(show(page)).toContainText("You will need to change your decision.");
  await gone(page); await settled(page);
  await expect(left(page)).toContainText(`${side(s)} 2`);
  await expect(button(page, "Next delivery")).toBeVisible();
  await expect(await commentary(page)).toContainText("You will need to change your decision.");
  expect(errors).toEqual([]);
});

test("a review lost costs the review", async ({ page }) => {
  const s = ODI.waitingAt(6, 0);
  await openSave(page, s, { storage: OFF }); await asked(page);
  await page.keyboard.press("1"); await gone(page); await settled(page);
  await expect(words(page)).toContainText("Stay with your on-field decision.");
  await expect(left(page)).toContainText(`${side(s)} 1`);
});

test("umpire's call: the decision stands and the review is kept", async ({ page }) => {
  const s = ODI.waitingAt(9, 0);
  await openSave(page, s, { storage: OFF }); await asked(page);
  await page.keyboard.press("1"); await gone(page); await settled(page);
  await expect(words(page)).toContainText("Umpire's call. The review is kept.");
  await expect(left(page)).toContainText(`${side(s)} 2`);
});

test("with no reviews left there is no choice, and the mistake is shown after the ball", async ({ page }) => {
  const s = ODI.beforeAppeal(4, 4, () => true), mine = s.setup.teams[0].teamId;
  await openSave(page, s, { mine }); await settled(page);
  await expect(left(page)).toContainText(`${side(s, mine)} 0`);
  await button(page, "Next delivery").click();
  await atShot(page, "wrong");
  await expect(prompt(page)).toHaveCount(0);
  await expect(show(page)).toContainText(/got it wrong\. It was OUT\./);
  await gone(page);
});

test("a wrong decision that was accepted is shown afterwards, once", async ({ page }) => {
  await openSave(page, wrong()); await asked(page);
  await page.keyboard.press("2");
  await atShot(page, "tracking"); await atShot(page, "wrong");
  await expect(show(page)).toContainText("It was NOT OUT. Nobody reviewed it.");
  await gone(page);
  await openMatchTab(page, "Scorecard"); await openMatchTab(page, "Ground"); await page.waitForTimeout(6000);
  await expect(show(page)).toHaveCount(0);
  await expect(await commentary(page)).toContainText("It was NOT OUT. Nobody reviewed it.");
});

test("a right decision that was accepted is never explained, there or by the ball inspector", async ({ page }) => {
  await openSave(page, ODI.waitingAt(6, 0), { storage: OFF }); await asked(page);
  await page.keyboard.press("2"); await gone(page); await settled(page);
  await expect(words(page)).toHaveCount(0);
  const said = await commentary(page); await expect(said).toContainText("No review.");
  await expect(said).not.toContainText(/ball tracking|got it wrong|was right/i);
  await page.getByTestId("why-button").first().click();
  await expect(page.getByTestId("inspector-unavailable")).toContainText("There was a close appeal and nobody reviewed it", { timeout: 30_000 });
});

test("the computer's review is told before the score changes", async ({ page }) => {
  const s = ODI.beforeAppeal(5, 0), theirs = ODI.waitingAt(5, 0).core.reviews.pending!.reviewTeamId, mine = s.setup.teams.find((t) => t.teamId !== theirs)!.teamId;
  await openSave(page, s, { mine }); await settled(page);
  const before = await score(page).innerText();
  await button(page, "Next delivery").click();
  await atShot(page, "verdict");
  await expect(prompt(page)).toHaveCount(0);
  expect(await score(page).innerText()).toBe(before);
  await gone(page); await settled(page);
  await expect(left(page)).toContainText(`${side(s, theirs)} 2`);
  await expect(button(page, "Next delivery")).toBeFocused();
});

test("a finished innings stops for a review only when the player's side is sure", async ({ page }) => {
  // Every appeal of ours in this innings is one that nobody is sure of: each is answered no, and one of them was wrong.
  const s = ODI.beforeAppeal(4, 0);
  await openSave(page, s, { mine: s.setup.teams[0].teamId }); await settled(page);
  await button(page, "Finish innings").click();
  await expect(decision(page)).toHaveAttribute("aria-busy", "true"); await settled(page);
  await expect(prompt(page)).toHaveCount(0); await expect(show(page)).toHaveCount(0);
  await expect(await commentary(page)).toContainText("No review.");
});
test("a finished innings stops at a review the player's side is sure of", async ({ page }) => {
  const s = ODI.beforeAppeal(2, 0);
  await openSave(page, s, { mine: wrong().core.reviews.pending!.reviewTeamId }); await settled(page);
  await button(page, "Finish innings").click();
  await asked(page); await expect(prompt(page)).toContainText("Your batter is sure it was not.");
});

test("closing at the choice and reopening asks the same question, and the export reads back the same", async ({ page, browser, baseURL }) => {
  const s = wrong();
  await openSave(page, s, { storage: { ...OFF, "lcxxvi-review-time": "none" } }); await asked(page);
  const question = await prompt(page).innerText();
  await page.reload(); await asked(page);
  expect(await prompt(page).innerText()).toBe(question);
  await prompt(page).getByRole("button", { name: /Review/ }).click(); await gone(page); await settled(page);
  const reviews = await left(page).innerText(); await expect(words(page)).toContainText("You will need to change your decision.");
  await openMatchTab(page, "Saves");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export current" }).click()]);
  const path = await file.path(), read = await readPortableArchive(new Uint8Array(readFileSync(path)), ODI_REVIEW_ARCHIVE_PINS);
  expect(read.manifest).toMatchObject({ archiveVersion: "LC_ARCHIVE_V20_ODI_REVIEWS", pins: { engine: "LC_ODI_MATCH_V3" } });
  expect(reviewsIn(read.session as unknown as ODISessionV3).map((r) => r.outcome)).toEqual(["OVERTURNED"]);
  const context = await browser.newContext({ baseURL: baseURL!, serviceWorkers: "block", viewport: { width: 1366, height: 768 } }), fresh = await context.newPage();
  await fresh.goto("/#exhibition"); await expect(fresh.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 60_000 });
  await fresh.getByLabel("Import saved game").setInputFiles(path);
  await expect(left(fresh)).toHaveText(reviews, { timeout: 60_000 });
  await expect(show(fresh)).toHaveCount(0);
  await expect(await commentary(fresh)).toContainText("You will need to change your decision.");
  await context.close();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the choice fits, the picture is above the words and nothing is cut off", async ({ page }) => {
    await openSave(page, wrong()); await asked(page);
    for (const name of [/Review/, /Accept/]) { const b = (await prompt(page).getByRole("button", { name }).boundingBox())!; expect(b.height).toBeGreaterThanOrEqual(44); expect(b.x + b.width).toBeLessThanOrEqual(390); expect(b.y + b.height).toBeLessThanOrEqual(844); }
    await prompt(page).getByRole("button", { name: /Review/ }).click();
    await atShot(page, "signal"); await gone(page); await settled(page);
    await expect(left(page)).toBeInViewport();
    await left(page).click();
    const box = page.getByRole("dialog", { name: "Today\u2019s umpires" });
    await expect(box.getByRole("listitem")).toHaveCount(3);
    expect(await box.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });
});
