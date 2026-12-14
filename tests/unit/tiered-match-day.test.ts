/**
 * Plan step 5, stage 4A (docs/pavilion/step5/STAGE4A_PLAY_AND_SAVING.md): saves at each match day (the owner's item 31)
 * and the streamed export and import (item 30).
 *
 * Season 1 of the pinned stage 3 part B run is played twice: once in one go, as stage 3 part C does, and once match day
 * by match day, committing a match-day save after each and continuing from the save loaded back from the store. The two
 * must give the same season: the same `careerSeasonSha256` (the pinned `c3e4f917…`), the same finished-season record,
 * digests and kept archives, and the same next opening apart from its revision. The saves include the one just before
 * the first international window (day 12), the one just after it (day 16) and the one just before the rollover (day 39).
 * The season awaits a real timer after each day, so the worker's event loop turns (tests/unit/event-loop-turns.ts).
 * About 400 s on a Linux container, most of it the two plays of season 1 before the tests.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION, type PersistentWorldStateV8Lifecycle3, type PersistentWorldStateV8MatchDay } from "@lcxxvi/contracts/tiered";
import { makeZip, parseZip } from "@lcxxvi/persistence";
import {
  MemoryTieredWorldStore, TIERED_EXPORT_REQUIRES_SEASON_OPENING, TieredWorldRepository, tieredSaveOpening, validateTieredMatchDayState,
  type TieredMatchEventArchive,
} from "@lcxxvi/persistence/tiered";
import { exportPortableV9, exportPortableV9Streamed, importPortableV9, importPortableV9Streamed, readPortableV9Prepared } from "@lcxxvi/persistence/tiered-portable";
import {
  advanceTieredWorldSeasonAsync, closeTieredWorldSeason, createNewTieredWorldState, isTieredMatchDayState, playTieredWorldToNextMatchDayAsync,
  sealTieredMatchDayState, verifyTieredWorldBytes, type TieredWorldSeasonAdvance,
} from "@lcxxvi/simulation/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

/** Stage 3 part B's pinned run: the same world, career, seed, date and club. */
const CAREER = {
  worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed: "lcxxvi-step5-stage3b-run-v1", startDate: "2027-03-01",
  world, nationPack, controlledTeamId: "team-17",
} as const;
/** Season 1's `careerSeasonSha256` in stage 3 part B's report (`c3e4f917…`), in full. */
const SEASON_1_CAREER_SHA256 = "c3e4f91795aba7f3ccf5d6336a669cb0a2042ec02faadba945a4bc19f3220aff";
const SAVE_ID = "tiered-match-day";
const OWNER = "owner-a";
const BIG = 1024 * 1024 * 1024;
const EXPORTED_AT = "2027-12-01T00:00:00.000Z";
const dayOf = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${CAREER.startDate}T00:00:00Z`)) / 86_400_000);

let initial: ReturnType<typeof createNewTieredWorldState>;
let unbroken: TieredWorldSeasonAdvance;
let store: MemoryTieredWorldStore;
let repo: TieredWorldRepository;
let saves: PersistentWorldStateV8MatchDay[];
let matchDayArchives: TieredMatchEventArchive[];
let closed: TieredWorldSeasonAdvance;

beforeAll(async () => {
  initial = createNewTieredWorldState(CAREER);
  unbroken = await advanceTieredWorldSeasonAsync({ state: initial.state, nationPack }, async () => { await turn(); });

  store = new MemoryTieredWorldStore();
  repo = new TieredWorldRepository(store);
  expect(await repo.acquireLease(SAVE_ID, OWNER, 1_000)).toBe(true);
  await repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "Match days", expectedRevision: null, state: initial.state, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
  saves = [];
  matchDayArchives = [];
  // Each match day is played from the save loaded back from the store, never from the state held in memory.
  for (let now = 2_000; ; now += 1) {
    const loaded = (await repo.load(SAVE_ID))!;
    const step = await playTieredWorldToNextMatchDayAsync({ state: loaded.state as PersistentWorldStateV8Lifecycle3 | PersistentWorldStateV8MatchDay, nationPack }, async () => { await turn(); });
    await repo.commit({
      saveId: SAVE_ID, kind: "AUTO", title: "Match days", expectedRevision: loaded.state.revision, state: step.state, ownerId: OWNER, now, updatedAt: `${step.state.progress.lastPlayedDate}T00:00:00.000Z`,
      archives: step.archives, rosterPacks: step.rosterPacks,
    });
    saves.push(step.state);
    matchDayArchives.push(...step.archives);
    if (step.seasonFinished) break;
  }
  const last = (await repo.load(SAVE_ID))!.state as PersistentWorldStateV8MatchDay;
  closed = closeTieredWorldSeason({ state: last, nationPack });
  await repo.commit({
    saveId: SAVE_ID, kind: "AUTO", title: "Match days", expectedRevision: last.revision, state: closed.state, ownerId: OWNER, now: 9_000, updatedAt: "2028-03-01T00:00:00.000Z",
    completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
  });
}, 1_200_000);

describe("match-day saves (stage 4A, owner's item 31)", () => {
  it("saves after every one of the season's 20 match days, including just before and just after the first window and just before the rollover", () => {
    const days = saves.map((s) => dayOf(s.progress.lastPlayedDate));
    // Fourteen club rounds three days apart (days 0 to 39) and the two windows' internationals (days 13, 14, 16 and 28, 29, 31).
    const clubDays = Array.from({ length: 14 }, (_, i) => i * 3);
    expect(days).toEqual([...clubDays, 13, 14, 16, 28, 29, 31].sort((a, b) => a - b));
    expect(saves).toHaveLength(20);
    expect(days).toContain(12);
    expect(days).toContain(16);
    expect(days.at(-1)).toBe(39);
    expect(saves.map((s) => s.revision)).toEqual(saves.map((_, i) => i + 1));
    for (const s of saves) expect(s.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION);
  });

  it("gives the unbroken season exactly: the pinned career season, record, digests and kept archives", () => {
    expect(unbroken.careerSeason.careerSeasonSha256).toBe(SEASON_1_CAREER_SHA256);
    expect(closed.careerSeason.careerSeasonSha256).toBe(SEASON_1_CAREER_SHA256);
    expect(canonicalJson(closed.completedRecord)).toBe(canonicalJson(unbroken.completedRecord));
    expect(canonicalJson(closed.digestSet)).toBe(canonicalJson(unbroken.digestSet));
    expect(canonicalJson(matchDayArchives)).toBe(canonicalJson(unbroken.archives));
  });

  it("opens the next season as the unbroken run does, apart from the revision", () => {
    const { stateSha256: _a, revision: ra, ...a } = closed.state;
    const { stateSha256: _b, revision: rb, ...b } = unbroken.state;
    void _a; void _b;
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(rb).toBe(1);
    expect(ra).toBe(saves.length + 1);
  });

  it("resumes from the save just before the window, just after it and just before the rollover, loaded as stored, to the same saves", async () => {
    // The chain above already continued from every save loaded back from the store. Here each named save is parsed
    // from its stored JSON on its own and played on through the window (or closed): the saves that follow are the
    // chain's, byte for byte.
    for (const day of [12, 16]) {
      const index = saves.findIndex((s) => dayOf(s.progress.lastPlayedDate) === day);
      let state = await validateTieredMatchDayState(JSON.parse(canonicalJson(saves[index]!)));
      for (let next = index + 1; next <= index + 4 && next < saves.length; next += 1) {
        state = (await playTieredWorldToNextMatchDayAsync({ state, nationPack }, async () => { await turn(); })).state;
        expect(canonicalJson(state)).toBe(canonicalJson(saves[next]!));
      }
    }
    const last = await validateTieredMatchDayState(JSON.parse(canonicalJson(saves.at(-1)!)));
    expect(dayOf(last.progress.lastPlayedDate)).toBe(39);
    const end = closeTieredWorldSeason({ state: last, nationPack });
    expect(end.careerSeason.careerSeasonSha256).toBe(SEASON_1_CAREER_SHA256);
    expect(canonicalJson(end.state)).toBe(canonicalJson(closed.state));
  }, 600_000);

  it("refuses a match-day save that was changed, re-sealed or not", async () => {
    const save = saves[4]!;
    await expect(validateTieredMatchDayState({ ...save, revision: save.revision + 1 })).rejects.toThrow(/MATCH_DAY_STATE_HASH_MISMATCH/);
    const { stateSha256: _s, ...core } = save;
    void _s;
    const keepRecords = save.progress.keepRecords.map((r, i) => (i === 0 ? { ...r, keepsArchive: !r.keepsArchive, digestWritten: !r.digestWritten } : r));
    await expect(validateTieredMatchDayState(sealTieredMatchDayState({ ...core, progress: { ...save.progress, keepRecords } }))).rejects.toThrow(/MATCH_DAY_KEEP_RULE/);
    await expect(validateTieredMatchDayState(sealTieredMatchDayState({ ...core, revision: save.opening.revision }))).rejects.toThrow(/MATCH_DAY_REVISION/);
    // A completion moved off its scheduled day.
    const card = save.progress.tierCompletions[0]![0]!;
    const moved = sealTieredMatchDayState({ ...core, progress: { ...save.progress, tierCompletions: [[{ ...card, matchDayDate: "2027-03-02" }, ...save.progress.tierCompletions[0]!.slice(1)], save.progress.tierCompletions[1]!, save.progress.tierCompletions[2]!] } });
    await expect(validateTieredMatchDayState(moved)).rejects.toThrow(/MATCH_DAY_COMPLETION/);
    // A match left out: the simulation refuses to continue the season from it.
    const short = sealTieredMatchDayState({ ...core, progress: { ...save.progress, tierCompletions: [save.progress.tierCompletions[0]!.slice(1), save.progress.tierCompletions[1]!, save.progress.tierCompletions[2]!] } });
    await expect(playTieredWorldToNextMatchDayAsync({ state: short, nationPack }, async () => undefined)).rejects.toThrow(/RESUME_TIER_COMPLETIONS/);
  }, 300_000);

  it("refuses a commit that leaves a kept archive of a played match unstored", async () => {
    const other = new TieredWorldRepository(new MemoryTieredWorldStore());
    await other.acquireLease("z", OWNER, 1);
    await other.commit({ saveId: "z", kind: "AUTO", title: "z", expectedRevision: null, state: initial.state, ownerId: OWNER, now: 1, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
    const first = saves[0]!;
    expect(first.progress.keepRecords.some((r) => r.keepsArchive)).toBe(true);
    await expect(other.commit({ saveId: "z", kind: "AUTO", title: "z", expectedRevision: 0, state: first, ownerId: OWNER, now: 2, updatedAt: "2027-03-01T00:00:00.000Z" }))
      .rejects.toThrow(/ARCHIVE_ROW_MISSING/);
  }, 120_000);

  it("loads a match-day save with its progress in the summary, and refuses to export it", async () => {
    const other = new TieredWorldRepository(new MemoryTieredWorldStore());
    await other.acquireLease("m", OWNER, 1);
    await other.commit({ saveId: "m", kind: "AUTO", title: "m", expectedRevision: null, state: initial.state, ownerId: OWNER, now: 1, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
    const first = saves[0]!;
    const kept = matchDayArchives.filter((a) => first.progress.keepRecords.some((r) => r.keepsArchive && r.fixtureId === ("fixtureId" in a ? a.fixtureId : a.internationalFixtureId)));
    await other.commit({ saveId: "m", kind: "AUTO", title: "m", expectedRevision: 0, state: first, ownerId: OWNER, now: 2, updatedAt: "2027-03-01T00:00:00.000Z", archives: kept, rosterPacks: [initial.seasonPack] });
    const loaded = (await other.load("m"))!;
    expect(isTieredMatchDayState(loaded.state)).toBe(true);
    expect(canonicalJson(loaded.state)).toBe(canonicalJson(first));
    expect(loaded.summary).toMatchObject({ revision: 1, currentDate: "2027-03-01", completedFixtures: 12, completedInternationals: 0, phase: "ACTIVE", stateSha256: first.stateSha256 });
    expect(tieredSaveOpening(loaded.state).stateSha256).toBe(initial.state.stateSha256);
    await expect(exportPortableV9(other, "m", EXPORTED_AT)).rejects.toThrow(TIERED_EXPORT_REQUIRES_SEASON_OPENING);
    await expect(exportPortableV9Streamed(other, "m", EXPORTED_AT)).rejects.toThrow(TIERED_EXPORT_REQUIRES_SEASON_OPENING);
  }, 120_000);
});

describe("streamed export and import (stage 4A, owner's item 30)", () => {
  let exported: Uint8Array;

  it("exports the same bytes streamed as in memory", async () => {
    exported = await exportPortableV9(repo, SAVE_ID, EXPORTED_AT);
    expect(await exportPortableV9Streamed(repo, SAVE_ID, EXPORTED_AT)).toEqual(exported);
  }, 300_000);

  it("imports streamed, byte-stable: the import exports the same file", async () => {
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const m = JSON.parse(new TextDecoder().decode(parseZip(exported, BIG, BIG).get("manifest.json")!)) as { summary: { title: string; updatedAt: string; kind: string } };
    const imported = await importPortableV9Streamed(fresh, exported, { saveId: SAVE_ID, title: m.summary.title, ownerId: OWNER, now: 5_000, updatedAt: m.summary.updatedAt });
    expect(imported.summary.stateSha256).toBe(closed.state.stateSha256);
    const again = await exportPortableV9Streamed(fresh, SAVE_ID, EXPORTED_AT);
    const strip = (bytes: Uint8Array) => {
      const zip = parseZip(bytes, BIG, BIG);
      const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
      return { manifest: { ...manifest, summary: { ...manifest.summary, kind: null } }, entries: [...zip.entries()].filter(([name]) => name !== "manifest.json") };
    };
    expect(strip(again)).toEqual(strip(exported));
    // The rows the streamed import stores are the rows the in-memory import stores.
    const inMemory = new TieredWorldRepository(new MemoryTieredWorldStore());
    await importPortableV9(inMemory, exported, { saveId: SAVE_ID, title: m.summary.title, ownerId: OWNER, now: 5_000, updatedAt: m.summary.updatedAt });
    for (const scope of ["CAREER_MATCH_EVENTS_GZIP_V1"]) {
      expect(canonicalJson(await fresh.listRows(SAVE_ID, scope))).toBe(canonicalJson(await inMemory.listRows(SAVE_ID, scope)));
    }
  }, 600_000);

  it("refuses a tampered file with the codes of the in-memory reader, writing nothing", async () => {
    const zip = parseZip(exported, BIG, BIG);
    const rebuild = (change: (files: Map<string, Uint8Array>) => void) => {
      const files = new Map([...zip.entries()].map(([k, v]) => [k, new Uint8Array(v)]));
      change(files);
      return makeZip([...files.entries()].map(([name, data]) => ({ name, data })));
    };
    const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
    const withManifest = (m: unknown) => rebuild((f) => f.set("manifest.json", new TextEncoder().encode(JSON.stringify(m))));
    const cases: [string, Uint8Array, RegExp][] = [
      ["a changed state hash in the summary", withManifest({ ...manifest, summary: { ...manifest.summary, stateSha256: "0".repeat(64) } }), /IMPORT_MANIFEST_STATE_BINDING/],
      ["an export V8 archive version", withManifest({ ...manifest, archiveVersion: "LC_PERSISTENT_WORLD_PORTABLE_V8_WORLD_V7" }), /IMPORT_ARCHIVE_VERSION/],
      ["a file with a different hash", withManifest({ ...manifest, files: { ...manifest.files, "game.json": { ...manifest.files["game.json"], sha256: "1".repeat(64) } } }), /IMPORT_FILE_HASH:game.json/],
      ["a match-event file with a different hash", withManifest({ ...manifest, files: { ...manifest.files, "match-events.ndjson": { ...manifest.files["match-events.ndjson"], sha256: "1".repeat(64) } } }), /IMPORT_FILE_HASH:match-events.ndjson/],
      ["a missing archive file", rebuild((f) => f.delete("match-events.ndjson.gz")), /IMPORT_ZIP_ENTRIES/],
      ["a swapped payload", rebuild((f) => f.set("match-digests.ndjson.gz", f.get("completed-seasons.ndjson.gz")!)), /IMPORT_FILE_HASH/],
    ];
    for (const [, bytes, error] of cases) {
      const target = new MemoryTieredWorldStore();
      await expect(importPortableV9Streamed(new TieredWorldRepository(target), bytes, { saveId: "x", title: "x", ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z" })).rejects.toThrow(error);
      await expect(importPortableV9(new TieredWorldRepository(new MemoryTieredWorldStore()), bytes, { saveId: "x", title: "x", ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z" })).rejects.toThrow(error);
      expect(canonicalJson(target.sizeReport("x"))).toBe("{}");
    }
  }, 600_000);

  it("stores prepared archives only for the state they were checked against", async () => {
    const read = await readPortableV9Prepared(exported);
    const target = new TieredWorldRepository(new MemoryTieredWorldStore());
    await target.acquireLease("p", OWNER, 1);
    const forged = { stateSha256: read.state.stateSha256, rows: read.preparedArchives.rows };
    await expect(target.commit({ saveId: "p", kind: "IMPORTED", title: "p", expectedRevision: null, state: read.state, ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z",
      completedRecords: read.records, digestSets: read.digestSets, preparedArchives: forged, rosterPacks: read.rosterPacks })).rejects.toThrow(/PREPARED_ARCHIVES_NOT_BOUND/);
    await expect(target.commit({ saveId: "p", kind: "IMPORTED", title: "p", expectedRevision: null, state: read.state, ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z",
      completedRecords: read.records, digestSets: read.digestSets, rosterPacks: read.rosterPacks })).rejects.toThrow(/ARCHIVE_ROW_MISSING/);
  }, 300_000);
});
