/**
 * Plan step 5, stage 3 part C (docs/pavilion/step5/STAGE3C_PERSISTENCE_AND_STORAGE.md): the 24-club world persisted.
 * One season of the pinned stage 3 part B run is played from a world state and committed; the tests then load it,
 * recover from damage, refuse stale and interrupted writes, check the archive keep rule and lazy loading, and export
 * V9 and import it. About 100 s on a Linux container; the season awaits a real timer after each day, so the worker's
 * event loop turns (tests/unit/event-loop-turns.ts).
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type T20SeasonMatchCompletion } from "@lcxxvi/contracts";
import {
  CompletedTieredSeasonRecordSchema, PERSISTENT_WORLD_STATE_V8_VERSION, type CompletedTieredSeasonRecord, type PersistentWorldStateV8Lifecycle3,
  type T20TierMatchCompletion,
} from "@lcxxvi/contracts/tiered";
import { applyCompletionToPersistentCareerProjectionCore, createEmptyPersistentCareerProjectionCore } from "@lcxxvi/projections";
import { parseZip, makeZip, readPersistentWorldPortableArchiveV8 } from "@lcxxvi/persistence";
import {
  completionsOfRecord, MemoryTieredWorldStore, TIERED_WORLD_RECORD_TYPE, TieredWorldRepository, tieredSaveOpening, validateCompletedTieredSeasonRecord, validateTieredWorldState,
} from "@lcxxvi/persistence/tiered";
import { exportPortableV9, importPortableV9, readPortableV9 } from "@lcxxvi/persistence/tiered-portable";
import {
  advanceTieredWorldSeasonAsync, createNewTieredWorldState, seasonLeaders, tierSeasonPlayers, verifyTieredWorldBytes, type TieredWorldSeasonAdvance,
} from "@lcxxvi/simulation/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

/** Stage 3 part B's pinned run (scripts/step5/tiered-career-run.ts): the same world, career, seed, date and club. */
const CAREER = {
  worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed: "lcxxvi-step5-stage3b-run-v1", startDate: "2027-03-01",
  world, nationPack, controlledTeamId: "team-17",
} as const;
/** Season 1's `careerSeasonSha256` in stage 3 part B's report (`c3e4f917…`), in full. */
const SEASON_1_CAREER_SHA256 = "c3e4f91795aba7f3ccf5d6336a669cb0a2042ec02faadba945a4bc19f3220aff";
const SAVE_ID = "tiered-save-1";
const OWNER = "owner-a";
const BIG = 1024 * 1024 * 1024;
const EXPORTED_AT = "2027-12-01T00:00:00.000Z";

