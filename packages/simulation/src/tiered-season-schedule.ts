import {
  TIER_SEASON_SCHEDULE_VERSION, TierSeasonScheduleCoreSchema, TierSeasonScheduleSchema,
  type TierId, type TierSeasonSchedule, type TierSeasonScheduleCore,
} from "@lcxxvi/contracts/tiered";
import type { SeasonFixture } from "@lcxxvi/contracts";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import { addCalendarDays, firstHalfPairings } from "./season-scheduler.js";

/**
 * Plan step 5, stage 3 part A: one tier's season schedule, `LC_T20_TIER_SEASON_SCHEDULE_V1`
 * (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, section 5.1).
 *
 * The algorithm is the shared `CIRCLE_REVERSE_VENUES_V1`: `firstHalfPairings` and `addCalendarDays` from
 * season-scheduler.ts, called unchanged, so the eight-team scheduler and its committed fixtures are untouched. Each tier
 * takes its own seed, derived from the season seed and the tier id, so the three tiers' fixture lists and match seeds
 * are independent and repeatable. All three tiers play on the same 14 match days (round r on day 3 x (r - 1)).
 *
 * Fixture and match ids carry the tier (`fx-<key>-t1-r01-m01`), so they are unique across tiers by construction, not
 * only by the hash key.
 */
const hasher = createStateHasher();
const COMPETITION = T20_TIERED_LEAGUE_COMPETITION;

function assertSchedule(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`INVALID_TIER_SEASON_SCHEDULE: ${code}`);
}

