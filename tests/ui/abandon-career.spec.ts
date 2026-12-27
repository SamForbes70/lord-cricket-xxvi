import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { inventedNames } from "./tiered-career-helpers.js";

/**
 * "Abandon career" (owner request 14 of 26 December 2026) for each kind of career: the button inside the career and on
 * the saved list, the warning, the backup, and what is left. Which stored records go is tests/unit/abandon-career.test.ts.
 */
type Kind = "eight-team" | "roster" | "three-tier";
const KINDS: readonly Kind[] = ["eight-team", "roster", "three-tier"];
const HASH: Record<Kind, string> = { "eight-team": "#career", roster: "#roster-career", "three-tier": "#tiered-career" };
const POINTER: Record<Kind, string> = { "eight-team": "activeSeasonSaveId", roster: "activeRosterSeasonSaveId", "three-tier": "activeTieredWorldSaveId" };
const SHOTS = process.env.LCXXVI_ABANDON_SHOTS;

/** Every stored row as text, without the writer leases, which only say which tab wrote last. */
async function rows(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => { const q = indexedDB.open("lord-cricket-xxvi", 1); q.onsuccess = () => resolve(q.result); });
    const out: Record<string, string> = {};
    const names = Array.from(db.objectStoreNames);
    const tx = db.transaction(names, "readonly");
    await Promise.all(names.map((name) => new Promise<void>((resolve) => {
      tx.objectStore(name).openCursor().onsuccess = (e) => {
        const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (!cursor) return resolve();
        if (!String(cursor.key).startsWith("lease:")) out[`${name}/${JSON.stringify(cursor.key)}`] = JSON.stringify(cursor.value);
        cursor.continue();
      };
    })));
    db.close();
    return out;
  });
}
const activeId = async (page: Page, kind: Kind) => {
  const row = (await rows(page))[`settings/"${POINTER[kind]}"`];
  return row ? (JSON.parse(row) as { value: string }).value : null;
};

