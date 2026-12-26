import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { skipTheParty } from "./contract-warning-helpers.js";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * Stage 7E (docs/pavilion/step7/STAGE7E_AUCTION_DROPOUT.md; owner items 100 to 103): the auction room's drop-out
 * control, with the keyboard. A new world state V12 career's first season is played in Node with the page's own runtime
 * and exported; the page imports it and opens the auction room. The room shows the club's believed role rating for each
 * lot; a threshold of 55 drops out of the lots below it at once, without waiting for the clock, and says so; a reload in
 * the middle of the auction resets the threshold to Off (nothing is kept in the browser) while the decisions already
 * made stay; "Drop out of the rest" then drops out of every lot left. Every reply from the worker is checked for true
 * ratings and other clubs' beliefs (item 54).
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

async function finishedSeasonExport(): Promise<Uint8Array> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "stage7e-dropout-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "stage7edropout01",
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  let view = await runtime.create("team-17");
  while (!view.auction) view = await runtime.advance(() => undefined);
  return (await runtime.exportCareer(() => undefined)).bytes;
}

async function recordRooms(page: Page) {
  await page.addInitScript(() => {
    const kept: string[] = [];
    (window as unknown as { __lcxxviRooms: string[] }).__lcxxviRooms = kept;
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event: MessageEvent) => {
          const d = event.data as { room?: unknown } | null;
          if (d && typeof d === "object" && d.room !== undefined) kept.push(JSON.stringify(d.room));
        });
      }
    };
  });
}

/**
 * Stage 7F: a new career (world state V14) shows its renewal screen at the season end, before the auction room. The
 * renewals are confirmed with every player left to the computer (its usual rule, as before stage 7F), and the button
 * that opens the auction room is returned. After a reload the confirmed renewals are shown again with that button.
 */
async function throughRenewals(page: Page): Promise<Locator> {
  const advance = page.getByTestId("tiered-advance");
  await expect(advance).toHaveText("Review renewals", { timeout: 120_000 });
  await advance.click();
  const confirm = page.getByTestId("tiered-renewals-confirm");
  const go = page.getByTestId("tiered-renewals-auction");
  await expect(confirm.or(go)).toBeVisible({ timeout: 120_000 });
  if (await confirm.isVisible()) await confirm.click();
  await expect(go).toBeVisible({ timeout: 120_000 });
  return go;
}

const RATING_KEYS = ["believed", "ratings", "skills", "defence", "timing", "power", "rotation", "control", "movement", "variation", "ownRatings", "reserveK"];

