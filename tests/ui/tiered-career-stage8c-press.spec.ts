import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { PERSISTENT_WORLD_STATE_V17_VERSION } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed } from "@lcxxvi/persistence/tiered-portable";
import { createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { createTieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";
import { formatGameDate } from "../../apps/web/src/career/format.js";

/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS.md; owner items 172, 173 and 177 to 181): press conferences
 * in the three-tier career's pages. A new world state V18 career is made in Node with the page's own runtime, played
 * match day by match day until a conference asks about a player's slump, and exported at its opening. The page imports
 * the opening and plays the same days: the first conference is left to the assistant by playing on, the slump
 * conference is answered with the promise of a place (A to every question), the lines are the runtime's, a reload shows
 * the same lines, and the next selection room shows the promise. A world state V17 career offers the upgrade in the
 * words of design 8.2. Every view the worker sends carries the club's own press lines only.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const NEW_ID = "stage8cpress00001";
const CLUB = "team-17";
const MAX_DAYS = 12;
const WORLD = {
  worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
};

type Made = { opening: Uint8Array; v17: Uint8Array; dates: string[]; answered: TieredView; slump: boolean; squad: Set<string> };

async function careers(): Promise<Made> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    ...WORLD, store: new MemoryTieredWorldStore(), ownerId: "stage8c-press-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => NEW_ID,
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  const view = await runtime.create(CLUB);
  const opening = (await runtime.exportCareer(() => undefined)).bytes;
  // Play on until a conference after the first asks about a slump (the promise); the first is left to the assistant.
  const dates: string[] = [];
  let v = view;
  let firstOpen = false;
  let slump = false;
  for (let day = 1; day <= MAX_DAYS; day += 1) {
    v = await runtime.advance(() => undefined);
    dates.push(v.date);
    const open = v.press?.open ?? null;
    if (!open) continue;
    if (!firstOpen) { firstOpen = true; continue; }
    slump = open.questions.some((q) => q.topic === "SLUMP");
    if (slump || day === MAX_DAYS) break;
  }
  const answered = await runtime.answerPress(v.press!.open!.questions.map(() => 0));
  // A world state V17 career at its opening, saved before press conferences.
  const { world, nationPack } = verifyTieredWorldBytes(WORLD.worldBytes, WORLD.manifest, WORLD.nationBytes);
  const old = createNewTieredWorldState({
    worldId: "world-stage8c-v17", careerId: "career-stage8c-v17", baseSeed: "lcxxvi-tiered-stage8c-v17", startDate: "2027-03-01", world, nationPack, controlledTeamId: CLUB,
    worldStateVersion: PERSISTENT_WORLD_STATE_V17_VERSION,
  });
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  await repo.acquireLease("s", "o", 1_000);
  await repo.commit({ saveId: "s", kind: "AUTO", title: "V17", expectedRevision: null, state: old.state, ownerId: "o", now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [old.seasonPack] });
  const v17 = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
  return { opening, v17, dates, answered, slump, squad: new Set(view.players.map((p) => p.name)) };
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
const made8c = async () => (made ??= await careers());

test("a conference left to the assistant by playing on, one answered with a promise, the same lines after a reload", async ({ page }) => {
  test.setTimeout(1_500_000);
  const { opening, dates, answered, slump, squad } = await made8c();
  const last = answered.press!.season.at(-1)!;
  expect(last.source).toBe("USER");
  // The fixed career id gives a slump question after 11 match days, and the next match day is the club's.
  expect(slump).toBe(true);
  expect(answered.userMatch).not.toBeNull();
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordViews(page);
  await importCareer(page, opening, "stage8c-opening.lcxxvi-world");
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1", { timeout: 240_000 });

  for (const date of dates) {
    await page.getByTestId("tiered-advance").click();
    await expect(status).toContainText(`Saved after the matches of ${formatGameDate(date)}.`, { timeout: 240_000 });
  }
  // The open conference: its questions as radio groups, answered A with the keyboard-reachable radios.
  const panel = page.getByTestId("tiered-press");
  await expect(panel).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-press-match")).toHaveText(new RegExp(`After round ${last.roundNumber} on ${formatGameDate(last.date)}: `));
  for (let i = 0; i < last.questions.length; i += 1) await page.getByTestId(`tiered-press-q${i}-a0`).check();
  await page.getByTestId("tiered-press-save").click();
  await expect(page.getByTestId("tiered-press-answers")).toBeVisible({ timeout: 120_000 });
  await expect(panel).toContainText("Answered by you.");
  const lines = page.getByTestId("tiered-press-lines");
  if (last.lines.length === 0) await expect(lines).toHaveText("No change to morale.");
  else for (const l of last.lines) await expect(lines).toContainText(l);
  await expect(page.getByTestId("tiered-press-promise")).toHaveText(answered.press!.promise!);

  // A reload continues from the save: the same lines; the first conference was answered by the assistant.
  await page.reload();
  await expect(status).toContainText(`Saved after the matches of ${formatGameDate(dates.at(-1)!)}.`, { timeout: 120_000 });
  for (const l of last.lines) await expect(page.getByTestId("tiered-press-lines")).toContainText(l);
  await page.getByTestId("tiered-nav-squad").click();
  const season = page.getByTestId("tiered-press-season");
  await expect(season).toBeVisible({ timeout: 60_000 });
  const first = answered.press!.season[0]!;
  await expect(page.getByTestId(`tiered-press-season-${first.fixtureId}`)).toContainText("Answered by the assistant.");

  // Every view: the club's own press lines only (a player's name of the club's squad, or the squad line).
  const views = await page.evaluate(() => (window as unknown as { __lcxxviViews: string[] }).__lcxxviViews);
  expect(views.length).toBeGreaterThan(0);
  for (const raw of views) {
    const v = JSON.parse(raw) as TieredView;
    for (const c of v.press?.season ?? []) for (const l of c.lines) expect(l.startsWith("Squad: ") || squad.has(l.slice(0, l.indexOf(": ")))).toBe(true);
    expect(raw).not.toMatch(/"(pressSha256|totals|traits)"/);
  }
  expect(pageErrors).toEqual([]);
});

test("a career saved before press conferences offers them in the words of design 8.2", async ({ page }) => {
  test.setTimeout(900_000);
  const { v17 } = await made8c();
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await importCareer(page, v17, "stage8c-v17.lcxxvi-world");
  const offer = page.getByTestId("tiered-press-offer");
  await expect(offer).toBeVisible({ timeout: 240_000 });
  await expect(offer).toContainText("After each of the club's tier matches the press asks one or two questions");
  await expect(offer).toContainText("This cannot be undone.");
  await page.getByTestId("tiered-add-press").click();
  await expect(offer).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("tiered-status")).toContainText("The season starts on");
  expect(pageErrors).toEqual([]);
});
