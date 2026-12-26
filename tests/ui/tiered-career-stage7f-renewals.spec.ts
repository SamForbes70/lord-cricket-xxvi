import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { skipTheParty } from "./contract-warning-helpers.js";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { tieredRenewalRefuses, tieredRenewalRefusesV3 } from "@lcxxvi/simulation/tiered";
import { createTieredRuntime, type RenewalsView } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * Stage 7F (docs/pavilion/step7/STAGE7F_RENEWALS.md; owner items 107 to 112): the renewal screen of a three-tier
 * career, through to the auction room. A new world state V14 career's first season is played in Node with the page's
 * own runtime and exported; the page imports it. At the season end the home screen offers "Review renewals": the
 * screen lists the club's expiring players (exact ratings, age, role, wages, preferred term, last season's figures and
 * the computer's suggestion). The user keeps three players for 1, 2 and 3 seasons and lets one go; the choices survive
 * a reload; a keep past the 90% ceiling is refused with the reason when the club's asks allow one; the confirmation
 * shows who refused (the seeded 10%); the auction room opens, the user drops out of every lot, and season 2 starts
 * with the kept players who did not refuse in the squad and the others gone. Every reply from the worker is checked
 * for true ratings and for players outside the club.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const NEW_ID = "stage7frenewal01";

async function finishedSeason(): Promise<{ bytes: Uint8Array; renewals: RenewalsView; squad: string[] }> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "stage7f-renewals-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => NEW_ID,
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  let view = await runtime.create("team-17");
  while (!view.renewals) view = await runtime.advance(() => undefined);
  // The screen as the runtime builds it (nothing is saved by looking), for the page's to be checked against.
  const { renewals } = await runtime.renewals(null);
  return { bytes: (await runtime.exportCareer(() => undefined)).bytes, renewals, squad: view.squad.map((s) => s.playerId) };
}

/** Keeps a copy of every renewal screen and auction room the career worker sends the page. */
async function recordReplies(page: Page) {
  await page.addInitScript(() => {
    const kept: string[] = [];
    (window as unknown as { __lcxxviReplies: string[] }).__lcxxviReplies = kept;
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event: MessageEvent) => {
          const d = event.data as { renewals?: unknown; room?: unknown } | null;
          if (d && typeof d === "object" && (d.renewals !== undefined || d.room !== undefined)) kept.push(JSON.stringify(d.renewals ?? d.room));
        });
      }
    };
  });
}

// The renewal screen's `ratings` is the club's own players' exact ratings as one line of text; every other key here would be a leak.
const RATING_KEYS = ["believed", "skills", "defence", "timing", "power", "rotation", "control", "movement", "variation", "ownRatings", "reserveK", "refuses", "birthDate"];

