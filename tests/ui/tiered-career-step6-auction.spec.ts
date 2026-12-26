import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { skipTheParty } from "./contract-warning-helpers.js";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md; owner items 49 to 55, 72 and 73): the auction room of a
 * three-tier career, played with the keyboard. A new world state V12 career's first season is played in Node with the
 * page's own runtime (in memory) and exported as V13; the page imports it, opens the auction room after the finished
 * season, turns the clock Off (item 72: the player is then in full control of each lot), bids and drops out with the
 * keyboard only, reloads in the middle of the auction and resumes at the same lot, then drops out of every lot left
 * and starts season 2. Every auction reply the career worker sends is checked for rating fields (item 54). The clock
 * running out is a drop-out: one lot is left to the 20-second clock and recorded as one.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

async function finishedSeasonExport(): Promise<Uint8Array> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "step6-auction-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "step6auctionui01",
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  let view = await runtime.create("team-17");
  while (!view.auction) view = await runtime.advance(() => undefined);
  return (await runtime.exportCareer(() => undefined)).bytes;
}

/** Keeps a copy of every auction room the career worker sends the page. */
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
  for (let i = 0; i < 60; i += 1) {
    if (await page.getByTestId(testId).evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Could not reach ${testId} with the keyboard`);
}

test("the auction room: keyboard play, the clock Off, a reload mid-auction, the clock running out as a drop-out, and season 2", async ({ page }) => {
  test.setTimeout(1_200_000);
  const bytes = await finishedSeasonExport();
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordRooms(page);
  await skipTheParty(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "step6.lcxxvi-world", mimeType: "application/zip", buffer: Buffer.from(bytes) });
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("The season ended on", { timeout: 240_000 });
  let open = await throughRenewals(page);
  await expect(open).toHaveText("Open the auction room");

  // Open the room with the keyboard.
  await open.focus();
  await page.keyboard.press("Enter");
  const room = page.getByTestId("tiered-auction-room");
  await expect(room).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("heading", { name: /^Auction room, season 2$/ })).toBeFocused({ timeout: 60_000 });
  const lot = page.getByTestId("tiered-auction-lot");
  await expect(lot).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-auction-clock")).toHaveValue("20");
  await expect(page.getByTestId("tiered-auction-scouted")).toContainText(/Your scouts: Batting \d+ to \d+/);
  await expect(page.getByTestId("tiered-auction-clubs").locator("tbody tr")).toHaveCount(24);

  // One lot left to the 20-second clock: it is recorded as a drop-out and the next decision comes up.
  const firstLot = ((await lot.getByRole("heading").textContent()) ?? "");
  await expect(page.getByTestId("tiered-auction-timer")).toContainText("seconds left");
  await expect(page.getByTestId("tiered-auction-announce")).toContainText("Time is up: you dropped out of that lot.", { timeout: 40_000 });
  await expect(page.getByTestId("tiered-auction-results")).toContainText(firstLot.replace(/^Lot \d+ of \d+: /, ""), { timeout: 30_000 });

  // The clock Off, chosen with the keyboard: the lot then waits for the player.
  await pressUntilFocused(page, "tiered-auction-clock");
  await page.getByTestId("tiered-auction-clock").selectOption("off");
  await expect(page.getByTestId("tiered-auction-timer")).toHaveText("Clock off: take your time.");
  const before = ((await lot.getByRole("heading").textContent()) ?? "");
  await page.waitForTimeout(3_000);
  expect(((await lot.getByRole("heading").textContent()) ?? "")).toBe(before);

  // Bid with the keyboard, then drop out with the keyboard.
  await pressUntilFocused(page, "tiered-auction-bid-button");
  // The bid moves the auction on: the user leads at a higher bid, is outbid, or wins the lot and the next one comes up.
  const lotText = ((await lot.textContent()) ?? "");
  await page.keyboard.press("Enter");
  await expect(lot).not.toHaveText(lotText, { timeout: 30_000 });
  const midLot = (await lot.isVisible()) ? ((await lot.getByRole("heading").textContent()) ?? "") : null;
  const midBid = midLot ? ((await page.getByTestId("tiered-auction-bid").textContent()) ?? "") : null;

  // Reload in the middle of the auction: the room resumes at the same lot and bid, with the clock still Off.
  await page.reload();
  open = await throughRenewals(page);
  await expect(open).toHaveText("Open the auction room", { timeout: 120_000 });
  await open.click();
  await expect(room).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-auction-clock")).toHaveValue("off");
  if (midLot) {
    await expect(lot.getByRole("heading")).toHaveText(midLot, { timeout: 60_000, useInnerText: false });
    await expect(page.getByTestId("tiered-auction-bid")).toHaveText(midBid!);
  }

  // Drop out of every lot left, with the keyboard, until the results.
  const summary = page.getByTestId("tiered-auction-summary");
  const text = (testId: string) => page.getByTestId(testId).textContent({ timeout: 1_000 }).then((t) => t ?? "", () => "");
  for (let i = 0; i < 400 && !(await summary.isVisible()); i += 1) {
    const drop = page.getByTestId("tiered-auction-drop");
    if (!(await drop.isVisible())) { await page.waitForTimeout(200); continue; }
    const where = `${await text("tiered-auction-lot")}`;
    await drop.focus();
    await page.keyboard.press(" ");
    await expect.poll(async () => (await summary.isVisible()) || (await text("tiered-auction-lot")) !== where, { timeout: 120_000 }).toBe(true);
  }
  await expect(summary).toBeVisible({ timeout: 240_000 });
  await expect(summary).toContainText(/\d+ sold and \d+ unsold/);

  const rooms = await page.evaluate(() => (window as unknown as { __lcxxviRooms: string[] }).__lcxxviRooms);
  expect(rooms.length).toBeGreaterThan(3);
  for (const raw of rooms) for (const key of RATING_KEYS) expect(raw.includes(`"${key}"`)).toBe(false);

  await page.getByTestId("tiered-auction-done").focus();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Season 2 (2028)", { timeout: 60_000 });
  await expect(status).toContainText("The season starts on Wed 1 March 2028.");
  await expect(page.getByTestId("tiered-advance")).toHaveText("Let the computer play your match");
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
