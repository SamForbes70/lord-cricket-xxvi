import { expect, test, type Page } from "@playwright/test";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { beforeAppeal, openSave, reviewsIn, waitingAt } from "../helpers/review-saves.js";
import { openMatchTab } from "../helpers/match-tabs.js";

/**
 * ADR 053 in an ordinary T20 match: the umpires' form card, the player's own review, the computer's, and a wrong decision that
 * nobody reviewed. The matches are seeded and played by the real engine up to the appeal, then imported as a player would.
 */
test.use({ serviceWorkers: "block" });
test.setTimeout(240_000);
const show = (page: Page) => page.getByTestId("review-show"), steps = (page: Page) => page.getByTestId("review-steps").locator("li"), prompt = (page: Page) => page.getByTestId("review-prompt");
const heading = (page: Page) => page.getByRole("heading", { name: "Review or accept?" }), left = (page: Page) => page.getByTestId("reviews-left"), decision = (page: Page) => page.locator("#decision");
const score = (page: Page) => page.locator(".match-score"), words = (page: Page) => page.getByTestId("review-lines");
const atShot = (page: Page, shot: string) => expect(page.getByTestId("review-canvas")).toHaveAttribute("data-shot", shot, { timeout: 60_000 });
const gone = (page: Page) => expect(show(page)).toHaveCount(0, { timeout: 60_000 });
const settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
const asked = (page: Page) => expect(heading(page)).toBeVisible({ timeout: 60_000 });
const nameOf = (s: T20SessionV6, id: string) => s.setup.teams.find((t) => t.teamId === id)!.name;
const other = (s: T20SessionV6) => s.setup.teams.find((t) => t.teamId !== s.core.reviews.pending!.reviewTeamId)!.teamId;
async function commentary(page: Page) { await openMatchTab(page, "Commentary"); return page.getByRole("tabpanel", { name: "Commentary" }).or(page.locator("#commentary")).first(); }
const problems = (page: Page) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); return errors; };

/** Given out leg before to a ball that would have missed. The batter is sure. */
const wrong = () => waitingAt(4, 2);

test("before the toss the umpires' form card shows three umpires, two of them with a grade and none with a number", async ({ page }) => {
  await page.goto("/#exhibition");
  await page.getByRole("button", { name: "Confirm XIs and start" }).click({ timeout: 60_000 });
  const card = page.getByTestId("umpires-today");
  await expect(card.getByRole("heading", { name: "Today\u2019s umpires" })).toBeVisible({ timeout: 60_000 });
  await expect(card.getByRole("listitem")).toHaveCount(3);
  for (const n of [0, 1]) await expect(card.getByRole("listitem").nth(n)).toContainText(/Sharp\.|Steady\.|Bold\./);
  await expect(card.getByRole("listitem").nth(2)).toContainText("Has the cameras.");
  await expect(card).not.toContainText(/\d\s?%|in 100|out of/);
  await page.getByRole("button", { name: "Call heads" }).click();
  await page.getByRole("button", { name: "Bat first" }).or(decision(page).getByRole("button").first()).first().click();
});

test("a review won: nothing is given away before the verdict, the batter stays and the review is kept", async ({ page }) => {
  const errors = problems(page), s = wrong();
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
  await expect(left(page)).toContainText(`${nameOf(s, s.core.reviews.pending!.reviewTeamId)} 2`);
  await expect(decision(page).getByRole("button", { name: "Next delivery", exact: true })).toBeVisible();
  await expect(decision(page).locator("h2")).toBeFocused();
  await expect(await commentary(page)).toContainText("You will need to change your decision.");
  expect(errors).toEqual([]);
});

test("a review lost costs the review", async ({ page }) => {
  const s = waitingAt(2, 0);
  await openSave(page, s); await asked(page);
  await page.keyboard.press("1");
  await atShot(page, "verdict");
  await expect(show(page)).toContainText("Stay with your on-field decision.");
  await gone(page); await settled(page);
  await expect(left(page)).toContainText(`${nameOf(s, s.core.reviews.pending!.reviewTeamId)} 1`);
});

test("umpire's call: the decision stands and the review is kept", async ({ page }) => {
  const s = waitingAt(8, 1);
  await openSave(page, s); await asked(page);
  await page.keyboard.press("1");
  await atShot(page, "card");
  await expect(show(page)).toContainText("Umpire's call. The review is kept.");
  await gone(page); await settled(page);
  await expect(left(page)).toContainText(`${nameOf(s, s.core.reviews.pending!.reviewTeamId)} 2`);
});