async function pressUntilFocused(page: Page, testId: string) {
  for (let i = 0; i < 200; i += 1) {
    if (await page.getByTestId(testId).evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Could not reach ${testId} with the keyboard`);
}

test("the renewal screen: keep for 1, 2 and 3 seasons, let go, a reload, the ceiling, the refusals, then the auction room and season 2", async ({ page }) => {
  test.setTimeout(1_500_000);
  const { bytes, renewals: expected, squad } = await finishedSeason();
  const players = expected.players;
  expect(players.length).toBeGreaterThanOrEqual(4);
  expect(expected.confirmed).toBe(false);
  // Three keeps and one let-go that fit the ceiling: the cheapest asks first.
  const byAsk = [...players].sort((a, b) => a.askingWageK - b.askingWageK || (a.playerId < b.playerId ? -1 : 1));
  const keeps = byAsk.slice(0, 3);
  const gone = byAsk[3]!;
  expect(expected.committedK + keeps.reduce((s, p) => s + p.askingWageK, 0)).toBeLessThanOrEqual(expected.ceilingK);
  // Stage 8A: a new career has morale, so each kept player refuses by his own chance (item 133), not the flat 10%.
  // Stage 8B: a new career is world state V17, whose renewals draw with the refusal V3 key (item 155).
  const refuses = new Set(keeps.filter((p) => (p.morale ? tieredRenewalRefusesV3(`lcxxvi-tiered-${NEW_ID}`, 2, p.playerId, p.morale.refusalPercent)
    : tieredRenewalRefuses(`lcxxvi-tiered-${NEW_ID}`, 2, p.playerId))).map((p) => p.playerId));

  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordReplies(page);
  await skipTheParty(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "stage7f.lcxxvi-world", mimeType: "application/zip", buffer: Buffer.from(bytes) });
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("The season ended on", { timeout: 240_000 });
  const advance = page.getByTestId("tiered-advance");
  await expect(advance).toHaveText("Review renewals");
  // Home counts the season just finished and says what the button leads to.
  const seasonPanel = page.getByRole("region", { name: "Season 1", exact: true });
  await expect(seasonPanel).toContainText("Finished seasons: 1.");
  await expect(seasonPanel).toContainText("The season is over. Next come the renewals");
  await expect(seasonPanel).not.toContainText("next match day");

  // Open the screen with the keyboard: the club's expiring players, with what item 109 asks for.
  await advance.focus();
  await page.keyboard.press("Enter");
  const screen = page.getByTestId("tiered-renewals");
  await expect(screen).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("heading", { name: /^Renewals, season 2 \(2028\)$/ })).toBeFocused({ timeout: 60_000 });
  const rows = page.getByTestId("tiered-renewals-row");
  await expect(rows).toHaveCount(players.length, { timeout: 120_000 });
  const first = players[0]!;
  await expect(rows.first()).toContainText(first.name);
  await expect(rows.first()).toContainText(first.ratings);
  await expect(rows.first()).toContainText(`${first.matches} matches, ${first.runs} runs, ${first.wickets} wickets`);
  await expect(rows.first()).toContainText(`$${first.askingWageK.toLocaleString("en-AU")}k`);
  await expect(rows.first()).toContainText(first.suggestedKeep ? "Keep" : "Let go");
  const limits = page.getByTestId("tiered-renewals-limits");
  await expect(limits).toContainText(`Squad under contract: ${expected.squadCount} of 22.`);

  // Keep three for 1, 2 and 3 seasons and let one go; each choice is saved at once.
  const choice = (id: string) => page.getByTestId(`tiered-renewals-choice-${id}`);
  // A choice disables the selects until the worker has saved it (React applies the change event's state at once).
  const pick = async (id: string, value: string) => {
    await expect(choice(id)).toBeEnabled({ timeout: 60_000 });
    await choice(id).selectOption(value);
    await expect(choice(id)).toBeEnabled({ timeout: 60_000 });
  };
  for (const [i, p] of keeps.entries()) await pick(p.playerId, String(i + 1));
  await pick(gone.playerId, "0");
  await expect(limits).toContainText(`Squad under contract: ${expected.squadCount + 3} of 22.`, { timeout: 60_000 });

  // A keep past the 90% ceiling is refused, with the reason, and nothing changes (when the club's asks allow one).
  const rest = byAsk.slice(4);
  let wages = expected.committedK + keeps.reduce((s, p) => s + p.askingWageK, 0);
  const over = rest.find((p) => (wages += p.askingWageK) > expected.ceilingK);
  if (over) {
    for (const p of rest) {
      await pick(p.playerId, "1");
      if (p === over) break;
    }
    await expect(page.getByTestId("tiered-renewals-problem")).toContainText("over the 90% ceiling");
    await expect(choice(over.playerId)).toHaveValue("");
    for (const p of rest) {
      if (p === over) break;
      await pick(p.playerId, "");
    }
  }

  // Reload: the choices are kept.
  await page.reload();
  await expect(advance).toHaveText("Review renewals", { timeout: 120_000 });
  await advance.click();
  await expect(rows).toHaveCount(players.length, { timeout: 120_000 });
  for (const [i, p] of keeps.entries()) await expect(choice(p.playerId)).toHaveValue(String(i + 1), { timeout: 60_000 });
  await expect(choice(gone.playerId)).toHaveValue("0");

  // Confirm with the keyboard: the refusals are shown, and the choices are final.
  await pressUntilFocused(page, "tiered-renewals-confirm");
  await page.keyboard.press("Enter");
  const done = page.getByTestId("tiered-renewals-done");
  await expect(done).toBeVisible({ timeout: 120_000 });
  const refusals = page.getByTestId("tiered-renewals-refusals");
  if (refuses.size === 0) await expect(refusals).toHaveText("Nobody refused.");
  else for (const p of keeps.filter((k) => refuses.has(k.playerId))) await expect(refusals).toContainText(p.name);
  await expect(page.getByTestId(`tiered-renewals-choice-${keeps[0]!.playerId}`)).toHaveCount(0);
  for (const [i, p] of keeps.entries()) {
    await expect(rows.filter({ has: page.getByRole("rowheader", { name: p.name, exact: true }) })).toContainText(refuses.has(p.playerId) ? "Refused your offer" : `Kept for ${i + 1} season`);
  }
  await expect(rows.filter({ has: page.getByRole("rowheader", { name: gone.name, exact: true }) })).toContainText("Let go: into the auction");

  // The auction room opens after them.
  await pressUntilFocused(page, "tiered-renewals-auction");
  await page.keyboard.press("Enter");
  const room = page.getByTestId("tiered-auction-room");
  await expect(room).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("heading", { name: /^Auction room, season 2$/ })).toBeFocused({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-auction-lot")).toBeVisible({ timeout: 120_000 });
  await page.getByTestId("tiered-auction-clock").selectOption("off");
  await pressUntilFocused(page, "tiered-auction-rest");
  await page.keyboard.press("Enter");
  const summary = page.getByTestId("tiered-auction-summary");
  await expect(summary).toBeVisible({ timeout: 600_000 });
  // The player let go was a lot.
  await expect(page.getByTestId("tiered-auction-results")).toContainText(gone.name);

  const replies = await page.evaluate(() => (window as unknown as { __lcxxviReplies: string[] }).__lcxxviReplies);
  const screens = replies.map((raw) => JSON.parse(raw) as Partial<RenewalsView>).filter((r) => Array.isArray(r.players));
  // Since the reload: the screen as it stood and after the confirmation (the replies before it went with the page).
  expect(screens.length).toBeGreaterThanOrEqual(2);
  for (const raw of replies) for (const key of RATING_KEYS) expect(raw.includes(`"${key}"`)).toBe(false);
  const own = new Set(squad);
  for (const s of screens) {
    expect(s.players!.map((p) => p.playerId)).toEqual(players.map((p) => p.playerId));
    expect(s.players!.every((p) => own.has(p.playerId) && typeof p.ratings === "string")).toBe(true);
  }

  await page.getByTestId("tiered-auction-done").focus();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Season 2 (2028)", { timeout: 120_000 });
  await expect(advance).toHaveText("Let the computer play your match");
  for (const p of keeps) await expect(page.getByTestId(`tiered-squad-${p.playerId}`)).toHaveCount(refuses.has(p.playerId) ? 0 : 1);
  await expect(page.getByTestId(`tiered-squad-${gone.playerId}`)).toHaveCount(0);
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