async function committedRepository(): Promise<{ repo: TieredWorldRepository; store: MemoryTieredWorldStore }> {
  const store = new MemoryTieredWorldStore();
  const repo = new TieredWorldRepository(store);
  expect(await repo.acquireLease(SAVE_ID, OWNER, 1_000)).toBe(true);
  await repo.commit({ saveId: SAVE_ID, kind: "MANUAL", title: "Tiered", expectedRevision: null, state: initial.state, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
  await repo.commit({
    saveId: SAVE_ID, kind: "MANUAL", title: "Tiered", expectedRevision: 0, state: advance.state, ownerId: OWNER, now: 2_000, updatedAt: "2028-03-01T00:00:00.000Z",
    completedRecords: [advance.completedRecord], digestSets: [advance.digestSet], archives: advance.archives, rosterPacks: advance.rosterPacks,
  });
  return { repo, store };
}

let initial: ReturnType<typeof createNewTieredWorldState>;
let advance: TieredWorldSeasonAdvance;

beforeAll(async () => {
  initial = createNewTieredWorldState(CAREER);
  advance = await advanceTieredWorldSeasonAsync({ state: initial.state, nationPack }, async () => { await turn(); });
}, 900_000);

describe("the 24-club world state (world state V8 with lifecycle V3)", () => {
  it("plays stage 3 part B's season 1 from a state, byte for byte", () => {
    expect(advance.careerSeason.careerSeasonSha256).toBe(SEASON_1_CAREER_SHA256);
    expect(advance.state.currentSeasonNumber).toBe(2);
    expect(advance.state.revision).toBe(1);
    expect(advance.state.completedSeasons).toEqual([{ seasonId: "world-step5-stage3b-s001", recordSha256: advance.completedRecord.recordSha256 }]);
    expect(advance.state.lifecycle.lifecycleVersion).toBe("LC_PLAYER_LIFECYCLE_STATE_V3_TIERED");
    expect(advance.state.economy.economySha256).toBe(advance.careerSeason.rollover.economy.economySha256);
    expect(advance.state.lastRolloverReceipt?.closedSeasonRecordSha256).toBe(advance.completedRecord.recordSha256);
  });

  it("is the same state every time from the same input", () => {
    expect(createNewTieredWorldState(CAREER).state.stateSha256).toBe(initial.state.stateSha256);
  });

  it("validates in persistence, and refuses a changed hash and stage 2's world state V8", async () => {
    await expect(validateTieredWorldState(advance.state)).resolves.toBeTruthy();
    const copy = structuredClone(advance.state) as PersistentWorldStateV8Lifecycle3;
    await expect(validateTieredWorldState({ ...copy, revision: copy.revision + 1 })).rejects.toThrow(/STATE_HASH_MISMATCH/);
    await expect(validateTieredWorldState({ ...copy, worldStateVersion: PERSISTENT_WORLD_STATE_V8_VERSION })).rejects.toThrow(/STATE_VERSION_UNSUPPORTED/);
    const record = await validateCompletedTieredSeasonRecord(structuredClone(advance.completedRecord), advance.completedRecord.recordSha256);
    expect(record.tiers.map((t) => t.completedMatches.length)).toEqual([56, 56, 56]);
    expect(record.internationalCompletions).toHaveLength(24);
    expect(record.clubFinances).toHaveLength(24);
  });

  it("keeps full archives for the user's tier and the internationals of nations that called up a user's player; digests for the rest", () => {
    const entry = advance.state.seasonArchiveIndex[0]!;
    const userTier = advance.completedRecord.tiers.find((t) => t.table.some((row) => row.teamId === "team-17"))!;
    expect(entry.managedTierId).toBe(userTier.tierId);
    const kept = new Set(entry.keptFixtureIds);
    for (const tier of advance.completedRecord.tiers) for (const c of tier.completedMatches) expect(kept.has(c.fixtureId)).toBe(tier.tierId === userTier.tierId);
    const callUps = advance.careerSeason.season.callUps.entries.filter((e) => e.clubTeamId === "team-17");
    for (const c of advance.completedRecord.internationalCompletions) {
      const called = callUps.some((e) => e.windowIndex === c.windowIndex && (e.nationId === c.hostNationId || e.nationId === c.awayNationId));
      expect(kept.has(c.internationalFixtureId)).toBe(called);
    }
    expect(advance.archives).toHaveLength(entry.keptFixtureIds.length);
    expect(advance.digestSet.digests).toHaveLength(192 - entry.keptFixtureIds.length);
    expect(advance.digestSet.digests.every((d) => !kept.has(d.fixtureId))).toBe(true);
    expect(advance.archives.some((a) => a.archiveVersion === "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL")).toBe(entry.keptFixtureIds.length > 56);
  });
});

describe("the projection rules copied into simulation agree with the projections package", () => {
  it("season statistics and leaders: the eight-team fixture's projection", () => {
    const state = JSON.parse(read("tests/fixtures/season/persistence-active-state.json").toString("utf8")) as { completedMatches: T20SeasonMatchCompletion[]; projection: { players: unknown; leaders: unknown } };
    const players = tierSeasonPlayers(state.completedMatches);
    expect(players).toEqual(state.projection.players);
    expect(seasonLeaders(players)).toEqual(state.projection.leaders);
  });

  it("the career projection of every tier, club by club and player by player", () => {
    const record: CompletedTieredSeasonRecord = advance.completedRecord;
    const career = advance.state.careerProjection;
    for (const tier of record.tiers) {
      const teamIds = tier.table.map((row) => row.teamId);
      let core = createEmptyPersistentCareerProjectionCore({ worldId: "w", teamIds });
      const seen = new Set<string>();
      const ordered = [...tier.completedMatches as readonly T20TierMatchCompletion[]].sort((a, b) => a.fixtureOrdinal - b.fixtureOrdinal || (a.fixtureId < b.fixtureId ? -1 : 1));
      for (const c of ordered) {
        core = applyCompletionToPersistentCareerProjectionCore({ previous: core, completion: v1(c), alreadySeenSeasonForPlayers: seen });
        for (const team of c.selectedTeams) for (const id of team.playerIds) seen.add(id);
      }
      for (const row of core.teamHistory) {
        const ours = career.teamHistory.find((r) => r.teamId === row.teamId)!;
        // The match columns agree; the season columns (titles, seasons completed) differ by design across tiers.
        const matchKeys = Object.keys(row).filter((k) => !["seasonsCompleted", "titles", "runnerUpFinishes"].includes(k));
        for (const key of matchKeys) expect((ours as Record<string, unknown>)[key]).toEqual((row as Record<string, unknown>)[key]);
      }
      for (const p of core.players) expect(career.players.find((q) => q.playerId === p.playerId)).toEqual(p);
    }
    expect(career.players).toHaveLength(new Set(record.tiers.flatMap((t) => (t.completedMatches as readonly T20TierMatchCompletion[]).flatMap((c) => c.selectedTeams.flatMap((s) => s.playerIds)))).size);
  });
});

function v1(c: T20TierMatchCompletion): T20SeasonMatchCompletion {
  const rest: Record<string, unknown> = { ...c };
  delete rest.tierId;
  return { ...rest, completionVersion: "LC_T20_SEASON_MATCH_COMPLETION_V1" } as T20SeasonMatchCompletion;
}

describe("commit, load and recovery", () => {
  it("loads the committed state exactly, with finished seasons as rows read on demand", async () => {
    const { repo } = await committedRepository();
    const loaded = (await repo.load(SAVE_ID))!;
    expect(loaded.recovered).toBe(false);
    expect(canonicalJson(loaded.state)).toBe(canonicalJson(advance.state));
    expect(loaded.summary).toMatchObject({ revision: 1, currentSeasonNumber: 2, completedSeasonCount: 1, completedFixtures: 0, phase: "ACTIVE" });
    const opening = tieredSaveOpening(loaded.state);
    const record = await repo.loadCompletedSeason(SAVE_ID, "world-step5-stage3b-s001", opening.completedSeasons[0]!.recordSha256);
    expect(canonicalJson(record)).toBe(canonicalJson(advance.completedRecord));
    const digests = await repo.loadDigestSet(SAVE_ID, opening.seasonArchiveIndex[0]!);
    expect(canonicalJson(digests)).toBe(canonicalJson(advance.digestSet));
  }, 120_000);

  it("loads a kept archive lazily, by fixture, and has none for a match that kept only its digest", async () => {
    const { repo } = await committedRepository();
    const kept = advance.archives[0]!;
    const fixtureId = kept.archiveVersion === "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL" ? kept.internationalFixtureId : kept.fixtureId;
    const completions = completionsOfRecord(advance.completedRecord);
    const completion = completions.get(fixtureId)!;
    const archive = await repo.loadMatchEventArchive(SAVE_ID, fixtureId, completion, advance.state.currentSeason.modelHash);
    expect(canonicalJson(archive)).toBe(canonicalJson(kept));
    const digestOnly = advance.digestSet.digests[0]!.fixtureId;
    const other = completions.get(digestOnly)!;
    expect(await repo.loadMatchEventArchive(SAVE_ID, digestOnly, other, advance.state.currentSeason.modelHash)).toBeNull();
    const pack = await repo.loadRosterPack(SAVE_ID, kept.rosterPackSha256);
    expect(pack).not.toBeNull();
  }, 120_000);

  it("recovers the previous checkpoint when the newest is damaged, or when a row it names is", async () => {
    const { repo, store } = await committedRepository();
    store.tamper("snapshots", [SAVE_ID, 1], (row) => ({ ...row, payload: `${String(row.payload)} ` }));
    let loaded = (await repo.load(SAVE_ID))!;
    expect(loaded.recovered).toBe(true);
    expect(loaded.recoveredFromGeneration).toBe(0);
    expect(loaded.corruptedGenerations).toEqual([1]);
    expect(loaded.state.stateSha256).toBe(initial.state.stateSha256);

    const second = await committedRepository();
    second.store.tamper("projections", [SAVE_ID, "COMPLETED_TIERED_SEASON_RECORD_V1", "world-step5-stage3b-s001"], (row) => ({ ...row, payload: String(row.payload).replace("team-01", "team-02") }));
    loaded = (await second.repo.load(SAVE_ID))!;
    expect(loaded.recovered).toBe(true);
    expect(loaded.state.revision).toBe(0);

    second.store.tamper("snapshots", [SAVE_ID, 0], () => undefined);
    await expect(second.repo.load(SAVE_ID)).rejects.toThrow("SEASON_SAVE_CORRUPT_NO_VALID_CHECKPOINT");
  }, 120_000);

  it("leaves the store unchanged when a write is interrupted, and refuses stale, leaseless and conflicting writes", async () => {
    const { repo, store } = await committedRepository();
    const before = canonicalJson(store.sizeReport(SAVE_ID));
    await expect(repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "x", expectedRevision: 1, state: advance.state, ownerId: OWNER, now: 3_000, updatedAt: "2028-03-02T00:00:00.000Z", testAbortAfterWrites: true }))
      .rejects.toThrow("SEASON_SAVE_INJECTED_ABORT");
    expect(canonicalJson(store.sizeReport(SAVE_ID))).toBe(before);
    expect((await repo.load(SAVE_ID))!.summary.updatedAt).toBe("2028-03-01T00:00:00.000Z");
    await expect(repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "x", expectedRevision: 0, state: advance.state, ownerId: OWNER, now: 3_000, updatedAt: "2028-03-02T00:00:00.000Z" }))
      .rejects.toThrow(/SAVE_STALE_REVISION:0:1/);
    await expect(repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "x", expectedRevision: 1, state: initial.state, ownerId: OWNER, now: 3_000, updatedAt: "2028-03-02T00:00:00.000Z" }))
      .rejects.toThrow(/SAVE_REVISION_DOWNGRADE/);
    await expect(repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "x", expectedRevision: 1, state: advance.state, ownerId: "owner-b", now: 3_000, updatedAt: "2028-03-02T00:00:00.000Z" }))
      .rejects.toThrow(/SAVE_READ_ONLY/);
    expect(await repo.acquireLease(SAVE_ID, "owner-b", 3_000)).toBe(false);
    await store.readWrite(["games"], async (tx) => { tx.put("games", { saveId: "eight-team", recordType: "PERSISTENT_WORLD", revision: 0 }); });
    expect(await repo.acquireLease("eight-team", OWNER, 3_000)).toBe(true);
    await expect(repo.commit({ saveId: "eight-team", kind: "AUTO", title: "x", expectedRevision: 0, state: advance.state, ownerId: OWNER, now: 3_000, updatedAt: "2028-03-02T00:00:00.000Z" }))
      .rejects.toThrow(/SAVE_ID_CONFLICT/);
    await expect(repo.load("eight-team")).rejects.toThrow(/SAVE_RECORD_TYPE/);
    expect(TIERED_WORLD_RECORD_TYPE).toBe("PERSISTENT_TIERED_WORLD");
  }, 120_000);

  it("refuses a commit whose finished season has no row, or an archive of a match that kept none", async () => {
    const store = new MemoryTieredWorldStore();
    const repo = new TieredWorldRepository(store);
    await repo.acquireLease(SAVE_ID, OWNER, 1_000);
    await expect(repo.commit({ saveId: SAVE_ID, kind: "MANUAL", title: "t", expectedRevision: null, state: advance.state, ownerId: OWNER, now: 1_000, updatedAt: "2028-03-01T00:00:00.000Z" }))
      .rejects.toThrow(/RECORD_ROW_MISSING/);
    const wrong = { ...advance.archives[0]!, seasonId: "world-step5-stage3b-s009" };
    await expect(repo.commit({ saveId: SAVE_ID, kind: "MANUAL", title: "t", expectedRevision: null, state: advance.state, ownerId: OWNER, now: 1_000, updatedAt: "2028-03-01T00:00:00.000Z",
      completedRecords: [advance.completedRecord], digestSets: [advance.digestSet], archives: [wrong] })).rejects.toThrow(/ARCHIVE_NOT_KEPT/);
    expect(canonicalJson(store.sizeReport(SAVE_ID))).toBe("{}");
  }, 120_000);
});

