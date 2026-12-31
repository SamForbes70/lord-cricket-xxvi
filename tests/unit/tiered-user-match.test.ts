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
 *    Round 2's order, keeper and captain are the player's own (docs/pavilion/step5/TIER_BATTING_ORDER_STAGE1.md), so
 *    the export, import and repeat checks cover them; round 1 accepts the suggestion and keeps its hashes.
 * 4. The eleven the user may pick, and the user matches refused.
 * 5. Saves of the stage 4A format (world state V8 openings and match days, export V9) still load and play on, on
 *    their own version and with every match on auto, giving the same match days as the V9 career.
 * 6. Stage 5E (docs/pavilion/step5/STAGE5E_SAVE_SIZE.md, owner decision 43): a world state V10 career plays as the V9
 *    career (the same match days, the pinned season 1, the same record and next opening) and is stored smaller: a
 *    match day stores only its progress, the opening is stored once a season and finished seasons' retired players
 *    and economy ledger entries are history rows. Round trips, damaged rows, the opening row's clean-up and export
 *    V11 are checked here, from the V9 season's own match days, so no second season is played.
 * 7. Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md, owner items 58 to 65): a world state V11
 *    career closes the same season with scouting: fees as cash ledger entries V2 at the levels the rules give,
 *    knowledge carried forward (nested ranges holding the true value), export V12 and import, and no true rating of
 *    another club's player leaving the match worker or the replay inspector. Again from the V9 season's match days.
 * 8. Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md, owner decision 78): a V11 career upgraded to V12 at a
 *    season opening keeps every field but the versions, the same save upgraded twice gives the same state, the
 *    upgraded season 2 opening (finished seasons, no auction yet) is stored, loaded, exported as V13 and imported
 *    byte-stable, and a career upgraded at season 1's opening holds its first auction when that season closes.
 *
 * Each match day awaits a real timer, so the worker's event loop turns (tests/unit/event-loop-turns.ts). About 210 s
 * on a Linux container, most of it the one season.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type StagedRosterPack, type T20TeamSelection } from "@lcxxvi/contracts";
import {
  COMPLETED_TIERED_SEASON_RECORD_V2_VERSION, PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION,
  PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION,
  TIER_MATCH_COMPLETION_V2_VERSION, type T20TierMatchCompletion, type TieredMatchDayState,
  PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V10_VERSION,
  PersistentWorldStateV10MatchDayStoredSchema, TIERED_SEASON_HISTORY_ROW_SCOPE, TIERED_STORED_OPENING_ROW_SCOPE, TieredOpeningCheckpointSchema,
  TieredSeasonHistorySchema, TieredStoredOpeningSchema, type PersistentWorldStateV10,
  CLUB_CASH_LEDGER_ENTRY_V2_VERSION, PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION, TieredScoutingStateV1Schema, type PersistentWorldStateV11,
  CLUB_CASH_STATE_V3_VERSION, PERSISTENT_WORLD_PORTABLE_V13_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V12_VERSION, SQUAD_ECONOMY_STATE_V4_VERSION, type PersistentWorldStateV12,
  type TieredAuctionDecision,
} from "@lcxxvi/contracts/tiered";
import { TIERED_SCOUTING_CONFIG_V1 } from "@lcxxvi/data/tiered";
import { CAREER_MATCH_EVENTS_GZIP_SCOPE, makeZip, parseZip } from "@lcxxvi/persistence";
import {
  MemoryTieredWorldStore, tieredSaveOpening, TIERED_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9, TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10, TieredWorldRepository,
  type TieredCareerSaveState, type TieredMatchEventArchive, type TieredProjectionRow,
} from "@lcxxvi/persistence/tiered";
import { copyRecoveredSave, exportPortableCurrentStreamed, exportPortableV10Streamed, exportPortableV11Streamed, exportPortableV12Streamed, exportPortableV9Streamed, importPortableStreamed, portableArchiveVersion, readPortableV10Prepared, readPortableV11Prepared, readPortableV9Prepared } from "@lcxxvi/persistence/tiered-portable";
import { createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, replayCompletedLifecycleMatchEventArchive, type T20Session } from "@lcxxvi/simulation";
import { inspectDelivery } from "@lcxxvi/simulation/inspector";
import {
  closeTieredWorldSeason, createNewTieredWorldState,
  playTieredWorldToNextMatchDayAsync, prepareTieredUserMatch, sealTieredMatchDayState, sealTieredMatchDayStateV10, tieredSaveAllowsUserMatches, tieredUserMatchFixtureId, tierUserXiPolicyId, verifyTieredWorldBytes,
  type TieredUserMatchSetup, type TieredWorldSeasonAdvance,
  SCOUTED_RATINGS, computerScoutingLevel, knowledgeOf, livePlayersOf, rangesOfEntry, sealTieredMatchDayStateV11, trueScoutedRatings, userScoutingLevel,
  validateTieredScoutingState, type RatingRange,
  migrateTieredWorldStateV11ToV12, previewTieredAuction, sealTieredMatchDayStateV12,
} from "@lcxxvi/simulation/tiered";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import { hideInspectionRatings } from "../../apps/web/src/match/scouted-inspection.js";
import { explainTieredDelivery } from "../../apps/web/src/tiered/tiered-explainer.js";
import { scoutMatchReply, tieredHiddenPlayerIds } from "../../apps/web/src/match/scouted-match-view.js";
import { CAREER_LAUNCH_V6_TIERED } from "../../apps/web/src/match/protocol.js";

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
/** Round 2, the player's own order (items 230 to 234): both specialist keepers play, a bowler opens, the other keeper keeps and a batter captains. */
const OWN_ORDER = ["p337", "p323", "p321", "p335", "p322", "p333", "p330", "p329", "p326", "p325", "p324"];
const OWN_ROLES = { captainId: "p335", keeperId: "p322" };
/**
 * Round 1's setup with an eleven in the suggested order, and the finished season state holding its completion, as they
 * were at `main` `4a6099e`, before a player could set the order: accepting the suggestion changes no hash.
 */
const SUGGESTED_SETUP_SHA256 = "160285e64c4d78d4331184e907424d2d9adbabb0acf3836dbe486ff518dc8a30";
const SUGGESTED_SEASON_SHA256 = "758e9b8e2207892f1d68d62f49850e11c0b9341210d0743876b2fdeae6335c47";
const ROUND_5_CALLED_UP = ["p321", "p323", "p324", "p328", "p336"];

/** The user's match on the match screen, played to the end by the fixture autopilot, as it leaves the screen (JSON). */
function playUserSession(setup: TieredUserMatchSetup, selections: readonly [T20TeamSelection, T20TeamSelection] = setup.selections): unknown {
  let session = createRosterT20Session(setup.rosterPack, {
    gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20", selection: { groundId: setup.groundId, teams: selections },
  }, { modelId: setup.modelId, modelHash: setup.modelHash } as never);
  while (session.core.phase !== "COMPLETE") session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as never)).session;
  return JSON.parse(JSON.stringify(session));
}

const sha = (value: unknown) => createHash("sha256").update(canonicalJson(value)).digest("hex");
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
/** The archives and roster packs those match days kept (stage 5E stores the same season as world state V10). */
const autoArchives: TieredMatchEventArchive[] = [];
const autoPacks: StagedRosterPack[] = [];
let autoClosed: TieredWorldSeasonAdvance;

