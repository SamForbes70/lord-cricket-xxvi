import { expect, test, type Locator, type Page } from "@playwright/test";
import { closeSeason, playOnWithoutRenewing } from "./contract-warning-helpers.js";
import { matchNamed, pressNextDelivery, WITHOUT } from "./match-name-helpers.js";
import type { View } from "../../apps/web/src/match/protocol.js";
import { lastBallAppeal } from "../../apps/web/src/match/umpire-choice.js";
import { replayFor } from "../../apps/web/src/scenes/moments.js";
import { dryStart } from "./tiered-career-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * The filmed scenes (apps/web/src/scenes/): the winners' party at a season's end and the replay after some sixes and
 * wickets. They play, are skipped at once, can be watched again, show a still picture under reduced motion, give the
 * keyboard back and change nothing in the game.
 */
const scene = (page: Page) => page.getByTestId("scene");
const canvas = (page: Page) => page.getByTestId("scene-canvas");
const picture = (el: Locator) => el.evaluate((c: HTMLCanvasElement) => c.toDataURL("image/png").length + c.toDataURL("image/jpeg", 0.2).slice(-400));

/** The next id made on the page is this one, so the season's results are always the same. Later ids are random as usual. */
const nextId = (page: Page, id: string) => page.evaluate((value) => {
  const real = crypto.randomUUID.bind(crypto);
  let first = true;
  crypto.randomUUID = () => { if (first) { first = false; return value as ReturnType<typeof real>; } return real(); };
}, id);
/** The league champion of that season, found by trying ids in order. */
const LEAGUE = { id: "5ce0e000-0000-0000-0000-000000000000", club: "Northlight Ridge" };

/** A match the uninvited runner never joins, so the first scene is a replay. */
async function ready(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const Real = window.Worker;
    // Keeps the balls the match last sent the page, so the test can ask the game's own rule which one is shown again.
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (e: MessageEvent<{ view?: View | null } | null>) => {
          const sent = e.data?.view; if (sent?.fieldPresentation) (window as Sent).__sent = { fieldPresentation: sent.fieldPresentation, ...(sent.reviews ? { reviews: sent.reviews } : {}) };
        });
      }
    } as typeof Worker;
  });
  await matchNamed(page, WITHOUT);
}
type Sent = Window & typeof globalThis & { __sent?: Pick<View, "fieldPresentation" | "reviews"> };
/** Throws the finished match away, which would otherwise open again. Done from a plain file, where the game is not running and holds nothing open. */
async function forgetMatch(page: Page): Promise<void> {
  await page.goto("/offline-manifest.json");
  await page.unrouteAll();
  await page.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) await new Promise<void>((done, fail) => {
      const gone = indexedDB.deleteDatabase(name!);
      gone.onsuccess = () => done(); gone.onerror = gone.onblocked = () => fail(new Error(`${name} was not deleted`));
    });
  });
}
/** The longest a replay can take to open: a wicket is first shown with the balls that set it up, in slow motion. */
const OPENS_MS = 12_000;
/** Bowls until a replay plays. Only a ball the game's own rule picks is waited on, and its replay must open. `lost`: nothing on the page has the keyboard when it opens. */
async function untilReplay(page: Page, lost = false): Promise<void> {
  const decision = page.locator("#decision"), next = decision.getByRole("button", { name: "Next delivery", exact: true }), played = () => page.evaluate(() => (window as Sent).__sent ?? null);
  // About one wicket or six in four is shown again, so a whole match can have none. A match is about 280 steps: there is room for a second and most of a third.
  for (let step = 0; step < 780; step += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    // Which balls are shown again differs from match to match, and now and then a whole match has none: play another.
    if ((await decision.getAttribute("data-phase")) === "COMPLETE") { await forgetMatch(page); await ready(page); continue; }
    if (!(await next.isEnabled({ timeout: 1_000 }).catch(() => false))) { await decision.locator("button:not([disabled])").first().click(); continue; }
    await pressNextDelivery(page);
    const sent = await played(), balls = sent?.fieldPresentation?.recentHighlights ?? [], ball = balls.at(-1);
    if (!ball || !replayFor(ball, balls)) continue;
    // The television shows a reviewed ball, or a mistake that nobody reviewed, in place of the replay (match/MatchReplay.tsx).
    if (lastBallAppeal(sent as View)?.review.evidence) continue;
    if (lost) await page.evaluate((ms) => {
      const until = performance.now() + ms, drop = () => {
        if (document.querySelector("[data-testid=scene]") || performance.now() > until) return;
        (document.activeElement as HTMLElement | null)?.blur(); setTimeout(drop, 10);
      };
      drop();
    }, OPENS_MS - 500);
    await expect(scene(page), `the replay of ball ${ball.deliveryIndex}, innings ${ball.inningsIndex}`).toBeVisible({ timeout: OPENS_MS });
    return;
  }
  throw new Error("No replay in 780 steps");
}

