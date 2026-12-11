/**
 * Plan step 5, stage 4C (docs/pavilion/step5/STAGE4C_PLAY_OWN_MATCHES.md): the user plays the managed club's tier
 * fixtures (the owner's items 34 and 35).
 *
 * 1. A new career (world state V9) played with every match on auto, match day by match day in memory, gives stage 3
 *    part B's pinned season 1 (`c3e4f917…`): the new versions change no auto-played result. This is the file's only
 *    full season; the other tests branch from its saves.
 * 2. The user plays rounds 1, 2 and 5 from the store (a changed eleven, the policy's eleven and an eleven without the
 *    players on international duty). Those three complete as `USER_MATCH` (completion V2); every other match stays
 *    as it was. The same save and match applied again give the same state. A mid-season export V10 after round 2,
 *    imported into a fresh store and continued with the same inputs, gives the same state at every match day.
 * 3. Closing a season that holds a user match writes record V2 and season state V2.
 * 4. The eleven the user may pick, and the user matches refused.
 * 5. Saves of the stage 4A format (world state V8 openings and match days, export V9) still load and play on, on
 *    their own version and with every match on auto, giving the same match days as the V9 career.
 *
 * Each match day awaits a real timer, so the worker's event loop turns (tests/unit/event-loop-turns.ts). About 210 s
 * on a Linux container, most of it the one season.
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
  closeTieredWorldSeason, createNewTieredWorldState,
  playTieredWorldToNextMatchDayAsync, prepareTieredUserMatch, sealTieredMatchDayState, tieredSaveAllowsUserMatches, tieredUserMatchFixtureId, verifyTieredWorldBytes,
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

const strip = (bytes: Uint8Array) => {
  const zip = parseZip(bytes, BIG, BIG);
  const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
  return { manifest: { ...manifest, summary: { ...manifest.summary, kind: null } }, entries: [...zip.entries()].filter(([name]) => name !== "manifest.json") };
};

let initial: ReturnType<typeof createNewTieredWorldState>;
/** Season 1 of the V9 career on auto: the save after each match day, in memory. */
const autoDays: TieredMatchDayState[] = [];
let autoClosed: TieredWorldSeasonAdvance;

beforeAll(async () => {
  initial = createNewTieredWorldState({ ...CAREER, userMatches: true });
  let state: TieredCareerSaveState = initial.state;
  for (;;) {
    const step: { state: TieredMatchDayState; seasonFinished: boolean } = await playTieredWorldToNextMatchDayAsync({ state, nationPack }, async () => { await turn(); });
    autoDays.push(step.state);
    state = step.state;
    if (step.seasonFinished) break;
  }
  autoClosed = closeTieredWorldSeason({ state: autoDays.at(-1)!, nationPack });
}, 600_000);

describe("a new career with every match on auto (stage 4C)", () => {
  it("starts on world state V9 and gives the pinned season 1, ending on record V2 and a V9 opening", () => {
    expect(initial.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION);
    expect(tieredSaveAllowsUserMatches(initial.state)).toBe(true);
    expect(autoDays.every((d) => d.worldStateVersion === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION)).toBe(true);
    expect(autoClosed.careerSeason.careerSeasonSha256).toBe(SEASON_1_CAREER_SHA256);
    expect(autoClosed.completedRecord.completedSeasonVersion).toBe(COMPLETED_TIERED_SEASON_RECORD_V2_VERSION);
    // No user match: every completion is V1 OFFSCREEN (and the finished season state, hashed in the record, stays V1).
    expect(autoClosed.completedRecord.tiers.flatMap((t) => t.completedMatches).every((c) => c.completionVersion !== TIER_MATCH_COMPLETION_V2_VERSION && c.source === "OFFSCREEN")).toBe(true);
    expect(autoClosed.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION);
  });
});