const tierNumber = (tierId: TierId) => Number(tierId.slice(-1));
const sortIds = (ids: readonly string[]) => [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

export type TierScheduleRequest = Readonly<{
  seasonId: string;
  gameId: string;
  /** The season seed; each tier derives its own from it and the tier id. */
  seasonSeed: string;
  startDate: string;
  tierId: TierId;
  /** The tier's eight clubs for this season (any order; the schedule uses code-point order). */
  teamIds: readonly string[];
}>;

/** The tier's own seed: the season seed and the tier id through the state hasher. */
export function deriveTierSeed(seasonSeed: string, tierId: TierId): string {
  return hasher.hash({ scheduleVersion: TIER_SEASON_SCHEDULE_VERSION, seasonSeed, tierId });
}

function tierScheduleCore(request: TierScheduleRequest): TierSeasonScheduleCore {
  const teamIds = sortIds(request.teamIds);
  assertSchedule(teamIds.length === 8 && new Set(teamIds).size === 8, "TIER_NEEDS_EIGHT_DISTINCT_CLUBS");
  assertSchedule(teamIds.every((id) => COMPETITION.teamIds.includes(id)), "UNKNOWN_CLUB");
  assertSchedule(typeof request.seasonSeed === "string" && request.seasonSeed.length > 0, "SEASON_SEED_REQUIRED");
  const homeGroundIds = Object.fromEntries(teamIds.map((id) => [id, COMPETITION.homeGroundIds[id]!]));
  const groundIds = sortIds(Object.values(homeGroundIds));
  const tierSeed = deriveTierSeed(request.seasonSeed, request.tierId);
  const seasonSeedHash = hasher.hash({ seasonSeed: request.seasonSeed });
  const seasonKey = hasher.hash({
    scheduleVersion: TIER_SEASON_SCHEDULE_VERSION, seasonId: request.seasonId, gameId: request.gameId,
    competitionId: COMPETITION.competitionId, worldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256,
    tierId: request.tierId, startDate: request.startDate, teamIds, groundIds, homeGroundIds, seasonSeedHash,
  }).slice(0, 16);
  const firstHalf = firstHalfPairings(teamIds);
  const allPairings = [...firstHalf, ...firstHalf.map((round) => round.map(([home, away]) => [away, home] as const))];
  const tierToken = `t${tierNumber(request.tierId)}`;
  const fixtures: SeasonFixture[] = [];
  const rounds = allPairings.map((pairs, roundIndex) => {
    const roundNumber = roundIndex + 1;
    const matchDayDate = addCalendarDays(request.startDate, roundIndex * COMPETITION.tierLeague.roundSpacingDays);
    const fixtureIds: string[] = [];
    pairs.forEach(([homeTeamId, awayTeamId], pairIndex) => {
      const roundFixtureIndex = pairIndex + 1;
      const suffix = `${tierToken}-r${String(roundNumber).padStart(2, "0")}-m${String(roundFixtureIndex).padStart(2, "0")}`;
      const fixtureId = `fx-${seasonKey}-${suffix}`;
      fixtureIds.push(fixtureId);
      fixtures.push({
        fixtureId, matchId: `m-${seasonKey}-${suffix}`, ordinal: fixtures.length, roundNumber, roundFixtureIndex,
        matchDayDate, homeTeamId, awayTeamId, groundId: homeGroundIds[homeTeamId]!,
        matchSeed: hasher.hash({ scheduleVersion: TIER_SEASON_SCHEDULE_VERSION, tierSeed, fixtureId, homeTeamId, awayTeamId }),
        status: "SCHEDULED",
      });
    });
    return { roundNumber, matchDayDate, fixtureIds };
  });
  return TierSeasonScheduleCoreSchema.parse({
    scheduleVersion: TIER_SEASON_SCHEDULE_VERSION, schedulerAlgorithm: COMPETITION.tierLeague.schedulerAlgorithm,
    seasonId: request.seasonId, gameId: request.gameId, competitionId: COMPETITION.competitionId,
    worldPackId: TIERED_WORLD_PINS.worldPackId, worldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256,
    tierId: request.tierId, seasonSeedHash, startDate: request.startDate, teamIds, groundIds, homeGroundIds, rounds, fixtures,
  });
}

/**
 * Checks a tier schedule's hash and every structural rule the eight-team `validateSeasonSchedule` applies (14 rounds of
 * 4, every club once a round, 56 distinct ordered pairs, seven home and seven away, second half reversed, home grounds),
 * plus the tier token in every id.
 */
export function validateTierSeasonSchedule(input: unknown): TierSeasonSchedule {
  const schedule = TierSeasonScheduleSchema.parse(input);
  const { scheduleSha256, ...coreInput } = schedule;
  const core = TierSeasonScheduleCoreSchema.parse(coreInput);
  assertSchedule(hasher.hash(core) === scheduleSha256, "SCHEDULE_HASH_MISMATCH");
  assertSchedule(schedule.competitionId === COMPETITION.competitionId && schedule.worldCanonicalSha256 === TIERED_WORLD_PINS.worldCanonicalSha256, "COMPETITION_OR_WORLD_MISMATCH");
  const token = `-t${tierNumber(schedule.tierId)}-`;
  const homeCounts = new Map(schedule.teamIds.map((id) => [id, 0]));
  const awayCounts = new Map(schedule.teamIds.map((id) => [id, 0]));
  const orderedPairs = new Set<string>();
  const fixtureIds = new Set<string>();
  const matchIds = new Set<string>();
  schedule.rounds.forEach((round, roundIndex) => {
    assertSchedule(round.roundNumber === roundIndex + 1, "ROUND_NUMBER_SEQUENCE");
    assertSchedule(round.matchDayDate === addCalendarDays(schedule.startDate, roundIndex * COMPETITION.tierLeague.roundSpacingDays), "ROUND_DATE_SEQUENCE");
    const roundFixtures = schedule.fixtures.filter((f) => f.roundNumber === round.roundNumber);
    assertSchedule(roundFixtures.length === 4, "ROUND_FIXTURE_COUNT");
    assertSchedule(JSON.stringify(round.fixtureIds) === JSON.stringify(roundFixtures.map((f) => f.fixtureId)), "ROUND_FIXTURE_REFERENCES");
    assertSchedule(new Set(roundFixtures.flatMap((f) => [f.homeTeamId, f.awayTeamId])).size === 8, "TEAM_PLAYS_MORE_THAN_ONCE_IN_ROUND");
  });
  schedule.fixtures.forEach((fixture, index) => {
    assertSchedule(fixture.ordinal === index, "ORDINAL_SEQUENCE");
    assertSchedule(fixture.fixtureId.includes(token) && fixture.matchId.includes(token), "TIER_TOKEN_MISSING");
    assertSchedule(!fixtureIds.has(fixture.fixtureId) && !matchIds.has(fixture.matchId), "DUPLICATE_FIXTURE_OR_MATCH_ID");
    fixtureIds.add(fixture.fixtureId);
    matchIds.add(fixture.matchId);
    assertSchedule(homeCounts.has(fixture.homeTeamId) && awayCounts.has(fixture.awayTeamId) && fixture.homeTeamId !== fixture.awayTeamId, "FIXTURE_TEAMS");
    assertSchedule(schedule.homeGroundIds[fixture.homeTeamId] === fixture.groundId, "FIXTURE_NOT_AT_HOME_GROUND");
    const pair = `${fixture.homeTeamId}>${fixture.awayTeamId}`;
    assertSchedule(!orderedPairs.has(pair), `DUPLICATE_ORDERED_PAIR:${pair}`);
    orderedPairs.add(pair);
    homeCounts.set(fixture.homeTeamId, homeCounts.get(fixture.homeTeamId)! + 1);
    awayCounts.set(fixture.awayTeamId, awayCounts.get(fixture.awayTeamId)! + 1);
  });
  for (const teamId of schedule.teamIds) assertSchedule(homeCounts.get(teamId) === 7 && awayCounts.get(teamId) === 7, `VENUE_BALANCE:${teamId}`);
  for (let roundIndex = 0; roundIndex < 7; roundIndex += 1) {
    const first = schedule.fixtures.filter((f) => f.roundNumber === roundIndex + 1);
    const second = schedule.fixtures.filter((f) => f.roundNumber === roundIndex + 8);
    for (let i = 0; i < 4; i += 1) {
      assertSchedule(first[i]!.homeTeamId === second[i]!.awayTeamId && first[i]!.awayTeamId === second[i]!.homeTeamId, "SECOND_HALF_VENUE_REVERSAL");
    }
  }
  return schedule;
}

/** Builds and validates one tier's schedule. */
export function generateTierSeasonSchedule(request: TierScheduleRequest): TierSeasonSchedule {
  const core = tierScheduleCore(request);
  return validateTierSeasonSchedule({ ...core, scheduleSha256: hasher.hash(core) });
}

/** Rebuilds a tier schedule from its request and requires the same bytes (hash). */
export function verifyTierSeasonScheduleRequest(schedule: TierSeasonSchedule, request: TierScheduleRequest): void {
  const rebuilt = generateTierSeasonSchedule(request);
  assertSchedule(rebuilt.scheduleSha256 === validateTierSeasonSchedule(schedule).scheduleSha256, "SCHEDULE_DOES_NOT_MATCH_REQUEST");
}

/** The three tiers' schedules for a season, on the same match days, with every fixture and match id unique across tiers. */
export function generateTieredSeasonSchedules(input: Readonly<{
  seasonId: string; gameId: string; seasonSeed: string; startDate: string;
  tiers: readonly [readonly string[], readonly string[], readonly string[]];
}>): readonly [TierSeasonSchedule, TierSeasonSchedule, TierSeasonSchedule] {
  const all = input.tiers.flat();
  assertSchedule(all.length === 24 && new Set(all).size === 24, "TIERS_MUST_PARTITION_24_CLUBS");
  const schedules = (["tier-1", "tier-2", "tier-3"] as const).map((tierId, index) =>
    generateTierSeasonSchedule({ seasonId: input.seasonId, gameId: input.gameId, seasonSeed: input.seasonSeed, startDate: input.startDate, tierId, teamIds: input.tiers[index]! }),
  ) as unknown as [TierSeasonSchedule, TierSeasonSchedule, TierSeasonSchedule];
  const ids = schedules.flatMap((s) => s.fixtures.flatMap((f) => [f.fixtureId, f.matchId]));
  assertSchedule(new Set(ids).size === ids.length, "FIXTURE_IDS_NOT_UNIQUE_ACROSS_TIERS");
  for (let r = 0; r < 14; r += 1) {
    assertSchedule(schedules.every((s) => s.rounds[r]!.matchDayDate === schedules[0].rounds[r]!.matchDayDate), "TIERS_NOT_ON_SHARED_MATCH_DAYS");
  }
  return schedules;
}
