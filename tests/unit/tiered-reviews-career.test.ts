/**
 * World state V27 (ADR 054; owner items 370, 380, 390, 392 to 395, 398, 401): a new three-tier career in which every match is on
 * `calibrated-t20-06` with umpires, reviews and one moment in each 23 of the managed club's own matches. Net run rate and
 * tiredness are checked against sums made here; the career is the same each time, however it is saved, loaded, exported and
 * imported; no version reads as another. Careers on V26 and older are held by `scripts/step13/careers/v26-goldens.ts`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type MatchMomentSetup } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION,
  PERSISTENT_WORLD_STATE_V27_VERSION, PersistentWorldStateV26Schema, PersistentWorldStateV27Schema, T20TierMatchCompletionV4Schema, type T20TierMatchCompletionV4,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { consequenceOf } from "@lcxxvi/data/moments";
import { TIERED_ABILITIES } from "@lcxxvi/data/tiered";
import { conditionDeltaFromCompletedT20Session, type T20Session } from "@lcxxvi/simulation";
import { createRosterT20ReviewSession, executeRosterT20ReviewCommand } from "@lcxxvi/simulation/roster-t20-review";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import {
  MemoryTieredWorldStore, TieredWorldRepository, tieredSaveOpening, validateTieredCareerSaveState, validateTieredMatchEventArchive, validateTieredWorldState,
} from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { ABILITIES, NATIONS, TIERED_WORLD } from "../helpers/tiered-t20-06.js";

const AT = "2027-03-01T00:00:00.000Z", OWNER = "owner-reviews-career";
const make = (worldStateVersion: string, names = true) => sim.createNewTieredWorldState({
  worldId: "world-reviews", careerId: "career-reviews", baseSeed: "lcxxvi-reviews-career-unit", startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId: "team-03",
  worldStateVersion, ...(names ? { nameLayer: "V2", abilities: ABILITIES } : {}),
} as never);
const drain = <T>(steps: Generator<unknown, T, void>): T => { for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value; };
const day = (state: TieredCareerSaveState, more: object = {}) => drain(sim.playTieredWorldToNextMatchDaySteps({ state, nationPack: NATIONS, pressOfficer, reviewCaptain, ...more }));
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const save = { saveId: "s", kind: "AUTO", title: "Reviews", ownerId: OWNER, updatedAt: AT } as const;
const completionsOf = (state: TieredCareerSaveState) => (state as unknown as { progress: { tierCompletions: readonly (readonly T20TierMatchCompletionV4[])[] } }).progress.tierCompletions.flat().filter((c) => c.scorecard);
const NONE: MatchMomentSetup = sim.computerMatchMoment("career-reviews", "match");
/** "toast" takes an over from a limited-overs match (owner item 380). */
const lost = (innings: 0 | 1, over: number): MatchMomentSetup => ({ ...NONE, exempt: null, planned: { id: "toast", innings, over, consequence: consequenceOf("toast", "T20") } });

let old: ReturnType<typeof make>, career: ReturnType<typeof make>, first: ReturnType<typeof day>;
beforeAll(async () => {
  old = make(PERSISTENT_WORLD_STATE_V26_VERSION);
  career = make(PERSISTENT_WORLD_STATE_V27_VERSION);
  await turn();
  first = day(career.state as TieredCareerSaveState);
}, 300_000);

