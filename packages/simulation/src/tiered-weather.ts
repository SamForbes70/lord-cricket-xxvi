import type { ManualUnavailability, SeasonFixture, StagedRosterPack } from "@lcxxvi/contracts";
import {
  T20TierMatchCompletionV3CoreSchema, T20TierMatchCompletionV3Schema, TIER_MATCH_COMPLETION_V3_VERSION, tierFixturePlayed,
  type InternationalCallUpEntry, type T20TierMatchCompletionV3, type TieredCareerDayState, type TieredForecastBand, type TieredSeasonCompletion,
  type TieredWeatherConfig, type TieredWeatherRef, type TierId, type TierSeasonSchedule,
} from "@lcxxvi/contracts/tiered";
import { TIERED_WEATHER_CONFIG_V1 } from "@lcxxvi/data/tiered";
import { createRandomService, createStateHasher } from "./determinism.js";
import { applyTieredMatchCondition } from "./tiered-career-condition.js";
import { unavailablePlayerIds } from "./tiered-call-ups.js";

/**
 * Plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md): whole-fixture wash-outs in the three-tier career
 * (world state V20).
 *
 * - The draw (`LC_TIERED_WASHOUT_DRAW_V1`) is one address of the seeded random service for each tier fixture: domain
 *   `WEATHER`, the fixture id, the season number, stage `tier-washout`. Draws are addresses, not a stream, so it moves no
 *   other draw, and no delivery request reads it.
 * - The forecast (`LC_TIERED_WASHOUT_FORECAST_V1`) is a second address (domain `PREDICTION`, stage
 *   `tier-washout-forecast`) read from the config column of the outcome. Every band can come before either outcome, so a
 *   band never gives the draw away. It is worked out when it is shown and never saved.
 * - A wash-out has a result (no result) and no cricket: no eleven, session or delivery, an empty fatigue change, no
 *   archive and no digest.
 */
const random = createRandomService();
const hash = createStateHasher().hash;
const SCALE = 10000n;
/** The hash of the weather rules in force, as a world state V20 names them. */
export const TIERED_WEATHER_REF_V1: TieredWeatherRef = Object.freeze({ configVersion: TIERED_WEATHER_CONFIG_V1.configVersion, configSha256: hash(TIERED_WEATHER_CONFIG_V1) });

/** What a season's weather is drawn from: the rules, the season's seed and its number. */
export type TieredSeasonWeather = Readonly<{ config: TieredWeatherConfig; seasonSeed: string; seasonNumber: number }>;

