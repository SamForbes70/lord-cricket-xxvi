import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * Plan step 7, stage 7D (docs/pavilion/step7/STAGE7D_TARGETED_SCOUTING.md; owner items 93 to 96): picking scouting
 * targets at a season opening, with the keyboard. Every club starts a career with no cash, so a new world state V13
 * career's first season and its auction (the user drops out of every lot) are played in Node with the page's own
 * runtime (in memory) for team-23 (a tier 3 club that wins its title bonus on this seed), and season 2's opening is exported as V14. The page imports it, shows the Scouting screen's
 * targeted scouting panel (the slots, the 50k fee, the club's cash), picks players from two groups with the keyboard
 * only, up to the slots, buys them and shows them as targeted, by range only. A reload keeps them, and no more can be
 * bought once the slots are used.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

async function seasonTwoExport(): Promise<{ bytes: Uint8Array; view: TieredView }> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "stage7d-targets-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "stage7dtargetsui01",
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  let view = await runtime.create("team-23");
  // Season 1: a target slot, but no cash to pay for one.
  expect(view.scouting?.targeting?.canPick).toBe(false);
  while (!view.auction) view = await runtime.advance(() => undefined);
  // Stage 7F: a new career's renewals come first; every expiring player is left to the computer's usual rule.
  await runtime.renewals({ decisions: [], confirm: true });
  let step = await runtime.auction(null);
  while (!step.view) step = await runtime.auction("D");
  view = step.view;
  return { bytes: (await runtime.exportCareer(() => undefined)).bytes, view };
}

async function pressUntilFocused(page: Page, testId: string) {
  for (let i = 0; i < 400; i += 1) {
    if (await page.getByTestId(testId).evaluate((el) => el === document.activeElement || el.contains(document.activeElement))) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Could not reach ${testId} with the keyboard`);
}

test("targeted scouting: pick targets at season 2's opening with the keyboard, within the slots and cash, and keep them over a reload", async ({ page }) => {
  test.setTimeout(1_200_000);
  const { bytes, view } = await seasonTwoExport();
  const t = view.scouting!.targeting!;
  expect(t.canPick).toBe(true);
  const slots = t.slotsLeft;
  expect(slots).toBeGreaterThanOrEqual(1);

  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "stage7d.lcxxvi-world", mimeType: "application/zip", buffer: Buffer.from(bytes) });
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 2 (2028)", { timeout: 240_000 });

  await page.getByTestId("tiered-nav-scouting").click();
  const panel = page.getByTestId("tiered-targets");
  await expect(panel).toBeVisible({ timeout: 60_000 });
  await expect(panel.getByRole("heading", { name: "Targeted scouting" })).toBeVisible();
  await expect(panel).toContainText(`target ${slots === 1 ? "slot" : "slots"} this season, ${slots} left. Each target costs $50k from club cash`);
  await expect(panel).toContainText("No targets this season.");
  const buy = page.getByTestId("tiered-buy-targets");
  await expect(buy).toBeDisabled();

  // The first group is the free agents: tick one with the keyboard (Space).
  const group = page.getByTestId("tiered-target-group");
  await expect(group.locator("option").first()).toHaveText("Free agents");
  const players = page.getByTestId("tiered-target-players");
  await pressUntilFocused(page, "tiered-target-players");
  await expect(players.locator("input:focus")).toHaveCount(1);
  await page.keyboard.press(" ");
  await expect(players.locator("input:checked")).toHaveCount(1);
  const first = ((await players.locator("li", { has: page.locator("input:checked") }).textContent()) ?? "").split(":")[0]!.trim();
  expect(first).not.toBe("");

  // A second, from another club's squad, chosen in the select with the keyboard (when the slots allow).
  let second: string | null = null;
  if (slots >= 2) {
    await group.focus();
    await page.keyboard.press("ArrowDown");
    await expect(group).not.toHaveValue("0");
    await pressUntilFocused(page, "tiered-target-players");
    await page.keyboard.press(" ");
    second = ((await players.locator("li", { has: page.locator("input:checked") }).first().textContent()) ?? "").split(":")[0]!.trim();
  }
  const picked = second ? 2 : 1;
  await expect(buy).toHaveText(`Buy ${picked} ${picked === 1 ? "target" : "targets"} for $${picked * 50}k`);
  // Once the slots are full, the other boxes cannot be ticked.
  if (picked === slots) await expect(players.locator("input:not(:checked)").first()).toBeDisabled();

  await pressUntilFocused(page, "tiered-buy-targets");
  await page.keyboard.press("Enter");
  const list = page.getByTestId("tiered-target-list");
  await expect(list.locator("li")).toHaveCount(picked, { timeout: 60_000 });
  await expect(list).toContainText(`${first} (Free agent): Batting `);
  if (second) await expect(list).toContainText(second);
  // Ranges only: every target shows "low to high" for its ratings.
  for (const text of await list.locator("li").allTextContents()) expect(text).toMatch(/Batting \d+ to \d+/);
  await expect(panel).toContainText(`${slots - picked} left`);

  // A reload keeps the targets.
  await page.reload();
  await expect(status).toContainText("Season 2 (2028)", { timeout: 120_000 });
  await page.getByTestId("tiered-nav-scouting").click();
  await expect(page.getByTestId("tiered-target-list").locator("li")).toHaveCount(picked, { timeout: 60_000 });
  if (picked === slots) await expect(page.getByTestId("tiered-target-players")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
