/**
 * Long-career soak CLI (Stage 16 part 4). A manual or nightly command, not part of the pull-request gate.
 *
 *   node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs scripts/soak-long-career.ts \
 *     --seed=soak-a --seasons=20 --store=indexeddb \
 *     --fake-indexeddb=/abs/path/to/node_modules/fake-indexeddb/build/esm/index.js --out=test-results/soak/soak-a.json
 *
 * Optional: `--keep-exports=<dir>` writes each season's export file there; `--max-rss-mib=<n>` stops the run once RSS
 * after a season is above n MiB. Each season's row records the export's and the import's memory (`exportMemory`,
 * `importMemory`: baseline after a forced collection and peaks sampled every 20 ms).
 *
 * It runs under vite-node (installed with vitest) rather than tsx because the career service imports the world file
 * with Vite's `?raw` suffix.
 *
 * `--store=memory` needs nothing extra. `--store=indexeddb` runs the production IndexedDB repositories on
 * fake-indexeddb, which is not a project dependency: install it outside the repository and pass the path of its ESM
 * entry. Writes one JSON result and prints one line per season. Exit code 0 only when every season completed with no
 * invariant break.
 */
import { writeFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { runLongCareerSoak, type SoakStore } from "./long-career-soak.js";

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

const seed = arg("seed") ?? "soak-a";
const seasons = Number.parseInt(arg("seasons") ?? "20", 10);
const store = (arg("store") ?? "memory") as SoakStore;
const out = arg("out") ?? `test-results/soak/${seed}-${store}.json`;
const teamIndex = Number.parseInt(arg("team") ?? "3", 10);
const profileMode = arg("profile") === "same" ? "same-profile" : "fresh-import";
const fullReplaySeasons = (arg("full-replay") ?? "").split(",").filter(Boolean).map(Number);
// Optional: keep every season's export file (for measuring export and import apart from the soak).
const keepExportsDir = arg("keep-exports");

let newIndexedDbFactory: (() => unknown) | undefined;
if (store === "indexeddb") {
  const path = arg("fake-indexeddb");
  if (!path) throw new Error("--store=indexeddb needs --fake-indexeddb=<path to fake-indexeddb ESM entry>");
  const mod = (await import(pathToFileURL(path).href)) as { IDBFactory: new () => unknown; IDBKeyRange: unknown };
  const g = globalThis as Record<string, unknown>;
  // The repositories use the global IndexedDB names, as in a browser.
  for (const [k, v] of Object.entries(mod)) if (k.startsWith("IDB")) g[k] = v;
  newIndexedDbFactory = () => new mod.IDBFactory();
} else if (store !== "memory") {
  throw new Error(`Unknown --store=${store}`);
}

let revision = "unknown";
try {
  revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
} catch {
  // Not a checkout; the revision stays unknown.
}
const maxRssMiB = Number.parseInt(arg("max-rss-mib") ?? "0", 10);
const partialRows: unknown[] = [];
await mkdir(dirname(out), { recursive: true });
if (keepExportsDir) await mkdir(keepExportsDir, { recursive: true });
const startedAt = new Date().toISOString();
const started = performance.now();
const result = await runLongCareerSoak({
  seed,
  seasons,
  teamIndex,
  store,
  fullReplaySeasons,
  profileMode,
  ...(keepExportsDir ? { keepExportsDir } : {}),
  ...(newIndexedDbFactory ? { newIndexedDbFactory } : {}),
  onSeason: (row) => {
    partialRows.push(row);
    // A partial result after every season, so a stopped run still leaves its evidence.
    writeFileSync(`${out}.partial.json`, `${JSON.stringify({ seed, store, revision, partial: true, rows: partialRows }, null, 2)}\n`);
    console.log(
      JSON.stringify({
        seed,
        season: row.seasonNumber,
        playMs: row.playMs,
        rolloverMs: row.rolloverMs,
        exportMs: row.exportMs,
        importMs: row.importMs,
        exportBytes: row.exportBytes,
        rssMiB: row.memory.rssMiB,
        heapUsedMiB: row.memory.heapUsedMiB,
        heapTotalMiB: row.memory.heapTotalMiB,
        externalMiB: row.memory.externalMiB,
        arrayBuffersMiB: row.memory.arrayBuffersMiB,
        exportMemory: row.exportMemory,
        importMemory: row.importMemory,
        breaks: row.invariantBreaks,
        softMisses: row.softTargetMisses,
        storageMB: row.storage ? Math.round(Object.values(row.storage).reduce((sum, v) => sum + v.jsonBytes, 0) / 1e5) / 10 : null,
      }),
    );
    // Guard for a shared machine: stop (recorded as aborted) before the process takes too much memory.
    if (maxRssMiB > 0 && row.memory.rssMiB > maxRssMiB) throw new Error(`SOAK_RSS_LIMIT_EXCEEDED:${row.memory.rssMiB}>${maxRssMiB}`);
  },
});
const output = {
  ...result,
  revision,
  node: process.version,
  platform: `${process.platform}-${process.arch}`,
  gcExposed: typeof (globalThis as { gc?: unknown }).gc === "function",
  startedAt,
  finishedAt: new Date().toISOString(),
  totalWallMs: Math.round(performance.now() - started),
};
await writeFile(out, `${JSON.stringify(output, null, 2)}\n`);
const status = result.aborted || result.invariantBreakCount > 0 || result.seasonsCompleted < seasons ? "FAIL" : "PASS";
console.log(JSON.stringify({ status, seed, store, seasonsCompleted: result.seasonsCompleted, invariantBreakCount: result.invariantBreakCount, aborted: result.aborted, out }));
process.exitCode = status === "PASS" ? 0 : 1;