describe("export V9 and import", () => {
  let exported: Uint8Array;

  it("round-trips: import into a fresh store, then export again, byte for byte", async () => {
    const { repo } = await committedRepository();
    exported = await exportPortableV9(repo, SAVE_ID, EXPORTED_AT);
    expect(await exportPortableV9(repo, SAVE_ID, EXPORTED_AT)).toEqual(exported);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableV9(fresh, exported, { saveId: SAVE_ID, title: "Tiered", ownerId: OWNER, now: 5_000, updatedAt: "2028-03-01T00:00:00.000Z" });
    expect(imported.summary.stateSha256).toBe(advance.state.stateSha256);
    expect(imported.summary.kind).toBe("IMPORTED");
    const again = await exportPortableV9(fresh, SAVE_ID, EXPORTED_AT);
    const manifest = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(parseZip(bytes, BIG, BIG).get("manifest.json")!));
    const strip = (m: { summary: Record<string, unknown> }) => ({ ...m, summary: { ...m.summary, kind: null, title: null } });
    expect(strip(manifest(again))).toEqual(strip(manifest(exported)));
    const entries = (bytes: Uint8Array) => [...parseZip(bytes, BIG, BIG).entries()].filter(([name]) => name !== "manifest.json");
    expect(entries(again)).toEqual(entries(exported));
    // Imported with the exported summary's kind and title, the whole file is the same bytes.
    const sameKind = new TieredWorldRepository(new MemoryTieredWorldStore());
    const m = manifest(exported) as { summary: { title: string; updatedAt: string } };
    await sameKind.acquireLease(SAVE_ID, OWNER, 5_000);
    const read = await readPortableV9(exported);
    await sameKind.commit({ saveId: SAVE_ID, kind: "MANUAL", title: m.summary.title, expectedRevision: null, state: read.state, ownerId: OWNER, now: 5_000, updatedAt: m.summary.updatedAt,
      completedRecords: read.records, digestSets: read.digestSets, archives: read.archives, rosterPacks: read.rosterPacks });
    expect(await exportPortableV9(sameKind, SAVE_ID, EXPORTED_AT)).toEqual(exported);
  }, 300_000);

  it("refuses a tampered file, writing nothing", async () => {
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
      ["a missing archive file", rebuild((f) => f.delete("match-events.ndjson.gz")), /IMPORT_ZIP_ENTRIES/],
      ["a swapped payload", rebuild((f) => f.set("match-digests.ndjson.gz", f.get("completed-seasons.ndjson.gz")!)), /IMPORT_FILE_HASH/],
    ];
    for (const [, bytes, error] of cases) {
      const store = new MemoryTieredWorldStore();
      await expect(importPortableV9(new TieredWorldRepository(store), bytes, { saveId: "x", title: "x", ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z" })).rejects.toThrow(error);
      expect(canonicalJson(store.sizeReport("x"))).toBe("{}");
    }
    await expect(readPersistentWorldPortableArchiveV8(exported)).rejects.toThrow();
  }, 300_000);

  it("refuses a record, digest or archive changed and re-hashed in the file", async () => {
    const read = await readPortableV9(exported);
    const record = CompletedTieredSeasonRecordSchema.parse(structuredClone(read.records[0]!));
    await expect(validateCompletedTieredSeasonRecord({ ...record, championTeamId: "team-24" }, record.recordSha256)).rejects.toThrow(/RECORD_HASH_MISMATCH/);
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    await repo.acquireLease("y", OWNER, 1);
    const moved = read.archives[1]!;
    const fakeArchive = { ...read.archives[0]!, events: moved.events };
    await expect(repo.commit({ saveId: "y", kind: "IMPORTED", title: "y", expectedRevision: null, state: read.state, ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z",
      completedRecords: read.records, digestSets: read.digestSets, archives: [fakeArchive], rosterPacks: read.rosterPacks })).rejects.toThrow(/ARCHIVE_HASH_MISMATCH/);
    const digest = structuredClone(read.digestSets[0]!);
    digest.digests.reverse();
    await expect(repo.commit({ saveId: "y", kind: "IMPORTED", title: "y", expectedRevision: null, state: read.state, ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z",
      completedRecords: read.records, digestSets: [digest] })).rejects.toThrow(/DIGEST_SET_BINDING/);
  }, 300_000);
});