const rosterFile = () => {
  const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8"));
  const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
  return { name: "roster.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "abandon", world: { ...world, players } })) };
};
const abandonButton = (page: Page) => page.getByTestId("abandon-career");

/** Starts a career with the first or second club and stops where its Abandon career button is. */
async function start(page: Page, kind: Kind, club: 0 | 1) {
  if (kind === "eight-team") {
    if (club === 1) await page.getByRole("button", { name: "Choose career" }).click();
    await page.locator(".team-card").nth(club).click({ timeout: 60_000 });
    await expect(page.getByRole("navigation", { name: "Career navigation" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Settings", exact: true }).click();
  } else if (kind === "roster") {
    await page.getByLabel("Roster JSON").setInputFiles(rosterFile());
    await page.getByLabel(/^Team/).selectOption({ index: club });
    await page.getByRole("button", { name: "Start roster career" }).click();
  } else {
    if (club === 1) await page.getByRole("button", { name: "Start another three-tier career" }).click();
    await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
    if (await page.getByTestId("tiered-names-default").isChecked()) await inventedNames(page);
    await page.getByTestId(club === 0 ? "tiered-club-team-17" : "tiered-club-team-01").click();
    await expect(page.getByTestId("tiered-status")).toBeVisible({ timeout: 60_000 });
  }
  await expect(abandonButton(page)).toBeEnabled({ timeout: 60_000 });
}
async function toList(page: Page, kind: Kind) {
  if (kind === "eight-team") {
    await page.getByRole("button", { name: "Choose career" }).click();
    await expect.poll(() => activeId(page, kind)).toBeNull();
  }
  if (kind === "three-tier") await page.getByTestId("tiered-open-saves").click();
}
async function importBackup(page: Page, kind: Kind, file: string) {
  const input = kind === "eight-team" ? page.getByLabel("Choose .lcxxvi archive") : kind === "roster" ? page.getByLabel("Import career archive") : page.getByTestId("tiered-import");
  await input.setInputFiles(file, { timeout: 60_000 });
  if (kind === "eight-team") await page.getByRole("button", { name: "Settings", exact: true }).click({ timeout: 60_000 });
  await expect(abandonButton(page)).toBeEnabled({ timeout: 60_000 });
}

for (const kind of KINDS) {
  test(`${kind}: keep playing changes nothing, and a backup brings an abandoned career back`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await page.goto(`/${HASH[kind]}`);
    await start(page, kind, 0);
    const kept = (await activeId(page, kind))!;
    await start(page, kind, 1);
    const id = (await activeId(page, kind))!;
    expect(id).not.toBe(kept);
    const before = await rows(page);

    // By keyboard: Enter opens it on "Keep playing", Tab stays inside, Escape closes it and gives the focus back.
    const dialog = page.getByRole("dialog", { name: "Abandon this career?" });
    await abandonButton(page).focus();
    await page.keyboard.press("Enter");
    const keep = dialog.getByRole("button", { name: "Keep playing" });
    await expect(keep).toBeFocused();
    await expect(dialog).toContainText("This deletes the career from this device for good. It cannot be undone.");
    const title = (JSON.parse(before[`games/${JSON.stringify(id)}`]!) as { title: string }).title;
    await expect(dialog.getByTestId("abandon-career-name")).toContainText(title);
    await expect(dialog.getByTestId("abandon-career-name")).toContainText(/Club: .+(Season 1 \(2027\)|One season, 0\/56)/);
    if (SHOTS) for (const [name, size] of [["desktop", { width: 1366, height: 768 }], ["phone", { width: 390, height: 844 }]] as const) {
      await page.setViewportSize(size);
      await page.screenshot({ path: `${SHOTS}/${kind}-warning-${name}.png` });
      await keep.click();
      await abandonButton(page).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SHOTS}/${kind}-button-${name}.png` });
      await abandonButton(page).click();
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect(keep).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Abandon career" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(abandonButton(page)).toBeFocused();
    // The button and the backdrop close it too.
    await abandonButton(page).click();
    await keep.click();
    await expect(dialog).toHaveCount(0);
    await abandonButton(page).click();
    await page.mouse.click(5, 5);
    await expect(dialog).toHaveCount(0);
    expect(await rows(page)).toEqual(before);

    // The backup changes nothing either.
    await abandonButton(page).click();
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), dialog.getByRole("button", { name: "Save a backup first" }).click()]);
    const file = await download.path();
    await expect(dialog.getByTestId("abandon-status")).toContainText(`Backup made: ${download.suggestedFilename()}`);
    expect(await rows(page)).toEqual(before);

    // Two quick presses are one deletion.
    await dialog.getByRole("button", { name: "Abandon career" }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await expect(page).toHaveURL(/#title$/);
    await expect(page.getByTestId("leave-notice")).toHaveText(`You abandoned the career "${title}". It has been deleted from this device. Nothing else was changed.`);
    const after = await rows(page);
    expect(Object.entries(after).filter(([k, v]) => `${k}${v}`.includes(`"${id}"`))).toEqual([]);
    for (const [key, value] of Object.entries(after)) expect(value, key).toBe(before[key]);
    for (const key of Object.keys(before)) if (!(key in after)) expect(`${key}${before[key]}`).toContain(id);

    // Continue does not offer it, and the list has only the other career.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);
    await page.goto(`/${HASH[kind]}`);
    await expect(page.getByRole("group", { name: title, exact: true })).toHaveCount(0);
    await importBackup(page, kind, file);
    const back = (await activeId(page, kind))!;
    expect(back).not.toBe(id);
    const state = (all: Record<string, string>, saveId: string) => (JSON.parse(all[`games/${JSON.stringify(saveId)}`]!) as { stateSha256: string }).stateSha256;
    expect(state(await rows(page), back)).toBe(state(before, id));
    expect(pageErrors).toEqual([]);
  });

  test(`${kind}: a career is abandoned from the saved list, a damaged one too`, async ({ page }) => {
    await page.goto(`/${HASH[kind]}`);
    await start(page, kind, 0);
    const first = (await activeId(page, kind))!;
    await start(page, kind, 1);
    const second = (await activeId(page, kind))!;
    await toList(page, kind);
    const before = await rows(page);
    const dialog = page.getByRole("dialog", { name: "Abandon this career?" });
    await page.getByTestId(`abandon-${first}`).click();
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), dialog.getByRole("button", { name: "Save a backup first" }).click()]);
    expect(readFileSync(await download.path()).subarray(0, 2).toString()).toBe("PK");
    await expect(dialog.getByTestId("abandon-status")).toContainText("Backup made");
    expect(await rows(page)).toEqual(before);
    await dialog.getByRole("button", { name: "Abandon career" }).click();
    await expect(page.getByTestId("abandoned-note")).toBeFocused();
    await expect(page.getByTestId("abandoned-note")).toContainText("It has been deleted from this device.");
    await expect(page.getByTestId(`abandon-${first}`)).toHaveCount(0);
    await expect(page.getByTestId(`abandon-${second}`)).toBeVisible();

    // The other one is damaged past opening, details and all, and is still the career last open.
    await page.evaluate(async ({ saveId, pointer }) => {
      const db = await new Promise<IDBDatabase>((resolve) => { const q = indexedDB.open("lord-cricket-xxvi", 1); q.onsuccess = () => resolve(q.result); });
      await new Promise<void>((resolve) => {
        const tx = db.transaction(["games", "snapshots", "settings"], "readwrite");
        tx.objectStore("games").get(saveId).onsuccess = (e) => {
          const { recordType } = (e.target as IDBRequest<{ recordType: string }>).result;
          tx.objectStore("games").put({ saveId, recordType, title: "Torn career" });
        };
        for (const generation of [0, 1, 2]) tx.objectStore("snapshots").put({ saveId, generation, checkpointSerial: generation, revision: 0, payload: "{}", sha256: "", createdAt: "" });
        tx.objectStore("settings").put({ key: pointer, value: saveId });
        tx.oncomplete = () => resolve();
      });
      db.close();
    }, { saveId: second, pointer: POINTER[kind] });
    await page.reload();
    const row = page.getByRole("group", { name: "Torn career" });
    await expect(row).toContainText("This save is damaged, or was made by a newer version of the game.", { timeout: 60_000 });
    await expect(row.getByRole("button", { name: "Abandon career" })).toBeEnabled({ timeout: 60_000 });
    await row.getByRole("button", { name: "Abandon career" }).click();
    await dialog.getByRole("button", { name: "Save a backup first" }).click();
    await expect(dialog.getByTestId("abandon-problem")).toContainText("No backup was made.", { timeout: 30_000 });
    await expect(dialog.getByTestId("abandon-problem")).toContainText("You can still abandon it");
    await dialog.getByRole("button", { name: "Abandon career" }).click();
    await expect(page.getByTestId("abandoned-note")).toContainText('You abandoned the career "Torn career".');
    await expect(row).toHaveCount(0);
    expect(Object.entries(await rows(page)).filter(([k, v]) => `${k}${v}`.includes(second))).toEqual([]);
  });
}

test("a career open in another tab is refused with a reason, and an idle tab cannot bring it back", async ({ page, context }) => {
  await page.goto("/#career");
  await start(page, "eight-team", 0);
  const id = (await activeId(page, "eight-team"))!;
  const lease = (expiresIn: number) => page.evaluate(async ({ id: saveId, ms }) => {
    const db = await new Promise<IDBDatabase>((resolve) => { const q = indexedDB.open("lord-cricket-xxvi", 1); q.onsuccess = () => resolve(q.result); });
    await new Promise<void>((resolve) => { const tx = db.transaction("settings", "readwrite"); tx.objectStore("settings").put({ key: `lease:${saveId}`, saveId, ownerId: "another-tab", expiresAt: Date.now() + ms }); tx.oncomplete = () => resolve(); });
    db.close();
  }, { id, ms: expiresIn });
  await lease(60_000);
  const before = await rows(page);
  const dialog = page.getByRole("dialog", { name: "Abandon this career?" });
  await abandonButton(page).click();
  await dialog.getByRole("button", { name: "Abandon career" }).click();
  await expect(dialog.getByTestId("abandon-problem")).toContainText("This career is open in another tab or window, or was a moment ago. Close it there, wait about 12 seconds and try again. Nothing was deleted.");
  expect(await rows(page)).toEqual(before);
  await dialog.getByRole("button", { name: "Keep playing" }).click();

  // Another tab abandons it while this one sits idle on it.
  await lease(-1);
  const other = await context.newPage();
  await other.goto("/#title");
  await expect(other.getByRole("heading", { level: 1 })).toBeVisible();
  await other.goto("/#career");
  await other.getByRole("button", { name: "Settings", exact: true }).click({ timeout: 60_000 });
  await expect(abandonButton(other)).toBeEnabled({ timeout: 60_000 });
  await abandonButton(other).click();
  await other.getByRole("dialog").getByRole("button", { name: "Abandon career" }).click();
  await expect(other).toHaveURL(/#title$/);
  const gone = await rows(other);
  await page.getByLabel("Copy name").fill("Back again");
  await page.getByRole("button", { name: "Save career copy" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "abandoned in another tab or window" })).toBeVisible({ timeout: 30_000 });
  expect(await rows(page)).toEqual(gone);
});

test("the button waits, with the reason, while the career is being played", async ({ page }) => {
  await page.goto("/#tiered-career");
  await start(page, "three-tier", 0);
  await page.evaluate(() => { document.querySelector<HTMLButtonElement>('[data-testid="tiered-advance"]')!.click(); });
  await expect(abandonButton(page)).toBeDisabled();
  await expect(abandonButton(page)).toHaveAccessibleDescription("Wait until the game has finished saving, exporting or playing, then try again.");
  await expect(abandonButton(page)).toBeEnabled({ timeout: 60_000 });
  await expect(abandonButton(page)).toHaveAccessibleDescription("");
});

test("a career match under way stays in Saved games as an exhibition", async ({ page }) => {
  await page.goto("/#roster-career");
  await start(page, "roster", 0);
  const id = (await activeId(page, "roster"))!;
  await page.getByRole("button", { name: "Play next managed match" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await page.goto("/#title");
  await page.goto("/#roster-career");
  await expect(abandonButton(page)).toBeEnabled({ timeout: 60_000 });
  await abandonButton(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Abandon career" }).click();
  await expect(page.getByTestId("leave-notice")).toContainText("You abandoned the career");
  await expect(page.getByTestId("title-continue")).toHaveCount(0);
  const left = await rows(page);
  const matches = Object.keys(left).filter((key) => key.startsWith('games/"auto:cm-'));
  expect(matches).toHaveLength(1);
  expect(Object.entries(left).filter(([k, v]) => `${k}${v}`.includes(`"${id}"`))).toEqual([]);
  // A fresh visit to the match screen does not go back to it, and the career start has no career.
  await page.goto("/#exhibition");
  await expect(page.locator("#decision")).toHaveCount(0);
  await page.goto("/#roster-career");
  await expect(page.getByRole("heading", { name: "Saved roster careers" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Abandon career" })).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test.describe("on a phone with large text", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("the warning fits, scrolls and works by touch at 150% text", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("lcxxvi-career-scale", "150"));
    await page.goto("/#roster-career");
    await start(page, "roster", 0);
    await abandonButton(page).tap();
    const dialog = page.getByRole("dialog", { name: "Abandon this career?" });
    const keep = dialog.getByRole("button", { name: "Keep playing" });
    await expect(keep).toBeFocused();
    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    // The warning starts at its top, with both choices in view.
    for (const part of [dialog.getByRole("heading"), keep, dialog.getByRole("button", { name: "Abandon career" })]) await expect(part).toBeInViewport({ ratio: 0.99 });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/roster-warning-phone-150.png`, animations: "disabled" });
    for (const button of await dialog.getByRole("button").all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await keep.tap();
    await expect(dialog).toHaveCount(0);
    await abandonButton(page).tap();
    await dialog.getByRole("button", { name: "Abandon career" }).tap();
    await expect(page).toHaveURL(/#title$/);
  });
});
