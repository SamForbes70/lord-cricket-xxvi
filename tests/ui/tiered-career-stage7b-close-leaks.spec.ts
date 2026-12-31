import { expect, test, type Page } from "@playwright/test";
import type { Player } from "@lcxxvi/contracts";
import { MOMENT_REPORT } from "@lcxxvi/data/moments";
import { trueScoutedRatings } from "@lcxxvi/simulation/tiered";
import { dryStart } from "./tiered-career-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";
import { inEveryMatchTab } from "../helpers/match-tabs.js";
import { LATER_MATCH, v27LaterFile } from "../helpers/tiered-v27-career.js";
import { v27Leaks, type WatchedView } from "../helpers/v27-secrets.js";
import { expectBowlerKept, savedMoment, watchedViews, watchViews } from "../helpers/v27-watch.js";

/**
 * Plan step 7, stage 7B (docs/pavilion/step7/STAGE7B_CLOSE_LEAKS.md, owner items 61, 65, 85 and 86): the true skills
 * of the other club's players no longer reach the page. A tier 3 club plays round 1 on the match screen; the tab is
 * reloaded mid-match twice (once with session storage kept, once with the career link removed from it, as a new tab
 * would be); the match is finished and returned to the career, which settles it through a match worker of its own.
 * Throughout, every message a worker sends the page is checked for a roster pack, a player's skills or a completed
 * session; at the end session storage and the IndexedDB records the page reads (the career match links) are checked
 * for the same, and the page's text for the other eleven's true ratings.
 *
 * World state V27 (ADR 054): every message is also searched for the fields that hold tiredness, speeds and a planned
 * moment, and every view for the other side's tiredness, effort, speeds and orders and a moment before it happens
 * (tests/helpers/v27-secrets.ts). In round 1 everyone is fresh, so a second test plays a later match of a career, in which
 * the other side's bowlers start tired and a moment is planned.
 *
 * The page's launch V9 lists the player's own side's starting tiredness, and nothing of the other side's or the moment.
 */

/** Records, in the page, every place a worker message to the page holds a roster pack, skills or a whole session. */
async function watchWorkerMessages(page: Page) {
  await page.addInitScript(() => {
    const found: string[] = [];
    const counter = { messages: 0 };
    const w = window as unknown as { __leaks: string[]; __counter: { messages: number } };
    w.__leaks = found;
    w.__counter = counter;
    const KEYS = new Set(["rosterPack", "skills", "completedSession"]);
    // World state V27: what only the workers may hold. Nobody tired is an empty record, and no moment is null.
    const V27 = new Set(["startingTiredness", "planned", "usualTenths", "topTenths", "staminaBp", "staminaPercent"]);
    const holds = (v: unknown) => v !== undefined && v !== null && !(typeof v === "object" && Object.keys(v).length === 0);
    const scan = (value: unknown, path: string, depth: number) => {
      if (depth > 40 || value === null || typeof value !== "object" || ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return;
      if (Array.isArray(value)) { value.forEach((v, i) => scan(v, `${path}[${i}]`, depth + 1)); return; }
      for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
        if (KEYS.has(key) && v !== undefined && v !== null) found.push(`${path}.${key}`);
        if (V27.has(key) && holds(v)) found.push(`${path}.${key}`);
        scan(v, `${path}.${key}`, depth + 1);
      }
    };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event: MessageEvent) => {
          counter.messages += 1;
          scan(event.data, `${options?.name ?? "worker"}`, 0);
        });
      }
    };
  });
}

const leaks = (page: Page) => page.evaluate(() => (window as unknown as { __leaks: string[] }).__leaks.slice());
const messageCount = (page: Page) => page.evaluate(() => (window as unknown as { __counter: { messages: number } }).__counter.messages);

/** Every session storage value, and the career match links as IndexedDB holds them (the records the page reads). */
function pageStores(page: Page): Promise<{ session: Record<string, string>; bindings: { key: string; value: { launch: Record<string, unknown> } }[] }> {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const session: Record<string, string> = {};
    for (let i = 0; i < sessionStorage.length; i += 1) { const key = sessionStorage.key(i)!; session[key] = sessionStorage.getItem(key) ?? ""; }
    const open = indexedDB.open("lord-cricket-xxvi");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const get = open.result.transaction("settings", "readonly").objectStore("settings").getAll(IDBKeyRange.bound("managed-binding:", "managed-binding:￿"));
      get.onerror = () => reject(get.error);
      get.onsuccess = () => { open.result.close(); resolve({ session, bindings: get.result as never }); };
    };
  }));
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

const SECRET = /"(rosterPack|skills|completedSession|moment|planned)"\s*:/;

