import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { skipTheParty } from "./contract-warning-helpers.js";
import { PERSISTENT_WORLD_STATE_V14_VERSION } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed } from "@lcxxvi/persistence/tiered-portable";
import { createNewTieredWorldState, tieredRenewalRefusesV3, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { createTieredRuntime, type RenewalsView, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";
import type { ClubMoraleView, ProfileMoraleView } from "../../apps/web/src/tiered/tiered-morale-view.js";

/**
 * Plan step 8, stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md; owner items 130 and 133 to 137): morale in the
 * three-tier career's pages. A new world state V15 career is made in Node with the page's own runtime, exported at its
 * opening and again at its first season's end; a world state V14 career is exported at its opening. The page imports
 * each: the Squad screen shows each of the club's players' morale (the number, the band and the main reason) and the
 * captain; the user names another captain at the opening, and his page shows his morale and that he is captain; the
 * renewal screen shows each expiring player's morale and "Chance he refuses", with the draw hidden until the renewals
 * are confirmed; the V14 career offers the upgrade in the words of item 135 and shows morale once added. Every reply
 * from the worker is checked: morale only for the club's own players, and a friend elsewhere by band only (item 137).
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const NEW_ID = "stage8amorale0001";
const CLUB = "team-17";
const WORLD = {
  worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
};

async function careers(): Promise<{ opening: Uint8Array; finished: Uint8Array; v14: Uint8Array; view: TieredView; renewals: RenewalsView }> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    ...WORLD, store: new MemoryTieredWorldStore(), ownerId: "stage8a-morale-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => NEW_ID,
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  const view = await runtime.create(CLUB);
  const opening = (await runtime.exportCareer(() => undefined)).bytes;
  let v = view;
  while (!v.renewals) v = await runtime.advance(() => undefined);
  const { renewals } = await runtime.renewals(null);
  const finished = (await runtime.exportCareer(() => undefined)).bytes;
  // A world state V14 career at its opening, saved before morale.
  const { world, nationPack } = verifyTieredWorldBytes(WORLD.worldBytes, WORLD.manifest, WORLD.nationBytes);
  const old = createNewTieredWorldState({
    worldId: "world-stage8a-v14", careerId: "career-stage8a-v14", baseSeed: "lcxxvi-tiered-stage8a-v14", startDate: "2027-03-01", world, nationPack, controlledTeamId: CLUB,
    worldStateVersion: PERSISTENT_WORLD_STATE_V14_VERSION,
  });
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  await repo.acquireLease("s", "o", 1_000);
  await repo.commit({ saveId: "s", kind: "AUTO", title: "V14", expectedRevision: null, state: old.state, ownerId: "o", now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [old.seasonPack] });
  const v14 = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
  return { opening, finished, v14, view, renewals };
}

/** Keeps a copy of every view, player page and renewal screen the career worker sends the page. */
async function recordReplies(page: Page) {
  await page.addInitScript(() => {
    const kept: string[] = [];
    (window as unknown as { __lcxxviReplies: string[] }).__lcxxviReplies = kept;
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event: MessageEvent) => {
          const d = event.data as { view?: unknown; player?: unknown; renewals?: unknown } | null;
          if (d && typeof d === "object" && (d.view || d.player || d.renewals)) kept.push(JSON.stringify({ view: d.view ?? null, player: d.player ?? null, renewals: d.renewals ?? null }));
        });
      }
    };
  });
}

/** Item 137 in every reply: morale only for the club's own players; anyone elsewhere is a band with no number. */
async function checkReplies(page: Page, squad: ReadonlySet<string>) {
  const replies = await page.evaluate(() => (window as unknown as { __lcxxviReplies: string[] }).__lcxxviReplies);
  expect(replies.length).toBeGreaterThan(0);
  for (const raw of replies) {
    const r = JSON.parse(raw) as { view: (TieredView & { morale: ClubMoraleView | null }) | null; player: { morale?: ProfileMoraleView | null; playerId: string } | null };
    if (r.view?.morale) {
      for (const p of r.view.morale.players) expect(squad.has(p.playerId)).toBe(true);
      expect(Object.keys(r.view.morale).sort()).toEqual(["canNameCaptain", "captainId", "captainName", "players"]);
    }
    if (r.player?.morale) {
      expect(squad.has(r.player.playerId)).toBe(true);
      for (const b of r.player.morale.bonds) if (!squad.has(b.playerId)) expect(b.morale).toBeNull();
    }
    if (r.player && !squad.has(r.player.playerId)) expect(r.player.morale ?? null).toBeNull();
  }
}

async function importCareer(page: Page, bytes: Uint8Array, name: string) {
  await page.goto("/#tiered-career");
  await expect(page.getByTestId(`tiered-club-${CLUB}`)).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name, mimeType: "application/zip", buffer: Buffer.from(bytes) });
}

let made: Awaited<ReturnType<typeof careers>> | null = null;
const made8a = async () => (made ??= await careers());

