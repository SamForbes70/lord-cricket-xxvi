import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// Rollout step 5, slice 2 (docs/decisions/ADR-039-GAMEPLAY-MODEL-RAIN.md). Rain and player-review matches stored by main
// before the change (tests/fixtures/rollout-rain, written at c3371dc) open and finish in a real browser on
// synthetic-alpha-01 with main's results and stored bytes; a new T20 match records calibrated-t20-03 and, since ADR 047,
// a new one-day one calibrated-odi-01.
const DIR = "tests/fixtures/rollout-rain";
// JSON: line endings do not matter to the parser (Windows checkouts may hold CRLF).
const rows = JSON.parse(readFileSync(`${DIR}/stored-rows.json`, "utf8")) as { saveId: string; scope: string; key: string; payload: string; sha256: string }[];
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as Record<string, { final: { resultText: string; rowSha256: string } }>;

async function storedRain(page: Page): Promise<{ key: string; payload: string; sha256: string }[]> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("lord-cricket-xxvi");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction("projections", "readonly").objectStore("projections").getAll();
          request.onsuccess = () => {
            resolve((request.result as { scope: string; key: string; payload: string; sha256: string }[]).filter((r) => r.scope === "RAIN_MATCHES_V1"));
            open.result.close();
          };
          request.onerror = () => reject(request.error);
        };
      }),
  );
}

test("Rollout 5 rain matches stored before the change finish unchanged on synthetic-alpha-01", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#rain");
  await expect(page.getByText("No rain matches yet.")).toBeVisible({ timeout: 30_000 });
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
  for (const [name, gameId] of [["t20-rain-reviews", "rain-rollout5-t20-drs"], ["odi-rain", "rain-rollout5-odi"]] as const) {
    await page.reload();
    const record = page.getByTestId(`rain-record-${gameId}`);
    await expect(record).toContainText("synthetic alpha (synthetic-alpha-01)", { timeout: 30_000 });
    await record.getByRole("button", { name: "Open" }).click();
    await expect(page.getByTestId("rain-engine")).toContainText("synthetic alpha (synthetic-alpha-01)", { timeout: 60_000 });
    await page.getByRole("button", { name: "Simulate to the end" }).click();
    await expect(page.getByTestId("rain-result")).toHaveText(expected[name]!.final.resultText, { timeout: 120_000 });
    const stored = (await storedRain(page)).find((r) => r.key === gameId)!;
    expect(stored.sha256).toBe(expected[name]!.final.rowSha256);
    expect(createHash("sha256").update(stored.payload).digest("hex")).toBe(expected[name]!.final.rowSha256);
    await page.getByRole("button", { name: "Back to rain matches" }).click();
  }
  // The matches not opened are untouched.
  for (const original of rows.filter((r) => r.key !== "rain-rollout5-t20-drs" && r.key !== "rain-rollout5-odi"))
    expect((await storedRain(page)).find((r) => r.key === original.key)?.payload).toBe(original.payload);
  expect(pageErrors).toEqual([]);
});

// ADR 047: a new one-day rain match now records calibrated-odi-01 (LC_EXTRA_RULES_RECORD_V3); before, it stayed V1.
test("Rollout 5 a new T20 rain match records calibrated-t20-03 and a new one-day one calibrated-odi-01", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#rain");
  await expect(page.getByTestId("rain-new-engine")).toContainText("calibrated 2026 (calibrated-t20-03)", { timeout: 30_000 });
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByTestId("rain-engine")).toContainText("calibrated 2026 (calibrated-t20-03)", { timeout: 60_000 });
  await page.getByRole("button", { name: "Simulate to the end" }).click();
  await expect(page.getByTestId("rain-result")).toHaveText(/won by|tied|No result/, { timeout: 120_000 });
  const t20 = (await storedRain(page)).map((r) => JSON.parse(r.payload));
  expect(t20).toHaveLength(1);
  expect(t20[0]).toMatchObject({ schemaId: "LC_EXTRA_RULES_RECORD_V2", rulesId: "LC_T20_RAIN_01", modelId: "calibrated-t20-03" });

  await page.getByRole("button", { name: "Back to rain matches" }).click();
  await page.getByLabel("Format").selectOption("ODI");
  await expect(page.getByTestId("rain-new-engine")).toContainText("calibrated one-day 2026 (calibrated-odi-01)");
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByTestId("rain-engine")).toContainText("calibrated one-day 2026 (calibrated-odi-01)", { timeout: 60_000 });
  const odi = (await storedRain(page)).map((r) => JSON.parse(r.payload)).find((r) => r.rulesId === "LC_ODI_RAIN_01");
  expect(odi).toMatchObject({ schemaId: "LC_EXTRA_RULES_RECORD_V3", modelId: "calibrated-odi-01" });
  expect(pageErrors).toEqual([]);
});
