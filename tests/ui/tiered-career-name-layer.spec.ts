import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";
import { inEveryMatchTab } from "../helpers/match-tabs.js";

/**
 * The optional name layer (owner decisions of 17 December 2026): at a new three-tier career the user chooses between
 * the fictional names (the default) and the Australian domestic names, which are altered names of real clubs and
 * players and so not fictional. With the layer the club choice, the masthead, the Squad screen and a player's page show
 * the layer's names; the Squad screen shows the club list's details, with the listed captain marked as information only
 * and not the game's captain. Without the choice the picker is the fictional one, as before.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const layer = JSON.parse(read("packages/data/worlds/australian-domestic-names-24-01.json").toString("utf8")) as {
  clubs: { teamId: string; name: string; competition: string; listedClubId: string; listedCaptain: string }[];
  players: { playerId: string; name: string; listedPlayerId: string }[];
};
const world = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.json").toString("utf8")) as {
  teams: { teamId: string; name: string; squadIds: string[] }[]; players: { playerId: string; name: string }[]; grounds: { groundId: string; name: string }[];
};
const layerNames = new Set([...layer.players.map((p) => p.name), ...layer.clubs.map((c) => c.name)]);
/** Every fictional club, ground and starting-player name the layer replaces (none of them may show in a V16 career). */
const fictionalNames = [...world.players.map((p) => p.name), ...world.teams.map((t) => t.name), ...world.grounds.map((g) => g.name)].filter((n) => !layerNames.has(n));
const shownFictional = (text: string) => fictionalNames.filter((n) => new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(text));

/** Plays the user's side with the match screen's own controls ("Finish match" when the user has no decision), as stage 4C does. */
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
const CLUB = "team-11";

// Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

test("a new career with the Australian domestic names shows them, and the listed captain as information only", async ({ page }) => {
  test.setTimeout(600_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tiered-career");
  const button = page.getByTestId(`tiered-club-${CLUB}`);
  await expect(button).toBeEnabled({ timeout: 60_000 });
  const fictional = world.teams.find((t) => t.teamId === CLUB)!.name;
  const club = layer.clubs.find((c) => c.teamId === CLUB)!;
  // The default is the fictional names.
  await expect(page.getByTestId("tiered-names-fictional")).toBeChecked();
  await expect(button).toContainText(fictional);
  await page.getByTestId("tiered-names-australian").check();
  await expect(page.getByTestId("tiered-names-note")).toContainText("not fictional");
  await expect(button).toContainText(club.name, { timeout: 60_000 });
  await expect(button).toContainText(`${club.competition}`);
  await button.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(club.name, { timeout: 240_000 });
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1");

  await page.getByTestId("tiered-nav-squad").click();
  const panel = page.getByTestId("tiered-name-layer");
  await expect(panel).toBeVisible({ timeout: 60_000 });
  await expect(panel).toContainText(club.listedClubId);
  await expect(page.getByTestId("tiered-listed-captain")).toContainText(club.listedCaptain);
  await expect(page.getByTestId("tiered-listed-captain")).toContainText("not the game's captain");
  await expect(page.getByTestId("tiered-listed-players").getByRole("row")).toHaveCount(21);
  const first = world.teams.find((t) => t.teamId === CLUB)!.squadIds[0]!;
  const entry = layer.players.find((p) => p.playerId === first)!;
  await expect(page.getByTestId("tiered-squad-table")).toContainText(entry.name);
  await page.locator(`#tiered-player-link-squad-${first}`).click();
  await expect(page.getByRole("heading", { name: `Player: ${entry.name}` })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("tiered-player-listed")).toContainText(entry.listedPlayerId);
  expect(pageErrors).toEqual([]);
});

test("the match screen of a career with the Australian domestic names shows the layer's names and none of the fictional ones", async ({ page }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await dryStart(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-names-australian").check();
  const club = layer.clubs.find((c) => c.teamId === "team-17")!;
  await expect(page.getByTestId("tiered-club-team-17")).toContainText(club.name, { timeout: 60_000 });
  await page.getByTestId("tiered-club-team-17").click();
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 240_000 });
  await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.");
  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  const own = world.teams.find((t) => t.teamId === "team-17")!.squadIds.map((id) => layer.players.find((p) => p.playerId === id)!.name);
  /** Everything the match shows, one tab after another. */
  const matchText = async () => {
    const shown: string[] = [];
    await inEveryMatchTab(page, async () => { shown.push(await page.locator("body").innerText()); });
    return shown.join("\n");
  };
  let text = await matchText();
  expect(text).toContain(club.name);
  expect(shownFictional(text)).toEqual([]);
  await playToEnd(page);
  text = await matchText();
  expect(own.filter((name) => text.includes(name)).length).toBeGreaterThanOrEqual(5);
  expect(shownFictional(text)).toEqual([]);
  await page.getByRole("button", { name: "Return result to career" }).click();
  await expect(page).toHaveURL(/#tiered-career$/, { timeout: 60_000 });
  await expect(page.getByTestId("tiered-status")).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 240_000 });
  // The replay of the same match, and a ball's "Why?", show the layer's names too.
  await page.getByTestId("tiered-nav-results").click();
  await page.getByTestId("tiered-results").locator("tbody tr.managed-fixture").getByRole("button", { name: /^View replay, round 1: / }).click();
  await expect(page.getByTestId("tiered-replay")).toContainText("You played this match.", { timeout: 60_000 });
  text = await page.locator("body").innerText();
  expect(own.some((name) => text.includes(name))).toBe(true);
  expect(shownFictional(text)).toEqual([]);
  expect(pageErrors).toEqual([]);
});
