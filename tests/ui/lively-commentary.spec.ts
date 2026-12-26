import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";

// Lively commentary (docs/pavilion/step13/LIVELY_COMMENTARY.md): the commentators in the Commentary tab, the setting in
// both places it can be changed, and the layout at the two screen sizes the game is checked at. The accuracy of what they
// say is checked over whole matches in tests/unit/lively-commentary.test.ts.

const decision = (page: Page) => page.locator("#decision");
const settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
const panelOf = (page: Page) => page.getByTestId("match-commentary-panel");
/** LCXXVI_LIVELY_SHOTS=<folder> keeps pictures of the panel for a person to look at. */
const shot = async (page: Page, name: string) => {
  if (process.env.LCXXVI_LIVELY_SHOTS) await page.screenshot({ path: join(process.env.LCXXVI_LIVELY_SHOTS, `${name}.png`) });
};

async function startMatch(page: Page): Promise<void> {
  await page.goto("/#exhibition");
  const start = page.getByRole("button", { name: "Confirm XIs and start" });
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await start.click();
  await expect(decision(page)).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(decision(page)).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await page.getByRole("button", { name: "Bat first" }).click();
}
/** Plays on, choosing the first player offered whenever a choice is due, until this many overs are complete. */
async function playOvers(page: Page, overs: number): Promise<void> {
  const done = panelOf(page).locator('li[data-category="OVER"]');
  for (let guard = 0; guard < overs * 8 && (await done.count()) < overs; guard += 1) {
    await settled(page);
    const phase = await decision(page).getAttribute("data-phase");
    if (phase === "READY") await page.getByRole("button", { name: "Finish over", exact: true }).click();
    else await decision(page).locator("button[data-candidate]:not([disabled])").first().click();
    await settled(page);
  }
  expect(await done.count()).toBeGreaterThanOrEqual(overs);
}
const sideways = (page: Page) => page.evaluate(() => {
  const panel = document.querySelector<HTMLElement>('[data-testid="match-commentary-panel"]')!;
  const right = panel.getBoundingClientRect().right;
  const outside = Array.from(panel.querySelectorAll<HTMLElement>(".commentary-talk, .commentary-speaker, .commentary-said"))
    .filter((e) => e.getBoundingClientRect().right > right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
  return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, outside: outside.length };
});

test("the commentators talk by default, stay out of the way of the feed, and Classic is the feed alone", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await page.goto("/#title");
  await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  expect(asked.filter((path) => /lively-talk|CommentaryPanel/.test(path))).toEqual([]);

  await startMatch(page);
  const panel = panelOf(page), talk = panel.getByTestId("commentary-talk");
  await openMatchTab(page, "Commentary");
  await playOvers(page, 5);
  await expect(talk.first()).toBeVisible();
  const exchanges = await talk.count();
  expect(exchanges).toBeGreaterThan(8);
  expect(asked.some((path) => /lively-talk/.test(path))).toBe(true);

  // Every remark starts with its speaker's name, as text, inside the list item of the ball it is about.
  const remarks = await talk.locator("p").allTextContents();
  for (const remark of remarks) expect(remark).toMatch(/^(?:Dot|Barney|Horrie): \S/);
  expect(await panel.locator("ol.commentary-feed > li > .commentary-talk").count()).toBe(exchanges);
  // Nothing announces itself, and nothing moves.
  expect(await panel.locator("[aria-live], [role=status], [role=alert], [role=log]").count()).toBe(0);
  expect(await panel.evaluate((e) => !e.closest("[aria-live]"))).toBe(true);
  expect(await talk.first().evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  // A wicket or any other ball keeps its own line first.
  const firsts = await panel.locator("ol.commentary-feed > li:has(.commentary-talk)").evaluateAll((items) => items.map((li) => li.firstElementChild?.className));
  expect(new Set(firsts)).toEqual(new Set(["commentary-text"]));

  expect(await sideways(page)).toEqual({ page: 0, outside: 0 });
  await shot(page, "desktop-1366x768");

  // Classic: the same feed, line for line, with nobody talking over it. It is kept across a reload of the page.
  const feed = () => panel.locator("ol.commentary-feed > li > .commentary-text").allTextContents();
  const lively = await feed();
  await openMatchTab(page, "Settings");
  const style = page.getByLabel("Commentary style", { exact: true });
  await expect(style).toHaveValue("lively");
  await style.selectOption("classic");
  await openMatchTab(page, "Commentary");
  await expect(talk).toHaveCount(0);
  expect(await feed()).toEqual(lively);
  await expect(panel).toContainText("Every ball as it happened, latest first.");
  await shot(page, "desktop-classic");
  expect(await page.evaluate(() => localStorage.getItem("lcxxvi-match-commentary-style"))).toBe("classic");

  // Back to Lively: the same match gets the same words. Brief keeps the moments and the summaries only.
  await openMatchTab(page, "Settings");
  await style.selectOption("lively");
  await expect(talk).toHaveCount(exchanges);
  expect(await talk.locator("p").allTextContents()).toEqual(remarks);
  await page.getByLabel("Commentary", { exact: true }).selectOption("brief");
  await expect(panel.locator('.commentary-talk[data-weight="CHAT"]')).toHaveCount(0);
  expect(await talk.count()).toBeGreaterThan(0);
  await page.getByLabel("Commentary", { exact: true }).selectOption("off");
  await expect(talk).toHaveCount(0);
  await expect(panel).toContainText("Commentary hidden.");
});

