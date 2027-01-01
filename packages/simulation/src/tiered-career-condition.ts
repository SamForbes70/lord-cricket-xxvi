import { MatchConditionDeltaSchema, type StagedRosterPack } from "@lcxxvi/contracts";
import {
  TIERED_CAREER_DAY_STATE_VERSION, TieredCareerDayStateSchema,
  type AnyInternationalT20Calendar, type TieredCareerDayState, type TierSeasonSchedule,
} from "@lcxxvi/contracts/tiered";
import { T20_CAREER_CONDITION_POLICY, T20_CAREER_TRAINING_POLICY } from "@lcxxvi/data";
import { createStateHasher } from "./determinism.js";
import { addCalendarDays } from "./season-scheduler.js";

/**
 * Plan step 5, stage 3 part A: the season's player condition over three tier schedules and the international calendar,
 * `LC_T20_TIERED_CAREER_DAY_V1` (stage 2 deviation 1). The day advance and the match condition rules are exactly those
 * of the roster career day state V3 (`advanceRosterCareerDay`, `applyRosterMatchCondition` in roster-career-condition.ts,
 * unchanged): the same recovery, readiness and fatigue policies. An international updates fatigue exactly as a club
 * match does (design section 6.5), so players can come back to their clubs tired.
 */
const hash = createStateHasher().hash;

