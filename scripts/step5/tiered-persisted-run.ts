/**
 * Plan step 5, stage 3 part C (docs/pavilion/step5/STAGE3C_PERSISTENCE_AND_STORAGE.md): a headless persisted run of the
 * 24-club career. Each season is played from the stored state, committed, and the state is dropped and loaded back
 * from storage before the next season starts. The run measures storage by row scope, save and load times, export V9
 * size and its round trip, and the heap after each load; then it plays the same seasons without persistence and checks
 * that every season's `careerSeasonSha256` is the same.
 *
 *   node --expose-gc --import tsx scripts/step5/tiered-persisted-run.ts [--seasons 3] [--seed <base seed>]
 *     [--managed team-17] [--store-dir <empty directory>] [--output <summary.json>] [--no-compare]
 *
 * The store is on disk (one JSON file per row, in `--store-dir` or a new temporary directory), so the heap figures are
 * the game's working set and not the stored rows, as with IndexedDB in the browser. Exit 1 if any check fails. Raw
 * outputs (the store, exports, the summary) are not committed.
 */
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { cpus, totalmem, tmpdir, platform, release } from "node:os";
import { join } from "node:path";
import { canonicalJson } from "@lcxxvi/contracts";
import type { PersistentWorldStateV8Lifecycle3 } from "@lcxxvi/contracts/tiered";
import { parseZip } from "@lcxxvi/persistence";
import { TieredWorldRepository, type TieredProjectionRow, type TieredStoreName, type TieredStoreTransaction, type TieredWorldStore } from "@lcxxvi/persistence/tiered";
import { advanceTieredWorldSeasonAsync, createNewTieredWorldState, tieredCareerRunSteps, verifyTieredWorldBytes, type TieredCareerSeason } from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "3");
const baseSeed = argValue("--seed") ?? "lcxxvi-step5-stage3b-run-v1";
const managed = argValue("--managed") ?? "team-17";
const outputPath = argValue("--output");
const compare = !process.argv.includes("--no-compare");
const storeDir = argValue("--store-dir") ?? mkdtempSync(join(tmpdir(), "lcxxvi-tiered-store-"));
const SAVE_ID = "tiered-persisted-run";
const OWNER = "persisted-run";
const EXPORT_AT = [1, 3, 5, 10];
/** Stage 3 part B2's pinned five-season run (docs/pavilion/step5/STAGE3B2_DEPTH_AND_FIVE_SEASONS.md): hash prefixes. */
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

// ----- A store on disk with the semantics of MemoryTieredWorldStore: writes land together when the function returns.

