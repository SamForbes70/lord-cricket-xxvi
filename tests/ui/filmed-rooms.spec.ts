import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { streakerBall } from "../../apps/web/src/scenes/moments.js";
import { skipTheParty } from "./contract-warning-helpers.js";
import { dryStart } from "./tiered-career-helpers.js";

/**
 * The scenes that sit beside controls (apps/web/src/scenes/): the auction room and the press interview, and the runner
 * who interrupts about one match in 27. The controls must work while a scene plays, the auction clock must not wait for
 * one, and nothing may move or take the keyboard.
 */
test.use({ serviceWorkers: "block" });
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const canvas = (page: Page) => page.getByTestId("scene-canvas");
const skip = (page: Page) => page.getByTestId("scene-skip");
const picture = (page: Page) => canvas(page).evaluate((c: HTMLCanvasElement) => c.toDataURL("image/jpeg", 0.4));
const seconds = async (page: Page) => Number(/^(\d+) seconds left/.exec((await page.getByTestId("tiered-auction-timer").textContent()) ?? "")?.[1] ?? NaN);

let kept: Promise<Buffer> | null = null;
/** A finished first season, played in Node with the page's own runtime. */
const finishedSeason = () => (kept ??= (async () => {
  let clock = 1_000;
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")), nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "filmed-rooms-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "filmedroomsui001", turn: () => new Promise<void>((resolve) => { setTimeout(resolve, 0); }),
  });
  let view = await runtime.create("team-17");
  while (!view.auction) view = await runtime.advance(() => undefined);
  return Buffer.from((await runtime.exportCareer(() => undefined)).bytes);
})());

async function toTheAuction(page: Page) {
  const bytes = await finishedSeason();
  await skipTheParty(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "rooms.lcxxvi-world", mimeType: "application/zip", buffer: bytes });
  await expect(page.getByTestId("tiered-status")).toContainText("The season ended on", { timeout: 240_000 });
  await page.getByTestId("tiered-advance").click();
  await page.getByTestId("tiered-renewals-confirm").click({ timeout: 120_000 });
  await page.getByTestId("tiered-renewals-auction").click({ timeout: 120_000 });
  await expect(page.getByTestId("tiered-auction-lot")).toBeVisible({ timeout: 60_000 });
}

test("the auction scene plays beside the lot while the clock runs, the buttons work and the keyboard stays put", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await toTheAuction(page);
  await expect(page.getByRole("heading", { name: /^Auction room, season 2$/ })).toBeFocused();
  const bid = page.getByTestId("tiered-auction-bid-button"), drop = page.getByTestId("tiered-auction-drop"), place = await bid.boundingBox();
  await expect(canvas(page)).toHaveAttribute("data-playing", "true", { timeout: 15_000 });
  // The clock counts down through the scene, and the picture moves.
  const from = await seconds(page), one = await picture(page);
  await expect.poll(() => picture(page)).not.toBe(one);
  await expect.poll(() => seconds(page), { timeout: 6_000 }).toBeLessThanOrEqual(from - 2);
  await expect(canvas(page)).toHaveAttribute("data-playing", "true");
  await page.screenshot({ path: info.outputPath("auction.png"), fullPage: true });
  await expect(page.getByRole("heading", { name: /^Auction room, season 2$/ })).toBeFocused();
  const now = await bid.boundingBox();
  expect(now!.x).toBeCloseTo(place!.x, 0);
  expect(now!.width).toBeCloseTo(place!.width, 0);
  expect((await page.getByTestId("scene").getAttribute("aria-label"))).toMatch(/^The auction room\. Lot \d+ of \d+: /);

  // A bid with the keyboard in the middle of the scene goes in at once.
  const lot = page.getByTestId("tiered-auction-lot"), text = (await lot.textContent()) ?? "";
  await bid.focus();
  await page.keyboard.press("Enter");
  await expect(lot).not.toHaveText(text, { timeout: 30_000 });
  await expect(canvas(page)).toHaveAttribute("data-playing", "true", { timeout: 15_000 });

  // Skip leaves the still picture and a way to watch; Escape does the same.
  await page.getByTestId("tiered-auction-clock").selectOption("off");
  await skip(page).click();
  await expect(canvas(page)).toHaveAttribute("data-playing", "false");
  await expect(skip(page)).toHaveText("Watch");
  await skip(page).click();
  await expect(canvas(page)).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("Escape");
  await expect(canvas(page)).toHaveAttribute("data-playing", "false");
  await expect(page.getByTestId("tiered-auction-room")).toBeVisible();

  // Dropping out goes on to another lot, or to a new bid in it, and the picture follows.
  const label = await page.getByTestId("scene").getAttribute("aria-label");
  await drop.click();
  await expect(page.getByTestId("scene")).not.toHaveAttribute("aria-label", label!, { timeout: 30_000 });

  // Reduced motion: a still picture and nothing to press.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(skip(page)).toHaveCount(0);
  await expect(canvas(page)).toHaveAttribute("data-ready", "true");
  await page.waitForTimeout(800);
  const still = await picture(page);
  await page.waitForTimeout(600);
  expect(await picture(page)).toBe(still);

  // On a phone the picture sits under the buttons and nothing is wider than the screen.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect((await canvas(page).boundingBox())!.y).toBeGreaterThan((await bid.boundingBox())!.y);
  await canvas(page).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("auction-phone.png") });
  expect(errors).toEqual([]);
});