async function pressUntilFocused(page: Page, testId: string) {
  for (let i = 0; i < 80; i += 1) {
    if (await page.getByTestId(testId).evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Could not reach ${testId} with the keyboard`);
}

test("the auction drop-out control: the believed rating, a threshold that drops out at once, a reload that resets it, and drop out of the rest", async ({ page }) => {
  test.setTimeout(1_200_000);
  const bytes = await finishedSeasonExport();
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordRooms(page);
  await skipTheParty(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "stage7e.lcxxvi-world", mimeType: "application/zip", buffer: Buffer.from(bytes) });
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("The season ended on", { timeout: 240_000 });
  let open = await throughRenewals(page);
  await expect(open).toHaveText("Open the auction room");
  await open.focus();
  await page.keyboard.press("Enter");
  const room = page.getByTestId("tiered-auction-room");
  await expect(room).toBeVisible({ timeout: 60_000 });
  const lot = page.getByTestId("tiered-auction-lot");
  await expect(lot).toBeVisible({ timeout: 60_000 });

  // The settings start Off; the club's believed role rating is shown for the lot.
  const threshold = page.getByTestId("tiered-auction-threshold");
  const rest = page.getByTestId("tiered-auction-rest");
  await expect(threshold).toHaveValue("off");
  await expect(rest).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("tiered-auction-estimate")).toHaveText(/^Your scouts' role rating: \d+(\. Your squad needs this player)?\.$/);
  await expect(page.getByRole("combobox", { name: "Drop out automatically below your scouts' rating" })).toBeVisible();

  // The longest clock (200 seconds), so a drop-out within seconds can only be automatic.
  await pressUntilFocused(page, "tiered-auction-clock");
  await page.getByTestId("tiered-auction-clock").selectOption("200");
  const results = page.getByTestId("tiered-auction-results").locator("li");
  const settledBefore = await results.count();

  // Threshold 55, chosen with the keyboard: every lot the club believes below 55 is dropped at once.
  await pressUntilFocused(page, "tiered-auction-threshold");
  await threshold.selectOption("55");
  const estimateOf = async () => Number(/rating: (\d+)/.exec((await page.getByTestId("tiered-auction-estimate").textContent({ timeout: 1_000 }).catch(() => "")) ?? "")?.[1] ?? NaN);
  const asked = async () => /^(19\d|200) seconds left$/.test((await page.getByTestId("tiered-auction-timer").textContent({ timeout: 1_000 }).catch(() => "")) ?? "");
  const autoText = "Dropped out automatically: below your threshold";
  // A lot the club believes 55 or better is still asked about: drop out of those by hand until the room drops one itself.
  for (let i = 0; i < 100 && !((await page.getByTestId("tiered-auction-results").textContent()) ?? "").includes(autoText); i += 1) {
    if ((await asked()) && (await estimateOf()) >= 55) {
      const where = (await lot.textContent()) ?? "";
      await page.getByTestId("tiered-auction-drop").click();
      await expect(lot).not.toHaveText(where, { timeout: 30_000 });
    } else await page.waitForTimeout(250);
  }
  await expect(page.getByTestId("tiered-auction-results")).toContainText(autoText, { timeout: 60_000 });
  const announce = page.getByTestId("tiered-auction-announce");
  // The room settles until it reaches a lot believed 55 or better, which it asks about. Stage 8A: a lot below 55 that
  // the squad needs is still asked about (item 102, never dropped automatically); with computer clubs' refusals in the
  // pool such a lot can come first, so it is dropped by hand.
  const needed = async () => ((await page.getByTestId("tiered-auction-estimate").textContent({ timeout: 1_000 }).catch(() => "")) ?? "").includes("Your squad needs this player");
  await expect.poll(async () => {
    if (!(await asked())) return false;
    if ((await estimateOf()) >= 55) return true;
    if (await needed()) {
      const where = (await lot.textContent()) ?? "";
      await page.getByTestId("tiered-auction-drop").click();
      await expect(lot).not.toHaveText(where, { timeout: 30_000 });
    }
    return false;
  }, { timeout: 120_000 }).toBe(true);
  expect(await results.count()).toBeGreaterThan(settledBefore);
  await expect(announce).not.toContainText("Time is up");
  const settledAtReload = await results.count();
  const lotAtReload = (await lot.getByRole("heading").textContent()) ?? "";

  // Reload: the threshold is back to Off and the decisions made stay (the same lot, the same lots settled).
  await page.reload();
  open = await throughRenewals(page);
  await expect(open).toHaveText("Open the auction room", { timeout: 120_000 });
  await open.click();
  await expect(lot).toBeVisible({ timeout: 60_000 });
  await expect(lot.getByRole("heading")).toHaveText(lotAtReload, { timeout: 60_000 });
  await expect(threshold).toHaveValue("off");
  await expect(rest).toHaveAttribute("aria-pressed", "false");
  await expect(results).toHaveCount(settledAtReload);
  const stored = await page.evaluate(() => Object.keys(localStorage).join(" "));
  expect(stored).not.toMatch(/threshold|dropout|rest/i);

  // Drop out of the rest, with the keyboard: every lot left is dropped and the results come up.
  await page.getByTestId("tiered-auction-clock").selectOption("off");
  await pressUntilFocused(page, "tiered-auction-rest");
  await page.keyboard.press("Enter");
  const summary = page.getByTestId("tiered-auction-summary");
  await expect(summary).toBeVisible({ timeout: 600_000 });
  await expect(page.getByTestId("tiered-auction-results")).toContainText("Dropped out automatically: you chose to drop out of the rest");
  await expect(summary).toContainText(/\d+ sold and \d+ unsold/);

  const rooms = await page.evaluate(() => (window as unknown as { __lcxxviRooms: string[] }).__lcxxviRooms);
  expect(rooms.length).toBeGreaterThan(3);
  for (const raw of rooms) for (const key of RATING_KEYS) expect(raw.includes(`"${key}"`)).toBe(false);

  await page.getByTestId("tiered-auction-done").focus();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Season 2 (2028)", { timeout: 60_000 });
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
