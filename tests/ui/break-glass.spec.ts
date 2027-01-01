import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { playOnWithoutRenewing } from "./contract-warning-helpers.js";

test.beforeEach(({ page }) => playOnWithoutRenewing(page));

// The way out of a stuck screen (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md): "Leave and go to title" on every screen
// but the title, the match screen saying when it is stuck, and Reset game data in Settings.

const LEAVE = "Leave and go to title";

/** Lets a test stop the page's messages to the match worker, as a worker that never answers would. */
async function installWorkerSilencer(page: Page) {
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: Parameters<Worker["postMessage"]>) {
      if ((window as unknown as { __lcxxviSilenceWorker?: boolean }).__lcxxviSilenceWorker) return;
      return send.apply(this, args);
    } as Worker["postMessage"];
  });
}
const silenceWorker = (page: Page, on: boolean) => page.evaluate((value) => { (window as unknown as { __lcxxviSilenceWorker?: boolean }).__lcxxviSilenceWorker = value; }, on);

async function startExhibition(page: Page) {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.getByRole("button", { name: "Call heads" })).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
}

async function bindingStates(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open("lord-cricket-xxvi"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction("settings", "readonly");
    const rows = await new Promise<{ value: { status: string } }[]>((resolve, reject) => { const request = tx.objectStore("settings").getAll(IDBKeyRange.bound("managed-binding:", "managed-binding:￿")); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    db.close();
    return rows.map((row) => row.value.status);
  });
}

/** Presses Tab from the first control on the page until the way out has focus; returns the presses, or -1. */
async function tabsToLeave(page: Page): Promise<number> {
  // Start from the page's first control: browsers differ in where Tab starts after focus has been moved by script.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>("a[href], button:not([disabled]), select:not([disabled]), input:not([disabled])")?.focus();
  });
  for (let presses = 0; presses <= 60; presses += 1) {
    if (presses > 0) await page.keyboard.press("Tab");
    if (await page.evaluate((name) => document.activeElement?.textContent?.trim() === name, LEAVE)) return presses;
  }
  return -1;
}

async function leaveNow(page: Page, choice = "Leave now") {
  await page.getByRole("button", { name: LEAVE }).click();
  await page.getByRole("group", { name: LEAVE }).getByRole("button", { name: choice }).click();
  await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/#title$/);
}

test("the way out is on every main screen, once, and reachable from the keyboard", async ({ page }) => {
  test.setTimeout(240_000);
  const screens: [string, () => Promise<void>][] = [
    ["#exhibition", () => expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 })],
    ["#scenarios", () => expect(page.getByRole("heading", { level: 1, name: "Scenario challenges" })).toBeVisible({ timeout: 30_000 })],
    ["#tournaments", () => expect(page.getByRole("heading", { level: 1, name: "Tournaments" })).toBeVisible({ timeout: 30_000 })],
    ["#rain", () => expect(page.getByRole("heading", { level: 1, name: "Rain and player reviews" })).toBeVisible({ timeout: 30_000 })],
    ["#settings", () => expect(page.getByTestId("settings-screen")).toBeVisible({ timeout: 30_000 })],
    ["#career", () => expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 30_000 })],
    ["#roster-career", () => expect(page.getByRole("heading", { level: 1, name: "Imported roster career" })).toBeVisible({ timeout: 30_000 })],
  ];
  for (const [route, ready] of screens) {
    await page.goto(`/${route}`);
    await ready();
    await expect(page.getByRole("button", { name: LEAVE }), route).toHaveCount(1);
    expect(await tabsToLeave(page), `${route}: Tab presses to reach the way out`).toBeGreaterThanOrEqual(0);
    // Opening it changes nothing until a choice is made; Escape closes it and gives focus back.
    await page.keyboard.press("Enter");
    await expect(page.getByRole("group", { name: LEAVE })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: LEAVE })).toHaveCount(0);
    await expect(page.getByRole("button", { name: LEAVE })).toBeFocused();
  }
  // The live match screen too.
  await startExhibition(page);
  await expect(page.getByRole("button", { name: LEAVE })).toHaveCount(1);
  expect(await tabsToLeave(page)).toBeGreaterThanOrEqual(0);
  // The title screen is where it leads, so it has none.
  await page.goto("/#title");
  await expect(page.getByTestId("title-screen")).toBeVisible();
  await expect(page.getByRole("button", { name: LEAVE })).toHaveCount(0);
});