const KEY_PATHS: Record<TieredStoreName, readonly string[]> = {
  games: ["saveId"], snapshots: ["saveId", "generation"], projections: ["saveId", "scope", "key"], settings: ["key"],
};
class DiskTieredWorldStore implements TieredWorldStore {
  constructor(private readonly root: string) { for (const s of Object.keys(KEY_PATHS)) mkdirSync(join(root, s), { recursive: true }); }
  private file(store: TieredStoreName, key: IDBValidKey) { return join(this.root, store, `${createHash("sha256").update(JSON.stringify(key)).digest("hex")}.json`); }
  private keyOf(store: TieredStoreName, value: Record<string, unknown>): IDBValidKey {
    const path = KEY_PATHS[store];
    return path.length === 1 ? (value[path[0]!] as IDBValidKey) : path.map((p) => value[p] as IDBValidKey);
  }
  private tx(pending: Map<string, unknown> | null): TieredStoreTransaction {
    const read = (file: string): unknown => {
      if (pending?.has(file)) { const v = pending.get(file); return v === undefined ? undefined : structuredClone(v); }
      return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
    };
    return {
      get: async (store, key) => read(this.file(store, key)),
      put: (store, value) => { if (!pending) throw new Error("READ_ONLY"); pending.set(this.file(store, this.keyOf(store, value as Record<string, unknown>)), structuredClone(value)); },
      delete: (store, key) => { if (!pending) throw new Error("READ_ONLY"); pending.set(this.file(store, key), undefined); },
      projectionRows: async (saveId, scope) => {
        const rows: TieredProjectionRow[] = [];
        const files = new Set(readdirSync(join(this.root, "projections")).map((f) => join(this.root, "projections", f)));
        for (const f of pending?.keys() ?? []) if (f.startsWith(join(this.root, "projections"))) files.add(f);
        for (const f of files) { const row = read(f) as TieredProjectionRow | undefined; if (row && row.saveId === saveId && row.scope === scope) rows.push(row); }
        return rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      },
    };
  }
  async readWrite<T>(_s: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> {
    const pending = new Map<string, unknown>();
    const result = await run(this.tx(pending));
    for (const [file, value] of pending) {
      if (value === undefined) rmSync(file, { force: true });
      else { writeFileSync(`${file}.tmp`, JSON.stringify(value)); renameSync(`${file}.tmp`, file); }
    }
    return result;
  }
  async readOnly<T>(_s: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> { return run(this.tx(null)); }
  /** Stored bytes (UTF-8 length of each row's payload) by store and projection scope. */
  sizeReport(): Record<string, { rows: number; bytes: number }> {
    const out: Record<string, { rows: number; bytes: number }> = {};
    const add = (name: string, text: string) => { const e = (out[name] ??= { rows: 0, bytes: 0 }); e.rows += 1; e.bytes += Buffer.byteLength(text, "utf8"); };
    for (const f of readdirSync(join(this.root, "snapshots"))) add("snapshots", (JSON.parse(readFileSync(join(this.root, "snapshots", f), "utf8")) as { payload: string }).payload);
    for (const f of readdirSync(join(this.root, "projections"))) { const r = JSON.parse(readFileSync(join(this.root, "projections", f), "utf8")) as TieredProjectionRow; add(r.scope, r.payload); }
    return out;
  }
  diskBytes(): number { let n = 0; for (const s of Object.keys(KEY_PATHS)) for (const f of readdirSync(join(this.root, s))) n += statSync(join(this.root, s, f)).size; return n; }
}

// ----- The persisted run ---------------------------------------------------------------------------------------------

const store = new DiskTieredWorldStore(storeDir);
const repo = new TieredWorldRepository(store);
const career = { worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed } as const;
let now = 1_000;
const lease = async () => { now += 1_000; check(await repo.acquireLease(SAVE_ID, OWNER, now), "lease refused"); };

const started = performance.now();
let t = performance.now();
const initial = createNewTieredWorldState(career);
const createMs = ms(t);
await lease();
t = performance.now();
await repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "Persisted run", expectedRevision: null, state: initial.state, ownerId: OWNER, now, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
const firstSaveMs = ms(t);
let state: PersistentWorldStateV8Lifecycle3 | null = initial.state;
const initialStateBytes = Buffer.byteLength(canonicalJson(initial.state));
const heapAtStart = heapMb();

type SeasonRow = {
  season: number; careerSeasonSha256: string; playMs: number; saveMs: number; loadMs: number; stateBytes: number; recordBytes: number;
  keptArchives: number; digests: number; storeBytesByScope: Record<string, { rows: number; bytes: number }>; storeBytesTotal: number; storeBytesAdded: number;
  diskBytes: number; heapAfterLoadMb: number; export?: { bytes: number; ms: number; readMs: number };
};
const rows: SeasonRow[] = [];
const exportsBySeason = new Map<number, Uint8Array>();
let previousTotal = Object.values(store.sizeReport()).reduce((n, e) => n + e.bytes, 0);
const persistedHashes: string[] = [];
for (let season = 1; season <= seasons; season += 1) {
  t = performance.now();
  let lastDay = performance.now();
  const advance = await advanceTieredWorldSeasonAsync({ state: state!, nationPack }, async () => {
    if (performance.now() - lastDay > 15_000) { process.stderr.write(`  season ${season}: playing (${ms(t)} ms)\n`); lastDay = performance.now(); }
    await turn();
  });
  const playMs = ms(t);
  persistedHashes.push(advance.careerSeason.careerSeasonSha256);
  await lease();
  t = performance.now();
  await repo.commit({
    saveId: SAVE_ID, kind: "AUTO", title: "Persisted run", expectedRevision: state!.revision, state: advance.state, ownerId: OWNER, now,
    updatedAt: `${advance.state.currentSeason.careerState.startDate}T00:00:00.000Z`, completedRecords: [advance.completedRecord], digestSets: [advance.digestSet],
    archives: advance.archives, rosterPacks: advance.rosterPacks,
  });
  const saveMs = ms(t);
  const expectedSha = advance.state.stateSha256;
  const keptArchives = advance.archives.length;
  const digests = advance.digestSet.digests.length;
  const recordBytes = Buffer.byteLength(canonicalJson(advance.completedRecord));
  const careerSeasonSha256 = advance.careerSeason.careerSeasonSha256;
  // Drop everything the season produced, then load the state back from storage.
  state = null;
  t = performance.now();
  const loaded = await repo.load(SAVE_ID);
  const loadMs = ms(t);
  check(loaded !== null && !loaded.recovered && loaded.state.stateSha256 === expectedSha, `season ${season}: the loaded state is not the committed one`);
  state = loaded!.state;
  const heapAfterLoadMb = heapMb();
  const sizes = store.sizeReport();
  const total = Object.values(sizes).reduce((n, e) => n + e.bytes, 0);
  const row: SeasonRow = {
    season, careerSeasonSha256, playMs, saveMs, loadMs, stateBytes: Buffer.byteLength(canonicalJson(state)), recordBytes, keptArchives, digests,
    storeBytesByScope: sizes, storeBytesTotal: total, storeBytesAdded: total - previousTotal, diskBytes: store.diskBytes(), heapAfterLoadMb,
  };
  previousTotal = total;
  if (EXPORT_AT.includes(season) || season === seasons) {
    t = performance.now();
    const bytes = await repo.exportPortableV9(SAVE_ID, "2030-01-01T00:00:00.000Z");
    const exportMs = ms(t);
    t = performance.now();
    await TieredWorldRepository.readPortableV9(bytes);
    row.export = { bytes: bytes.byteLength, ms: exportMs, readMs: ms(t) };
    if (season === seasons) exportsBySeason.set(season, bytes);
  }
  rows.push(row);
  process.stderr.write(`season ${season}: ${careerSeasonSha256.slice(0, 8)} play ${playMs} ms, save ${saveMs} ms, load ${loadMs} ms, store ${(total / 1048576).toFixed(1)} MB, heap ${heapAfterLoadMb} MB${row.export ? `, export ${(row.export.bytes / 1048576).toFixed(1)} MB` : ""}\n`);
  if (season <= PINNED_3B2.length) check(careerSeasonSha256.startsWith(PINNED_3B2[season - 1]!), `season ${season}: careerSeasonSha256 ${careerSeasonSha256} is not stage 3 part B2's ${PINNED_3B2[season - 1]}`);
}

// ----- Export round trip: import the final export, export it, import that, export again --------------------------------

const finalExport = exportsBySeason.get(seasons)!;
const roundTrip = { importMs: 0, reExportBytesEqualExceptKind: false, secondRoundTripByteIdentical: false };
{
  const dirA = mkdtempSync(join(tmpdir(), "lcxxvi-tiered-import-a-"));
  const dirB = mkdtempSync(join(tmpdir(), "lcxxvi-tiered-import-b-"));
  const a = new TieredWorldRepository(new DiskTieredWorldStore(dirA));
  t = performance.now();
  await a.importPortableV9(finalExport, { saveId: SAVE_ID, title: "Persisted run", ownerId: OWNER, now, updatedAt: rows.length ? `${state!.currentSeason.careerState.startDate}T00:00:00.000Z` : "2027-03-01T00:00:00.000Z" });
  roundTrip.importMs = ms(t);
  const b = await a.exportPortableV9(SAVE_ID, "2030-01-01T00:00:00.000Z");
  const entries = (bytes: Uint8Array) => [...parseZip(bytes, 2 ** 30, 2 ** 30).entries()];
  const manifest = (bytes: Uint8Array) => JSON.parse(Buffer.from(parseZip(bytes, 2 ** 30, 2 ** 30).get("manifest.json")!).toString("utf8")) as { summary: Record<string, unknown> };
  const strip = (m: { summary: Record<string, unknown> }) => canonicalJson({ ...m, summary: { ...m.summary, kind: null } });
  roundTrip.reExportBytesEqualExceptKind = strip(manifest(b)) === strip(manifest(finalExport))
    && canonicalJson(entries(b).filter(([n]) => n !== "manifest.json").map(([n, d]) => [n, Buffer.from(d).toString("base64")]))
      === canonicalJson(entries(finalExport).filter(([n]) => n !== "manifest.json").map(([n, d]) => [n, Buffer.from(d).toString("base64")]));
  const c = new TieredWorldRepository(new DiskTieredWorldStore(dirB));
  await c.importPortableV9(b, { saveId: SAVE_ID, title: "Persisted run", ownerId: OWNER, now, updatedAt: String(manifest(b).summary.updatedAt) });
  const d = await c.exportPortableV9(SAVE_ID, "2030-01-01T00:00:00.000Z");
  roundTrip.secondRoundTripByteIdentical = Buffer.compare(Buffer.from(b), Buffer.from(d)) === 0;
  rmSync(dirA, { recursive: true, force: true });
  rmSync(dirB, { recursive: true, force: true });
  check(roundTrip.reExportBytesEqualExceptKind && roundTrip.secondRoundTripByteIdentical, "export round trip not byte-stable");
}
const persistedMs = ms(started);

// ----- The same seasons without persistence ----------------------------------------------------------------------------

const unpersistedHashes: string[] = [];
let unpersistedMs = 0;
if (compare) {
  t = performance.now();
  const steps = tieredCareerRunSteps({ worldId: career.worldId, careerId: career.careerId, baseSeed, seasons, startDate: career.startDate, world, nationPack, managedTeamId: managed });
  for (let step = steps.next(); !step.done; step = steps.next()) {
    const value = step.value as TieredCareerSeason | { careerSeasonSha256?: string };
    if ("careerSeasonSha256" in value && typeof value.careerSeasonSha256 === "string") {
      unpersistedHashes.push(value.careerSeasonSha256);
      process.stderr.write(`unpersisted season ${unpersistedHashes.length}: ${value.careerSeasonSha256.slice(0, 8)}\n`);
    }
  }
  unpersistedMs = ms(t);
  check(canonicalJson(unpersistedHashes) === canonicalJson(persistedHashes), "the persisted run's season hashes differ from the unpersisted run's");
}

const heapGrowthPerSeasonMb = rows.length >= 2 ? Math.round((10 * (rows.at(-1)!.heapAfterLoadMb - rows[0]!.heapAfterLoadMb)) / (rows.length - 1)) / 10 : null;
const summary = {
  machine: { platform: platform(), release: release(), cpu: cpus()[0]?.model ?? "unknown", cpus: cpus().length, memoryGb: Math.round(totalmem() / 1073741824), node: process.version, gcExposed: gc !== undefined },
  seed: baseSeed, managed, seasons, createMs, firstSaveMs, initialStateBytes, heapAtStartMb: heapAtStart, rows, roundTrip,
  heapGrowthPerSeasonMb, persistedHashes, unpersistedHashes, hashesMatch: compare ? canonicalJson(unpersistedHashes) === canonicalJson(persistedHashes) : null,
  persistedMs, unpersistedMs, failures,
};
if (outputPath) writeFileSync(outputPath, `${JSON.stringify(summary, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ ...summary, rows: rows.map((r) => ({ ...r, storeBytesByScope: undefined })) }, null, 2)}\n`);
if (!argValue("--store-dir")) rmSync(storeDir, { recursive: true, force: true });
if (failures.length > 0) { process.stderr.write(`FAIL\n${failures.join("\n")}\n`); process.exit(1); }
