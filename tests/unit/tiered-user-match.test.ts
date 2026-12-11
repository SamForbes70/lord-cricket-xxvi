/**
 * Plan step 5, stage 4C (docs/pavilion/step5/STAGE4C_PLAY_OWN_MATCHES.md): the user plays the managed club's tier
 * fixtures (the owner's items 34 and 35).
 *
 * 1. A new career (world state V9) played with every match on auto gives stage 3 part B's pinned season 1
 *    (`c3e4f917…`): the new versions change no auto-played result.
 * 2. Season 1 played match day by match day from the store, with the user playing three club fixtures (a changed
 *    eleven, the policy's eleven and an eleven without the players on international duty). Those three complete as
 *    `USER_MATCH` (completion V2); every other match stays as it was. The same save applied twice gives the same
 *    state. A mid-season export V10, imported into a fresh store and continued with the same inputs, ends the season
 *    on the same hashes.
 * 3. The eleven the user may pick, and the user matches refused.
 * 4. Saves of the stage 4A format (world state V8 openings and match days, export V9) still load and play on, on
 *    their own version and with every match on auto.
 *
 * Each match day awaits a real timer, so the worker's event loop turns (tests/unit/event-loop-turns.ts). About 520 s
 * on a Linux container, most of it the season played day by day and its second half played again from the import.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type T20TeamSelection } from "@lcxxvi/contracts";
import {
  COMPLETED_TIERED_SEASON_RECORD_V2_VERSION, PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION,
  PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION,
  TIER_MATCH_COMPLETION_V2_VERSION, type TieredMatchDayState,
} from "@lcxxvi/contracts/tiered";
import { makeZip, parseZip } from "@lcxxvi/persistence";
import { MemoryTieredWorldStore, TieredWorldRepository, type TieredCareerSaveState, type TieredMatchEventArchive } from "@lcxxvi/persistence/tiered";
import { createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2 } from "@lcxxvi/simulation";
import {
  advanceTieredWorldSeasonAsync, closeTieredWorldSeason, createNewTieredWorldState, isTieredMatchDayState, isTieredSeasonFinished,
  playTieredWorldToNextMatchDayAsync, prepareTieredUserMatch, tieredSaveAllowsUserMatches, tieredUserMatchFixtureId, verifyTieredWorldBytes,
  type TieredUserMatchSetup, type TieredWorldSeasonAdvance,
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
const OWNER = "owner-a";
const BIG = 1024 * 1024 * 1024;
const EXPORTED_AT = "2027-12-01T00:00:00.000Z";

/** Team 17's squad: p321 and p322 keep wicket, p323 to p331 can bowl, p332 to p340 bat. */
const CHANGED_XI = ["p322", "p323", "p324", "p325", "p326", "p329", "p330", "p333", "p335", "p337", "p338"];
/** Round 5 (2027-03-13): p321, p323, p324, p328 and p336 are on international duty. */
const ROUND_5_XI = ["p322", "p325", "p326", "p327", "p329", "p330", "p331", "p332", "p333", "p334", "p335"];
const ROUND_5_CALLED_UP = ["p321", "p323", "p324", "p328", "p336"];

/** The user's match on the match screen, played to the end by the fixture autopilot, as it leaves the screen (JSON). */
function playUserSession(setup: TieredUserMatchSetup, selections: readonly [T20TeamSelection, T20TeamSelection] = setup.selections): unknown {
  let session = createRosterT20Session(setup.rosterPack, {
    gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20", selection: { groundId: setup.groundId, teams: selections },
  }, { modelId: setup.modelId, modelHash: setup.modelHash } as never);
  while (session.core.phase !== "COMPLETE") session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as never)).session;
  return JSON.parse(JSON.stringify(session));
}

const userIndex = (setup: TieredUserMatchSetup) => (setup.homeTeamId === CAREER.controlledTeamId ? 0 : 1);
const completions = (state: TieredMatchDayState) => state.progress.tierCompletions.flat();

async function newRepo(saveId: string, state: TieredCareerSaveState, seasonPack: NonNullable<Parameters<TieredWorldRepository["commit"]>[0]["rosterPacks"]>) {
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  expect(await repo.acquireLease(saveId, OWNER, 1_000)).toBe(true);
  await repo.commit({ saveId, kind: "AUTO", title: "Stage 4C", expectedRevision: null, state, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: seasonPack });
  return repo;
}

