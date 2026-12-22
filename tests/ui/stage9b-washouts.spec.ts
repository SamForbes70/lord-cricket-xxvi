import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { PERSISTENT_WORLD_STATE_V19_VERSION } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed } from "@lcxxvi/persistence/tiered-portable";
import { createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { createTieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * Plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUTS.md; owner items 171 and 206): wash-outs in the three-tier
 * career's pages. A world state V20 career whose club's round 1 fixture is washed out (the career id was found by trying
 * ids in order) is made in Node with the page's own runtime and exported at its opening. The page imports it: the
 * forecast shows for the club's fixture and its tier, "Play match" gives the abandonment and opens no match screen, the
 * table shows the no result and 1 point, a reload, an export and an import keep it, and no view gave the draw away. A
 * world state V19 career offers the upgrade.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const WET_FIRST = "9b00000000000005";
const CLUB = "team-12";
const AT = "2027-03-01T00:00:00.000Z";
const WORLD = {
  worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
};

async function importCareer(page: Page, bytes: Uint8Array, name: string) {
  await page.goto("/#tiered-career");
  await expect(page.getByTestId(`tiered-club-${CLUB}`)).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name, mimeType: "application/zip", buffer: Buffer.from(bytes) });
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

test("the forecast shows, a washed-out fixture is abandoned without a match screen, and the no result is kept", async ({ page }) => {
  test.setTimeout(900_000);
  let clock = 1_000;
  const runtime = createTieredRuntime({
    ...WORLD, store: new MemoryTieredWorldStore(), ownerId: "stage9b-ui", now: () => (clock += 1), isoNow: () => AT, newId: () => WET_FIRST,
    turn: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
  });
  const view = await runtime.create(CLUB);
  const opening = (await runtime.exportCareer(() => undefined)).bytes;
  const own = view.weather!.fixtures.find((f) => f.isUser)!;
  const result = `${own.home} v ${own.away}: abandoned without a ball (rain). No result, 1 point each.`;
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await recordViews(page);
  await importCareer(page, opening, "stage9b-opening.lcxxvi-world");
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("The season starts on", { timeout: 240_000 });

  await expect(page.getByTestId("tiered-forecast-own")).toHaveText("Wet: about a 39% chance of no play.", { timeout: 60_000 });
  await expect(page.getByTestId("tiered-forecast-list").getByRole("listitem")).toHaveCount(4);
  await expect(page.getByTestId("tiered-forecast")).toContainText("Wash-outs are fictional: each fixture has a 5% chance. The forecast is a guide, not a promise.");
  await expect(page.getByText("abandoned without a ball")).toHaveCount(0);

  await page.getByTestId("tiered-pick-for-me").click();
  await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked");
  await page.getByTestId("tiered-play-match").click();
  await expect(page.getByTestId("tiered-abandoned")).toHaveText(result, { timeout: 240_000 });
  await expect(status).toContainText("Saved after the matches of");
  expect(new URL(page.url()).hash).toBe("#tiered-career");
  await expect(page.getByText(`Round 1: ${result}`)).toBeVisible();

  const ownRow = page.getByTestId("tiered-table").getByRole("row").filter({ hasText: view.clubName });
  const cells = async () => (await ownRow.getByRole("cell").allInnerTexts()).join(" ");
  // Played 1, won 0, lost 0, tied 0, no result 1, points 1, net run rate none.
  expect(await cells()).toContain("1 0 0 0 1 1 none");

  // A reload, then an export and an import, keep the wash-out.
  await page.reload();
  await expect(page.getByText(`Round 1: ${result}`)).toBeVisible({ timeout: 120_000 });
  await page.getByTestId("tiered-export").click();
  const link = page.getByRole("link", { name: /^Download / });
  await expect(link).toBeVisible({ timeout: 240_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const file = readFileSync((await download.path())!);
  await page.getByTestId("tiered-import").setInputFiles({ name: "stage9b-again.lcxxvi-world", mimeType: "application/zip", buffer: file });
  await expect(page.getByTestId("tiered-import")).toBeEnabled({ timeout: 240_000 });
  await expect(page.getByText(`Round 1: ${result}`)).toBeVisible();
  expect(await cells()).toContain("1 0 0 0 1 1 none");

  // Before the day no view told the wash-out; the forecast is a fixture id and a band only.
  const views = (await page.evaluate(() => (window as unknown as { __lcxxviViews: string[] }).__lcxxviViews)).map((raw) => JSON.parse(raw) as TieredView);
  expect(views.length).toBeGreaterThan(0);
  for (const v of views) for (const f of v.weather!.forecasts) expect(Object.keys(f).sort()).toEqual(["band", "fixtureId"]);
  expect(pageErrors).toEqual([]);
});

test("a career saved before wash-outs offers them at a season opening", async ({ page }) => {
  test.setTimeout(600_000);
  const { world, nationPack } = verifyTieredWorldBytes(WORLD.worldBytes, WORLD.manifest, WORLD.nationBytes);
  const old = createNewTieredWorldState({
    worldId: "world-stage9b-v19", careerId: "career-stage9b-v19", baseSeed: "lcxxvi-tiered-stage9b-v19", startDate: "2027-03-01", world, nationPack, controlledTeamId: CLUB,
    worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION,
  });
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  await repo.acquireLease("s", "o", 1_000);
  await repo.commit({ saveId: "s", kind: "AUTO", title: "V19", expectedRevision: null, state: old.state, ownerId: "o", now: 1_000, updatedAt: AT, rosterPacks: [old.seasonPack] });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await importCareer(page, await exportPortableCurrentStreamed(repo, "s", AT), "stage9b-v19.lcxxvi-world");
  const offer = page.getByTestId("tiered-weather-offer");
  await expect(offer).toBeVisible({ timeout: 240_000 });
  await expect(offer).toContainText("fictional 5% chance of being abandoned without a ball");
  await expect(offer).toContainText("This cannot be undone.");
  await expect(page.getByTestId("tiered-forecast")).toHaveCount(0);
  await page.getByTestId("tiered-add-weather").click();
  await expect(offer).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("tiered-forecast-own")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-status")).toContainText("The season starts on");
  expect(pageErrors).toEqual([]);
});