/** The first day's fixture inputs of the V27 career, for matches played one at a time. */
function fixtureInput(index = 0) {
  const opening = career.state as never as { currentSeason: { tiers: { tierId: "tier-1"; schedule: { fixtures: { matchDayDate: string }[] } }[] } };
  let input: Parameters<typeof sim.simulateTierFixture>[0] | null = null;
  const setup = sim.prepareTieredUserMatch({ state: career.state as TieredCareerSaveState, nationPack: NATIONS, pressOfficer })!;
  const tier = opening.currentSeason.tiers.find((t) => t.tierId === setup.tierId)!;
  const schedule = tier.schedule as never as Parameters<typeof sim.simulateTierFixture>[0]["schedule"];
  const fixture = schedule.fixtures.filter((f) => f.matchDayDate === setup.matchDayDate)[index]!;
  const schedules = opening.currentSeason.tiers.map((t) => t.schedule) as never;
  const calendar = (career.state as never as { currentSeason: { calendar: never } }).currentSeason.calendar;
  let careerState = sim.createTieredCareerDayState({ careerId: "career-reviews", pack: setup.rosterPack, schedules, calendar });
  while (careerState.currentDate < fixture.matchDayDate) careerState = sim.advanceTieredCareerDay(careerState);
  input = { pack: setup.rosterPack, model: sim.TIERED_REVIEWS_GAMEPLAY_MODEL, schedule, tierId: setup.tierId, fixture, careerState, manualEntries: [], callUpEntries: [], captain: "LC_FIXTURE_CAPTAIN_V3" };
  return input;
}

describe("net run rate in a match with an over lost (owner item 395)", () => {
  const card = (firstRuns: number, firstWickets: number, firstBalls: number, runs: number, wickets: number, balls: number, winner: string) => ({
    scorecard: { innings: [
      { battingTeamId: "home", runs: firstRuns, wickets: firstWickets, legalBalls: firstBalls }, { battingTeamId: "away", runs, wickets, legalBalls: balls },
    ], result: { kind: "WIN", winnerTeamId: winner } },
    fixtureId: "f1", matchId: "m1", fixtureOrdinal: 1, roundNumber: 1, homeTeamId: "home", awayTeamId: "away", sourceCompletionSha256: "0".repeat(64),
  });
  const rates = (c: object) => {
    const m = sim.appliedMatchFromResult(c as never);
    const rows = sim.rankLeagueTable(["home", "away"], [m]);
    return { m, home: rows.find((r) => r.teamId === "home")!, away: rows.find((r) => r.teamId === "away")! };
  };

  it("credits a side bowled out in the shortened chase with all of its 19 overs, and the first side with the new target less one", () => {
    // By hand. Home make 171 for 6 in 20 overs, so away need 172. An over is lost and the target becomes 167 in 19 overs. Away
    // are all out for 133 after 101 balls. Home are credited 166 from 114 balls; away, all out, 133 from their full 114.
    // Home's rate: 166 / 19 - 133 / 19 = 33 / 19 = 1.7368 runs an over. Away's is the same below nothing.
    const { m, home, away } = rates({ ...card(171, 6, 120, 133, 10, 101, "home"), ballLimits: [120, 114], reworkedTarget: 167 });
    expect([m.homeRuns, m.homeBalls, m.awayRuns, m.awayBalls]).toEqual([166, 114, 133, 114]);
    expect(Number(home.nrrNumerator) / Number(home.nrrDenominator)).toBeCloseTo(33 / 19, 12);
    expect(Number(away.nrrNumerator) / Number(away.nrrDenominator)).toBeCloseTo(-33 / 19, 12);
  });
  it("credits a side bowled out in a shortened first innings with its 19 overs", () => {
    // By hand. An over is lost in the first innings, so each side has 19. Home are all out for 120 after 95 balls: 120 from 114.
    // Away make 121 for 4 in 90 balls. Home's rate: 120 / 19 - 121 / 15 = -1.7509.
    const { m, home } = rates({ ...card(120, 10, 95, 121, 4, 90, "away"), ballLimits: [114, 114], reworkedTarget: null });
    expect([m.homeRuns, m.homeBalls, m.awayRuns, m.awayBalls]).toEqual([120, 114, 121, 90]);
    expect(Number(home.nrrNumerator) / Number(home.nrrDenominator)).toBeCloseTo(120 / 19 - 121 / 15, 12);
  });
  it("leaves a match without stored limits as it always was", () => {
    const { m } = rates(card(171, 10, 101, 133, 10, 90, "home"));
    expect([m.homeRuns, m.homeBalls, m.awayRuns, m.awayBalls]).toEqual([171, 120, 133, 120]);
  });
});

