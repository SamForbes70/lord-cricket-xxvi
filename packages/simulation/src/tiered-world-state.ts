import {
  canonicalJson, compareCodePoints, PERSISTENT_WORLD_IDENTITY_VERSION, RosterMatchPreparationSchema, type AppliedSeasonMatch, type CareerMatchDigest,
  type CompletedLifecycleModelMatchEventArchive, type PersistentCareerPlayerStats, type PersistentWorldIdentity, type SeasonLeaderboards,
  type MatchMomentSetup, type Player, type SeasonPlayerStats, type StagedRosterPack, type T20SeasonMatchCompletion, type T20TeamSelection, type WorldPack,
} from "@lcxxvi/contracts";
import {
  COMPLETED_TIERED_SEASON_RECORD_VERSION, CompletedInternationalMatchEventArchiveCoreSchema, CompletedInternationalMatchEventArchiveSchema,
  CompletedTieredSeasonRecordCoreSchema, CompletedTieredSeasonRecordSchema, INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION,
  PERSISTENT_CAREER_PROJECTION_TIERED_VERSION, PERSISTENT_WORLD_IDENTITY_V2_VERSION, PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_VERSION,
  PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, PersistentWorldStateV8Lifecycle3CoreSchema, PersistentWorldStateV8Lifecycle3Schema,
  TIER_SEASON_PROJECTION_VERSION, TIERED_MATCH_DIGEST_SET_VERSION, TIERED_SEASON_STATE_VERSION, TieredCareerProjectionCoreSchema,
  TieredCareerProjectionSchema, TieredMatchDigestSetSchema, TieredSeasonStateCoreSchema, TieredSeasonStateSchema,
  type CashTopUpSetting, type ClubSeasonFinance, type CompletedInternationalMatchEventArchive, type CompletedTieredSeasonRecord,
  type CompletedTierRecord, type InternationalPlayerSeasonStats, type AnyNationPack, type NationsTableRow, type PersistentWorldIdentityV2,
  type PersistentWorldStateV8Lifecycle3, type PersistentWorldStateV8Lifecycle3Core, type T20InternationalMatchCompletion,
  type T20TierMatchCompletion, type TieredCareerProjection, type TieredCareerProjectionCore, type TieredMatchDigestSet,
  type TieredRollOfHonourEntry, type TieredSeasonArchiveIndexEntry, type TieredSeasonState, type TieredSeasonStateCore,
  type TieredTeamHistoryRow, type TierId, type TierSeasonBlock, type TierSeasonProjection,
  PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION, PersistentWorldStateV8MatchDayCoreSchema, PersistentWorldStateV8MatchDaySchema, TIERED_SEASON_PROGRESS_VERSION,
  TieredSeasonProgressSchema, type PersistentWorldStateV8MatchDay, type PersistentWorldStateV8MatchDayCore, type PersistentWorldStateV9MatchDayCore, type TieredSeasonProgressRecord,
  COMPLETED_TIERED_SEASON_RECORD_V2_VERSION, CompletedTieredSeasonRecordV2CoreSchema, CompletedTieredSeasonRecordV2Schema,
  PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION, PersistentWorldStateV9CoreSchema, PersistentWorldStateV9MatchDayCoreSchema,
  PersistentWorldStateV9MatchDaySchema, PersistentWorldStateV9Schema, TIERED_SEASON_PROGRESS_V2_VERSION, TIERED_SEASON_STATE_V2_VERSION, TieredSeasonProgressV2Schema,
  TieredSeasonStateV2CoreSchema, TieredSeasonStateV2Schema, type PersistentWorldStateV9MatchDay,
  type TieredMatchDayState, type TieredOpeningState, type TieredSeasonProgressV2Record, type TieredSeasonStateV2,
  PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V10_VERSION, PersistentWorldStateV10CoreSchema, PersistentWorldStateV10MatchDayCoreSchema,
  PersistentWorldStateV10Schema, type PersistentWorldStateV10, type PersistentWorldStateV10MatchDay,
  PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION, PersistentWorldStateV11CoreSchema, PersistentWorldStateV11MatchDayCoreSchema,
  PersistentWorldStateV11Schema, SQUAD_ECONOMY_STATE_V3_VERSION, CLUB_CASH_STATE_V2_VERSION, type PersistentWorldStateV11, type PersistentWorldStateV11MatchDay,
  type ScoutingLevel,
  PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V12_VERSION, PersistentWorldStateV12CoreSchema, PersistentWorldStateV12MatchDayCoreSchema,
  PersistentWorldStateV12Schema, SQUAD_ECONOMY_STATE_V4_VERSION, CLUB_CASH_STATE_V3_VERSION, type PersistentWorldStateV12, type PersistentWorldStateV12MatchDay, type TieredAuctionDecision,
  type TieredAuctionRecordV1,
  PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V13_VERSION, PersistentWorldStateV13CoreSchema, PersistentWorldStateV13MatchDayCoreSchema,
  PersistentWorldStateV13Schema, type PersistentWorldStateV13, type PersistentWorldStateV13MatchDay, type ScoutingTarget,
  PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V14_VERSION, PersistentWorldStateV14CoreSchema, PersistentWorldStateV14MatchDayCoreSchema,
  PersistentWorldStateV14Schema, type PersistentWorldStateV14, type PersistentWorldStateV14MatchDay, type TieredRenewalDecision, type TieredRenewalRecordV1,
  PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, PersistentWorldStateV15CoreSchema, PersistentWorldStateV15MatchDayCoreSchema,
  PersistentWorldStateV15Schema, type PersistentWorldStateV15, type PersistentWorldStateV15MatchDay, type TieredMoraleStateV1, type TieredRenewalRecordV2,
  PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V16_VERSION, PersistentWorldStateV16CoreSchema, PersistentWorldStateV16MatchDayCoreSchema,
  PersistentWorldStateV16Schema, type PersistentWorldStateV16, type PersistentWorldStateV16MatchDay,
  PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION, PersistentWorldStateV17CoreSchema, PersistentWorldStateV17MatchDayCoreSchema,
  PersistentWorldStateV17Schema, type PersistentWorldStateV17, type PersistentWorldStateV17MatchDay, type TieredRenewalRecordV3,
  PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION, PersistentWorldStateV18CoreSchema, PersistentWorldStateV18MatchDayCoreSchema,
  PersistentWorldStateV18Schema, type PersistentWorldStateV18, type PersistentWorldStateV18MatchDay, type TieredPressConference, type TieredPressRecordV1,
  PERSISTENT_WORLD_IDENTITY_V3_VERSION, PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V19_VERSION,
  PersistentWorldStateV19CoreSchema, PersistentWorldStateV19MatchDayCoreSchema, PersistentWorldStateV19Schema,
  COMPLETED_TIERED_SEASON_RECORD_V3_VERSION, CompletedTieredSeasonRecordV3CoreSchema, CompletedTieredSeasonRecordV3Schema, PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION,
  PERSISTENT_WORLD_STATE_V20_VERSION, PersistentWorldStateV20CoreSchema, PersistentWorldStateV20MatchDayCoreSchema,
  TIERED_SEASON_PROGRESS_V3_VERSION, TIERED_SEASON_STATE_V3_VERSION, tierFixturePlayed, TieredSeasonProgressV3Schema, TieredSeasonStateV3CoreSchema,
  TieredSeasonStateV3Schema, type PersistentWorldStateV20, type PersistentWorldStateV20MatchDay, type TieredForecastBand, type TieredSeasonCompletion,
  type TieredSeasonProgressV3Record, type TieredSeasonStateV3, type TieredWeatherRef,
  PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V21_VERSION, PersistentWorldStateV21CoreSchema, PersistentWorldStateV21MatchDayCoreSchema,
  PersistentWorldStateV20Schema, PersistentWorldStateV21Schema, tieredUserOrderProblem, type PersistentWorldStateV21, type PersistentWorldStateV21MatchDay, type TieredUserOrderV1,
  type PersistentWorldStateV19, type PersistentWorldStateV19MatchDay, type TieredLifecycleState, type TieredWorldIdentity, type WorldEditSetV1,
  PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V22_VERSION, PersistentWorldStateV22CoreSchema, PersistentWorldStateV22MatchDayCoreSchema,
  PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V24_VERSION, PersistentWorldStateV24CoreSchema, PersistentWorldStateV24MatchDayCoreSchema,
  PersistentWorldStateV24Schema, type PersistentWorldStateV24, type PersistentWorldStateV24MatchDay,
  PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, PersistentWorldStateV26CoreSchema, PersistentWorldStateV26MatchDayCoreSchema,
  PersistentWorldStateV26Schema, type PersistentWorldStateV26, type PersistentWorldStateV26MatchDay,
  COMPLETED_TIERED_SEASON_RECORD_V4_VERSION, CompletedInternationalReviewsMatchEventArchiveCoreSchema, CompletedInternationalReviewsMatchEventArchiveSchema,
  CompletedTieredReviewsMatchEventArchiveCoreSchema, CompletedTieredReviewsMatchEventArchiveSchema, CompletedTieredSeasonRecordV4CoreSchema, CompletedTieredSeasonRecordV4Schema,
  INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, PersistentWorldStateV27CoreSchema,
  PersistentWorldStateV27MatchDayCoreSchema, PersistentWorldStateV27Schema, TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION, TIERED_SEASON_PROGRESS_V4_VERSION, TIERED_SEASON_STATE_V4_VERSION,
  TieredSeasonProgressV4Schema, TieredSeasonStateV4CoreSchema, TieredSeasonStateV4Schema, type CompletedInternationalReviewsMatchEventArchive, type CompletedTieredReviewsMatchEventArchive,
  type PersistentWorldStateV27, type PersistentWorldStateV27MatchDay, type TieredSeasonProgressV4Record, type TieredSeasonStateV4,
  PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V28_VERSION, PersistentWorldStateV28CoreSchema, PersistentWorldStateV28MatchDayCoreSchema, PersistentWorldStateV28Schema,
  TIERED_SEASON_PROGRESS_V5_VERSION, TIERED_SEASON_STATE_V5_VERSION, TieredSeasonProgressV5Schema, TieredSeasonStateV5CoreSchema, TieredSeasonStateV5Schema, type InternationalCallUps,
  type InternationalT20Calendar, type NationId, type NationRanking, type PersistentWorldStateV28, type PersistentWorldStateV28MatchDay, type TieredCareerNations, type TieredSeasonProgressV5Record, type TieredSeasonStateV5,
  PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V25_VERSION, PersistentWorldStateV25CoreSchema, PersistentWorldStateV25MatchDayCoreSchema,
  PersistentWorldStateV25Schema, type PersistentWorldStateV25, type PersistentWorldStateV25MatchDay, type TieredAbilitiesRef, type TieredFeaturedPlayersRefV2, type TieredFeaturedPlayersRefV3,
  PersistentWorldStateV22Schema, type PersistentWorldStateV22, type PersistentWorldStateV22MatchDay, type TieredV27NameLayerRef, type TieredFeaturedPlayersRef,
} from "@lcxxvi/contracts/tiered";
import {
  checkTieredPressRecordSeal, sealTieredPressRecord, tieredPressOfficerAnswers, tieredPressRecordEntry, type TieredPressConferenceQuestions,
  type TieredPressLogEntry, type TieredPressOfficer, type TieredPressSeason, type TieredPressSeasonCounts, type TieredPressSeasonSetup,
} from "./tiered-press.js";
import { tieredNameLayerRef, tieredNameLayerV2Ref, tieredNameLayerV3Ref } from "./tiered-name-layer.js";
import { assertTieredFeaturedPlayers, tieredFeaturedCeilings, tieredFeaturedContractSeasons, tieredFeaturedNames, withTieredFeaturedPlayers } from "./tiered-featured-players.js";
import { assertTieredAbilities, tieredAbilitiesNames, tieredSelectionPositions, withTieredAbilities } from "./tiered-abilities.js";
import type { TieredSelectionPositions } from "./tiered-selection-v4.js";
import type { StartingTiredness } from "@lcxxvi/contracts";
import { matchStartingTiredness, recentWorkOf, startingTirednessOn, tieredFreshnessWords, type TieredFreshness } from "./tiered-recent-work.js";
import { tieredUserOrderForSquad, updateTieredUserOrder, type TieredUserLineUp } from "./tiered-user-order.js";
import { TieredRenewalsPending, type TieredRenewalSetup } from "./tiered-renewals.js";
import {
  createTieredMoraleTracker, nameTieredClubCaptain, replayTieredMoraleSeason, tieredMoraleAfterRollover, tieredMoraleAtRenewals, tieredMoraleOpening,
  tieredMoraleSeasonEnd, tieredMoraleStateV2FromV1, tieredMoraleStateV3FromV2, type TieredMoraleBook, type TieredMoraleOpeningWorld, type TieredMoraleState,
} from "./tiered-morale.js";
import {
  T20_TIERED_LEAGUE_COMPETITION, TIERED_AUCTION_CONFIG_PROPOSED_V1, TIERED_SCOUTING_CONFIG_V2, TIERED_SQUAD_ECONOMY_MODEL_V1, TIERED_WEATHER_CONFIG_V1, TIERED_WORLD_PINS, type TieredPlayerAbilities,
} from "@lcxxvi/data/tiered";
import type { RunTieredAuction, TieredAuctionRun, TieredAuctionSetup } from "./tiered-auction.js";
import { canonicalStateBytes, createStateHasher, sha256Hex } from "./determinism.js";
import { buildLifecycleRosterPack, createCompletedLifecycleMatchEventArchive } from "./player-lifecycle.js";
import { rosterSetupGameplayModel, type RosterGameplayModel, type RosterT20Session } from "./roster-t20-match.js";
import { projectT20Scorecard } from "./t20-match.js";
import { emptyInternationalCallUps } from "./tiered-call-ups.js";
import { TIERED_CAREER_SEASON_VERSION, tieredSeasonPlayerStats, type TieredCareerSeason } from "./tiered-career.js";
import { createTieredCareerDayState } from "./tiered-career-condition.js";
import {
  advanceTieredCareerAtRollover, closeTieredNegotiationWindow, createInitialTieredEconomyState, sealTieredEconomyState, TieredAuctionPending, type TieredClubMoney, type TieredEconomyState,
  type TieredTiers, payTieredScoutingTargetFees, tierIdOfTeam,
} from "./tiered-economy.js";
import {
  createInitialTieredScoutingState, matchesSeenInSeason, nextTieredScoutingState, validateTieredScoutingState, withUserScoutingSetting,
  scoutingStateV2Of, scoutingTargetRule, withClubScoutingTargets, type TieredScoutingState,
} from "./tiered-scouting.js";
import {
  careerNationOf, isRealNationPack, nationClubCounts, nationRankingAfter, newCareerNations, openingNationRanking, outsideCountryOf, startingNationRanking,
} from "./tiered-real-nations.js";
import { createInitialTieredLifecycleState, recordTieredSeasonTraining } from "./tiered-lifecycle.js";
import { assertWorldEditLifecycle, worldEditCareerStart } from "./world-edit-set.js";
import { appendNationalityEntries, careerNationality } from "./tiered-nationality.js";
import {
  DEFAULT_TIERED_GAMEPLAY_MODEL, createTieredPressSeason, deriveTieredSeasonSeed, isTieredMatchDay, replayTieredSeasonMorale, tieredSeasonDaySteps, tieredMomentCount, tieredSeasonIds, tieredSeasonSteps, TIERED_REVIEWS_GAMEPLAY_MODEL, tieredInternationalCalendar, type KeptMatch, type TieredRealNationsInput,
  type TieredSeasonCursor, type TieredSeasonInput, type TieredSeasonProgress, type TieredSeasonResult,
} from "./tiered-season.js";
import { generateTieredSeasonSchedules } from "./tiered-season-schedule.js";
import {
  isReviewsSession, TIERED_REVIEWS_MODEL_ID, tieredMatchEventChain, tieredMatchView, type TieredMatchSession, type TieredMomentCount, type TieredReviewCaptain,
} from "./tiered-reviews-match.js";
import { playUserTierFixture, selectTieredEleven, tieredUserEleven, tierUserFixtureSetup, type TieredUserOrder } from "./tiered-match.js";
import { appliedTierMatch, netRunRateInnings, rankLeagueTable } from "./tiered-tables.js";
import { TIERED_WEATHER_REF_V1, tieredFixtureForecast, tieredFixtureWashedOut, tieredWashoutsMatchDraws, tieredWeatherConfigOf, type TieredSeasonWeather } from "./tiered-weather.js";

/**
 * Plan step 5, stage 3 part C: the 24-club career as a persisted world state (`LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3`).
 *
 * A career is saved at each season boundary: after the rollover, with the next season's opening state (phase ACTIVE,
 * no match played) as the current season. `advanceTieredWorldSeasonSteps` plays that season from the state alone, runs
 * the rollover exactly as stage 3 part B's `tieredCareerRunSteps` does, and returns the next state, the finished
 * season's record, the full archives the keep rule keeps, the digests of the other matches and the roster packs the
 * archives were played on. A career saved, loaded and continued therefore plays the same seasons, byte for byte, as one
 * run in memory (`careerSeasonSha256` is computed exactly as part B computes it).
 *
 * The season projections, the finished season's statistics and the career projection follow the projections package's
 * rules (`updatePlayers`, `leaders`, `cursor` in season.ts; the career rules in persistent-world.ts). They are copies,
 * as `rankLeagueTable` is, because simulation may not import projections; tests check they agree.
 */
const hash = createStateHasher().hash;
const COMPETITION = T20_TIERED_LEAGUE_COMPETITION;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;

