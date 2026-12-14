/**
 * Plan step 5, stage 4A measurements (docs/pavilion/step5/STAGE4A_PLAY_AND_SAVING.md): a ten-season 24-club career on
 * stage 3C's seed and club, saved at every match day in seasons 1, 3 and 10 and at each season's opening otherwise,
 * then export V9 and import at season 10 measured in memory (stage 3C's way) and streamed (stage 4A's way).
 *
 *   NODE_OPTIONS=--max-old-space-size=4096 node --expose-gc --import tsx scripts/step5/tiered-stage4a-measure.ts \
 *     [--seasons 10] [--match-day-seasons 1,3,10] [--output <summary.json>]
 *
 * The store is on disk (scripts/step5/disk-tiered-store.ts), so the heap is the game's working set. Heap figures are
 * `heapUsed` after two forced collections; "peak" figures sample `heapUsed` every 20 ms without forcing collections.
 * Writes nothing into the repository; the stores go to the system's temporary folder and are removed at the end.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, platform, release, tmpdir, totalmem } from "node:os";
import { join } from "node:path";
import { canonicalJson } from "@lcxxvi/contracts";
import { parseZip } from "@lcxxvi/persistence";
import { TieredWorldRepository, tieredSaveOpening, type TieredCareerSaveState } from "@lcxxvi/persistence/tiered";
import { exportPortableV9, exportPortableV9Streamed, importPortableV9, importPortableV9Streamed, readPortableV9, readPortableV9Prepared } from "@lcxxvi/persistence/tiered-portable";
import {
  advanceTieredWorldSeasonAsync, closeTieredWorldSeason, createNewTieredWorldState, isTieredMatchDayState, playTieredWorldToNextMatchDayAsync,
  verifyTieredWorldBytes,
} from "@lcxxvi/simulation/tiered";
import { DiskTieredWorldStore } from "./disk-tiered-store.js";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "10");
const matchDaySeasons = new Set((argValue("--match-day-seasons") ?? "1,3,10").split(",").map(Number));
const outputPath = argValue("--output");
const SAVE_ID = "tiered-stage4a";
const OWNER = "stage4a-measure";
/** Stage 3 part B2's pinned five-season run: hash prefixes (the same as stage 3C's persisted run). */
const PINNED_3B2 = ["c3e4f917", "cd3c1dd6", "0f62d024", "d57cb8b7", "15d87f43"];

const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(readFileSync("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(readFileSync("packages/data/worlds/fictional-tiers-24-01.manifest.json", "utf8")),
  new Uint8Array(readFileSync("packages/data/worlds/fictional-nations-08-01.json")),
);
const failures: string[] = [];
const check = (ok: boolean, message: string) => { if (!ok) failures.push(message); };
const gc = (globalThis as { gc?: () => void }).gc;
const heapMb = () => { gc?.(); gc?.(); return Math.round(process.memoryUsage().heapUsed / 1048576); };
const ms = (start: number) => Math.round(performance.now() - start);
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));
/** Runs `work` while sampling the heap; returns its result, its time and the peak heap seen (MB, no forced collection). */
async function measured<T>(work: () => Promise<T>): Promise<{ value: T; ms: number; peakHeapMb: number }> {
  gc?.(); gc?.();
  let peak = process.memoryUsage().heapUsed;
  const timer = setInterval(() => { peak = Math.max(peak, process.memoryUsage().heapUsed); }, 20);
  const t = performance.now();
  try {
    const value = await work();
    peak = Math.max(peak, process.memoryUsage().heapUsed);
    return { value, ms: ms(t), peakHeapMb: Math.round(peak / 1048576) };
  } finally {
    clearInterval(timer);
  }
}

const dirs: string[] = [];
const tempStore = (name: string) => { const dir = mkdtempSync(join(tmpdir(), `lcxxvi-stage4a-${name}-`)); dirs.push(dir); return new DiskTieredWorldStore(dir); };
const store = tempStore("career");
const repo = new TieredWorldRepository(store);
const career = { worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed: "lcxxvi-step5-stage3b-run-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-17" } as const;
let now = 1_000;
const lease = async (target = repo, saveId = SAVE_ID) => { now += 1_000; check(await target.acquireLease(saveId, OWNER, now), "lease refused"); };

const started = performance.now();
const initial = createNewTieredWorldState(career);
await lease();
await repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "Stage 4A", expectedRevision: null, state: initial.state, ownerId: OWNER, now, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });

