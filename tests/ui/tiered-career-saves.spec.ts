import { expect, test, type Page } from "@playwright/test";

/**
 * The saved three-tier careers, Continue on the title screen, and plain error messages. Two careers are started and
 * the first is reopened; no match day is played, to keep it short. The rules are in tests/unit/tiered-saves.test.ts
 * and tests/unit/title-continue.test.ts.
 */

/** Visible controls with no accessible name (the release audit's rule, tests/ui/accessibility-release-audit.spec.ts). */
async function unlabelledControls(page: Page): Promise<string[]> {
  return page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("button, input, select, textarea, summary, a[href]"))
    .filter((el) => el.offsetParent !== null)
    .filter((el) => !el.getAttribute("aria-label")?.trim() && !el.closest("label")?.textContent?.trim() && !el.textContent?.trim())
    .map((el) => el.outerHTML.slice(0, 120)));
}

/** Damages every stored checkpoint of a career, as a fault on the device would. */
async function damage(page: Page, title: string) {
  await page.evaluate(async (wanted) => {
    const db = await new Promise<IDBDatabase>((resolve) => { const q = indexedDB.open("lord-cricket-xxvi", 1); q.onsuccess = () => resolve(q.result); });
    await new Promise<void>((resolve) => {
      const tx = db.transaction(["games", "snapshots"], "readwrite");
      tx.objectStore("games").getAll().onsuccess = (e) => {
        const { saveId } = (e.target as IDBRequest<{ title: string; saveId: string }[]>).result.find((g) => g.title === wanted)!;
        tx.objectStore("snapshots").put({ saveId, generation: 0, checkpointSerial: 0, revision: 0, payload: "{}", sha256: "", createdAt: "" });
      };
      tx.oncomplete = () => resolve();
    });
    db.close();
  }, title);
}

test("a saved three-tier career is listed, reopened and continued from the title, and errors are plain", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  const club = page.getByRole("heading", { level: 1 });
  const status = page.getByTestId("tiered-status");
  const saves = page.getByTestId("tiered-saves");
  const problem = page.getByTestId("tiered-problem");

  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await expect(saves).toHaveCount(0);
  await page.getByTestId("tiered-club-team-17").click();
  await expect(status).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Start another three-tier career" }).click();
  await page.getByTestId("tiered-club-team-01").click();
  await expect(club).toHaveText("Aster Harbour", { timeout: 60_000 });

  // The first career is listed and opens again.
  await page.getByTestId("tiered-open-saves").click();
  await expect(saves.getByRole("heading", { name: "Continue career" })).toBeFocused();
  await expect(saves.getByRole("button")).toHaveCount(2);
  await expect(saves.getByRole("button").first()).toContainText("Three-tier career: Aster Harbour · 0/168 club matches · In progress · Open now");
  const first = saves.getByRole("button", { name: /Lanternfield/ });
  await expect(first).toContainText(/Season 1 \(2027\) · Tier 3 · 0 closed · Mon 1 March 2027 · Last saved .*20\d\d/);
  expect(await unlabelledControls(page)).toEqual([]);
  await first.click();
  await expect(club).toHaveText("Lanternfield", { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 2, name: "Home" })).toBeFocused();

  // A file that is not a career: plain words, with the code kept.
  await page.getByTestId("tiered-import").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("These are notes and not a saved career.") });
  await expect(problem).toContainText("This file is not a three-tier career that this version of the game can read. Nothing was imported, and your saved careers are unchanged.", { timeout: 30_000 });
  await expect(problem.locator("code")).toHaveText("ARCHIVE_EMPTY");

  // From a fresh load of the title, Continue opens the career last open, without loading the three-tier code first.
  await page.goto("/");
  await page.reload();
  const resume = page.getByTestId("title-continue");
  await expect(resume).toHaveAttribute("data-kind", "TIERED_CAREER", { timeout: 30_000 });
  await expect(resume).toContainText("Three-tier career: Lanternfield");
  expect(await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((url) => /tiered/i.test(url)))).toEqual([]);
  await damage(page, "Three-tier career: Aster Harbour");
  await resume.click();
  await expect(page).toHaveURL(/#tiered-career$/);
  await expect(club).toHaveText("Lanternfield", { timeout: 60_000 });

  // A damaged career says so and does not block the others.
  await page.getByTestId("tiered-open-saves").click();
  await saves.getByRole("button", { name: /Aster Harbour/ }).click();
  await expect(problem).toContainText("This career could not be read.", { timeout: 30_000 });
  await expect(saves.getByRole("group", { name: /Aster Harbour/ })).toContainText("This save is damaged, or was made by a newer version of the game.");
  await saves.getByRole("button", { name: /Lanternfield/ }).click();
  await expect(status).toBeVisible({ timeout: 60_000 });
  await expect(problem).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