function assertWorld(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_WORLD_STATE_${code}`);
}

const nextYear = (date: string) => `${String(Number(date.slice(0, 4)) + 1).padStart(4, "0")}${date.slice(4)}`;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

// ----- Identity ------------------------------------------------------------------------------------------------------

export function tieredWorldIdentityV2(worldId: string, baseSeed: string): PersistentWorldIdentityV2 {
  return {
    worldIdentityVersion: PERSISTENT_WORLD_IDENTITY_V2_VERSION, worldId, worldPackId: TIERED_WORLD_PINS.worldPackId as "fictional-tiers-24-01",
    worldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, nationPackId: TIERED_WORLD_PINS.nationPackId as "fictional-nations-08-01",
    nationPackCanonicalSha256: TIERED_WORLD_PINS.nationPackCanonicalSha256, competitionId: COMPETITION.competitionId, baseSeed, originKind: "NEW_PERSISTENT_CAREER",
  };
}

/** The V1 identity the existing lifecycle and economy functions read; the same object `tieredWorldIdentity` builds. */
export function lifecycleIdentityOf(identity: TieredWorldIdentity): PersistentWorldIdentity {
  return {
    worldIdentityVersion: PERSISTENT_WORLD_IDENTITY_VERSION, worldId: identity.worldId, worldPackId: identity.worldPackId,
    worldCanonicalSha256: identity.worldCanonicalSha256, baseSeed: identity.baseSeed, originKind: "NEW_PERSISTENT_CAREER",
    sourceSingleSeasonSaveId: null, sourceSingleSeasonFinalStateSha256: null,
  };
}

// ----- Projection rules (copies of the projections package's; see the file comment) ------------------------------------

function roundPositiveRatio(numerator: bigint, denominator: bigint): number {
  assertWorld(denominator > 0n && numerator >= 0n, "INVALID_POSITIVE_RATIO");
  return Number((numerator * 2n + denominator) / (denominator * 2n));
}

type RawSeasonPlayer = Omit<SeasonPlayerStats, "battingAverageX100" | "strikeRateX100" | "bowlingAverageX100" | "economyX100" | "bowlingStrikeRateX100">;

function deriveSeasonPlayer(raw: RawSeasonPlayer): SeasonPlayerStats {
  return {
    ...raw,
    battingAverageX100: raw.dismissals === 0 ? null : roundPositiveRatio(BigInt(raw.runs) * 100n, BigInt(raw.dismissals)),
    strikeRateX100: raw.ballsFaced === 0 ? null : roundPositiveRatio(BigInt(raw.runs) * 10000n, BigInt(raw.ballsFaced)),
    bowlingAverageX100: raw.bowlingWickets === 0 ? null : roundPositiveRatio(BigInt(raw.bowlingRunsConceded) * 100n, BigInt(raw.bowlingWickets)),
    economyX100: raw.bowlingLegalBalls === 0 ? null : roundPositiveRatio(BigInt(raw.bowlingRunsConceded) * 600n, BigInt(raw.bowlingLegalBalls)),
    bowlingStrikeRateX100: raw.bowlingWickets === 0 ? null : roundPositiveRatio(BigInt(raw.bowlingLegalBalls) * 100n, BigInt(raw.bowlingWickets)),
  };
}

/** Season statistics after the given club completions, in order (projections `updatePlayers`, applied match by match). */
export function tierSeasonPlayers(completions: readonly { selectedTeams: readonly T20TeamSelection[]; scorecard: T20SeasonMatchCompletion["scorecard"] }[]): SeasonPlayerStats[] {
  const players = new Map<string, RawSeasonPlayer>();
  for (const completion of completions) {
    const selected = new Map<string, string>();
    for (const team of completion.selectedTeams) {
      for (const playerId of team.playerIds) {
        assertWorld(!selected.has(playerId), `PLAYER_SELECTED_TWICE:${playerId}`);
        selected.set(playerId, team.teamId);
        const existing = players.get(playerId);
        if (existing) assertWorld(existing.teamId === team.teamId, `PLAYER_TEAM_CHANGED:${playerId}`);
        else players.set(playerId, { playerId, teamId: team.teamId, matches: 0, runs: 0, dismissals: 0, ballsFaced: 0, fours: 0, sixes: 0, bowlingRunsConceded: 0, bowlingLegalBalls: 0, bowlingWickets: 0, maidens: 0 });
      }
    }
    for (const team of completion.selectedTeams) for (const playerId of team.playerIds) players.get(playerId)!.matches += 1;
    for (const innings of completion.scorecard.innings) {
      for (const [playerId, line] of Object.entries(innings.batting)) {
        assertWorld(selected.get(playerId) === innings.battingTeamId, `BATTING_PLAYER_NOT_SELECTED:${playerId}`);
        const stat = players.get(playerId)!;
        stat.runs += line.runs; stat.dismissals += line.dismissed ? 1 : 0; stat.ballsFaced += line.ballsFaced; stat.fours += line.fours; stat.sixes += line.sixes;
      }
      for (const [playerId, line] of Object.entries(innings.bowling)) {
        assertWorld(selected.get(playerId) === innings.bowlingTeamId, `BOWLING_PLAYER_NOT_SELECTED:${playerId}`);
        const stat = players.get(playerId)!;
        stat.bowlingRunsConceded += line.runsConceded; stat.bowlingLegalBalls += line.legalBalls; stat.bowlingWickets += line.wickets; stat.maidens += line.maidens;
      }
    }
  }
  return [...players.values()].map(deriveSeasonPlayer).sort((a, b) => a.playerId.localeCompare(b.playerId));
}

/** Projections `leaders`: the top ten by runs and by wickets, ties by player id. */
export function seasonLeaders(players: readonly SeasonPlayerStats[]): SeasonLeaderboards {
  const list = (field: "runs" | "bowlingWickets") => players
    .filter((player) => player[field] > 0)
    .sort((a, b) => b[field] - a[field] || a.playerId.localeCompare(b.playerId))
    .slice(0, 10)
    .map((player) => ({ playerId: player.playerId, teamId: player.teamId, value: player[field] }));
  return { runs: list("runs"), wickets: list("bowlingWickets") };
}

function projectionCursor(applied: readonly AppliedSeasonMatch[]) {
  if (applied.length === 0) return { appliedCount: 0, highestAppliedFixtureOrdinal: null, missingFixtureOrdinals: [] };
  const ordinals = new Set(applied.map((match) => match.fixtureOrdinal));
  const highest = Math.max(...ordinals);
  const missing: number[] = [];
  for (let ordinal = 0; ordinal <= highest; ordinal += 1) if (!ordinals.has(ordinal)) missing.push(ordinal);
  return { appliedCount: applied.length, highestAppliedFixtureOrdinal: highest, missingFixtureOrdinals: missing };
}

/** A tier's season projection after its completions, in the order they were played. */
export function tierSeasonProjection(input: { seasonId: string; scheduleSha256: string; tierId: TierId; teamIds: readonly string[]; completions: readonly TieredSeasonCompletion[] }): TierSeasonProjection {
  const appliedMatches = input.completions.map(appliedTierMatch);
  // Stage 9B: a wash-out has a table row and no player's figures.
  const players = tierSeasonPlayers(input.completions.filter(tierFixturePlayed));
  return {
    projectionVersion: TIER_SEASON_PROJECTION_VERSION, seasonId: input.seasonId, scheduleSha256: input.scheduleSha256, competitionId: COMPETITION.competitionId,
    revision: appliedMatches.length, cursor: projectionCursor(appliedMatches), appliedMatches, table: rankLeagueTable(input.teamIds, appliedMatches),
    players, leaders: seasonLeaders(players), tierId: input.tierId,
  };
}

// ----- Season state --------------------------------------------------------------------------------------------------

function sealSeasonState(core: TieredSeasonStateCore): TieredSeasonState {
  const parsed = TieredSeasonStateCoreSchema.parse(core);
  return TieredSeasonStateSchema.parse({ ...parsed, stateSha256: hash(parsed) });
}

/** World state V27: every season of the career is season state V4, at its opening and at its end. */
function sealSeasonStateV4(core: Readonly<Record<string, unknown>>): TieredSeasonStateV4 {
  const parsed = TieredSeasonStateV4CoreSchema.parse({ ...core, seasonStateVersion: TIERED_SEASON_STATE_V4_VERSION });
  return TieredSeasonStateV4Schema.parse({ ...parsed, stateSha256: hash(parsed) });
}
/** World state V28: season state V5, V4 with calendar V2 and call-ups V2. */
function sealSeasonStateV5(core: Readonly<Record<string, unknown>>): TieredSeasonStateV5 {
  const parsed = TieredSeasonStateV5CoreSchema.parse({ ...core, seasonStateVersion: TIERED_SEASON_STATE_V5_VERSION });
  return TieredSeasonStateV5Schema.parse({ ...parsed, stateSha256: hash(parsed) });
}
/** A season's opening state: V1, V4 in a world state V27 career or V5 in a V28 one. */
type TieredOpenSeason = TieredSeasonState | TieredSeasonStateV4 | TieredSeasonStateV5;

/** Stage 4C: a finished season holding a user-played completion is sealed as season state V2; stage 9B: one holding a wash-out as V3; any other stays V1. */
function sealFinishedSeasonState(core: Omit<TieredSeasonStateCore, "seasonStateVersion">): TieredSeasonState | TieredSeasonStateV2 | TieredSeasonStateV3 {
  if (core.tiers.some((t) => (t.completedMatches as readonly TieredSeasonCompletion[]).some((c) => !tierFixturePlayed(c)))) {
    const washed = TieredSeasonStateV3CoreSchema.parse({ ...core, seasonStateVersion: TIERED_SEASON_STATE_V3_VERSION });
    return TieredSeasonStateV3Schema.parse({ ...washed, stateSha256: hash(washed) });
  }
  const userPlayed = core.tiers.some((t) => (t.completedMatches as readonly T20TierMatchCompletion[]).some((c) => c.completionVersion !== "LC_T20_TIER_MATCH_COMPLETION_V1"));
  if (!userPlayed) return sealSeasonState({ ...core, seasonStateVersion: TIERED_SEASON_STATE_VERSION });
  const parsed = TieredSeasonStateV2CoreSchema.parse({ ...core, seasonStateVersion: TIERED_SEASON_STATE_V2_VERSION });
  return TieredSeasonStateV2Schema.parse({ ...parsed, stateSha256: hash(parsed) });
}

export type TieredSeasonOpening = Readonly<{ seasonState: TieredOpenSeason; seasonPack: StagedRosterPack }>;

/** A season's opening state: three tier schedules and the calendar from the season seed, no match played. */
export function openTieredSeason(input: Readonly<{
  worldId: string; careerId: string; controlledTeamId: string | null; seasonNumber: number; seasonSeed: string; startDate: string;
  world: WorldPack; nationPack: AnyNationPack; tiers: TieredTiers; model?: RosterGameplayModel;
  /** World state V28 only: the ranking as the season opens. */
  openingRanking?: NationRanking | undefined;
}>): TieredSeasonOpening {
  const model = input.model ?? DEFAULT_TIERED_GAMEPLAY_MODEL;
  const { seasonId, gameId } = tieredSeasonIds(input.worldId, input.careerId, input.seasonNumber);
  const pack = buildLifecycleRosterPack(input.world, input.worldId, input.seasonNumber, 0);
  const schedules = generateTieredSeasonSchedules({ seasonId, gameId, seasonSeed: input.seasonSeed, startDate: input.startDate, tiers: input.tiers });
  const calendar = tieredInternationalCalendar({ seasonId, gameId, seasonNumber: input.seasonNumber, seasonSeed: input.seasonSeed, startDate: input.startDate, nationPack: input.nationPack, openingRanking: input.openingRanking });
  const careerState = createTieredCareerDayState({ careerId: input.careerId, pack, schedules, calendar });
  const tiers = schedules.map((schedule, i): TierSeasonBlock => ({
    tierId: TIER_IDS[i]!, teamIds: [...input.tiers[i]!], schedule,
    projection: tierSeasonProjection({ seasonId, scheduleSha256: schedule.scheduleSha256, tierId: TIER_IDS[i]!, teamIds: input.tiers[i]!, completions: [] }),
    completedMatches: [],
  })) as unknown as TieredSeasonStateCore["tiers"];
  const core = {
    seasonStateVersion: TIERED_SEASON_STATE_VERSION, seasonId, gameId, careerId: input.careerId, controlledTeamId: input.controlledTeamId,
    competitionId: COMPETITION.competitionId, rosterPackSha256: hash(pack), modelId: model.modelId as "calibrated-t20-03", modelHash: model.modelHash,
    tiers, careerState, calendar: calendar as InternationalT20Calendar, callUps: emptyInternationalCallUps(seasonId, calendar) as InternationalCallUps, internationalCompletions: [], revision: 0, phase: "ACTIVE" as const,
  };
  const seasonState = input.openingRanking ? sealSeasonStateV5(core) : model.modelId === TIERED_REVIEWS_MODEL_ID ? sealSeasonStateV4(core) : sealSeasonState(core);
  return { seasonState, seasonPack: pack };
}

/** The season state at its end (phase COMPLETE): every completion, the final condition state and call-ups. */
export function completeTieredSeasonState(opening: TieredOpenSeason, result: TieredSeasonResult): TieredSeasonState | TieredSeasonStateV2 | TieredSeasonStateV3 | TieredSeasonStateV4 | TieredSeasonStateV5 {
  assertWorld(opening.seasonId === result.seasonId && opening.rosterPackSha256 === result.rosterPackSha256, "COMPLETE_SEASON_MISMATCH");
  const tiers = opening.tiers.map((block, i): TierSeasonBlock => {
    assertWorld(block.schedule.scheduleSha256 === result.schedules[i]!.scheduleSha256, `COMPLETE_SCHEDULE:${block.tierId}`);
    const completions = result.tierCompletions[i]!;
    return {
      ...block,
      projection: tierSeasonProjection({ seasonId: opening.seasonId, scheduleSha256: block.schedule.scheduleSha256, tierId: block.tierId, teamIds: block.teamIds, completions }),
      // Season state V2 (stage 4C) holds user-played completions; the sealing schema checks which version applies.
      completedMatches: [...completions] as TierSeasonBlock["completedMatches"],
    };
  }) as unknown as TieredSeasonStateCore["tiers"];
  assertWorld(opening.calendar.calendarSha256 === result.calendar.calendarSha256, "COMPLETE_CALENDAR");
  const { stateSha256: _h, seasonStateVersion: _v, ...core } = opening;
  void _h; void _v;
  const finished = {
    ...core, tiers, careerState: result.careerState, callUps: result.callUps, internationalCompletions: [...result.internationalCompletions],
    revision: result.tierCompletions.flat().length + result.internationalCompletions.length, phase: "COMPLETE" as const,
  };
  if (opening.seasonStateVersion === TIERED_SEASON_STATE_V5_VERSION) return sealSeasonStateV5(finished);
  return opening.seasonStateVersion === TIERED_SEASON_STATE_V4_VERSION ? sealSeasonStateV4(finished) : sealFinishedSeasonState(finished as Omit<TieredSeasonStateCore, "seasonStateVersion">);
}

// ----- Archives ------------------------------------------------------------------------------------------------------

/** A tiered season's full archive: a club fixture's lifecycle archive V3, or an international's archive V4; in a world state V27 career, V5 and V6. */
export type TieredMatchEventArchive = CompletedLifecycleModelMatchEventArchive | CompletedInternationalMatchEventArchive | CompletedTieredReviewsMatchEventArchive | CompletedInternationalReviewsMatchEventArchive;

/** The completion V1 view of a tier completion (the fields a lifecycle archive binds; `tierId` is not one of them). */
function completionV1View(completion: T20TierMatchCompletion): T20SeasonMatchCompletion {
  const { tierId: _t, ...rest } = completion;
  void _t;
  return { ...rest, completionVersion: "LC_T20_SEASON_MATCH_COMPLETION_V1" };
}

/** The preparation of a V27 match's archive: what its engine starts it from, the moment included. */
function reviewsPreparation(session: TieredMatchSession) {
  assertWorld(isReviewsSession(session), "REVIEWS_ARCHIVE_SESSION");
  const s = session.setup, team = (i: 0 | 1) => ({ teamId: s.teams[i].teamId, playerIds: [...s.teams[i].playerIds], captainId: s.teams[i].captainId, keeperId: s.teams[i].keeperId });
  return {
    setupVersion: s.setupVersion, modelId: s.versions.model, gameId: s.gameId, matchId: s.matchId, seed: s.seed, format: "T20",
    selection: { groundId: s.ground.groundId, teams: [team(0), team(1)] }, moment: s.moment, startingTiredness: s.startingTiredness,
  };
}

/** World state V27's kept club match (archive V5): lifecycle archive V3's fields, from the review engine. */
function reviewsFixtureArchive(input: { completion: T20TierMatchCompletion; session: TieredMatchSession; pack: StagedRosterPack }): CompletedTieredReviewsMatchEventArchive {
  const { completion: c, session } = input;
  assertWorld(session.core.phase === "COMPLETE" && session.setup.matchId === c.matchId, "REVIEWS_ARCHIVE_SESSION");
  const scorecardSha256 = hash(projectT20Scorecard(tieredMatchView(session)));
  assertWorld(scorecardSha256 === c.scorecardSha256, "REVIEWS_ARCHIVE_SCORECARD");
  const core = CompletedTieredReviewsMatchEventArchiveCoreSchema.parse({
    archiveVersion: TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION, seasonId: c.seasonId, scheduleSha256: c.scheduleSha256, fixtureId: c.fixtureId, matchId: c.matchId,
    fixtureOrdinal: c.fixtureOrdinal, roundNumber: c.roundNumber, matchDayDate: c.matchDayDate, source: c.source, sourceCompletionSha256: c.sourceCompletionSha256,
    rosterPackSha256: hash(input.pack), preparation: reviewsPreparation(session), eventChain: tieredMatchEventChain(session), events: session.events, scorecardSha256,
    modelId: session.setup.versions.model, modelHash: session.setup.versions.modelHash,
  });
  return CompletedTieredReviewsMatchEventArchiveSchema.parse({ ...core, archiveSha256: sha256Hex(canonicalStateBytes(core)) });
}

export function tierFixtureArchive(input: { completion: T20TierMatchCompletion; session: TieredMatchSession; pack: StagedRosterPack }): CompletedLifecycleModelMatchEventArchive | CompletedTieredReviewsMatchEventArchive {
  if (isReviewsSession(input.session)) return reviewsFixtureArchive(input);
  const archive = createCompletedLifecycleMatchEventArchive({ completion: completionV1View(input.completion), session: input.session as RosterT20Session, rosterPackSha256: hash(input.pack) });
  assertWorld(archive.archiveVersion === "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V3_LIFECYCLE_MODEL", "CLUB_ARCHIVE_NOT_MODEL");
  return archive as CompletedLifecycleModelMatchEventArchive;
}

export function internationalArchive(input: { completion: T20InternationalMatchCompletion; session: TieredMatchSession; pack: StagedRosterPack }): CompletedInternationalMatchEventArchive | CompletedInternationalReviewsMatchEventArchive {
  const { completion, session } = input;
  assertWorld(session.core.phase === "COMPLETE" && session.setup.matchId === completion.matchId, "INTERNATIONAL_ARCHIVE_SESSION");
  const scorecardSha256 = hash(projectT20Scorecard(tieredMatchView(session)));
  assertWorld(scorecardSha256 === completion.scorecardSha256, "INTERNATIONAL_ARCHIVE_SCORECARD");
  const reviews = isReviewsSession(session);
  const model = reviews ? { modelId: session.setup.versions.model, modelHash: session.setup.versions.modelHash } : rosterSetupGameplayModel(session.setup as RosterT20Session["setup"]);
  assertWorld(model, "INTERNATIONAL_ARCHIVE_MODEL");
  const team = (i: 0 | 1) => ({ teamId: session.setup.teams[i].teamId, playerIds: [...session.setup.teams[i].playerIds], captainId: session.setup.teams[i].captainId, keeperId: session.setup.teams[i].keeperId });
  const core = (reviews ? CompletedInternationalReviewsMatchEventArchiveCoreSchema : CompletedInternationalMatchEventArchiveCoreSchema).parse({
    archiveVersion: reviews ? INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION : INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION, seasonId: completion.seasonId, calendarSha256: completion.calendarSha256,
    internationalFixtureId: completion.internationalFixtureId, matchId: completion.matchId, windowIndex: completion.windowIndex,
    seriesIndex: completion.seriesIndex, matchNumber: completion.matchNumber, matchDate: completion.matchDate, hostNationId: completion.hostNationId,
    awayNationId: completion.awayNationId, source: "OFFSCREEN", sourceCompletionSha256: completion.sourceCompletionSha256, rosterPackSha256: hash(input.pack),
    preparation: reviews ? reviewsPreparation(session) : RosterMatchPreparationSchema.parse({ gameId: session.setup.gameId, matchId: session.setup.matchId, seed: session.setup.seed, format: "T20",
      selection: { groundId: session.setup.ground.groundId, teams: [team(0), team(1)] } }),
    eventChain: tieredMatchEventChain(session), events: session.events, scorecardSha256, modelId: model.modelId, modelHash: model.modelHash,
  });
  return (reviews ? CompletedInternationalReviewsMatchEventArchiveSchema : CompletedInternationalMatchEventArchiveSchema).parse({ ...core, archiveSha256: sha256Hex(canonicalStateBytes(core)) });
}

/** The fixture id an archive belongs to (club fixture id or international fixture id). */
export function tieredArchiveFixtureId(archive: TieredMatchEventArchive): string {
  return archive.archiveVersion === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION || archive.archiveVersion === INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION ? archive.internationalFixtureId : archive.fixtureId;
}

// ----- Finished season record and career projection ------------------------------------------------------------------

function nationsTableRows(result: TieredSeasonResult): NationsTableRow[] {
  return result.nationsTable.map((row) => ({
    rank: row.rank, nationId: row.teamId as NationsTableRow["nationId"], played: row.played, won: row.wins, lost: row.losses, tied: row.ties,
    noResults: row.noResults, runsFor: row.runsFor, ballsFor: row.ballsFor, runsAgainst: row.runsAgainst, ballsAgainst: row.ballsAgainst, nrrX1000: row.nrrX1000,
  }));
}

function internationalPlayerRows(completions: readonly T20InternationalMatchCompletion[]): InternationalPlayerSeasonStats[] {
  const rows = new Map<string, InternationalPlayerSeasonStats>();
  for (const c of completions) {
    for (const team of c.selectedTeams) for (const id of team.playerIds) {
      const row = rows.get(id) ?? { playerId: id, nationId: team.teamId as InternationalPlayerSeasonStats["nationId"], matches: 0, runs: 0, wickets: 0 };
      assertWorld(row.nationId === team.teamId, `INTERNATIONAL_PLAYER_NATION:${id}`);
      row.matches += 1;
      rows.set(id, row);
    }
    for (const innings of c.scorecard.innings) {
      for (const [id, line] of Object.entries(innings.batting)) rows.get(id)!.runs += line.runs;
      for (const [id, line] of Object.entries(innings.bowling)) rows.get(id)!.wickets += line.wickets;
    }
  }
  return [...rows.values()].sort((a, b) => compareCodePoints(a.playerId, b.playerId));
}

function sealRecord(core: Omit<CompletedTieredSeasonRecord, "recordSha256" | "completedSeasonVersion">, version: CompletedTieredSeasonRecord["completedSeasonVersion"]): CompletedTieredSeasonRecord {
  if (version === COMPLETED_TIERED_SEASON_RECORD_VERSION) {
    const parsed = CompletedTieredSeasonRecordCoreSchema.parse({ ...core, completedSeasonVersion: version });
    return CompletedTieredSeasonRecordSchema.parse({ ...parsed, recordSha256: hash(parsed) });
  }
  if (version === COMPLETED_TIERED_SEASON_RECORD_V3_VERSION) {
    const parsed = CompletedTieredSeasonRecordV3CoreSchema.parse({ ...core, completedSeasonVersion: version });
    return CompletedTieredSeasonRecordV3Schema.parse({ ...parsed, recordSha256: hash(parsed) });
  }
  if (version === COMPLETED_TIERED_SEASON_RECORD_V4_VERSION) {
    const parsed = CompletedTieredSeasonRecordV4CoreSchema.parse({ ...core, completedSeasonVersion: version });
    return CompletedTieredSeasonRecordV4Schema.parse({ ...parsed, recordSha256: hash(parsed) });
  }
  const parsed = CompletedTieredSeasonRecordV2CoreSchema.parse({ ...core, completedSeasonVersion: version });
  return CompletedTieredSeasonRecordV2Schema.parse({ ...parsed, recordSha256: hash(parsed) });
}

/** A finished season's record (`LC_COMPLETED_TIERED_SEASON_RECORD_V1`). Club money is each club's after the season's payments. */
export function buildCompletedTieredSeasonRecord(input: {
  seasonNumber: number; calendarYear: number; completeState: TieredSeasonState | TieredSeasonStateV2 | TieredSeasonStateV3 | TieredSeasonStateV4 | TieredSeasonStateV5; result: TieredSeasonResult;
  /** Stage 4C: V2 for a world state V9 career (its completions may be user-played); V1 otherwise. */
  recordVersion?: CompletedTieredSeasonRecord["completedSeasonVersion"];
  /** Stage 9B: the season's seed, kept by record V3 (a world state V20 career) and V4 (V27) only. */
  seasonSeed?: string;
  economyDuring: { clubBudgets: readonly { teamId: string; tierId: TierId; annualWageBudgetK: number; basis: ClubSeasonFinance["basis"]; committedWagesK: number }[] };
  money: readonly TieredClubMoney[];
}): CompletedTieredSeasonRecord {
  const { completeState: state, result } = input;
  assertWorld(state.phase === "COMPLETE", "RECORD_SEASON_NOT_COMPLETE");
  const tiers = state.tiers.map((block, i): CompletedTierRecord => {
    const table = block.projection.table;
    return {
      tierId: block.tierId, scheduleSha256: block.schedule.scheduleSha256, championTeamId: table[0]!.teamId, runnerUpTeamId: table[1]!.teamId,
      table, leaders: block.projection.leaders,
      promotedTeamIds: result.end.movements.filter((m) => m.fromTierId === TIER_IDS[i] && m.direction === "PROMOTED").map((m) => m.teamId),
      relegatedTeamIds: result.end.movements.filter((m) => m.fromTierId === TIER_IDS[i] && m.direction === "RELEGATED").map((m) => m.teamId),
      completedMatches: block.completedMatches as CompletedTierRecord["completedMatches"],
    };
  }) as unknown as CompletedTieredSeasonRecord["tiers"];
  const moneyOf = new Map(input.money.map((m) => [m.teamId, m]));
  const clubFinances = [...input.economyDuring.clubBudgets].sort((a, b) => compareCodePoints(a.teamId, b.teamId)).map((b): ClubSeasonFinance => {
    const money = moneyOf.get(b.teamId);
    assertWorld(money && money.fromTierId === b.tierId, `RECORD_MONEY:${b.teamId}`);
    return {
      teamId: b.teamId, tierId: b.tierId, annualWageBudgetK: b.annualWageBudgetK, basis: b.basis, committedWagesK: b.committedWagesK,
      titleBonusK: money.titleBonusK, assistingFeeK: money.assistingFeeK, cashBalanceK: money.balanceBeforeK + money.titleBonusK + money.assistingFeeK,
    };
  });
  const recordVersion = input.recordVersion ?? COMPLETED_TIERED_SEASON_RECORD_VERSION;
  const v4 = recordVersion === COMPLETED_TIERED_SEASON_RECORD_V4_VERSION;
  const v3 = recordVersion === COMPLETED_TIERED_SEASON_RECORD_V3_VERSION || v4;
  assertWorld(v4 === (state.seasonStateVersion === TIERED_SEASON_STATE_V4_VERSION || state.seasonStateVersion === TIERED_SEASON_STATE_V5_VERSION), "RECORD_V4_SEASON_STATE");
  assertWorld(recordVersion !== COMPLETED_TIERED_SEASON_RECORD_VERSION || state.seasonStateVersion === TIERED_SEASON_STATE_VERSION, "RECORD_V1_USER_MATCH");
  assertWorld(v3 || state.seasonStateVersion !== TIERED_SEASON_STATE_V3_VERSION, "RECORD_V2_WASHOUT");
  assertWorld(v3 === (input.seasonSeed !== undefined), "RECORD_V3_SEASON_SEED");
  return sealRecord({
    ...(v3 ? { seasonSeed: input.seasonSeed } : {}),
    seasonNumber: input.seasonNumber, calendarYear: input.calendarYear,
    seasonId: state.seasonId, gameId: state.gameId, competitionId: COMPETITION.competitionId, startDate: state.careerState.startDate,
    endDate: state.careerState.finalScheduledDate, finalSeasonStateSha256: state.stateSha256, championTeamId: result.end.championTeamId, tiers,
    players: state.tiers.flatMap((block) => block.projection.players).sort((a, b) => a.playerId.localeCompare(b.playerId)),
    calendarSha256: state.calendar.calendarSha256, internationalCompletions: state.internationalCompletions, nationsTable: nationsTableRows(result),
    internationalPlayers: internationalPlayerRows(state.internationalCompletions), clubFinances,
  }, recordVersion);
}

type RawCareerPlayer = Omit<PersistentCareerPlayerStats, "battingAverageX100" | "strikeRateX100" | "bowlingAverageX100" | "economyX100" | "bowlingStrikeRateX100">;

function stripCareerPlayer(stat: PersistentCareerPlayerStats): RawCareerPlayer {
  const { battingAverageX100: _a, strikeRateX100: _b, bowlingAverageX100: _c, economyX100: _d, bowlingStrikeRateX100: _e, ...raw } = stat;
  void _a; void _b; void _c; void _d; void _e;
  return { ...raw };
}

function deriveCareerPlayer(raw: RawCareerPlayer): PersistentCareerPlayerStats {
  return {
    ...raw,
    battingAverageX100: raw.dismissals === 0 ? null : roundPositiveRatio(BigInt(raw.runs) * 100n, BigInt(raw.dismissals)),
    strikeRateX100: raw.ballsFaced === 0 ? null : roundPositiveRatio(BigInt(raw.runs) * 10000n, BigInt(raw.ballsFaced)),
    bowlingAverageX100: raw.bowlingWickets === 0 ? null : roundPositiveRatio(BigInt(raw.bowlingRunsConceded) * 100n, BigInt(raw.bowlingWickets)),
    economyX100: raw.bowlingLegalBalls === 0 ? null : roundPositiveRatio(BigInt(raw.bowlingRunsConceded) * 600n, BigInt(raw.bowlingLegalBalls)),
    bowlingStrikeRateX100: raw.bowlingWickets === 0 ? null : roundPositiveRatio(BigInt(raw.bowlingLegalBalls) * 100n, BigInt(raw.bowlingWickets)),
  };
}

/** Projections `applyCompletionToPlayerMap`: one club completion into career statistics. */
function applyCareerPlayers(players: Map<string, RawCareerPlayer>, seenThisSeason: Set<string>, completion: T20TierMatchCompletion): void {
  const selected = new Map<string, string>();
  for (const team of completion.selectedTeams) {
    for (const playerId of team.playerIds) {
      assertWorld(!selected.has(playerId), `CAREER_PLAYER_SELECTED_TWICE:${playerId}`);
      selected.set(playerId, team.teamId);
      const existing = players.get(playerId);
      if (existing) {
        if (seenThisSeason.has(playerId)) assertWorld(existing.teamId === team.teamId, `CAREER_PLAYER_TEAM_MISMATCH:${playerId}`);
        else existing.teamId = team.teamId;
      } else {
        players.set(playerId, {
          playerId, teamId: team.teamId, seasonsPlayed: 0, matches: 0, battingInnings: 0, notOuts: 0, runs: 0, dismissals: 0, ballsFaced: 0, fours: 0, sixes: 0,
          fifties: 0, hundreds: 0, ducks: 0, highScoreRuns: 0, highScoreNotOut: false, bowlingInnings: 0, bowlingRunsConceded: 0, bowlingLegalBalls: 0,
          bowlingWickets: 0, maidens: 0, bestBowlingWickets: 0, bestBowlingRuns: null,
        });
      }
      if (!seenThisSeason.has(playerId)) { seenThisSeason.add(playerId); players.get(playerId)!.seasonsPlayed += 1; }
      players.get(playerId)!.matches += 1;
    }
  }
  for (const innings of completion.scorecard.innings) {
    for (const [playerId, line] of Object.entries(innings.batting)) {
      assertWorld(selected.get(playerId) === innings.battingTeamId, `CAREER_BATTING_NOT_SELECTED:${playerId}`);
      const stat = players.get(playerId)!;
      if (line.ballsFaced > 0 || line.dismissed || line.runs > 0) {
        const hadPrevious = stat.battingInnings > 0;
        const notOut = !line.dismissed;
        stat.battingInnings += 1;
        if (notOut) stat.notOuts += 1;
        if (line.runs === 0 && line.dismissed) stat.ducks += 1;
        if (line.runs >= 100) stat.hundreds += 1;
        else if (line.runs >= 50) stat.fifties += 1;
        const better = !hadPrevious || (line.runs !== stat.highScoreRuns ? line.runs > stat.highScoreRuns : notOut && !stat.highScoreNotOut);
        if (better) { stat.highScoreRuns = line.runs; stat.highScoreNotOut = notOut; }
      }
      stat.runs += line.runs; stat.dismissals += line.dismissed ? 1 : 0; stat.ballsFaced += line.ballsFaced; stat.fours += line.fours; stat.sixes += line.sixes;
    }
    for (const [playerId, line] of Object.entries(innings.bowling)) {
      assertWorld(selected.get(playerId) === innings.bowlingTeamId, `CAREER_BOWLING_NOT_SELECTED:${playerId}`);
      const stat = players.get(playerId)!;
      if (line.legalBalls > 0 || line.runsConceded > 0 || line.wickets > 0) {
        stat.bowlingInnings += 1;
        const better = stat.bestBowlingRuns === null || (line.wickets !== stat.bestBowlingWickets ? line.wickets > stat.bestBowlingWickets : line.runsConceded < stat.bestBowlingRuns);
        if (better) { stat.bestBowlingWickets = line.wickets; stat.bestBowlingRuns = line.runsConceded; }
      }
      stat.bowlingRunsConceded += line.runsConceded; stat.bowlingLegalBalls += line.legalBalls; stat.bowlingWickets += line.wickets; stat.maidens += line.maidens;
    }
  }
}

/** Projections `applyMatchToTeamHistory`: one club completion into the clubs' career rows. Stage 9B: a wash-out is a no result. */
function applyTeamHistory(teams: Map<string, TieredTeamHistoryRow>, completion: TieredSeasonCompletion): void {
  const home = teams.get(completion.homeTeamId), away = teams.get(completion.awayTeamId);
  assertWorld(home && away, `CAREER_UNKNOWN_TEAM:${completion.fixtureId}`);
  home.played += 1; away.played += 1;
  if (!tierFixturePlayed(completion)) {
    home.noResults += 1; away.noResults += 1; home.points += 1; away.points += 1;
    return;
  }
  const result = completion.scorecard.result;
  if (result.kind === "WIN") {
    if (result.winnerTeamId === completion.homeTeamId) { home.wins += 1; home.points += 2; away.losses += 1; }
    else { assertWorld(result.winnerTeamId === completion.awayTeamId, `CAREER_INVALID_WINNER:${completion.fixtureId}`); away.wins += 1; away.points += 2; home.losses += 1; }
  } else if (result.kind === "TIE") { home.ties += 1; away.ties += 1; home.points += 1; away.points += 1; }
  else { home.noResults += 1; away.noResults += 1; home.points += 1; away.points += 1; }
  if (result.kind !== "NO_RESULT") {
    const h = completion.scorecard.innings.findIndex((inn) => inn.battingTeamId === completion.homeTeamId);
    const a = completion.scorecard.innings.findIndex((inn) => inn.battingTeamId === completion.awayTeamId);
    assertWorld(h >= 0 && a >= 0, `CAREER_INNINGS_TEAM:${completion.fixtureId}`);
    const hi = netRunRateInnings(completion, h as 0 | 1), ai = netRunRateInnings(completion, a as 0 | 1), hb = hi.balls, ab = ai.balls;
    if (hb > 0 && ab > 0) {
      home.runsFor += hi.runs; home.ballsFor += hb; home.runsAgainst += ai.runs; home.ballsAgainst += ab;
      away.runsFor += ai.runs; away.ballsFor += ab; away.runsAgainst += hi.runs; away.ballsAgainst += hb;
    }
  }
}

function careerLeaders(players: readonly PersistentCareerPlayerStats[]): SeasonLeaderboards {
  const top = (entries: { playerId: string; teamId: string; value: number }[]) =>
    entries.filter((e) => e.value > 0).sort((a, b) => b.value - a.value || compareCodePoints(a.playerId, b.playerId)).slice(0, 10);
  return {
    runs: top(players.map((p) => ({ playerId: p.playerId, teamId: p.teamId, value: p.runs }))),
    wickets: top(players.map((p) => ({ playerId: p.playerId, teamId: p.teamId, value: p.bowlingWickets }))),
  };
}

function sealCareerProjection(core: TieredCareerProjectionCore): TieredCareerProjection {
  const parsed = TieredCareerProjectionCoreSchema.parse(core);
  return TieredCareerProjectionSchema.parse({ ...parsed, projectionSha256: hash(parsed) });
}

export function emptyTieredCareerProjection(worldId: string): TieredCareerProjection {
  const teamIds = [...COMPETITION.teamIds].sort(compareCodePoints);
  return sealCareerProjection({
    careerProjectionVersion: PERSISTENT_CAREER_PROJECTION_TIERED_VERSION, worldId, completedSeasonCount: 0, activeSeasonNumber: 1,
    activeSeasonMatchesApplied: 0, activeSeasonInternationalsApplied: 0, totalMatchesApplied: 0, totalInternationalsApplied: 0, rollOfHonour: [],
    teamHistory: teamIds.map((teamId) => ({
      teamId, seasonsCompleted: 0, titles: 0, runnerUpFinishes: 0, played: 0, wins: 0, losses: 0, ties: 0, noResults: 0, points: 0, runsFor: 0, ballsFor: 0,
      runsAgainst: 0, ballsAgainst: 0, tierTitles: [0, 0, 0], seasonsInTier: [0, 0, 0], promotions: 0, relegations: 0,
    })),
    players: [], leaders: { runs: [], wickets: [] },
  });
}

/** The career projection with one more finished season applied (club matches only; internationals are counted). */
export function applyTieredSeasonToCareerProjection(previous: TieredCareerProjection, record: CompletedTieredSeasonRecord): TieredCareerProjection {
  assertWorld(record.seasonNumber === previous.completedSeasonCount + 1 && previous.activeSeasonNumber === record.seasonNumber, "CAREER_SEASON_ORDER");
  const teams = new Map(previous.teamHistory.map((row) => [row.teamId, { ...row, tierTitles: [...row.tierTitles], seasonsInTier: [...row.seasonsInTier] } as TieredTeamHistoryRow]));
  const players = new Map(previous.players.map((p) => [p.playerId, stripCareerPlayer(p)]));
  const seen = new Set<string>();
  record.tiers.forEach((tier, i) => {
    for (const row of tier.table) {
      const team = teams.get(row.teamId)!;
      team.seasonsCompleted += 1;
      (team.seasonsInTier as number[])[i]! += 1;
    }
    (teams.get(tier.championTeamId)!.tierTitles as number[])[i]! += 1;
    for (const id of tier.promotedTeamIds) teams.get(id)!.promotions += 1;
    for (const id of tier.relegatedTeamIds) teams.get(id)!.relegations += 1;
  });
  teams.get(record.tiers[0].championTeamId)!.titles += 1;
  teams.get(record.tiers[0].runnerUpTeamId)!.runnerUpFinishes += 1;
  const ordered = record.tiers.flatMap((tier) => tier.completedMatches as readonly TieredSeasonCompletion[])
    .sort((a, b) => a.fixtureOrdinal - b.fixtureOrdinal || compareCodePoints(a.fixtureId, b.fixtureId));
  for (const completion of ordered) {
    applyTeamHistory(teams, completion);
    if (tierFixturePlayed(completion)) applyCareerPlayers(players, seen, completion);
  }
  const careerPlayers = [...players.values()].map(deriveCareerPlayer).sort((a, b) => compareCodePoints(a.playerId, b.playerId));
  const seasonLeaderboards = seasonLeaders(record.players);
  const roll: TieredRollOfHonourEntry = {
    seasonNumber: record.seasonNumber, calendarYear: record.calendarYear, seasonId: record.seasonId, championTeamId: record.championTeamId,
    runnerUpTeamId: record.tiers[0].runnerUpTeamId, tierChampionTeamIds: [record.tiers[0].championTeamId, record.tiers[1].championTeamId, record.tiers[2].championTeamId],
    promotedTeamIds: record.tiers.flatMap((t) => t.promotedTeamIds), relegatedTeamIds: record.tiers.flatMap((t) => t.relegatedTeamIds),
    leadingRunScorer: seasonLeaderboards.runs[0] ?? null, leadingWicketTaker: seasonLeaderboards.wickets[0] ?? null, finalSeasonStateSha256: record.finalSeasonStateSha256,
  };
  return sealCareerProjection({
    careerProjectionVersion: PERSISTENT_CAREER_PROJECTION_TIERED_VERSION, worldId: previous.worldId, completedSeasonCount: previous.completedSeasonCount + 1,
    activeSeasonNumber: previous.activeSeasonNumber + 1, activeSeasonMatchesApplied: 0, activeSeasonInternationalsApplied: 0,
    totalMatchesApplied: previous.totalMatchesApplied + ordered.length, totalInternationalsApplied: previous.totalInternationalsApplied + record.internationalCompletions.length,
    rollOfHonour: [...previous.rollOfHonour, roll], teamHistory: [...teams.values()].sort((a, b) => compareCodePoints(a.teamId, b.teamId)),
    players: careerPlayers, leaders: careerLeaders(careerPlayers),
  });
}

// ----- World state ---------------------------------------------------------------------------------------------------

export function sealTieredWorldState(core: PersistentWorldStateV8Lifecycle3Core): PersistentWorldStateV8Lifecycle3 {
  const parsed = PersistentWorldStateV8Lifecycle3CoreSchema.parse(core);
  return PersistentWorldStateV8Lifecycle3Schema.parse({ ...parsed, stateSha256: hash(parsed) });
}

/** The fields of any season opening before its hash (stage 7A: V11 adds the scouting state and economy V3). */
export type TieredOpeningCoreInput = Omit<PersistentWorldStateV8Lifecycle3Core, "worldStateVersion" | "economy" | "worldIdentity" | "lifecycle" | "currentSeason"> & {
  /** Season state V4 in world state V27 only. */
  currentSeason: TieredOpenSeason;
  worldStateVersion: TieredOpeningState["worldStateVersion"]; economy: TieredEconomyState; scouting?: TieredScoutingState;
  /** Stage E2b: identity V3 and lifecycle V4 in world state V19 only (the schemas of earlier versions refuse them). */
  worldIdentity: TieredWorldIdentity; lifecycle: TieredLifecycleState;
  /** Plan step 6: world state V12 only. */
  lastAuction?: TieredAuctionRecordV1 | null;
  /** Stage 7F: world state V14 only; stage 8A: V15 too (record V2 once a V15 season has ended); stage 8B: V3 in V17. */
  lastRenewals?: TieredRenewalRecordV1 | TieredRenewalRecordV2 | TieredRenewalRecordV3 | null;
  /** Stage 8A: world state V15 only (and V16); stage 8B: morale state V2 in V17; stage 8C: morale state V3 in V18. */
  morale?: TieredMoraleState;
  /** The optional name layer: world state V16 only; stage 8B: V17 too, the layer or null. */
  nameLayer?: TieredV27NameLayerRef | null;
  /** World state V22 and later only: the star players the career started with, or null (V25 and V26: from the second pack; V27: from the third). */
  featuredPlayers?: TieredFeaturedPlayersRef | TieredFeaturedPlayersRefV2 | TieredFeaturedPlayersRefV3 | null;
  /** World state V25 and V26 only: the abilities list the career started with, or null. */
  abilities?: TieredAbilitiesRef | null;
  /** Stage 9B: world state V20 and V21: the weather rules the career plays by. */
  weather?: TieredWeatherRef;
  /** World state V21, V22 and V24: the remembered batting order, or null. */
  userOrder?: TieredUserOrderV1 | null;
  /** World state V27 only: the managed club's matches before this season, and the block of 23 still owed its moment. */
  matchesBefore?: number; owedBlock?: number | null;
  /** World state V28 only: the real nation pack and the ranking at each season's end. */
  nations?: TieredCareerNations;
};

/** The managed club's squad at an opening, or null without a managed club. */
function managedSquadOf(opening: Pick<TieredOpeningState, "controlledTeamId" | "lifecycle">): Player[] | null {
  const world = opening.lifecycle.activeWorld;
  const team = world.teams.find((t) => t.teamId === opening.controlledTeamId);
  if (!team) return null;
  const squad = new Set(team.squadIds);
  return world.players.filter((p) => squad.has(p.playerId));
}

/** Refuses a remembered order that does not fit the managed club's squad (`tieredUserOrderProblem`). */
function assertUserOrder(order: TieredUserOrderV1 | null, opening: Pick<TieredOpeningState, "controlledTeamId" | "lifecycle">): void {
  const problem = tieredUserOrderProblem(order, managedSquadOf(opening));
  assertWorld(problem === null, `USER_ORDER_${problem}`);
}

/** Stage 4C: seals a season opening in the version its core names (world state V8 with lifecycle V3, V9, V10 (stage 5E) or V11 (stage 7A)). */
export function sealTieredOpeningState(core: TieredOpeningCoreInput): TieredOpeningState {
  // World state V22 is V21 with either name layer (or none) and the career's star players (or none).
  // World state V24 has V22's fields (its internationals are captained by fixture captain V3).
  // World state V25 has V24's fields with the abilities list and the second star pack in place of the first.
  // World state V26 has V25's fields (its club fixtures are captained by fixture captain V3 too).
  // World state V27 has V26's fields with season state V4, the third star pack and the count behind the career's moments.
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION || core.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION || core.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || core.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || core.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || core.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION) {
    // World state V28 has V27's fields with season state V5, the third name layer always and the nations.
    const v28 = core.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;
    const v27 = core.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || v28;
    assertWorld(v28 || core.nations === undefined, "NATIONS_ONLY_IN_WORLD_STATE_V28");
    const v26 = core.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION;
    const v25 = core.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION;
    assertWorld(v27 || v26 || v25 || core.abilities === undefined, "ABILITIES_ONLY_IN_WORLD_STATE_V25");
    const v24 = core.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION;
    const v22 = (v28 ? PersistentWorldStateV28CoreSchema : v27 ? PersistentWorldStateV27CoreSchema : v26 ? PersistentWorldStateV26CoreSchema : v25 ? PersistentWorldStateV25CoreSchema : v24 ? PersistentWorldStateV24CoreSchema : PersistentWorldStateV22CoreSchema).parse(core);
    const layerRef = v22.nameLayer === null ? null : canonicalJson(v22.nameLayer);
    assertWorld(layerRef === null || layerRef === canonicalJson(tieredNameLayerRef()) || layerRef === canonicalJson(tieredNameLayerV2Ref()) || (v27 && layerRef === canonicalJson(tieredNameLayerV3Ref())), "NAME_LAYER_NOT_PINNED");
    if (v22.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || v22.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || v22.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || v22.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION) {
      assertTieredAbilities(v22.abilities, v22.featuredPlayers);
      // The altered names and the abilities come together: neither is of any use without the other.
      assertWorld((v22.abilities === null) === (layerRef !== canonicalJson(tieredNameLayerV2Ref()) && layerRef !== canonicalJson(tieredNameLayerV3Ref())), "ABILITIES_NEED_THE_DEFAULT_NAMES");
    } else assertTieredFeaturedPlayers(v22.featuredPlayers);
    tieredWeatherConfigOf(v22.weather);
    assertWorldEditLifecycle(v22.worldIdentity, v22.lifecycle);
    assertUserOrder(v22.userOrder, v22);
    if (v22.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION) {
      assertWorld(canonicalJson(v22.nations.pack) === canonicalJson(newCareerNations().pack), "NATION_PACK_NOT_PINNED");
      assertWorld(v22.nations.seasonRankings.length === v22.currentSeasonNumber - 1, "NATION_RANKING_SEASONS");
      assertWorld(v22.worldIdentity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION, "REAL_NATIONS_ON_AN_EDITED_WORLD");
    }
    return (v28 ? PersistentWorldStateV28Schema : v27 ? PersistentWorldStateV27Schema : v26 ? PersistentWorldStateV26Schema : v25 ? PersistentWorldStateV25Schema : v24 ? PersistentWorldStateV24Schema : PersistentWorldStateV22Schema).parse({ ...v22, stateSha256: hash(v22) });
  }
  assertWorld(core.abilities === undefined, "ABILITIES_ONLY_IN_WORLD_STATE_V25");
  assertWorld(core.featuredPlayers === undefined, "FEATURED_PLAYERS_ONLY_IN_WORLD_STATE_V22");
  // World state V21 is V20 with the remembered batting order, which must fit the managed club's squad.
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION) {
    const v21 = PersistentWorldStateV21CoreSchema.parse(core);
    assertWorld(v21.nameLayer === null || canonicalJson(v21.nameLayer) === canonicalJson(tieredNameLayerRef()), "NAME_LAYER_NOT_PINNED");
    tieredWeatherConfigOf(v21.weather);
    assertWorldEditLifecycle(v21.worldIdentity, v21.lifecycle);
    assertUserOrder(v21.userOrder, v21);
    return PersistentWorldStateV21Schema.parse({ ...v21, stateSha256: hash(v21) });
  }
  assertWorld(core.userOrder === undefined, "USER_ORDER_ONLY_IN_WORLD_STATE_V21");
  // Stage 9B: world state V20 is V19 with the pinned weather rules (wash-outs).
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION) {
    const v20 = PersistentWorldStateV20CoreSchema.parse(core);
    assertWorld(v20.nameLayer === null || canonicalJson(v20.nameLayer) === canonicalJson(tieredNameLayerRef()), "NAME_LAYER_NOT_PINNED");
    tieredWeatherConfigOf(v20.weather);
    assertWorldEditLifecycle(v20.worldIdentity, v20.lifecycle);
    return PersistentWorldStateV20Schema.parse({ ...v20, stateSha256: hash(v20) });
  }
  assertWorld(core.weather === undefined, "WEATHER_ONLY_IN_WORLD_STATE_V20");
  // Stage E2b: world state V19 is V18 with identity V2 or V3 and lifecycle V3 or V4 (a career from a world edit set).
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION) {
    const v19 = PersistentWorldStateV19CoreSchema.parse(core);
    assertWorld(v19.nameLayer === null || canonicalJson(v19.nameLayer) === canonicalJson(tieredNameLayerRef()), "NAME_LAYER_NOT_PINNED");
    assertWorldEditLifecycle(v19.worldIdentity, v19.lifecycle);
    return PersistentWorldStateV19Schema.parse({ ...v19, stateSha256: hash(v19) });
  }
  // Stage 8C: world state V18 is V17 with morale state V3 (press conferences).
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION) {
    const v18 = PersistentWorldStateV18CoreSchema.parse(core);
    assertWorld(v18.nameLayer === null || canonicalJson(v18.nameLayer) === canonicalJson(tieredNameLayerRef()), "NAME_LAYER_NOT_PINNED");
    return PersistentWorldStateV18Schema.parse({ ...v18, stateSha256: hash(v18) });
  }
  // Stage 8B: world state V17 is V15 with morale state V2 (traits) and the name layer, null or the pinned layer.
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION) {
    const v17 = PersistentWorldStateV17CoreSchema.parse(core);
    assertWorld(v17.nameLayer === null || canonicalJson(v17.nameLayer) === canonicalJson(tieredNameLayerRef()), "NAME_LAYER_NOT_PINNED");
    return PersistentWorldStateV17Schema.parse({ ...v17, stateSha256: hash(v17) });
  }
  // The name layer: world state V16 is V15 with a reference to the pinned name layer (presentation only).
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION) {
    const v16 = PersistentWorldStateV16CoreSchema.parse(core);
    assertWorld(canonicalJson(v16.nameLayer) === canonicalJson(tieredNameLayerRef()), "NAME_LAYER_NOT_PINNED");
    return PersistentWorldStateV16Schema.parse({ ...v16, stateSha256: hash(v16) });
  }
  assertWorld(core.nameLayer === undefined, "NAME_LAYER_ONLY_IN_WORLD_STATE_V16");
  assertWorld(core.lastRenewals?.renewalVersion !== "LC_TIERED_RENEWAL_RECORD_V3", "RENEWAL_RECORD_V3_ONLY_IN_WORLD_STATE_V17");
  // Stage 8A: world state V15 is V14 with the morale state.
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION) {
    const v15 = PersistentWorldStateV15CoreSchema.parse(core);
    return PersistentWorldStateV15Schema.parse({ ...v15, stateSha256: hash(v15) });
  }
  assertWorld(core.morale === undefined && core.lastRenewals?.renewalVersion !== "LC_TIERED_RENEWAL_RECORD_V2", "MORALE_ONLY_IN_WORLD_STATE_V15");
  // Stage 7F: world state V14 is V13 with the record of the last renewals.
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION) {
    const v14 = PersistentWorldStateV14CoreSchema.parse(core);
    return PersistentWorldStateV14Schema.parse({ ...v14, stateSha256: hash(v14) });
  }
  assertWorld(core.lastRenewals === undefined, "RENEWALS_ONLY_IN_WORLD_STATE_V14");
  // Stage 7D: world state V13 is V12 with the scouting state V2 (targets).
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION) {
    const v13 = PersistentWorldStateV13CoreSchema.parse(core);
    return PersistentWorldStateV13Schema.parse({ ...v13, stateSha256: hash(v13) });
  }
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION) {
    const v12 = PersistentWorldStateV12CoreSchema.parse(core);
    return PersistentWorldStateV12Schema.parse({ ...v12, stateSha256: hash(v12) });
  }
  assertWorld(core.lastAuction === undefined && core.economy.economyVersion !== SQUAD_ECONOMY_STATE_V4_VERSION, "AUCTION_ONLY_IN_WORLD_STATE_V12");
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION) {
    const v11 = PersistentWorldStateV11CoreSchema.parse(core);
    return PersistentWorldStateV11Schema.parse({ ...v11, stateSha256: hash(v11) });
  }
  assertWorld(core.scouting === undefined && core.economy.economyVersion !== SQUAD_ECONOMY_STATE_V3_VERSION, "SCOUTING_ONLY_IN_WORLD_STATE_V11");
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION) return sealTieredWorldState(core as PersistentWorldStateV8Lifecycle3Core);
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V10_VERSION) {
    const v10 = PersistentWorldStateV10CoreSchema.parse(core);
    return PersistentWorldStateV10Schema.parse({ ...v10, stateSha256: hash(v10) });
  }
  const parsed = PersistentWorldStateV9CoreSchema.parse(core);
  return PersistentWorldStateV9Schema.parse({ ...parsed, stateSha256: hash(parsed) });
}

/**
 * Stage 4C: whether a save belongs to a career whose user plays the club's own tier fixtures: world state V9, or V10
 * (stage 5E), which plays as V9 does.
 */
export function tieredSaveAllowsUserMatches(state: TieredCareerSaveState): boolean {
  return playsAsV9(openingOfTieredSave(state)) && openingOfTieredSave(state).controlledTeamId !== null;
}

/**
 * Stage 5E: world state V10 has V9's fields and rules (user matches, record V2, progress V2); only its storage differs.
 * Stage 7A: world state V11 plays its seasons as V10 does; its rollover adds scouting.
 */
function playsAsV9(opening: TieredOpeningState): boolean {
  return opening.worldStateVersion === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION || opening.worldStateVersion === PERSISTENT_WORLD_STATE_V10_VERSION ||
    hasScouting(opening);
}

/** Stage 7A: world state V11 has scouting; plan step 6: V12 has scouting and the auction; stage 7D: V13 adds targets. */
const hasScouting = (opening: TieredOpeningState): opening is PersistentWorldStateV11 | PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION || opening.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION || hasTargets(opening);
/** Stage 7D: world state V13 has targeted scouting; stage 7F: V14 too. */
const hasTargets = (opening: TieredOpeningState): opening is PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION || hasRenewals(opening);
/** Stage 7F: world state V14 has the managed club's own renewals; stage 8A: V15 too. */
const hasRenewals = (opening: TieredOpeningState): opening is PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION || hasMorale(opening);
/** Stage 8A: world state V15 has morale, club captains and named friends and rivals; stage 8B: V17 too, with traits. */
const hasMorale = (opening: TieredOpeningState): opening is PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION || opening.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION || hasTraits(opening);
/** Stage 8B: world state V17 has personality traits (morale state V2); stage 8C: V18 too (morale state V3). */
const hasTraits = (opening: TieredOpeningState): opening is PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION || hasPress(opening);
/** Stage 8C: world state V18 has press conferences. */
const hasPress = (opening: TieredOpeningState): opening is PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION || hasWorldEdit(opening);
/** Stage E2b: world state V19 takes a world edit set (identity V3, lifecycle V4); stage 9B: V20 too. */
const hasWorldEdit = (opening: TieredOpeningState): opening is PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION || hasWashouts(opening);
/** Stage 9B: world state V20 has wash-outs; V21 too. */
const hasWashouts = (opening: TieredOpeningState): opening is PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION || hasUserOrder(opening);
/** World state V21 remembers the user's batting order; V22 too. */
const hasUserOrder = (opening: TieredOpeningState): opening is PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION || hasNamesV2(opening);
/** World state V22 may show the second name layer and hold the two star players; V24 too. */
const hasNamesV2 = (opening: TieredOpeningState): opening is PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION || hasInternationalCaptainV3(opening);
/** World state V24's internationals are captained by `LC_FIXTURE_CAPTAIN_V3` (owner item 283); V25's and V26's too. */
const hasInternationalCaptainV3 = (opening: TieredOpeningState): opening is PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION || hasAbilities(opening);
/** World state V25 may start its players with the abilities their names suggest; V26 too. */
const hasAbilities = (opening: TieredOpeningState): opening is PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || hasClubCaptainV3(opening);
/** World state V26's club fixtures are captained by `LC_FIXTURE_CAPTAIN_V3` too (owner item 351); every new three-tier career starts on it. */
const hasClubCaptainV3 = (opening: TieredOpeningState): opening is PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || hasReviews(opening);
/** World state V27 plays every match on `calibrated-t20-06` with umpire reviews, and gives the managed club's own matches moments (ADR 054). */
const hasReviews = (opening: TieredOpeningState): opening is PersistentWorldStateV27 | PersistentWorldStateV28 => opening.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || hasRealNations(opening);
/** World state V28's internationals are played between real nations (owner decision 274). */
const hasRealNations = (opening: TieredOpeningState): opening is PersistentWorldStateV28 => opening.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;

/** The ranking and nation pack reference of a save's career, as its season opened, or null for a career between the invented nations. */
export function tieredSaveNations(state: TieredCareerSaveState): TieredCareerNations | null {
  const opening = openingOfTieredSave(state);
  return hasRealNations(opening) ? opening.nations : null;
}

/** Each player's nation in a save's career, on the nation pack it plays; null for a country outside the programme. */
export function tieredSaveNationOf(state: TieredCareerSaveState, nationPack: AnyNationPack): (playerId: string) => NationId | null {
  const opening = openingOfTieredSave(state);
  return careerNationOf(nationPack, careerNationality(opening.nationalityLedger, opening.worldIdentity), hasNamesV2(opening) ? opening.featuredPlayers : null);
}

/** A V28 season's input beyond the pack; nothing for any other. The pack given must be the one the career names. */
function realNationsInput(state: TieredOpeningState, nationPack: AnyNationPack): Readonly<{ realNations?: TieredRealNationsInput }> {
  assertWorld(hasRealNations(state) === isRealNationPack(nationPack), "NATION_PACK_OF_ANOTHER_VERSION");
  if (!hasRealNations(state) || !isRealNationPack(nationPack)) return {};
  return { realNations: { openingRanking: openingNationRanking(nationPack, state.nations), baseSeed: state.worldIdentity.baseSeed, calendarYear: state.currentCalendarYear, featured: state.featuredPlayers } };
}

/** What a career's elevens are picked and ordered by beyond ratings: for `positions` inputs, empty without an abilities list. */
function positionsOf(opening: TieredOpeningState): Readonly<{ positions?: TieredSelectionPositions }> {
  return hasAbilities(opening) && opening.abilities ? { positions: tieredSelectionPositions(opening.abilities, opening.featuredPlayers) } : {};
}

/** The selection positions of a save's career, for the screens; null for a career without the abilities list. */
export function tieredSavePositions(state: TieredCareerSaveState): TieredSelectionPositions | null {
  return positionsOf(openingOfTieredSave(state)).positions ?? null;
}

/** The shown names a career has of its own, by player id, over its name layer: its star players and, in V25, its new spellings. */
export function tieredSaveOwnNames(state: TieredCareerSaveState): ReadonlyMap<string, string> {
  const opening = openingOfTieredSave(state);
  if (hasAbilities(opening)) return tieredAbilitiesNames(opening.abilities, opening.featuredPlayers);
  return tieredFeaturedNames(hasNamesV2(opening) ? opening.featuredPlayers : null);
}

/**
 * Whether a save's career shows the optional name layer (world state V16, or V17 with a layer), and the layer it names;
 * null otherwise.
 */
export function tieredSaveNameLayer(state: TieredCareerSaveState): TieredV27NameLayerRef | null {
  const opening = openingOfTieredSave(state);
  return opening.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION || hasTraits(opening) ? opening.nameLayer : null;
}
/** Plan step 6: world state V12 holds the pre-season auction; stage 7D: V13 too; stage 7F: V14 too. */
const hasAuction = (opening: TieredOpeningState): opening is PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 =>
  opening.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION || hasTargets(opening);

/** Stage 7A: whether a save's career has scouted estimates (world state V11, or V12 from plan step 6). */
export function tieredSaveHasScouting(state: TieredCareerSaveState): boolean {
  return hasScouting(openingOfTieredSave(state));
}

/** Plan step 6: whether a save's career holds a pre-season auction at each rollover (world state V12). */
export function tieredSaveHasAuction(state: TieredCareerSaveState): boolean {
  return hasAuction(openingOfTieredSave(state));
}

/** Stage 7D: whether a save's career has targeted scouting (world state V13 or V14). */
export function tieredSaveHasTargets(state: TieredCareerSaveState): boolean {
  return hasTargets(openingOfTieredSave(state));
}

/** Stage 7F: whether a save's career has the managed club's own renewals at each season end (world state V14 or V15). */
export function tieredSaveHasRenewals(state: TieredCareerSaveState): boolean {
  return hasRenewals(openingOfTieredSave(state));
}

/** Stage 8A: whether a save's career has morale, club captains and named friends and rivals (world state V15). */
export function tieredSaveHasMorale(state: TieredCareerSaveState): boolean {
  return hasMorale(openingOfTieredSave(state));
}

/** Stage 8B: whether a save's career has personality traits (world state V17). */
export function tieredSaveHasTraits(state: TieredCareerSaveState): boolean {
  return hasTraits(openingOfTieredSave(state));
}

/** Stage 8C: whether a save's career has press conferences (world state V18). */
export function tieredSaveHasPress(state: TieredCareerSaveState): boolean {
  return hasPress(openingOfTieredSave(state));
}

/** Stage 9B: whether a save's career has wash-outs and forecasts (world state V20). */
export function tieredSaveHasWashouts(state: TieredCareerSaveState): boolean {
  return hasWashouts(openingOfTieredSave(state));
}

/** Whether a save's career remembers the user's batting order (world state V21). */
export function tieredSaveHasUserOrder(state: TieredCareerSaveState): boolean {
  return hasUserOrder(openingOfTieredSave(state));
}

/** The remembered order as it stands in a save: a match-day save's own, else the opening's; null when there is none. */
export function tieredSaveUserOrder(state: TieredCareerSaveState): TieredUserOrderV1 | null {
  return "userOrder" in state ? state.userOrder : null;
}

/** The managed club's captain this season, or null for a career without named captains. */
export function tieredSaveClubCaptain(state: TieredCareerSaveState): string | null {
  const opening = openingOfTieredSave(state);
  return hasMorale(opening) ? opening.morale.captains.find(([teamId]) => teamId === opening.controlledTeamId)?.[1] ?? null : null;
}

/** Whether a save's career has umpire reviews, moments and the bowling model that chooses each ball (world state V27). */
export function tieredSaveHasReviews(state: TieredCareerSaveState): boolean {
  return hasReviews(openingOfTieredSave(state));
}

/** World state V27: how many league matches the managed club has played, and the block still owed its moment; null for any other career. */
export function tieredSaveMomentCount(state: TieredCareerSaveState): TieredMomentCount | null {
  const opening = openingOfTieredSave(state);
  if (!hasReviews(opening)) return null;
  return tieredMomentCount({ careerId: opening.careerId, managedTeamId: opening.controlledTeamId, reviews: { matchesBefore: opening.matchesBefore, owedBlock: opening.owedBlock } },
    isTieredMatchDayState(state) ? state.progress.tierCompletions : []);
}

/** The model a career's matches are played on: V27's own, or the one given (`calibrated-t20-03` without). */
function modelOf(worldStateVersion: string | undefined, model: RosterGameplayModel | undefined): RosterGameplayModel | undefined {
  if (worldStateVersion !== PERSISTENT_WORLD_STATE_V27_VERSION && worldStateVersion !== PERSISTENT_WORLD_STATE_V28_VERSION) return model;
  assertWorld(model === undefined || canonicalJson(model) === canonicalJson(TIERED_REVIEWS_GAMEPLAY_MODEL), "WORLD_STATE_V27_MODEL");
  return TIERED_REVIEWS_GAMEPLAY_MODEL;
}

/** Stage 9B: the current season's weather of a save, or null for a career without wash-outs. */
export function tieredSaveWeather(state: TieredCareerSaveState): TieredSeasonWeather | null {
  const opening = openingOfTieredSave(state);
  return hasWashouts(opening) ? { config: tieredWeatherConfigOf(opening.weather), seasonSeed: opening.currentSeasonSeed, seasonNumber: opening.currentSeasonNumber } : null;
}

/** Stage 9B: a fixture and its public forecast band; nothing of the draw. */
export type TieredFixtureForecast = Readonly<{ fixtureId: string; band: TieredForecastBand }>;

/**
 * Stage 9B: the forecasts of the managed club's tier for its next match day with a club fixture. Computer clubs get the
 * same bands and use none of them. Empty without wash-outs, a managed club or a fixture left. Worked out here, never saved.
 */
export function tieredNextForecasts(state: TieredCareerSaveState): readonly TieredFixtureForecast[] {
  const weather = tieredSaveWeather(state);
  const opening = openingOfTieredSave(state);
  const team = opening.controlledTeamId;
  if (weather === null || team === null) return [];
  const last = isTieredMatchDayState(state) ? state.progress.lastPlayedDate : null;
  const left = opening.currentSeason.tiers.find((t) => t.teamIds.includes(team))!.schedule.fixtures.filter((f) => last === null || f.matchDayDate > last);
  const date = left.map((f) => f.matchDayDate).sort()[0];
  return left.filter((f) => f.matchDayDate === date).map((f) => ({ fixtureId: f.fixtureId, band: tieredFixtureForecast(weather, f.fixtureId) }));
}

/**
 * Stage 9B: checks a finished season's record V3 against its seed: each tier's schedule is the one the seed gives, each
 * completion is one of its fixtures, and each fixture is a wash-out exactly when its draw says so
 * (`IMPORT_WASHOUT_MISMATCH`). Older records are left alone.
 */
export function assertTieredRecordWashouts(record: CompletedTieredSeasonRecord): void {
  if (record.completedSeasonVersion !== COMPLETED_TIERED_SEASON_RECORD_V3_VERSION && record.completedSeasonVersion !== COMPLETED_TIERED_SEASON_RECORD_V4_VERSION) return;
  const schedules = generateTieredSeasonSchedules({
    seasonId: record.seasonId, gameId: record.gameId, seasonSeed: record.seasonSeed, startDate: record.startDate,
    tiers: record.tiers.map((t) => t.table.map((row) => row.teamId)) as unknown as TieredTiers,
  });
  const weather: TieredSeasonWeather = { config: TIERED_WEATHER_CONFIG_V1, seasonSeed: record.seasonSeed, seasonNumber: record.seasonNumber };
  const right = record.tiers.every((tier, i) => {
    const fixtures = new Map(schedules[i]!.fixtures.map((f) => [f.fixtureId, f]));
    return schedules[i]!.scheduleSha256 === tier.scheduleSha256 && new Set(tier.completedMatches.map((c) => c.fixtureId)).size === fixtures.size &&
      tier.completedMatches.every((c) => {
        const f = fixtures.get(c.fixtureId);
        return f !== undefined && f.matchId === c.matchId && f.homeTeamId === c.homeTeamId && f.awayTeamId === c.awayTeamId && c.scheduleSha256 === tier.scheduleSha256;
      }) && tieredWashoutsMatchDraws(weather, tier.completedMatches);
  });
  if (!right) throw new Error("IMPORT_WASHOUT_MISMATCH");
}

/** Stage 9B: checks a save's own played fixtures against their draws, as `assertTieredRecordWashouts` checks a record. */
export function assertTieredSaveWashouts(state: TieredCareerSaveState): void {
  if (isTieredMatchDayState(state) && !tieredWashoutsMatchDraws(tieredSaveWeather(state), state.progress.tierCompletions.flat())) throw new Error("IMPORT_WASHOUT_MISMATCH");
}

/** Stage 8A: the world a season opening's morale is worked out on: its clubs, live players, contracts and nations. */
export function tieredMoraleOpeningWorld(x: Readonly<{
  seasonNumber: number; calendarYear: number; baseSeed: string; lifecycle: TieredOpeningState["lifecycle"]; economy: Readonly<{ freeAgents: readonly Readonly<{ playerId: string; player: Player }>[]; contracts: TieredMoraleOpeningWorld["contracts"] }>;
  nationalityLedger: TieredOpeningState["nationalityLedger"];
  /** Stage E2b: a career from a world edit set adds its created players' nations. */
  worldIdentity?: TieredWorldIdentity;
  positions?: TieredSelectionPositions;
  /** World state V28: whoever took a listed player's place, whose country is not theirs. */
  featured?: Parameters<typeof careerNationOf>[2];
}>, nationPack: AnyNationPack): TieredMoraleOpeningWorld {
  const nationOf = careerNationOf(nationPack, careerNationality(x.nationalityLedger, x.worldIdentity ?? null), x.featured);
  return {
    seasonNumber: x.seasonNumber, calendarYear: x.calendarYear, baseSeed: x.baseSeed, teams: x.lifecycle.activeWorld.teams,
    players: livePlayersOf(x.lifecycle, x.economy), freeAgentIds: x.economy.freeAgents.map((f) => f.playerId), contracts: x.economy.contracts,
    nationOf, ...(x.positions ? { positions: x.positions } : {}),
  };
}

export function tieredMatchDigestSet(seasonId: string, digests: readonly CareerMatchDigest[]): TieredMatchDigestSet {
  return TieredMatchDigestSetSchema.parse({ digestSetVersion: TIERED_MATCH_DIGEST_SET_VERSION, seasonId, digests });
}

export type NewTieredCareerInput = Readonly<{
  worldId: string;
  careerId: string;
  baseSeed: string;
  /** Season 1's start date; each later season starts on the same day of the next year. */
  startDate: string;
  world: WorldPack;
  nationPack: AnyNationPack;
  controlledTeamId: string | null;
  userTopUpSetting?: CashTopUpSetting;
  model?: RosterGameplayModel;
  /** Stage 4C: start a world state V9 career (the user plays the club's own tier fixtures). Without it, world state V8 as before. */
  userMatches?: boolean;
  /**
   * Stage 5E: the new career's world state version; overrides `userMatches`. V10 plays as V9 and is stored smaller.
   * Stage 7A: V11 adds scouted estimates (every club starts at the cheapest level, nothing seen).
   */
  worldStateVersion?: TieredOpeningState["worldStateVersion"];
  /** Stage 8B: a V17 career with the pinned name layer (otherwise its `nameLayer` is null); stage 8C: V18 too. "V2" is the second layer (V22), "V3" the third (V27). */
  nameLayer?: boolean | "V2" | "V3";
  /** World state V22 and V24 only: whether the star players take their places in the starting world. */
  featuredPlayers?: boolean;
  /**
   * World state V25 with the default names (`nameLayer` "V2", or "V3" in V27) only, and needed there: the abilities list's rows
   * (`verifyTieredAbilitiesBytes`). The starting players take them, with the star players and the career's three guests.
   */
  abilities?: ReadonlyMap<string, TieredPlayerAbilities>;
  /**
   * Stage E2b: a world state V19 career started from this world edit set over `world` (the pinned three-tier base). The
   * set is checked again (R1 to R17); the career plays its effective world, records the set in identity V3, takes
   * lifecycle V4 with model V2 unless the set is in Name Correction, and sets the set's traits at its first opening.
   */
  worldEditSet?: WorldEditSetV1;
}>;

export type NewTieredCareer = Readonly<{ state: TieredOpeningState; seasonPack: StagedRosterPack }>;

/** A new 24-club career at season 1's opening (revision 0): the same starting point as `tieredCareerRunSteps`. */
export function createNewTieredWorldState(
  input: NewTieredCareerInput & { userMatches?: false; worldStateVersion?: typeof PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION },
): Readonly<{ state: PersistentWorldStateV8Lifecycle3; seasonPack: StagedRosterPack }>;
export function createNewTieredWorldState(input: NewTieredCareerInput): NewTieredCareer;
export function createNewTieredWorldState(input: NewTieredCareerInput): NewTieredCareer {
  assertWorld(input.world.packId === TIERED_WORLD_PINS.worldPackId, "WORLD_PACK");
  // Stage E2b: every new career may start on world state V19; one from a world edit set must.
  // Stage 9B: a V20 career is a V19 career with wash-outs.
  const v22 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION || input.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION || input.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || input.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || input.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || input.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;
  // World state V26 is a V25 career whose club fixtures are captained by fixture captain V3 too.
  // World state V27 is a V26 career on the new bowling model, with reviews, moments and the third star pack.
  // World state V28 is a V27 career with the default names, on a world of its own, whose internationals are between real nations.
  const v28 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;
  const v27 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || v28;
  const realPack = isRealNationPack(input.nationPack) ? input.nationPack : null;
  assertWorld(v28 === (realPack !== null), "NATION_PACK_OF_ANOTHER_VERSION");
  assertWorld(!v28 || (input.nameLayer === "V3" && !input.worldEditSet), "REAL_NATIONS_NEED_THE_DEFAULT_NAMES_AND_WORLD");
  const v25 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || input.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || v27;
  assertWorld(v25 ? !input.featuredPlayers && (input.abilities !== undefined) === (input.nameLayer === "V2" || input.nameLayer === "V3") : input.abilities === undefined, "ABILITIES_WITH_THE_DEFAULT_NAMES_IN_WORLD_STATE_V25");
  assertWorld(v22 || (input.nameLayer !== "V2" && !input.featuredPlayers), "NAMES_V2_ONLY_FOR_WORLD_STATE_V22");
  assertWorld(v27 || input.nameLayer !== "V3", "NAMES_V3_ONLY_FOR_WORLD_STATE_V27");
  const v21 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION || v22;
  const v20 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION || v21;
  const v19 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION || v20;
  assertWorld(!input.worldEditSet || v19, "WORLD_EDIT_SET_ONLY_FOR_WORLD_STATE_V19");
  const edit = input.worldEditSet && !isRealNationPack(input.nationPack) ? worldEditCareerStart(input.worldEditSet, input.world, input.nationPack) : null;
  const identity: TieredWorldIdentity = edit
    ? { ...tieredWorldIdentityV2(input.worldId, input.baseSeed), worldIdentityVersion: PERSISTENT_WORLD_IDENTITY_V3_VERSION, worldEdit: edit.ref }
    : tieredWorldIdentityV2(input.worldId, input.baseSeed);
  // World state V22: the star players go into the effective world, after the edit set, whose own changes to a player win.
  const featured = input.featuredPlayers ? withTieredFeaturedPlayers({ base: input.world, effective: edit ? edit.world : input.world, editedTraitIds: new Set(edit?.traits.keys()) }) : null;
  // World state V25: the abilities list, the star players and the guests, on the same terms.
  const likeness = input.abilities ? withTieredAbilities({
    base: input.world, effective: edit ? edit.world : input.world, editedTraitIds: new Set(edit?.traits.keys()), abilities: input.abilities, baseSeed: input.baseSeed,
    // World state V27: the thirteen named cricketers too (owner request 20).
    ...(v27 ? { cast: "DRAWN" as const } : {}),
  }) : null;
  const world = likeness ? likeness.world : featured ? featured.world : edit ? edit.world : input.world;
  const v1 = lifecycleIdentityOf(identity);
  const calendarYear = Number(input.startDate.slice(0, 4));
  const lifecycle = createInitialTieredLifecycleState({ worldIdentity: v1, baseWorld: world, calendarYear, modelV2: edit?.modelV2 ?? null });
  const tiers = COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredTiers;
  // Stage 7D: a V13 career is a V12 career (economy V4, the auction) on scouting state V2. Stage 7F: V14 is V13 with renewals.
  // Stage 8C: a V18 career is a V17 career with press conferences (morale state V3).
  const v18 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION || v19;
  const v17 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION || v18;
  assertWorld(!input.nameLayer || v17, "NAME_LAYER_OPTION_ONLY_FOR_WORLD_STATE_V17");
  const v16 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION;
  const v15 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION || v16 || v17;
  const v14 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION || v15;
  const v13 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION || v14;
  const v12 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION || v13;
  const v11 = input.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION || v12;
  const economy = createInitialTieredEconomyState({
    worldIdentity: v1, lifecycle, tiers, calendarYear, currentDate: input.startDate, ...(input.userTopUpSetting ? { userTopUpSetting: input.userTopUpSetting } : {}),
    ...(v11 ? { economyVersion: v12 ? SQUAD_ECONOMY_STATE_V4_VERSION : SQUAD_ECONOMY_STATE_V3_VERSION } : {}),
    ...(featured?.ref ? { initialTermSeasons: tieredFeaturedContractSeasons(featured.ref) } : {}),
    ...(likeness?.featuredPlayers ? { initialTermSeasons: tieredFeaturedContractSeasons(likeness.featuredPlayers) } : {}),
  });
  const nationalityLedger = appendNationalityEntries([], [
    ...lifecycle.youthAcademy.map((y) => ({ playerId: y.player.playerId, source: "YOUTH_PROSPECT" as const, teamId: y.teamId })),
    ...economy.freeAgents.map((f) => ({ playerId: f.playerId, source: "GENERATED_FREE_AGENT" as const, teamId: null })),
  ], { nationPack: input.nationPack, baseSeed: input.baseSeed, seasonNumber: 1 });
  const seasonSeed = deriveTieredSeasonSeed({ baseSeed: input.baseSeed, worldId: input.worldId, seasonNumber: 1, priorSeasonResultSha256: null });
  const model = modelOf(input.worldStateVersion, input.model);
  const opening = openTieredSeason({
    worldId: input.worldId, careerId: input.careerId, controlledTeamId: input.controlledTeamId, seasonNumber: 1, seasonSeed, startDate: input.startDate,
    world: lifecycle.activeWorld, nationPack: input.nationPack, tiers, ...(model ? { model } : {}), openingRanking: realPack ? startingNationRanking(realPack) : undefined,
  });
  const state = sealTieredOpeningState({
    worldStateVersion: input.worldStateVersion ?? (input.userMatches ? PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION : PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION),
    worldIdentity: identity, careerId: input.careerId, controlledTeamId: input.controlledTeamId,
    currentSeasonNumber: 1, currentCalendarYear: calendarYear, currentSeasonSeed: seasonSeed, currentSeason: opening.seasonState, completedSeasons: [],
    seasonArchiveIndex: [], careerProjection: emptyTieredCareerProjection(input.worldId), lifecycle, economy, nationalityLedger, lastRolloverReceipt: null, revision: 0,
    ...(v11 ? { scouting: createInitialTieredScoutingState({
      teamIds: lifecycle.activeWorld.teams.map((t) => t.teamId), seasonNumber: 1, basis: "CAREER_START", baseSeed: v1.baseSeed,
      players: livePlayersOf(lifecycle, economy), ...(v13 ? { config: TIERED_SCOUTING_CONFIG_V2 } : {}),
    }) } : {}),
    ...(v12 ? { lastAuction: null } : {}),
    ...(v14 ? { lastRenewals: null } : {}),
    // Stage 8A: a V15 career starts with every player at 50 and the first captains named (no captaincy effect).
    // Stage 8B: a V17 career's players get their traits at its first opening (item 157), by base seed and player id.
    ...(v15 ? { morale: tieredMoraleOpening({
      carry: null, freshCaptains: true, ...(v17 ? { traits: true } : {}), ...(v18 ? { press: true } : {}),
      ...(edit && edit.traits.size > 0 ? { traitOverrides: edit.traits } : {}),
      world: tieredMoraleOpeningWorld({ seasonNumber: 1, calendarYear, baseSeed: input.baseSeed, lifecycle, economy, nationalityLedger, worldIdentity: identity, ...(likeness ? { positions: tieredSelectionPositions(likeness.abilities, likeness.featuredPlayers), featured: likeness.featuredPlayers } : {}) }, input.nationPack),
    }).state } : {}),
    // The optional name layer: a V16 career is a V15 career that keeps a reference to the pinned layer.
    ...(v16 ? { nameLayer: tieredNameLayerRef() } : {}),
    // Stage 8B: a V17 career keeps the layer reference or null.
    ...(v17 ? { nameLayer: input.nameLayer === "V3" ? tieredNameLayerV3Ref() : input.nameLayer === "V2" ? tieredNameLayerV2Ref() : input.nameLayer ? tieredNameLayerRef() : null } : {}),
    ...(v20 ? { weather: TIERED_WEATHER_REF_V1 } : {}),
    ...(v21 ? { userOrder: null } : {}),
    ...(v22 ? { featuredPlayers: (v25 ? likeness?.featuredPlayers : featured?.ref) ?? null } : {}),
    ...(v25 ? { abilities: likeness?.abilities ?? null } : {}),
    ...(v27 ? { matchesBefore: 0, owedBlock: null } : {}),
    ...(v28 ? { nations: newCareerNations() } : {}),
  });
  return { state, seasonPack: opening.seasonPack };
}

/** The season's three tiers as the opening state lists them. */
export function tiersOfSeasonState(season: TieredOpenSeason): TieredTiers {
  return season.tiers.map((block) => [...block.teamIds]) as unknown as TieredTiers;
}

export type TieredWorldSeasonAdvance = Readonly<{
  /** The next season's opening, revision + 1, in the same world state version. */
  state: TieredOpeningState;
  completedRecord: CompletedTieredSeasonRecord;
  archives: readonly TieredMatchEventArchive[];
  digestSet: TieredMatchDigestSet;
  /** The roster packs the season's kept archives were played on (the season pack and the window packs), by first use. */
  rosterPacks: readonly StagedRosterPack[];
  /** Stage 3 part B's record of the season, with the same `careerSeasonSha256`. */
  careerSeason: TieredCareerSeason;
}>;

/**
 * A season of a world state at its opening, checked and ready to play: the season's input (without a keep callback),
 * the economy in force once the negotiation window closes, and the lifecycle the season is played with. The same for
 * a season played in one go and for one played match day by match day (stage 4A).
 */
type TieredWorldSeasonPlan = Readonly<{
  state: TieredOpeningState;
  nationPack: AnyNationPack;
  model?: RosterGameplayModel;
  seasonInput: TieredSeasonInput;
  economyDuring: ReturnType<typeof closeTieredNegotiationWindow>;
  lifecycleDuring: TieredOpeningState["lifecycle"];
  /** Stage 8C: a V18 season's press for this pass, or null. */
  press: TieredPressRun | null;
}>;

// ----- Stage 8C: press conferences ------------------------------------------------------------------------------------

/**
 * Stage 8C: how one pass over a V18 season answers the managed club's conferences. Conferences already in the record are
 * replayed (checked against the fixture, topics and subjects); a later one on or before `fillThrough` gets the
 * assistant's answers (`LC_TIERED_PRESS_OFFICER_V1`, the rule the computer clubs use), or the strategy's; a later one
 * is left open. Only the latest played conference may be open.
 */
export type TieredPressPlay = Readonly<{
  officer: TieredPressOfficer;
  /** The season's record so far (a match-day save's), or null at an opening. */
  record: TieredPressRecordV1 | null;
  /** Conferences not in the record on or before this date are answered by the assistant; null fills none. */
  fillThrough: string | null;
  /** A whole-season run's own answers for the managed club (the soak), or null to fall back to the assistant. */
  strategy?: (conference: TieredPressConferenceQuestions) => readonly number[] | null;
}>;

/** Stage 8C: one season's press as the world layer drives it: a setup factory, then what the pass left. */
type TieredPressRun = Readonly<{
  setup: () => TieredPressSeasonSetup;
  season: () => TieredPressSeason | null;
  record: () => TieredPressRecordV1 | null;
}>;

/** Stage 8C: a match-day save's press record, checked against its opening (seal, season and managed club). */
function checkedPressRecord(opening: PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28, record: TieredPressRecordV1 | null): readonly TieredPressConference[] {
  if (opening.controlledTeamId === null) {
    assertWorld(record === null, "PRESS_RECORD_WITHOUT_A_MANAGED_CLUB");
    return [];
  }
  assertWorld(record !== null, "PRESS_RECORD_MISSING");
  checkTieredPressRecordSeal(record);
  assertWorld(record.seasonNumber === opening.currentSeasonNumber, "PRESS_SEASON");
  assertWorld(record.managedTeamId === opening.controlledTeamId, "PRESS_MANAGED_CLUB");
  return record.conferences;
}

function tieredPressRun(opening: PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28, play: TieredPressPlay): TieredPressRun {
  const managed = opening.controlledTeamId;
  const recorded = play.record === null ? [] : checkedPressRecord(opening, play.record);
  let pos = 0;
  let added: TieredPressConference[] = [];
  let season: TieredPressSeason | null = null;
  const setup = (): TieredPressSeasonSetup => {
    pos = 0;
    added = [];
    season = null;
    return {
      baseSeed: opening.worldIdentity.baseSeed, seasonNumber: opening.currentSeasonNumber, managedTeamId: managed, officer: play.officer,
      managedAnswers: (c) => {
        const entry = recorded[pos];
        if (entry) {
          pos += 1;
          if (entry[0] !== c.fixtureId) throw new Error("LC_TIERED_PRESS_ORDER");
          if (entry[1].length !== c.questions.length || entry[1].some((a, i) => a[0] !== c.questions[i]!.topic || a[1] !== c.questions[i]!.subjectId)) throw new Error("LC_TIERED_PRESS_TOPIC");
          return { answers: entry[1].map((a) => a[2]), source: entry[1][0]![3] === 0 ? "USER" : "ASSISTANT" };
        }
        const chosen = play.strategy?.(c) ?? null;
        if (chosen !== null) {
          added.push(tieredPressRecordEntry(c, chosen, "USER"));
          return { answers: chosen, source: "USER" };
        }
        if (play.fillThrough !== null && c.date <= play.fillThrough) {
          const answers = tieredPressOfficerAnswers(play.officer, c);
          added.push(tieredPressRecordEntry(c, answers, "ASSISTANT"));
          return { answers, source: "ASSISTANT" };
        }
        return null;
      },
      // Every recorded conference must belong to a fixture already played.
      afterResume: () => { if (pos !== recorded.length) throw new Error("LC_TIERED_PRESS_ORDER"); },
      attach: (s) => { season = s; },
    };
  };
  return {
    setup, season: () => season,
    record: () => managed === null ? null : sealTieredPressRecord({ seasonNumber: opening.currentSeasonNumber, managedTeamId: managed, conferences: [...recorded, ...added] }),
  };
}

/** Stage 8C: the press of a save's season for one pass, or null for a career without press. */
function pressPlayOf(state: TieredCareerSaveState, officer: TieredPressOfficer | undefined, fill: "PLAYED" | "ALL" | "NONE", strategy?: TieredPressPlay["strategy"]): TieredPressPlay | undefined {
  const opening = openingOfTieredSave(state);
  if (!hasPress(opening)) return undefined;
  assertWorld(officer !== undefined, "PRESS_NEEDS_THE_OFFICER_RULE");
  const md = isTieredMatchDayState(state) ? state as PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay : null;
  const fillThrough = fill === "ALL" ? opening.currentSeason.careerState.finalScheduledDate : fill === "PLAYED" ? md?.progress.lastPlayedDate ?? null : null;
  return { officer, record: md ? md.press : null, fillThrough, ...(strategy ? { strategy } : {}) };
}

function planTieredWorldSeason(input: Readonly<{ state: TieredOpeningState; nationPack: AnyNationPack; model?: RosterGameplayModel; press?: TieredPressPlay; reviewCaptain?: TieredReviewCaptain }>): TieredWorldSeasonPlan {
  const state = input.state;
  const model = modelOf(state.worldStateVersion, input.model);
  const seasonNumber = state.currentSeasonNumber;
  const opening = state.currentSeason;
  assertWorld(opening.phase === "ACTIVE" && opening.revision === 0 && opening.internationalCompletions.length === 0 && opening.tiers.every((t) => t.completedMatches.length === 0), "NOT_AT_SEASON_OPENING");
  assertWorld(canonicalJson(state.economy.model) === canonicalJson(TIERED_SQUAD_ECONOMY_MODEL_V1), "ECONOMY_MODEL_CHANGED");
  const worldId = state.worldIdentity.worldId;
  const tiers = tiersOfSeasonState(opening);
  const startDate = opening.careerState.startDate;
  const lifecycle = state.lifecycle;
  // The opening state must be the one this season's seed and squads give.
  const real = realNationsInput(state, input.nationPack);
  const expectedOpening = openTieredSeason({
    worldId, careerId: state.careerId, controlledTeamId: state.controlledTeamId, seasonNumber, seasonSeed: state.currentSeasonSeed, startDate,
    world: lifecycle.activeWorld, nationPack: input.nationPack, tiers, ...(model ? { model } : {}), openingRanking: real.realNations?.openingRanking,
  });
  assertWorld(expectedOpening.seasonState.stateSha256 === opening.stateSha256, "OPENING_STATE_MISMATCH");

  const economy = closeTieredNegotiationWindow(state.economy as TieredEconomyState, lifecycle, seasonNumber);
  // Stage 7A: a V11 career's scouting must be this season's, on the rules in force, with its fees in the cash ledger.
  if (hasScouting(state)) validateScoutingOf(state);
  const nationality = careerNationality(state.nationalityLedger, state.worldIdentity), nationOf = tieredSaveNationOf(state, input.nationPack);
  for (const p of lifecycle.activeWorld.players) assertWorld(nationOf(p.playerId) !== null || outsideCountryOf(input.nationPack, p.playerId, hasRealNations(state) ? state.featuredPlayers : null) !== null, `NO_NATIONALITY:${p.playerId}`);
  const seasonInput: TieredSeasonInput = {
    worldId, careerId: state.careerId, seasonNumber, seasonSeed: state.currentSeasonSeed, startDate, world: lifecycle.activeWorld, nationPack: input.nationPack,
    tiers, managedTeamId: state.controlledTeamId, ledgerNationality: nationality, ...(model ? { model } : {}), ...real,
    // Stage 8A: a V15 season's morale follows its matches and weighs every club's eleven (item 134).
    ...(hasMorale(state) ? { morale: moraleOfOpening(state) } : {}),
    // Stage 9B: a V20 season draws each tier fixture's weather on the rules the state names, which must be the pinned ones.
    ...(hasWashouts(state) ? { weather: tieredWeatherConfigOf(state.weather) } : {}),
    // World state V24: fixture captain V3 captains the internationals.
    ...(hasInternationalCaptainV3(state) ? { internationalCaptain: "LC_FIXTURE_CAPTAIN_V3" as const } : {}),
    // World state V26: and the club fixtures the computer plays.
    ...(hasClubCaptainV3(state) ? { clubCaptain: "LC_FIXTURE_CAPTAIN_V3" as const } : {}),
    // World state V27: every match on the review engine, with the career's count of its own matches.
    ...(hasReviews(state) ? { reviews: { matchesBefore: state.matchesBefore, owedBlock: state.owedBlock, ...(input.reviewCaptain ? { captain: input.reviewCaptain } : {}) } } : {}),
    // World state V25: the abilities list's usual positions order the elevens.
    ...positionsOf(state),
  };
  // Stage 8C: a V18 season holds its press conferences (the officer rule passed in, as the simulation may not import it).
  assertWorld(hasPress(state) === (input.press !== undefined), "PRESS_ONLY_FOR_WORLD_STATE_V18");
  const press = hasPress(state) && input.press ? tieredPressRun(state, input.press) : null;
  return {
    state, nationPack: input.nationPack, ...(model ? { model } : {}), seasonInput: { ...seasonInput, ...(press ? { press: press.setup } : {}) },
    economyDuring: economy, lifecycleDuring: lifecycle, press,
  };
}

/** Stage 8A: a V15 opening's morale state, checked to be this season's and to name exactly its live players and clubs. */
function moraleOfOpening(state: PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28): Readonly<{ state: TieredMoraleState; calendarYear: number }> {
  const m = state.morale;
  assertWorld(m.seasonNumber === state.currentSeasonNumber, "MORALE_SEASON");
  const live = livePlayersOf(state.lifecycle, state.economy).map((p) => p.playerId).sort(compareCodePoints);
  assertWorld(canonicalJson(m.players.map((p) => p[0])) === canonicalJson(live), "MORALE_PLAYERS");
  const teams = new Map(state.lifecycle.activeWorld.teams.map((t) => [t.teamId, t.squadIds]));
  assertWorld(m.captains.length === teams.size && m.captains.every(([t, c]) => teams.get(t)?.includes(c)), "MORALE_CAPTAINS");
  return { state: m, calendarYear: state.currentCalendarYear };
}

/** Stage 7A: checks a V11 opening's scouting state against its season, its clubs and its cash ledger. */
function validateScoutingOf(state: PersistentWorldStateV11 | PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28): TieredScoutingState {
  const fees = new Map<string, number>();
  for (const e of state.economy.cash.ledger) if (e.type === "SCOUTING_FEE" && e.seasonNumber === state.currentSeasonNumber) fees.set(e.teamId, (fees.get(e.teamId) ?? 0) + e.debitK);
  return validateTieredScoutingState(state.scouting, {
    seasonNumber: state.currentSeasonNumber, teamIds: state.lifecycle.activeWorld.teams.map((t) => t.teamId), seasonFeesK: fees, players: livePlayersOf(state.lifecycle, state.economy),
    // Stage 7D: a V13 career's targets, on config V2, against each club's own squad and the season's rounds.
    ...(hasTargets(state) ? {
      config: TIERED_SCOUTING_CONFIG_V2,
      targeting: { ownSquads: new Map(state.lifecycle.activeWorld.teams.map((t) => [t.teamId, new Set(t.squadIds)])), seasonRounds: COMPETITION.tierLeague.rounds },
    } : {}),
  });
}

/** Stage 7A: every player in the game a club can scout: those at a club and the free agents. */
export function livePlayersOf(lifecycle: Readonly<{ activeWorld: Readonly<{ players: readonly Player[] }> }>, economy: Readonly<{ freeAgents: readonly Readonly<{ player: Player }>[] }>): Player[] {
  return [...lifecycle.activeWorld.players, ...economy.freeAgents.map((f) => f.player)];
}

/** The finished season of a plan: the rollover, the record, the digests and the next season's opening at `nextRevision`. */
function finishTieredWorldSeason(
  plan: TieredWorldSeasonPlan, season: TieredSeasonResult, nextRevision: number, userOrder: TieredUserOrderV1 | null, auction?: TieredAuctionInput, renewals?: TieredRenewalsInput,
): Omit<TieredWorldSeasonAdvance, "archives" | "rosterPacks"> {
  const { state, economyDuring, lifecycleDuring } = plan;
  const seasonNumber = state.currentSeasonNumber;
  const opening = state.currentSeason;
  const identity = lifecycleIdentityOf(state.worldIdentity);
  const worldId = state.worldIdentity.worldId;
  const baseSeed = state.worldIdentity.baseSeed;
  const tiers = tiersOfSeasonState(opening);
  const startDate = opening.careerState.startDate;
  const calendarYear = state.currentCalendarYear;
  const economy = economyDuring;
  const lifecycle = recordTieredSeasonTraining(lifecycleDuring, daysBetween(startDate, season.careerState.finalScheduledDate));
  // Stage 7A: a V11 career's clubs saw this season's tier matches (owner item 60) before they buy and sign.
  const scoutingIn = hasScouting(state) ? state.scouting : null;
  // Plan step 6: a V12 career holds its pre-season auction inside the rollover, after the renewals; stage 7D: V13 too.
  const v12 = hasAuction(state);
  assertWorld(v12 === (auction !== undefined), "AUCTION_RUNNER_ONLY_FOR_WORLD_STATE_V12");
  // Stage 7F: a V14 career's managed club renews its own players, before the auction (items 107 to 112).
  const v14 = hasRenewals(state);
  assertWorld(v14 === (renewals !== undefined), "RENEWALS_ONLY_FOR_WORLD_STATE_V14");
  const seasonSeen = scoutingIn ? matchesSeenInSeason(season.tiers, season.tierCompletions) : null;
  // Stage 8A: a V15 career's morale at the season's end (titles, moves, friends and rivals), before the renewals.
  const moraleCarry = hasMorale(state) ? (() => {
    const tracker = createTieredMoraleTracker(state.morale, { teams: lifecycleDuring.activeWorld.teams, players: lifecycleDuring.activeWorld.players, calendarYear, ...positionsOf(state), restingClubId: hasReviews(state) ? state.controlledTeamId : null });
    // Stage 8C: a V18 season's press is replayed with its matches (every conference answered by now).
    const press = plan.press ? createTieredPressSeason(plan.press.setup(), tracker, {
      schedules: opening.tiers.map((t) => t.schedule), calendar: opening.calendar, teams: lifecycleDuring.activeWorld.teams, players: lifecycleDuring.activeWorld.players,
      morale: state.morale, manual: [],
    }) : null;
    replayTieredSeasonMorale(tracker, season, [], press);
    assertWorld(press === null || press.open === null, "PRESS_CONFERENCE_OPEN");
    const squad = new Set(lifecycleDuring.activeWorld.teams.flatMap((t) => t.squadIds));
    return tieredMoraleSeasonEnd({
      morale: state.morale, tracker, teams: lifecycleDuring.activeWorld.teams, freeAgentIds: state.morale.players.map((p) => p[0]).filter((id) => !squad.has(id)), end: season.end,
      // Stage 8B: rules V2 need the base seed and the clubs of tiers 2 and 3.
      ...(hasTraits(state) ? { baseSeed, lowerTierTeamIds: [...tiers[1], ...tiers[2]] } : {}),
      // Stage 8C: rules V3's missed targets at the season's end.
      ...(press ? { pressEnd: (book: TieredMoraleBook) => press.seasonEndEvents(season.end, { has: (id) => book.m.has(id), add: (id, p, r) => book.add(id, p, r) }) } : {}),
    });
  })() : null;
  const rollover = advanceTieredCareerAtRollover({
    lifecycle, economy, worldIdentity: identity, fromSeasonNumber: seasonNumber, toSeasonNumber: seasonNumber + 1, closedCalendarYear: calendarYear,
    nextCalendarYear: calendarYear + 1, rolloverDate: nextYear(startDate), seasonTiers: tiers, end: season.end,
    finalTables: season.tables.map((table) => table.map((row) => row.teamId)) as unknown as TieredTiers, seasonPlayerStats: tieredSeasonPlayerStats(season),
    managedTeamId: state.controlledTeamId,
    ...(hasNamesV2(state) && state.featuredPlayers ? { playerCeilings: tieredFeaturedCeilings(state.featuredPlayers, lifecycle) } : {}),
    ...(scoutingIn && seasonSeen ? { scouting: { state: scoutingIn, seasonSeen, ...(hasTargets(state) ? { seasonRounds: COMPETITION.tierLeague.rounds } : {}) } } : {}),
    ...(auction ? { auction: { run: auction.run, config: TIERED_AUCTION_CONFIG_PROPOSED_V1, decisions: auction.decisions } } : {}),
    ...(renewals ? { renewals: { decisions: renewals.decisions, ...(moraleCarry ? { morale: tieredMoraleAtRenewals(moraleCarry) } : {}) } } : {}),
  });
  const scoutingAfter = scoutingIn
    ? nextTieredScoutingState({
      scouting: scoutingIn, seasonNumber: seasonNumber + 1, purchases: rollover.scoutingPurchases!, knowledge: rollover.scoutingKnowledge!,
      players: livePlayersOf(rollover.lifecycle, rollover.economy), ...(rollover.scoutingTargets ? { targets: rollover.scoutingTargets } : {}),
    })
    : null;
  const poolCounts = nationClubCounts(rollover.lifecycle.activeWorld.players, tieredSaveNationOf(state, plan.nationPack));
  const nationalityLedger = appendNationalityEntries(state.nationalityLedger, rollover.createdPlayers, { nationPack: plan.nationPack, baseSeed, seasonNumber: seasonNumber + 1, poolCounts });
  // Stage 8A: the rollover's renewals, team-mates who left and the off-season, then the next opening's morale.
  const nextMorale = moraleCarry ? (() => {
    const nextClubOf = new Map<string, string | null>();
    for (const t of rollover.lifecycle.activeWorld.teams) for (const id of t.squadIds) nextClubOf.set(id, t.teamId);
    for (const f of rollover.economy.freeAgents) nextClubOf.set(f.playerId, null);
    const renewedIds = rollover.economy.ledger.filter((e) => e.type === "CONTRACT_RENEWED" && e.seasonNumber === seasonNumber + 1).map((e) => e.playerId);
    const carry = tieredMoraleAfterRollover(moraleCarry, {
      renewedIds, nextClubOf, ...(moraleCarry.v2 ? { traitWorld: { baseSeed, players: livePlayersOf(rollover.lifecycle, rollover.economy), calendarYear: calendarYear + 1 } } : {}),
    });
    return tieredMoraleOpening({
      carry, world: tieredMoraleOpeningWorld({ seasonNumber: seasonNumber + 1, calendarYear: calendarYear + 1, baseSeed, lifecycle: rollover.lifecycle, economy: rollover.economy, nationalityLedger, worldIdentity: state.worldIdentity, ...positionsOf(state), ...(hasRealNations(state) ? { featured: state.featuredPlayers } : {}) }, plan.nationPack),
    }).state;
  })() : null;
  const careerSeasonCore = {
    careerSeasonVersion: TIERED_CAREER_SEASON_VERSION, seasonNumber, season, economyDuring, lifecycleDuring, rollover, nationalityLedger,
  };
  const careerSeason: TieredCareerSeason = {
    ...careerSeasonCore,
    careerSeasonSha256: hash({ resultSha256: season.resultSha256, economyDuring: economyDuring.economySha256, lifecycleDuring: lifecycleDuring.lifecycleSha256,
      economyAfter: rollover.economy.economySha256, lifecycleAfter: rollover.lifecycle.lifecycleSha256, money: rollover.money, nationalityLedger,
      ...(scoutingAfter ? { scoutingAfter: scoutingAfter.scoutingSha256 } : {}) }),
  };

  // The finished season: its complete state, its record and the career projection.
  const completeState = completeTieredSeasonState(opening, season);
  const v9 = playsAsV9(state);
  const completedRecord = buildCompletedTieredSeasonRecord({
    seasonNumber, calendarYear, completeState, result: season, economyDuring, money: rollover.money,
    // Stage 9B: every season a V20 career finishes is record V3, with the season's seed (its draws can be checked).
    ...(hasWashouts(state) ? { recordVersion: hasReviews(state) ? COMPLETED_TIERED_SEASON_RECORD_V4_VERSION : COMPLETED_TIERED_SEASON_RECORD_V3_VERSION, seasonSeed: state.currentSeasonSeed }
      : { recordVersion: v9 ? COMPLETED_TIERED_SEASON_RECORD_V2_VERSION : COMPLETED_TIERED_SEASON_RECORD_VERSION }),
  });
  const careerProjection = applyTieredSeasonToCareerProjection(state.careerProjection, completedRecord);
  const keptFixtureIds = season.keepRecords.filter((r) => r.keepsArchive).map((r) => r.fixtureId);
  const digestSet = tieredMatchDigestSet(season.seasonId, season.digests);
  const indexEntry: TieredSeasonArchiveIndexEntry = {
    seasonId: season.seasonId, managedTierId: season.managedTierId, keptFixtureIds, digestCount: season.digests.length, digestSetSha256: hash(digestSet),
  };

  // The next season's opening.
  const nextSeasonNumber = seasonNumber + 1;
  const nextSeasonSeed = deriveTieredSeasonSeed({ baseSeed, worldId, seasonNumber: nextSeasonNumber, priorSeasonResultSha256: season.resultSha256 });
  const seasonRankings = hasRealNations(state) && plan.seasonInput.realNations
    ? [...state.nations.seasonRankings, nationRankingAfter(plan.seasonInput.realNations.openingRanking, season.internationalCompletions)] : null;
  const nextOpening = openTieredSeason({
    worldId, careerId: state.careerId, controlledTeamId: state.controlledTeamId, seasonNumber: nextSeasonNumber, seasonSeed: nextSeasonSeed,
    startDate: nextYear(startDate), world: rollover.lifecycle.activeWorld, nationPack: plan.nationPack, tiers: season.end.nextTiers as TieredTiers,
    ...(plan.model ? { model: plan.model } : {}), openingRanking: seasonRankings?.at(-1),
  });
  const next = nextOpening.seasonState;
  const nextState = sealTieredOpeningState({
    worldStateVersion: state.worldStateVersion, worldIdentity: state.worldIdentity, careerId: state.careerId,
    controlledTeamId: state.controlledTeamId, currentSeasonNumber: nextSeasonNumber, currentCalendarYear: calendarYear + 1, currentSeasonSeed: nextSeasonSeed,
    currentSeason: next, completedSeasons: [...state.completedSeasons, { seasonId: completedRecord.seasonId, recordSha256: completedRecord.recordSha256 }],
    seasonArchiveIndex: [...state.seasonArchiveIndex, indexEntry], careerProjection, lifecycle: rollover.lifecycle, economy: rollover.economy, nationalityLedger,
    lastRolloverReceipt: {
      receiptVersion: PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_VERSION, fromSeasonNumber: seasonNumber, toSeasonNumber: nextSeasonNumber,
      closedSeasonId: completeState.seasonId, closedSeasonStateSha256: completeState.stateSha256, closedSeasonRecordSha256: completedRecord.recordSha256,
      nextSeasonId: next.seasonId, nextStartDate: next.careerState.startDate,
      nextTierScheduleSha256s: [next.tiers[0].schedule.scheduleSha256, next.tiers[1].schedule.scheduleSha256, next.tiers[2].schedule.scheduleSha256],
      nextCalendarSha256: next.calendar.calendarSha256,
      promotedTeamIds: season.end.movements.filter((m) => m.direction === "PROMOTED").map((m) => m.teamId),
      relegatedTeamIds: season.end.movements.filter((m) => m.direction === "RELEGATED").map((m) => m.teamId),
    },
    revision: nextRevision,
    ...(scoutingAfter ? { scouting: scoutingAfter } : {}),
    ...(v12 ? { lastAuction: rollover.auctionRecord } : {}),
    ...(v14 ? { lastRenewals: rollover.renewalRecord } : {}),
    ...(nextMorale ? { morale: nextMorale } : {}),
    ...(state.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION || hasTraits(state) ? { nameLayer: state.nameLayer } : {}),
    ...(hasWashouts(state) ? { weather: state.weather } : {}),
    // World state V21: the order as the season left it, without the players who are no longer in the squad.
    ...(hasUserOrder(state) ? { userOrder: tieredUserOrderForSquad(userOrder, (managedSquadOf({ controlledTeamId: state.controlledTeamId, lifecycle: rollover.lifecycle }) ?? []).map((p) => p.playerId)) } : {}),
    ...(hasNamesV2(state) ? { featuredPlayers: state.featuredPlayers } : {}),
    ...(hasAbilities(state) ? { abilities: state.abilities } : {}),
    // World state V27: the count goes on over the season's end, so a block of 23 may run over two seasons.
    ...(hasReviews(state) ? tieredMomentCount({ careerId: state.careerId, managedTeamId: state.controlledTeamId, reviews: { matchesBefore: state.matchesBefore, owedBlock: state.owedBlock } }, season.tierCompletions) : {}),
    ...(hasRealNations(state) && seasonRankings ? { nations: { ...state.nations, seasonRankings } } : {}),
  });
  return { state: nextState, completedRecord, digestSet, careerSeason };
}

/** A keep callback that turns each kept match into its archive and remembers the roster packs, each once. */
function archiveCollector() {
  const archives: TieredMatchEventArchive[] = [];
  const packs = new Map<string, StagedRosterPack>();
  const keep = (kept: KeptMatch) => {
    const packSha = hash(kept.pack);
    if (!packs.has(packSha)) packs.set(packSha, kept.pack);
    archives.push(kept.kind === "CLUB" ? tierFixtureArchive(kept) : internationalArchive(kept));
  };
  return { archives, packs, keep };
}

/**
 * Plays the current season of a world state at a season boundary and runs the rollover: the same steps, in the same
 * order, as one season of `tieredCareerRunSteps`. Yields after each day.
 */
export function* advanceTieredWorldSeasonSteps(input: Readonly<{
  state: TieredOpeningState; nationPack: AnyNationPack; model?: RosterGameplayModel; auction?: TieredAuctionInput; renewals?: TieredRenewalsInput;
  /** Stage 8C: a V18 season's officer rule, and the managed club's own answers (the assistant's where it gives none). */
  pressOfficer?: TieredPressOfficer; pressStrategy?: TieredPressPlay["strategy"];
  /** World state V27: who answers the computer sides' reviews (`captainReviews` in `@lcxxvi/ai/review-captain`); needed where a match is played. */
  reviewCaptain?: TieredReviewCaptain;
}>): Generator<TieredSeasonProgress, TieredWorldSeasonAdvance & Readonly<{ press: TieredPressSeason | null }>, void> {
  const press = pressPlayOf(input.state, input.pressOfficer, "ALL", input.pressStrategy);
  const plan = planTieredWorldSeason({ state: input.state, nationPack: input.nationPack, ...(input.model ? { model: input.model } : {}), ...(press ? { press } : {}), ...(input.reviewCaptain ? { reviewCaptain: input.reviewCaptain } : {}) });
  const collected = archiveCollector();
  const season: TieredSeasonResult = yield* tieredSeasonSteps({ ...plan.seasonInput, onKeptMatch: collected.keep });
  const played = plan.press?.season() ?? null;
  const finished = finishTieredWorldSeason(plan, season, input.state.revision + 1, tieredSaveUserOrder(input.state), input.auction, input.renewals);
  assertWorld(canonicalJson(finished.state.seasonArchiveIndex.at(-1)!.keptFixtureIds) === canonicalJson(collected.archives.map(tieredArchiveFixtureId)), "KEPT_ARCHIVES_ORDER");
  return { ...finished, archives: collected.archives, rosterPacks: [...collected.packs.values()], press: played };
}

// ----- Match-day saves (stage 4A) -------------------------------------------------------------------------------------

/**
 * A 24-club career as saved: at a season's opening (world state V8 with lifecycle V3, or V9 from stage 4C) or after a
 * match day (the match-day save of the same version).
 */
export type TieredCareerSaveState = TieredOpeningState | TieredMatchDayState;

export function isTieredMatchDayState(state: TieredCareerSaveState): state is TieredMatchDayState {
  return state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION;
}

/** The season-opening state a save belongs to. */
export function openingOfTieredSave(state: TieredCareerSaveState): TieredOpeningState {
  return isTieredMatchDayState(state) ? state.opening : state;
}

/** Seals a match-day state: V8 for a world state V8 opening, V9 (stage 4C) for a V9 opening. */
/** Seals a match-day core as it is (V8 or V9 by its own version). The public signature is unchanged from stage 4A. */
export function sealTieredMatchDayState(core: PersistentWorldStateV8MatchDayCore): PersistentWorldStateV8MatchDay;
export function sealTieredMatchDayState(core: PersistentWorldStateV9MatchDayCore): PersistentWorldStateV9MatchDay;
export function sealTieredMatchDayState(core: PersistentWorldStateV8MatchDayCore | PersistentWorldStateV9MatchDayCore): TieredMatchDayState {
  if (core.worldStateVersion === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION) {
    const parsed = PersistentWorldStateV8MatchDayCoreSchema.parse(core);
    return PersistentWorldStateV8MatchDaySchema.parse({ ...parsed, stateSha256: hash(parsed) });
  }
  const parsed = PersistentWorldStateV9MatchDayCoreSchema.parse(core);
  return PersistentWorldStateV9MatchDaySchema.parse({ ...parsed, stateSha256: hash(parsed) });
}

/**
 * Stage 5E: seals a world state V10 match-day save. Its hash covers the progress, the revision and the opening's hash;
 * the opening object is kept as it is (not copied), so a save holds the same opening all season.
 */
export function sealTieredMatchDayStateV10(input: Readonly<{ opening: PersistentWorldStateV10; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV10MatchDay {
  const core = PersistentWorldStateV10MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Stage 7A: seals a world state V11 match-day save, as `sealTieredMatchDayStateV10` seals a V10 one. */
export function sealTieredMatchDayStateV11(input: Readonly<{ opening: PersistentWorldStateV11; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV11MatchDay {
  const core = PersistentWorldStateV11MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Plan step 6: seals a world state V12 match-day save, as `sealTieredMatchDayStateV11` seals a V11 one. */
export function sealTieredMatchDayStateV12(input: Readonly<{ opening: PersistentWorldStateV12; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV12MatchDay {
  const core = PersistentWorldStateV12MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Stage 7D: seals a world state V13 match-day save, as `sealTieredMatchDayStateV12` seals a V12 one. */
export function sealTieredMatchDayStateV13(input: Readonly<{ opening: PersistentWorldStateV13; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV13MatchDay {
  const core = PersistentWorldStateV13MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Stage 7F: seals a world state V14 match-day save, as `sealTieredMatchDayStateV13` seals a V13 one. */
export function sealTieredMatchDayStateV14(input: Readonly<{ opening: PersistentWorldStateV14; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV14MatchDay {
  const core = PersistentWorldStateV14MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Stage 8A: seals a world state V15 match-day save, as `sealTieredMatchDayStateV14` seals a V14 one. */
export function sealTieredMatchDayStateV15(input: Readonly<{ opening: PersistentWorldStateV15; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV15MatchDay {
  const core = PersistentWorldStateV15MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** The name layer: seals a world state V16 match-day save, as `sealTieredMatchDayStateV15` seals a V15 one. */
export function sealTieredMatchDayStateV16(input: Readonly<{ opening: PersistentWorldStateV16; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV16MatchDay {
  const core = PersistentWorldStateV16MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Stage 8B: seals a world state V17 match-day save, as `sealTieredMatchDayStateV15` seals a V15 one. */
export function sealTieredMatchDayStateV17(input: Readonly<{ opening: PersistentWorldStateV17; progress: TieredSeasonProgressV2Record; revision: number }>): PersistentWorldStateV17MatchDay {
  const core = PersistentWorldStateV17MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/**
 * Stage 8C: seals a world state V18 match-day save, as `sealTieredMatchDayStateV17` seals a V17 one, with the season's
 * press record (null only without a managed club) in its hash.
 */
export function sealTieredMatchDayStateV18(input: Readonly<{
  opening: PersistentWorldStateV18; progress: TieredSeasonProgressV2Record; revision: number; press: TieredPressRecordV1 | null;
}>): PersistentWorldStateV18MatchDay {
  const core = PersistentWorldStateV18MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
    press: input.press,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Stage E2b: seals a world state V19 match-day save, as `sealTieredMatchDayStateV18` seals a V18 one. */
export function sealTieredMatchDayStateV19(input: Readonly<{
  opening: PersistentWorldStateV19; progress: TieredSeasonProgressV2Record; revision: number; press: TieredPressRecordV1 | null;
}>): PersistentWorldStateV19MatchDay {
  const core = PersistentWorldStateV19MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
    press: input.press,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** Stage 9B: seals a world state V20 match-day save, as `sealTieredMatchDayStateV19` seals a V19 one, with season progress V3. */
export function sealTieredMatchDayStateV20(input: Readonly<{
  opening: PersistentWorldStateV20; progress: TieredSeasonProgressV3Record; revision: number; press: TieredPressRecordV1 | null;
}>): PersistentWorldStateV20MatchDay {
  const core = PersistentWorldStateV20MatchDayCoreSchema.parse({
    worldStateVersion: PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision,
    press: input.press,
  });
  return { ...core, stateSha256: hash(core), opening: input.opening };
}

/** The match-day saves that keep a remembered order: each opening's version with its match-day save's version and schema. */
const ORDERED_MATCH_DAYS = {
  [PERSISTENT_WORLD_STATE_V21_VERSION]: [PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION, PersistentWorldStateV21MatchDayCoreSchema],
  [PERSISTENT_WORLD_STATE_V22_VERSION]: [PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION, PersistentWorldStateV22MatchDayCoreSchema],
  [PERSISTENT_WORLD_STATE_V24_VERSION]: [PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION, PersistentWorldStateV24MatchDayCoreSchema],
  [PERSISTENT_WORLD_STATE_V25_VERSION]: [PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION, PersistentWorldStateV25MatchDayCoreSchema],
  [PERSISTENT_WORLD_STATE_V26_VERSION]: [PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION, PersistentWorldStateV26MatchDayCoreSchema],
  [PERSISTENT_WORLD_STATE_V27_VERSION]: [PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION, PersistentWorldStateV27MatchDayCoreSchema],
  [PERSISTENT_WORLD_STATE_V28_VERSION]: [PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION, PersistentWorldStateV28MatchDayCoreSchema],
} as const;
type OrderedOpening = PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28;
type OrderedMatchDay = PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay;

/** Seals a match-day save beside a world state V21, V22, V24, V25, V26 or V27 opening, as `sealTieredMatchDayStateV20` seals a V20 one, with the remembered order as it stands. */
export function sealTieredOrderedMatchDayState(input: Readonly<{
  opening: OrderedOpening; progress: TieredSeasonProgressV3Record | TieredSeasonProgressV4Record | TieredSeasonProgressV5Record; revision: number; press: TieredPressRecordV1 | null; userOrder: TieredUserOrderV1 | null;
}>): OrderedMatchDay {
  assertUserOrder(input.userOrder, input.opening);
  const [worldStateVersion, schema] = ORDERED_MATCH_DAYS[input.opening.worldStateVersion];
  const core = schema.parse({
    worldStateVersion, openingStateSha256: input.opening.stateSha256, progress: input.progress, revision: input.revision, press: input.press, userOrder: input.userOrder,
  });
  // Each version's schema belongs to the opening's version, so the pair is one of the union's.
  return { ...core, stateSha256: hash(core), opening: input.opening } as OrderedMatchDay;
}

/** A press match-day save (V18 to V27) sealed again with its next revision and press record. */
function sealPressMatchDay(md: PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay, revision: number, press: TieredPressRecordV1 | null): PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay {
  if ("userOrder" in md) return sealTieredOrderedMatchDayState({ opening: md.opening, progress: md.progress, revision, press, userOrder: md.userOrder });
  if (md.worldStateVersion === PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION) return sealTieredMatchDayStateV20({ opening: md.opening, progress: md.progress, revision, press });
  return md.worldStateVersion === PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION
    ? sealTieredMatchDayStateV19({ opening: md.opening, progress: md.progress, revision, press })
    : sealTieredMatchDayStateV18({ opening: md.opening, progress: md.progress, revision, press });
}

/** The match-day save for a season cursor: V8 beside a V8 opening, V9 beside V9, and so on to V27 beside V27. */
function sealMatchDayFromCursor(core: Readonly<{ opening: TieredOpeningState; cursor: TieredSeasonCursor; revision: number; press?: TieredPressRecordV1 | null; userOrder: TieredUserOrderV1 | null }>): TieredMatchDayState {
  if (hasUserOrder(core.opening)) {
    assertWorld(core.press !== undefined, "PRESS_RECORD_MISSING");
    return sealTieredOrderedMatchDayState({
      opening: core.opening, revision: core.revision,
      progress: hasRealNations(core.opening) ? TieredSeasonProgressV5Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V5_VERSION, ...core.cursor })
        : hasReviews(core.opening) ? TieredSeasonProgressV4Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V4_VERSION, ...core.cursor })
        : TieredSeasonProgressV3Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V3_VERSION, ...core.cursor }),
      press: core.press, userOrder: core.userOrder,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION) {
    assertWorld(core.press !== undefined, "PRESS_RECORD_MISSING");
    return sealTieredMatchDayStateV20({
      opening: core.opening, progress: TieredSeasonProgressV3Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V3_VERSION, ...core.cursor }), revision: core.revision,
      press: core.press,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION) {
    assertWorld(core.press !== undefined, "PRESS_RECORD_MISSING");
    return sealTieredMatchDayStateV19({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
      press: core.press,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION) {
    assertWorld(core.press !== undefined, "PRESS_RECORD_MISSING");
    return sealTieredMatchDayStateV18({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
      press: core.press,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION) {
    return sealTieredMatchDayStateV17({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION) {
    return sealTieredMatchDayStateV16({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION) {
    return sealTieredMatchDayStateV15({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION) {
    return sealTieredMatchDayStateV14({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION) {
    return sealTieredMatchDayStateV13({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION) {
    return sealTieredMatchDayStateV12({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION) {
    return sealTieredMatchDayStateV11({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V10_VERSION) {
    return sealTieredMatchDayStateV10({
      opening: core.opening, progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
    });
  }
  if (core.opening.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION) {
    return sealTieredMatchDayState({
      worldStateVersion: PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION, opening: core.opening, progress: tieredSeasonProgressRecord(core.cursor), revision: core.revision,
    });
  }
  return sealTieredMatchDayState({
    worldStateVersion: PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION, opening: core.opening,
    progress: TieredSeasonProgressV2Schema.parse({ progressVersion: TIERED_SEASON_PROGRESS_V2_VERSION, ...core.cursor }), revision: core.revision,
  });
}

/** The persisted form of a season cursor (`LC_TIERED_SEASON_PROGRESS_V1`, world state V8). */
export function tieredSeasonProgressRecord(cursor: TieredSeasonCursor): TieredSeasonProgressRecord {
  return TieredSeasonProgressSchema.parse({ progressVersion: TIERED_SEASON_PROGRESS_VERSION, ...cursor });
}

/** The season cursor a persisted progress record (V1 to V5) holds. */
export function tieredSeasonCursorOf(progress: TieredSeasonProgressRecord | TieredSeasonProgressV2Record | TieredSeasonProgressV3Record | TieredSeasonProgressV4Record | TieredSeasonProgressV5Record): TieredSeasonCursor {
  const { progressVersion: _v, ...cursor } = progress;
  void _v;
  return cursor as TieredSeasonCursor;
}

/** Whether a match-day save's season has played its last day (the next step is the rollover). */
export function isTieredSeasonFinished(state: TieredCareerSaveState): boolean {
  return isTieredMatchDayState(state) && state.progress.lastPlayedDate >= state.progress.careerState.finalScheduledDate;
}

export type TieredMatchDayAdvance = Readonly<{
  /** The career after the match day, revision + 1. */
  state: TieredMatchDayState;
  /** The full archives the keep rule kept for the matches played in this step, in play order. */
  archives: readonly TieredMatchEventArchive[];
  /** The roster packs those archives were played on, each once. */
  rosterPacks: readonly StagedRosterPack[];
  /** Whether the season's last day is now played. */
  seasonFinished: boolean;
}>;

/** Stage 4C: a tier fixture the user played on the match screen, to be applied at its place in the season. */
export type TieredUserMatch = Readonly<{ fixtureId: string; session: unknown }>;

/** The eleven the user started a washed-out fixture with: the players picked, in their batting order when `order` names the keeper and captain. */
export type TieredWashedOutStart = Readonly<{ playerIds: readonly string[]; order?: TieredUserOrder | undefined }>;

/** Stage 4C: the game id of a user-played tier fixture's match (the career's id and the fixture's, so an import keeps it). */
export function tieredUserMatchGameId(careerId: string, fixtureId: string): string {
  return `${careerId}-${fixtureId}`.slice(0, 128);
}

/** The managed club's next tier fixture after the save's last played day, if the season has one. */
function nextManagedFixture(state: TieredCareerSaveState) {
  const opening = openingOfTieredSave(state);
  const team = opening.controlledTeamId;
  if (team === null) return null;
  const last = isTieredMatchDayState(state) ? state.progress.lastPlayedDate : null;
  for (const block of opening.currentSeason.tiers) {
    const fixture = block.schedule.fixtures.find((f) => (f.homeTeamId === team || f.awayTeamId === team) && (last === null || f.matchDayDate > last));
    if (block.teamIds.includes(team)) return fixture ? { fixture, tierId: block.tierId, schedule: block.schedule } : null;
  }
  return null;
}

/**
 * Plays from a save (a season's opening or a match day) through the next day with a match (club fixtures or
 * internationals), and returns the match-day state to save. Days with no match are played on the way. Yields after
 * each day. The season it plays is exactly the season `advanceTieredWorldSeasonSteps` plays, day for day. With
 * `userMatch` (stage 4C, world state V9 only) that tier fixture of the managed club is the match the user played.
 *
 * World state V21: the day of the managed club's own match also updates the remembered order, from the user's match or,
 * when the fixture is washed out, from `washedOut`, the eleven the user started it with (and their order, if they set
 * one). A day played without either carries the order unchanged.
 */
export function* playTieredWorldToNextMatchDaySteps(input: Readonly<{
  state: TieredCareerSaveState; nationPack: AnyNationPack; model?: RosterGameplayModel; userMatch?: TieredUserMatch; washedOut?: TieredWashedOutStart;
  /** Stage 8C: a V18 career's officer rule (`adviseTieredPressV1`); the open conference of the save is answered by it. */
  pressOfficer?: TieredPressOfficer;
  /** World state V27: who answers the computer sides' reviews (`captainReviews` in `@lcxxvi/ai/review-captain`); needed where a match is played. */
  reviewCaptain?: TieredReviewCaptain;
}>): Generator<TieredSeasonProgress, TieredMatchDayAdvance, void> {
  const opening = openingOfTieredSave(input.state);
  assertWorld(!isTieredSeasonFinished(input.state), "SEASON_FINISHED_CLOSE_IT_FIRST");
  const press = pressPlayOf(input.state, input.pressOfficer, "PLAYED");
  const plan = planTieredWorldSeason({ state: opening, nationPack: input.nationPack, ...(input.model ? { model: input.model } : {}), ...(press ? { press } : {}), ...(input.reviewCaptain ? { reviewCaptain: input.reviewCaptain } : {}) });
  const resume = isTieredMatchDayState(input.state) ? tieredSeasonCursorOf(input.state.progress) : null;
  const collected = archiveCollector();
  let userOrder = tieredSaveUserOrder(input.state);
  const remember = (used: TieredUserLineUp, computer: TieredUserLineUp) => {
    if (hasUserOrder(opening)) userOrder = updateTieredUserOrder({ remembered: userOrder, computer, used, clubCaptainId: tieredSaveClubCaptain(opening) });
  };
  if (input.washedOut) {
    assertWorld(!input.userMatch && tieredUserMatchWashedOut(input.state), "FIXTURE_NOT_WASHED_OUT");
    if (hasUserOrder(opening)) {
      const { setup, computer } = prepareTieredUserLineUp({ ...input, ...input.washedOut })!;
      remember(setup.selections.find((t) => t.teamId === opening.controlledTeamId)!, computer);
    }
  }
  let userMatch: TieredSeasonInput["userMatch"];
  let userPlayed = false;
  if (input.userMatch) {
    assertWorld(tieredSaveAllowsUserMatches(input.state), "USER_MATCHES_NOT_IN_THIS_SAVE");
    const next = nextManagedFixture(input.state);
    assertWorld(next !== null && next.fixture.fixtureId === input.userMatch.fixtureId, "USER_MATCH_NOT_NEXT_FIXTURE");
    const managedTeamId = opening.controlledTeamId!;
    const session = input.userMatch.session;
    const gameId = tieredUserMatchGameId(opening.careerId, input.userMatch.fixtureId);
    userMatch = { fixtureId: input.userMatch.fixtureId, play: (ctx) => {
      userPlayed = true;
      const { used, computer, ...played } = playUserTierFixture({ ...ctx, managedTeamId, gameId, session });
      remember(used, computer);
      return played;
    } };
  }
  const steps = tieredSeasonDaySteps({ ...plan.seasonInput, onKeptMatch: collected.keep, ...(userMatch ? { userMatch } : {}) }, resume);
  const schedules = opening.currentSeason.tiers.map((t) => t.schedule);
  for (let step = steps.next(); !step.done; step = steps.next()) {
    yield step.value.progress;
    const cursor = step.value.cursor;
    if (!isTieredMatchDay(schedules, opening.currentSeason.calendar, cursor.lastPlayedDate)) continue;
    assertWorld(!input.userMatch || userPlayed, "USER_MATCH_NOT_ON_NEXT_MATCH_DAY");
    const state = sealMatchDayFromCursor({ opening, cursor, userOrder, revision: input.state.revision + 1, ...(plan.press ? { press: plan.press.record() } : {}) });
    return { state, archives: collected.archives, rosterPacks: [...collected.packs.values()], seasonFinished: cursor.lastPlayedDate >= cursor.careerState.finalScheduledDate };
  }
  throw new Error("TIERED_WORLD_STATE_NO_MATCH_DAY_LEFT");
}

/** Stage 4C: what the match screen needs to play the managed club's next tier fixture, and the eleven the policy would pick. */
export type TieredUserMatchSetup = Readonly<{
  fixtureId: string; tierId: TierId; scheduleSha256: string; seasonId: string; fixtureOrdinal: number; roundNumber: number; matchDayDate: string;
  homeTeamId: string; awayTeamId: string; groundId: string; matchId: string; matchSeed: string; gameId: string;
  /** The condition state at the start of the fixture's day (its earlier fixtures involve other clubs, so both elevens are the same). */
  careerStateSha256: string;
  /** Both elevens in home, away order: the user's (picked, or the policy's when none is given) and the other side's policy eleven. */
  selections: readonly [T20TeamSelection, T20TeamSelection];
  /** The policy's eleven for the managed club ("pick for me"). */
  suggested: T20TeamSelection;
  unavailableIds: readonly string[];
  rosterPack: StagedRosterPack;
  modelId: string; modelHash: string;
  /** World state V27 only: the moment this career gives the match. The match screen starts it with exactly this. */
  moment?: MatchMomentSetup;
  /** World state V27 only: how tired the players of the two elevens start it. The match screen starts it with exactly this. */
  startingTiredness?: StartingTiredness;
}>;

/** The first day after the save's last played day with a club fixture or an international. */
function nextMatchDate(state: TieredCareerSaveState): string | null {
  const season = openingOfTieredSave(state).currentSeason;
  const last = isTieredMatchDayState(state) ? state.progress.lastPlayedDate : null;
  const dates = [...season.tiers.flatMap((t) => t.schedule.fixtures.map((f) => f.matchDayDate)), ...season.calendar.fixtures.map((f) => f.matchDate)]
    .filter((d) => last === null || d > last).sort();
  return dates[0] ?? null;
}

/** Stage 4C: whether the save's next match day is the managed club's tier fixture and the save lets the user play it. */
export function tieredUserMatchFixtureId(state: TieredCareerSaveState): string | null {
  if (!tieredSaveAllowsUserMatches(state) || isTieredSeasonFinished(state)) return null;
  const next = nextManagedFixture(state);
  return next !== null && next.fixture.matchDayDate === nextMatchDate(state) ? next.fixture.fixtureId : null;
}

/**
 * Owner item 407, for the screens: how fresh players start the managed club's next match of the season, in plain words. Read only, and
 * worked out from the season's scorecards as the match itself does it. Null for a career before world state V27, where tiredness never
 * counts, and when the club has no match left this season.
 */
export function tieredSaveFreshness(state: TieredCareerSaveState, playerIds: readonly string[]): readonly TieredFreshness[] | null {
  const opening = openingOfTieredSave(state), next = hasReviews(opening) ? nextManagedFixture(state) : null;
  if (next === null) return null;
  const date = next.fixture.matchDayDate, matches = recentWorkOf(isTieredMatchDayState(state) ? state.progress : null, date);
  const wanted = new Set(playerIds), tired = startingTirednessOn(date, matches, opening.lifecycle.activeWorld.players.filter((p) => wanted.has(p.playerId)));
  return playerIds.map((playerId) => ({
    playerId, ...tieredFreshnessWords(tired.get(playerId) ?? 0), recentBalls: matches.reduce((n, m) => n + (m.bowled.get(playerId) ?? 0), 0),
  }));
}

/**
 * Stage 9B: whether the managed club's own fixture on the next match day will be washed out. For the caller that starts
 * the match only (it plays the day instead and shows the abandonment); no view may read it before that.
 */
export function tieredUserMatchWashedOut(state: TieredCareerSaveState): boolean {
  const fixtureId = tieredUserMatchFixtureId(state);
  const weather = tieredSaveWeather(state);
  return fixtureId !== null && weather !== null && tieredFixtureWashedOut(weather, fixtureId);
}

const DAY_REACHED = Symbol("DAY_REACHED");

/**
 * Stage 4C: the setup of the managed club's next tier fixture when the save's next match day is that fixture's day: the
 * other side's policy eleven and the user's eleven (`tieredUserEleven`, or the policy's when no players are given),
 * from the condition state at the start of the day. The days before it have no match, so this plays no match. Null
 * when the next match day has no club fixture (internationals first) or the save cannot play user matches. Nothing is
 * saved.
 */
export function prepareTieredUserMatch(input: TieredUserMatchInput): TieredUserMatchSetup | null {
  return prepareTieredUserLineUp(input)?.setup ?? null;
}

type TieredUserMatchInput = Readonly<{
  state: TieredCareerSaveState; nationPack: AnyNationPack; model?: RosterGameplayModel; playerIds?: readonly string[];
  /** The keeper and captain the user named; `playerIds` is then their batting order. */
  order?: TieredUserOrder | undefined;
  /** Stage 8C: a V18 career's officer rule; an open conference is answered as playing on would answer it. */
  pressOfficer?: TieredPressOfficer;
}>;

/**
 * `prepareTieredUserMatch` with, beside the setup, the computer's order, keeper and captain for the eleven given (the
 * policy's eleven when none is): what the remembered order is filled in and updated from.
 */
export function prepareTieredUserLineUp(input: TieredUserMatchInput): Readonly<{ setup: TieredUserMatchSetup; computer: T20TeamSelection }> | null {
  const fixtureId = tieredUserMatchFixtureId(input.state);
  if (fixtureId === null) return null;
  const next = nextManagedFixture(input.state)!;
  const opening = openingOfTieredSave(input.state);
  const managedTeamId = opening.controlledTeamId!;
  const f = next.fixture;
  let prepared: Readonly<{ setup: TieredUserMatchSetup; computer: T20TeamSelection }> | null = null;
  const press = pressPlayOf(input.state, input.pressOfficer, "PLAYED");
  const plan = planTieredWorldSeason({ state: opening, nationPack: input.nationPack, ...(input.model ? { model: input.model } : {}), ...(press ? { press } : {}) });
  const resume = isTieredMatchDayState(input.state) ? tieredSeasonCursorOf(input.state.progress) : null;
  const onDayStart: TieredSeasonInput["onDayStart"] = (day) => {
    if (day.date !== f.matchDayDate) return;
    const base = tierUserFixtureSetup({ pack: day.pack, fixture: f, careerState: day.careerState, manualEntries: day.manualEntries, callUpEntries: day.callUps.entries, managedTeamId, morale: day.morale, positions: day.positions });
    const suggested = selectTieredEleven({ teamId: managedTeamId, squadIds: base.squadIds, pack: day.pack, careerState: day.careerState, unavailable: base.unavailable, morale: day.morale, positions: day.positions }).selection;
    const picked = (order?: TieredUserOrder) => input.playerIds
      ? tieredUserEleven({ teamId: managedTeamId, squadIds: base.squadIds, pack: day.pack, careerState: day.careerState, unavailable: base.unavailable, playerIds: input.playerIds, morale: day.morale, positions: day.positions, order })
      : suggested;
    const computer = picked();
    const mine = input.order ? picked(input.order) : computer;
    const setup: TieredUserMatchSetup = {
      fixtureId, tierId: next.tierId, scheduleSha256: next.schedule.scheduleSha256, seasonId: next.schedule.seasonId, fixtureOrdinal: f.ordinal,
      roundNumber: f.roundNumber, matchDayDate: f.matchDayDate, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId, groundId: f.groundId, matchId: f.matchId,
      matchSeed: f.matchSeed, gameId: tieredUserMatchGameId(opening.careerId, fixtureId), careerStateSha256: day.careerState.stateSha256,
      selections: base.userIsHome ? [mine, base.opponent] : [base.opponent, mine], suggested,
      unavailableIds: base.squadIds.filter((id) => base.unavailable.has(id)), rosterPack: day.pack, modelId: day.model.modelId, modelHash: day.model.modelHash,
      ...(day.ownMoment ? { moment: day.ownMoment(f.matchId) } : {}),
      ...(day.tired ? { startingTiredness: matchStartingTiredness(day.tired, [mine, base.opponent]) } : {}),
    };
    prepared = { setup, computer };
    throw DAY_REACHED;
  };
  try {
    const steps = tieredSeasonDaySteps({ ...plan.seasonInput, onDayStart }, resume);
    for (let step = steps.next(); !step.done; step = steps.next()) assertWorld(!isTieredMatchDay(opening.currentSeason.tiers.map((t) => t.schedule), opening.currentSeason.calendar, step.value.cursor.lastPlayedDate), "USER_MATCH_DAY_PASSED");
  } catch (error) {
    if (error !== DAY_REACHED) throw error;
  }
  return prepared;
}

/** Plays to the next match day, awaiting `yieldControl` after each day. */
export async function playTieredWorldToNextMatchDayAsync(
  input: Readonly<{ state: PersistentWorldStateV8Lifecycle3 | PersistentWorldStateV8MatchDay; nationPack: AnyNationPack; model?: RosterGameplayModel }>,
  yieldControl: (progress: TieredSeasonProgress) => Promise<void>,
): Promise<TieredMatchDayAdvance & Readonly<{ state: PersistentWorldStateV8MatchDay }>>;
export async function playTieredWorldToNextMatchDayAsync(
  input: Readonly<{ state: TieredCareerSaveState; nationPack: AnyNationPack; model?: RosterGameplayModel; userMatch?: TieredUserMatch; washedOut?: TieredWashedOutStart; pressOfficer?: TieredPressOfficer; reviewCaptain?: TieredReviewCaptain }>,
  yieldControl: (progress: TieredSeasonProgress) => Promise<void>,
): Promise<TieredMatchDayAdvance>;
export async function playTieredWorldToNextMatchDayAsync(
  input: Readonly<{ state: TieredCareerSaveState; nationPack: AnyNationPack; model?: RosterGameplayModel; userMatch?: TieredUserMatch; washedOut?: TieredWashedOutStart; pressOfficer?: TieredPressOfficer; reviewCaptain?: TieredReviewCaptain }>,
  yieldControl: (progress: TieredSeasonProgress) => Promise<void>,
): Promise<TieredMatchDayAdvance> {
  const steps = playTieredWorldToNextMatchDaySteps(input);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) return step.value;
    await yieldControl(step.value);
  }
}

/**
 * The rollover after a season played match day by match day: the same rollover, record, digests and next opening as
 * `advanceTieredWorldSeasonSteps` gives, at revision + 1. The season's kept archives were saved at its match days, so
 * none is returned here.
 */
export function closeTieredWorldSeason(input: Readonly<{
  state: TieredMatchDayState; nationPack: AnyNationPack; model?: RosterGameplayModel; auction?: TieredAuctionInput; renewals?: TieredRenewalsInput;
  /** Stage 8C: a V18 career's officer rule; the season's last conference, if still open, is answered by it. */
  pressOfficer?: TieredPressOfficer;
}>): TieredWorldSeasonAdvance {
  assertWorld(isTieredSeasonFinished(input.state), "SEASON_NOT_FINISHED");
  const press = pressPlayOf(input.state, input.pressOfficer, "ALL");
  const plan = planTieredWorldSeason({ state: input.state.opening, nationPack: input.nationPack, ...(input.model ? { model: input.model } : {}), ...(press ? { press } : {}) });
  const steps = tieredSeasonDaySteps(plan.seasonInput, tieredSeasonCursorOf(input.state.progress));
  const step = steps.next();
  assertWorld(step.done === true, "SEASON_NOT_FINISHED");
  const finished = finishTieredWorldSeason(plan, step.value, input.state.revision + 1, tieredSaveUserOrder(input.state), input.auction, input.renewals);
  return { ...finished, archives: [], rosterPacks: [] };
}

/**
 * Stage 7F: the user's renewal decisions for the managed club of a world state V14 rollover (items 107 to 112), or
 * null to stop at them (`TieredRenewalsPending`).
 */
export type TieredRenewalsInput = Readonly<{ decisions: readonly TieredRenewalDecision[] | null }>;

/**
 * Stage 7F: the managed club's renewals at the end of a finished world state V14 season (item 110): its limits and its
 * expiring players after the season's development, with the computer's suggestion. The rollover runs to the renewals
 * and stops there; nothing is saved.
 */
export function previewTieredRenewals(input: Readonly<{ state: TieredMatchDayState; nationPack: AnyNationPack; model?: RosterGameplayModel; pressOfficer?: TieredPressOfficer }>): TieredRenewalSetup {
  assertWorld(tieredSaveHasRenewals(input.state), "RENEWALS_NEED_WORLD_STATE_V14");
  const never = () => { throw new Error("LC_TIERED_RENEWALS_NOT_REACHED"); };
  try {
    closeTieredWorldSeason({ ...input, auction: { run: never, decisions: [] }, renewals: { decisions: null } });
  } catch (error) {
    if (error instanceof TieredRenewalsPending) return error.setup;
    throw error;
  }
  throw new Error("LC_TIERED_RENEWALS_NOT_REACHED");
}

/**
 * Plan step 6: the auction engine (`runTieredAuction` from `@lcxxvi/simulation/auction`, passed in so the career
 * worker loads it only when an auction runs) and the user's decisions so far, for a world state V12 rollover.
 */
export type TieredAuctionInput = Readonly<{ run: RunTieredAuction; decisions: readonly TieredAuctionDecision[] }>;

const AUCTION_SEEN = Symbol("AUCTION_SEEN");

/**
 * Plan step 6: the pre-season auction of a finished world state V12 season, as far as the user's decisions go: its
 * set-up (the clubs and the lots, with what each club believes of each player) and its state, complete or waiting for
 * the user's next decision. The rollover runs to the auction and stops there; nothing is saved.
 */
export function previewTieredAuction(input: Readonly<{
  state: TieredMatchDayState; nationPack: AnyNationPack; model?: RosterGameplayModel; auction: TieredAuctionInput; renewals?: TieredRenewalsInput;
  pressOfficer?: TieredPressOfficer;
}>): Readonly<{ setup: TieredAuctionSetup; run: TieredAuctionRun }> {
  assertWorld(tieredSaveHasAuction(input.state), "AUCTION_NEEDS_WORLD_STATE_V12");
  let seen: { setup: TieredAuctionSetup; run: TieredAuctionRun } | null = null;
  const run: RunTieredAuction = (setup, decisions) => {
    seen = { setup, run: input.auction.run(setup, decisions) };
    throw AUCTION_SEEN;
  };
  try {
    closeTieredWorldSeason({ ...input, auction: { run, decisions: input.auction.decisions } });
  } catch (error) {
    if (error !== AUCTION_SEEN && !(error instanceof TieredAuctionPending)) throw error;
  }
  assertWorld(seen !== null, "AUCTION_NOT_REACHED");
  return seen;
}

/** One season, awaiting `yieldControl` after each day. */
export async function advanceTieredWorldSeasonAsync(
  input: Readonly<{ state: TieredOpeningState; nationPack: AnyNationPack; model?: RosterGameplayModel; pressOfficer?: TieredPressOfficer; reviewCaptain?: TieredReviewCaptain }>,
  yieldControl: (progress: TieredSeasonProgress) => Promise<void>,
): Promise<TieredWorldSeasonAdvance> {
  const steps = advanceTieredWorldSeasonSteps(input);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) return step.value;
    await yieldControl(step.value);
  }
}

// ----- Stage 7A: scouted estimates ------------------------------------------------------------------------------------

/**
 * The fields of a season opening, checked to be at its opening (nothing of the season played), with the economy's
 * and the cash state's version ids replaced: the shared step of the one-way migrations below. Every balance, ledger
 * entry and hash chain is kept as it is.
 */
function migratedOpeningCore<T extends PersistentWorldStateV10 | PersistentWorldStateV11>(
  opening: T, economyVersion: typeof SQUAD_ECONOMY_STATE_V3_VERSION | typeof SQUAD_ECONOMY_STATE_V4_VERSION,
  cashStateVersion: typeof CLUB_CASH_STATE_V2_VERSION | typeof CLUB_CASH_STATE_V3_VERSION,
) {
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { economySha256: _e, ...economyCore } = opening.economy;
  void _e;
  const economy = sealTieredEconomyState({ ...economyCore, economyVersion, cash: { ...economyCore.cash, cashStateVersion } } as never) as TieredEconomyState;
  const { stateSha256: _s, worldStateVersion: _v, ...rest } = opening;
  void _s; void _v;
  return { ...rest, economy };
}

/**
 * Stage 7A: the one-way migration of a world state V10 career to V11, at a season opening. Every field of the opening is
 * kept; the economy becomes V3 (cash state V2, its V1 entries kept as they are, so every balance and hash chain is
 * unchanged); every club gets the cheapest scouting level (free) and no matches seen, as a new career starts. The
 * revision is kept: nothing of the season has been played. There is no way back to V10.
 */
export function migrateTieredWorldStateV10ToV11(state: PersistentWorldStateV10): PersistentWorldStateV11 {
  const opening = PersistentWorldStateV10Schema.parse(state);
  const core = migratedOpeningCore(opening, SQUAD_ECONOMY_STATE_V3_VERSION, CLUB_CASH_STATE_V2_VERSION);
  const scouting = createInitialTieredScoutingState({
    teamIds: opening.lifecycle.activeWorld.teams.map((t) => t.teamId), seasonNumber: opening.currentSeasonNumber, basis: "MIGRATION",
    baseSeed: opening.worldIdentity.baseSeed, players: livePlayersOf(opening.lifecycle, opening.economy),
  });
  return sealTieredOpeningState({ ...core, worldStateVersion: PERSISTENT_WORLD_STATE_V11_VERSION, scouting }) as PersistentWorldStateV11;
}

/**
 * Plan step 6 (owner decision 78): the one-way upgrade of a world state V11 career to V12, at a season opening, when the
 * user asks. As the V10 to V11 migration does, every field of the opening is kept: the scouting state as it stands (each
 * club's level, setting and ranges), every balance and every cash ledger entry as written (V1 and V2 entries stay as
 * they are; only the cash state becomes V3, so it may hold auction signing fees from now on). The economy becomes V4
 * and the career has held no auction yet (`lastAuction` null); its first auction is at the end of this season. The
 * revision is kept: nothing of the season has been played. The V11 state is read, never changed. There is no way back.
 */
export function migrateTieredWorldStateV11ToV12(state: PersistentWorldStateV11): PersistentWorldStateV12 {
  const core = migratedOpeningCore(PersistentWorldStateV11Schema.parse(state), SQUAD_ECONOMY_STATE_V4_VERSION, CLUB_CASH_STATE_V3_VERSION);
  return sealTieredOpeningState({ ...core, worldStateVersion: PERSISTENT_WORLD_STATE_V12_VERSION, lastAuction: null }) as PersistentWorldStateV12;
}

/**
 * Stage 7A: the user's standing scouting order for the next pre-season, set on a V11 save at an opening or after a
 * match day. Only the opening's scouting state changes; a match-day save is sealed again beside the changed opening,
 * keeping its progress and revision. Nothing of the season played changes.
 */
export function withTieredUserScoutingSetting(state: TieredCareerSaveState, level: ScoutingLevel): TieredCareerSaveState {
  const opening = openingOfTieredSave(state);
  assertWorld(hasScouting(opening), "SCOUTING_NEEDS_WORLD_STATE_V11");
  const { stateSha256: _s, ...core } = opening;
  void _s;
  const next = sealTieredOpeningState({ ...core, scouting: withUserScoutingSetting(opening.scouting, level) });
  return besideOpening(state, next);
}

/** A save with its opening replaced: the opening itself, or a match-day save sealed again beside it (progress and revision kept). */
function besideOpening(state: TieredCareerSaveState, next: TieredOpeningState): TieredCareerSaveState {
  if (!isTieredMatchDayState(state)) return next;
  if (hasUserOrder(next)) {
    const md = state as OrderedMatchDay;
    return sealTieredOrderedMatchDayState({ opening: next, progress: md.progress, revision: md.revision, press: md.press, userOrder: md.userOrder });
  }
  if (next.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION) {
    const md = state as PersistentWorldStateV20MatchDay;
    return sealTieredMatchDayStateV20({ opening: next, progress: md.progress, revision: md.revision, press: md.press });
  }
  const progress = state.progress as TieredSeasonProgressV2Record;
  // Plan step 6: a V12 match-day save is sealed beside its V12 opening; stage 7D: V13 beside V13; stage 7F: V14 beside V14.
  if (next.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION) {
    return sealTieredMatchDayStateV19({ opening: next, progress, revision: state.revision, press: (state as PersistentWorldStateV19MatchDay).press });
  }
  if (next.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION) {
    return sealTieredMatchDayStateV18({ opening: next, progress, revision: state.revision, press: (state as PersistentWorldStateV18MatchDay).press });
  }
  if (next.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION) return sealTieredMatchDayStateV17({ opening: next, progress, revision: state.revision });
  if (next.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION) return sealTieredMatchDayStateV16({ opening: next, progress, revision: state.revision });
  if (next.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION) return sealTieredMatchDayStateV15({ opening: next, progress, revision: state.revision });
  if (next.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION) return sealTieredMatchDayStateV14({ opening: next, progress, revision: state.revision });
  return next.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION
    ? sealTieredMatchDayStateV13({ opening: next, progress, revision: state.revision })
    : next.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION
      ? sealTieredMatchDayStateV12({ opening: next, progress, revision: state.revision })
      : sealTieredMatchDayStateV11({ opening: next as PersistentWorldStateV11, progress, revision: state.revision });
}

// ----- Stage 7D: targeted scouting ------------------------------------------------------------------------------------

/**
 * Stage 7D (owner items 93 to 96, with 5 and 78): the one-way upgrade of a world state V12 career to V13, at a season
 * opening, when the user asks. Every field of the opening is kept: the economy (V4) with every balance and ledger entry,
 * the last auction, and the scouting state as it stands (each club's level, fee, setting and ranges), which becomes
 * state V2 on config V2 (config V1's numbers unchanged) with no targets yet. The revision is kept: nothing of the season
 * has been played. The V12 state is read, never changed, and the same V12 state gives the same V13 state. No way back.
 */
export function migrateTieredWorldStateV12ToV13(state: PersistentWorldStateV12): PersistentWorldStateV13 {
  const opening = PersistentWorldStateV12Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { stateSha256: _s, worldStateVersion: _v, scouting, ...rest } = opening;
  void _s; void _v;
  return sealTieredOpeningState({ ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V13_VERSION, scouting: scoutingStateV2Of(scouting, TIERED_SCOUTING_CONFIG_V2) }) as PersistentWorldStateV13;
}

/**
 * Stage 7D (items 93 to 95): the user's club targets players for this season, at its opening (nothing of the season
 * played, so every target has the whole season's rounds and is fixed before the next auction starts). Each player is
 * outside the club's squad, in the game (at a club in any tier or a free agent) and not already targeted; the club's
 * targets stay within its level's slots; each is paid for from club cash (a `SCOUTING_FEE` entry), which must cover
 * them. The targets narrow the club's ranges at the next rollover and then end (item 96). The revision is kept.
 */
export function buyTieredUserScoutingTargets(state: PersistentWorldStateV13, playerIds: readonly string[]): PersistentWorldStateV13;
export function buyTieredUserScoutingTargets(state: PersistentWorldStateV14, playerIds: readonly string[]): PersistentWorldStateV14;
export function buyTieredUserScoutingTargets(state: PersistentWorldStateV15, playerIds: readonly string[]): PersistentWorldStateV15;
export function buyTieredUserScoutingTargets(state: PersistentWorldStateV16, playerIds: readonly string[]): PersistentWorldStateV16;
export function buyTieredUserScoutingTargets(state: PersistentWorldStateV17, playerIds: readonly string[]): PersistentWorldStateV17;
export function buyTieredUserScoutingTargets(state: PersistentWorldStateV18, playerIds: readonly string[]): PersistentWorldStateV18;
export function buyTieredUserScoutingTargets(state: TieredCareerSaveState, playerIds: readonly string[]): PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28;
export function buyTieredUserScoutingTargets(state: TieredCareerSaveState, playerIds: readonly string[]): PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 {
  assertWorld(!isTieredMatchDayState(state) && hasTargets(state), "TARGETS_ONLY_AT_A_WORLD_STATE_V13_OPENING");
  const opening = state;
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "TARGETS_ONLY_AT_A_WORLD_STATE_V13_OPENING");
  const teamId = opening.controlledTeamId;
  assertWorld(teamId !== null && playerIds.length > 0, "TARGETS_NEED_A_MANAGED_CLUB_AND_PLAYERS");
  const config = TIERED_SCOUTING_CONFIG_V2;
  const club = opening.scouting.clubs.find((c) => c.teamId === teamId)!;
  const own = new Set(opening.lifecycle.activeWorld.teams.find((t) => t.teamId === teamId)!.squadIds);
  const live = new Map(livePlayersOf(opening.lifecycle, opening.economy).map((p) => [p.playerId, p]));
  const already = new Set(club.targets.map((t) => t[0]));
  assertWorld(new Set(playerIds).size === playerIds.length, "TARGET_TWICE");
  for (const id of playerIds) assertWorld(live.has(id) && !own.has(id) && !already.has(id), `TARGET_NOT_ALLOWED:${id}`);
  assertWorld(club.targets.length + playerIds.length <= scoutingTargetRule(config, club.level).slots, "TARGET_SLOTS");
  const balance = opening.economy.cash.balances.find((b) => b.teamId === teamId)!.balanceK;
  assertWorld(balance >= playerIds.length * config.targetFeeK, "TARGET_CASH");
  const economy = payTieredScoutingTargetFees(opening.economy, {
    teamId, tierId: tierIdOfTeam(tiersOfSeasonState(season), teamId), seasonNumber: opening.currentSeasonNumber, date: season.careerState.startDate,
    feeK: config.targetFeeK, players: playerIds.map((id) => live.get(id)!),
  });
  const rounds = COMPETITION.tierLeague.rounds;
  const scouting = withClubScoutingTargets(opening.scouting, teamId, playerIds.map((id) => [id, rounds] as ScoutingTarget));
  const { stateSha256: _s, ...core } = opening;
  void _s;
  return sealTieredOpeningState({ ...core, economy, scouting }) as PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28;
}

// ----- Stage 7F: the managed club's own renewals ---------------------------------------------------------------------

/**
 * Stage 7F (owner item 113, as item 78): the one-way upgrade of a world state V13 career to V14, at a season opening,
 * when the user asks. Every field of the opening is kept; the career has held no renewals of its own yet
 * (`lastRenewals` null): its first are at the end of this season. The revision is kept. The V13 state is read, never
 * changed, and the same V13 state gives the same V14 state. There is no way back.
 */
export function migrateTieredWorldStateV13ToV14(state: PersistentWorldStateV13): PersistentWorldStateV14 {
  const opening = PersistentWorldStateV13Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { stateSha256: _s, worldStateVersion: _v, ...rest } = opening;
  void _s; void _v;
  return sealTieredOpeningState({ ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V14_VERSION, lastRenewals: null }) as PersistentWorldStateV14;
}

// ----- Stage 8A: morale, club captains and named friends and rivals ---------------------------------------------------

/** Item 135: what the upgrade replays: the last completed season's saved record and the roster pack it was played on. */
export type TieredMoraleUpgradeSource = Readonly<{ record: CompletedTieredSeasonRecord; seasonPack: StagedRosterPack }>;

/**
 * Stage 8A (item 135): the one-way upgrade of a world state V14 career to V15, at a season opening, when the user asks.
 * Every field of the opening is kept. Morale is worked out by replaying the last completed season from its saved
 * record, its roster pack and the economy ledger (`replayTieredMoraleSeason`); a career still in its first season has
 * nothing to replay and starts at 50, as a new career does. Captains and bonds start at this opening, with no captaincy
 * effect. Refused (`MORALE_UPGRADE_...`) without the record or pack of the last season, or when they are not that
 * season's; the V14 career is then left as it was and stays playable. The revision is kept. The V14 state is read,
 * never changed, and the same V14 state and season give the same V15 state. There is no way back.
 */
export function migrateTieredWorldStateV14ToV15(state: PersistentWorldStateV14, nationPack: AnyNationPack, last: TieredMoraleUpgradeSource | null): PersistentWorldStateV15 {
  const opening = PersistentWorldStateV14Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const n = opening.currentSeasonNumber;
  const baseSeed = opening.worldIdentity.baseSeed;
  const world = tieredMoraleOpeningWorld({
    seasonNumber: n, calendarYear: opening.currentCalendarYear, baseSeed, lifecycle: opening.lifecycle, economy: opening.economy, nationalityLedger: opening.nationalityLedger,
  }, nationPack);
  let carry = null;
  if (n > 1) {
    assertWorld(last !== null, "MORALE_UPGRADE_NEEDS_LAST_SEASON");
    const ref = opening.completedSeasons.at(-1);
    const { record, seasonPack } = last;
    assertWorld(ref && record.seasonNumber === n - 1 && record.seasonId === ref.seasonId && record.recordSha256 === ref.recordSha256, "MORALE_UPGRADE_RECORD");
    const squadOf = new Map(seasonPack.world.teams.map((t) => [t.teamId, new Set(t.squadIds)]));
    const packPlayers = new Set(seasonPack.world.players.map((p) => p.playerId));
    assertWorld(squadOf.size === 24 && [...squadOf.values()].every((s) => [...s].every((id) => packPlayers.has(id))), "MORALE_UPGRADE_PACK");
    for (const tier of record.tiers) for (const c of (tier.completedMatches as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed)) for (const t of c.selectedTeams) {
      assertWorld(t.playerIds.every((id) => squadOf.get(t.teamId)?.has(id)), "MORALE_UPGRADE_PACK_NOT_THE_SEASONS");
    }
    const nextClubOf = new Map<string, string | null>();
    for (const t of world.teams) for (const id of t.squadIds) nextClubOf.set(id, t.teamId);
    for (const id of world.freeAgentIds) nextClubOf.set(id, null);
    carry = replayTieredMoraleSeason({
      seasonNumber: n - 1, calendarYear: record.calendarYear, teams: seasonPack.world.teams, players: seasonPack.world.players,
      tierCompletions: record.tiers.map((t) => t.completedMatches), internationalCompletions: record.internationalCompletions,
      end: {
        championTeamId: record.championTeamId, tierWinners: record.tiers.map((t) => t.championTeamId),
        movements: record.tiers.flatMap((t) => [
          ...t.promotedTeamIds.map((teamId) => ({ teamId, direction: "PROMOTED" as const })), ...t.relegatedTeamIds.map((teamId) => ({ teamId, direction: "RELEGATED" as const })),
        ]),
      },
      ledger: opening.economy.ledger, nationOf: world.nationOf, nextClubOf,
    });
  }
  const morale = tieredMoraleOpening({ carry, world, freshCaptains: true }).state as TieredMoraleStateV1;
  const { stateSha256: _s, worldStateVersion: _v, ...rest } = opening;
  void _s; void _v;
  return sealTieredOpeningState({ ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V15_VERSION, morale }) as PersistentWorldStateV15;
}

/**
 * Stage 8A (item 130): the user names the managed club's captain at a season's opening. Any player of the squad may be
 * named; only the captain changes (the captaincy's effect follows from the captain before him). The revision is kept.
 */
export function nameTieredUserClubCaptain(state: TieredCareerSaveState, playerId: string): PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 {
  assertWorld(!isTieredMatchDayState(state) && hasMorale(state), "CAPTAIN_ONLY_AT_A_WORLD_STATE_V15_OPENING");
  const season = state.currentSeason;
  assertWorld(season.revision === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "CAPTAIN_ONLY_AT_A_WORLD_STATE_V15_OPENING");
  const teamId = state.controlledTeamId;
  assertWorld(teamId !== null, "CAPTAIN_NEEDS_A_MANAGED_CLUB");
  const team = state.lifecycle.activeWorld.teams.find((t) => t.teamId === teamId)!;
  const { stateSha256: _s, ...core } = state;
  void _s;
  return sealTieredOpeningState({ ...core, morale: nameTieredClubCaptain<TieredMoraleState>(state.morale, team, playerId) }) as PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28;
}

/**
 * Stage 8B (items 157 and 161; design 7.3): the one-way upgrade of a world state V15 or V16 career to V17, at a season
 * opening, when the user asks. Every player gets five traits, drawn as at the start of a career (by base seed and
 * player id); morale, reasons, captains and bonds are carried over unchanged; the name layer is kept (V16) or null
 * (V15). Every other field is kept, the revision too. The V15 or V16 state is read, never changed, and the same state
 * gives the same V17 state. There is no way back.
 */
export function migrateTieredWorldStateV15OrV16ToV17(state: PersistentWorldStateV15 | PersistentWorldStateV16): PersistentWorldStateV17 {
  const opening = state.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION ? PersistentWorldStateV16Schema.parse(state) : PersistentWorldStateV15Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { stateSha256: _s, worldStateVersion: _v, morale, ...rest } = opening;
  void _s; void _v;
  const nameLayer = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION ? opening.nameLayer : null;
  return sealTieredOpeningState({
    ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V17_VERSION, morale: tieredMoraleStateV2FromV1(morale, opening.worldIdentity.baseSeed), nameLayer,
  }) as PersistentWorldStateV17;
}

/**
 * Stage 8C (item 173, Q10; design 7.2): the one-way upgrade of a world state V17 career to V18, at a season opening,
 * when the user asks. Every field is kept, the revision too; the morale state becomes V3 (rules V3, the press codes),
 * every value unchanged. The season's first conference follows its first tier match. The V17 state is read, never
 * changed, and the same V17 state gives the same V18 state. There is no way back.
 */
export function migrateTieredWorldStateV17ToV18(state: PersistentWorldStateV17): PersistentWorldStateV18 {
  const opening = PersistentWorldStateV17Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { stateSha256: _s, worldStateVersion: _v, morale, ...rest } = opening;
  void _s; void _v;
  return sealTieredOpeningState({ ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V18_VERSION, morale: tieredMoraleStateV3FromV2(morale) }) as PersistentWorldStateV18;
}

/**
 * Stage E2b (stage 10A section 3.4): the one-way upgrade of a world state V18 career to V19, at a season opening. A label
 * step only: every field is kept unchanged (identity V2, lifecycle V3 with model V1, the revision), so the career
 * develops, plays and hashes its contents exactly as on V18. Existing careers are never given an edited world. The V18
 * state is read, never changed, and the same V18 state gives the same V19 state. There is no way back.
 */
export function migrateTieredWorldStateV18ToV19(state: PersistentWorldStateV18): PersistentWorldStateV19 {
  const opening = PersistentWorldStateV18Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { stateSha256: _s, worldStateVersion: _v, ...rest } = opening;
  void _s; void _v;
  return sealTieredOpeningState({ ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION }) as PersistentWorldStateV19;
}

/**
 * Stage 9B (item 206, Q9): the one-way upgrade of a world state V19 career to V20, at a season opening, when the user asks.
 * Every field is kept, the revision too, and the pinned weather rules are added, so the season's fixtures may be washed
 * out from its first match day. The V19 state is read, never changed, and the same V19 state gives the same V20 state.
 * There is no way back.
 */
export function migrateTieredWorldStateV19ToV20(state: PersistentWorldStateV19): PersistentWorldStateV20 {
  const opening = PersistentWorldStateV19Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { stateSha256: _s, worldStateVersion: _v, ...rest } = opening;
  void _s; void _v;
  return sealTieredOpeningState({ ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V20_VERSION, weather: TIERED_WEATHER_REF_V1 }) as PersistentWorldStateV20;
}

/**
 * The one-way upgrade of a world state V20 career to V21 (owner items 235 to 239), at a season opening, when the user
 * asks. Every field is kept, the revision too, with nothing remembered yet, so no match or number changes. The V20 state
 * is read, never changed, and the same V20 state gives the same V21 state. There is no way back.
 */
export function migrateTieredWorldStateV20ToV21(state: PersistentWorldStateV20): PersistentWorldStateV21 {
  const opening = PersistentWorldStateV20Schema.parse(state);
  const season = opening.currentSeason;
  assertWorld(season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0), "MIGRATION_NOT_AT_SEASON_OPENING");
  const { stateSha256: _s, worldStateVersion: _v, ...rest } = opening;
  void _s; void _v;
  return sealTieredOpeningState({ ...rest, worldStateVersion: PERSISTENT_WORLD_STATE_V21_VERSION, userOrder: null }) as PersistentWorldStateV21;
}

/**
 * Stage 8A: a V15 save's morale now: the opening's, with the matches played so far (a match-day save) applied in play
 * order. Null for a save without morale. Read only. Stage 8C: a V18 save's press is applied too (its open conference
 * stays open), with the officer rule passed in.
 */
export function tieredSaveMorale(state: TieredCareerSaveState, pressOfficer?: TieredPressOfficer): ReturnType<typeof createTieredMoraleTracker> | null {
  return tieredSavePress(state, pressOfficer)?.tracker ?? null;
}

/** Stage 8C: a save's morale and press now (the season's conferences so far, the open one and the counts). */
export type TieredSavePress = Readonly<{
  tracker: ReturnType<typeof createTieredMoraleTracker>;
  /** Null for a career without press. */
  press: Readonly<{
    log: readonly TieredPressLogEntry[]; open: TieredPressConferenceQuestions | null; promise: string | null; counts: TieredPressSeasonCounts;
    record: TieredPressRecordV1 | null;
    /** Each player's Player-group and Squad-group press totals so far this season (the caps). */
    totals: ReturnType<TieredPressSeason["totals"]>;
  }> | null;
}>;

export function tieredSavePress(state: TieredCareerSaveState, pressOfficer?: TieredPressOfficer): TieredSavePress | null {
  const opening = openingOfTieredSave(state);
  if (!hasMorale(opening)) return null;
  const world = opening.lifecycle.activeWorld;
  const tracker = createTieredMoraleTracker(opening.morale, { teams: world.teams, players: world.players, calendarYear: opening.currentCalendarYear, ...positionsOf(opening), restingClubId: hasReviews(opening) ? opening.controlledTeamId : null });
  const play = pressPlayOf(state, pressOfficer, "NONE");
  const run = play && hasPress(opening) ? tieredPressRun(opening, play) : null;
  const press = run ? createTieredPressSeason(run.setup(), tracker, {
    schedules: opening.currentSeason.tiers.map((t) => t.schedule), calendar: opening.currentSeason.calendar, teams: world.teams, players: world.players,
    morale: opening.morale, manual: [],
  }) : null;
  if (isTieredMatchDayState(state)) {
    replayTieredSeasonMorale(tracker, state.progress, [], press);
    if (run && press) press.setup.afterResume?.();
  }
  return {
    tracker,
    press: press && run ? { log: press.log, open: press.open, promise: press.openPromise(), counts: press.counts, record: run.record(), totals: press.totals() } : null,
  };
}

/**
 * Stage 8C: the user's answers to the managed club's open conference (one answer, 0 to 2, per question), or null for
 * the assistant's (`LC_TIERED_PRESS_OFFICER_V1`), on a V18 match-day save. The record gains the conference (source
 * user or assistant) and the revision goes up by one; nothing is played. Refused when no conference is open
 * (`PRESS_NOTHING_OPEN`) or the answers do not fit its questions (`PRESS_ANSWER`).
 */
export function answerTieredPress(state: TieredCareerSaveState, answers: readonly number[] | null, pressOfficer: TieredPressOfficer): PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay {
  assertWorld(isTieredMatchDayState(state) && hasPress(state.opening), "PRESS_ONLY_ON_A_WORLD_STATE_V18_MATCH_DAY");
  const now = tieredSavePress(state, pressOfficer);
  const open = now?.press?.open ?? null;
  assertWorld(open !== null && now?.press?.record, "PRESS_NOTHING_OPEN");
  const given = answers ?? tieredPressOfficerAnswers(pressOfficer, open);
  assertWorld(given.length === open.questions.length && given.every((a) => Number.isInteger(a) && a >= 0 && a <= 2), "PRESS_ANSWER");
  const md = state as PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay;
  const record = sealTieredPressRecord({
    seasonNumber: md.opening.currentSeasonNumber, managedTeamId: md.opening.controlledTeamId!,
    conferences: [...now.press.record.conferences, tieredPressRecordEntry(open, given, answers === null ? "ASSISTANT" : "USER")],
  });
  return sealPressMatchDay(md, md.revision + 1, record);
}
