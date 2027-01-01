import { chromium, expect, test, type Browser, type Page } from "@playwright/test";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { measureTotalApplicationMemory } from "../acceptance/memory-probe.js";

// Stage 11C: LordPenwrightKCCricket2027.exe opens the game in its own WebView2 window (stage 11B) on http://localhost:4181 with
// its user data folder under %LOCALAPPDATA%\LordCricketXXVI. Started with a remote debugging port, the window is
// driven over the Chrome DevTools Protocol: the title loads, the service worker and a dedicated worker start, the
// first-run notice's "Restore from a backup..." opens Settings at Save safety (stage 11A), a save is created and
// backed up; the window is then started on a second, empty save folder (as on a new PC, or the first start after the
// move), the backup is restored there one save at a time, and the save is still there after another restart.
// Run with: npx playwright test --config playwright.webview2.config.ts (Windows, after building the EXE).

const repoRoot = process.cwd();
const exe = resolve(process.env.LCXXVI_WEBVIEW2_EXE ?? join(repoRoot, "LordPenwrightKCCricket2027.exe"));
const base = "http://localhost:4181";
const cdpPort = Number(process.env.LCXXVI_WEBVIEW2_CDP_PORT ?? "9333");
const dataRoot = join(process.env.LOCALAPPDATA ?? "", "LordCricketXXVI");
const downloads = resolve(repoRoot, "test-results", "webview2", "downloads");
// A second, empty save folder for the restore, kept under test-results so nothing outside the workspace is touched.
const freshData = resolve(repoRoot, "test-results", "webview2", "fresh-data");