test("leaving a match whose worker never answers keeps it in Saved games and Continue no longer reopens it", async ({ page }) => {
  test.setTimeout(240_000);
  await installWorkerSilencer(page);
  await startExhibition(page);
  await page.goto("/#title");
  await expect(page.getByRole("link", { name: /Continue match/ })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: /Continue match/ }).click();
  await expect(page.getByRole("button", { name: "Call heads" })).toBeEnabled({ timeout: 30_000 });

  // The worker stops answering: the toss call never comes back.
  await silenceWorker(page, true);
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "true");
  // Not silent: after 30 seconds the screen says so and points at the way out.
  await expect(page.getByTestId("slow-reply-notice")).toContainText("has not answered", { timeout: 45_000 });
  await expect(page.getByTestId("slow-reply-notice")).toContainText(LEAVE);

  await leaveNow(page);
  await expect(page.getByTestId("leave-notice")).toContainText("kept in Saved games");
  await expect(page.getByRole("link", { name: /Continue match/ })).toHaveCount(0);

  // A fresh match screen: no match is reopened, and the old one is still in Saved games.
  await silenceWorker(page, false);
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByText("Saved games (1)")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByText("Saved games (1)")).toBeVisible();
});

test("a read-only match says so in plain words and the way out leaves the other tab's match alone", async ({ page, context }) => {
  test.setTimeout(240_000);
  await startExhibition(page);
  const second = await context.newPage();
  await second.goto("/#exhibition");
  await expect(second.getByTestId("save-status")).toContainText("Read only", { timeout: 30_000 });
  await expect(second.getByTestId("read-only-notice")).toContainText("open in another tab or window");
  await expect(second.getByRole("button", { name: "Retry write access" })).toHaveCount(1);
  await leaveNow(second);
  await expect(second.getByTestId("leave-notice")).toContainText("Saved games");
  // The first tab still owns the match and plays on.
  const revision = Number(await page.locator("#decision").getAttribute("data-revision"));
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect.poll(async () => Number(await page.locator("#decision").getAttribute("data-revision")), { timeout: 30_000 }).toBeGreaterThan(revision);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a stuck career match can be abandoned through the way out, and its fixture stays unplayed", async ({ page }) => {
  test.setTimeout(420_000);
  await installWorkerSilencer(page);
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  const advance = page.getByRole("button", { name: "Advance to match day" });
  if (await advance.isVisible()) {
    await advance.click();
    await expect(page.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 60_000 });
  }
  await page.getByRole("button", { name: "Play match" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  expect(await bindingStates(page)).toEqual(["PENDING"]);
  await silenceWorker(page, true);
  const call = page.getByRole("button", { name: "Call heads" });
  if (await call.isEnabled().catch(() => false)) await call.click();

  await page.getByRole("button", { name: LEAVE }).click();
  const panel = page.getByRole("group", { name: LEAVE });
  await expect(panel).toContainText("career fixture stays unplayed");
  await panel.getByRole("button", { name: "Abandon the career match" }).click();
  await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("leave-notice")).toContainText("You abandoned the career match");
  await expect.poll(() => bindingStates(page), { timeout: 30_000 }).toEqual(["ABANDONED"]);
  await expect(page.getByRole("link", { name: /Continue match/ })).toHaveCount(0);

  // The career is untouched: the fixture is still to play.
  await silenceWorker(page, false);
  await page.goto("/#career");
  await expect(page.getByText("Your club has played 0 of 14 matches.", { exact: true })).toBeVisible({ timeout: 60_000 });
});

/**
 * Windows Firefox has three times left the reset without an answer, and which request it was is not known. This writes each storage
 * request and its answer to the console, and so to the trace of a failed run, and returns the list. It changes no request.
 */