function assertWeather(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_WEATHER_${code}`);
}

/** The rules a world state names; it must be the pinned config. */
export function tieredWeatherConfigOf(ref: TieredWeatherRef): TieredWeatherConfig {
  assertWeather(ref.configVersion === TIERED_WEATHER_REF_V1.configVersion && ref.configSha256 === TIERED_WEATHER_REF_V1.configSha256, "CONFIG_NOT_PINNED");
  return TIERED_WEATHER_CONFIG_V1;
}

/** A 32-bit draw as basis points, 0 to 9,999. */
export function tieredWeatherBasisPoints(draw: number): number {
  return Number((BigInt(draw) * SCALE) >> 32n);
}

/** Whether a tier fixture is abandoned without a ball. */
export function tieredFixtureWashedOut(weather: TieredSeasonWeather, fixtureId: string): boolean {
  const draw = random.uint32({ seed: weather.seasonSeed, domain: "WEATHER", entityId: fixtureId, eventOrdinal: weather.seasonNumber, stageName: "tier-washout", drawIndex: 0 });
  return tieredWeatherBasisPoints(draw) < weather.config.washoutBp;
}

/** The forecast band of a tier fixture: public, uncertain, and the same for every club. */
export function tieredFixtureForecast(weather: TieredSeasonWeather, fixtureId: string): TieredForecastBand {
  const washedOut = tieredFixtureWashedOut(weather, fixtureId);
  const draw = random.uint32({ seed: weather.seasonSeed, domain: "PREDICTION", entityId: fixtureId, eventOrdinal: weather.seasonNumber, stageName: "tier-washout-forecast", drawIndex: 0 });
  const at = tieredWeatherBasisPoints(draw);
  let upTo = 0;
  for (const row of weather.config.forecast) {
    upTo += washedOut ? row.ifWashedOutBp : row.ifPlayedBp;
    if (at < upTo) return row.band;
  }
  throw new Error("TIERED_WEATHER_FORECAST_TABLE");
}

/** The chance of a wash-out once a band is known, in basis points, rounded to the nearest (from the config alone). */
export function tieredForecastChanceBp(config: TieredWeatherConfig, band: TieredForecastBand): number {
  const row = config.forecast.find((r) => r.band === band)!;
  const wet = BigInt(config.washoutBp) * BigInt(row.ifWashedOutBp);
  const all = wet + (SCALE - BigInt(config.washoutBp)) * BigInt(row.ifPlayedBp);
  return all === 0n ? 0 : Number((wet * SCALE * 2n + all) / (all * 2n));
}

export type TierWashoutResult = Readonly<{ completion: T20TierMatchCompletionV3; careerState: TieredCareerDayState; availableCounts: readonly [number, number] }>;

/** A washed-out tier fixture on its day: the completion, the condition state with no fatigue added, and who was available. */
export function washOutTierFixture(input: Readonly<{
  pack: StagedRosterPack; schedule: TierSeasonSchedule; tierId: TierId; fixture: SeasonFixture; careerState: TieredCareerDayState;
  manualEntries: readonly ManualUnavailability[]; callUpEntries: readonly InternationalCallUpEntry[]; config: TieredWeatherConfig;
}>): TierWashoutResult {
  const { schedule, fixture, careerState: before } = input;
  assertWeather(fixture.matchDayDate === before.currentDate, "FIXTURE_NOT_TODAY");
  const unavailable = unavailablePlayerIds(fixture.matchDayDate, input.manualEntries, input.callUpEntries);
  const available = (teamId: string) => input.pack.world.teams.find((t) => t.teamId === teamId)!.squadIds.filter((id) => !unavailable.has(id)).length;
  const careerState = applyTieredMatchCondition(before, {
    deltaVersion: "LC_T20_MATCH_CONDITION_DELTA_V1", matchCompletionKey: `complete-${schedule.seasonId}-${fixture.fixtureId}`, matchId: fixture.matchId,
    matchDayDate: fixture.matchDayDate, playerFatigueDeltaBp: {},
  }, { matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, allowedPlayerIds: new Set() });
  const core = T20TierMatchCompletionV3CoreSchema.parse({
    completionVersion: TIER_MATCH_COMPLETION_V3_VERSION, seasonId: schedule.seasonId, scheduleSha256: schedule.scheduleSha256, fixtureId: fixture.fixtureId,
    matchId: fixture.matchId, fixtureOrdinal: fixture.ordinal, roundNumber: fixture.roundNumber, matchDayDate: fixture.matchDayDate,
    homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, tierId: input.tierId, groundId: fixture.groundId, outcome: "ABANDONED_WITHOUT_A_BALL",
    drawVersion: input.config.drawVersion, weatherConfigVersion: input.config.configVersion,
    careerStateSha256Before: before.stateSha256, careerStateSha256After: careerState.stateSha256,
  });
  return {
    completion: T20TierMatchCompletionV3Schema.parse({ ...core, sourceCompletionSha256: hash(core) }), careerState,
    availableCounts: [available(fixture.homeTeamId), available(fixture.awayTeamId)],
  };
}

/** Whether each completion is a wash-out exactly when its fixture's draw says so. */
export function tieredWashoutsMatchDraws(weather: TieredSeasonWeather | null, completions: readonly Pick<TieredSeasonCompletion, "completionVersion" | "fixtureId">[]): boolean {
  return completions.every((c) => tierFixturePlayed(c) !== (weather !== null && tieredFixtureWashedOut(weather, c.fixtureId)));
}