beforeAll(async () => {
  initial = createNewTieredWorldState({ ...CAREER, userMatches: true });
  let state: TieredCareerSaveState = initial.state;
  for (;;) {
    const step: { state: TieredMatchDayState; seasonFinished: boolean; archives: readonly TieredMatchEventArchive[]; rosterPacks: readonly StagedRosterPack[] } = await playTieredWorldToNextMatchDayAsync({ state, nationPack }, async () => { await turn(); });
    autoDays.push(step.state);
    autoArchives.push(...step.archives);
    autoPacks.push(...step.rosterPacks);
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
    expect(autoClosed.completedRecord.tiers.flatMap((t) => t.completedMatches as readonly T20TierMatchCompletion[]).every((c) => c.completionVersion !== TIER_MATCH_COMPLETION_V2_VERSION && c.source === "OFFSCREEN")).toBe(true);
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
    const picks: Record<string, readonly string[] | undefined> = { r01: CHANGED_XI, r02: OWN_ORDER, r05: ROUND_5_XI };
    for (let now = 2_000; saves.length < 5; now += 1) {
      const loaded = (await repo.load(SAVE_ID))!;
      const fixtureId = tieredUserMatchFixtureId(loaded.state);
      const round = fixtureId?.match(/-(r\d\d)-/)?.[1];
      if (round !== undefined && round in picks) {
        const playerIds = picks[round];
        const setup = prepareTieredUserMatch({ state: loaded.state, nationPack, ...(playerIds ? { playerIds } : {}), ...(round === "r02" ? { order: OWN_ROLES } : {}) })!;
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
        exported = await exportPortableV10Streamed(repo, SAVE_ID, EXPORTED_AT);
        exportedRevision = step.state.revision;
      }
    }
  }, 600_000);

  it("picks the user's eleven: the players picked, ordered by the policy, and the other side's policy eleven", () => {
    expect(setups.map((s) => s.fixtureId.slice(-7))).toEqual(["r01-m01", "r02-m01", "r05-m01"]);
    const [r01, r02, r05] = setups as [TieredUserMatchSetup, TieredUserMatchSetup, TieredUserMatchSetup];
    expect([...r01.selections[userIndex(r01)]!.playerIds].sort()).toEqual([...CHANGED_XI].sort());
    expect(r01.selections[userIndex(r01)]!.keeperId).toBe("p322");
    expect(r02.selections[userIndex(r02)]).toEqual({ teamId: CAREER.controlledTeamId, playerIds: OWN_ORDER, ...OWN_ROLES });
    expect([...r05.unavailableIds].sort()).toEqual(ROUND_5_CALLED_UP);
    expect([...r05.selections[userIndex(r05)]!.playerIds].sort()).toEqual([...ROUND_5_XI].sort());
    expect(r05.suggested.playerIds.some((id) => ROUND_5_CALLED_UP.includes(id))).toBe(false);
    // The other side's eleven is the policy's, as on auto.
    expect(canonicalJson(r01.selections[1 - userIndex(r01)])).toBe(canonicalJson(prepareTieredUserMatch({ state: initial.state, nationPack })!.selections[1 - userIndex(r01)]));
  });

  it("applies the same save and match to the same state", () => {
    expect(again).toBe(saves[0]!.stateSha256);
  });

  it("keeps the hashes of a match played with the suggested order, and plays and stores the player's own", () => {
    expect(sha(setups[0]!)).toBe(SUGGESTED_SETUP_SHA256);
    // Sending the suggestion as an order gives the same setup, byte for byte.
    const mine = setups[0]!.selections[userIndex(setups[0]!)]!;
    const sent = prepareTieredUserMatch({ state: initial.state, nationPack, playerIds: mine.playerIds, order: mine })!;
    expect(JSON.stringify(sent)).toBe(JSON.stringify(setups[0]));
    const played = completions(saves[1]!).find((c) => c.fixtureId === setups[1]!.fixtureId) as T20TierMatchCompletion;
    expect(played.selectedTeams[userIndex(setups[1]!)]).toEqual({ teamId: CAREER.controlledTeamId, playerIds: OWN_ORDER, ...OWN_ROLES });
  });

  it("completes the user's three fixtures as USER_MATCH and leaves every other match as it was", () => {
    const last = saves.at(-1)!;
    expect(last.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION);
    const all = completions(last);
    expect(all).toHaveLength(60);
    const user = all.filter((c) => c.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION);
    expect(user.map((c) => c.fixtureId)).toEqual(setups.map((s) => s.fixtureId));
    expect(user.every((c) => c.source === "USER_MATCH" && "tierId" in c && c.tierId === "tier-3")).toBe(true);
    expect((all as readonly T20TierMatchCompletion[]).filter((c) => c.completionVersion !== TIER_MATCH_COMPLETION_V2_VERSION).every((c) => c.source === "OFFSCREEN")).toBe(true);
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
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const m = JSON.parse(new TextDecoder().decode(parseZip(exported, BIG, BIG).get("manifest.json")!)) as { summary: { title: string; updatedAt: string } };
    const imported = await importPortableStreamed(fresh, exported, { saveId: SAVE_ID, title: m.summary.title, ownerId: OWNER, now: 5_000, updatedAt: m.summary.updatedAt });
    expect(imported.summary.revision).toBe(exportedRevision);
    expect(strip(await exportPortableV10Streamed(fresh, SAVE_ID, EXPORTED_AT))).toEqual(strip(exported));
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
      await expect(importPortableStreamed(new TieredWorldRepository(target), bytes, { saveId: "x", title: "x", ownerId: OWNER, now: 1, updatedAt: "2028-03-01T00:00:00.000Z" })).rejects.toThrow(error);
      expect(canonicalJson(target.sizeReport("x"))).toBe("{}");
    }
    // A V10 file is not a V9 file.
    await expect(readPortableV9Prepared(exported)).rejects.toThrow(/IMPORT_ARCHIVE_VERSION/);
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
    const v2 = closed.completedRecord.tiers.flatMap((t) => t.completedMatches as readonly T20TierMatchCompletion[]).filter((c) => c.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION);
    expect(v2.map((c) => [c.fixtureId, c.source])).toEqual([[user.fixtureId, "USER_MATCH"]]);
    expect(closed.completedRecord.finalSeasonStateSha256).not.toBe(autoClosed.completedRecord.finalSeasonStateSha256);
    expect(closed.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION);
    expect(closed.completedRecord.finalSeasonStateSha256).toBe(SUGGESTED_SEASON_SHA256);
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

  it("refuses an order whose keeper is not a wicketkeeper or whose captain is not in the eleven", () => {
    const pick = (playerIds: readonly string[], order: { captainId: string; keeperId: string }) => () => prepareTieredUserMatch({ state: initial.state, nationPack, playerIds, order });
    expect(pick(OWN_ORDER, OWN_ROLES)()!.selections[0]).toEqual({ teamId: "team-17", playerIds: OWN_ORDER, ...OWN_ROLES });
    expect(pick(OWN_ORDER, { ...OWN_ROLES, keeperId: "p323" })).toThrow(/TIERED_MATCH_USER_XI_ORDER_KEEPER/);
    expect(pick(CHANGED_XI, { captainId: "p322", keeperId: "p321" })).toThrow(/TIERED_MATCH_USER_XI_ORDER_KEEPER/);
    expect(pick(OWN_ORDER, { ...OWN_ROLES, captainId: "p340" })).toThrow(/TIERED_MATCH_USER_XI_ORDER_CAPTAIN/);
    expect(pick([...OWN_ORDER.slice(1), "p323"], OWN_ROLES)).toThrow(/TIERED_MATCH_USER_XI_NOT_ELEVEN/);
  });

  it("labels an accepted order as before and a changed one with its own policy", () => {
    expect(tierUserXiPolicyId(true, false)).toBe("LC_TIER_USER_XI_V1");
    expect(tierUserXiPolicyId(true, true)).toBe("LC_TIER_USER_XI_V2");
    expect(tierUserXiPolicyId(false, false)).toBe("LC_TIER_USER_ORDER_V1");
    expect(tierUserXiPolicyId(false, true)).toBe("LC_TIER_USER_ORDER_V1");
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
    const v9 = await exportPortableV9Streamed(source, "v8", EXPORTED_AT);
    const imported = new TieredWorldRepository(new MemoryTieredWorldStore());
    await importPortableStreamed(imported, v9, { saveId: "v8", title: "Stage 4C", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson((await imported.load("v8"))!.state)).toBe(canonicalJson(v8.state));
    const first = await playDay(imported, "v8", 3_000, new Map());
    expect(first.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION);
    expect((completions(first.state) as readonly T20TierMatchCompletion[]).every((c) => c.source === "OFFSCREEN" && c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V1")).toBe(true);
    // The V8 match day is the V9 career's auto match day: the same progress.
    expect(canonicalJson(first.state.progress)).toBe(canonicalJson({ ...autoDays[0]!.progress, progressVersion: first.state.progress.progressVersion }));
    // A user match on a stage 4A save is refused.
    const v9Setup = prepareTieredUserMatch({ state: initial.state, nationPack })!;
    await expect(playTieredWorldToNextMatchDayAsync({ state: first.state, nationPack, userMatch: { fixtureId: v9Setup.fixtureId, session: {} } }, async () => undefined)).rejects.toThrow(/USER_MATCHES_NOT_IN_THIS_SAVE/);
    // The V8 match-day save exports as V10, imports byte-stable and plays on as V8.
    const v10 = await exportPortableV10Streamed(imported, "v8", EXPORTED_AT);
    const again = new TieredWorldRepository(new MemoryTieredWorldStore());
    await importPortableStreamed(again, v10, { saveId: "v8", title: "Stage 4C", ownerId: OWNER, now: 4_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(strip(await exportPortableV10Streamed(again, "v8", EXPORTED_AT))).toEqual(strip(v10));
    const second = await playDay(again, "v8", 5_000, new Map());
    expect(second.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION);
    expect(canonicalJson(second.state.progress)).toBe(canonicalJson({ ...autoDays[1]!.progress, progressVersion: second.state.progress.progressVersion }));
  }, 300_000);
});

describe("world state V10: the same game, stored smaller (stage 5E)", () => {
  const SAVE_ID = "tiered-v10";
  /** A state without its version id and hash: V10 holds V9's fields. */
  const body = (state: { worldStateVersion: string; stateSha256: string }) => { const { worldStateVersion: _v, stateSha256: _h, ...rest } = state; void _v; void _h; return canonicalJson(rest); };
  const rows = (store: MemoryTieredWorldStore, scope: string) => store.sizeReport(SAVE_ID)[scope]?.rows ?? 0;
  const newest = (store: MemoryTieredWorldStore) => store.readOnly(["games", "snapshots"], async (tx) => {
    const game = (await tx.get("games", SAVE_ID)) as { checkpointGeneration: number };
    return ((await tx.get("snapshots", [SAVE_ID, game.checkpointGeneration])) as { payload: string; generation: number }).payload;
  });
  const commit = (repo: TieredWorldRepository, state: TieredCareerSaveState, expectedRevision: number | null, extra: Partial<Parameters<TieredWorldRepository["commit"]>[0]> = {}) =>
    repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "Stage 5E", expectedRevision, state, ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z", ...extra });
  let v10: ReturnType<typeof createNewTieredWorldState>;
  let v10Days: TieredMatchDayState[];
  let v10Closed: TieredWorldSeasonAdvance;
  let store: MemoryTieredWorldStore;
  let repo: TieredWorldRepository;

  beforeAll(() => {
    v10 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V10_VERSION });
    // The V9 season's match days as V10 saves: the same progress beside the V10 opening.
    v10Days = autoDays.map((d) => sealTieredMatchDayStateV10({ opening: v10.state as PersistentWorldStateV10, progress: d.progress as never, revision: d.revision }));
    v10Closed = closeTieredWorldSeason({ state: v10Days.at(-1)!, nationPack });
  }, 300_000);

  it("starts as the V9 career with a new version id and closes season 1 on the pinned hash, record and next opening", () => {
    expect(v10.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V10_VERSION);
    expect(tieredSaveAllowsUserMatches(v10.state)).toBe(true);
    expect(body(v10.state)).toBe(body(initial.state));
    expect(v10Closed.careerSeason.careerSeasonSha256).toBe(SEASON_1_CAREER_SHA256);
    expect(canonicalJson(v10Closed.completedRecord)).toBe(canonicalJson(autoClosed.completedRecord));
    expect(canonicalJson(v10Closed.digestSet)).toBe(canonicalJson(autoClosed.digestSet));
    expect(v10Closed.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V10_VERSION);
    expect(body(v10Closed.state)).toBe(body(autoClosed.state));
  });

  it("plays match days from the store as the V9 career plays them, each stored as its progress and the opening's hash", async () => {
    const days = new TieredWorldRepository(new MemoryTieredWorldStore());
    const daysStore = days.store as MemoryTieredWorldStore;
    expect(await days.acquireLease(SAVE_ID, OWNER, 1_000)).toBe(true);
    await commit(days, v10.state, null, { rosterPacks: [v10.seasonPack] });
    expect(TieredOpeningCheckpointSchema.parse(JSON.parse(await newest(daysStore))).openingStateSha256).toBe(v10.state.stateSha256);
    for (let i = 0; i < 2; i += 1) {
      const step = await playDay(days, SAVE_ID, 2_000 + i, new Map());
      expect(step.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION);
      expect(canonicalJson(step.state.progress)).toBe(canonicalJson(autoDays[i]!.progress));
      expect(step.state.stateSha256).toBe(v10Days[i]!.stateSha256);
      const stored = await newest(daysStore);
      expect(Object.keys(PersistentWorldStateV10MatchDayStoredSchema.parse(JSON.parse(stored)))).not.toContain("opening");
      expect(stored.length * 3).toBeLessThan(canonicalJson(autoDays[i]).length);
    }
    expect(rows(daysStore, TIERED_STORED_OPENING_ROW_SCOPE)).toBe(1);
    expect(rows(daysStore, TIERED_SEASON_HISTORY_ROW_SCOPE)).toBe(0);
  }, 300_000);

  it("stores the next opening once, season 1's history as a row, loads it whole and plays on as the V9 career", async () => {
    store = new MemoryTieredWorldStore();
    repo = new TieredWorldRepository(store);
    expect(await repo.acquireLease(SAVE_ID, OWNER, 1_000)).toBe(true);
    await commit(repo, v10.state, null, { rosterPacks: [v10.seasonPack] });
    const last = v10Days.at(-1)!;
    await commit(repo, last, v10.state.revision, { archives: autoArchives, rosterPacks: autoPacks });
    await commit(repo, v10Closed.state, last.revision, { completedRecords: [v10Closed.completedRecord], digestSets: [v10Closed.digestSet] });
    const loaded = (await repo.load(SAVE_ID))!;
    expect(loaded.recovered).toBe(false);
    expect(canonicalJson(loaded.state)).toBe(canonicalJson(v10Closed.state));
    // Season 1's retired players and ledger entries are its history row; the stored opening keeps season 2's entries only.
    const opening = v10Closed.state as PersistentWorldStateV10;
    const historyRow = (await repo.listRows(SAVE_ID, TIERED_SEASON_HISTORY_ROW_SCOPE))[0]!;
    const history = TieredSeasonHistorySchema.parse(JSON.parse(historyRow.payload));
    expect(history.seasonId).toBe(opening.completedSeasons[0]!.seasonId);
    expect(canonicalJson(history.retiredPlayers)).toBe(canonicalJson(opening.lifecycle.retiredPlayers));
    expect(canonicalJson(history.economyLedger)).toBe(canonicalJson(opening.economy.ledger.filter((e) => e.seasonNumber === 1)));
    const storedOpening = TieredStoredOpeningSchema.parse(JSON.parse((await repo.listRows(SAVE_ID, TIERED_STORED_OPENING_ROW_SCOPE)).find((r) => r.key === opening.stateSha256)!.payload));
    expect(storedOpening.state.economy.ledger.every((e) => e.seasonNumber === 2)).toBe(true);
    expect("retiredPlayers" in storedOpening.state.lifecycle).toBe(false);
    expect(storedOpening.seasonHistory.map((e) => e.historySha256)).toEqual([historyRow.sha256]);
    // Season 2's first match day from the store, as the V9 career plays it in memory; then one more.
    const day1 = await playDay(repo, SAVE_ID, 3_000, new Map());
    const v9 = await playTieredWorldToNextMatchDayAsync({ state: autoClosed.state, nationPack }, async () => { await turn(); });
    expect(canonicalJson(day1.state.progress)).toBe(canonicalJson(v9.state.progress));
    await playDay(repo, SAVE_ID, 3_001, new Map());
    // The ring now names only season 2's opening, so season 1's opening row is gone; the history row stays.
    expect(rows(store, TIERED_STORED_OPENING_ROW_SCOPE)).toBe(1);
    expect(rows(store, TIERED_SEASON_HISTORY_ROW_SCOPE)).toBe(1);
  }, 300_000);

  it("exports a V10 career as V11, imports it byte-stable, and keeps export V10 for V8 and V9", async () => {
    const v11 = await exportPortableCurrentStreamed(repo, SAVE_ID, EXPORTED_AT);
    expect(strip(v11).manifest.archiveVersion).toBe(PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION);
    expect(strip(v11).manifest.stateVersion).toBe(PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION);
    await expect(exportPortableV10Streamed(repo, SAVE_ID, EXPORTED_AT)).rejects.toThrow(TIERED_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9);
    await expect(readPortableV10Prepared(v11)).rejects.toThrow(/IMPORT_ARCHIVE_VERSION/);
    const imported = new TieredWorldRepository(new MemoryTieredWorldStore());
    await importPortableStreamed(imported, v11, { saveId: SAVE_ID, title: "Stage 5E", ownerId: OWNER, now: 4_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson((await imported.load(SAVE_ID))!.state)).toBe(canonicalJson((await repo.load(SAVE_ID))!.state));
    // The same file apart from the summary's kind, title and time (the import's own).
    const unsaved = (bytes: Uint8Array) => { const x = strip(bytes); return { ...x, manifest: { ...x.manifest, summary: { ...x.manifest.summary, title: null, updatedAt: null } } }; };
    expect(unsaved(await exportPortableV11Streamed(imported, SAVE_ID, EXPORTED_AT))).toEqual(unsaved(v11));
    const v9 = await newRepo("v9", initial.state, [initial.seasonPack]);
    await expect(exportPortableV11Streamed(v9, "v9", EXPORTED_AT)).rejects.toThrow(TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10);
    expect(strip(await exportPortableCurrentStreamed(v9, "v9", EXPORTED_AT)).manifest.archiveVersion).toBe(PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION);
  }, 300_000);

  it("imports from the file itself as from its bytes, storing rows as it reads them, and leaves nothing when refused (stage 5F)", async () => {
    const v11 = await exportPortableCurrentStreamed(repo, SAVE_ID, EXPORTED_AT);
    const input = { saveId: SAVE_ID, title: "Stage 5F", ownerId: OWNER, now: 4_000, updatedAt: "2027-03-01T00:00:00.000Z" };
    /** Every row a store holds for a save, apart from the writer lease. */
    const contents = async (s: MemoryTieredWorldStore, saveId = SAVE_ID) => {
      const data = (s as unknown as { data: Record<string, Map<string, { saveId?: string }>> }).data;
      return (["games", "snapshots", "projections"] as const).map((name) =>
        [...data[name]!].filter(([, v]) => v.saveId === saveId).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    };
    const same = async (s: MemoryTieredWorldStore) => canonicalJson(JSON.parse(JSON.stringify(await contents(s))));
    // Stage 5E's way: the file read whole, then one commit with every row.
    const read = await readPortableV11Prepared(v11);
    const before = new MemoryTieredWorldStore();
    const beforeRepo = new TieredWorldRepository(before);
    expect(await beforeRepo.acquireLease(SAVE_ID, OWNER, 4_000)).toBe(true);
    await beforeRepo.commit({
      ...input, kind: "IMPORTED", expectedRevision: null, state: read.state, completedRecords: read.records, digestSets: read.digestSets,
      preparedArchives: read.preparedArchives, rosterPacks: read.rosterPacks,
    });
    const expected = await same(before);
    expect(rows(before, CAREER_MATCH_EVENTS_GZIP_SCOPE)).toBeGreaterThan(10);
    // Stage 5F: the same rows, from the bytes and from the file itself.
    const fromBytes = new MemoryTieredWorldStore();
    const fromFile = new MemoryTieredWorldStore();
    const a = await importPortableStreamed(new TieredWorldRepository(fromBytes), v11, input);
    const b = await importPortableStreamed(new TieredWorldRepository(fromFile), new Blob([v11 as BlobPart]), input);
    expect(canonicalJson(a.state)).toBe(canonicalJson((await repo.load(SAVE_ID))!.state));
    expect(b.summary).toEqual(a.summary);
    expect(await same(fromBytes)).toBe(expected);
    expect(await same(fromFile)).toBe(expected);
    expect(canonicalJson((await new TieredWorldRepository(fromFile).load(SAVE_ID))!.state)).toBe(canonicalJson(b.state));
    // A save already at the id is refused and left exactly as it was.
    await expect(importPortableStreamed(new TieredWorldRepository(fromBytes), new Blob([v11 as BlobPart]), { ...input, now: 5_000 })).rejects.toThrow(/SAVE_ALREADY_EXISTS/);
    expect(await same(fromBytes)).toBe(expected);
    // A commit refused after every row was stored (another writer holds the lease): the rows are taken out again.
    const target = new MemoryTieredWorldStore();
    const readWrite = target.readWrite.bind(target);
    let writes = 0;
    target.readWrite = (stores, run) => { writes += 1; return readWrite(stores, run); };
    const targetRepo = new TieredWorldRepository(target);
    expect(await targetRepo.acquireLease("x", "owner-b", 4_000)).toBe(true);
    await expect(importPortableStreamed(targetRepo, new Blob([v11 as BlobPart]), { ...input, saveId: "x" })).rejects.toThrow(/IMPORT_LEASE/);
    expect(writes).toBeGreaterThan(2);
    expect(canonicalJson(target.sizeReport("x"))).toBe("{}");
    // Archives out of order are refused as before, leaving nothing.
    const zip = parseZip(v11, BIG, BIG);
    const lines = gunzipSync(zip.get("match-events.ndjson.gz")!).toString("utf8").slice(0, -1).split("\n");
    [lines[0], lines[1]] = [lines[1]!, lines[0]!];
    const events = Buffer.from(`${lines.join("\n")}\n`, "utf8");
    const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
    manifest.files["match-events.ndjson"] = { bytes: events.byteLength, sha256: createHash("sha256").update(events).digest("hex") };
    const files = new Map(zip);
    files.set("manifest.json", new TextEncoder().encode(canonicalJson(manifest)));
    files.set("match-events.ndjson.gz", new Uint8Array(gzipSync(events)));
    const swapped = makeZip([...files].map(([name, data]) => ({ name, data })));
    const refused = new MemoryTieredWorldStore();
    await expect(importPortableStreamed(new TieredWorldRepository(refused), new Blob([swapped as BlobPart]), { ...input, saveId: "x" })).rejects.toThrow(/IMPORT_ARCHIVE_ORDER/);
    expect(canonicalJson(refused.sizeReport("x"))).toBe("{}");
  }, 300_000);

  it("checks the line files and the entry hashes as the whole-text reader did, while streaming them (stage 7C)", async () => {
    const file = await exportPortableCurrentStreamed(repo, SAVE_ID, EXPORTED_AT);
    const input = { saveId: "x", title: "Stage 7C", ownerId: OWNER, now: 4_000, updatedAt: "2027-03-01T00:00:00.000Z" };
    const zip = parseZip(file, BIG, BIG);
    const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!)) as { files: Record<string, { bytes: number; sha256: string }> };
    const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
    /** The file with one entry's decompressed bytes replaced; the manifest gives their size and `hash` (by default theirs). */
    const withEntry = (name: string, bytes: Uint8Array, hash = sha(bytes)) => {
      const m = structuredClone(manifest);
      m.files[name] = { bytes: bytes.byteLength, sha256: hash };
      const files = new Map(zip);
      files.set("manifest.json", new TextEncoder().encode(canonicalJson(m)));
      files.set(`${name}.gz`, new Uint8Array(gzipSync(bytes)));
      return makeZip([...files].map(([n, data]) => ({ name: n, data })));
    };
    const entry = (name: string) => gunzipSync(zip.get(`${name}.gz`)!).toString("utf8");
    /** The refusal of the whole-text reader before stage 7C for an entry's text, or null when it took its lines. */
    const wholeText = (text: string) => {
      try {
        if (text.length === 0) return null;
        if (!text.endsWith("\n")) return "IMPORT_NDJSON_END";
        for (const l of text.slice(0, -1).split("\n")) { if (l.length === 0) return "IMPORT_BLANK_LINE"; JSON.parse(l); }
        return null;
      } catch (error) { return (error as Error).message; }
    };
    const refusal = async (bytes: Uint8Array) => {
      const target = new MemoryTieredWorldStore();
      const message = await importPortableStreamed(new TieredWorldRepository(target), new Blob([bytes as BlobPart]), input).then(() => null, (e: Error) => e.message);
      expect(canonicalJson(target.sizeReport("x"))).toBe("{}");
      return message;
    };
    const records = entry("completed-seasons.ndjson");
    const packs = entry("lifecycle-roster-packs.ndjson");
    expect(records.length).toBeGreaterThan(0);
    const cases: [string, string][] = [
      ["completed-seasons.ndjson", `${records}{}`],
      ["completed-seasons.ndjson", `\n${records.slice(0, -1)}`],
      ["completed-seasons.ndjson", `${records}\n{bad\n`],
      ["completed-seasons.ndjson", `${records}{bad\n\n`],
      ["completed-seasons.ndjson", `${records}\uFEFF{}\n`],
      ["completed-seasons.ndjson", `${records}{}\n`],
      ["lifecycle-roster-packs.ndjson", `${packs}\n`],
      ["lifecycle-roster-packs.ndjson", `${packs.slice(0, -1)}`],
    ];
    for (const [name, text] of cases) {
      const expected = wholeText(text) ?? "IMPORT_RECORD_COUNT";
      const message = await refusal(withEntry(name, new TextEncoder().encode(text)));
      expect(message).not.toBeNull();
      expect(message!.includes(expected)).toBe(true);
    }
    // A byte order mark before an entry is not part of its text, so the manifest hashes the text after it; such a file is
    // taken, with the same rows as the file without it.
    const plain = new MemoryTieredWorldStore();
    await importPortableStreamed(new TieredWorldRepository(plain), file, input);
    for (const name of ["game.json", "completed-seasons.ndjson"]) {
      const body = new TextEncoder().encode(entry(name));
      const marked = new MemoryTieredWorldStore();
      await importPortableStreamed(new TieredWorldRepository(marked), withEntry(name, new Uint8Array([0xef, 0xbb, 0xbf, ...body]), sha(body)), input);
      expect(canonicalJson(marked.sizeReport("x"))).toBe(canonicalJson(plain.sizeReport("x")));
    }
    // Bytes that are not UTF-8 are refused by the decoder, as before; with the wrong size, by the hash check.
    const broken = new Uint8Array([...new TextEncoder().encode(records), 0xff]);
    const decoderMessage = (() => { try { new TextDecoder("utf-8", { fatal: true }).decode(broken); return null; } catch (e) { return (e as Error).message; } })();
    expect(decoderMessage).not.toBeNull();
    expect(await refusal(withEntry("completed-seasons.ndjson", broken))).toBe(decoderMessage);
    const m = structuredClone(manifest);
    m.files["completed-seasons.ndjson"] = { bytes: broken.byteLength + 1, sha256: sha(broken) };
    const files = new Map(zip);
    files.set("manifest.json", new TextEncoder().encode(canonicalJson(m)));
    files.set("completed-seasons.ndjson.gz", new Uint8Array(gzipSync(broken)));
    expect(await refusal(makeZip([...files].map(([n, data]) => ({ name: n, data }))))).toMatch(/IMPORT_FILE_HASH:completed-seasons.ndjson/);
  }, 300_000);

  it("recovers from a damaged checkpoint and refuses a damaged opening or history row", async () => {
    const generation = (await store.readOnly(["games"], (tx) => tx.get("games", SAVE_ID)) as { checkpointGeneration: number }).checkpointGeneration;
    store.tamper("snapshots", [SAVE_ID, generation], (row) => ({ ...row, payload: `${row.payload as string} ` }));
    const recovered = (await repo.load(SAVE_ID))!;
    expect(recovered.recovered).toBe(true);
    expect(recovered.corruptedGenerations).toEqual([generation]);
    // Continued in a new copy, with season 1's record, digests and kept matches. The original is only read.
    const original = () => canonicalJson(Object.values((store as unknown as { data: Record<string, Map<string, { saveId?: string }>> }).data).flatMap((m) => [...m.values()].filter((v) => v.saveId === SAVE_ID)));
    const before = original();
    const COPY_ID = "tiered-v10-copy";
    const batches: number[] = [];
    const readWrite = store.readWrite.bind(store);
    store.readWrite = (names, run) => readWrite(names, (tx) => { let bytes = 0; return run({ ...tx, put: (name, value) => { bytes += (value as { payload?: string }).payload?.length ?? 0; tx.put(name, value); } }).finally(() => batches.push(bytes)); });
    const copied = await copyRecoveredSave(repo, SAVE_ID, { saveId: COPY_ID, ownerId: OWNER, now: 4_000, updatedAt: EXPORTED_AT });
    store.readWrite = readWrite;
    expect(copied.summary).toMatchObject({ title: "Stage 4C (Recovered)", kind: "AUTO", completedSeasonCount: 1, revision: recovered.state.revision });
    expect(Math.max(...batches)).toBeLessThan(9 * 1024 * 1024);
    expect(canonicalJson((await repo.load(COPY_ID))!.state)).toBe(canonicalJson(recovered.state));
    expect(original()).toBe(before);
    // Its export holds every finished season, digest and kept match, and is checked as it is written.
    expect((await exportPortableCurrentStreamed(repo, COPY_ID, EXPORTED_AT)).byteLength).toBeGreaterThan(0);
    // A kept match of the finished season missing: refused, and nothing is stored under the new id.
    const keptId = tieredSaveOpening(recovered.state).seasonArchiveIndex[0]!.keptFixtureIds[0]!;
    const keptRow = (await store.readOnly(["projections"], (tx) => tx.get("projections", [SAVE_ID, CAREER_MATCH_EVENTS_GZIP_SCOPE, keptId])))!;
    store.tamper("projections", [SAVE_ID, CAREER_MATCH_EVENTS_GZIP_SCOPE, keptId], () => undefined);
    await expect(copyRecoveredSave(repo, SAVE_ID, { saveId: `${COPY_ID}-2`, ownerId: OWNER, now: 4_000, updatedAt: EXPORTED_AT })).rejects.toThrow(`RECOVERY_SOURCE_ROW:${keptId}`);
    expect(store.sizeReport(`${COPY_ID}-2`)).toEqual({});
    await store.readWrite(["projections"], async (tx) => tx.put("projections", keptRow));
    const damage = (scope: string) => (row: Record<string, unknown>) => {
      const r = row as TieredProjectionRow;
      return r.scope === scope ? { ...r, payload: r.payload.replace(/"seasonNumber":2/, '"seasonNumber":1') } : r;
    };
    const key = (scope: string) => store.readOnly(["projections"], (tx) => tx.projectionRows(SAVE_ID, scope)).then((r) => r[0]!.key);
    const openingKey = await key(TIERED_STORED_OPENING_ROW_SCOPE);
    const saved = (await store.readOnly(["projections"], (tx) => tx.get("projections", [SAVE_ID, TIERED_STORED_OPENING_ROW_SCOPE, openingKey]))) as TieredProjectionRow;
    store.tamper("projections", [SAVE_ID, TIERED_STORED_OPENING_ROW_SCOPE, openingKey], damage(TIERED_STORED_OPENING_ROW_SCOPE));
    await expect(repo.load(SAVE_ID)).rejects.toThrow(/SEASON_SAVE_CORRUPT_NO_VALID_CHECKPOINT/);
    store.tamper("projections", [SAVE_ID, TIERED_STORED_OPENING_ROW_SCOPE, openingKey], () => saved);
    expect((await repo.load(SAVE_ID))!.recovered).toBe(true);
    const historyKey = await key(TIERED_SEASON_HISTORY_ROW_SCOPE);
    store.tamper("projections", [SAVE_ID, TIERED_SEASON_HISTORY_ROW_SCOPE, historyKey], (row) => ({ ...row, payload: (row as TieredProjectionRow).payload.replace(/"seasonNumber":1,/, '"seasonNumber":1 ,') }));
    await expect(repo.load(SAVE_ID)).rejects.toThrow(/SEASON_SAVE_CORRUPT_NO_VALID_CHECKPOINT/);
  }, 300_000);
});

/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md): world state V11 plays its season as V10 and
 * V9 do (scouting changes only the rollover), so the V9 season's last match day is sealed beside a V11 opening and
 * closed, as stage 5E does for V10: no second season is played. The pure rules are in tests/unit/tiered-scouting.test.ts.
 */
describe("world state V11: scouted estimates (stage 7A)", () => {
  const CONFIG = TIERED_SCOUTING_CONFIG_V1;
  const inside = (inner: RatingRange, outer: RatingRange) => outer[0] <= inner[0] && inner[1] <= outer[1];
  const holds = (r: RatingRange, v: number) => r[0] <= v && v <= r[1];
  let initial: ReturnType<typeof createNewTieredWorldState>;
  let advance: TieredWorldSeasonAdvance;
  beforeAll(() => {
    initial = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V11_VERSION });
    const last = autoDays.at(-1)!;
    advance = closeTieredWorldSeason({
      state: sealTieredMatchDayStateV11({ opening: initial.state as PersistentWorldStateV11, progress: last.progress as never, revision: last.revision }), nationPack,
    });
  }, 300_000);

  it("charges each club's scouting fee as a V2 cash entry, at the level the 10% rule gives a computer club", () => {
    const s1 = initial.state as PersistentWorldStateV11;
    const s2 = advance.state as PersistentWorldStateV11;
    expect(s2.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V11_VERSION);
    expect(s2.currentSeasonNumber).toBe(2);
    expect(s1.scouting.clubs.every((c) => c.level === "BASIC" && c.basis === "CAREER_START")).toBe(true);
    const scouting = s2.scouting;
    expect(scouting.seasonNumber).toBe(2);
    const fees = s2.economy.cash.ledger.filter((e) => e.type === "SCOUTING_FEE");
    expect(fees.every((e) => e.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_V2_VERSION && e.seasonNumber === 2 && e.creditK === 0)).toBe(true);
    const balance = new Map(s2.economy.cash.balances.map((b) => [b.teamId, b.balanceK]));
    const levels: Record<string, number> = {};
    for (const club of scouting.clubs) {
      const charged = fees.filter((e) => e.teamId === club.teamId);
      expect(charged.reduce((t, e) => t + e.debitK, 0)).toBe(club.feeK);
      expect(charged.length).toBe(club.feeK > 0 ? 1 : 0);
      const cashBefore = balance.get(club.teamId)! + club.feeK;
      if (club.teamId === CAREER.controlledTeamId) {
        expect(club.basis).toBe("USER_SETTING");
        expect(club.level).toBe(userScoutingLevel(CONFIG, scouting.userLevelSetting, cashBefore));
      } else {
        expect(club.basis).toBe("COMPUTER_POLICY");
        expect(club.level).toBe(computerScoutingLevel(CONFIG, cashBefore));
      }
      levels[club.level] = (levels[club.level] ?? 0) + 1;
    }
    // Reported in the stage report: how many clubs bought each level for season 2.
    console.log(`stage 7A season 2 levels: ${JSON.stringify(levels)}; fees ${fees.length}, total ${fees.reduce((t, e) => t + e.debitK, 0)}k`);
    // The V1 entries are kept as they were: the season 1 ledger is a prefix of the season 2 one.
    const v1 = s1.economy.cash.ledger;
    expect(canonicalJson(s2.economy.cash.ledger.slice(0, v1.length).filter((e) => e.seasonNumber === 1))).toBe(canonicalJson(v1.filter((e) => e.seasonNumber === 1)));
  });

  it("carries each club's knowledge forward: matches seen added, ranges nested inside the last or fresh where the true value moved", () => {
    const s1 = initial.state as PersistentWorldStateV11;
    const s2 = advance.state as PersistentWorldStateV11;
    const players2 = livePlayersOf(s2.lifecycle, s2.economy);
    expect(validateTieredScoutingState(s2.scouting, {
      seasonNumber: 2, teamIds: s2.scouting.clubs.map((c) => c.teamId),
      seasonFeesK: new Map(s2.scouting.clubs.map((c) => [c.teamId, c.feeK])), players: players2,
    })).toEqual(s2.scouting);
    const byId2 = new Map(players2.map((p) => [p.playerId, p]));
    let nested = 0, fresh = 0, kept = 0, seenSome = 0;
    for (const club of s2.scouting.clubs) {
      const before = knowledgeOf(s1.scouting.clubs.find((c) => c.teamId === club.teamId)!);
      for (const entry of club.known) {
        const prev = before.get(entry[0]);
        if (!prev) continue;
        expect(entry[1]).toBeGreaterThanOrEqual(prev[1]);
        if (entry[1] > 0) seenSome += 1;
        const truth = trueScoutedRatings(byId2.get(entry[0])!);
        const now = rangesOfEntry(entry), then = rangesOfEntry(prev);
        for (const rating of SCOUTED_RATINGS) {
          if (holds(then[rating], truth[rating])) {
            expect(inside(now[rating], then[rating])).toBe(true);
            if (canonicalJson(now[rating]) === canonicalJson(then[rating])) kept += 1; else nested += 1;
          } else {
            fresh += 1;
          }
        }
      }
    }
    console.log(`stage 7A season 2 ranges: nested ${nested}, kept ${kept}, fresh (true value moved) ${fresh}; entries with matches seen ${seenSome}`);
    expect(nested).toBeGreaterThan(0);
    expect(seenSome).toBeGreaterThan(1_000);
    // Size of the scouting state in the save.
    console.log(`stage 7A scouting state: ${canonicalJson(s2.scouting).length} bytes canonical, ${s2.scouting.clubs[0]!.known.length} players a club`);
    expect(TieredScoutingStateV1Schema.parse(s2.scouting)).toEqual(s2.scouting);
  });

  it("exports V12 and imports it byte-stable; V11 export refuses a V11 career", async () => {
    // The season 1 opening (a mid-season V12 export and import in a fresh profile: tests/ui/tiered-career-stage4c.spec.ts).
    const repo = await newRepo("v11", initial.state, [initial.seasonPack]);
    const v12 = await exportPortableCurrentStreamed(repo, "v11", EXPORTED_AT);
    expect(strip(v12).manifest.archiveVersion).toBe(PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION);
    expect(strip(v12).manifest.stateVersion).toBe(PERSISTENT_WORLD_STATE_V11_VERSION);
    await expect(exportPortableV11Streamed(repo, "v11", EXPORTED_AT)).rejects.toThrow(TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10);
    await expect(readPortableV11Prepared(v12)).rejects.toThrow(/IMPORT_ARCHIVE_VERSION/);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, v12, { saveId: "v11", title: "Stage 4C", ownerId: OWNER, now: 3_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(imported.summary.stateSha256).toBe(initial.state.stateSha256);
    expect(canonicalJson((await fresh.load("v11"))!.state)).toBe(canonicalJson(initial.state));
    expect(strip(await exportPortableV12Streamed(fresh, "v11", EXPORTED_AT)).entries).toEqual(strip(v12).entries);
  }, 120_000);

  it("item 65: no true rating of another club's player leaves the match worker or the replay's inspector", () => {
    const archive = autoArchives.find((a) => "rosterPackSha256" in a)!;
    let session: T20Session | null = null;
    for (const pack of autoPacks) {
      try { session = replayCompletedLifecycleMatchEventArchive(archive, pack).session as T20Session; break; } catch { /* another pack */ }
    }
    expect(session).not.toBeNull();
    const teams = (session as unknown as { setup: { teams: { teamId: string; playerIds: string[] }[] } }).setup.teams;
    const [own, other] = teams as unknown as { teamId: string; playerIds: string[] }[];
    const fixture = { launchVersion: CAREER_LAUNCH_V6_TIERED, managedTeamId: own!.teamId, selections: [own, other] } as never;
    const hidden = tieredHiddenPlayerIds(fixture)!;
    expect([...hidden].sort()).toEqual([...other!.playerIds].sort());
    const RATING_KEYS = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin", "control", "movement", "variation", "effectiveMovementBp", "keeping"];
    const deliveries = session!.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.sequence);
    expect(deliveries.length).toBeGreaterThan(200);
    let explained = 0;
    for (const sequence of deliveries.filter((_, i) => i % 10 === 0)) {
      const raw = inspectDelivery(session!, sequence);
      const reply = scoutMatchReply({ type: "INSPECTION", deliveryInspection: raw } as never, fixture) as { deliveryInspection: ReturnType<typeof hideInspectionRatings> };
      const shown = reply.deliveryInspection;
      if (shown.status !== "VERIFIED") continue;
      const f = shown.factors as unknown as Record<string, Record<string, unknown>>;
      const leaks = [
        ...(hidden.has(String(f.batter!.playerId)) ? RATING_KEYS.filter((k) => k in f.batter!) : []),
        ...(hidden.has(String(f.bowler!.playerId)) ? RATING_KEYS.filter((k) => k in f.bowler! || k in f.conditions!) : []),
        ...(hidden.has(String(f.field!.keeperId)) ? RATING_KEYS.filter((k) => k in f.field!) : []),
      ];
      expect(leaks).toEqual([]);
      // Every ball has a player of the other club in it, so every inspection is flagged.
      expect(shown.hidden?.batter || shown.hidden?.bowler).toBe(true);
      // The chances and draws the engine used stay, and so does the own side's ratings.
      expect(canonicalJson((shown as { outcomes?: unknown }).outcomes)).toBe(canonicalJson((raw as { outcomes?: unknown }).outcomes));
      if (!hidden.has(String(f.batter!.playerId))) expect("defence" in f.batter!).toBe(true);
      // Owner item 67: the replay's on-demand explainer chunk gives the same stripped answer.
      if (explained < 3) {
        expect(canonicalJson(explainTieredDelivery(session!, sequence, (id) => hidden.has(id)))).toBe(canonicalJson(shown));
        explained += 1;
      }
    }
    expect(explained).toBe(3);
    // A view: the other club's batting ratings and styles go, the own side's stay; a finished match loses its session.
    const view = {
      candidates: [{ id: own!.playerIds[0], batting: { power: 1, rotation: 2, defence: 3 } }, { id: other!.playerIds[0], batting: { power: 4, rotation: 5, defence: 6 } }],
      playingStyles: { [own!.playerIds[0]!]: { batting: "A" }, [other!.playerIds[0]!]: { batting: "B" } },
    };
    const out = scoutMatchReply({ type: "STATE", view, careerResult: { completedSession: { x: 1 }, other: 2 } } as never, fixture) as unknown as {
      view: typeof view; careerResult: Record<string, unknown>;
    };
    expect(out.view.candidates[0]).toEqual(view.candidates[0]);
    expect("batting" in out.view.candidates[1]!).toBe(false);
    expect(Object.keys(out.view.playingStyles)).toEqual([own!.playerIds[0]]);
    expect(out.careerResult).toEqual({ other: 2 });
    // A match that is not a three-tier fixture passes unchanged.
    expect(scoutMatchReply({ type: "STATE", view } as never, null)).toEqual({ type: "STATE", view });
  });
});

