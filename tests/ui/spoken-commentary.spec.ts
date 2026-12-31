import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

// Spoken commentary (docs/pavilion/step13/SPOKEN_COMMENTARY.md): Dot and Barney are heard by default, only with sound on,
// and nothing is fetched for them once they are switched off. What they sound like is for people to judge.

const decision = (page: Page) => page.locator("#decision");
const settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
const speaking = (page: Page) => page.evaluate(() => document.documentElement.dataset.speaking ?? null);

async function start(page: Page): Promise<string[]> {
  const asked: string[] = [];
  page.on("request", (r) => { if (/\/voices-|\/index-[^/]*\.json/.test(r.url())) asked.push(new URL(r.url()).pathname); });
  await page.goto("/#exhibition");
  const go = page.getByRole("button", { name: "Confirm XIs and start" });
  await expect(go).toBeEnabled({ timeout: 30_000 });
  expect(asked).toEqual([]);
  await go.click();
  await expect(decision(page)).toHaveAttribute("data-phase", "TOSS");
  return asked;
}

test("the commentators are heard from the welcome on, the words match the screen, and mute stops them", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (/commentators could not be heard/.test(message.text())) errors.push(message.text()); });
  const asked = await start(page);
  // The game starts with its sound off: nobody speaks and nothing is fetched until the player turns it on.
  await expect(page.getByTestId("ground-talk").locator("p[data-sequence]")).toBeVisible();
  expect(await speaking(page)).toBeNull();
  expect(asked).toEqual([]);
  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound: Muted" }).click();
  await expect.poll(() => speaking(page), { timeout: 20_000 }).not.toBeNull();
  const sequence = await speaking(page);
  await openMatchTab(page, "Ground");
  await expect(page.getByTestId("ground-talk").locator("p")).toHaveAttribute("data-sequence", sequence!);
  expect(asked.some((path) => path.endsWith(".bin"))).toBe(true);

  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound controls" }).click();
  await page.getByLabel("Mute all audio").check();
  await expect.poll(() => speaking(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("switched off, nothing is fetched and nobody speaks, and the choice is remembered", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lcxxvi-commentators-voices", "off"));
  const asked = await start(page);
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(decision(page)).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await settled(page);
  await expect(page.getByTestId("ground-talk").locator("p[data-sequence]")).toBeVisible();
  expect(await speaking(page)).toBeNull();
  expect(asked).toEqual([]);
  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound controls" }).click();
  await expect(page.getByLabel("Commentators' voices")).not.toBeChecked();
});

/** Every exchange spoken from now on, by the sequence of its entry. */
const listen = (page: Page) => page.evaluate(() => {
  const said: string[] = ((window as unknown as { said: string[] }).said = []);
  new MutationObserver(() => { const now = document.documentElement.dataset.speaking; if (now) said.push(now); }).observe(document.documentElement, { attributeFilter: ["data-speaking"] });
});
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);
const complaints = (page: Page): string[] => {
  const all: string[] = [];
  page.on("pageerror", (error) => all.push(error.message));
  page.on("console", (message) => { if (/commentators could not be heard/.test(message.text())) all.push(message.text()); });
  return all;
};

test("a line whose recording cannot be fetched is read and not heard, and nothing goes wrong", async ({ page }) => {
  const wrong = complaints(page), refused: string[] = [];
  await page.route(/\/voices-[^/]*\.bin/, (route) => { refused.push(route.request().url()); return route.abort(); });
  await start(page);
  await listen(page);
  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound: Muted" }).click();
  await expect.poll(() => refused.length, { timeout: 20_000 }).toBeGreaterThan(0);
  await openMatchTab(page, "Ground");
  await expect(page.getByTestId("ground-talk").locator("p[data-sequence]")).toBeVisible();
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(decision(page)).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await settled(page);
  expect(await said(page)).toEqual([]);
  expect(wrong).toEqual([]);
});

test("a line still being fetched when the match moves on is never spoken late", async ({ page }) => {
  const wrong = complaints(page);
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  let waiting = 0;
  await page.route(/\/voices-[^/]*\.bin/, async (route) => { waiting += 1; await held; await route.continue(); });
  await start(page);
  await listen(page);
  const welcome = await page.getByTestId("ground-talk").locator("p[data-sequence]").getAttribute("data-sequence");
  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound: Muted" }).click();
  await expect.poll(() => waiting, { timeout: 20_000 }).toBeGreaterThan(0);
  await openMatchTab(page, "Ground");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(decision(page)).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await settled(page);
  release();
  // Time enough for the recordings to come and be played, if they were going to be.
  await page.waitForTimeout(3000);
  expect(await said(page)).not.toContain(welcome);
  expect(wrong).toEqual([]);
});