type MatchDayRow = { day: string; playMs: number; saveMs: number; checkpointBytes: number; archives: number };
type SeasonRow = {
  season: number; mode: "MATCH_DAY" | "SEASON"; careerSeasonSha256: string; playMs: number; saveMs: number;
  matchDays?: MatchDayRow[]; midSeasonLoad?: { day: string; loadMs: number; heapAfterLoadMb: number; checkpointBytes: number } | undefined;
  heapAfterOpeningLoadMb: number;
};
const rows: SeasonRow[] = [];

async function playAndSaveMatchDay(from: TieredCareerSaveState): Promise<{ row: MatchDayRow; dayOffset: number; finished: boolean }> {
  let t = performance.now();
  const step = await playTieredWorldToNextMatchDayAsync({ state: from, nationPack }, async () => { await turn(); });
  const playMs = ms(t);
  await lease();
  t = performance.now();
  await repo.commit({
    saveId: SAVE_ID, kind: "AUTO", title: "Stage 4A", expectedRevision: from.revision, state: step.state, ownerId: OWNER, now, updatedAt: `${step.state.progress.lastPlayedDate}T00:00:00.000Z`,
    archives: step.archives, rosterPacks: step.rosterPacks,
  });
  const saveMs = ms(t);
  return {
    row: { day: step.state.progress.lastPlayedDate, playMs, saveMs, checkpointBytes: Buffer.byteLength(canonicalJson(step.state)), archives: step.archives.length },
    dayOffset: step.state.progress.dayOffset, finished: step.seasonFinished,
  };
}
const hashes: string[] = [];
let saved: TieredCareerSaveState = initial.state;

for (let season = 1; season <= seasons; season += 1) {
  if (!matchDaySeasons.has(season)) {
    let t = performance.now();
    const advance = await advanceTieredWorldSeasonAsync({ state: tieredSaveOpening(saved), nationPack }, async () => { await turn(); });
    const playMs = ms(t);
    await lease();
    t = performance.now();
    await repo.commit({
      saveId: SAVE_ID, kind: "AUTO", title: "Stage 4A", expectedRevision: saved.revision, state: advance.state, ownerId: OWNER, now, updatedAt: `${2027 + season}-03-01T00:00:00.000Z`,
      completedRecords: [advance.completedRecord], digestSets: [advance.digestSet], archives: advance.archives, rosterPacks: advance.rosterPacks,
    });
    const saveMs = ms(t);
    hashes.push(advance.careerSeason.careerSeasonSha256);
    saved = null as unknown as TieredCareerSaveState;
    saved = (await repo.load(SAVE_ID))!.state;
    rows.push({ season, mode: "SEASON", careerSeasonSha256: advance.careerSeason.careerSeasonSha256, playMs, saveMs, heapAfterOpeningLoadMb: heapMb() });
  } else {
    const matchDays: MatchDayRow[] = [];
    let midSeasonLoad: SeasonRow["midSeasonLoad"];
    let playMs = 0;
    let saveMs = 0;
    for (;;) {
      // Played and saved in a function, so nothing of the day is still referenced when the heap is measured.
      const day = await playAndSaveMatchDay(saved);
      playMs += day.row.playMs;
      saveMs += day.row.saveMs;
      matchDays.push(day.row);
      // Mid-season: drop everything and load the save back (the first save after the first window).
      saved = null as unknown as TieredCareerSaveState;
      const t2 = performance.now();
      const loaded = (await repo.load(SAVE_ID))!;
      const loadMs = ms(t2);
      saved = loaded.state;
      if (midSeasonLoad === undefined && day.dayOffset >= 16) {
        midSeasonLoad = { day: day.row.day, loadMs, heapAfterLoadMb: heapMb(), checkpointBytes: day.row.checkpointBytes };
      }
      if (day.finished) break;
    }
    check(isTieredMatchDayState(saved), `season ${season}: the last save is not a match-day save`);
    if (!isTieredMatchDayState(saved)) break;
    const closed = closeTieredWorldSeason({ state: saved, nationPack });
    await lease();
    const t = performance.now();
    await repo.commit({
      saveId: SAVE_ID, kind: "AUTO", title: "Stage 4A", expectedRevision: saved.revision, state: closed.state, ownerId: OWNER, now, updatedAt: `${2027 + season}-03-01T00:00:00.000Z`,
      completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
    });
    saveMs += ms(t);
    hashes.push(closed.careerSeason.careerSeasonSha256);
    saved = null as unknown as TieredCareerSaveState;
    saved = (await repo.load(SAVE_ID))!.state;
    rows.push({ season, mode: "MATCH_DAY", careerSeasonSha256: closed.careerSeason.careerSeasonSha256, playMs, saveMs, matchDays, midSeasonLoad, heapAfterOpeningLoadMb: heapMb() });
  }
  const row = rows.at(-1)!;
  process.stderr.write(`season ${season} (${row.mode}): ${row.careerSeasonSha256.slice(0, 8)} play ${row.playMs} ms, saves ${row.saveMs} ms${row.midSeasonLoad ? `, mid-season load ${row.midSeasonLoad.loadMs} ms, heap ${row.midSeasonLoad.heapAfterLoadMb} MB` : ""}\n`);
}
PINNED_3B2.forEach((prefix, i) => { if (hashes[i] !== undefined) check(hashes[i]!.startsWith(prefix), `season ${i + 1}: ${hashes[i]} is not the pinned ${prefix}`); });