/**
 * Plan step 6 (owner decision 78): the one-way upgrade of a world state V11 career to V12 (the pre-season auction), at a
 * season opening, when the user asks. Again from the V9 season's match days: the V11 season 2 opening (one finished
 * season, no auction yet) for the store and the export, and season 1's opening upgraded and closed with its auction.
 */
describe("world state V11 to V12: the pre-season auction added at a season opening (step 6)", () => {
  /** A state without its version ids, hashes and economy (the upgrade changes only those). */
  const body = (state: PersistentWorldStateV11 | PersistentWorldStateV12) => {
    const { worldStateVersion: _v, stateSha256: _h, economy: _e, ...rest } = state as PersistentWorldStateV12;
    void _v; void _h; void _e;
    const { lastAuction: _a, ...kept } = rest as typeof rest & { lastAuction?: unknown };
    void _a;
    return canonicalJson(kept);
  };
  const economyBody = (economy: PersistentWorldStateV11["economy"] | PersistentWorldStateV12["economy"]) => {
    const { economyVersion: _v, economySha256: _h, cash, ...rest } = economy;
    void _v; void _h;
    const { cashStateVersion: _c, ...cashRest } = cash;
    void _c;
    return canonicalJson({ ...rest, cash: cashRest });
  };
  let v11: ReturnType<typeof createNewTieredWorldState>;
  let v11Closed: TieredWorldSeasonAdvance;
  let v11Last: ReturnType<typeof sealTieredMatchDayStateV11>;
  beforeAll(() => {
    v11 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V11_VERSION });
    const last = autoDays.at(-1)!;
    v11Last = sealTieredMatchDayStateV11({ opening: v11.state as PersistentWorldStateV11, progress: last.progress as never, revision: last.revision });
    v11Closed = closeTieredWorldSeason({ state: v11Last, nationPack });
  }, 300_000);

  it("keeps every field but the versions, reads the V11 state without changing it, and gives the same V12 state twice", () => {
    const opening = v11Closed.state as PersistentWorldStateV11;
    const before = canonicalJson(opening);
    const upgraded = migrateTieredWorldStateV11ToV12(opening);
    expect(canonicalJson(opening)).toBe(before);
    expect(canonicalJson(migrateTieredWorldStateV11ToV12(JSON.parse(before) as PersistentWorldStateV11))).toBe(canonicalJson(upgraded));
    expect(upgraded.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V12_VERSION);
    expect(upgraded.economy.economyVersion).toBe(SQUAD_ECONOMY_STATE_V4_VERSION);
    expect(upgraded.economy.cash.cashStateVersion).toBe(CLUB_CASH_STATE_V3_VERSION);
    expect(upgraded.lastAuction).toBeNull();
    expect(upgraded.revision).toBe(opening.revision);
    expect(body(upgraded)).toBe(body(opening));
    // Scouting, balances and both ledgers as they were: the V1 and V2 cash entries keep their versions and hashes.
    expect(economyBody(upgraded.economy)).toBe(economyBody(opening.economy));
    expect(canonicalJson(upgraded.scouting)).toBe(canonicalJson(opening.scouting));
    // Only at a season opening.
    expect(() => migrateTieredWorldStateV11ToV12(v11Last as never)).toThrow();
  });

  it("stores and loads the upgraded season 2 opening (a finished season, no auction yet), exports V13 and imports it byte-stable", async () => {
    const SAVE_ID = "tiered-v11-upgrade";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    const commit = (state: TieredCareerSaveState, expectedRevision: number | null, extra: Partial<Parameters<TieredWorldRepository["commit"]>[0]> = {}) =>
      repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "Step 6", expectedRevision, state, ownerId: OWNER, now: 4_000, updatedAt: "2028-03-01T00:00:00.000Z", ...extra });
    expect(await repo.acquireLease(SAVE_ID, OWNER, 1_000)).toBe(true);
    await commit(v11.state, null, { rosterPacks: [v11.seasonPack] });
    await commit(v11Last, v11.state.revision, { archives: autoArchives, rosterPacks: autoPacks });
    await commit(v11Closed.state, v11Last.revision, { completedRecords: [v11Closed.completedRecord], digestSets: [v11Closed.digestSet] });
    const upgraded = migrateTieredWorldStateV11ToV12(v11Closed.state as PersistentWorldStateV11);
    await commit(upgraded, v11Closed.state.revision);
    const loaded = (await repo.load(SAVE_ID))!;
    expect(canonicalJson(loaded.state)).toBe(canonicalJson(upgraded));
    const v13 = await exportPortableCurrentStreamed(repo, SAVE_ID, EXPORTED_AT);
    expect(strip(v13).manifest.archiveVersion).toBe(PERSISTENT_WORLD_PORTABLE_V13_ARCHIVE_VERSION);
    expect(strip(v13).manifest.stateVersion).toBe(PERSISTENT_WORLD_STATE_V12_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, v13, { saveId: SAVE_ID, title: "Step 6", ownerId: OWNER, now: 5_000, updatedAt: "2028-03-01T00:00:00.000Z" });
    expect(imported.summary.stateSha256).toBe(upgraded.stateSha256);
    expect(canonicalJson((await fresh.load(SAVE_ID))!.state)).toBe(canonicalJson(upgraded));
    expect(strip(await exportPortableCurrentStreamed(fresh, SAVE_ID, EXPORTED_AT)).entries).toEqual(strip(v13).entries);
  }, 300_000);

  it("a career upgraded at season 1's opening holds its first auction when that season closes, as a new V12 career does", () => {
    const upgraded = migrateTieredWorldStateV11ToV12(v11.state as PersistentWorldStateV11);
    const fresh = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V12_VERSION }).state as PersistentWorldStateV12;
    // At season 1's opening nothing has been paid or scouted yet, so the upgrade is the new V12 career itself.
    expect(canonicalJson(upgraded)).toBe(canonicalJson(fresh));
    const last = autoDays.at(-1)!;
    const day = sealTieredMatchDayStateV12({ opening: upgraded, progress: last.progress as never, revision: last.revision });
    // Without the auction's decisions the season does not close.
    expect(() => closeTieredWorldSeason({ state: day, nationPack })).toThrow();
    // The user drops out of every lot the auction asks about.
    const { setup } = previewTieredAuction({ state: day, nationPack, auction: { run: runTieredAuction, decisions: [] } });
    const decisions: TieredAuctionDecision[] = [];
    while (!runTieredAuction(setup, decisions).complete) decisions.push("D");
    const closed = closeTieredWorldSeason({ state: day, nationPack, auction: { run: runTieredAuction, decisions } });
    const next = closed.state as PersistentWorldStateV12;
    expect(next.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V12_VERSION);
    expect(next.currentSeasonNumber).toBe(2);
    expect(next.lastAuction?.seasonNumber).toBe(2);
    expect(next.lastAuction!.lots.map((l) => l.user).join("")).toBe(decisions.join(""));
    expect(decisions.length).toBeGreaterThan(0);
    const fees = next.economy.cash.ledger.filter((e) => e.type === "AUCTION_SIGNING_FEE").map((e) => `${e.teamId}:${e.debitK}`);
    expect(fees).toEqual(next.lastAuction!.lots.filter((l) => l.winnerTeamId !== null && l.feeK > 0).map((l) => `${l.winnerTeamId}:${l.feeK}`));
    expect(next.lastAuction!.lots.some((l) => l.winnerTeamId === CAREER.controlledTeamId)).toBe(false);
  }, 300_000);
});
