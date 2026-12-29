import { expect, test } from "@playwright/test";
import { closeSeason, playOnWithoutRenewing } from "./contract-warning-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

test.beforeEach(({ page }) => playOnWithoutRenewing(page));

/**
 * Runs in the page: reads of the stored awards ledger wait for one "release-awards-ledger" event. The read's own
 * transaction is kept open with repeated reads, because the caller still waits for that transaction to complete.
 */
function holdAwardsLedger() {
  // Kept for the tab, so a later reload in the same test reads the ledger as usual.
  let released = sessionStorage.getItem("awards-ledger-released") === "1";
  window.addEventListener("release-awards-ledger", () => {
    released = true;
    sessionStorage.setItem("awards-ledger-released", "1");
  });
  const get = IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
    const request = get.call(this, key);
    if (!Array.isArray(key) || key[2] !== "ledger") return request;
    let handler: IDBRequest["onsuccess"] = null;
    Object.defineProperty(request, "onsuccess", {
      get: () => handler,
      set: (value: IDBRequest["onsuccess"]) => { handler = value; },
    });
    const settle = (event: Event) => {
      if (released) handler?.call(request, event);
      else get.call(this, key).addEventListener("success", settle);
    };
    request.addEventListener("success", settle);
    return request;
  };
}

test("Stage 10 exhibition match award displays Player of the Match, formula breakdown, and Game award provenance", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "AWAITING_INNINGS", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Bat first" }).click();

  for (let step = 0; step < 400; step += 1) {
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", {
      timeout: 30_000,
    });
    const phase = await page.locator("#decision").getAttribute("data-phase");
    if (phase === "COMPLETE") break;
    if (phase === "TOSS") {
      await page.getByRole("button", { name: "Call heads" }).click();
    } else if (phase === "AWAITING_INNINGS") {
      await page.getByRole("button", { name: "Bat first" }).click();
    } else if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") {
      await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
    } else {
      await page.getByRole("button", { name: "Finish match", exact: true }).click();
    }
  }

  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "COMPLETE", {
    timeout: 60_000,
  });
  const matchAwardPanel = page.getByTestId("match-award-panel");
  await expect(matchAwardPanel).toBeVisible();
  await expect(matchAwardPanel).toContainText("Player of the Match");
  await expect(matchAwardPanel).toContainText("Game award");
  await expect(page.getByTestId("match-award-winner")).toBeVisible();
  await expect(matchAwardPanel).toContainText("Bat");
  // CP02B (CD-044): the provenance line stays, in neutral words that name no real governing body.
  await expect(matchAwardPanel).toContainText("not a formula used by any real governing body or broadcaster");
  await expect(matchAwardPanel).not.toContainText("ICC");

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("Stage 10 career season awards, roll of honour, player honours, replay awards, reload persistence, and .lcxxvi export/import", async ({
  page,
  browser,
}) => {
  test.setTimeout(360_000);
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#career");
  // In Firefox this new context's storage can wait while Playwright deletes the previous test's site data (that test
  // stores a whole exhibition match, about 12 MB of IndexedDB). The career screen says "Waiting for this browser's
  // saved game storage to open" meanwhile, and on hosted Windows that took 9.9 seconds, the whole of the click's 10
  // second action timeout (docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md). It is page load, not the click, so wait for
  // the club buttons with the load allowance this spec uses elsewhere.
  const club = page.getByRole("button", { name: /Aster Harbour/i });
  await expect(club).toBeVisible({ timeout: 30_000 });
  await club.click();
  await expect(page.getByRole("navigation", { name: "Career navigation" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 1 (2027)");

  for (let round = 1; round <= 14; round += 1) {
    const advance = page.getByRole("button", { name: "Advance to match day" });
    if (await advance.isVisible().catch(() => false)) {
      await advance.click();
      await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 30_000 });
    }
    await page.getByRole("button", { name: "Simulate match" }).click();
    await expect(
      page.getByText(`Your club has played ${round} of 14 matches.`, { exact: true }),
    ).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 30_000 });
  }

  await closeSeason(page);
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 2 (2028)", {
    timeout: 30_000,
  });

  // Reopen the career with the stored awards held back, so the Roll of Honour is on screen before its awards are.
  await page.addInitScript(holdAwardsLedger);
  await page.reload();
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 2 (2028)", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Season", exact: true }).click();
  await page.getByRole("button", { name: "Stories", exact: true }).click();
  const s1AwardsCell = page.getByTestId("season-awards-cell-1");
  await expect(s1AwardsCell).toHaveText("Pending", { timeout: 30_000 });

  // The awards arriving must not move the row's button. When they did, a press that spanned their arrival was released
  // off the button, so the browser sent it no click: it took focus and nothing opened.
  const inspect = page.getByTestId("completed-seasons-history").getByRole("button", { name: "Inspect Season 1" });
  await inspect.scrollIntoViewIfNeeded();
  // Measured on the button's cell: the button itself shrinks slightly while it is pressed.
  const inspectCell = inspect.locator("xpath=..");
  const before = (await inspectCell.boundingBox())!;
  await inspect.hover();
  await page.mouse.down();
  await page.evaluate(() => window.dispatchEvent(new Event("release-awards-ledger")));

  // Career Roll of Honour shows Season 1 awards
  await expect(s1AwardsCell).toContainText("Player of the Season", { timeout: 30_000 });
  const after = (await inspectCell.boundingBox())!;
  await page.mouse.up();
  await expect(page.getByTestId("archived-season-detail-1")).toBeVisible();
  expect(Math.abs(after.x - before.x)).toBeLessThan(1);
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);

  // Statistics Season Awards panel renders all 5 categories with resolved names and provenance
  await page.getByRole("button", { name: "Season", exact: true }).click();
  await page.getByRole("button", { name: "Statistics", exact: true }).click();
  const seasonAwardsPanel = page.getByTestId("season-awards-panel");
  await expect(seasonAwardsPanel).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("season-awards-provenance")).toContainText("Game award");
  for (const cat of [
    "PLAYER_OF_THE_SEASON",
    "LEADING_RUN_SCORER",
    "LEADING_WICKET_TAKER",
    "BEST_FIELDER",
    "EMERGING_YOUTH_PLAYER",
  ]) {
    await expect(page.getByTestId(`season-award-card-${cat}`)).toBeVisible();
  }
  await expect(page.getByTestId("season-award-card-BEST_FIELDER")).not.toContainText("p001 (");
  // CP02B (CD-044): the provenance line stays, in neutral words that name no real governing body.
  await expect(seasonAwardsPanel).toContainText("not a formula used by any real governing body or broadcaster");
  await expect(seasonAwardsPanel).not.toContainText("ICC");

  // Open Player of the Season winner -> verify PlayerPage Awards & honours
  const potsCard = page.getByTestId("season-award-card-PLAYER_OF_THE_SEASON");
  const potsWinnerName = (await potsCard.locator("button.player-link").textContent())?.trim() ?? "";
  expect(potsWinnerName.length).toBeGreaterThan(0);
  await potsCard.locator("button.player-link").click();
  await expect(page.getByTestId("player-awards-summary")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("player-potm-count")).toBeVisible();
  await expect(page.getByTestId("player-season-awards-table")).toContainText(
    "Player of the Season",
  );
  await page.getByRole("button", { name: "Back to statistics" }).click();

  // Switch to All-time career -> open archived replay -> verify Player of the Match in replay viewer
  await page
    .getByTestId("statistics-scope-bar")
    .getByRole("button", { name: /All-time career/i })
    .click();
  await expect(page.getByTestId("historical-leaderboard-table").locator("tbody tr").first()).toBeVisible({
    timeout: 30_000,
  });
  await page
    .getByTestId("historical-leaderboard-table")
    .locator("button.replay-btn")
    .first()
    .click();
  await expect(page.getByTestId("career-replay-viewer")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("replay-match-award-panel")).toBeVisible();
  await expect(page.getByTestId("replay-match-award-winner")).toBeVisible();
  await expect(page.getByTestId("replay-match-award-panel")).toContainText("Game award");

  // Reload page -> verify Season awards persist idempotently
  await page.reload();
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 2 (2028)", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Season", exact: true }).click();
  await page.getByRole("button", { name: "Statistics", exact: true }).click();
  await expect(page.getByTestId("season-awards-panel")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("season-award-card-PLAYER_OF_THE_SEASON")).toContainText(
    potsWinnerName,
  );

  // Export .lcxxvi archive and verify awards round-trip cleanly in a fresh browser context
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export .lcxxvi" }).click(),
  ]);
  const archivePath = await download.path();
  expect(archivePath).toBeTruthy();

  const importedContext = await browser.newContext();
  try {
    const importedPage = await importedContext.newPage();
    const importConsoleErrors: string[] = [];
    const importPageErrors: string[] = [];
    importedPage.on("console", (msg) => {
      if (msg.type() === "error") importConsoleErrors.push(msg.text());
    });
    importedPage.on("pageerror", (err) => importPageErrors.push(err.message));

    await importedPage.goto("/#career");
    await importedPage.getByLabel("Choose .lcxxvi archive").setInputFiles(archivePath!);
    await expect(importedPage.getByRole("navigation", { name: "Career navigation" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(importedPage.getByTestId("career-masthead-subtitle")).toContainText(
      "Season 2 (2028)",
      { timeout: 30_000 },
    );
    await importedPage.getByRole("button", { name: "Season", exact: true }).click();
    await importedPage.getByRole("button", { name: "Statistics", exact: true }).click();
    await expect(importedPage.getByTestId("season-awards-panel")).toBeVisible({ timeout: 30_000 });
    await expect(
      importedPage.getByTestId("season-award-card-PLAYER_OF_THE_SEASON"),
    ).toContainText(potsWinnerName);
    expect(importConsoleErrors).toEqual([]);
    expect(importPageErrors).toEqual([]);
  } finally {
    await importedContext.close();
  }

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