test("with no reviews left there is no choice, and the mistake is shown after the ball", async ({ page }) => {
  const s = beforeAppeal(14, 3, () => true), mine = s.setup.teams[0].teamId;
  await openSave(page, s, { mine }); await settled(page);
  await expect(left(page)).toContainText(`${nameOf(s, mine)} 0`);
  await decision(page).getByRole("button", { name: "Next delivery", exact: true }).click();
  await atShot(page, "wrong");
  await expect(prompt(page)).toHaveCount(0);
  await expect(show(page)).toContainText(/got it wrong\. It was OUT\./);
  await expect(show(page)).not.toContainText("Nobody reviewed it");
  await gone(page);
});

test("a wrong decision that was accepted is shown afterwards, once", async ({ page }) => {
  await openSave(page, wrong()); await asked(page);
  await page.keyboard.press("2");
  await atShot(page, "tracking"); await atShot(page, "wrong");
  await expect(steps(page).last()).toHaveText("Osric Pockleby got it wrong. It was NOT OUT. Nobody reviewed it.");
  await gone(page);
  await openMatchTab(page, "Scorecard"); await openMatchTab(page, "Ground"); await page.waitForTimeout(6000);
  await expect(show(page)).toHaveCount(0);
  await expect(await commentary(page)).toContainText("It was NOT OUT. Nobody reviewed it.");
});

test("a right decision that was accepted is never explained", async ({ page }) => {
  await openSave(page, waitingAt(2, 0)); await asked(page);
  await page.keyboard.press("2"); await gone(page); await settled(page); await page.waitForTimeout(6000);
  await expect(show(page)).toHaveCount(0); await expect(words(page)).toHaveCount(0);
  const said = await commentary(page); await expect(said).toContainText("No review.");
  await expect(said).not.toContainText(/ball tracking|got it wrong|was right/i);
});

test("the computer's review is told before the score changes", async ({ page }) => {
  const s = beforeAppeal(4, 1), theirs = waitingAt(4, 1).core.reviews.pending!.reviewTeamId, mine = s.setup.teams.find((t) => t.teamId !== theirs)!.teamId;
  await openSave(page, s, { mine }); await settled(page);
  const before = await score(page).innerText();
  await decision(page).getByRole("button", { name: "Next delivery", exact: true }).click();
  await atShot(page, "verdict");
  await expect(prompt(page)).toHaveCount(0);
  expect(await score(page).innerText()).toBe(before);
  await gone(page); await settled(page);
  await expect(left(page)).toContainText(`${nameOf(s, theirs)} 1`);
  expect(await score(page).innerText()).not.toBe(before);
  // The player had nothing to choose, so the keyboard is where it was.
  await expect(decision(page).getByRole("button", { name: "Next delivery", exact: true })).toBeFocused();
});

test("a finished innings stops for a review only when the player's side is sure", async ({ page }) => {
  // The first appeal here is ours and nobody is sure: it is answered no, and the innings goes on to the next stop.
  const unsure = beforeAppeal(8, 3), mine = waitingAt(8, 3).core.reviews.pending!.reviewTeamId;
  await openSave(page, unsure, { mine }); await settled(page);
  await decision(page).getByRole("button", { name: "Finish innings", exact: true }).click();
  await expect(decision(page)).toHaveAttribute("aria-busy", "true"); await settled(page);
  await expect(prompt(page)).toHaveCount(0); await expect(show(page)).toHaveCount(0);
  await expect(await commentary(page)).toContainText("Nobody reviewed it.");
});
test("a finished innings stops at a review the player's side is sure of", async ({ page }) => {
  const s = beforeAppeal(4, 2), mine = waitingAt(4, 2).core.reviews.pending!.reviewTeamId;
  await openSave(page, s, { mine }); await settled(page);
  await decision(page).getByRole("button", { name: "Finish innings", exact: true }).click();
  await asked(page); await expect(prompt(page)).toContainText("Your batter is sure it was not.");
});

test("closing at the choice and reopening asks the same question, and the export reads back the same", async ({ page, browser, baseURL }) => {
  const s = wrong();
  await openSave(page, s, { storage: { "lcxxvi-review-time": "none", "lcxxvi-scenes": "off" } }); await asked(page);
  const question = await prompt(page).innerText();
  await page.reload(); await asked(page);
  expect(await prompt(page).innerText()).toBe(question);
  await prompt(page).getByRole("button", { name: /Review/ }).click(); await gone(page); await settled(page);
  const result = await words(page).innerText(), reviews = await left(page).innerText(); expect(result).toContain("You will need to change your decision.");
  await openMatchTab(page, "Saves");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export current" }).click()]);
  const context = await browser.newContext({ baseURL: baseURL!, serviceWorkers: "block", viewport: { width: 1366, height: 768 } }), fresh = await context.newPage();
  await fresh.goto("/#exhibition"); await expect(fresh.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 60_000 });
  await fresh.getByLabel("Import saved game").setInputFiles(await file.path());
  await expect(left(fresh)).toHaveText(reviews, { timeout: 60_000 });
  // It was told once, in the other browser: an opened match does not tell it again.
  await expect(show(fresh)).toHaveCount(0);
  await expect(await commentary(fresh)).toContainText("You will need to change your decision.");
  await context.close();
});

