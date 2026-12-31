import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Player } from "@lcxxvi/contracts";
import { trueScoutedRatings } from "@lcxxvi/simulation/tiered";
import { dryStart } from "./tiered-career-helpers.js";
import { acceptReviews, untilExplained } from "../helpers/accept-reviews.js";
import { inEveryMatchTab, openMatchTab } from "../helpers/match-tabs.js";
import { v27Leaks } from "../helpers/v27-secrets.js";
import { expectBowlerKept, savedMoment, watchedViews, watchViews } from "../helpers/v27-watch.js";

/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md, owner item 65): in a three-tier career the
 * match screen and the replay viewer stop showing the true ratings of the other club's players. A tier 3 club plays
 * round 1 on the match screen. On a ball's "Why?" the other club's player shows the club's scouted ranges in place of
 * ratings; every message the match worker and the career worker send the page is checked for the other club's ratings
 * (batter choices, styles, inspections, the finished session); and the page (text, titles, aria labels and every other
 * attribute) never holds the other eleven's true ratings as the career writes them. The replay of the same match does
 * the same. Stage 7B: the page's launch no longer carries the roster pack; the test reads the true ratings from the
 * match's own save in IndexedDB (test side only; the page never reads that record).
 *
 * World state V27 (ADR 054): while the match is played a ball the other side bowled is not explained at all, because the
 * explanation holds their effort and exact tiredness. The page says so. A ball the player's own bowler bowled is explained,
 * with their batter as scouted. Once the match is over, and in the replay, every ball is. Every view is also searched for
 * the other side's tiredness, effort, speeds and orders, and for a moment before it happens (tests/helpers/v27-secrets.ts).
 */

/** Keeps, in the page, a copy of the parts of every worker message that could carry a rating. */
async function recordWorkerMessages(page: Page) {
  await page.addInitScript(() => {
    const kept: string[] = [];
    (window as unknown as { __lcxxviWorkerMessages: string[] }).__lcxxviWorkerMessages = kept;
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event: MessageEvent) => {
          const d = event.data as Record<string, unknown> | null;
          if (!d || typeof d !== "object") return;
          const view = d.view as { candidates?: unknown; playingStyles?: unknown; matchup?: unknown; studies?: unknown } | undefined;
          const result = d.careerResult as Record<string, unknown> | undefined;
          const part = {
            ...(d.deliveryInspection ? { phase: (d.view as { phase?: string } | undefined)?.phase } : {}),
            candidates: view?.candidates, playingStyles: view?.playingStyles, matchup: view?.matchup, studies: view?.studies, deliveryInspection: d.deliveryInspection, inspection: d.inspection,
            careerResultKeys: result ? Object.keys(result) : undefined,
          };
          if (Object.values(part).some((v) => v !== undefined)) kept.push(JSON.stringify(part));
        });
      }
    };
  });
}

type Kept = { phase?: string; studies?: Record<string, { ratings?: unknown; sectors?: unknown; style?: unknown }>; matchup?: { playerId: string; ratings?: unknown } | null; candidates?: { id: string; batting?: unknown; why?: unknown; card?: { ratings?: unknown; style?: unknown } }[]; playingStyles?: Record<string, unknown>; deliveryInspection?: Inspection; inspection?: Inspection; careerResultKeys?: string[] };
type Inspection = { status: string; factors?: Record<string, Record<string, unknown>> };
const RATING_KEYS = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin", "control", "movement", "variation", "effectiveMovementBp", "keeping"];

