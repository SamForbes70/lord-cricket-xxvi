/**
 * Plan step 5, stage 4C measurements (docs/pavilion/step5/STAGE4C_PLAY_OWN_MATCHES.md): a ten-season 24-club career
 * on stage 3C's seed and club, created as stage 4C creates one (world state V9, user matches allowed) and played with
 * every match on auto. Seasons 1 to 9 are played in one go and saved at each opening; season 10 is played match day by
 * match day and saved at each. Every season must give the pinned `careerSeasonSha256` of stage 3 part B2 (seasons 1
 * to 5) and stage 3C (seasons 6 to 10).
 *
 * At season 10's opening and again mid-season (the first save after the first international window) the career is
 * exported as V10 and imported into a fresh store, both streamed. The mid-season import is played on to the end of the
 * season and must give the same pinned season 10.
 *
 *   NODE_OPTIONS=--max-old-space-size=4096 node --expose-gc --import tsx scripts/step5/tiered-stage4c-measure.ts [--output <summary.json>]
 *
 * The store is on disk (scripts/step5/disk-tiered-store.ts), so the heap is the game's working set. Heap figures are
 * `heapUsed` after two forced collections; "peak" figures sample `heapUsed` every 20 ms without forcing collections.
 * Writes nothing into the repository; the stores go to the system's temporary folder and are removed at the end.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, platform, release, tmpdir, totalmem } from "node:os";
import { join } from "node:path";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION } from "@lcxxvi/contracts/tiered";
import { parseZip } from "@lcxxvi/persistence";
import { TieredWorldRepository, tieredSaveOpening, type TieredCareerSaveState } from "@lcxxvi/persistence/tiered";
import { exportPortableV10Streamed, importPortableStreamed } from "@lcxxvi/persistence/tiered-portable";
import {
  advanceTieredWorldSeasonAsync, closeTieredWorldSeason, createNewTieredWorldState, isTieredMatchDayState, playTieredWorldToNextMatchDayAsync,
  verifyTieredWorldBytes,
} from "@lcxxvi/simulation/tiered";
import { DiskTieredWorldStore } from "./disk-tiered-store.js";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const outputPath = argValue("--output");
const SEASONS = 10;
const SAVE_ID = "tiered-stage4c";
const OWNER = "stage4c-measure";
/** Stage 3 part B2's seasons 1 to 5 and stage 3C's seasons 6 to 10: `careerSeasonSha256` prefixes. */
const PINNED = ["c3e4f917", "cd3c1dd6", "0f62d024", "d57cb8b7", "15d87f43", "8408d5b9", "b0c0a4c8", "74f079c7", "6f81357d", "7c072e4e"];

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
const tempStore = (name: string) => { const dir = mkdtempSync(join(tmpdir(), `lcxxvi-stage4c-${name}-`)); dirs.push(dir); return new DiskTieredWorldStore(dir); };
const repo = new TieredWorldRepository(tempStore("career"));
const career = {
  worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed: "lcxxvi-step5-stage3b-run-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-17",
  userMatches: true,
} as const;
let now = 1_000;
const lease = async (target: TieredWorldRepository, saveId = SAVE_ID) => { now += 1_000; check(await target.acquireLease(saveId, OWNER, now), "lease refused"); };

const stripKind = (bytes: Uint8Array) => {
  const zip = parseZip(bytes, 1 << 30, 1 << 30);
  const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!)) as { summary: Record<string, unknown> };
  return canonicalJson([{ ...manifest, summary: { ...manifest.summary, kind: null, title: null } }, [...zip.entries()].filter(([n]) => n !== "manifest.json").map(([n, d]) => [n, Buffer.from(d).toString("base64")])]);
};

/** Export V10 then import it into a fresh store, both streamed; the import must export the same file. */
async function exportAndImport(label: string, exportedAt: string) {
  const exported = await measured(() => exportPortableV10Streamed(repo, SAVE_ID, exportedAt));
  const target = new TieredWorldRepository(tempStore(`import-${label}`));
  // The import keeps the save's own title and time, so the re-export can be compared byte for byte apart from its kind.
  const { summary: exportedSummary } = JSON.parse(new TextDecoder().decode(parseZip(exported.value, 1 << 30, 1 << 30).get("manifest.json")!)) as { summary: { title: string; updatedAt: string } };
  const imported = await measured(() => importPortableStreamed(target, exported.value, { saveId: SAVE_ID, title: exportedSummary.title, ownerId: OWNER, now, updatedAt: exportedSummary.updatedAt }));
  const again = await exportPortableV10Streamed(target, SAVE_ID, exportedAt);
  const sameFile = stripKind(again) === stripKind(exported.value);
  check(sameFile, `${label}: the import does not export the same file`);
  const saved = (await repo.load(SAVE_ID))!.state;
  check(imported.value.summary.stateSha256 === saved.stateSha256, `${label}: the import is not the saved state`);
  return {
    target,
    row: {
      at: label, bytes: exported.value.byteLength, exportMs: exported.ms, exportPeakHeapMb: exported.peakHeapMb, importMs: imported.ms, importPeakHeapMb: imported.peakHeapMb,
      reExportSameExceptKind: sameFile, stateVersion: saved.worldStateVersion,
    },
  };
}

const started = performance.now();
const initial = createNewTieredWorldState(career);
check(initial.state.worldStateVersion === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION, "the new career is not world state V9");
await lease(repo);
await repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "Stage 4C", expectedRevision: null, state: initial.state, ownerId: OWNER, now, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });

const hashes: string[] = [];
const seasonRows: { season: number; mode: "SEASON" | "MATCH_DAY"; careerSeasonSha256: string; playMs: number; saveMs: number; heapAfterOpeningLoadMb: number }[] = [];
const transfers: Awaited<ReturnType<typeof exportAndImport>>["row"][] = [];
let saved: TieredCareerSaveState = initial.state;