test("with filmed scenes off the choice and both results come in words", async ({ page }) => {
  await openSave(page, wrong(), { storage: { "lcxxvi-scenes": "off" } }); await asked(page);
  await expect(page.getByTestId("review-canvas")).toHaveCount(0);
  await page.keyboard.press("2"); await gone(page);
  await expect(words(page)).toHaveAttribute("role", "status");
  await expect(words(page)).toContainText("The umpire got it wrong. It was NOT OUT. Nobody reviewed it.");
  await expect(words(page)).toContainText("wickets, missing");
  await left(page).click();
  const box = page.getByRole("dialog", { name: "Today\u2019s umpires" });
  await expect(box.getByRole("button", { name: "Close" })).toBeFocused(); await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0); await expect(left(page)).toBeFocused();
});

test("the player who captains both sides is asked for each", async ({ page }) => {
  const s = waitingAt(4, 1);
  expect(reviewsIn(s)).toHaveLength(1); expect(other(s)).not.toBe("");
  await openSave(page, s, { mine: "BOTH", storage: { "lcxxvi-scenes": "off" } }); await asked(page);
});

for (const [key, what] of [["1", "every control"], ["2", "the next batters"]] as const) test(`with filmed scenes off at 1366 by 768 in captain's highlights, the result in words leaves ${what} wholly in view`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openSave(page, wrong(), { storage: { "lcxxvi-scenes": "off" } }); await asked(page);
  await page.keyboard.press(key); await gone(page); await settled(page);
  await page.getByRole("button", { name: /Play captain/ }).click(); await settled(page);
  await expect(words(page)).toBeVisible();
  const controls = [...await page.getByRole("region", { name: "Match pace" }).locator(".action-row button").all(), ...await decision(page).locator("[data-candidate]:enabled").all()];
  expect(controls.length).toBeGreaterThan(0);
  for (const c of controls) expect(await c.evaluate((e) => { const r = e.getBoundingClientRect(); return [r.top + 3, r.top + r.height / 2, r.bottom - 3].every((y) => { const top = document.elementFromPoint(r.left + r.width / 2, y); return !!top && (e.contains(top) || top.contains(e) && top.closest("fieldset, button") === e.closest("fieldset, button")); }); })).toBe(true);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const [key, what] of [["1", "Next delivery"], ["2", "the next batters"]] as const) test(`with filmed scenes off the result in words leaves ${what} wholly in view`, async ({ page }) => {
    await openSave(page, wrong(), { storage: { "lcxxvi-scenes": "off" } }); await asked(page);
    await page.keyboard.press(key); await gone(page); await settled(page);
    await expect(words(page)).toBeVisible();
    const inside = await page.evaluate(() => { const w = document.querySelector("[data-testid=review-lines]")!.getBoundingClientRect(), g = document.querySelector("#match-panel-ground")!.getBoundingClientRect(); return w.top >= g.top && w.bottom <= g.bottom; });
    expect(inside, "the words fit on the ground picture").toBe(true);
    const buttons = key === "1" ? [decision(page).getByRole("button", { name: "Next delivery", exact: true })] : (await decision(page).locator("[data-candidate]:enabled").all()).slice(0, 5);
    for (const b of buttons) expect(await b.evaluate((e) => { const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.bottom - 3); return !!top && (e.contains(top) || top.contains(e) && top.tagName !== "DIALOG" && top.closest("fieldset, button") === e.closest("fieldset, button")); })).toBe(true);
  });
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
  test("reduced motion: a still picture for each step, and Next", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openSave(page, wrong(), { storage: { "lcxxvi-review-time": "none" } });
    const next = page.getByRole("button", { name: "Next", exact: true }), told: string[] = [];
    await expect(show(page)).toBeVisible({ timeout: 60_000 });
    for (let i = 0; i < 6 && !(await heading(page).isVisible()); i += 1) { await next.click(); await page.waitForTimeout(150); }
    await asked(page); await page.keyboard.press("1");
    for (let i = 0; i < 20 && (await show(page).count()) > 0; i += 1) { const last = (await steps(page).allTextContents()).at(-1); if (last) told.push(last); await next.click({ timeout: 5000 }).catch(() => undefined); }
    expect(told.join(" ")).toContain("Wickets: missing."); await gone(page);
  });
});
