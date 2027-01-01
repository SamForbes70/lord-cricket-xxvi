import { canonicalJson, type MatchMomentSetup, type CareerMatchDigest, type ManualUnavailability, type Player, type SeasonFixture, type SeasonTeamTableRow, type StagedRosterPack, type WorldPack } from "@lcxxvi/contracts";
import {
  INTERNATIONAL_T20_CALENDAR_V2_VERSION, tierFixturePlayed, type InternationalCallUpEntry, type AnyInternationalCallUps, type AnyInternationalT20Calendar, type AnyNationPack, type T20InternationalMatchCompletion, type T20TierMatchCompletion,
  type NationId, type NationRanking, type TieredCareerDayState, type TieredSeasonCompletion, type TieredWeatherConfig, type TierId, type TierSeasonSchedule,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import { GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, MODEL_REGISTRY } from "./model-registry.js";
import { buildLifecycleRosterPack } from "./player-lifecycle.js";
import type { RosterGameplayModel } from "./roster-t20-match.js";
import { addCalendarDays } from "./season-scheduler.js";
import { applyTieredSeasonMatches, createTieredMoraleTracker, type TieredMoraleState, type TieredMoraleTracker, type TieredSelectionMorale } from "./tiered-morale.js";
import type { TieredSelectionPositions } from "./tiered-selection-v4.js";
import { recentWorkOf, startingTirednessOn } from "./tiered-recent-work.js";
import { emptyInternationalCallUps, nameWindowSquads, unavailablePlayerIds, validateInternationalCallUps, withNamedWindow, type NationalSquad, type ProtectionHit } from "./tiered-call-ups.js";
import { advanceTieredCareerDay, createTieredCareerDayState, validateTieredCareerDayState } from "./tiered-career-condition.js";
import { generateInternationalCalendar } from "./tiered-international-calendar.js";
import {
  careerNationOf, generateRealInternationalCalendar, homeBasedPlayers, isRealNationPack, juniorPlays, nationalForm, nationClubCounts, realNationVenues, sortedByClubPlayers,
} from "./tiered-real-nations.js";
import {
  buildInternationalRosterPack, keepsInternationalArchive, keepsTierFixtureArchive, simulateInternational, simulateTierFixture, type TierFixtureResult, type TieredFixtureCaptain, type TieredInternationalCaptain,
} from "./tiered-match.js";
import { TIERED_REVIEWS_MODEL_ID, computerMatchMoment, tieredMomentsAfter, tieredOwnMatchMoment, type TieredMatchSession, type TieredMomentCount, type TieredReviewCaptain, type TieredReviewPlay } from "./tiered-reviews-match.js";
import { generateTieredSeasonSchedules } from "./tiered-season-schedule.js";
import { TieredPressSeason, type TieredPressBook, type TieredPressSeasonSetup } from "./tiered-press.js";
import { nationsTable, playerStatistics, seasonEnd, tierTable, type SeasonEndResult, type TieredPlayerStats } from "./tiered-tables.js";
import { tieredFixtureWashedOut, tieredWashoutsMatchDraws, washOutTierFixture, type TieredSeasonWeather } from "./tiered-weather.js";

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
/** World state V27's model (ADR 054). */
export const TIERED_REVIEWS_GAMEPLAY_MODEL: RosterGameplayModel = Object.freeze({ modelId: TIERED_REVIEWS_MODEL_ID, modelHash: MODEL_REGISTRY[TIERED_REVIEWS_MODEL_ID].modelHash });
const COMPETITION = T20_TIERED_LEAGUE_COMPETITION;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
const NATION_IDS = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"] as const;
export const TIERED_SEASON_RESULT_VERSION = "LC_STEP5_TIERED_SEASON_RESULT_V1" as const;
/** Stage 9B: the result of a season played with weather (world state V20), whose completions may be wash-outs. */
export const TIERED_SEASON_RESULT_V2_VERSION = "LC_STEP5_TIERED_SEASON_RESULT_V2" as const;
export const DEFAULT_TIERED_GAMEPLAY_MODEL: RosterGameplayModel = Object.freeze({ modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });

function assertSeason(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_SEASON_${code}`);
}

export type TieredRealNationsInput = Readonly<{
  openingRanking: NationRanking; baseSeed: string; calendarYear: number; featured: Readonly<{ players: readonly Readonly<{ featuredId: string; playerId: string }>[] }> | null;
}>;

export type TieredSeasonInput = Readonly<{
  worldId: string;
  careerId: string;
  seasonNumber: number;
  seasonSeed: string;
  startDate: string;
  /** The season's world: the 24 clubs and their squads (`fictional-tiers-24-01` in season 1). */
  world: WorldPack;
  nationPack: AnyNationPack;
  /** The season's three tiers, eight clubs each. */
  tiers: readonly [readonly string[], readonly string[], readonly string[]];
  /** The managed club, for the archive keep rule; null for a run with no managed club. */
  managedTeamId: string | null;
  /** The manual availability entries (the tiered world has no manual pack yet: empty by default). */
  manualEntries?: readonly ManualUnavailability[];
  model?: RosterGameplayModel;
  /** World state V28, and only with the real nation pack: what its internationals need beyond the pack. Everything follows from the opening. */
  realNations?: TieredRealNationsInput;
  /** Stage 3 part B: the nationality ledger's players (created during the career), for call-ups. Not part of the result. */
  ledgerNationality?: Readonly<Record<string, string>>;
  /**
   * Stage 3 part C: called for each match that keeps its full archive (the keep rule), with what the archive is made
   * from. Not part of the result, and it cannot change it: the result hashes only what the season produced.
   */
  onKeptMatch?: (kept: KeptMatch) => void;
  /**
   * Stage 4C: one tier fixture played by `play` instead of by the computer, at the same point of its day and with the
   * same inputs (`playUserTierFixture` applies a match the user played). Every other match is played as before.
   */
  userMatch?: Readonly<{ fixtureId: string; play: (ctx: TierFixtureContext) => TierFixtureResult }>;
  /** Stage 4C: called at the start of each day played, before its first match, with the day's inputs. Read-only. */
  onDayStart?: (day: Readonly<{
    date: string; careerState: TieredCareerDayState; callUps: AnyInternationalCallUps; pack: StagedRosterPack; model: RosterGameplayModel; manualEntries: readonly ManualUnavailability[];
    morale?: TieredSelectionMorale; positions?: TieredSelectionPositions;
    /** World state V27: the moment of the managed club's own match, should it play today. */
    ownMoment?: (matchId: string) => MatchMomentSetup;
    /** World state V27: who does not start the day fresh, and how tired (`startingTirednessOn`). */
    tired?: ReadonlyMap<string, number>;
  }>) => void;
  /**
   * Stage 8A (world state V15): the season's opening morale state and calendar year. Morale then follows each match
   * (`createTieredMoraleTracker`) and the elevens are `LC_SEASON_XI_MORALE_V3`'s. Absent, the season is played exactly
   * as before. Not part of the result.
   */
  morale?: Readonly<{ state: TieredMoraleState; calendarYear: number }>;
  /**
   * Stage 8C (world state V18): the season's press, created afresh for each pass over the season. Needs `morale` with a
   * morale state V3. Absent, the season is played exactly as before. Not part of the result.
   */
  press?: () => TieredPressSeasonSetup;
  /**
   * Stage 9B (world state V20): the weather rules. Each tier fixture is drawn once (`tieredFixtureWashedOut`); a washed-out
   * fixture is a no result with no cricket. Absent, the season is played exactly as before.
   */
  weather?: TieredWeatherConfig;
  /**
   * World state V24 (owner item 283): the captain of the season's internationals. Absent, `LC_FIXTURE_CAPTAIN_V2`, as in
   * every earlier version. Set only from the opening's version, never by a default. Club fixtures keep V2 without `clubCaptain`.
   */
  internationalCaptain?: TieredInternationalCaptain;
  /** World state V26 (owner item 351): the captain of the club fixtures the computer plays, on the same terms. */
  clubCaptain?: TieredFixtureCaptain;
  /** World state V25 with an abilities list: its elevens are `LC_SEASON_XI_POSITIONS_V4`'s. Absent, as in every earlier version. */
  positions?: TieredSelectionPositions;
  /**
   * World state V27 (ADR 054): every match on the review engine, with the career's count of its own matches as the season
   * opened. `captain` answers the computer sides' reviews; a pass that plays no match may leave it out. Absent, as before.
   */
  reviews?: TieredMomentCount & Readonly<{ captain?: TieredReviewCaptain }>;
}>;

/** The inputs a tier fixture is played with on its day. */
export type TierFixtureContext = Readonly<{
  pack: StagedRosterPack; model: RosterGameplayModel; schedule: TierSeasonSchedule; tierId: TierId; fixture: SeasonFixture;
  careerState: TieredCareerDayState; manualEntries: readonly ManualUnavailability[]; callUpEntries: readonly InternationalCallUpEntry[];
  /** Stage 8A: morale for the elevens (world state V15 only). */
  morale?: TieredSelectionMorale;
  /** World state V25 with an abilities list. */
  positions?: TieredSelectionPositions;
  /** World state V27 only. */
  reviews?: TieredReviewPlay;
}>;

/** A match that keeps its full archive: its completion, the completed session and the roster pack it was played on. */
export type KeptMatch =
  | Readonly<{ kind: "CLUB"; tierId: TierId; completion: T20TierMatchCompletion; session: TieredMatchSession; pack: StagedRosterPack }>
  | Readonly<{ kind: "INTERNATIONAL"; completion: T20InternationalMatchCompletion; session: TieredMatchSession; pack: StagedRosterPack }>;

export type MatchKeepRecord = Readonly<{ fixtureId: string; kind: "CLUB" | "INTERNATIONAL"; tierId: TierId | null; keepsArchive: boolean; digestWritten: boolean }>;

/** Each tier's completions in play order: played (V1 or V2) or, from stage 9B, washed out (V3). */
export type TieredSeasonCompletions = readonly [readonly TieredSeasonCompletion[], readonly TieredSeasonCompletion[], readonly TieredSeasonCompletion[]];

export type TieredSeasonResult = Readonly<{
  resultVersion: typeof TIERED_SEASON_RESULT_VERSION | typeof TIERED_SEASON_RESULT_V2_VERSION;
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
  calendar: AnyInternationalT20Calendar;
  callUps: AnyInternationalCallUps;
  squads: readonly NationalSquad[];
  protectionHits: readonly ProtectionHit[];
  tierCompletions: TieredSeasonCompletions;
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

/**
 * Stage 4A (docs/pavilion/step5/STAGE4A_PLAY_AND_SAVING.md): the season between two days, so a career can be saved at a
 * match day and continued. `lastPlayedDate` is the day whose matches (and, on a naming day, the squads) are done; the
 * condition state is at the end of that day and has not yet advanced. Everything the rest of the season and its result
 * need is here; the roster packs are rebuilt from the season's world and the named squads.
 */
export type TieredSeasonCursor = Readonly<{
  seasonId: string;
  lastPlayedDate: string;
  dayOffset: number;
  careerState: TieredCareerDayState;
  callUps: AnyInternationalCallUps;
  squads: readonly NationalSquad[];
  protectionHits: readonly ProtectionHit[];
  tierCompletions: TieredSeasonCompletions;
  internationalCompletions: readonly T20InternationalMatchCompletion[];
  digests: readonly CareerMatchDigest[];
  keepRecords: readonly MatchKeepRecord[];
  minimumAvailableByClub: Readonly<Record<string, number>>;
}>;

/** What a season is played from: its input and everything derived from the input alone. */
type TieredSeasonContext = Readonly<{
  input: TieredSeasonInput;
  model: RosterGameplayModel;
  manual: readonly ManualUnavailability[];
  seasonId: string;
  gameId: string;
  pack: StagedRosterPack;
  schedules: readonly [TierSeasonSchedule, TierSeasonSchedule, TierSeasonSchedule];
  calendar: AnyInternationalT20Calendar;
  managedTierId: TierId | null;
  internationalPacks: Map<number, StagedRosterPack>;
  /** Stage 8A: morale through the season, or null for a season without morale. */
  morale: { tracker: TieredMoraleTracker | null };
  /** Stage 8C: the season's press, or null. */
  press: TieredPressSeason | null;
  real: ReturnType<typeof realNationsOf>;
  /** Stage 9B: the season's weather, or null for a season without wash-outs. */
  weather: TieredSeasonWeather | null;
}>;

/** The season's calendar on whichever nation pack the career plays. The real one needs the ranking as the season opens. */
export function tieredInternationalCalendar(input: Readonly<{ seasonId: string; gameId: string; seasonNumber: number; seasonSeed: string; startDate: string; nationPack: AnyNationPack; openingRanking?: NationRanking | undefined }>): AnyInternationalT20Calendar {
  const { nationPack, openingRanking, ...season } = input;
  assertSeason(isRealNationPack(nationPack) === (openingRanking !== undefined), "NATION_PACK_AND_RANKING");
  return isRealNationPack(nationPack) ? generateRealInternationalCalendar({ ...season, nationPack, openingRanking: openingRanking! }) : generateInternationalCalendar({ ...season, nationPack });
}

/** World state V28: who plays for whom, the home-based players and the venues of the season. Null on the invented nations. */
function realNationsOf(input: TieredSeasonInput, world: WorldPack) {
  const { nationPack: pack, realNations: real } = input;
  if (!real || !isRealNationPack(pack)) return null;
  const nationOf = careerNationOf(pack, (input.ledgerNationality ?? {}) as Readonly<Record<string, NationId>>, real.featured);
  const counts = nationClubCounts(world.players, nationOf);
  const home: ReadonlyMap<NationId, readonly Player[]> = homeBasedPlayers({ pack, baseSeed: real.baseSeed, seasonNumber: input.seasonNumber, calendarYear: real.calendarYear }, counts);
  return { nationOf, home, order: sortedByClubPlayers(counts, NATION_IDS), pack: { home: [...home.values()].flat(), venues: realNationVenues(pack, world.grounds) } };
}

function tieredSeasonContext(input: TieredSeasonInput): TieredSeasonContext {
  const model = input.model ?? DEFAULT_TIERED_GAMEPLAY_MODEL;
  assertSeason((input.reviews !== undefined) === (model.modelId === TIERED_REVIEWS_MODEL_ID), "REVIEWS_MODEL");
  const manual = input.manualEntries ?? [];
  const { seasonId, gameId } = tieredSeasonIds(input.worldId, input.careerId, input.seasonNumber);
  assertSeason(input.world.teams.length === 24 && JSON.stringify(input.world.teams.map((t) => t.teamId)) === JSON.stringify(COMPETITION.teamIds), "WORLD_TEAMS");
  const pack: StagedRosterPack = buildLifecycleRosterPack(input.world, input.worldId, input.seasonNumber, 0);
  const schedules = generateTieredSeasonSchedules({ seasonId, gameId, seasonSeed: input.seasonSeed, startDate: input.startDate, tiers: input.tiers });
  const calendar = tieredInternationalCalendar({ seasonId, gameId, seasonNumber: input.seasonNumber, seasonSeed: input.seasonSeed, startDate: input.startDate, nationPack: input.nationPack, openingRanking: input.realNations?.openingRanking });
  const clubDays = new Set(schedules[0].rounds.map((r) => r.matchDayDate));
  assertSeason(calendar.fixtures.every((f) => !clubDays.has(f.matchDate)), "INTERNATIONAL_ON_CLUB_DAY");
  const managedTierIndex = input.managedTeamId === null ? -1 : input.tiers.findIndex((t) => t.includes(input.managedTeamId!));
  assertSeason(input.managedTeamId === null || managedTierIndex >= 0, "MANAGED_CLUB_NOT_IN_A_TIER");
  const managedTierId: TierId | null = managedTierIndex < 0 ? null : TIER_IDS[managedTierIndex]!;
  const tracker = input.morale ? createTieredMoraleTracker(input.morale.state, { teams: pack.world.teams, players: pack.world.players, calendarYear: input.morale.calendarYear, ...(input.positions ? { positions: input.positions } : {}), restingClubId: input.reviews ? input.managedTeamId : null }) : null;
  const press = input.press && tracker && input.morale
    ? createTieredPressSeason(input.press(), tracker, { schedules, calendar, teams: pack.world.teams, players: pack.world.players, morale: input.morale.state, manual })
    : null;
  assertSeason(input.press === undefined || press !== null, "PRESS_NEEDS_MORALE");
  return { input, model, manual, seasonId, gameId, pack, schedules, calendar, managedTierId, internationalPacks: new Map(), morale: { tracker }, press, real: realNationsOf(input, pack.world), weather: input.weather ? { config: input.weather, seasonSeed: input.seasonSeed, seasonNumber: input.seasonNumber } : null };
}

/** The window's national roster pack, built once from the squads named for it. */
function internationalPackFor(ctx: TieredSeasonContext, squads: readonly NationalSquad[], windowIndex: 1 | 2): StagedRosterPack {
  const cached = ctx.internationalPacks.get(windowIndex);
  if (cached) return cached;
  const named = squads.filter((s) => s.windowIndex === windowIndex);
  assertSeason(named.length > 0, "SQUADS_NOT_NAMED_BEFORE_INTERNATIONAL");
  const pack = buildInternationalRosterPack({ seasonPack: ctx.pack, nationPack: ctx.input.nationPack, squads: named, gameId: ctx.gameId, windowIndex, ...ctx.real?.pack });
  ctx.internationalPacks.set(windowIndex, pack);
  return pack;
}

/** World state V27: the career's own-match count after the season's matches so far (each of the managed club's played, in date order). */
export function tieredMomentCount(input: Pick<TieredSeasonInput, "careerId" | "managedTeamId" | "reviews">, completions: readonly (readonly TieredSeasonCompletion[])[]): TieredMomentCount {
  const own = completions.flat().filter((c) => tierFixturePlayed(c) && (c.homeTeamId === input.managedTeamId || c.awayTeamId === input.managedTeamId));
  own.sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : 1));
  return tieredMomentsAfter(input.careerId, input.reviews!, own.map((c) => c.matchId));
}

/** Plays one day from the condition state of that day: the club fixtures by tier, the internationals, then naming. */
function playTieredSeasonDay(ctx: TieredSeasonContext, before: TieredSeasonCursor | null, dayState: TieredCareerDayState): TieredSeasonCursor {
  const { input, pack, schedules, calendar, manual, model } = ctx;
  let careerState = dayState;
  let callUps = before?.callUps ?? emptyInternationalCallUps(ctx.seasonId, calendar);
  const squads: NationalSquad[] = [...(before?.squads ?? [])];
  const hits: ProtectionHit[] = [...(before?.protectionHits ?? [])];
  const tierCompletions: TieredSeasonCompletion[][] = [0, 1, 2].map((i) => [...(before?.tierCompletions[i] ?? [])]);
  const internationalCompletions: T20InternationalMatchCompletion[] = [...(before?.internationalCompletions ?? [])];
  const digests: CareerMatchDigest[] = [...(before?.digests ?? [])];
  const keepRecords: MatchKeepRecord[] = [...(before?.keepRecords ?? [])];
  const minimumAvailableByClub: Record<string, number> = { ...(before?.minimumAvailableByClub ?? {}) };
  const noteAvailable = (teamId: string, count: number) => { minimumAvailableByClub[teamId] = Math.min(minimumAvailableByClub[teamId] ?? count, count); };
  const dayOffset = before === null ? 0 : before.dayOffset + 1;
  const date = careerState.currentDate;
  assertSeason(date === addCalendarDays(input.startDate, dayOffset), "DATE_SEQUENCE");
  const tracker = ctx.morale.tracker;
  const positions = input.positions ? { positions: input.positions } : {};
  const morale = { ...(tracker ? { morale: tracker.selection } : {}), ...positions };
  const count = input.reviews ? tieredMomentCount(input, before?.tierCompletions ?? [[], [], []]) : null;
  const ownMoment = count ? { ownMoment: (matchId: string) => tieredOwnMatchMoment(input.careerId, count, matchId) } : {};
  // World state V27: the season's own results say who is tired. A match of the same day never counts, and no player has two in a day.
  const tired: ReadonlyMap<string, number> = count ? startingTirednessOn(date, recentWorkOf(before, date), pack.world.players) : new Map();
  input.onDayStart?.({ date, careerState, callUps, pack, model, manualEntries: manual, ...morale, ...ownMoment, ...(count ? { tired } : {}) });
  // World state V27: who answers the match's reviews and its moment; the managed club's own match has the career's.
  const reviewsOf = (matchId: string, own: boolean): { reviews?: TieredReviewPlay } => {
    if (!count) return {};
    const captain = input.reviews!.captain;
    if (!captain) throw new Error("TIERED_SEASON_REVIEWS_NEED_THE_REVIEW_CAPTAIN");
    return { reviews: { captain, tired, moment: own ? tieredOwnMatchMoment(input.careerId, count, matchId) : computerMatchMoment(input.careerId, matchId) } };
  };
  schedules.forEach((schedule, tierIndex) => {
    const tierId = TIER_IDS[tierIndex]!;
    for (const fixture of schedule.fixtures.filter((f) => f.matchDayDate === date)) {
      // Stage 9B: a washed-out fixture is abandoned before a ball: no elevens, session, morale step, archive or digest.
      if (ctx.weather && tieredFixtureWashedOut(ctx.weather, fixture.fixtureId)) {
        assertSeason(input.userMatch?.fixtureId !== fixture.fixtureId, "USER_MATCH_WASHED_OUT");
        const off = washOutTierFixture({ pack, schedule, tierId, fixture, careerState, manualEntries: manual, callUpEntries: callUps.entries, config: ctx.weather.config });
        careerState = off.careerState;
        tierCompletions[tierIndex]!.push(off.completion);
        noteAvailable(fixture.homeTeamId, off.availableCounts[0]);
        noteAvailable(fixture.awayTeamId, off.availableCounts[1]);
        keepRecords.push({ fixtureId: fixture.fixtureId, kind: "CLUB", tierId, keepsArchive: false, digestWritten: false });
        continue;
      }
      const fixtureInput: TierFixtureContext = { pack, model, schedule, tierId, fixture, careerState, manualEntries: manual, callUpEntries: callUps.entries, ...morale,
        ...reviewsOf(fixture.matchId, input.managedTeamId !== null && (fixture.homeTeamId === input.managedTeamId || fixture.awayTeamId === input.managedTeamId)) };
      const played = input.userMatch?.fixtureId === fixture.fixtureId ? input.userMatch.play(fixtureInput) : simulateTierFixture({ ...fixtureInput, captain: input.clubCaptain });
      tracker?.club(played.completion, unavailablePlayerIds(date, manual, callUps.entries));
      careerState = played.careerState;
      tierCompletions[tierIndex]!.push(played.completion);
      noteAvailable(fixture.homeTeamId, played.availableCounts[0]);
      noteAvailable(fixture.awayTeamId, played.availableCounts[1]);
      const keepsArchive = keepsTierFixtureArchive(tierId, ctx.managedTierId);
      if (!keepsArchive) digests.push(played.digest);
      else input.onKeptMatch?.({ kind: "CLUB", tierId, completion: played.completion, session: played.session, pack });
      keepRecords.push({ fixtureId: fixture.fixtureId, kind: "CLUB", tierId, keepsArchive, digestWritten: !keepsArchive });
    }
  });
  // Stage 8C: the day's press after its club matches (the promise, then each club's conference by team id).
  if (ctx.press && tracker) ctx.press.day(pressBook(tracker), date, tierCompletions, callUps.entries);
  const juniorsOf = (fixture: AnyInternationalT20Calendar["fixtures"][number]): { juniors?: readonly string[] } => (calendar.calendarVersion !== INTERNATIONAL_T20_CALENDAR_V2_VERSION ? {} : {
    juniors: squads.flatMap((s) => (s.juniorId && s.windowIndex === fixture.windowIndex && (s.nationId === fixture.hostNationId || s.nationId === fixture.awayNationId)
      && juniorPlays(calendar, fixture, s.nationId, internationalCompletions) ? [s.juniorId] : [])),
  });
  for (const fixture of calendar.fixtures.filter((f) => f.matchDate === date)) {
    const internationalPack = internationalPackFor(ctx, squads, fixture.windowIndex);
    const played = simulateInternational({ internationalPack, model, calendar, fixture, careerState, manualEntries: manual, gameId: ctx.gameId, captain: input.internationalCaptain, ...positions, ...reviewsOf(fixture.matchId, false), ...juniorsOf(fixture) });
    tracker?.international(played.completion);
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
      ...(ctx.real ? { real: { order: ctx.real.order, nationOf: ctx.real.nationOf, home: ctx.real.home, form: nationalForm(tierCompletions) } } : {}),
    });
    callUps = withNamedWindow(callUps, named);
    squads.push(...named.squads);
    hits.push(...named.protectionHits);
    ctx.internationalPacks.set(intlWindow.windowIndex, buildInternationalRosterPack({ seasonPack: pack, nationPack: input.nationPack, squads: named.squads, gameId: ctx.gameId, windowIndex: intlWindow.windowIndex, ...ctx.real?.pack }));
  }
  return {
    seasonId: ctx.seasonId, lastPlayedDate: date, dayOffset, careerState, callUps, squads, protectionHits: hits,
    tierCompletions: tierCompletions as unknown as TieredSeasonCursor["tierCompletions"], internationalCompletions, digests, keepRecords, minimumAvailableByClub,
  };
}

function progressOf(cursor: TieredSeasonCursor): TieredSeasonProgress {
  return {
    date: cursor.lastPlayedDate, dayOffset: cursor.dayOffset, clubMatchesPlayed: cursor.tierCompletions.flat().length,
    internationalsPlayed: cursor.internationalCompletions.length, careerStateSha256: cursor.careerState.stateSha256, callUpsSha256: cursor.callUps.callUpsSha256,
  };
}

/** The season's result from the cursor after its last day. */
function finishTieredSeason(ctx: TieredSeasonContext, cursor: TieredSeasonCursor): TieredSeasonResult {
  const { input, schedules, calendar, model } = ctx;
  const { careerState, callUps, tierCompletions, internationalCompletions, minimumAvailableByClub } = cursor;
  assertSeason(cursor.lastPlayedDate >= careerState.finalScheduledDate, "SEASON_NOT_FINISHED");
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
    resultVersion: ctx.weather ? TIERED_SEASON_RESULT_V2_VERSION : TIERED_SEASON_RESULT_VERSION, seasonId: ctx.seasonId, gameId: ctx.gameId, seasonNumber: input.seasonNumber, seasonSeedHash: hash({ seasonSeed: input.seasonSeed }),
    startDate: input.startDate, managedTeamId: input.managedTeamId, managedTierId: ctx.managedTierId, modelId: model.modelId, modelHash: model.modelHash,
    rosterPackSha256: hash(ctx.pack), tiers: input.tiers.map((t) => [...t]) as unknown as TieredSeasonResult["tiers"], schedules, calendar, callUps,
    squads: cursor.squads, protectionHits: cursor.protectionHits, tierCompletions, internationalCompletions, digests: cursor.digests,
    keepRecords: cursor.keepRecords, careerState, tables, nationsTable: nationsTable(NATION_IDS, internationalCompletions),
    clubStatistics: playerStatistics(tierCompletions.flat().filter(tierFixturePlayed)), internationalStatistics: playerStatistics(internationalCompletions),
    end, minimumAvailableForAnyFixture, minimumAvailableByClub, callUpsByClub,
  };
  return { ...core, resultSha256: hash(core) };
}

/**
 * Checks that a saved cursor is a point of this season: its season, a day of the season, the condition state on that
 * day, the call-ups and squads of the windows named by then, and exactly the matches due by then, in play order, with
 * a keep record for each and a digest for each match played that keeps no archive. Results themselves are bound by their hashes.
 */
function checkResumeCursor(ctx: TieredSeasonContext, cursor: TieredSeasonCursor): void {
  const { schedules, calendar, input } = ctx;
  assertSeason(cursor.seasonId === ctx.seasonId, "RESUME_SEASON");
  assertSeason(Number.isInteger(cursor.dayOffset) && cursor.dayOffset >= 0 && cursor.lastPlayedDate === addCalendarDays(input.startDate, cursor.dayOffset), "RESUME_DAY");
  assertSeason(cursor.careerState.currentDate === cursor.lastPlayedDate && cursor.lastPlayedDate <= cursor.careerState.finalScheduledDate, "RESUME_CONDITION_DATE");
  const opening = createTieredCareerDayState({ careerId: input.careerId, pack: ctx.pack, schedules, calendar });
  assertSeason(cursor.careerState.careerId === opening.careerId && cursor.careerState.startDate === opening.startDate && cursor.careerState.finalScheduledDate === opening.finalScheduledDate, "RESUME_CONDITION_BINDING");
  validateInternationalCallUps(cursor.callUps, calendar);
  const named = calendar.windows.filter((w) => w.namingDate <= cursor.lastPlayedDate).map((w) => w.windowIndex);
  assertSeason(canonicalJson(cursor.callUps.windowsNamed) === canonicalJson(named), "RESUME_WINDOWS_NAMED");
  assertSeason(cursor.squads.every((s) => named.includes(s.windowIndex)) && named.every((w) => cursor.squads.some((s) => s.windowIndex === w)), "RESUME_SQUADS");
  for (const squad of cursor.squads) {
    const called = new Set(cursor.callUps.entries.filter((e) => e.windowIndex === squad.windowIndex && e.nationId === squad.nationId).map((e) => e.playerId));
    assertSeason(squad.playerIds.every((id) => called.has(id) || ctx.real?.home.get(squad.nationId)?.some((p) => p.playerId === id)), `RESUME_SQUAD_CALL_UPS:${squad.nationId}`);
  }
  const dueClub = schedules.map((s) => s.fixtures.filter((f) => f.matchDayDate <= cursor.lastPlayedDate));
  cursor.tierCompletions.forEach((list, i) => {
    // Play order: day by day, and within a day the schedule's own order (a stable sort by date).
    const due = dueClub[i]!.slice().sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : a.matchDayDate > b.matchDayDate ? 1 : 0));
    assertSeason(canonicalJson(list.map((c) => c.fixtureId)) === canonicalJson(due.map((f) => f.fixtureId)), `RESUME_TIER_COMPLETIONS:${TIER_IDS[i]}`);
  });
  const dueIntl = calendar.fixtures.filter((f) => f.matchDate <= cursor.lastPlayedDate);
  assertSeason(canonicalJson(cursor.internationalCompletions.map((c) => c.internationalFixtureId)) === canonicalJson(dueIntl.map((f) => f.internationalFixtureId)), "RESUME_INTERNATIONAL_COMPLETIONS");
  const played = cursor.tierCompletions.flat().length + cursor.internationalCompletions.length;
  assertSeason(cursor.keepRecords.length === played && cursor.careerState.appliedMatchConditions.length === played, "RESUME_MATCH_COUNT");
  // Stage 9B: a due fixture is a wash-out exactly when its draw says so, and a wash-out has neither archive nor digest.
  assertSeason(tieredWashoutsMatchDraws(ctx.weather, cursor.tierCompletions.flat()), "RESUME_WASHOUT_MISMATCH");
  const washedOut = new Set(cursor.tierCompletions.flat().filter((c) => !tierFixturePlayed(c)).map((c) => c.fixtureId));
  assertSeason(cursor.keepRecords.every((r) => !washedOut.has(r.fixtureId) || (!r.keepsArchive && !r.digestWritten)), "RESUME_WASHOUT_KEEP_RECORD");
  const unkept = cursor.keepRecords.filter((r) => !r.keepsArchive && !washedOut.has(r.fixtureId)).map((r) => r.fixtureId);
  assertSeason(canonicalJson(cursor.digests.map((d) => d.fixtureId)) === canonicalJson(unkept), "RESUME_DIGESTS");
}

/** One day of a season played: the progress (what `tieredSeasonSteps` yields) and the cursor to save. */
export type TieredSeasonDay = Readonly<{ progress: TieredSeasonProgress; cursor: TieredSeasonCursor }>;

/**
 * The season day by day, from its opening or from a saved cursor. Yields after each day; returns the result after the
 * last. Continuing from a cursor gives the same days and the same result as playing from the opening.
 */
export function* tieredSeasonDaySteps(input: TieredSeasonInput, resume: TieredSeasonCursor | null = null): Generator<TieredSeasonDay, TieredSeasonResult, void> {
  const ctx = tieredSeasonContext(input);
  let cursor: TieredSeasonCursor | null = null;
  if (resume !== null) {
    checkResumeCursor(ctx, resume);
    cursor = resume;
    if (ctx.morale.tracker) replayTieredSeasonMorale(ctx.morale.tracker, resume, ctx.manual, ctx.press);
    ctx.press?.setup.afterResume?.();
  }
  for (;;) {
    if (cursor !== null && cursor.lastPlayedDate >= cursor.careerState.finalScheduledDate) break;
    const dayState = cursor === null ? createTieredCareerDayState({ careerId: input.careerId, pack: ctx.pack, schedules: ctx.schedules, calendar: ctx.calendar }) : advanceTieredCareerDay(cursor.careerState);
    cursor = playTieredSeasonDay(ctx, cursor, dayState);
    yield { progress: progressOf(cursor), cursor };
  }
  return finishTieredSeason(ctx, cursor);
}

/**
 * Stage 8A: a season's morale from its opening to a saved point, applying the matches played so far in play order (day
 * by day: the club matches, then the internationals). A club plays at most once a day and internationals fall only on
 * days with no club match, so this is the order the season applied them in.
 */
export function replayTieredSeasonMorale(
  tracker: TieredMoraleTracker,
  played: Readonly<{ tierCompletions: readonly (readonly TieredSeasonCompletion[])[]; internationalCompletions: readonly T20InternationalMatchCompletion[]; callUps: AnyInternationalCallUps }>,
  manual: readonly ManualUnavailability[] = [],
  /** Stage 8C: the season's press, applied after each day's club matches. */
  press: TieredPressSeason | null = null,
): TieredMoraleTracker {
  const book = pressBook(tracker);
  return applyTieredSeasonMatches(tracker, played.tierCompletions, played.internationalCompletions, (c) => unavailablePlayerIds(c.matchDayDate, manual, played.callUps.entries),
    press ? (date) => press.day(book, date, played.tierCompletions.map((list) => list.filter((c) => c.matchDayDate <= date)), played.callUps.entries) : undefined);
}

/** Stage 8C: a morale tracker's book as the press adds to it. */
export function pressBook(tracker: TieredMoraleTracker): TieredPressBook {
  return { has: (id) => tracker.book.m.has(id), add: (id, points, reason) => tracker.book.add(id, points, reason) };
}

/** Stage 8C: a season's press over a morale tracker of morale state V3 (its captains, bonds and traits). */
export function createTieredPressSeason(setup: TieredPressSeasonSetup, tracker: TieredMoraleTracker, x: Readonly<{
  schedules: readonly TierSeasonSchedule[]; calendar: AnyInternationalT20Calendar; teams: readonly Readonly<{ teamId: string; squadIds: readonly string[] }>[];
  players: readonly Readonly<{ playerId: string; role: string }>[]; morale: TieredMoraleState; manual: readonly ManualUnavailability[];
}>): TieredPressSeason {
  assertSeason(x.morale.moraleVersion === "LC_TIERED_MORALE_STATE_V3" && tracker.traits !== null, "PRESS_NEEDS_MORALE_STATE_V3");
  const roles = new Map(x.players.map((p) => [p.playerId, p.role]));
  return new TieredPressSeason(setup, {
    schedules: x.schedules, calendar: x.calendar, teams: x.teams, roleOf: (id) => roles.get(id) ?? "", captains: x.morale.captains, bonds: x.morale.bonds,
    traits: tracker.traits, manual: x.manual,
  });
}

export function* tieredSeasonSteps(input: TieredSeasonInput): Generator<TieredSeasonProgress, TieredSeasonResult, void> {
  const steps = tieredSeasonDaySteps(input);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) return step.value;
    yield step.value.progress;
  }
}

/** Whether a day has a club fixture or an international: the days a career saves on. */
export function isTieredMatchDay(schedules: readonly TierSeasonSchedule[], calendar: AnyInternationalT20Calendar, date: string): boolean {
  return schedules[0]!.rounds.some((r) => r.matchDayDate === date) || calendar.fixtures.some((f) => f.matchDate === date);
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
  nationPack: AnyNationPack;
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
