import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { PERSISTENT_WORLD_STATE_V11_VERSION } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed } from "@lcxxvi/persistence/tiered-portable";
import { createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";

/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md; owner decision 78): a three-tier career saved before the
 * pre-season auction (world state V11) is offered the auction at a season opening, as the user's choice. A V11 career
 * at season 1's opening is made in Node and exported (export V12); the page imports it, shows the offer on Home, and
 * the user takes it with the keyboard. The offer then goes, a reload keeps the upgrade (no offer, no way back), and
 * the season plays on. Closing an upgraded season with its auction is checked in tests/unit/tiered-user-match.test.ts.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

async function v11OpeningExport(): Promise<Uint8Array> {
  const { world, nationPack } = verifyTieredWorldBytes(
    new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
  );
  const created = createNewTieredWorldState({
    worldId: "world-step6-upgrade-ui", careerId: "career-step6-upgrade-ui", baseSeed: "lcxxvi-step6-upgrade-ui-v1", startDate: "2027-03-01",
    world, nationPack, controlledTeamId: "team-17", worldStateVersion: PERSISTENT_WORLD_STATE_V11_VERSION,
  });
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  const saveId = "tiered-step6upgradeui";
  await repo.acquireLease(saveId, "step6-upgrade-ui", 1_000);
  await repo.commit({
    saveId, kind: "AUTO", title: "Step 6 upgrade", expectedRevision: null, state: created.state, ownerId: "step6-upgrade-ui", now: 1_000,
    updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [created.seasonPack],
  });
  return exportPortableCurrentStreamed(repo, saveId, "2027-03-01T00:00:00.000Z");
}

test("a V11 career is offered the pre-season auction at a season opening and takes it with the keyboard", async ({ page }) => {
  test.setTimeout(600_000);
  const bytes = await v11OpeningExport();
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "step6-v11.lcxxvi-world", mimeType: "application/zip", buffer: Buffer.from(bytes) });
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("The season starts on", { timeout: 120_000 });

  // The offer: on Home, at the season opening, explained, and only offered.
  const offer = page.getByTestId("tiered-auction-offer");
  await expect(offer).toBeVisible();
  await expect(offer).toContainText("This cannot be undone.");
  await expect(page.getByTestId("tiered-advance")).toHaveText("Let the computer play your match");

  // Taken with the keyboard: the offer goes and the page's heading takes the focus.
  const add = page.getByTestId("tiered-add-auction");
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(offer).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 2, name: "Home" })).toBeFocused();
  await expect(status).toContainText("The season starts on");

  // A reload keeps the upgrade: no offer again.
  await page.reload();
  await expect(status).toContainText("The season starts on", { timeout: 120_000 });
  await expect(page.getByTestId("tiered-auction-offer")).toHaveCount(0);

  // The upgraded season plays on.
  await page.getByTestId("tiered-advance").click();
  await expect(status).toContainText("Saved after the matches of", { timeout: 240_000 });
  await expect(page.getByTestId("tiered-auction-offer")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
