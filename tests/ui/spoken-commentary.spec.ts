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