describe("one club match", () => {
  it("costs a match on calibrated-t20-03 exactly the tiredness that model gave it, by balls bowled (owner item 394)", () => {
    for (const index of [0, 1, 2]) {
      const input = { ...fixtureInput(index), model: sim.DEFAULT_TIERED_GAMEPLAY_MODEL };
      const { session } = sim.simulateTierFixture(input);
      const key = { seasonId: input.schedule.seasonId, fixtureId: input.fixture.fixtureId, matchId: input.fixture.matchId, matchDayDate: input.fixture.matchDayDate, session: session as unknown as T20Session };
      expect(canonicalJson(sim.conditionDeltaByBallsBowled(key))).toBe(canonicalJson(conditionDeltaFromCompletedT20Session(key)));
    }
  }, 300_000);

  it("stores the limits and target its moment left, and the table counts them", () => {
    const input = fixtureInput();
    const plain = sim.simulateTierFixture({ ...input, reviews: { captain: reviewCaptain, moment: NONE, tired: new Map() } });
    const short = sim.simulateTierFixture({ ...input, reviews: { captain: reviewCaptain, moment: lost(1, 8), tired: new Map() } });
    const early = sim.simulateTierFixture({ ...input, reviews: { captain: reviewCaptain, moment: lost(0, 8), tired: new Map() } });
    const of = (r: typeof plain) => T20TierMatchCompletionV4Schema.parse(r.completion);
    expect([of(plain).ballLimits, of(plain).reworkedTarget]).toEqual([[120, 120], null]);
    expect(of(short).ballLimits).toEqual([120, 114]);
    expect(of(short).reworkedTarget).toBeLessThan(of(short).scorecard.innings[0]!.runs + 1);
    expect([of(early).ballLimits, of(early).reworkedTarget]).toEqual([[114, 114], null]);
    const m = sim.appliedTierMatch(short.completion as never), c = of(short);
    const chase = c.scorecard.innings[1]!, homeFirst = c.scorecard.innings[0]!.battingTeamId === c.homeTeamId;
    const credited = { runs: c.reworkedTarget! - 1, balls: 114 }, chased = { runs: chase.runs, balls: chase.wickets === 10 ? 114 : chase.legalBalls };
    const [home, away] = homeFirst ? [credited, chased] : [chased, credited];
    expect([m.homeRuns, m.homeBalls, m.awayRuns, m.awayBalls]).toEqual([home.runs, home.balls, away.runs, away.balls]);
  }, 300_000);

  it("is the same each time, and needs a review captain and the right model", () => {
    const input = fixtureInput(1), play = { captain: reviewCaptain, moment: NONE, tired: new Map() };
    expect(canonicalJson(sim.simulateTierFixture({ ...input, reviews: play }).completion)).toBe(canonicalJson(sim.simulateTierFixture({ ...input, reviews: play }).completion));
    expect(() => day(career.state as TieredCareerSaveState, { reviewCaptain: undefined })).toThrow("TIERED_SEASON_REVIEWS_NEED_THE_REVIEW_CAPTAIN");
  }, 300_000);
});

describe("the career's moments (owner items 299 and 370)", () => {
  it("gives each full block of 23 own matches exactly one, wherever a season ends, and computer matches none", () => {
    for (const careerId of ["career-a", "career-b", "career-c", "career-d"]) {
      const ids = Array.from({ length: 23 * 6 }, (_, i) => `${careerId}-m${i}`);
      let count: sim.TieredMomentCount = { matchesBefore: 0, owedBlock: null };
      const planned = ids.map((id) => {
        const setup = sim.tieredOwnMatchMoment(careerId, count, id);
        expect(sim.computerMatchMoment(careerId, id)).toEqual({ ...setup, planned: null, exempt: "COMPUTER_CLUBS" });
        count = sim.tieredMomentsAfter(careerId, count, [id]);
        return setup.planned ? 1 : 0;
      });
      for (let block = 0; block < 6; block += 1) expect(planned.slice(block * 23, block * 23 + 23).reduce<number>((a, b) => a + b, 0), `${careerId} ${block}`).toBe(1);
      const split = sim.tieredMomentsAfter(careerId, sim.tieredMomentsAfter(careerId, { matchesBefore: 0, owedBlock: null }, ids.slice(0, 14)), ids.slice(14));
      expect(split).toEqual(count);
    }
  });
});

