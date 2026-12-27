import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { skipTheParty } from "./contract-warning-helpers.js";
import { PERSISTENT_WORLD_STATE_V15_VERSION } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed } from "@lcxxvi/persistence/tiered-portable";
import { createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { createTieredRuntime, type RenewalsView, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";
import type { AuctionRoomView } from "../../apps/web/src/tiered/tiered-auction.js";
import type { PlayerProfileView } from "../../apps/web/src/tiered/tiered-views.js";

/**
 * Plan step 8, stage 8B (docs/pavilion/step8/STAGE8B_TRAITS.md; owner items 160, 162 and 161): personality traits in
 * the three-tier career's pages. A new world state V17 career is made in Node with the page's own runtime and exported
 * at its opening and at its first season's end; a world state V15 career is exported at its opening. The page imports
 * each: the Squad screen shows each of the club's players' character and leadership, the player page the five traits,
 * the Scouting screen the free agents' known traits, the renewal screen loyalty's part of the chance ("14% (morale 50,
 * itchy feet +4)"), and the auction room each lot's known traits (item 162, "Plus auction lots"); the V15 career
 * offers the upgrade in the words of design 7.3 and shows the character once added. Every view the worker sends shows
 * the character of the club's own players only on the Squad screen.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const NEW_ID = "stage8btraits0001";
const CLUB = "team-17";
const WORLD = {
  worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
};

type Made = { opening: Uint8Array; finished: Uint8Array; v15: Uint8Array; view: TieredView; profile: PlayerProfileView; renewals: RenewalsView; room: AuctionRoomView };

async function careers(): Promise<Made> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    ...WORLD, store: new MemoryTieredWorldStore(), ownerId: "stage8b-traits-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => NEW_ID,
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  const view = await runtime.create(CLUB);
  const profile = await runtime.player(view.morale!.players[0]!.playerId, () => undefined);
  const opening = (await runtime.exportCareer(() => undefined)).bytes;
  let v = view;
  while (!v.renewals) v = await runtime.advance(() => undefined);
  const { renewals } = await runtime.renewals(null);
  const finished = (await runtime.exportCareer(() => undefined)).bytes;
  // The page confirms the renewals as they stand (every player left to the computer's rule), as here.
  await runtime.renewals({ decisions: [], confirm: true });
  const { room } = await runtime.auction(null);
  // A world state V15 career at its opening, saved before traits.
  const { world, nationPack } = verifyTieredWorldBytes(WORLD.worldBytes, WORLD.manifest, WORLD.nationBytes);
  const old = createNewTieredWorldState({
    worldId: "world-stage8b-v15", careerId: "career-stage8b-v15", baseSeed: "lcxxvi-tiered-stage8b-v15", startDate: "2027-03-01", world, nationPack, controlledTeamId: CLUB,
    worldStateVersion: PERSISTENT_WORLD_STATE_V15_VERSION,
  });
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  await repo.acquireLease("s", "o", 1_000);
  await repo.commit({ saveId: "s", kind: "AUTO", title: "V15", expectedRevision: null, state: old.state, ownerId: "o", now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [old.seasonPack] });
  const v15 = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
  return { opening, finished, v15, view, profile, renewals, room };
}

/** Keeps a copy of every view the career worker sends the page. */
async function recordViews(page: Page) {
  await page.addInitScript(() => {
    const kept: string[] = [];
    (window as unknown as { __lcxxviViews: string[] }).__lcxxviViews = kept;
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event: MessageEvent) => {
          const d = event.data as { view?: unknown } | null;
          if (d && typeof d === "object" && d.view) kept.push(JSON.stringify(d.view));
        });
      }
    };
  });
}

async function importCareer(page: Page, bytes: Uint8Array, name: string) {
  await page.goto("/#tiered-career");
  await expect(page.getByTestId(`tiered-club-${CLUB}`)).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name, mimeType: "application/zip", buffer: Buffer.from(bytes) });
}

let made: Made | null = null;
const made8b = async () => (made ??= await careers());