async function tellStorageRequests(page: Page): Promise<string[]> {
  const told: string[] = [];
  page.on("console", (m) => { if (m.text().startsWith("[reset ")) told.push(m.text()); });
  await page.addInitScript(() => {
    const say = (words: string) => console.info(`[reset ${sessionStorage.getItem("lcxxvi-reset-pending") ?? "-"}] ${Math.round(performance.now())} ms: ${words}`);
    const follow = <T,>(name: string, answer: Promise<T>) => { say(`${name} asked`); answer.then(() => say(`${name} answered`), (e) => say(`${name} refused: ${e}`)); return answer; };
    const names = indexedDB.databases.bind(indexedDB), remove = indexedDB.deleteDatabase.bind(indexedDB);
    indexedDB.databases = () => follow("list of databases", names());
    indexedDB.deleteDatabase = (name: string) => {
      const request = remove(name);
      say(`delete ${name} asked`);
      for (const kind of ["success", "error", "blocked"]) request.addEventListener(kind, () => say(`delete ${name}: ${kind}`));
      return request;
    };
    const keys = caches.keys.bind(caches), workers = navigator.serviceWorker.getRegistrations.bind(navigator.serviceWorker);
    caches.keys = () => follow("list of caches", keys());
    navigator.serviceWorker.getRegistrations = () => follow("list of service workers", workers());
  });
  return told;
}

test("Reset game data needs the typed word, downloads a backup first and clears this game's data", async ({ page }) => {
  test.setTimeout(240_000);
  const told = await tellStorageRequests(page);
  await startExhibition(page);
  await page.evaluate(() => localStorage.setItem("lcxxvi-match-scale", "125"));
  await page.goto("/#settings");
  const section = page.getByTestId("reset-game-data");
  await expect(section).toBeVisible({ timeout: 30_000 });
  const button = section.getByRole("button", { name: "Reset game data" });
  await expect(section.getByRole("checkbox", { name: /Download a backup of all game data first/ })).toBeChecked();
  await expect(button).toBeDisabled();
  await section.getByLabel("Type RESET to confirm").fill("reset please");
  await expect(button).toBeDisabled();
  await section.getByLabel("Type RESET to confirm").fill("RESET");
  await expect(button).toBeEnabled();
  const download = page.waitForEvent("download", { timeout: 60_000 });
  await button.click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^lord-penwright-kc-cricket-backup-.*\.json$/);
  const backup = JSON.parse(readFileSync((await file.path())!, "utf8")) as {
    version: string; databases: { name: string; stores: Record<string, { key: unknown; value: unknown }[]> }[]; localStorage: Record<string, string>;
  };
  expect(backup.version).toBe("LC_BROWSER_DATA_BACKUP_V1");
  const game = backup.databases.find((db) => db.name === "lord-cricket-xxvi");
  expect(game?.stores.games?.length).toBeGreaterThanOrEqual(1);
  expect(backup.localStorage["lcxxvi-match-scale"]).toBe("125");

  await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("leave-notice"), told.join("\n")).toContainText("Game data has been reset");
  expect(told.join("\n")).toMatch(/delete lord-cricket-xxvi: success/);
  expect(await page.evaluate(() => localStorage.getItem("lcxxvi-match-scale"))).toBeNull();
  await expect(page.getByRole("link", { name: /Continue/ })).toHaveCount(0);
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByText(/^Saved games \(/)).toHaveCount(0);
});

/** The browser leaves the first `times` requests to delete the saves unanswered, one for each time the page opens. */
const leaveUnanswered = (page: Page, times: number) => page.addInitScript((limit) => {
  const original = indexedDB.deleteDatabase.bind(indexedDB);
  indexedDB.deleteDatabase = (name: string) => {
    const asked = Number(window.name || 0);
    if (asked >= limit) return original(name);
    window.name = String(asked + 1);
    return new EventTarget() as IDBOpenDBRequest;
  };
}, times);

for (const [times, notice] of [[1, "Game data has been reset"], [2, "The browser did not finish clearing the game data"]] as const) {
  test(`a reset the browser leaves unanswered ${times === 1 ? "once is tried again" : "twice still opens the game"}`, async ({ page }) => {
    const told = await tellStorageRequests(page);
    await leaveUnanswered(page, times);
    await startExhibition(page);
    await page.evaluate(() => localStorage.setItem("lcxxvi-match-scale", "125"));
    await page.goto("/#settings");
    const section = page.getByTestId("reset-game-data");
    await section.getByRole("checkbox", { name: /Download a backup of all game data first/ }).uncheck();
    await section.getByLabel("Type RESET to confirm").fill("RESET");
    await section.getByRole("button", { name: "Reset game data" }).click();
    await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("leave-notice"), told.join("\n")).toContainText(notice);
    if (times === 1) expect(told.join("\n")).toMatch(/delete lord-cricket-xxvi: success/);
    expect(await page.evaluate(() => window.name)).toBe(String(times));
    // Cleared, or left as it was: never half done, and not tried again behind the player's back.
    expect(await page.evaluate(() => localStorage.getItem("lcxxvi-match-scale"))).toBe(times === 1 ? null : "125");
    expect(await page.evaluate(() => sessionStorage.getItem("lcxxvi-reset-pending"))).toBeNull();
    await expect(page.getByRole("link", { name: /Continue/ })).toHaveCount(times === 1 ? 0 : 1);
  });
}