interface Running {
  child: ChildProcess;
  browser: Browser;
  page: Page;
  health: { mode?: string; webview2?: string; window?: string; notice?: boolean; port?: number; pid?: number };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function health(): Promise<Running["health"] | null> {
  try {
    const res = await fetch(`${base}/__lcxxvi-health`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    return (await res.json()) as Running["health"];
  } catch {
    return null;
  }
}

/** The EXE's own log of the window's start (launcher.log in its data folder), for failure messages. */
function launcherLog(dataDir?: string): string {
  const file = join(dataDir ?? dataRoot, "launcher.log");
  try {
    return `launcher.log:\n${readFileSync(file, "utf8")}`;
  } catch {
    return `launcher.log: none at ${file}`;
  }
}

function webViewProcessCount(): number {
  const out = spawnSync("tasklist", ["/FI", "IMAGENAME eq msedgewebview2.exe", "/FO", "CSV", "/NH"], { encoding: "utf8" });
  return (out.stdout ?? "").split("\n").filter((line) => line.toLowerCase().includes("msedgewebview2.exe")).length;
}

/** Starts the EXE; with a data folder it uses that instead of %LOCALAPPDATA%\LordCricketXXVI (LCXXVI_DATA_DIR). */
async function startWindow(dataDir?: string): Promise<Running> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    LCXXVI_REMOTE_DEBUGGING_PORT: String(cdpPort),
    LCXXVI_TEST_HOOKS: "1",
    LCXXVI_DOWNLOAD_DIR: downloads,
  };
  delete env.PORT;
  delete env.LCXXVI_DATA_DIR;
  if (dataDir) env.LCXXVI_DATA_DIR = dataDir;
  const child = spawn(exe, [], { env, stdio: "ignore", windowsHide: false });
  let h: Running["health"] | null = null;
  rmSync(join(dataDir ?? dataRoot, "launcher.log"), { force: true });
  for (let i = 0; i < 90 && !h; i += 1) {
    if (child.exitCode !== null) throw new Error(`LordPenwrightKCCricket2027.exe exited early with code ${child.exitCode}`);
    h = await health();
    if (!h) await sleep(1000);
  }
  if (!h) throw new Error(`LordPenwrightKCCricket2027.exe did not report healthy at ${base} within 90 s.\n${launcherLog(dataDir)}`);
  expect(h.mode, "the EXE served the game in its own WebView2 window, not the Edge fallback").toBe("webview2");
  // The window reports "ready" once its first page has loaded.
  for (let i = 0; i < 90 && h?.window !== "ready"; i += 1) {
    if (h?.window?.startsWith("failed")) break;
    await sleep(1000);
    h = (await health()) ?? h;
  }
  if (h?.window !== "ready") throw new Error(`The WebView2 window did not become ready (window: ${h?.window}).\n${launcherLog(dataDir)}`);
  let browser: Browser | null = null;
  let lastError: unknown = null;
  for (let i = 0; i < 60 && !browser; i += 1) {
    try {
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${cdpPort}`);
    } catch (error) {
      lastError = error;
      await sleep(1000);
    }
  }
  if (!browser) throw new Error(`Could not connect to the WebView2 window on port ${cdpPort}: ${String(lastError)}\n${launcherLog(dataDir)}`);
  let page: Page | undefined;
  for (let i = 0; i < 60 && !page; i += 1) {
    page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().startsWith(base));
    if (!page) await sleep(1000);
  }
  if (!page) throw new Error(`The WebView2 window never opened ${base}`);
  return { child, browser, page, health: h };
}

async function stopWindow(running: Running): Promise<void> {
  // The program's own shutdown closes the window, so WebView2 shuts its browser down normally and writes its storage
  // out; only then does Playwright let go of the connection.
  await fetch(`${base}/__lcxxvi-shutdown`, { method: "POST", headers: { "X-LCXXVI-Shutdown": "1" } }).catch(() => undefined);
  for (let i = 0; i < 30 && running.child.exitCode === null; i += 1) await sleep(1000);
  await running.browser.close().catch(() => undefined);
  if (running.child.exitCode === null) {
    running.child.kill();
    throw new Error("LordPenwrightKCCricket2027.exe did not exit after the launcher's own shutdown request");
  }
  // The window's browser processes hold the user data folder for a moment after the program exits.
  for (let i = 0; i < 30 && webViewProcessCount() > 0; i += 1) await sleep(1000);
}

/** Every stored row of the saves with a game record, as JSON in key order (as tests/ui/save-safety.spec.ts). */
async function savedRows(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolveDb, reject) => {
      const request = indexedDB.open("lord-cricket-xxvi");
      request.onsuccess = () => resolveDb(request.result);
      request.onerror = () => reject(request.error);
    });
    const all = <T,>(request: IDBRequest<T>) => new Promise<T>((resolveAll, reject) => { request.onsuccess = () => resolveAll(request.result); request.onerror = () => reject(request.error); });
    const saveIds = (await all(db.transaction("games", "readonly").objectStore("games").getAllKeys())) as string[];
    const out: Record<string, string[]> = {};
    for (const saveId of saveIds) {
      const rows: string[] = [];
      for (const store of ["games", "snapshots", "events", "commands", "projections"]) {
        const range = store === "games" ? IDBKeyRange.only(saveId) : IDBKeyRange.bound([saveId], [saveId, []]);
        for (const value of await all(db.transaction(store, "readonly").objectStore(store).getAll(range))) rows.push(`${store} ${JSON.stringify(value)}`);
      }
      out[saveId] = rows;
    }
    db.close();
    return out;
  });
}

test("the game's own WebView2 window: loads, starts its workers, backs up, restores and keeps a save across a restart", async () => {
  if (process.platform !== "win32") throw new Error("This test needs Windows and a built LordPenwrightKCCricket2027.exe (stage 11C).");
  expect(existsSync(exe), `built EXE at ${exe}`).toBe(true);
  rmSync(downloads, { recursive: true, force: true });
  mkdirSync(downloads, { recursive: true });

  let running = await startWindow();
  try {
    const { page, child } = running;
    let backup: string | undefined;
    console.log(`WebView2 window: runtime ${running.health.webview2}, EXE process ${running.health.pid}`);
    expect(running.health.webview2 ?? "").toMatch(/^\d+\.\d+\.\d+\.\d+/);

    // The title loads, in the program's own user data folder.
    await expect(page).toHaveTitle(/Lord Penwright KC Cricket 2027/);
    await expect(page.getByRole("button", { name: /Quick match/ })).toBeVisible({ timeout: 60_000 });
    expect(existsSync(join(dataRoot, "WebView2", "EBWebView")), `user data folder under ${dataRoot}`).toBe(true);

    // The offline service worker becomes active.
    await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active)), { timeout: 60_000 }).toBe(true);

    // A save is created.
    await page.evaluate(() => { location.hash = "#exhibition"; });
    await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 60_000 });
    await page.getByRole("button", { name: "Confirm XIs and start" }).click();
    await expect(page.getByRole("button", { name: "Call heads" })).toBeEnabled({ timeout: 60_000 });
    await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 60_000 });
    const before = await savedRows(page);
    expect(Object.keys(before)).toHaveLength(1);

    // Workers: the browser lists the game's dedicated worker (the match runs in it) and its service worker. Playwright's
    // page.workers() does not report them for a page it attached to over CDP, so the browser's own target list is read.
    const cdp = await running.browser.newBrowserCDPSession();
    const targets = (await cdp.send("Target.getTargets")) as { targetInfos: { type: string; url: string }[] };
    await cdp.detach();
    const kinds = targets.targetInfos.filter((t) => t.url.startsWith(base)).map((t) => t.type);
    console.log(`WebView2 targets on ${base}: ${kinds.join(", ")}`);
    expect(kinds).toContain("worker");
    expect(kinds).toContain("service_worker");

    // The first-run notice shows, and its Restore offer opens Settings at Save safety. The button is pressed through
    // Windows UI Automation when the runner's desktop allows it, else through the EXE's CI-only test hook, which
    // clicks the same button.
    expect(running.health.notice, "the first-run notice shows on a first start").toBe(true);
    const click = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(repoRoot, "tools", "windows", "click-window-button.ps1"), "-ProcessId", String(child.pid), "-Name", "Restore from a backup...", "-TimeoutSeconds", "10", "-Screenshot", resolve(repoRoot, "test-results", "webview2", "window-first-run.png")], { encoding: "utf8", timeout: 60_000 });
    console.log(`UI Automation: exit ${click.status}\n${click.stdout}${click.stderr}`);
    test.info().annotations.push({ type: "first-run-button", description: click.status === 0 ? "pressed through UI Automation" : "UI Automation could not see it; pressed through the test hook" });
    if (click.status !== 0) {
      const press = await fetch(`${base}/__lcxxvi-test-press?name=${encodeURIComponent("Restore from a backup...")}`, { method: "POST", headers: { "X-LCXXVI-Test": "1" } });
      expect(press.status, "the first-run notice has a Restore from a backup... button").toBe(204);
    }
    await expect.poll(() => new URL(page.url()).hash, { timeout: 30_000 }).toBe("#settings");
    const safety = page.getByTestId("save-safety");
    await expect(safety).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("save-safety-origin")).toContainText(base);

    // Backed up. Over CDP, Playwright takes charge of the window's downloads (it sets the download behaviour on
    // connect), so the file arrives as a Playwright download; without that it lands in the folder the EXE was given.
    const downloading = page.waitForEvent("download", { timeout: 120_000 }).catch(() => null);
    await page.getByTestId("save-safety-backup").click();
    await expect(page.getByTestId("save-safety-backup-status")).toContainText(/Backup ready: 1 save and \d+ records?/, { timeout: 120_000 });
    const download = await downloading;
    if (download) {
      expect(download.suggestedFilename()).toMatch(/^lord-penwright-kc-cricket-saves-.*\.lcxxvi-saves$/);
      const file = join(downloads, download.suggestedFilename());
      await download.saveAs(file);
      test.info().annotations.push({ type: "backup-download", description: "taken through the Playwright download event" });
    }
    for (let i = 0; i < 60 && !backup; i += 1) {
      const done = readdirSync(downloads).filter((f) => /^lord-penwright-kc-cricket-saves-.*\.lcxxvi-saves$/.test(f));
      const file = done[0] ? join(downloads, done[0]) : undefined;
      if (file && statSync(file).size > 0) backup = file;
      else await sleep(1000);
    }
    expect(backup, `backup file in ${downloads}\n${launcherLog()}`).toBeTruthy();

    // Budget 8's probe now sees the window's processes (msedgewebview2.exe).
    const memory = measureTotalApplicationMemory({ browserName: "webview2", mainThreadJsHeapBytes: null, userAgentSpecificBytes: null });
    console.log(`WebView2 memory: ${JSON.stringify(memory)}`);
    expect(memory.matchedProcessCount).toBeGreaterThan(0);
    test.info().annotations.push({ type: "webview2-memory", description: JSON.stringify(memory) });
    await stopWindow(running);

    // Restored: the window on an empty save folder has no saves; the backup is restored there one save at a time.
    rmSync(freshData, { recursive: true, force: true });
    running = await startWindow(freshData);
    const fresh = running.page;
    expect(existsSync(join(freshData, "WebView2", "EBWebView")), `user data folder under ${freshData}`).toBe(true);
    // (The game's database is not opened from the test here: opening it before the game would create it without its
    // stores. The restore screen below shows the save is not in this window yet.)
    await fresh.evaluate(() => { location.hash = "#settings"; });
    await expect(fresh.getByTestId("save-safety")).toBeVisible({ timeout: 60_000 });
    await fresh.getByTestId("save-safety-restore-file").setInputFiles(backup!);
    const units = fresh.getByTestId("save-safety-unit");
    const saveUnit = units.and(fresh.locator('[data-unit-kind="SAVE"]'));
    await expect(saveUnit).toContainText("Not in this browser yet", { timeout: 60_000 });
    await fresh.getByTestId("save-safety-restore-all").click();
    await expect(fresh.getByTestId("save-safety-restore-status")).toContainText("Finished.", { timeout: 120_000 });
    await expect(saveUnit).toContainText("Restored");
    await expect(units.filter({ hasText: "Something went wrong" })).toHaveCount(0);
    await expect(units.filter({ hasText: "damaged" })).toHaveCount(0);
    // The window's own settings, if it already wrote some, are a conflict kept until replaced (stage 11A).
    const settings = units.and(fresh.locator('[data-unit-kind="SETTINGS"]'));
    if ((await settings.count()) > 0 && /A different version is here/.test((await settings.textContent()) ?? "")) {
      await settings.getByRole("button", { name: "Replace the one here…" }).click();
      await settings.getByRole("button", { name: "Replace it" }).click();
      await expect(settings).toContainText("Replaced with the backup's version", { timeout: 60_000 });
    }
    expect(await savedRows(fresh)).toEqual(before);

    // Survives a restart: close the program, start it again on the same folder, and the restored match is there.
    await stopWindow(running);
    running = await startWindow(freshData);
    const again = running.page;
    expect(await savedRows(again)).toEqual(before);
    await again.evaluate(() => { location.hash = "#title"; });
    const resume = again.getByTestId("title-continue");
    await expect(resume).toHaveAttribute("data-kind", "MATCH", { timeout: 60_000 });
    await expect(resume).toContainText("In progress: at the toss");
  } finally {
    await stopWindow(running).catch((error) => console.log(`stopping the window: ${String(error)}`));
  }
});
