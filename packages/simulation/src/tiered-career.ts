import { canonicalJson, PERSISTENT_WORLD_IDENTITY_VERSION, type PersistentWorldIdentity, type WorldPack } from "@lcxxvi/contracts";
import type { CashTopUpSetting, NationalityLedgerEntry, NationPack, TieredLifecycleState } from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_SQUAD_ECONOMY_MODEL_V1, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import type { RosterGameplayModel } from "./roster-t20-match.js";
import {
  advanceTieredCareerAtRollover, closeTieredNegotiationWindow, createInitialTieredEconomyState, type TieredEconomyState, type TieredRolloverResult, type TieredSeasonPlayerStats,
  type TieredTiers,
} from "./tiered-economy.js";
import { createInitialTieredLifecycleState, recordTieredSeasonTraining } from "./tiered-lifecycle.js";
import { appendNationalityEntries, ledgerNationality, nationPoolCounts } from "./tiered-nationality.js";
import { deriveTieredSeasonSeed, tieredSeasonSteps, type TieredSeasonProgress, type TieredSeasonResult } from "./tiered-season.js";

/**
 * Plan step 5, stage 3 part B: a headless multi-tier career over several seasons with the economy, club cash, the
 * player lifecycle and the nationality ledger (in memory; nothing is persisted). Each season is part A's season
 * (`tieredSeasonSteps`) on the lifecycle's current squads; each rollover is `advanceTieredCareerAtRollover`.
 *
 * Order of a season: the negotiation window closes as match play starts (no round is resolved: part B has no person
 * managing a club), the season is played, every club's training is recorded day by day by the computer club policy,
 * and the rollover runs (money, then the season-close steps). Players created at the rollover join the nationality
 * ledger. The result depends only on the input.
 */
const hash = createStateHasher().hash;
export const TIERED_CAREER_SEASON_VERSION = "LC_STEP5_TIERED_CAREER_SEASON_V1" as const;