// ----- Export and import at the last season's end: in memory (stage 3C) and streamed (stage 4A) ------------------------

const exportedAt = "2037-03-01T00:00:00.000Z";
const oldExport = await measured(() => exportPortableV9(repo, SAVE_ID, exportedAt));
const newExport = await measured(() => exportPortableV9Streamed(repo, SAVE_ID, exportedAt));
check(Buffer.compare(Buffer.from(oldExport.value), Buffer.from(newExport.value)) === 0, "the streamed export differs from the in-memory export");
const oldRead = await measured(() => readPortableV9(oldExport.value));
const newRead = await measured(() => readPortableV9Prepared(oldExport.value));
const importOld = new TieredWorldRepository(tempStore("import-old"));
const oldImport = await measured(() => importPortableV9(importOld, oldExport.value, { saveId: SAVE_ID, title: "Stage 4A", ownerId: OWNER, now, updatedAt: exportedAt }));
const importNew = new TieredWorldRepository(tempStore("import-new"));
const newImport = await measured(() => importPortableV9Streamed(importNew, oldExport.value, { saveId: SAVE_ID, title: "Stage 4A", ownerId: OWNER, now, updatedAt: exportedAt }));
const again = await exportPortableV9Streamed(importNew, SAVE_ID, exportedAt);
const stripKind = (bytes: Uint8Array) => {
  const zip = parseZip(bytes, 1 << 30, 1 << 30);
  const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!)) as { summary: Record<string, unknown> };
  return canonicalJson([{ ...manifest, summary: { ...manifest.summary, kind: null, title: null } }, [...zip.entries()].filter(([n]) => n !== "manifest.json").map(([n, d]) => [n, Buffer.from(d).toString("base64")])]);
};
check(stripKind(again) === stripKind(oldExport.value), "the streamed import does not export the same file");
check(oldImport.value.summary.stateSha256 === newImport.value.summary.stateSha256, "the two imports give different states");

const summary = {
  command: `NODE_OPTIONS=--max-old-space-size=4096 node --expose-gc --import tsx scripts/step5/tiered-stage4a-measure.ts --seasons ${seasons} --match-day-seasons ${[...matchDaySeasons].join(",")}`,
  machine: { platform: platform(), release: release(), cpus: cpus().length, cpuModel: cpus()[0]?.model ?? null, totalMemoryGb: Math.round(totalmem() / 1e9), node: process.version },
  seasons: rows,
  careerSeasonSha256: hashes,
  exportAtSeason: seasons,
  export: {
    bytes: oldExport.value.byteLength,
    inMemory: { ms: oldExport.ms, peakHeapMb: oldExport.peakHeapMb },
    streamed: { ms: newExport.ms, peakHeapMb: newExport.peakHeapMb },
    byteIdentical: Buffer.compare(Buffer.from(oldExport.value), Buffer.from(newExport.value)) === 0,
  },
  read: { inMemory: { ms: oldRead.ms, peakHeapMb: oldRead.peakHeapMb }, prepared: { ms: newRead.ms, peakHeapMb: newRead.peakHeapMb } },
  import: { inMemory: { ms: oldImport.ms, peakHeapMb: oldImport.peakHeapMb }, streamed: { ms: newImport.ms, peakHeapMb: newImport.peakHeapMb }, reExportSameExceptKind: stripKind(again) === stripKind(oldExport.value) },
  totalMs: ms(started),
  failures,
};
for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
const text = `${JSON.stringify(summary, null, 2)}\n`;
if (outputPath) writeFileSync(outputPath, text);
process.stdout.write(text);
if (failures.length) {
  process.stderr.write(`FAIL: ${failures.join("; ")}\n`);
  process.exitCode = 1;
}
