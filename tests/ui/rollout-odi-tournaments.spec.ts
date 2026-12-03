import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// One-day tournament rollout (docs/decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md). A new one-day tournament
// records calibrated-odi-01 and the one-day autopilot V2 (LC_TOURNAMENT_RUN_V3), says so, and its match on the match
// screen is on calibrated-odi-01. A one-day run stored by main before the change (tests/fixtures/odi-tournaments,
// written at 2e2b98e) carries on in a real browser on synthetic-alpha-01 and reaches main's results and stored bytes.
const DIR = "tests/fixtures/odi-tournaments/main-2e2b98e";
const ENGINE = "Match engine: calibrated one-day 2026 (calibrated-odi-01).";
// JSON: line endings do not matter to the parser (Windows checkouts may hold CRLF).
const rows = JSON.parse(readFileSync(`${DIR}/stored-rows.json`, "utf8")) as { saveId: string; scope: string; key: string; payload: string; sha256: string }[];
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as Record<string, { finalResults: { resultText: string }[]; finalRowSha256: string }>;

/** The stored run rows, read straight from IndexedDB. */
async function storedRuns(page: Page): Promise<{ key: string; payload: string; sha256: string }[]> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("lord-cricket-xxvi");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction("projections", "readonly").objectStore("projections").getAll();
          request.onsuccess = () => {
            resolve((request.result as { scope: string; key: string; payload: string; sha256: string }[]).filter((r) => r.scope === "TOURNAMENT_RUNS_V1"));
            open.result.close();
          };
          request.onerror = () => reject(request.error);
        };
      }),
  );
}

test("One-day tournaments: a new series records calibrated-odi-01 and the autopilot V2, and its match is on that engine", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tournaments");
  await expect(page.getByTestId("tournament-engines")).toContainText("a new one-day one plays every match on calibrated one-day 2026 (calibrated-odi-01)", { timeout: 30_000 });
  const card = page.getByTestId("tournament-larchwood-westmere-series");
  await card.getByLabel("Your team").selectOption("team-07");
  await card.getByRole("button", { name: "Start Larchwood v Westmere one-day series" }).click();
  const run = page.getByTestId("tournament-run");
  await expect(page.getByTestId("tournament-engine")).toContainText(ENGINE);
  const stored = (await storedRuns(page)).map((r) => JSON.parse(r.payload)).find((r) => r.competitionId === "larchwood-westmere-series");
  expect(stored).toMatchObject({ schemaId: "LC_TOURNAMENT_RUN_V3", modelId: "calibrated-odi-01", odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2" });
  expect(stored.results).toHaveLength(0);

  // The player's fixture is played on the match screen, on the run's engine.
  await run.getByRole("button", { name: "Play this match yourself" }).click();
  await expect(page).toHaveURL(/#exhibition$/);
  await expect(page.getByTestId("tournament-banner")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-odi-01", { timeout: 60_000 });
  expect(pageErrors).toEqual([]);
});

test("One-day tournaments: a computer-run match of a new series is recorded on its V3 run", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tournaments");
  await page.getByRole("button", { name: "Start Larchwood v Westmere one-day series" }).click();
  const run = page.getByTestId("tournament-run");
  await expect(page.getByTestId("tournament-engine")).toContainText(ENGINE, { timeout: 30_000 });
  await run.getByRole("button", { name: "Play next match" }).click();
  await expect(page.getByTestId("tournament-fixtures").locator("li").first()).not.toContainText("Not played yet.", { timeout: 60_000 });
  const stored = (await storedRuns(page)).map((r) => JSON.parse(r.payload)).find((r) => r.competitionId === "larchwood-westmere-series");
  expect(stored).toMatchObject({ schemaId: "LC_TOURNAMENT_RUN_V3", modelId: "calibrated-odi-01", odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2" });
  expect(stored.results).toHaveLength(1);
  expect(pageErrors).toEqual([]);
});

test("One-day tournaments: an auctioned one-day run stored by main carries on unchanged on synthetic-alpha-01", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tournaments");
  await expect(page.getByRole("list", { name: "Tournaments" }).locator("> li")).toHaveCount(4, { timeout: 30_000 });
  // Store main's rows exactly as that build wrote them, then reload so the screen reads them.
  await page.evaluate(
    (seed) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("lord-cricket-xxvi");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("projections", "readwrite");
          for (const row of seed) tx.objectStore("projections").put(row);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    rows,
  );
  await page.reload();
  const card = page.getByTestId("tournament-user-oditour-auction");
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole("button", { name: "Open run 1 (1 played)" }).click();
  const run = page.getByTestId("tournament-run");
  await expect(page.getByTestId("tournament-engine")).toContainText("synthetic alpha (synthetic-alpha-01)");
  const want = expected["auction-odi"]!;
  // The auction made the player Ember Plains' manager, so the run stops before their matches: simulate those too, one
  // fixture at a time, as main's continuation did.
  const champion = page.getByTestId("tournament-champion");
  for (let played = 1; played < want.finalResults.length; played += 1) {
    const simulateMine = run.getByRole("button", { name: "Simulate it instead" });
    const next = run.getByRole("button", { name: "Play next match" });
    await expect(simulateMine.or(next)).toBeVisible({ timeout: 60_000 });
    await expect(simulateMine.or(next)).toBeEnabled({ timeout: 60_000 });
    await ((await simulateMine.isVisible()) ? simulateMine : next).click();
    await expect(page.getByTestId("tournament-fixtures").locator("li").nth(played)).not.toContainText("Not played yet.", { timeout: 60_000 });
  }
  await expect(champion).toBeVisible({ timeout: 60_000 });
  const fixtures = page.getByTestId("tournament-fixtures").locator("li");
  for (let i = 0; i < want.finalResults.length; i += 1) await expect(fixtures.nth(i)).toContainText(want.finalResults[i]!.resultText);
  // The run is written back as V1, to exactly the bytes main would have written.
  const stored = (await storedRuns(page)).find((r) => r.key === "run-oditour-auction")!;
  expect(JSON.parse(stored.payload).schemaId).toBe("LC_TOURNAMENT_RUN_V1");
  expect(stored.sha256).toBe(want.finalRowSha256);
  expect(createHash("sha256").update(stored.payload).digest("hex")).toBe(want.finalRowSha256);
  // Every other stored run is untouched.
  for (const original of rows.filter((r) => r.scope === "TOURNAMENT_RUNS_V1" && r.key !== "run-oditour-auction"))
    expect((await storedRuns(page)).find((r) => r.key === original.key)?.payload).toBe(original.payload);
  expect(pageErrors).toEqual([]);
});