describe("user matches, saved and loaded each match day (stage 4C)", () => {
  const SAVE_ID = "tiered-user-match";
  const sessions = new Map<string, unknown>();
  const setups: TieredUserMatchSetup[] = [];
  const saves: TieredMatchDayState[] = [];
  const archives: TieredMatchEventArchive[] = [];
  let repo: TieredWorldRepository;
  let exported: Uint8Array;
  let exportedRevision = 0;
  let again = "";

  beforeAll(async () => {
    repo = await newRepo(SAVE_ID, initial.state, [initial.seasonPack]);
    // Rounds 1 to 5 (match days 1 to 5): the user plays rounds 1, 2 and 5.
    const picks: Record<string, readonly string[] | undefined> = { r01: CHANGED_XI, r02: undefined, r05: ROUND_5_XI };
    for (let now = 2_000; saves.length < 5; now += 1) {
      const loaded = (await repo.load(SAVE_ID))!;
      const fixtureId = tieredUserMatchFixtureId(loaded.state);
      const round = fixtureId?.match(/-(r\d\d)-/)?.[1];
      if (round !== undefined && round in picks) {
        const playerIds = picks[round];
        const setup = prepareTieredUserMatch({ state: loaded.state, nationPack, ...(playerIds ? { playerIds } : {}) })!;
        setups.push(setup);
        sessions.set(setup.fixtureId, playUserSession(setup));
      }
      const step = await playDay(repo, SAVE_ID, now, sessions);
      saves.push(step.state);
      archives.push(...step.archives);
      if (round === "r01") {
        // The same save and match, applied again, give the state that was saved.
        const b = await playTieredWorldToNextMatchDayAsync({ state: loaded.state, nationPack, userMatch: { fixtureId: setups[0]!.fixtureId, session: sessions.get(setups[0]!.fixtureId) } }, async () => { await turn(); });
        again = b.state.stateSha256;
      }
      // Export mid-season after round 2, so the import has a user match still to play.
      if (round === "r02") {
        exported = await repo.exportPortableV10Streamed(SAVE_ID, EXPORTED_AT);
        exportedRevision = step.state.revision;
      }
    }
  }, 600_000);

  it("picks the user's eleven: the players picked, ordered by the policy, and the other side's policy eleven", () => {
    expect(setups.map((s) => s.fixtureId.slice(-7))).toEqual(["r01-m01", "r02-m01", "r05-m01"]);
    const [r01, r02, r05] = setups as [TieredUserMatchSetup, TieredUserMatchSetup, TieredUserMatchSetup];
    expect([...r01.selections[userIndex(r01)]!.playerIds].sort()).toEqual([...CHANGED_XI].sort());
    expect(r01.selections[userIndex(r01)]!.keeperId).toBe("p322");
    expect(canonicalJson(r02.selections[userIndex(r02)])).toBe(canonicalJson(r02.suggested));
    expect([...r05.unavailableIds].sort()).toEqual(ROUND_5_CALLED_UP);
    expect([...r05.selections[userIndex(r05)]!.playerIds].sort()).toEqual([...ROUND_5_XI].sort());
    expect(r05.suggested.playerIds.some((id) => ROUND_5_CALLED_UP.includes(id))).toBe(false);
    // The other side's eleven is the policy's, as on auto.
    expect(canonicalJson(r01.selections[1 - userIndex(r01)])).toBe(canonicalJson(prepareTieredUserMatch({ state: initial.state, nationPack })!.selections[1 - userIndex(r01)]));
  });

  it("applies the same save and match to the same state", () => {
    expect(again).toBe(saves[0]!.stateSha256);
  });

  it("completes the user's three fixtures as USER_MATCH and leaves every other match as it was", () => {
    const last = saves.at(-1)!;
    expect(last.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION);
    const all = completions(last);
    expect(all).toHaveLength(60);
    const user = all.filter((c) => c.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION);
    expect(user.map((c) => c.fixtureId)).toEqual(setups.map((s) => s.fixtureId));
    expect(user.every((c) => c.source === "USER_MATCH" && "tierId" in c && c.tierId === "tier-3")).toBe(true);
    expect(all.filter((c) => c.completionVersion !== TIER_MATCH_COMPLETION_V2_VERSION).every((c) => c.source === "OFFSCREEN")).toBe(true);
    // Matches in which the user's club does not play are the auto season's, while no user match has touched them:
    // tiers 1 and 2 on match day 1 are played before tier 3.
    const auto1 = completions(autoDays[0]!);
    expect(canonicalJson(completions(saves[0]!).filter((c) => !c.fixtureId.includes("-t3-")))).toBe(canonicalJson(auto1.filter((c) => !c.fixtureId.includes("-t3-"))));
    // The user's matches keep their full archive under the keep rule.
    for (const setup of setups) {
      expect(last.progress.keepRecords.find((r) => r.fixtureId === setup.fixtureId)?.keepsArchive).toBe(true);
      expect(archives.some((a) => "fixtureId" in a && a.fixtureId === setup.fixtureId)).toBe(true);
    }
  });

  it("exports mid-season (V10), imports byte-stable, and the import plays on to the same saves", async () => {
    expect(TieredWorldRepository.portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const m = JSON.parse(new TextDecoder().decode(parseZip(exported, BIG, BIG).get("manifest.json")!)) as { summary: { title: string; updatedAt: string } };
    const imported = await fresh.importPortableStreamed(exported, { saveId: SAVE_ID, title: m.summary.title, ownerId: OWNER, now: 5_000, updatedAt: m.summary.updatedAt });
    expect(imported.summary.revision).toBe(exportedRevision);
    expect(strip(await fresh.exportPortableV10Streamed(SAVE_ID, EXPORTED_AT))).toEqual(strip(exported));
    // Continue from the import with the same inputs: rounds 3 and 4 on auto, round 5 the user's.
    for (let now = 6_000; (await fresh.load(SAVE_ID))!.state.revision < saves.at(-1)!.revision; now += 1) {
      const step = await playDay(fresh, SAVE_ID, now, sessions);
      expect(step.state.stateSha256).toBe(saves.find((s) => s.revision === step.state.revision)!.stateSha256);
    }
  }, 300_000);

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
  }, 300_000);

  it("refuses a user match that was changed, is not the club's next fixture, or plays a called-up player", async () => {
    const before = saves.at(-2)!;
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

  it("closes a season holding a user match on record V2 and season state V2", () => {
    // The auto season's last save with round 1's result replaced by the user's (completion V2), re-sealed. The
    // later results are not replayed: this checks the closing step, not a played season.
    const final = autoDays.at(-1)!;
    const user = completions(saves[0]!).find((c) => c.fixtureId === setups[0]!.fixtureId)!;
    const tier3 = final.progress.tierCompletions[2].map((c) => (c.fixtureId === user.fixtureId ? user : c));
    const { stateSha256: _h, ...core } = final as Extract<TieredMatchDayState, { worldStateVersion: typeof PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION }>;
    void _h;
    const forged = sealTieredMatchDayState({ ...core, progress: { ...core.progress, tierCompletions: [core.progress.tierCompletions[0], core.progress.tierCompletions[1], tier3] } } as never) as TieredMatchDayState;
    const closed = closeTieredWorldSeason({ state: forged, nationPack });
    expect(closed.completedRecord.completedSeasonVersion).toBe(COMPLETED_TIERED_SEASON_RECORD_V2_VERSION);
    const v2 = closed.completedRecord.tiers.flatMap((t) => t.completedMatches).filter((c) => c.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION);
    expect(v2.map((c) => [c.fixtureId, c.source])).toEqual([[user.fixtureId, "USER_MATCH"]]);
    expect(closed.completedRecord.finalSeasonStateSha256).not.toBe(autoClosed.completedRecord.finalSeasonStateSha256);
    expect(closed.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION);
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
    // The V9 opening is the V8 opening with a new version id.
    const body = (state: { worldStateVersion: string; stateSha256: string }) => { const { worldStateVersion: _v, stateSha256: _h, ...rest } = state; void _v; void _h; return canonicalJson(rest); };
    expect(body(initial.state)).toBe(body(v8.state));
    const source = await newRepo("v8", v8.state, [v8.seasonPack]);
    const v9 = await source.exportPortableV9Streamed("v8", EXPORTED_AT);
    const imported = new TieredWorldRepository(new MemoryTieredWorldStore());
    await imported.importPortableStreamed(v9, { saveId: "v8", title: "Stage 4C", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson((await imported.load("v8"))!.state)).toBe(canonicalJson(v8.state));
    const first = await playDay(imported, "v8", 3_000, new Map());
    expect(first.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION);
    expect(completions(first.state).every((c) => c.source === "OFFSCREEN" && c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V1")).toBe(true);
    // The V8 match day is the V9 career's auto match day: the same progress.
    expect(canonicalJson(first.state.progress)).toBe(canonicalJson({ ...autoDays[0]!.progress, progressVersion: first.state.progress.progressVersion }));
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
    expect(canonicalJson(second.state.progress)).toBe(canonicalJson({ ...autoDays[1]!.progress, progressVersion: second.state.progress.progressVersion }));
  }, 300_000);
});