/** The page's launch may say how tired the player's own side starts, and nobody else. */
function ownTirednessOnly(value: unknown) {
  const launch = value as { managedTeamId: string; selections: { teamId: string; playerIds: string[] }[]; startingTiredness: Record<string, number> };
  const own = launch.selections.find((s) => s.teamId === launch.managedTeamId)!.playerIds;
  expect(Object.keys(launch.startingTiredness).filter((id) => !own.includes(id))).toEqual([]);
}

async function expectStoresClean(page: Page) {
  const stores = await pageStores(page);
  for (const [key, value] of Object.entries(stores.session)) expect(SECRET.test(value), `session storage ${key}`).toBe(false);
  expect(stores.bindings.length).toBeGreaterThan(0);
  const held = stores.session["lcxxvi-career-match-launch"];
  if (held) ownTirednessOnly(JSON.parse(held));
  for (const row of stores.bindings) {
    expect(SECRET.test(JSON.stringify(row.value)), `binding ${row.key}`).toBe(false);
    expect(row.value.launch.launchVersion).toBe("LC_CAREER_USER_MATCH_LAUNCH_V9_TIERED_REVIEWS_PAGE");
    ownTirednessOnly(row.value.launch);
  }
  return stores;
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

async function step(page: Page, finish: boolean) {
  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const phase = await decision.getAttribute("data-phase");
  if (phase === "COMPLETE") return false;
  const revision = await decision.getAttribute("data-revision");
  const target = phase === "TOSS" ? decision.getByRole("button", { name: "Call heads" })
    : phase === "AWAITING_INNINGS" ? decision.getByRole("button", { name: "Bat first" })
    : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? decision.locator("button[data-candidate]:enabled").first()
    : finish ? decision.getByRole("button", { name: "Finish match", exact: true })
    : decision.getByRole("button", { name: "Next delivery", exact: true });
  if ((await target.count()) > 0 && (await target.isEnabled())) await target.click();
  else await expect.poll(async () => decision.getAttribute("data-revision"), { timeout: 60_000 }).not.toBe(revision);
  return true;
}

async function reloadMatch(page: Page) {
  await page.reload();
  await expect(page).toHaveURL(/#exhibition$/);
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await expect(page.locator("#decision")).not.toHaveAttribute("data-phase", "TOSS");
}

// Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

test("no roster pack, skills or session of the other club reaches the page, its storage or the links it reads", async ({ page }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await watchWorkerMessages(page);
  await watchViews(page);
  await acceptReviews(page);
  await dryStart(page);
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await club.click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });

  // Place 1: the launch the page holds (session storage, the durable link, the match worker's first message) is the copy.
  const launch = JSON.parse((await expectStoresClean(page)).session["lcxxvi-career-match-launch"]!) as {
    launchVersion: string; managedTeamId: string; matchGameId: string; rosterPackSha256: string; selections: { teamId: string; playerIds: string[] }[];
  };
  expect(launch.launchVersion).toBe("LC_CAREER_USER_MATCH_LAUNCH_V9_TIERED_REVIEWS_PAGE");
  expect(launch.managedTeamId).toBe("team-17");
  const hidden = new Set(launch.selections.filter((s) => s.teamId !== launch.managedTeamId).flatMap((s) => s.playerIds));
  expect(hidden.size).toBe(11);
  // Test side only: the match's own save holds the pack the copy names, so the match is on the career's true skills.
  const pack = await savedRosterPack(page, launch.rosterPackSha256);
  const truths = pack.world.players.filter((p) => hidden.has(p.playerId)).map((p) => {
    const t = trueScoutedRatings(p);
    return `Batting ${t.batting}, bowling ${t.bowling}, fielding ${t.fielding}, keeping ${t.keeping}`;
  });
  expect(truths).toHaveLength(11);

  // The recorders start again with each load, so what they found is taken before it.
  const secrets = { hidden, planned: (await savedMoment(page, launch.matchGameId)).planned }, views: WatchedView[] = [], found: string[] = [];
  let messages = 0;
  const take = async () => { views.push(...await watchedViews(page)); found.push(...await leaks(page)); messages += await messageCount(page); };

  for (let n = 0; n < 8; n += 1) await step(page, false);
  await expectBowlerKept(page, hidden);
  await take();
  // Places 2 and 6: reloaded with the link kept, then as a new tab would be (the link gone from session storage), the
  // match is restored from its save and bound again; the launch the worker hands back is the copy.
  await reloadMatch(page);
  for (let n = 0; n < 4; n += 1) await step(page, false);
  await expectBowlerKept(page, hidden);
  await take();
  await page.evaluate(() => sessionStorage.removeItem("lcxxvi-career-match-launch"));
  await reloadMatch(page);
  await expect.poll(async () => (await pageStores(page)).session["lcxxvi-career-match-launch"] ?? null, { timeout: 60_000 }).not.toBeNull();
  const restored = JSON.parse((await expectStoresClean(page)).session["lcxxvi-career-match-launch"]!) as { matchGameId: string; launchVersion: string };
  expect(restored.matchGameId).toBe(launch.matchGameId);
  expect(restored.launchVersion).toBe("LC_CAREER_USER_MATCH_LAUNCH_V9_TIERED_REVIEWS_PAGE");
  const words = await matchWords(page);
  for (const t of truths) expect(words).not.toContain(t);

  for (let n = 0; n < 600 && (await step(page, true)); n += 1) { /* play on */ }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "COMPLETE");
  // Place 5: the cached result holds no session.
  await expectStoresClean(page);
  await page.getByRole("button", { name: "Return result to career" }).click();
  await expect(page).toHaveURL(/#tiered-career$/, { timeout: 60_000 });
  // Place 3: settled by a match worker of the career's own, the session sent straight to the career worker.
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 240_000 });
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  const settled = await expectStoresClean(page);
  expect(settled.bindings.find((b) => b.key === `managed-binding:${launch.matchGameId}`)?.value).toMatchObject({ status: "APPLIED" });

  expect(await messageCount(page)).toBeGreaterThan(20);
  await take();
  expect(messages).toBeGreaterThan(40);
  expect(found).toEqual([]);
  expect(views.filter((v) => v.phase !== "COMPLETE" && v.duel?.bowler && hidden.has(v.duel.bowler.playerId)).length).toBeGreaterThan(8);
  expect(views.flatMap((v) => v27Leaks(v, secrets))).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("a later match: the other side's tiredness, effort and speeds, and the moment before it happens, stay with the workers", async ({ page }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  const { file, launch } = await v27LaterFile(LATER_MATCH);
  const hidden = new Set(launch.selections.filter((s) => s.teamId !== launch.managedTeamId).flatMap((s) => s.playerIds)), planned = launch.moment.planned!;
  expect(Object.keys(launch.startingTiredness).filter((id) => hidden.has(id)).length).toBeGreaterThan(0);
  await watchWorkerMessages(page);
  await watchViews(page);
  await acceptReviews(page);
  await page.addInitScript(() => localStorage.setItem("lcxxvi-scenes", "off"));
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "later.lcxxvi-world", mimeType: "application/zip", buffer: Buffer.from(file) });
  await expect(page.getByTestId("tiered-status")).toContainText("Saved after the matches of", { timeout: 240_000 });
  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  // The match is the one prepared above, so its secrets are known here.
  const held = JSON.parse((await expectStoresClean(page)).session["lcxxvi-career-match-launch"]!) as { matchId: string; matchGameId: string; startingTiredness: Record<string, number> };
  expect(held.matchId).toBe(launch.matchId);
  expect(held.startingTiredness).toEqual(Object.fromEntries(Object.entries(launch.startingTiredness).filter(([id]) => !hidden.has(id))));
  expect((await savedMoment(page, held.matchGameId)).planned).toEqual(planned);

  const views: WatchedView[] = [], found: string[] = [];
  const take = async () => { views.push(...await watchedViews(page)); found.push(...await leaks(page)); };
  for (let n = 0; n < 10; n += 1) await step(page, false);
  const before = await matchWords(page);
  expect(before).not.toContain(MOMENT_REPORT[planned.id]);
  expect((await watchedViews(page)).at(-1)!.moment).toBeNull();
  await take();
  await reloadMatch(page);
  expect(await matchWords(page)).not.toContain(MOMENT_REPORT[planned.id]);
  for (let n = 0; n < 600 && (await step(page, true)); n += 1) { /* play on */ }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "COMPLETE");
  await expectStoresClean(page);
  await take();
  // It happened, and is told now.
  expect(views.some((v) => v.moment?.id === planned.id)).toBe(true);
  expect(await matchWords(page)).toContain(MOMENT_REPORT[planned.id]);
  expect(views.filter((v) => v.phase !== "COMPLETE" && v.duel?.bowler && hidden.has(v.duel.bowler.playerId)).length).toBeGreaterThan(8);
  expect(views.flatMap((v) => v27Leaks(v, { hidden, planned }))).toEqual([]);
  // The launch names the player's own side's starting tiredness (checked in `expectStoresClean`). Nothing else may.
  expect(found.filter((path) => !/\.(careerFixture|launch)\.startingTiredness$/.test(path))).toEqual([]);
  expect(pageErrors).toEqual([]);
});