test("Squad, the player page and Scouting show traits: the club's own exactly, other players' only as far as the scouts know", async ({ page }) => {
  test.setTimeout(1_500_000);
  const { opening, view, profile } = await made8b();
  const morale = view.morale!;
  expect(morale.players.every((p) => typeof p.character === "string" && p.character.length > 0)).toBe(true);
  expect(profile.traits!.rows.every((r) => r.word !== null)).toBe(true);
  const fas = view.scouting!.freeAgents;
  expect(fas.length).toBeGreaterThan(0);
  // Nobody outside the club is known at a career's first opening (no match seen, Basic scouting, no target).
  expect(fas.every((f) => f.character === "None known yet")).toBe(true);
  const squad = new Set(view.players.map((p) => p.playerId));
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordViews(page);
  await importCareer(page, opening, "stage8b-opening.lcxxvi-world");
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1", { timeout: 240_000 });

  // Squad: the Character column, and the leadership word beside "Make captain".
  await page.getByTestId("tiered-nav-squad").click();
  await expect(page.getByTestId("tiered-morale-table")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("columnheader", { name: "Character" })).toBeVisible();
  for (const p of morale.players.slice(0, 6)) await expect(page.getByTestId(`tiered-morale-${p.playerId}`)).toContainText(p.character!);
  const leader = morale.players.find((p) => p.leadership && !p.captain);
  if (leader) await expect(page.getByTestId(`tiered-morale-${leader.playerId}`)).toContainText(leader.leadership!);

  // The player page: the five traits with their lines.
  const first = morale.players[0]!;
  await page.locator(`#tiered-player-link-squad-morale-${first.playerId}`).click();
  const traits = page.getByTestId("tiered-player-traits");
  await expect(traits).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-player-character")).toHaveText(`Character: ${profile.traits!.summary}`);
  for (const r of profile.traits!.rows) await expect(traits).toContainText(`${r.trait}: ${r.word}. ${r.line}`);
  await expect(traits).not.toContainText("Not yet known");

  // Scouting: the free agents' known traits (none yet).
  await page.getByTestId("tiered-nav-scouting").click();
  const table = page.getByTestId("tiered-free-agents");
  await expect(table).toBeVisible({ timeout: 60_000 });
  await expect(table.getByRole("columnheader", { name: "Character" })).toBeVisible();
  await expect(table.locator("tbody tr").first()).toContainText("None known yet");

  // Every view: the character of the club's own players only.
  const views = await page.evaluate(() => (window as unknown as { __lcxxviViews: string[] }).__lcxxviViews);
  expect(views.length).toBeGreaterThan(0);
  for (const raw of views) {
    const v = JSON.parse(raw) as TieredView;
    for (const p of v.morale?.players ?? []) expect(squad.has(p.playerId)).toBe(true);
    for (const f of v.scouting?.freeAgents ?? []) expect(f.character).toBe(fas.find((x) => x.playerId === f.playerId)?.character);
  }
  expect(pageErrors).toEqual([]);
});

test("the renewal screen shows loyalty's part of the chance, and the auction room each lot's known traits", async ({ page }) => {
  test.setTimeout(1_500_000);
  const { finished, renewals, room } = await made8b();
  expect(renewals.players.length).toBeGreaterThan(0);
  expect(room.lot?.character).toBeTruthy();
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await skipTheParty(page);
  await importCareer(page, finished, "stage8b-finished.lcxxvi-world");
  const advance = page.getByTestId("tiered-advance");
  await expect(advance).toHaveText("Review renewals", { timeout: 240_000 });
  await advance.click();
  const rows = page.getByTestId("tiered-renewals-row");
  await expect(rows).toHaveCount(renewals.players.length, { timeout: 120_000 });
  for (const [i, p] of renewals.players.entries()) {
    await expect(rows.nth(i).getByTestId("tiered-renewals-morale")).toContainText(`${p.morale!.value}, ${p.morale!.band}.`);
    // "14% (morale 50, itchy feet +4)"; a Steady player shows the morale only.
    expect(p.morale!.loyalty === null || p.morale!.loyalty === "itchy feet +4" || p.morale!.loyalty === "loyal -4").toBe(true);
    await expect(rows.nth(i).getByTestId("tiered-renewals-chance")).toHaveText(`${p.morale!.refusalPercent}% (morale ${p.morale!.value}${p.morale!.loyalty ? `, ${p.morale!.loyalty}` : ""})`);
  }
  await expect(page.getByTestId("tiered-renewals-confirm")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-renewals-confirm").click();
  const open = page.getByTestId("tiered-renewals-auction");
  await expect(open).toBeVisible({ timeout: 120_000 });
  await open.click();
  await expect(page.getByTestId("tiered-auction-lot")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("tiered-auction-character")).toHaveText(`Character: ${room.lot!.character}.`);
  expect(pageErrors).toEqual([]);
});

test("a career saved before traits offers them in the words of design 7.3, and shows the character once added", async ({ page }) => {
  test.setTimeout(900_000);
  const { v15 } = await made8b();
  await importCareer(page, v15, "stage8b-v15.lcxxvi-world");
  const offer = page.getByTestId("tiered-traits-offer");
  await expect(offer).toBeVisible({ timeout: 240_000 });
  await expect(offer).toContainText("Add personality traits. Every player gets five traits, drawn as at the start of a career. Morale, captains, friends and rivals stay as they are. This cannot be undone.");
  await page.getByTestId("tiered-add-traits").click();
  await expect(offer).toHaveCount(0, { timeout: 120_000 });
  await page.getByTestId("tiered-nav-squad").click();
  await expect(page.getByTestId("tiered-morale-table")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("columnheader", { name: "Character" })).toBeVisible();
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
});