describe("a world state V27 career", () => {
  it("starts as the V26 career does, with every match of its first day on the new engine", () => {
    expect(career.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V27_VERSION);
    const drop = new Set(["worldStateVersion", "stateSha256", "openingStateSha256", "matchesBefore", "owedBlock", "seasonStateVersion", "seasonStateSha256", "modelId", "modelHash"]);
    const body = (state: object) => JSON.stringify(state, (key, value: unknown) => (drop.has(key) ? undefined : value));
    // With invented names the two are the same career. With the default names V27 has the thirteen named cricketers as well
    // (owner request 20), so only their thirteen places, a reserve keeper Tone Baley relieves, and the two places of the star who moved from
    // Hobart to Brighton (owner decision, 1 January 2027) may differ.
    expect(body(make(PERSISTENT_WORLD_STATE_V27_VERSION, false).state)).toBe(body(make(PERSISTENT_WORLD_STATE_V26_VERSION, false).state));
    const players = (c: typeof career) => (c.state as never as { lifecycle: { activeWorld: { players: { playerId: string }[] } } }).lifecycle.activeWorld.players;
    const placed = (c: typeof career) => (c.state as never as { featuredPlayers: { players: { playerId: string }[] } }).featuredPlayers.players.map((p) => p.playerId);
    expect(placed(career).slice(0, 9)).toEqual(placed(old).map((id) => (id === "p059" ? "p465" : id)));
    // `provenance` names the hash of the whole starting world, so it is another one for everybody.
    const self = (p: object) => canonicalJson({ ...p, provenance: null });
    const others = new Map(players(old).map((p) => [p.playerId, self(p)]));
    const differ = players(career).filter((p) => others.get(p.playerId) !== self(p)).map((p) => p.playerId);
    expect(placed(career).slice(9).every((id) => differ.includes(id))).toBe(true);
    const reserves = new Set<string>(TIERED_ABILITIES.reserveKeepers.map((k) => k.playerId));
    expect(differ.filter((id) => !placed(career).includes(id) && !reserves.has(id))).toEqual(["p059"]);
    const matches = completionsOf(first.state);
    expect(matches.length).toBeGreaterThan(5);
    for (const c of matches) expect(c.completionVersion).toBe("LC_T20_TIER_MATCH_COMPLETION_V4");
  });

  it("is the same when made again, saved, loaded and exported as V28, which imports byte for byte and plays on the same", async () => {
    expect(make(PERSISTENT_WORLD_STATE_V27_VERSION).state.stateSha256).toBe(career.state.stateSha256);
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ ...save, expectedRevision: null, state: career.state, now: 1_000, rosterPacks: [career.seasonPack] });
    const opened = (await repo.load("s"))!.state;
    expect(canonicalJson(opened)).toBe(canonicalJson(career.state));
    expect(canonicalJson(day(opened as TieredCareerSaveState).state)).toBe(canonicalJson(first.state));
    await turn();
    await repo.commit({ ...save, expectedRevision: career.state.revision, state: first.state, now: 2_000, archives: first.archives, rosterPacks: first.rosterPacks });
    const loaded = (await repo.load("s"))!.state;
    expect(loaded.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION);
    expect(canonicalJson(loaded)).toBe(canonicalJson(first.state));
    const file = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(file)).toBe(PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION);
    await turn();
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, file, { ...save, now: 3_000, checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts } });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(first.state));
    await turn();
    expect(canonicalJson(day(imported.state as TieredCareerSaveState).state)).toBe(canonicalJson(day(first.state).state));
  }, 600_000);

  it("leaves a V26 career on its own version and export, and no version reads as another", async () => {
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ ...save, expectedRevision: null, state: old.state, now: 1_000, rosterPacks: [old.seasonPack] });
    expect(portableArchiveVersion(await exportPortableCurrentStreamed(repo, "s", AT))).toBe(PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION);
    expect(PersistentWorldStateV27Schema.safeParse(old.state).success).toBe(false);
    expect(PersistentWorldStateV26Schema.safeParse(career.state).success).toBe(false);
    for (const [state, version] of [[career.state, PERSISTENT_WORLD_STATE_V26_VERSION], [old.state, PERSISTENT_WORLD_STATE_V27_VERSION]] as const)
      await expect((async () => validateTieredWorldState(JSON.parse(JSON.stringify({ ...state, worldStateVersion: version })) as never))(), version).rejects.toThrow();
    const mixed = JSON.parse(JSON.stringify({ ...first.state, opening: old.state })) as never;
    await expect((async () => validateTieredCareerSaveState(mixed))()).rejects.toThrow();
  }, 300_000);

  it("finds a finished season's record in every scope a career may keep it in, V4's too", async () => {
    // A whole V27 season, closed, exported and imported, is played by scripts/step13/careers/v27-measure.ts: it takes minutes.
    const store = new MemoryTieredWorldStore(), repo = new TieredWorldRepository(store), sha256 = "a".repeat(64), payload = JSON.stringify({ recordSha256: sha256 });
    for (const version of ["V1", "V2", "V3", "V4"]) {
      const scope = `COMPLETED_TIERED_SEASON_RECORD_${version}`;
      await store.readWrite(["projections"], async (tx) => tx.put("projections", { saveId: version, scope, key: "season-1", payload, sha256 }));
      // The row is found, and this one is then refused for what it holds.
      const refused = await repo.loadCompletedSeason(version, "season-1", sha256).then(() => "", (error: unknown) => String(error));
      expect(refused, version).not.toBe("");
      expect(refused, version).not.toContain("RECORD_ROW_MISSING");
    }
    await expect(repo.loadCompletedSeason("none", "season-1", sha256)).rejects.toThrow(/RECORD_ROW_MISSING/);
  });

  it("refuses a kept match whose stored limits are not its events'", async () => {
    const archive = first.archives[0]!, season = tieredSaveOpening(first.state).currentSeason;
    const completion = completionsOf(first.state).find((c) => "fixtureId" in archive && c.fixtureId === archive.fixtureId)!;
    await expect(validateTieredMatchEventArchive(archive, completion, season.modelHash)).resolves.toBeTruthy();
    await expect(validateTieredMatchEventArchive(archive, { ...completion, ballLimits: [120, 114] } as never, season.modelHash)).rejects.toThrow(/ARCHIVE_BALL_LIMITS/);
  });
});