function assertTiered(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_CAREER_STATE_${code}`);
}

function seal(core: Omit<TieredCareerDayState, "stateSha256">): TieredCareerDayState {
  return TieredCareerDayStateSchema.parse({ ...core, stateSha256: hash(core) });
}

function coreOf(state: TieredCareerDayState): Omit<TieredCareerDayState, "stateSha256"> {
  const { stateSha256, ...core } = state;
  void stateSha256;
  return core;
}

/** A match the season may apply condition for: club fixture or international, with the players allowed in its delta. */
export type TieredConditionMatch = Readonly<{ matchId: string; matchDayDate: string; allowedPlayerIds: ReadonlySet<string> }>;

export function createTieredCareerDayState(input: Readonly<{
  careerId: string;
  pack: StagedRosterPack;
  schedules: readonly [TierSeasonSchedule, TierSeasonSchedule, TierSeasonSchedule];
  calendar: AnyInternationalT20Calendar;
}>): TieredCareerDayState {
  const ids = input.pack.world.players.map((p) => p.playerId).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const startDate = input.schedules[0].startDate;
  assertTiered(input.schedules.every((s) => s.startDate === startDate) && input.calendar.startDate === startDate, "START_DATE_MISMATCH");
  const finalScheduledDate = input.schedules[0].rounds[13]!.matchDayDate;
  assertTiered(input.calendar.fixtures.every((f) => f.matchDate < finalScheduledDate), "INTERNATIONAL_AFTER_SEASON");
  return seal({
    version: TIERED_CAREER_DAY_STATE_VERSION, careerId: input.careerId, rosterPackHash: hash(input.pack), worldHash: hash(input.pack.world),
    startDate, finalScheduledDate, currentDate: startDate, revision: 0,
    playerConditions: ids.map((playerId) => ({ playerId, fatigueBp: 0, lastUpdatedDate: startDate })),
    playerReadiness: ids.map((playerId) => ({ playerId, batting: 0, bowling: 0, fielding: 0, lastUpdatedDate: startDate })),
    trainingAssignments: ids.map((playerId) => ({ playerId, directive: "REST" as const })),
    tierScheduleSha256s: [input.schedules[0].scheduleSha256, input.schedules[1].scheduleSha256, input.schedules[2].scheduleSha256],
    calendarSha256: input.calendar.calendarSha256, appliedMatchConditions: [],
  });
}

/** One day forward, with the roster career day state's recovery and readiness rules. */
export function advanceTieredCareerDay(state: TieredCareerDayState): TieredCareerDayState {
  assertTiered(state.currentDate < state.finalScheduledDate, "DATE_LIMIT");
  const nextDate = addCalendarDays(state.currentDate, 1);
  const directives = new Map(state.trainingAssignments.map((entry) => [entry.playerId, entry.directive]));
  const policy = T20_CAREER_TRAINING_POLICY;
  const decay = (value: number) => value > 0 ? Math.max(0, value - policy.readinessDecayPerDay) : Math.min(0, value + policy.readinessDecayPerDay);
  const readiness = (value: number, active: boolean) => active ? Math.min(policy.readinessMaxRatingDelta, value + policy.readinessPracticeGainPerDay) : decay(value);
  return seal({
    ...coreOf(state), revision: state.revision + 1, currentDate: nextDate,
    playerConditions: state.playerConditions.map((entry) => ({ ...entry,
      fatigueBp: Math.max(0, entry.fatigueBp - (directives.get(entry.playerId) === "REST" ? policy.restRecoveryPerDayBp : policy.practiceRecoveryPerDayBp)),
      lastUpdatedDate: nextDate })),
    playerReadiness: state.playerReadiness.map((entry) => ({ playerId: entry.playerId,
      batting: readiness(entry.batting, directives.get(entry.playerId) === "BATTING_PRACTICE"),
      bowling: readiness(entry.bowling, directives.get(entry.playerId) === "BOWLING_PRACTICE"),
      fielding: readiness(entry.fielding, directives.get(entry.playerId) === "FIELDING_PRACTICE"),
      lastUpdatedDate: nextDate })),
  });
}

/** Applies one completed match's fatigue, as `applyRosterMatchCondition` does; a match is applied once. */
export function applyTieredMatchCondition(state: TieredCareerDayState, rawDelta: unknown, match: TieredConditionMatch): TieredCareerDayState {
  const delta = MatchConditionDeltaSchema.parse(rawDelta);
  assertTiered(delta.matchId === match.matchId && delta.matchDayDate === state.currentDate && match.matchDayDate === delta.matchDayDate, "FIXTURE_MISMATCH");
  assertTiered(Object.keys(delta.playerFatigueDeltaBp).every((id) => match.allowedPlayerIds.has(id)), "FIXTURE_PLAYER_MISMATCH");
  assertTiered(!state.appliedMatchConditions.some((e) => e.matchId === delta.matchId || e.matchCompletionKey === delta.matchCompletionKey), "DUPLICATE_MATCH");
  return seal({
    ...coreOf(state), revision: state.revision + 1,
    playerConditions: state.playerConditions.map((entry) => ({ ...entry,
      fatigueBp: Math.min(T20_CAREER_CONDITION_POLICY.maxFatigueBp, entry.fatigueBp + (delta.playerFatigueDeltaBp[entry.playerId] ?? 0)) })),
    appliedMatchConditions: [...state.appliedMatchConditions, { matchCompletionKey: delta.matchCompletionKey, matchId: delta.matchId, matchDayDate: delta.matchDayDate, payloadSha256: hash(delta) }],
  });
}

/** Checks the state's hash and its binding to the season's schedules and calendar. */
export function validateTieredCareerDayState(input: unknown, schedules: readonly TierSeasonSchedule[], calendar: AnyInternationalT20Calendar): TieredCareerDayState {
  const state = TieredCareerDayStateSchema.parse(input);
  assertTiered(hash(coreOf(state)) === state.stateSha256, "HASH_MISMATCH");
  assertTiered(JSON.stringify(state.tierScheduleSha256s) === JSON.stringify(schedules.map((s) => s.scheduleSha256)) && state.calendarSha256 === calendar.calendarSha256, "SEASON_BINDING");
  const known = new Map<string, string>();
  for (const s of schedules) for (const f of s.fixtures) known.set(f.matchId, f.matchDayDate);
  for (const f of calendar.fixtures) known.set(f.matchId, f.matchDate);
  assertTiered(state.appliedMatchConditions.every((e) => known.get(e.matchId) === e.matchDayDate && e.matchDayDate <= state.currentDate), "APPLIED_MATCH_UNKNOWN");
  return state;
}