test.describe("replays", () => {
test.use({ serviceWorkers: "block" });
test("a replay plays over the match, is skipped by the keyboard and gives focus back", async ({ page }) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await ready(page);
  await untilReplay(page);
  await expect(scene(page)).toHaveAttribute("aria-label", /^Replay\. .+, over \d+\.\d/);
  // On Skip, or on the next decision if the ball ended an over and the computer has picked the new bowler since.
  await expect(page.locator("[data-testid='scene-skip']:focus, #decision :focus")).toHaveCount(1);
  await expect(canvas(page)).toHaveAttribute("data-shot", /.+/, { timeout: 15_000 });
  expect(await page.getByTestId("scene-words").locator("li").count()).toBeGreaterThan(0);
  const one = await picture(canvas(page));
  await expect.poll(() => picture(canvas(page))).not.toBe(one);
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
  const revision = await page.locator("#decision").getAttribute("data-revision");
  await page.keyboard.press("Enter");
  await expect(scene(page)).toHaveCount(0);
  // Enter skipped the replay and bowled nothing.
  expect(await page.locator("#decision").getAttribute("data-revision")).toBe(revision);
  // The keyboard is back in the decision panel: on the button that was used, or on the heading of the next choice.
  await expect(page.locator("#decision :focus")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("a replay that opens while nothing has the keyboard still gives it to the next decision", async ({ page }) => {
  test.setTimeout(900_000);
  await ready(page);
  await untilReplay(page, true);
  await expect(page.getByTestId("scene-skip")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(scene(page)).toHaveCount(0);
  await expect(page.locator("#decision :focus")).toHaveCount(1);
});

test("with reduced motion a replay is one still picture", async ({ page }) => {
  test.setTimeout(900_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await untilReplay(page);
  await expect(canvas(page)).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const one = await picture(canvas(page));
  await page.waitForTimeout(600);
  expect(await picture(canvas(page))).toBe(one);
  await page.keyboard.press("Escape");
  await expect(scene(page)).toHaveCount(0);
});
});

test("the league winners get a party once, can watch it again, and the season is unchanged", async ({ page }) => {
  test.setTimeout(900_000);
  await playOnWithoutRenewing(page, true);
  await page.goto("/#career");
  await expect(page.getByRole("button", { name: new RegExp(LEAGUE.club, "i") })).toBeEnabled({ timeout: 60_000 });
  await nextId(page, LEAGUE.id);
  await page.getByRole("button", { name: new RegExp(LEAGUE.club, "i") }).click();
  for (let round = 1; round <= 14; round += 1) {
    const advance = page.getByRole("button", { name: "Advance to match day" });
    if (await advance.isVisible().catch(() => false)) { await advance.click(); await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 30_000 }); }
    await page.getByRole("button", { name: "Simulate match" }).click();
    await expect(page.getByText(`Your club has played ${round} of 14 matches.`, { exact: true })).toBeAttached({ timeout: 60_000 });
    await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 30_000 });
  }
  await expect(scene(page)).toBeVisible({ timeout: 30_000 });
  await expect(scene(page)).toHaveAttribute("aria-label", new RegExp(`^${LEAGUE.club} celebrate as League champions, Season 1$`));
  await expect(canvas(page)).toHaveAttribute("data-shot", "arrive", { timeout: 15_000 });
  await expect(page.getByTestId("scene-words").locator("li")).toHaveCount(9);
  // It moves on by itself from shot to shot.
  await expect(canvas(page)).toHaveAttribute("data-shot", "walk", { timeout: 30_000 });
  await page.getByTestId("scene-skip").click();
  await expect(scene(page)).toHaveCount(0);

  // Once only: a reload does not play it, and the button does.
  await page.reload();
  const again = page.getByTestId("party-again");
  await expect(again).toBeVisible({ timeout: 60_000 });
  await expect(scene(page)).toHaveCount(0);
  await again.click();
  await expect(canvas(page)).toHaveAttribute("data-shot", "arrive", { timeout: 15_000 });
  await page.keyboard.press("Escape");
  await expect(scene(page)).toHaveCount(0);
  await expect(again).toBeFocused();

  // Under reduced motion: one picture that waits until it is closed.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await again.click();
  await expect(canvas(page)).toHaveAttribute("data-shot", "lift", { timeout: 15_000 });
  const one = await picture(canvas(page));
  await page.waitForTimeout(600);
  expect(await picture(canvas(page))).toBe(one);
  await expect(page.getByTestId("scene-skip")).toHaveText("Close");
  await page.keyboard.press("Enter");
  await expect(scene(page)).toHaveCount(0);

  // Turned off, a party nobody has seen does not play by itself; the button still shows it.
  await page.evaluate(() => { for (const key of Object.keys(localStorage)) if (key.includes("lcxxvi-party-seen")) localStorage.removeItem(key); localStorage.setItem("lcxxvi-scenes", "off"); });
  await page.reload();
  await expect(again).toBeVisible({ timeout: 60_000 });
  await expect(scene(page)).toHaveCount(0);
  await again.click();
  await expect(scene(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(scene(page)).toHaveCount(0);

  const finale = page.getByTestId("season-finale-skip");
  if (await finale.isVisible()) await finale.click();
  await closeSeason(page);
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 2", { timeout: 60_000 });
  await expect(again).toHaveCount(0);
});

test.describe("three tiers", () => {
  test.use({ serviceWorkers: "block" });
  /** The party covers the page. The press interview is a picture in the page behind it, and waits. */
  // Which club finishes where in `dryStart`'s season 1 follows from the players' abilities and the computer's captain. Found by playing each club in turn.
  const party = (page: Page) => page.locator("dialog[data-testid='scene']");
  const interview = (page: Page) => page.getByTestId("tiered-press").getByTestId("scene-canvas");
  test("a club that wins tier 3 gets the smaller party", async ({ page }) => {
    test.setTimeout(900_000);
    await dryStart(page);
    await page.goto("/#tiered-career");
    await page.getByTestId("tiered-club-team-22").click({ timeout: 60_000 });
    const status = page.getByTestId("tiered-status");
    await expect(status).toBeVisible({ timeout: 60_000 });
    for (let n = 0; n < 200 && !/season ended/.test((await status.textContent()) ?? ""); n += 1) {
      const before = await status.textContent();
      await page.getByTestId("tiered-advance").click({ timeout: 60_000 });
      await expect(status).not.toHaveText(before ?? "", { timeout: 60_000 });
    }
    await expect(party(page)).toHaveAttribute("aria-label", /celebrate as Tier 3 champions, Season 1$/, { timeout: 30_000 });
    // No press pack and no helicopter: eight shots, not nine.
    await expect(party(page).getByTestId("scene-words").locator("li")).toHaveCount(8, { timeout: 15_000 });
    await expect(interview(page)).not.toHaveAttribute("data-shot", /./);
    await page.keyboard.press("Escape");
    await expect(party(page)).toHaveCount(0);
    // Closing the party leaves the interview unplayed: it starts when it comes into view.
    await interview(page).scrollIntoViewIfNeeded();
    await expect(interview(page)).toHaveAttribute("data-shot", /./, { timeout: 15_000 });
    await expect(page.getByTestId("party-again")).toBeVisible();
  });

  test("a club that finishes second in tier 3 gets the party for going up", async ({ page }) => {
    test.setTimeout(900_000);
    await dryStart(page);
    await page.goto("/#tiered-career");
    await page.getByTestId("tiered-club-team-19").click({ timeout: 60_000 });
    const status = page.getByTestId("tiered-status");
    await expect(status).toBeVisible({ timeout: 60_000 });
    for (let n = 0; n < 200 && !/season ended/.test((await status.textContent()) ?? ""); n += 1) {
      const before = await status.textContent();
      await page.getByTestId("tiered-advance").click({ timeout: 60_000 });
      await expect(status).not.toHaveText(before ?? "", { timeout: 60_000 });
    }
    await expect(party(page)).toHaveAttribute("aria-label", /celebrate promotion from Tier 3, Season 1$/, { timeout: 30_000 });
    await expect(party(page)).not.toHaveAttribute("aria-label", /champions/i);
    // Left alone it plays every shot in order and closes by itself.
    const seen: string[] = [];
    await expect.poll(async () => {
      const shot = await party(page).getByTestId("scene-canvas").getAttribute("data-shot", { timeout: 500 }).catch(() => null);
      if (shot && seen.at(-1) !== shot) seen.push(shot);
      return await party(page).count();
    }, { timeout: 120_000, intervals: [250] }).toBe(0);
    expect(seen.length).toBeGreaterThan(5);
    expect(new Set(seen).size).toBe(seen.length);
    await expect(page.getByTestId("party-again")).toBeVisible();
  });
});