test("the talk fits a phone, and a phone with 150% text", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startMatch(page);
  await openMatchTab(page, "Commentary");
  await playOvers(page, 3);
  const talk = panelOf(page).getByTestId("commentary-talk");
  await talk.first().scrollIntoViewIfNeeded();
  expect(await sideways(page)).toEqual({ page: 0, outside: 0 });
  await shot(page, "phone-390x844");

  await openMatchTab(page, "Settings");
  await page.getByLabel("Text scale").selectOption("150");
  await openMatchTab(page, "Commentary");
  await talk.first().scrollIntoViewIfNeeded();
  expect(await sideways(page)).toEqual({ page: 0, outside: 0 });
  // The words still have most of the width to themselves.
  const share = await talk.locator("p").first().evaluate((e) => e.getBoundingClientRect().width / innerWidth);
  expect(share).toBeGreaterThan(0.6);
  expect(await talk.locator(".commentary-said").first().evaluate((e) => getComputedStyle(e).display)).toBe("inline");
  await shot(page, "phone-390x844-text-150");
  await page.setViewportSize({ width: 1366, height: 768 });
  await talk.first().scrollIntoViewIfNeeded();
  expect(await sideways(page)).toEqual({ page: 0, outside: 0 });
  await shot(page, "desktop-1366x768-text-150");
});

test("the career settings hold the same choice", async ({ page }) => {
  await page.goto("/#career");
  const team = page.locator("button.team-card").first();
  await expect(team).toBeEnabled({ timeout: 30_000 });
  await team.click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const style = page.getByLabel("Commentary style", { exact: true });
  await expect(style).toHaveValue("lively");
  await style.selectOption("classic");
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(style).toHaveValue("classic");
  await startMatch(page);
  await openMatchTab(page, "Settings");
  await expect(style).toHaveValue("classic");
});

test.describe("without the commentators' file", () => {
  test.use({ serviceWorkers: "block" });
  test("the feed carries on by itself", async ({ page }) => {
    await page.route(/lively-talk/, (route) => route.abort());
    await startMatch(page);
    await openMatchTab(page, "Commentary");
    await playOvers(page, 1);
    await expect(panelOf(page).getByTestId("commentary-talk")).toHaveCount(0);
    await expect(panelOf(page)).toContainText("Every ball as it happened, latest first.");
  });
});