test.describe("Reset game data while the rest of Settings loads", () => {
  // The offline copy would answer for the chunks these tests hold back or block.
  test.use({ serviceWorkers: "block" });

  test("nothing that arrives above it moves the button out from under a press", async ({ page }) => {
    // The career chunk (the Settings screen itself), the Save safety chunk and Save safety's storage figures all wait.
    let release = () => {};
    const released = new Promise<void>((resolve) => { release = resolve; });
    await page.route(/\/assets\/(CareerApp|SaveSafety)-[^/]*\.js$/, async (route) => { await released; await route.continue(); });
    await page.addInitScript(() => {
      const estimate = navigator.storage.estimate.bind(navigator.storage);
      navigator.storage.estimate = async () => {
        await new Promise((resolve) => window.addEventListener("release-estimate", resolve, { once: true }));
        return estimate();
      };
    });
    await page.goto("/#settings", { waitUntil: "commit" });
    const section = page.getByTestId("reset-game-data");
    await section.getByLabel("Type RESET to confirm").fill("RESET");
    const button = section.getByRole("button", { name: "Reset game data" });
    await expect(button).toBeEnabled();
    await expect(page.getByTestId("save-safety")).toHaveCount(0);
    const top = async () => (await section.boundingBox())!.y;
    const before = await top();

    const download = page.waitForEvent("download");
    download.catch(() => undefined);
    await button.hover();
    await page.mouse.down();
    release();
    await expect(page.getByTestId("settings-screen")).toBeAttached({ timeout: 30_000 });
    await expect(page.getByTestId("save-safety-persist")).toHaveText("Checking…");
    await page.evaluate(() => window.dispatchEvent(new Event("release-estimate")));
    await expect(page.getByTestId("save-safety-persist")).not.toHaveText("Checking…");
    const after = await top();
    await page.mouse.up();
    expect((await download).suggestedFilename()).toMatch(/^lord-penwright-kc-cricket-backup-.*\.json$/);
    expect(Math.abs(after - before)).toBeLessThan(1);
  });

  test("it stays usable when another part of Settings cannot be loaded", async ({ page }) => {
    let blocked = /\/assets\/SaveSafety-[^/]*\.js$/;
    await page.route((url) => blocked.test(url.pathname), (route) => route.abort());
    await page.goto("/#settings");
    await expect(page.getByText("Save safety could not be loaded.")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("settings-screen")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("reset-game-data")).toBeVisible();

    // What arrived while Reset had the focus is shown again once the focus leaves it.
    await page.getByLabel("Type RESET to confirm").fill("RESET");
    await page.getByLabel("Text scale").focus();
    await expect(page.getByTestId("settings-screen")).toBeVisible();

    blocked = /\/assets\/CareerApp-[^/]*\.js$/;
    await page.reload();
    await expect(page.getByTestId("screen-failed")).toBeVisible({ timeout: 30_000 });
    await page.getByLabel("Type RESET to confirm").fill("RESET");
    const download = page.waitForEvent("download");
    await page.getByTestId("reset-game-data").getByRole("button", { name: "Reset game data" }).click();
    await download;
    await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
  });
});

test("a reply the worker cannot build is still answered, so a damaged save list is not a silent freeze", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  // Two save rows the save list cannot sort, so every reply's save list fails, and so does the error reply built
  // with it. Before the fix the worker's queue then never answered again: the screen stayed on "Loading" for good.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open("lord-cricket-xxvi"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction("games", "readwrite");
    tx.objectStore("games").put({ saveId: "damaged-1", updatedAt: 1 });
    tx.objectStore("games").put({ saveId: "damaged-2", updatedAt: 2 });
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    db.close();
  });
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("could not answer", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: LEAVE })).toHaveCount(1);
  // Every later request is answered too.
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.getByRole("alert")).toContainText("could not answer", { timeout: 30_000 });
});