describe("the player's own match", () => {
  const play = (setup: sim.TieredUserMatchSetup, moment: MatchMomentSetup) => {
    let s = createRosterT20ReviewSession(setup.rosterPack, {
      setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-06", gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20",
      selection: { groundId: setup.groundId, teams: setup.selections }, moment, startingTiredness: setup.startingTiredness,
    });
    while (s.core.phase !== "COMPLETE") s = executeRosterT20ReviewCommand(s, sim.tieredReviewsAutopilotStep(s, reviewCaptain)).session;
    return JSON.parse(JSON.stringify(s)) as unknown;
  };
  it("is applied as completion V4 with the career's own moment, and refused with any other", () => {
    const state = career.state as TieredCareerSaveState, setup = sim.prepareTieredUserMatch({ state, nationPack: NATIONS, pressOfficer })!;
    expect(setup.moment).toEqual(sim.tieredOwnMatchMoment("career-reviews", { matchesBefore: 0, owedBlock: null }, setup.matchId));
    const applied = day(state, { userMatch: { fixtureId: setup.fixtureId, session: play(setup, setup.moment!) } });
    const mine = completionsOf(applied.state).find((c) => c.fixtureId === setup.fixtureId)!;
    expect([mine.completionVersion, mine.source]).toEqual(["LC_T20_TIER_MATCH_COMPLETION_V4", "USER_MATCH"]);
    const others = (s: TieredCareerSaveState) => canonicalJson(completionsOf(s).filter((c) => c.fixtureId !== setup.fixtureId));
    expect(others(applied.state)).toBe(others(first.state));
    expect(() => day(state, { userMatch: { fixtureId: setup.fixtureId, session: play(setup, lost(1, 8)) } })).toThrow(/USER_MATCH_MOMENT/);
  }, 600_000);
});