test("with filmed scenes off the auction room is as it was", async ({ page }) => {
  test.setTimeout(600_000);
  await page.addInitScript(() => localStorage.setItem("lcxxvi-scenes", "off"));
  const asked: string[] = [];
  page.on("request", (r) => { if (/AuctionFloor|ScenePlayer/.test(r.url())) asked.push(r.url()); });
  await toTheAuction(page);
  await page.getByTestId("tiered-auction-drop").click();
  await expect(page.getByTestId("tiered-auction-results")).toContainText(/Unsold| for /, { timeout: 30_000 });
  await expect(canvas(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("the press interview plays beside the questions, and again with the answers", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await skipTheParty(page);
  await dryStart(page);
  await page.goto("/#tiered-career");
  await page.getByTestId("tiered-club-team-17").click({ timeout: 60_000 });
  const status = page.getByTestId("tiered-status"), save = page.getByTestId("tiered-press-save");
  await expect(status).toBeVisible({ timeout: 60_000 });
  for (let n = 0; n < 12 && !(await save.isVisible()); n += 1) {
    const before = await status.textContent();
    await page.getByTestId("tiered-advance").click({ timeout: 60_000 });
    await expect(status).not.toHaveText(before ?? "", { timeout: 60_000 });
  }
  await expect(save).toBeVisible();
  await canvas(page).scrollIntoViewIfNeeded();
  await expect(canvas(page)).toHaveAttribute("data-playing", "true", { timeout: 15_000 });
  await page.screenshot({ path: info.outputPath("press.png") });
  // The questions are answered while the interview plays.
  const groups = await page.locator("[data-testid^='tiered-press-q'][data-testid$='-a0']").count();
  expect(groups).toBeGreaterThan(0);
  for (let i = 0; i < groups; i += 1) await page.getByTestId(`tiered-press-q${i}-a0`).check();
  await expect(page.getByTestId("tiered-press-q0-a0")).toBeChecked();
  await save.click();
  await expect(page.getByTestId("tiered-press-answers")).toBeVisible({ timeout: 120_000 });
  await expect(canvas(page)).toHaveAttribute("data-shot", /^answer/, { timeout: 15_000 });
  await skip(page).click();
  await expect(skip(page)).toHaveText("Watch");
  // Back on the page later, the picture is still and does not start by itself.
  await page.getByTestId("tiered-nav-squad").click();
  await expect(canvas(page)).toHaveCount(0);
  await page.getByTestId("tiered-nav-home").click();
  await canvas(page).scrollIntoViewIfNeeded();
  await expect(canvas(page)).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await expect(skip(page)).toHaveText("Watch");
  expect(errors).toEqual([]);
});

/** Starts an exhibition match with this name. Its results are random as usual: only the name is given. */
async function matchNamed(page: Page, token: string) {
  await page.route(/\/assets\/match\.worker[^/]*\.js$/, async (route) => {
    const response = await route.fetch();
    const patch = `\n;{const real=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=(a)=>{if(a instanceof Uint8Array&&a.length===12){a.set(${JSON.stringify(token)}.match(/../g).map((x)=>parseInt(x,16)));return a;}return real(a);};}\n`;
    await route.fulfill({ response, body: `${await response.text()}${patch}` });
  });
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await page.getByRole("button", { name: "Call heads" }).click();
  await page.getByRole("button", { name: "Bat first" }).click();
}
/** Bowls ball by ball until the runner comes on, or for so many balls. */
async function bowl(page: Page, most: number): Promise<boolean> {
  const decision = page.locator("#decision"), next = decision.getByRole("button", { name: "Next delivery", exact: true }), said = page.getByTestId("match-announcer"), runner = page.getByRole("region", { name: RUNNER });
  for (let balls = 0, step = 0; balls < most && step < most * 5; step += 1) {
    if (await runner.isVisible()) return true;
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    if (!(await next.isEnabled().catch(() => false))) { await decision.locator("button:not([disabled])").first().click(); continue; }
    const before = await said.textContent();
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(said).not.toHaveText(before ?? "", { timeout: 30_000 });
    balls += 1;
    if (balls >= 13 && await runner.waitFor({ state: "visible", timeout: 6_000 }).then(() => true, () => false)) return true;
  }
  return false;
}
const RUNNER = /barrel/i;
/** Names found by trying them in order: the runner comes on after ball 14 of the first match and never in the second. */
const WITH = "57ea00000000000000000087", WITHOUT = "57ea00000000000000000000";

test("the runner stops play once, is skipped at once and changes nothing", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  expect(streakerBall(`match-${WITH}`)).toBe(14);
  await matchNamed(page, WITH);
  expect(await bowl(page, 20)).toBe(true);
  const revision = await page.locator("#decision").getAttribute("data-revision");
  await expect(canvas(page)).toHaveAttribute("data-shot", "leap", { timeout: 30_000 });
  await page.screenshot({ path: info.outputPath("runner.png") });
  expect(await page.getByTestId("scene-words").locator("li").count()).toBe(5);
  await expect(skip(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("scene")).toHaveCount(0);
  expect(await page.locator("#decision").getAttribute("data-revision")).toBe(revision);
  await expect(page.locator("#decision :focus")).toHaveCount(1);
  // Once in a match.
  expect(await bowl(page, 3)).toBe(false);
  expect(errors).toEqual([]);
});

test("most matches have no runner", async ({ page }) => {
  test.setTimeout(600_000);
  expect(streakerBall(`match-${WITHOUT}`)).toBeNull();
  await matchNamed(page, WITHOUT);
  expect(await bowl(page, 16)).toBe(false);
});