for (let season = 1; season < SEASONS; season += 1) {
  let t = performance.now();
  const advance = await advanceTieredWorldSeasonAsync({ state: tieredSaveOpening(saved), nationPack }, async () => { await turn(); });
  const playMs = ms(t);
  await lease(repo);
  t = performance.now();
  await repo.commit({
    saveId: SAVE_ID, kind: "AUTO", title: "Stage 4C", expectedRevision: saved.revision, state: advance.state, ownerId: OWNER, now, updatedAt: `${2027 + season}-03-01T00:00:00.000Z`,
    completedRecords: [advance.completedRecord], digestSets: [advance.digestSet], archives: advance.archives, rosterPacks: advance.rosterPacks,
  });
  const saveMs = ms(t);
  hashes.push(advance.careerSeason.careerSeasonSha256);
  saved = null as unknown as TieredCareerSaveState;
  saved = (await repo.load(SAVE_ID))!.state;
  seasonRows.push({ season, mode: "SEASON", careerSeasonSha256: advance.careerSeason.careerSeasonSha256, playMs, saveMs, heapAfterOpeningLoadMb: heapMb() });
  process.stderr.write(`season ${season}: ${advance.careerSeason.careerSeasonSha256.slice(0, 8)} play ${playMs} ms, save ${saveMs} ms\n`);
}

// Season 10's opening: export V10 and import (a world state V9 opening cannot be exported as V9).
const opening = await exportAndImport("season 10 opening", "2036-03-01T00:00:00.000Z");
transfers.push(opening.row);
process.stderr.write(`season 10 opening: ${JSON.stringify(opening.row)}\n`);

async function playDay(target: TieredWorldRepository, from: TieredCareerSaveState) {
  const step = await playTieredWorldToNextMatchDayAsync({ state: from, nationPack }, async () => { await turn(); });
  await lease(target);
  await target.commit({
    saveId: SAVE_ID, kind: "AUTO", title: "Stage 4C", expectedRevision: from.revision, state: step.state, ownerId: OWNER, now, updatedAt: `${step.state.progress.lastPlayedDate}T00:00:00.000Z`,
    archives: step.archives, rosterPacks: step.rosterPacks,
  });
  return { day: step.state.progress.lastPlayedDate, dayOffset: step.state.progress.dayOffset, finished: step.seasonFinished };
}

async function closeSeason(target: TieredWorldRepository) {
  const last = (await target.load(SAVE_ID))!.state;
  check(isTieredMatchDayState(last), "the last save is not a match-day save");
  if (!isTieredMatchDayState(last)) throw new Error(failures.join("; "));
  const closed = closeTieredWorldSeason({ state: last, nationPack });
  await lease(target);
  await target.commit({
    saveId: SAVE_ID, kind: "AUTO", title: "Stage 4C", expectedRevision: last.revision, state: closed.state, ownerId: OWNER, now, updatedAt: "2037-03-01T00:00:00.000Z",
    completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
  });
  return closed;
}

// Season 10, match day by match day; export and import mid-season.
let t10 = performance.now();
let mid: Awaited<ReturnType<typeof exportAndImport>> | null = null;
let midDay = "";
let matchDays = 0;
for (;;) {
  const day = await playDay(repo, (await repo.load(SAVE_ID))!.state);
  matchDays += 1;
  if (mid === null && day.dayOffset >= 16) {
    const playedSoFar = ms(t10);
    mid = await exportAndImport("season 10 mid-season", `${day.day}T12:00:00.000Z`);
    midDay = day.day;
    transfers.push(mid.row);
    process.stderr.write(`season 10 mid-season (${day.day}): ${JSON.stringify(mid.row)}\n`);
    t10 = performance.now() - playedSoFar;
  }
  if (day.finished) break;
}
const closed = await closeSeason(repo);
hashes.push(closed.careerSeason.careerSeasonSha256);
seasonRows.push({ season: SEASONS, mode: "MATCH_DAY", careerSeasonSha256: closed.careerSeason.careerSeasonSha256, playMs: ms(t10), saveMs: 0, heapAfterOpeningLoadMb: heapMb() });
process.stderr.write(`season 10 (${matchDays} match days): ${closed.careerSeason.careerSeasonSha256.slice(0, 8)}\n`);

// The mid-season import, played on to the season's end, gives the same season 10.
let resumedHash = "";
if (mid !== null) {
  for (;;) {
    const day = await playDay(mid.target, (await mid.target.load(SAVE_ID))!.state);
    if (day.finished) break;
  }
  const resumed = await closeSeason(mid.target);
  resumedHash = resumed.careerSeason.careerSeasonSha256;
  check(resumedHash === closed.careerSeason.careerSeasonSha256, "the mid-season import ends season 10 differently");
  check(canonicalJson(resumed.state) === canonicalJson(closed.state), "the mid-season import ends on a different next opening");
}
PINNED.forEach((prefix, i) => check(hashes[i]?.startsWith(prefix) === true, `season ${i + 1}: ${hashes[i]} is not the pinned ${prefix}`));

const summary = {
  command: "NODE_OPTIONS=--max-old-space-size=4096 node --expose-gc --import tsx scripts/step5/tiered-stage4c-measure.ts",
  machine: { platform: platform(), release: release(), cpus: cpus().length, cpuModel: cpus()[0]?.model ?? null, totalMemoryGb: Math.round(totalmem() / 1e9), node: process.version },
  worldStateVersion: initial.state.worldStateVersion,
  seasons: seasonRows,
  careerSeasonSha256: hashes,
  pinned: PINNED,
  midSeasonDay: midDay,
  transfers,
  resumedSeason10Sha256: resumedHash,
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
