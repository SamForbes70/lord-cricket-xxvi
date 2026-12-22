/**
 * Plan step 5, stage 5B, owner item 37 (docs/decisions/OWNER_DECISIONS_2026-12-07.md): the peak memory of importing a
 * long three-tier career in a real browser, against the 768 MiB application budget (docs/PERFORMANCE_BUDGETS.md,
 * budget 8: process-tree PSS on Linux, including workers and native allocations). Report:
 * docs/pavilion/step5/STAGE5B_PROOF.md.
 *
 * Serves the built app (`npm run build` first) with the repository's preview server on its own port, launches
 * Playwright's Chromium as a server so its process id is known, opens `#tiered-career` in a fresh context (a fresh
 * profile) and imports the given export through the screen's import control, as a user would. While it runs, the
 * browser's whole process tree is sampled from /proc: PSS from `smaps_rollup` (the budget's measure) and RSS. The page's
 * main-thread JS heap is read through the DevTools protocol. Linux only. Nothing is written to the repository.
 *
 *   node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <season-21-opening.lcxxvi> --season 21 \
 *     [--port 4195] [--interval-ms 200] [--recover] [--output <result.json>]
 *
 * With `--recover` it measures continuing a damaged career in a new copy instead: the import, one match day and a
 * damaged newest checkpoint come first and are not measured, then the page is loaded again and the copy is made.
 */
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { cpus, platform, release, totalmem } from "node:os";
import { chromium } from "@playwright/test";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const exportPath = argValue("--export");
if (!exportPath) throw new Error("--export is required");
const expectedSeason = Number(argValue("--season") ?? "21");
const port = Number(argValue("--port") ?? "4195");
const intervalMs = Number(argValue("--interval-ms") ?? "200");
const outputPath = argValue("--output");
const recover = process.argv.includes("--recover");
const BUDGET_BYTES = 768 * 1024 * 1024;
if (platform() !== "linux") throw new Error("Linux only: the sampler reads /proc");

/** Every descendant of `root` (and `root`), from `ps`. */
function processTree(root: number): number[] {
  const ps = spawnSync("ps", ["-eo", "pid=,ppid="], { encoding: "utf8" });
  const children = new Map<number, number[]>();
  for (const line of ps.stdout.split("\n")) {
    const m = line.trim().match(/^(\d+)\s+(\d+)$/);
    if (!m) continue;
    const pid = Number(m[1]), ppid = Number(m[2]);
    (children.get(ppid) ?? children.set(ppid, []).get(ppid)!).push(pid);
  }
  const out: number[] = [];
  const stack = [root];
  while (stack.length) { const pid = stack.pop()!; out.push(pid); stack.push(...(children.get(pid) ?? [])); }
  return out;
}
function sampleTree(root: number) {
  let pssKb = 0, rssKb = 0, count = 0;
  for (const pid of processTree(root)) {
    try {
      const rollup = readFileSync(`/proc/${pid}/smaps_rollup`, "utf8");
      pssKb += Number(rollup.match(/^Pss:\s+(\d+)\s+kB/m)?.[1] ?? 0);
      rssKb += Number(rollup.match(/^Rss:\s+(\d+)\s+kB/m)?.[1] ?? 0);
      count += 1;
    } catch { /* the process ended between the listing and the read */ }
  }
  return { at: Date.now(), pssBytes: pssKb * 1024, rssBytes: rssKb * 1024, processes: count };
}

