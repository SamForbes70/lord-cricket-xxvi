import { canonicalJson, type CareerMatchDigest, type ManualUnavailability, type SeasonTeamTableRow, type StagedRosterPack, type WorldPack } from "@lcxxvi/contracts";
import type {
  InternationalCallUps, InternationalT20Calendar, NationPack, T20InternationalMatchCompletion, T20TierMatchCompletion,
  TieredCareerDayState, TierId, TierSeasonSchedule,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import { GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID } from "./model-registry.js";
import { buildLifecycleRosterPack } from "./player-lifecycle.js";
import type { RosterGameplayModel, RosterT20Session } from "./roster-t20-match.js";
import { addCalendarDays } from "./season-scheduler.js";
import { emptyInternationalCallUps, nameWindowSquads, validateInternationalCallUps, withNamedWindow, type NationalSquad, type ProtectionHit } from "./tiered-call-ups.js";
import { advanceTieredCareerDay, createTieredCareerDayState, validateTieredCareerDayState } from "./tiered-career-condition.js";
import { generateInternationalCalendar } from "./tiered-international-calendar.js";
import {
  buildInternationalRosterPack, keepsInternationalArchive, keepsTierFixtureArchive, simulateInternational, simulateTierFixture,
} from "./tiered-match.js";
import { generateTieredSeasonSchedules } from "./tiered-season-schedule.js";
import { nationsTable, playerStatistics, seasonEnd, tierTable, type SeasonEndResult, type TieredPlayerStats } from "./tiered-tables.js";

/**
 * Plan step 5, stage 3 part A: the headless driver of a multi-tier season (192 matches) and of a run of seasons that
 * rolls tiers. Headless and in memory: nothing is persisted, saved or exported (world state V8, export V9 and archive
 * storage are part C; money is part B).
 *
 * Order of a season (design sections 5 and 6): each day from round 1 (day 0) to round 14 (day 39), the club fixtures of
 * tier 1, then tier 2, then tier 3, each in fixture ordinal order; then the day's internationals in ordinal order; then,
 * at the end of a naming day (after round 4, day 9; after round 9, day 24), every nation names its squad; then the day
 * advances (recovery and readiness). Internationals fall only on days with no club fixture.
 *
 * Every match is played on the season's gameplay model (`GAMEPLAY_T20_MODEL_ID`, calibrated-t20-03). The run is a
 * generator that yields after each day, so a caller can turn its event loop; the result depends only on the input.
 */
const hash = createStateHasher().hash;
const COMPETITION = T20_TIERED_LEAGUE_COMPETITION;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
const NATION_IDS = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"] as const;
export const TIERED_SEASON_RESULT_VERSION = "LC_STEP5_TIERED_SEASON_RESULT_V1" as const;
export const DEFAULT_TIERED_GAMEPLAY_MODEL: RosterGameplayModel = Object.freeze({ modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });

function assertSeason(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_SEASON_${code}`);
}

export type TieredSeasonInput = Readonly<{
  worldId: string;
  careerId: string;
  seasonNumber: number;
  seasonSeed: string;
  startDate: string;
  /** The season's world: the 24 clubs and their squads (`fictional-tiers-24-01` in season 1). */
  world: WorldPack;
  nationPack: NationPack;
  /** The season's three tiers, eight clubs each. */
  tiers: readonly [readonly string[], readonly string[], readonly string[]];
  /** The managed club, for the archive keep rule; null for a run with no managed club. */
  managedTeamId: string | null;
  /** The manual availability entries (the tiered world has no manual pack yet: empty by default). */
  manualEntries?: readonly ManualUnavailability[];
  model?: RosterGameplayModel;
  /** Stage 3 part B: the nationality ledger's players (created during the career), for call-ups. Not part of the result. */
  ledgerNationality?: Readonly<Record<string, string>>;
  /**
   * Stage 3 part C: called for each match that keeps its full archive (the keep rule), with what the archive is made
   * from. Not part of the result, and it cannot change it: the result hashes only what the season produced.
   */
  onKeptMatch?: (kept: KeptMatch) => void;
}>;

/** A match that keeps its full archive: its completion, the completed session and the roster pack it was played on. */
export type KeptMatch =
  | Readonly<{ kind: "CLUB"; tierId: TierId; completion: T20TierMatchCompletion; session: RosterT20Session; pack: StagedRosterPack }>
  | Readonly<{ kind: "INTERNATIONAL"; completion: T20InternationalMatchCompletion; session: RosterT20Session; pack: StagedRosterPack }>;

export type MatchKeepRecord = Readonly<{ fixtureId: string; kind: "CLUB" | "INTERNATIONAL"; tierId: TierId | null; keepsArchive: boolean; digestWritten: boolean }>;

export type TieredSeasonResult = Readonly<{
  resultVersion: typeof TIERED_SEASON_RESULT_VERSION;
  seasonId: string;
  gameId: string;
  seasonNumber: number;
  seasonSeedHash: string;
  startDate: string;
  managedTeamId: string | null;
  managedTierId: TierId | null;
  modelId: string;
  modelHash: string;
  rosterPackSha256: string;
  tiers: readonly [readonly string[], readonly string[], readonly string[]];
  schedules: readonly [TierSeasonSchedule, TierSeasonSchedule, TierSeasonSchedule];
  calendar: InternationalT20Calendar;
  callUps: InternationalCallUps;
  squads: readonly NationalSquad[];
  protectionHits: readonly ProtectionHit[];
  tierCompletions: readonly [readonly T20TierMatchCompletion[], readonly T20TierMatchCompletion[], readonly T20TierMatchCompletion[]];
  internationalCompletions: readonly T20InternationalMatchCompletion[];
  /** Digests written at simulation time, for the matches that do not keep a full archive. */
  digests: readonly CareerMatchDigest[];
  keepRecords: readonly MatchKeepRecord[];
  careerState: TieredCareerDayState;
  tables: readonly [readonly SeasonTeamTableRow[], readonly SeasonTeamTableRow[], readonly SeasonTeamTableRow[]];
  nationsTable: readonly SeasonTeamTableRow[];
  clubStatistics: readonly TieredPlayerStats[];
  internationalStatistics: readonly TieredPlayerStats[];
  end: SeasonEndResult;
  /** The fewest available players any club had for any of its fixtures. */
  minimumAvailableForAnyFixture: number;
  minimumAvailableByClub: Readonly<Record<string, number>>;
  callUpsByClub: Readonly<Record<string, number>>;
  resultSha256: string;
}>;

/** After each day: the date, matches so far, and the hashes of the condition state and call-ups at the end of the day. */
export type TieredSeasonProgress = Readonly<{ date: string; dayOffset: number; clubMatchesPlayed: number; internationalsPlayed: number; careerStateSha256: string; callUpsSha256: string }>;

/** The season's id and game id, in the persistent world's form (`<worldId>-s001`, `<careerId>-game-s001`). */
export function tieredSeasonIds(worldId: string, careerId: string, seasonNumber: number) {
  const suffix = `s${String(seasonNumber).padStart(3, "0")}`;
  return { seasonId: `${worldId}-${suffix}`, gameId: `${careerId}-game-${suffix}` };
}

export function* tieredSeasonSteps(input: TieredSeasonInput): Generator<TieredSeasonProgress, TieredSeasonResult, void> {
  const model = input.model ?? DEFAULT_TIERED_GAMEPLAY_MODEL;
  const manual = input.manualEntries ?? [];
  const { seasonId, gameId } = tieredSeasonIds(input.worldId, input.careerId, input.seasonNumber);
  assertSeason(input.world.teams.length === 24 && JSON.stringify(input.world.teams.map((t) => t.teamId)) === JSON.stringify(COMPETITION.teamIds), "WORLD_TEAMS");
  const pack: StagedRosterPack = buildLifecycleRosterPack(input.world, input.worldId, input.seasonNumber, 0);
  const schedules = generateTieredSeasonSchedules({ seasonId, gameId, seasonSeed: input.seasonSeed, startDate: input.startDate, tiers: input.tiers });
  const calendar = generateInternationalCalendar({ seasonId, gameId, seasonNumber: input.seasonNumber, seasonSeed: input.seasonSeed, startDate: input.startDate, nationPack: input.nationPack });
  const clubDays = new Set(schedules[0].rounds.map((r) => r.matchDayDate));
  assertSeason(calendar.fixtures.every((f) => !clubDays.has(f.matchDate)), "INTERNATIONAL_ON_CLUB_DAY");
  const managedTierIndex = input.managedTeamId === null ? -1 : input.tiers.findIndex((t) => t.includes(input.managedTeamId!));
  assertSeason(input.managedTeamId === null || managedTierIndex >= 0, "MANAGED_CLUB_NOT_IN_A_TIER");
  const managedTierId: TierId | null = managedTierIndex < 0 ? null : TIER_IDS[managedTierIndex]!;

  let careerState = createTieredCareerDayState({ careerId: input.careerId, pack, schedules, calendar });
  let callUps = emptyInternationalCallUps(seasonId, calendar);
  const squads: NationalSquad[] = [];
  const hits: ProtectionHit[] = [];
  const internationalPacks = new Map<number, StagedRosterPack>();
  const tierCompletions: T20TierMatchCompletion[][] = [[], [], []];
  const internationalCompletions: T20InternationalMatchCompletion[] = [];
  const digests: CareerMatchDigest[] = [];
  const keepRecords: MatchKeepRecord[] = [];
  const minimumAvailableByClub: Record<string, number> = {};
  const noteAvailable = (teamId: string, count: number) => { minimumAvailableByClub[teamId] = Math.min(minimumAvailableByClub[teamId] ?? count, count); };

  for (let dayOffset = 0; ; dayOffset += 1) {
    const date = careerState.currentDate;
    assertSeason(date === addCalendarDays(input.startDate, dayOffset), "DATE_SEQUENCE");
    schedules.forEach((schedule, tierIndex) => {
      const tierId = TIER_IDS[tierIndex]!;
      for (const fixture of schedule.fixtures.filter((f) => f.matchDayDate === date)) {
        const played = simulateTierFixture({ pack, model, schedule, tierId, fixture, careerState, manualEntries: manual, callUpEntries: callUps.entries });
        careerState = played.careerState;
        tierCompletions[tierIndex]!.push(played.completion);
        noteAvailable(fixture.homeTeamId, played.availableCounts[0]);
        noteAvailable(fixture.awayTeamId, played.availableCounts[1]);
        const keepsArchive = keepsTierFixtureArchive(tierId, managedTierId);
        if (!keepsArchive) digests.push(played.digest);
        else input.onKeptMatch?.({ kind: "CLUB", tierId, completion: played.completion, session: played.session, pack });
        keepRecords.push({ fixtureId: fixture.fixtureId, kind: "CLUB", tierId, keepsArchive, digestWritten: !keepsArchive });
      }
    });
    for (const fixture of calendar.fixtures.filter((f) => f.matchDate === date)) {
      const internationalPack = internationalPacks.get(fixture.windowIndex);
      assertSeason(internationalPack, "SQUADS_NOT_NAMED_BEFORE_INTERNATIONAL");
      const played = simulateInternational({ internationalPack, model, calendar, fixture, careerState, manualEntries: manual, gameId });
      careerState = played.careerState;
      internationalCompletions.push(played.completion);
      const keepsArchive = keepsInternationalArchive(fixture, callUps.entries, input.managedTeamId);
      if (!keepsArchive) digests.push(played.digest);
      else input.onKeptMatch?.({ kind: "INTERNATIONAL", completion: played.completion, session: played.session, pack: internationalPack });
      keepRecords.push({ fixtureId: fixture.internationalFixtureId, kind: "INTERNATIONAL", tierId: null, keepsArchive, digestWritten: !keepsArchive });
    }
    const intlWindow = calendar.windows.find((w) => w.namingDate === date);
    if (intlWindow) {
      const named = nameWindowSquads({
        world: pack.world, nationPack: input.nationPack, calendar, windowIndex: intlWindow.windowIndex, careerState, manualEntries: manual,
        ...(input.ledgerNationality ? { ledgerNationality: input.ledgerNationality } : {}),
      });
      callUps = withNamedWindow(callUps, named);
      squads.push(...named.squads);
      hits.push(...named.protectionHits);
      internationalPacks.set(intlWindow.windowIndex, buildInternationalRosterPack({ seasonPack: pack, nationPack: input.nationPack, squads: named.squads, gameId, windowIndex: intlWindow.windowIndex }));
    }
    yield { date, dayOffset, clubMatchesPlayed: tierCompletions.flat().length, internationalsPlayed: internationalCompletions.length, careerStateSha256: careerState.stateSha256, callUpsSha256: callUps.callUpsSha256 };
    if (date >= careerState.finalScheduledDate) break;
    careerState = advanceTieredCareerDay(careerState);
  }

  validateTieredCareerDayState(careerState, schedules, calendar);
  validateInternationalCallUps(callUps, calendar);
  assertSeason(tierCompletions.every((list) => list.length === 56) && internationalCompletions.length === 24, "MATCH_COUNT");
  assertSeason(careerState.appliedMatchConditions.length === 192, "CONDITION_COUNT");
  const allIds = [...schedules.flatMap((s) => s.fixtures.flatMap((f) => [f.fixtureId, f.matchId])), ...calendar.fixtures.flatMap((f) => [f.internationalFixtureId, f.matchId])];
  assertSeason(new Set(allIds).size === allIds.length, "FIXTURE_IDS_NOT_UNIQUE");
  const tables = schedules.map((s, i) => tierTable(s.teamIds, tierCompletions[i]!)) as unknown as [SeasonTeamTableRow[], SeasonTeamTableRow[], SeasonTeamTableRow[]];
  const end = seasonEnd(tables);
  const callUpsByClub: Record<string, number> = Object.fromEntries(COMPETITION.teamIds.map((id) => [id, 0]));
  for (const entry of callUps.entries) callUpsByClub[entry.clubTeamId] = callUpsByClub[entry.clubTeamId]! + 1;
  const minimumAvailableForAnyFixture = Math.min(...Object.values(minimumAvailableByClub));
  assertSeason(minimumAvailableForAnyFixture >= 11, "CLUB_BELOW_ELEVEN");
  const core: Omit<TieredSeasonResult, "resultSha256"> = {
    resultVersion: TIERED_SEASON_RESULT_VERSION, seasonId, gameId, seasonNumber: input.seasonNumber, seasonSeedHash: hash({ seasonSeed: input.seasonSeed }),
    startDate: input.startDate, managedTeamId: input.managedTeamId, managedTierId, modelId: model.modelId, modelHash: model.modelHash,
    rosterPackSha256: hash(pack), tiers: input.tiers.map((t) => [...t]) as unknown as TieredSeasonResult["tiers"], schedules, calendar, callUps, squads, protectionHits: hits,
    tierCompletions: tierCompletions as unknown as TieredSeasonResult["tierCompletions"], internationalCompletions, digests, keepRecords, careerState, tables,
    nationsTable: nationsTable(NATION_IDS, internationalCompletions),
    clubStatistics: playerStatistics(tierCompletions.flat()), internationalStatistics: playerStatistics(internationalCompletions),
    end, minimumAvailableForAnyFixture, minimumAvailableByClub, callUpsByClub,
  };
  return { ...core, resultSha256: hash(core) };
}

/** Plays a whole multi-tier season synchronously. */
export function playTieredSeason(input: TieredSeasonInput): TieredSeasonResult {
  const steps = tieredSeasonSteps(input);
  for (let step = steps.next(); ; step = steps.next()) if (step.done) return step.value;
}

/** Same result as `playTieredSeason`, awaiting `yieldControl` after each day (the caller supplies the yield). */
export async function playTieredSeasonAsync(input: TieredSeasonInput, yieldControl: (progress: TieredSeasonProgress) => Promise<void>): Promise<TieredSeasonResult> {
  const steps = tieredSeasonSteps(input);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) return step.value;
    await yieldControl(step.value);
  }
}

/** The canonical bytes of a season result (what "same seed, same season byte for byte" compares). */
export function tieredSeasonResultBytes(result: TieredSeasonResult): string {
  return canonicalJson(result);
}

/** A season's seed: the run's base seed, the season number and the previous season's result hash. */
export function deriveTieredSeasonSeed(input: Readonly<{ baseSeed: string; worldId: string; seasonNumber: number; priorSeasonResultSha256: string | null }>): string {
  return hash({ seedVersion: "LC_STEP5_TIERED_SEASON_SEED_V1", worldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, ...input });
}

export type TieredRunInput = Readonly<{
  worldId: string;
  careerId: string;
  baseSeed: string;
  seasons: number;
  /** Season 1's start date; each later season starts on the same day of the next year. */
  startDate: string;
  world: WorldPack;
  nationPack: NationPack;
  managedTeamId: string | null;
  model?: RosterGameplayModel;
}>;

const nextYear = (date: string) => `${String(Number(date.slice(0, 4)) + 1).padStart(4, "0")}${date.slice(4)}`;

/**
 * A run of seasons that rolls tiers by promotion and relegation (no money: part B). The world's squads are carried
 * unchanged from season to season; the lifecycle (ageing, youth, retirement) and the economy are not part of part A.
 * Yields each finished season.
 */
export function* tieredRunSteps(input: TieredRunInput): Generator<TieredSeasonProgress | TieredSeasonResult, readonly TieredSeasonResult[], void> {
  assertSeason(Number.isInteger(input.seasons) && input.seasons >= 1, "SEASON_COUNT");
  const results: TieredSeasonResult[] = [];
  let tiers = COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredSeasonInput["tiers"];
  let startDate = input.startDate;
  for (let seasonNumber = 1; seasonNumber <= input.seasons; seasonNumber += 1) {
    const seasonSeed = deriveTieredSeasonSeed({ baseSeed: input.baseSeed, worldId: input.worldId, seasonNumber, priorSeasonResultSha256: results.at(-1)?.resultSha256 ?? null });
    const result: TieredSeasonResult = yield* tieredSeasonSteps({
      worldId: input.worldId, careerId: input.careerId, seasonNumber, seasonSeed, startDate, world: input.world,
      nationPack: input.nationPack, tiers, managedTeamId: input.managedTeamId, ...(input.model ? { model: input.model } : {}),
    });
    results.push(result);
    yield result;
    tiers = result.end.nextTiers;
    startDate = nextYear(startDate);
  }
  return results;
}

/** The run, with `yieldControl` awaited after each day and each season. */
export async function runTieredSeasonsAsync(input: TieredRunInput, yieldControl: (progress: TieredSeasonProgress | TieredSeasonResult) => Promise<void>): Promise<readonly TieredSeasonResult[]> {
  const steps = tieredRunSteps(input);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) return step.value;
    await yieldControl(step.value);
  }
}
