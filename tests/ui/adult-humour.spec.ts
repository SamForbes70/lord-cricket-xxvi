import { expect, test, type Page } from "@playwright/test";
import { playOnWithoutRenewing } from "./contract-warning-helpers.js";

// Owner request 23 (docs/pavilion/step13/ADULT_TUNING.md): the 18+ notice on first start, and the "Adult humour" switch.

const SIZES = [[1366, 768], [390, 844]] as const;
const fits = async (page: Page, height: number) => {
  for (const name of [/Quick match/, /Guided first match/]) {
    const box = (await page.getByRole("button", { name }).boundingBox())!;
    expect(box.y + box.height, `${name}`).toBeLessThanOrEqual(height);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
};

for (const [width, height] of SIZES) {
  test(`first start at ${width} by ${height} says 18+ once, above main buttons that stay on the first screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const heading = page.getByRole("heading", { name: "Adults only, 18+" });
    await expect(heading).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await fits(page, height);
    // It makes no claim to be a rating given by anybody.
    await expect(page.getByTestId("sound-question")).not.toContainText(/rated|rating|classif|R ?18|MA ?15/i);
    await page.getByRole("button", { name: "Keep sound off" }).focus();
    await page.keyboard.press("Enter");
    await expect(heading).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Quick match/ })).toBeFocused();
    await page.reload();
    await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("sound-question")).toHaveCount(0);
    await expect(heading).toHaveCount(0);
  });

  test(`someone who answered the sound question before gets the notice alone at ${width} by ${height}`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("lcxxvi-sound-asked", "1"));
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const notice = page.getByTestId("adult-notice");
    await expect(notice).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("sound-question")).toHaveCount(0);
    await fits(page, height);
    await notice.getByRole("button", { name: "Got it" }).focus();
    await page.keyboard.press("Enter");
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Quick match/ })).toBeFocused();
    await page.reload();
    await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
    await expect(notice).toHaveCount(0);
  });
}

test("Adult humour is on until it is switched off in Settings, by keyboard, and stays off", async ({ page }) => {
  await page.goto("/#settings");
  const box = page.getByRole("checkbox", { name: "Adult humour" });
  await expect(box).toBeChecked({ timeout: 30_000 });
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).not.toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem("lcxxvi-adult-humour"))).toBe("off");
  await page.reload();
  await expect(box).not.toBeChecked({ timeout: 30_000 });
});

test("the match report ends with a line of gossip, which goes with the switch and is the same when it comes back", async ({ page }) => {
  test.setTimeout(180_000);
  await playOnWithoutRenewing(page);
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  await page.getByRole("button", { name: "Simulate match" }).click();
  await expect(page.getByTestId("match-report")).toBeVisible({ timeout: 60_000 });
  const gossip = page.getByTestId("clubhouse-gossip");
  await expect(gossip).toContainText(/^Heard in the clubhouse bar: \S/);
  const said = await gossip.textContent();
  for (const on of [false, true]) {
    await page.getByRole("navigation", { name: "Career navigation" }).getByRole("button", { name: "Settings" }).click();
    await page.getByRole("checkbox", { name: "Adult humour" }).setChecked(on);
    await page.reload();
    await expect(page.getByTestId("match-report")).toBeVisible({ timeout: 30_000 });
    await expect(gossip).toHaveCount(on ? 1 : 0);
  }
  expect(await gossip.textContent()).toBe(said);
});