/** One match day from the save in the store, the user's match when `sessions` has one for it, committed back. */
async function playDay(repo: TieredWorldRepository, saveId: string, now: number, sessions: ReadonlyMap<string, unknown>) {
  const loaded = (await repo.load(saveId))!;
  const fixtureId = tieredUserMatchFixtureId(loaded.state);
  const session = fixtureId === null ? undefined : sessions.get(fixtureId);
  const step = await playTieredWorldToNextMatchDayAsync(
    { state: loaded.state, nationPack, ...(session !== undefined ? { userMatch: { fixtureId: fixtureId!, session } } : {}) },
    async () => { await turn(); },
  );
  await repo.commit({
    saveId, kind: "AUTO", title: "Stage 4C", expectedRevision: loaded.state.revision, state: step.state, ownerId: OWNER, now,
    updatedAt: `${step.state.progress.lastPlayedDate}T00:00:00.000Z`, archives: step.archives, rosterPacks: step.rosterPacks,
  });
  return step;
}

async function closeSeason(repo: TieredWorldRepository, saveId: string, now: number) {
  const loaded = (await repo.load(saveId))!;
  expect(isTieredMatchDayState(loaded.state) && isTieredSeasonFinished(loaded.state)).toBe(true);
  const closed = closeTieredWorldSeason({ state: loaded.state as TieredMatchDayState, nationPack });
  await repo.commit({
    saveId, kind: "AUTO", title: "Stage 4C", expectedRevision: loaded.state.revision, state: closed.state, ownerId: OWNER, now,
    updatedAt: "2027-09-01T00:00:00.000Z", completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
  });
  return closed;
}

const strip = (bytes: Uint8Array) => {
  const zip = parseZip(bytes, BIG, BIG);
  const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
  return { manifest: { ...manifest, summary: { ...manifest.summary, kind: null } }, entries: [...zip.entries()].filter(([name]) => name !== "manifest.json") };
};

let initial: ReturnType<typeof createNewTieredWorldState>;

beforeAll(() => {
  initial = createNewTieredWorldState({ ...CAREER, userMatches: true });
});

describe("a new career with every match on auto (stage 4C)", () => {
  it("starts on world state V9 and gives the pinned season 1, ending on record V2 and a V9 opening", async () => {
    expect(initial.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION);
    expect(tieredSaveAllowsUserMatches(initial.state)).toBe(true);
    const advance = await advanceTieredWorldSeasonAsync({ state: initial.state, nationPack }, async () => { await turn(); });
    expect(advance.careerSeason.careerSeasonSha256).toBe(SEASON_1_CAREER_SHA256);
    expect(advance.completedRecord.completedSeasonVersion).toBe(COMPLETED_TIERED_SEASON_RECORD_V2_VERSION);
    // No user match: every completion is V1 OFFSCREEN (and the finished season state, hashed in the record, stays V1).
    expect(advance.completedRecord.tiers.flatMap((t) => t.completedMatches).every((c) => c.completionVersion !== TIER_MATCH_COMPLETION_V2_VERSION && c.source === "OFFSCREEN")).toBe(true);
    expect(advance.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION);
    expect(advance.state.revision).toBe(1);
  }, 600_000);
});