function assertCareer(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_CAREER_${code}`);
}

export type TieredCareerRunInput = Readonly<{
  worldId: string;
  careerId: string;
  baseSeed: string;
  seasons: number;
  /** Season 1's start date; each later season starts on the same day of the next year. */
  startDate: string;
  world: WorldPack;
  nationPack: NationPack;
  managedTeamId: string | null;
  /** The user's standing cash setting (N4); default "as much as allowed". */
  userTopUpSetting?: CashTopUpSetting;
  model?: RosterGameplayModel;
}>;

/** One finished season and the rollover after it. */
export type TieredCareerSeason = Readonly<{
  careerSeasonVersion: typeof TIERED_CAREER_SEASON_VERSION;
  seasonNumber: number;
  season: TieredSeasonResult;
  /** The economy in force during the season (budgets, cash) and the lifecycle the season was played with. */
  economyDuring: TieredEconomyState;
  lifecycleDuring: TieredLifecycleState;
  rollover: TieredRolloverResult;
  nationalityLedger: readonly NationalityLedgerEntry[];
  /** The hash of the season result, the states after the rollover and the ledger: what "the same season" compares. */
  careerSeasonSha256: string;
}>;

export type TieredCareerRunResult = Readonly<{ seasons: readonly TieredCareerSeason[]; runSha256: string }>;

/** Whole days from one ISO date to another (the season's day advances). */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const nextYear = (date: string) => `${String(Number(date.slice(0, 4)) + 1).padStart(4, "0")}${date.slice(4)}`;

/** The world identity the existing lifecycle and economy functions read (world id and base seed). */
export function tieredWorldIdentity(worldId: string, baseSeed: string, world: WorldPack): PersistentWorldIdentity {
  return {
    worldIdentityVersion: PERSISTENT_WORLD_IDENTITY_VERSION, worldId, worldPackId: world.packId, worldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256,
    baseSeed, originKind: "NEW_PERSISTENT_CAREER", sourceSingleSeasonSaveId: null, sourceSingleSeasonFinalStateSha256: null,
  };
}

/** A season's player statistics for the lifecycle and the market: club fixtures and internationals together. */
export function tieredSeasonPlayerStats(result: TieredSeasonResult): TieredSeasonPlayerStats[] {
  const rows = new Map<string, { playerId: string; matches: number; runs: number; wickets: number; ballsFaced: number; bowlingLegalBalls: number }>();
  for (const s of [...result.clubStatistics, ...result.internationalStatistics]) {
    const row = rows.get(s.playerId) ?? { playerId: s.playerId, matches: 0, runs: 0, wickets: 0, ballsFaced: 0, bowlingLegalBalls: 0 };
    row.matches += s.matches; row.runs += s.runs; row.wickets += s.wickets; row.ballsFaced += s.ballsFaced; row.bowlingLegalBalls += s.legalBallsBowled;
    rows.set(s.playerId, row);
  }
  return [...rows.values()].sort((a, b) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0));
}

export function* tieredCareerRunSteps(input: TieredCareerRunInput): Generator<TieredSeasonProgress | TieredCareerSeason, TieredCareerRunResult, void> {
  assertCareer(Number.isInteger(input.seasons) && input.seasons >= 1, "SEASON_COUNT");
  const identity = tieredWorldIdentity(input.worldId, input.baseSeed, input.world);
  let startDate = input.startDate;
  let calendarYear = Number(startDate.slice(0, 4));
  let lifecycle: TieredLifecycleState = createInitialTieredLifecycleState({ worldIdentity: identity, baseWorld: input.world, calendarYear });
  let tiers = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredTiers;
  let economy = createInitialTieredEconomyState({
    worldIdentity: identity, lifecycle, tiers, calendarYear, currentDate: startDate, ...(input.userTopUpSetting ? { userTopUpSetting: input.userTopUpSetting } : {}),
  });
  // The first academy class and the first free-agent pool were created with the career.
  let nationalityLedger = appendNationalityEntries([], [
    ...lifecycle.youthAcademy.map((y) => ({ playerId: y.player.playerId, source: "YOUTH_PROSPECT" as const, teamId: y.teamId })),
    ...economy.freeAgents.map((f) => ({ playerId: f.playerId, source: "GENERATED_FREE_AGENT" as const, teamId: null })),
  ], { nationPack: input.nationPack, baseSeed: input.baseSeed, seasonNumber: 1 });
  const seasons: TieredCareerSeason[] = [];
  for (let seasonNumber = 1; seasonNumber <= input.seasons; seasonNumber += 1) {
    assertCareer(canonicalJson(economy.model) === canonicalJson(TIERED_SQUAD_ECONOMY_MODEL_V1), "ECONOMY_MODEL_CHANGED");
    economy = closeTieredNegotiationWindow(economy, lifecycle, seasonNumber);
    const nationality = ledgerNationality(nationalityLedger);
    for (const p of lifecycle.activeWorld.players) assertCareer(input.nationPack.nationality[p.playerId] !== undefined || nationality[p.playerId] !== undefined, `NO_NATIONALITY:${p.playerId}`);
    const seasonSeed = deriveTieredSeasonSeed({ baseSeed: input.baseSeed, worldId: input.worldId, seasonNumber, priorSeasonResultSha256: seasons.at(-1)?.season.resultSha256 ?? null });
    const economyDuring = economy;
    const lifecycleDuring = lifecycle;
    const season: TieredSeasonResult = yield* tieredSeasonSteps({
      worldId: input.worldId, careerId: input.careerId, seasonNumber, seasonSeed, startDate, world: lifecycle.activeWorld, nationPack: input.nationPack,
      tiers, managedTeamId: input.managedTeamId, ledgerNationality: nationality, ...(input.model ? { model: input.model } : {}),
    });
    lifecycle = recordTieredSeasonTraining(lifecycle, daysBetween(startDate, season.careerState.finalScheduledDate));
    const rollover = advanceTieredCareerAtRollover({
      lifecycle, economy, worldIdentity: identity, fromSeasonNumber: seasonNumber, toSeasonNumber: seasonNumber + 1, closedCalendarYear: calendarYear,
      nextCalendarYear: calendarYear + 1, rolloverDate: nextYear(startDate), seasonTiers: tiers, end: season.end,
      finalTables: season.tables.map((table) => table.map((row) => row.teamId)) as unknown as TieredTiers, seasonPlayerStats: tieredSeasonPlayerStats(season),
      managedTeamId: input.managedTeamId,
    });
    // Owner decision 25, layer 3: created players lean toward nations short of players, counted on the new squads.
    const poolCounts = nationPoolCounts(rollover.lifecycle.activeWorld.players, input.nationPack, ledgerNationality(nationalityLedger));
    nationalityLedger = appendNationalityEntries(nationalityLedger, rollover.createdPlayers, { nationPack: input.nationPack, baseSeed: input.baseSeed, seasonNumber: seasonNumber + 1, poolCounts });
    lifecycle = rollover.lifecycle;
    economy = rollover.economy;
    const core = {
      careerSeasonVersion: TIERED_CAREER_SEASON_VERSION, seasonNumber, season, economyDuring, lifecycleDuring, rollover, nationalityLedger,
    };
    const careerSeason: TieredCareerSeason = {
      ...core,
      careerSeasonSha256: hash({ resultSha256: season.resultSha256, economyDuring: economyDuring.economySha256, lifecycleDuring: lifecycleDuring.lifecycleSha256,
        economyAfter: economy.economySha256, lifecycleAfter: lifecycle.lifecycleSha256, money: rollover.money, nationalityLedger }),
    };
    seasons.push(careerSeason);
    yield careerSeason;
    tiers = season.end.nextTiers;
    startDate = nextYear(startDate);
    calendarYear += 1;
  }
  return { seasons, runSha256: hash(seasons.map((s) => s.careerSeasonSha256)) };
}

/** The run, with `yieldControl` awaited after each day and each season. */
export async function runTieredCareerAsync(input: TieredCareerRunInput, yieldControl: (step: TieredSeasonProgress | TieredCareerSeason) => Promise<void>): Promise<TieredCareerRunResult> {
  const steps = tieredCareerRunSteps(input);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) return step.value;
    await yieldControl(step.value);
  }
}