async function waitForServer(url: string, timeoutMs: number) {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const ok = await new Promise<boolean>((resolve) => { const r = request(url, (res) => { res.resume(); resolve((res.statusCode ?? 500) < 500); }); r.on("error", () => resolve(false)); r.end(); });
    if (ok) return;
    if (Date.now() > until) throw new Error(`server did not start at ${url}`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

const server = spawn(process.execPath, ["scripts/ui-preview-server.mjs", `--port=${port}`], { stdio: ["ignore", "pipe", "pipe"] });
let serverLog = "";
server.stdout.on("data", (c) => { serverLog += String(c); });
server.stderr.on("data", (c) => { serverLog += String(c); });
const base = `http://127.0.0.1:${port}`;
const result: Record<string, unknown> = {
  command: process.argv.slice(1).join(" "), exportPath, exportBytes: statSync(exportPath).size, expectedSeason, budgetBytes: BUDGET_BYTES,
  machine: { platform: platform(), release: release(), cpus: cpus().length, cpuModel: cpus()[0]?.model ?? null, totalMemoryGb: Math.round(totalmem() / 1e9), node: process.version },
  method: "LINUX_PROC_PSS_AND_RSS over the Chromium server's process tree, sampled every interval",
  intervalMs,
};
const browserServer = await chromium.launchServer({ headless: true });
try {
  await waitForServer(base, 60_000);
  const browserPid = browserServer.process().pid!;
  const browser = await chromium.connect(browserServer.wsEndpoint());
  result.browserVersion = browser.version();
  const context = await browser.newContext({ acceptDownloads: false });
  const page = await context.newPage();
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(`${base}/#tiered-career`);
  await page.getByTestId("tiered-import").waitFor({ state: "attached", timeout: 120_000 });
  await page.waitForFunction(() => !(document.querySelector("[data-testid=tiered-import]") as HTMLInputElement | null)?.disabled, null, { timeout: 120_000 });
  const status = page.getByTestId("tiered-status");
  const problem = page.getByTestId("tiered-problem");
  if (recover) {
    await page.getByTestId("tiered-import").setInputFiles(exportPath);
    await status.filter({ hasText: `Season ${expectedSeason} ` }).waitFor({ timeout: 1_800_000 });
    await page.getByTestId("tiered-advance").click();
    await status.filter({ hasText: "Saved after the matches of" }).waitFor({ timeout: 600_000 });
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => { const q = indexedDB.open("lord-cricket-xxvi", 1); q.onsuccess = () => resolve(q.result); });
      await new Promise<void>((resolve) => {
        const tx = db.transaction("snapshots", "readwrite");
        tx.objectStore("snapshots").getAll().onsuccess = (e) => {
          const newest = (e.target as IDBRequest<{ checkpointSerial: number }[]>).result.sort((a, b) => b.checkpointSerial - a.checkpointSerial)[0]!;
          tx.objectStore("snapshots").put({ ...newest, payload: "{}" });
        };
        tx.oncomplete = () => resolve();
      });
      db.close();
    });
    await page.reload();
    await page.getByTestId("tiered-recover").waitFor({ timeout: 600_000 });
  }
  await page.waitForTimeout(3_000);
  const cdp = await context.newCDPSession(page);
  const jsHeap = async () => { const m = await cdp.send("Performance.getMetrics"); return m.metrics.find((x) => x.name === "JSHeapUsedSize")?.value ?? null; };
  await cdp.send("Performance.enable");
  const before = sampleTree(browserPid);
  result.before = { ...before, pageJsHeapBytes: await jsHeap() };

  const samples: ReturnType<typeof sampleTree>[] = [];
  let peakPageHeap = 0;
  const timer = setInterval(() => { samples.push(sampleTree(browserPid)); }, intervalMs);
  const heapTimer = setInterval(() => { void jsHeap().then((v) => { if (v !== null) peakPageHeap = Math.max(peakPageHeap, v); }).catch(() => undefined); }, 1_000);
  const started = Date.now();
  if (recover) await page.getByTestId("tiered-recover").click();
  else await page.getByTestId("tiered-import").setInputFiles(exportPath);
  await Promise.race([
    (recover ? page.getByTestId("tiered-recovered") : status.filter({ hasText: `Season ${expectedSeason} ` })).waitFor({ timeout: 1_800_000 }),
    problem.waitFor({ timeout: 1_800_000 }).then(async () => { throw new Error(`refused: ${await problem.textContent()}`); }),
  ]);
  const importMs = Date.now() - started;
  // Keep sampling while the page settles after the import.
  await page.waitForTimeout(5_000);
  clearInterval(timer);
  clearInterval(heapTimer);
  const after = sampleTree(browserPid);
  const peak = samples.reduce((a, b) => (b.pssBytes > a.pssBytes ? b : a), before);
  const peakRss = samples.reduce((a, b) => (b.rssBytes > a.rssBytes ? b : a), before);
  Object.assign(result, {
    importMs, statusText: await status.textContent(), pageErrors, samples: samples.length,
    peakPssBytes: peak.pssBytes, peakPssMiB: Math.round(peak.pssBytes / 1048576), peakPssAtMs: peak.at - started, peakPssProcesses: peak.processes,
    peakRssBytes: peakRss.rssBytes, peakRssMiB: Math.round(peakRss.rssBytes / 1048576),
    beforePssMiB: Math.round(before.pssBytes / 1048576), after: { ...after, pageJsHeapBytes: await jsHeap() }, afterPssMiB: Math.round(after.pssBytes / 1048576),
    peakPageJsHeapMiB: Math.round(peakPageHeap / 1048576),
    withinBudget: peak.pssBytes <= BUDGET_BYTES, verdict: peak.pssBytes <= BUDGET_BYTES ? "PASS" : "FAIL",
    timeline: samples.filter((_, i) => i % Math.max(1, Math.round(5_000 / intervalMs)) === 0).map((s) => ({ ms: s.at - started, pssMiB: Math.round(s.pssBytes / 1048576), rssMiB: Math.round(s.rssBytes / 1048576), processes: s.processes })),
  });
  await browser.close();
} catch (error) {
  result.error = (error as Error).message;
  result.verdict = "BLOCKED";
} finally {
  await browserServer.close();
  // Stop the preview server this script started, and its child, by process id.
  for (const pid of processTree(server.pid!).reverse()) { try { process.kill(pid, "SIGTERM"); } catch { /* already gone */ } }
}
result.serverLogTail = serverLog.slice(-1_000);
const text = `${JSON.stringify(result, null, 2)}\n`;
if (outputPath) writeFileSync(outputPath, text);
process.stdout.write(text);
if (result.verdict !== "PASS") process.exitCode = 1;