function leaksIn(messages: readonly string[], hidden: ReadonlySet<string>): string[] {
  const leaks: string[] = [];
  for (const raw of messages) {
    const m = JSON.parse(raw) as Kept;
    for (const c of m.candidates ?? []) if (hidden.has(c.id) && c.batting !== undefined) leaks.push(`candidate ${c.id}`);
    // The cards of the owner's playability brief, task 3: no ratings, batting style or reason of the other club's.
    for (const c of m.candidates ?? []) if (hidden.has(c.id) && (c.why !== undefined || c.card?.ratings !== undefined || c.card?.style !== undefined)) leaks.push(`card ${c.id}`);
    if (m.matchup && hidden.has(m.matchup.playerId) && m.matchup.ratings !== undefined) leaks.push(`matchup ${m.matchup.playerId}`);
    // The cards of the players in the middle: no ratings, favourite scoring areas or batting style of the other club's.
    for (const [id, one] of Object.entries(m.studies ?? {})) if (hidden.has(id) && (one.ratings !== undefined || one.sectors !== undefined || one.style !== undefined)) leaks.push(`study ${id}`);
    for (const id of Object.keys(m.playingStyles ?? {})) if (hidden.has(id)) leaks.push(`style ${id}`);
    if (m.careerResultKeys?.includes("completedSession")) leaks.push("completedSession");
    for (const inspection of [m.deliveryInspection, m.inspection]) {
      const f = inspection?.status === "VERIFIED" ? inspection.factors! : null;
      if (!f) continue;
      // World state V27: how hard their bowlers bowl and how tired they are is told only once the match is over.
      if (inspection === m.deliveryInspection && m.phase !== "COMPLETE" && hidden.has(String(f.bowler!.playerId))) leaks.push(`explained in the match: ball of ${String(f.bowler!.playerId)}`);
      if (hidden.has(String(f.batter!.playerId))) leaks.push(...RATING_KEYS.filter((k) => k in f.batter!).map((k) => `batter ${k}`));
      if (hidden.has(String(f.bowler!.playerId))) leaks.push(...RATING_KEYS.filter((k) => k in f.bowler! || k in f.conditions!).map((k) => `bowler ${k}`));
      if (hidden.has(String(f.field!.keeperId))) leaks.push(...RATING_KEYS.filter((k) => k in f.field!).map((k) => `keeper ${k}`));
    }
  }
  return leaks;
}

/** Test side only: the roster pack the match worker saved with the match (IndexedDB `worldPacks`, by its hash). */
function savedRosterPack(page: Page, sha256: string): Promise<{ world: { players: Player[] } }> {
  return page.evaluate((key) => new Promise((resolve, reject) => {
    const open = indexedDB.open("lord-cricket-xxvi");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const get = open.result.transaction("worldPacks", "readonly").objectStore("worldPacks").get(key);
      get.onerror = () => reject(get.error);
      get.onsuccess = () => { open.result.close(); resolve(JSON.parse((get.result as { payload: string }).payload)); };
    };
  }), sha256);
}

/** Every piece of text and every attribute value in the page, one string. */
const pageWords = (page: Page) => page.evaluate(() => {
  const out: string[] = [document.body.innerText];
  document.querySelectorAll("*").forEach((el) => { for (let i = 0; i < el.attributes.length; i += 1) out.push(el.attributes[i]!.value); });
  return out.join("\n");
});

/** The same for a match, one tab after another: a closed tab's words are not in the page's visible text. */
async function matchWords(page: Page): Promise<string> {
  const out: string[] = [];
  await inEveryMatchTab(page, async () => { out.push(await pageWords(page)); });
  return out.join("\n");
}

async function expectScoutedInspector(page: Page) {
  const dialog = page.getByTestId("delivery-inspector");
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId("inspector-ball").or(page.getByTestId("inspector-unavailable"))).toBeVisible({ timeout: 60_000 });
  const factors = dialog.getByTestId("inspector-factors");
  await expect(factors).toContainText("Scouted:");
  // Every ball has a player of the other club as the batter or the bowler: never both sides' ratings.
  const defence = await factors.getByText("Defence", { exact: true }).count();
  const control = await factors.getByText("Control", { exact: true }).count();
  expect(defence + control).toBe(1);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** The words for a ball the other side bowled, while the match is still being played. */
const HELD_BACK = "How hard the other side's bowlers bowl, and how tired they are, stays with their captain. You can look at this ball when the match is over.";
const APPEAL = "There was a close appeal and nobody reviewed it, so what the cameras saw is not shown.";
async function expectHeldBack(page: Page) {
  const dialog = page.getByTestId("delivery-inspector");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId("inspector-unavailable")).toHaveText(HELD_BACK, { timeout: 60_000 });
  await expect(dialog.getByTestId("inspector-factors")).toHaveCount(0);
  await expect(dialog.getByTestId("inspector-ball")).toHaveCount(0);
  await expect(dialog).not.toContainText(/Scouted:|Fatigue|effort/);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** Asks "Why?" of these balls in turn until one is explained, and holds it to the scouted view. A ball with a close appeal nobody reviewed says only that. */
