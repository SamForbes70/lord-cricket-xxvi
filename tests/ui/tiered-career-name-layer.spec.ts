import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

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
const world = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.json").toString("utf8")) as { teams: { teamId: string; name: string; squadIds: string[] }[] };
const CLUB = "team-11";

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