test("the Squad screen shows the club's morale and captain; the user names a captain and sees it on his page", async ({ page }) => {
  test.setTimeout(1_500_000);
  const { opening, view } = await made8a();
  const morale = view.morale!;
  expect(morale.players.length).toBe(view.players.length);
  const squad = new Set(view.players.map((p) => p.playerId));
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordReplies(page);
  await importCareer(page, opening, "stage8a-opening.lcxxvi-world");
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1", { timeout: 240_000 });
  await page.getByTestId("tiered-nav-squad").click();
  const table = page.getByTestId("tiered-morale-table");
  await expect(table).toBeVisible({ timeout: 60_000 });
  const first = morale.players[0]!;
  const row = page.getByTestId(`tiered-morale-${first.playerId}`);
  await expect(row).toContainText(String(first.morale));
  await expect(row).toContainText(first.band);
  await expect(row).toContainText(first.reason);
  await expect(page.getByTestId("tiered-captain")).toContainText(`Captain: ${morale.captainName}.`);
  await expect(page.getByTestId("tiered-morale").getByRole("row")).toHaveCount(view.players.length + 1);

  // Name another captain, with the keyboard.
  const next = morale.players.find((p) => !p.captain)!;
  const name = view.players.find((p) => p.playerId === next.playerId)!.name;
  await page.getByTestId(`tiered-make-captain-${next.playerId}`).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("tiered-captain")).toContainText(`Captain: ${name}.`, { timeout: 60_000 });
  await expect(page.getByTestId(`tiered-morale-${next.playerId}`)).toContainText("(captain)");

  // His page: his morale, and that he is the captain.
  await page.locator(`#tiered-player-link-squad-morale-${next.playerId}`).click();
  const own = page.getByTestId("tiered-player-morale-line");
  await expect(own).toContainText("club captain", { timeout: 60_000 });
  await expect(own).toContainText(/^\d+, (Very unhappy|Unhappy|Settled|Happy|Delighted)/);
  await checkReplies(page, squad);
  expect(pageErrors).toEqual([]);
});

test("the renewal screen shows each player's morale and chance he refuses, and the draw only after the confirmation", async ({ page }) => {
  test.setTimeout(1_500_000);
  const { finished, renewals, view } = await made8a();
  expect(renewals.players.length).toBeGreaterThan(0);
  expect(renewals.players.every((p) => p.morale !== null && p.refused === null)).toBe(true);
  await recordReplies(page);
  await skipTheParty(page);
  await importCareer(page, finished, "stage8a-finished.lcxxvi-world");
  const advance = page.getByTestId("tiered-advance");
  await expect(advance).toHaveText("Review renewals", { timeout: 240_000 });
  await advance.click();
  const rows = page.getByTestId("tiered-renewals-row");
  await expect(rows).toHaveCount(renewals.players.length, { timeout: 120_000 });
  await expect(page.getByRole("columnheader", { name: "Chance he refuses" })).toBeVisible();
  for (const [i, p] of renewals.players.entries()) {
    await expect(rows.nth(i).getByTestId("tiered-renewals-morale")).toContainText(`${p.morale!.value}, ${p.morale!.band}.`);
    // Stage 8B: a new career has traits, so the chance also shows loyalty's part of it (item 155).
    await expect(rows.nth(i).getByTestId("tiered-renewals-chance")).toHaveText(`${p.morale!.refusalPercent}% (morale ${p.morale!.value}${p.morale!.loyalty ? `, ${p.morale!.loyalty}` : ""})`);
  }
  await expect(page.getByTestId("tiered-renewals")).not.toContainText("Refused your offer");
  // Keep one player for one season (the computer's first suggestion, within the limits) and confirm.
  const keeps = [renewals.players.find((p) => p.suggestedKeep) ?? renewals.players[0]!];
  for (const p of keeps) {
    const choice = page.getByTestId(`tiered-renewals-choice-${p.playerId}`);
    await expect(choice).toBeEnabled({ timeout: 60_000 });
    await choice.selectOption("1");
  }
  await expect(page.getByTestId("tiered-renewals-confirm")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-renewals-confirm").click();
  await expect(page.getByTestId("tiered-renewals-done")).toBeVisible({ timeout: 120_000 });
  // Stage 8B: a new career is world state V17, whose renewals draw with the refusal V3 key (item 155).
  const refusers = keeps.filter((p) => tieredRenewalRefusesV3(`lcxxvi-tiered-${NEW_ID}`, 2, p.playerId, p.morale!.refusalPercent));
  const refusals = page.getByTestId("tiered-renewals-refusals");
  if (refusers.length === 0) await expect(refusals).toHaveText("Nobody refused.");
  else for (const p of refusers) await expect(refusals).toContainText(p.name);
  await checkReplies(page, new Set(view.players.map((p) => p.playerId)));
});

test("a career saved before morale offers it in the words of item 135, and shows it once added", async ({ page }) => {
  test.setTimeout(900_000);
  const { v14 } = await made8a();
  await importCareer(page, v14, "stage8a-v14.lcxxvi-world");
  const offer = page.getByTestId("tiered-morale-offer");
  await expect(offer).toBeVisible({ timeout: 240_000 });
  await expect(offer).toContainText(
    "Add morale, captains and team-mates. Your players' morale is worked out from last season's results, selections, contracts and promotions. Two things were not saved and count as neutral: international call-up squads and pay at the start of last season. Captains and friendships start this season. This cannot be undone.",
  );
  await page.getByTestId("tiered-add-morale").click();
  await expect(offer).toHaveCount(0, { timeout: 120_000 });
  await page.getByTestId("tiered-nav-squad").click();
  await expect(page.getByTestId("tiered-morale-table")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
});
