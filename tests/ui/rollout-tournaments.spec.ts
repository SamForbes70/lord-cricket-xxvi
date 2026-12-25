import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// Rollout step 5, slice 1 (docs/decisions/ADR-038-GAMEPLAY-MODEL-TOURNAMENTS.md). A tournament stored by main before the
// change (tests/fixtures/rollout-tournaments, written at c3371dc) carries on in a real browser on synthetic-alpha-01
// and reaches main's results, champion and stored bytes; a new T20 tournament records calibrated-t20-03, and a new
// one-day one records the one-day model instead (ADR 046, LC_TOURNAMENT_RUN_V3; tests/ui/rollout-odi-tournaments.spec.ts).
const DIR = "tests/fixtures/rollout-tournaments";
// JSON: line endings do not matter to the parser (Windows checkouts may hold CRLF).
const rows = JSON.parse(readFileSync(`${DIR}/stored-rows.json`, "utf8")) as { saveId: string; scope: string; key: string; payload: string; sha256: string }[];
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as Record<string, { finalResults: { resultText: string }[]; finalRowSha256: string; outcome: { teamId?: string } }>;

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

test("Rollout 5 a tournament stored before the change carries on unchanged on synthetic-alpha-01", async ({ page }) => {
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
  const card = page.getByTestId("tournament-user-rollout5-t20");
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole("button", { name: "Open run 1 (3 played)" }).click();
  const run = page.getByTestId("tournament-run");
  await expect(page.getByTestId("tournament-engine")).toHaveAttribute("data-engine", "synthetic-alpha-01");
  const want = expected["user-t20"]!;
  await run.getByRole("button", { name: "Play next match" }).click();
  const fixtures = page.getByTestId("tournament-fixtures").locator("li");
  await expect(fixtures.nth(3)).toContainText(want.finalResults[3]!.resultText, { timeout: 60_000 });
  await run.getByRole("button", { name: "Play all remaining" }).click();
  await expect(page.getByTestId("tournament-champion")).toBeVisible({ timeout: 120_000 });
  for (let i = 0; i < want.finalResults.length; i += 1) await expect(fixtures.nth(i)).toContainText(want.finalResults[i]!.resultText);
  // The run is written back as V1, to exactly the bytes main would have written.
  const stored = (await storedRuns(page)).find((r) => r.key === "run-rollout5-user")!;
  expect(JSON.parse(stored.payload).schemaId).toBe("LC_TOURNAMENT_RUN_V1");
  expect(stored.sha256).toBe(want.finalRowSha256);
  expect(createHash("sha256").update(stored.payload).digest("hex")).toBe(want.finalRowSha256);
  // Every other stored run is untouched.
  for (const original of rows.filter((r) => r.scope === "TOURNAMENT_RUNS_V1" && r.key !== "run-rollout5-user"))
    expect((await storedRuns(page)).find((r) => r.key === original.key)?.payload).toBe(original.payload);
  expect(pageErrors).toEqual([]);
});

test("Rollout 5 a new T20 tournament records calibrated-t20-03 and a new one-day series records the one-day model", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tournaments");
  await expect(page.getByTestId("tournament-engines")).toHaveAttribute("data-engine", "calibrated-t20-03 calibrated-odi-01", { timeout: 30_000 });
  await page.getByRole("button", { name: "Start Northern T20 League" }).click();
  const run = page.getByTestId("tournament-run");
  await expect(page.getByTestId("tournament-engine")).toHaveAttribute("data-engine", "calibrated-t20-03");
  await run.getByRole("button", { name: "Play next match" }).click();
  await expect(page.getByTestId("tournament-fixtures").locator("li").first()).not.toContainText("Not played yet.", { timeout: 60_000 });
  const t20 = (await storedRuns(page)).map((r) => JSON.parse(r.payload)).find((r) => r.competitionId === "northern-t20-league");
  expect(t20).toMatchObject({ schemaId: "LC_TOURNAMENT_RUN_V2", modelId: "calibrated-t20-03" });
  expect(t20.results).toHaveLength(1);

  await run.getByRole("button", { name: "All tournaments" }).click();
  await page.getByRole("button", { name: "Start Larchwood v Westmere one-day series" }).click();
  // ADR 046: a new one-day run is LC_TOURNAMENT_RUN_V3 on calibrated-odi-01, never on the T20 model.
  await expect(page.getByTestId("tournament-engine")).toHaveAttribute("data-engine", "calibrated-odi-01");
  const odi = (await storedRuns(page)).map((r) => JSON.parse(r.payload)).find((r) => r.competitionId === "larchwood-westmere-series");
  expect(odi).toMatchObject({ schemaId: "LC_TOURNAMENT_RUN_V3", modelId: "calibrated-odi-01", odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2" });
  expect(pageErrors).toEqual([]);
});