describe("a season with user matches, saved and loaded each match day (stage 4C)", () => {
  const SAVE_ID = "tiered-user-match";
  const sessions = new Map<string, unknown>();
  const setups: TieredUserMatchSetup[] = [];
  const saves: TieredMatchDayState[] = [];
  const archives: TieredMatchEventArchive[] = [];
  let repo: TieredWorldRepository;
  let exported: Uint8Array;
  let exportedRevision = 0;
  let closed: TieredWorldSeasonAdvance;
  let twice: [string, string];

  beforeAll(async () => {
    repo = await newRepo(SAVE_ID, initial.state, [initial.seasonPack]);
    // The user plays rounds 1, 2 and 5: a changed eleven, "pick for me", and an eleven without the called-up players.
    const picks: Record<string, readonly string[] | undefined> = { r01: CHANGED_XI, r02: undefined, r05: ROUND_5_XI };
    for (let now = 2_000; ; now += 1) {
      const loaded = (await repo.load(SAVE_ID))!;
      if (isTieredSeasonFinished(loaded.state)) break;
      const fixtureId = tieredUserMatchFixtureId(loaded.state);
      const round = fixtureId?.match(/-(r\d\d)-/)?.[1];
      if (round !== undefined && round in picks) {
        const playerIds = picks[round];
        const setup = prepareTieredUserMatch({ state: loaded.state, nationPack, ...(playerIds ? { playerIds } : {}) })!;
        setups.push(setup);
        sessions.set(setup.fixtureId, playUserSession(setup));
        if (round === "r01") {
          // The same save and the same match, applied twice, give the same state.
          const a = await playTieredWorldToNextMatchDayAsync({ state: loaded.state, nationPack, userMatch: { fixtureId: setup.fixtureId, session: sessions.get(setup.fixtureId) } }, async () => { await turn(); });
          const b = await playTieredWorldToNextMatchDayAsync({ state: loaded.state, nationPack, userMatch: { fixtureId: setup.fixtureId, session: sessions.get(setup.fixtureId) } }, async () => { await turn(); });
          twice = [a.state.stateSha256, b.state.stateSha256];
        }
      }
      const step = await playDay(repo, SAVE_ID, now, sessions);
      saves.push(step.state);
      archives.push(...step.archives);
      // Export mid-season after round 2, so the import has a user match still to play.
      if (round === "r02") {
        exported = await repo.exportPortableV10Streamed(SAVE_ID, EXPORTED_AT);
        exportedRevision = step.state.revision;
      }
    }
    closed = await closeSeason(repo, SAVE_ID, 9_000);
  }, 900_000);

  it("picks the user's eleven: the players picked, ordered by the policy, and the other side's policy eleven", () => {
    expect(setups.map((s) => s.fixtureId.slice(-7))).toEqual(["r01-m01", "r02-m01", "r05-m01"]);
    const [r01, r02, r05] = setups as [TieredUserMatchSetup, TieredUserMatchSetup, TieredUserMatchSetup];
    expect([...r01.selections[userIndex(r01)]!.playerIds].sort()).toEqual([...CHANGED_XI].sort());
    expect(r01.selections[userIndex(r01)]!.keeperId).toBe("p322");
    expect(canonicalJson(r02.selections[userIndex(r02)])).toBe(canonicalJson(r02.suggested));
    expect([...r05.unavailableIds].sort()).toEqual(ROUND_5_CALLED_UP);
    expect([...r05.selections[userIndex(r05)]!.playerIds].sort()).toEqual([...ROUND_5_XI].sort());
    expect(r05.suggested.playerIds.some((id) => ROUND_5_CALLED_UP.includes(id))).toBe(false);
  });

  it("applies the same save and match to the same state", () => {
    expect(twice[0]).toBe(twice[1]);
    expect(twice[0]).toBe(saves[0]!.stateSha256);
  });

  it("completes the user's three fixtures as USER_MATCH and leaves every other match as it was", () => {
    const last = saves.at(-1)!;
    expect(last.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION);
    const all = completions(last);
    expect(all).toHaveLength(168);
    const user = all.filter((c) => c.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION);
    expect(user.map((c) => c.fixtureId)).toEqual(setups.map((s) => s.fixtureId));
    expect(user.every((c) => c.source === "USER_MATCH" && "tierId" in c && c.tierId === "tier-3")).toBe(true);
    expect(all.filter((c) => c.completionVersion !== TIER_MATCH_COMPLETION_V2_VERSION).every((c) => c.source === "OFFSCREEN")).toBe(true);
    expect(last.progress.internationalCompletions).toHaveLength(24);
    // The user's matches keep their full archive under the keep rule.
    for (const setup of setups) {
      expect(last.progress.keepRecords.find((r) => r.fixtureId === setup.fixtureId)?.keepsArchive).toBe(true);
      expect(archives.some((a) => "fixtureId" in a && a.fixtureId === setup.fixtureId)).toBe(true);
    }
  });

  it("ends the season on a finished-season record V2 and a V9 opening", () => {
    expect(closed.completedRecord.completedSeasonVersion).toBe(COMPLETED_TIERED_SEASON_RECORD_V2_VERSION);
    // The finished season state (season state V2, hashed in the record) holds the three user matches.
    const user = closed.completedRecord.tiers.flatMap((t) => t.completedMatches).filter((c) => c.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION);
    expect(user.map((c) => c.fixtureId)).toEqual(setups.map((s) => s.fixtureId));
    expect(closed.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION);
    expect(closed.careerSeason.careerSeasonSha256).not.toBe(SEASON_1_CAREER_SHA256);
  });

  it("exports mid-season (V10), imports byte-stable, and the import ends the season on the same hashes", async () => {
    expect(TieredWorldRepository.portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION);
    expect(await repo.exportPortableV10Streamed(SAVE_ID, EXPORTED_AT).then(() => true)).toBe(true);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const m = JSON.parse(new TextDecoder().decode(parseZip(exported, BIG, BIG).get("manifest.json")!)) as { summary: { title: string; updatedAt: string } };
    const imported = await fresh.importPortableStreamed(exported, { saveId: SAVE_ID, title: m.summary.title, ownerId: OWNER, now: 5_000, updatedAt: m.summary.updatedAt });
    expect(imported.summary.revision).toBe(exportedRevision);
    expect(strip(await fresh.exportPortableV10Streamed(SAVE_ID, EXPORTED_AT))).toEqual(strip(exported));
    // Continue from the import with the same inputs: round 5 is still the user's.
    for (let now = 6_000; !isTieredSeasonFinished((await fresh.load(SAVE_ID))!.state); now += 1) {
      const step = await playDay(fresh, SAVE_ID, now, sessions);
      expect(step.state.stateSha256).toBe(saves.find((s) => s.revision === step.state.revision)!.stateSha256);
    }
    const again = await closeSeason(fresh, SAVE_ID, 9_000);
    expect(again.careerSeason.careerSeasonSha256).toBe(closed.careerSeason.careerSeasonSha256);
    expect(canonicalJson(again.state)).toBe(canonicalJson(closed.state));
    expect(canonicalJson(again.completedRecord)).toBe(canonicalJson(closed.completedRecord));
  }, 900_000);

  it("refuses a changed V10 file, writing nothing", async () => {
    const zip = parseZip(exported, BIG, BIG);
    const rebuild = (change: (files: Map<string, Uint8Array>) => void) => {
      const files = new Map([...zip.entries()].map(([k, v]) => [k, new Uint8Array(v)]));
      change(files);
      return makeZip([...files.entries()].map(([name, data]) => ({ name, data })));
    };
    const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
    const withManifest = (value: unknown) => rebuild((f) => f.set("manifest.json", new TextEncoder().encode(JSON.stringify(value))));
    const cases: [Uint8Array, RegExp][] = [
      [withManifest({ ...manifest, summary: { ...manifest.summary, stateSha256: "0".repeat(64) } }), /IMPORT_MANIFEST_STATE_BINDING/],
      [withManifest({ ...manifest, stateVersion: PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION }), /IMPORT_MANIFEST_STATE_BINDING/],
      [withManifest({ ...manifest, files: { ...manifest.files, "game.json": { ...manifest.files["game.json"], sha256: "1".repeat(64) } } }), /IMPORT_FILE_HASH:game.json/],
      [withManifest({ ...manifest, files: { ...manifest.files, "match-events.ndjson": { ...manifest.files["match-events.ndjson"], sha256: "1".repeat(64) } } }), /IMPORT_FILE_HASH:match-events.ndjson/],
      [rebuild((f) => f.delete("match-events.ndjson.gz")), /IMPORT_ZIP_ENTRIES/],
      // In season 1 the finished-season files are both empty, so the swap is made with the match events.
      [rebuild((f) => f.set("match-events.ndjson.gz", f.get("game.json.gz")!)), /IMPORT_FILE_HASH/],
    ];
    for (const [bytes, error] of cases) {
      const target = new MemoryTieredWorldStore();
      await expect(new TieredWorldRepository(target).importPortableStreamed(bytes, { saveId: "x", title: "x", ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z" })).rejects.toThrow(error);
      expect(canonicalJson(target.sizeReport("x"))).toBe("{}");
    }
    // A V10 file is not a V9 file.
    await expect(TieredWorldRepository.readPortableV9Prepared(exported)).rejects.toThrow(/IMPORT_ARCHIVE_VERSION/);
  }, 600_000);

  it("refuses a user match that was changed, is not the club's next fixture, or plays a called-up player", async () => {
    const before = saves[saves.findIndex((s) => completions(s).some((c) => c.fixtureId === setups[2]!.fixtureId)) - 1]!;
    const r05 = setups[2]!;
    const session = sessions.get(r05.fixtureId) as { revision: number };
    const play = (state: TieredCareerSaveState, fixtureId: string, raw: unknown) =>
      playTieredWorldToNextMatchDayAsync({ state, nationPack, userMatch: { fixtureId, session: raw } }, async () => { await turn(); });
    await expect(play(before, r05.fixtureId, { ...session, revision: session.revision + 1 })).rejects.toThrow(/SAVE_REPLAY_MISMATCH/);
    await expect(play(before, r05.fixtureId, sessions.get(setups[0]!.fixtureId))).rejects.toThrow(/USER_MATCH_IDENTITY/);
    await expect(play(before, setups[0]!.fixtureId, session)).rejects.toThrow(/USER_MATCH_NOT_NEXT_FIXTURE/);
    // The same fixture played with p321, who is on international duty that day.
    const withCalledUp = r05.selections.map((s, i) => (i === userIndex(r05) ? { ...s, playerIds: s.playerIds.map((id) => (id === "p322" ? "p321" : id)), keeperId: "p321", captainId: "p321" } : s)) as unknown as [T20TeamSelection, T20TeamSelection];
    await expect(play(before, r05.fixtureId, playUserSession(r05, withCalledUp))).rejects.toThrow(/USER_XI_PLAYER_UNAVAILABLE:p321/);
  }, 300_000);
});

describe("the eleven the user may pick (stage 4C)", () => {
  it("refuses an eleven that is not eleven, not in the squad, has no keeper or too few bowlers", () => {
    const pick = (playerIds: readonly string[]) => () => prepareTieredUserMatch({ state: initial.state, nationPack, playerIds });
    expect(pick(CHANGED_XI)()!.selections[0]!.playerIds).toHaveLength(11);
    expect(pick(CHANGED_XI.slice(1))).toThrow(/TIERED_MATCH_USER_XI_NOT_ELEVEN/);
    expect(pick([...CHANGED_XI.slice(1), "p323"])).toThrow(/TIERED_MATCH_USER_XI_NOT_ELEVEN/);
    expect(pick([...CHANGED_XI.slice(1), "p001"])).toThrow(/TIERED_MATCH_USER_XI_NOT_IN_SQUAD:p001/);
    expect(pick(["p323", "p324", "p325", "p326", "p327", "p328", "p329", "p330", "p331", "p332", "p333"])).toThrow(/TIERED_MATCH_USER_XI_NO_KEEPER/);
    expect(pick(["p321", "p323", "p332", "p333", "p334", "p335", "p336", "p337", "p338", "p339", "p340"])).toThrow(/TIERED_MATCH_USER_XI_TOO_FEW_BOWLERS/);
  });
});

describe("stage 4A saves load and play on, on their own version (stage 4C)", () => {
  it("imports an export V9, plays on to a V8 match day, exports it as V10 and plays on again, all on auto", async () => {
    const v8 = createNewTieredWorldState(CAREER);
    expect(v8.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION);
    expect(tieredSaveAllowsUserMatches(v8.state)).toBe(false);
    expect(tieredUserMatchFixtureId(v8.state)).toBeNull();
    expect(prepareTieredUserMatch({ state: v8.state, nationPack })).toBeNull();
    const source = await newRepo("v8", v8.state, [v8.seasonPack]);
    const v9 = await source.exportPortableV9Streamed("v8", EXPORTED_AT);
    const imported = new TieredWorldRepository(new MemoryTieredWorldStore());
    await imported.importPortableStreamed(v9, { saveId: "v8", title: "Stage 4C", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson((await imported.load("v8"))!.state)).toBe(canonicalJson(v8.state));
    const first = await playDay(imported, "v8", 3_000, new Map());
    expect(first.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION);
    expect(completions(first.state).every((c) => c.source === "OFFSCREEN" && c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V1")).toBe(true);
    // The same day played from the opening in memory is the same save.
    const direct = await playTieredWorldToNextMatchDayAsync({ state: v8.state, nationPack }, async () => { await turn(); });
    expect(canonicalJson(first.state)).toBe(canonicalJson(direct.state));
    // A user match on a stage 4A save is refused.
    const v9Setup = prepareTieredUserMatch({ state: initial.state, nationPack })!;
    await expect(playTieredWorldToNextMatchDayAsync({ state: first.state, nationPack, userMatch: { fixtureId: v9Setup.fixtureId, session: {} } }, async () => undefined)).rejects.toThrow(/USER_MATCHES_NOT_IN_THIS_SAVE/);
    // The V8 match-day save exports as V10, imports byte-stable and plays on as V8.
    const v10 = await imported.exportPortableV10Streamed("v8", EXPORTED_AT);
    const again = new TieredWorldRepository(new MemoryTieredWorldStore());
    await again.importPortableStreamed(v10, { saveId: "v8", title: "Stage 4C", ownerId: OWNER, now: 4_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(strip(await again.exportPortableV10Streamed("v8", EXPORTED_AT))).toEqual(strip(v10));
    const second = await playDay(again, "v8", 5_000, new Map());
    expect(second.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION);
    const fromSource = await playTieredWorldToNextMatchDayAsync({ state: first.state, nationPack }, async () => { await turn(); });
    expect(second.state.stateSha256).toBe(fromSource.state.stateSha256);
  }, 300_000);
});