async function expectScoutedBall(page: Page, why: Locator) {
  const dialog = page.getByTestId("delivery-inspector"), balls = Math.min(await why.count(), 12);
  for (let n = 0; n < balls; n += 1) {
    await why.nth(n).click();
    const unavailable = dialog.getByTestId("inspector-unavailable");
    await expect(dialog.getByTestId("inspector-ball").or(unavailable)).toBeVisible({ timeout: 60_000 });
    if ((await unavailable.count()) === 0) return expectScoutedInspector(page);
    await expect(unavailable).toHaveText(APPEAL);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  throw new Error("No ball was explained.");
}

async function playToEnd(page: Page) {
  const decision = page.locator("#decision");
  for (let steps = 0; ; steps++) {
    expect(steps).toBeLessThan(400);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") return;
    const revision = await decision.getAttribute("data-revision");
    const target = phase === "TOSS" ? decision.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? decision.getByRole("button", { name: "Bat first" })
      : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? decision.locator("button[data-candidate]:enabled").first()
      : decision.getByRole("button", { name: "Finish match", exact: true });
    if ((await target.count()) > 0 && (await target.isEnabled())) await target.click();
    else await expect.poll(async () => decision.getAttribute("data-revision"), { timeout: 60_000 }).not.toBe(revision);
  }
}

/** Plays the first innings out, and on to the second's first ball. */
async function toSecondInnings(page: Page) {
  const decision = page.locator("#decision");
  for (let steps = 0; ; steps++) {
    expect(steps).toBeLessThan(200);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase"), second = (await watchedViews(page)).at(-1)!.innings.length === 2;
    if (second && phase === "READY") return;
    const revision = await decision.getAttribute("data-revision");
    const target = phase === "READY" ? decision.getByRole("button", { name: "Finish innings", exact: true }) : decision.locator("button[data-candidate]:enabled").first();
    if ((await target.count()) > 0 && (await target.isEnabled())) await target.click();
    else await expect.poll(async () => decision.getAttribute("data-revision"), { timeout: 60_000 }).not.toBe(revision);
  }
}

async function bowl(page: Page, balls: number) {
  const decision = page.locator("#decision");
  for (let ball = 0; ball < balls; ball += 1) {
    for (let n = 0; n < 30; n += 1) {
      await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
      if (await decision.getByRole("button", { name: "Next delivery", exact: true }).isEnabled().catch(() => false)) break;
      const phase = await decision.getAttribute("data-phase");
      const target = phase === "TOSS" ? decision.getByRole("button", { name: "Call heads" })
        : phase === "AWAITING_INNINGS" ? decision.getByRole("button", { name: "Bat first" })
        : decision.locator("button:not([disabled])").first();
      const revision = await decision.getAttribute("data-revision");
      if ((await target.count()) > 0 && (await target.isEnabled())) await target.click();
      else await expect.poll(async () => decision.getAttribute("data-revision"), { timeout: 60_000 }).not.toBe(revision);
    }
    await decision.getByRole("button", { name: "Next delivery", exact: true }).click();
  }
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
}

// Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

test("the match screen and the replay show the other club's players as scouted ranges, never their true ratings", async ({ page }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordWorkerMessages(page);
  await watchViews(page);
  await acceptReviews(page);
  await dryStart(page);
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await club.click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
  await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.");
  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });

  // The other eleven, and how the career would write their true ratings (test side only: read from the match's save).
  const launch = await page.evaluate(() => JSON.parse(sessionStorage.getItem("lcxxvi-career-match-launch")!)) as {
    launchVersion: string; managedTeamId: string; selections: { teamId: string; playerIds: string[] }[]; rosterPackSha256: string; matchGameId: string;
  };
  expect(launch.launchVersion).toBe("LC_CAREER_USER_MATCH_LAUNCH_V9_TIERED_REVIEWS_PAGE");
  expect(launch.managedTeamId).toBe("team-17");
  const { planned } = await savedMoment(page, launch.matchGameId);
  const hidden = new Set(launch.selections.filter((s) => s.teamId !== launch.managedTeamId).flatMap((s) => s.playerIds));
  expect(hidden.size).toBe(11);
  const rosterPack = await savedRosterPack(page, launch.rosterPackSha256);
  const truths = rosterPack.world.players.filter((p) => hidden.has(p.playerId)).map((p) => {
    const t = trueScoutedRatings(p);
    return `Batting ${t.batting}, bowling ${t.bowling}, fielding ${t.fielding}, keeping ${t.keeping}`;
  });
  expect(truths).toHaveLength(11);
  const scouted = await page.evaluate(() => JSON.parse(sessionStorage.getItem("lcxxvi-tiered-scouted-ratings")!)) as { ratings: Record<string, string> };
  expect(Object.keys(scouted.ratings).sort()).toEqual([...hidden].sort());
  for (const text of Object.values(scouted.ratings)) expect(text).toMatch(/^Batting \d+ to \d+, bowling \d+ to \d+, fielding \d+ to \d+, keeping \d+ to \d+$/);

  // A few balls of the other side's bowling, then "Why?" on each: nothing is explained while the match is played.
  await bowl(page, 4);
  await expectBowlerKept(page, hidden);
  await openMatchTab(page, "Commentary");
  const why = page.getByTestId("why-button");
  await expect(why).toHaveCount(4);
  for (let n = 0; n < 4; n += 1) { await why.nth(n).click(); await expectHeldBack(page); }
  const words = await matchWords(page);
  for (const t of truths) expect(words).not.toContain(t);

  // The player's own bowling: explained at once, the other club's batter by the club's ranges. A ball of the first innings still is not.
  await openMatchTab(page, "Ground");
  await toSecondInnings(page);
  await bowl(page, 2);
  await untilExplained(page, () => bowl(page, 1));
  await openMatchTab(page, "Commentary");
  await why.first().click();
  await expectScoutedInspector(page);
  await page.getByRole("button", { name: /^Show all \d+ entries$/ }).click();
  await why.last().click();
  await expectHeldBack(page);
  const chasing = await matchWords(page);
  for (const t of truths) expect(chasing).not.toContain(t);

  await openMatchTab(page, "Ground");
  await playToEnd(page);
  // Over: the first ball of the match, which was held back, is explained now, and so is one of each innings.
  await openMatchTab(page, "Commentary");
  const all = page.getByRole("button", { name: /^Show all \d+ entries$/ });
  if (await all.isVisible()) await all.click();
  await why.last().click();
  await expect(page.getByTestId("inspector-ball").or(page.getByTestId("inspector-unavailable"))).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("delivery-inspector")).not.toContainText(HELD_BACK);
  await page.getByTestId("delivery-inspector").getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByTestId("delivery-inspector")).toBeHidden();
  await expectScoutedBall(page, why);
  await expectScoutedBall(page, page.locator("[data-testid='why-button'][aria-label*='innings 1']"));
  const over = await matchWords(page);
  for (const t of truths) expect(over).not.toContain(t);
  await page.getByRole("button", { name: "Return result to career" }).click();
  await expect(page).toHaveURL(/#tiered-career$/, { timeout: 60_000 });
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 240_000 });

  // The replay of the same match: "Why?" answered by the career worker, the other club's ratings removed there too.
  await page.getByTestId("tiered-nav-results").click();
  const results = page.getByTestId("tiered-results");
  await results.locator("tbody tr.managed-fixture").getByRole("button", { name: /^View replay, round 1: / }).click();
  const viewer = page.getByTestId("tiered-replay");
  await expect(viewer).toContainText("You played this match.", { timeout: 60_000 });
  for (const n of [0, 1]) {
    await expectScoutedBall(page, viewer.getByTestId("tiered-replay-innings").nth(n).getByTestId("tiered-replay-why"));
  }
  const after = await pageWords(page);
  for (const t of truths) expect(after).not.toContain(t);

  const messages = await page.evaluate(() => (window as unknown as { __lcxxviWorkerMessages: string[] }).__lcxxviWorkerMessages);
  expect(messages.length).toBeGreaterThan(20);
  expect(messages.some((m) => m.includes("\"hidden\""))).toBe(true);
  // The check has something to find: the own side's cards came with ratings, and the other club's batters were on strike.
  const kept = messages.map((m) => JSON.parse(m) as Kept);
  expect(kept.some((m) => m.candidates?.some((c) => !hidden.has(c.id) && c.card?.ratings !== undefined))).toBe(true);
  expect(kept.some((m) => m.matchup && hidden.has(m.matchup.playerId))).toBe(true);
  // Both kinds of answer came during the match, and explanations of the other side's bowling only after it.
  const answers = kept.filter((m) => m.deliveryInspection), theirBowling = (m: Kept) => m.deliveryInspection!.status === "VERIFIED" && hidden.has(String(m.deliveryInspection!.factors!.bowler!.playerId));
  expect(answers.some((m) => m.phase !== "COMPLETE" && m.deliveryInspection!.status === "UNAVAILABLE")).toBe(true);
  expect(answers.some((m) => m.phase !== "COMPLETE" && m.deliveryInspection!.status === "VERIFIED")).toBe(true);
  expect(answers.filter(theirBowling).map((m) => m.phase)).toContain("COMPLETE");
  expect(leaksIn(messages, hidden)).toEqual([]);
  // World state V27: their tiredness, effort, speeds and orders, and a moment before it happens, in every view of the match.
  const views = await watchedViews(page), secrets = { hidden, planned };
  expect(views.filter((v) => v.phase !== "COMPLETE" && v.duel?.bowler && hidden.has(v.duel.bowler.playerId)).length).toBeGreaterThan(4);
  expect(views.flatMap((v) => v27Leaks(v, secrets))).toEqual([]);
  expect(pageErrors).toEqual([]);
});
