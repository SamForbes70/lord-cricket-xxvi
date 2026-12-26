/**
 * Task 6 (docs/pavilion/step12/T20_CAREER_TEMPO.md): plays whole eight-team career seasons with each T20 captain.
 *
 * A season is what the career plays: the eight-team world's roster pack, the career's own schedule and match seeds, the
 * career's elevens (`selectRosterFixtureTeamsV2`), its day-by-day fatigue, and calibrated-t20-03. Only the captain differs:
 *
 *   v2        `fixtureAutopilotStepV2`, today's computer-run fixtures
 *   v3-K0..4  the V3 family with each chase rule
 *   captain   the live computer opponent a person plays against (standard opposition), on both sides
 *   person    the same opponent on the away side; the home side is left as the match screen leaves it (balanced batting,
 *             standard bowling plan, bowlers from the career's own V2 choice)
 *
 *   node --import tsx scripts/step12/t20-tempo-measure.ts season <arm> <seed prefix> <first> <last> <out.json>
 *   node --import tsx scripts/step12/t20-tempo-measure.ts chase <seed prefix> <first> <last> <out.json> [rules, comma separated]
 *
 * `chase` plays each fixture's first innings once (V3, fresh players) and then the same chase with every chase rule (or those named).
 * Read-only: no game file is changed. The output is a working file and is not committed; t20-tempo-summary.ts reads it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import type { T20Command, WorldPack } from "@lcxxvi/contracts";
import {
  advanceRosterCareerDay, applyRosterMatchCondition, buildLifecycleRosterPack, conditionDeltaFromCompletedT20Session, createRosterCareerDayState,
  createRosterT20Session, executeRosterT20Command, fixtureAutopilotStep, fixtureAutopilotStepV2, fixtureAutopilotStepV3With, GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID, generateRosterSeasonSchedule, projectT20Scorecard, selectRosterFixtureTeamsV2, type RosterT20Session,
  type T20FixtureChaseRule, type T20Session,
} from "@lcxxvi/simulation";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";

export const CHASE_RULES: readonly T20FixtureChaseRule[] = ["K0", "K1", "K2", "K3", "K4"];
const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8")) as WorldPack;
const pack = buildLifecycleRosterPack(world, "t20-tempo", 1, 0);
const model = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };
if (model.modelId !== "calibrated-t20-03") throw new Error(`unexpected model ${model.modelId}`);

type Step = (s: T20Session) => T20Command;
const delivery = (s: T20Session) => ({ expectedRevision: s.revision, commandId: `m-${String(s.revision + 1).padStart(6, "0")}`, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } }) as T20Command;
/** The live opponent for the named sides, asked before every ball; the career's V2 autopilot does anything left over. */
const liveStep = (s: T20Session, teamIds: readonly string[]): T20Command => {
  for (const teamId of teamIds) {
    const proposed = proposeOpponentT20Command(s, teamId);
    if (proposed) return proposed;
  }
  return s.core.phase === "READY" ? delivery(s) : teamIds.length === 2 ? fixtureAutopilotStep(s) : fixtureAutopilotStepV2(s);
};
const stepFor = (arm: string): Step => {
  if (arm === "v2") return fixtureAutopilotStepV2;
  if (arm === "captain") return (s) => liveStep(s, s.setup.teams.map((t) => t.teamId));
  if (arm === "person") return (s) => liveStep(s, [s.setup.teams[1].teamId]);
  const rule = CHASE_RULES.find((r) => arm === `v3-${r}`);
  if (!rule) throw new Error(`unknown arm ${arm}`);
  return (s) => fixtureAutopilotStepV3With(s, rule);
};

function play(from: RosterT20Session, step: Step, until: (s: T20Session) => boolean): RosterT20Session {
  let session = from;
  for (let n = 0; !until(session as unknown as T20Session); n += 1) {
    if (n > 3000) throw new Error("NO_PROGRESS");
    session = executeRosterT20Command(session, step(session as unknown as T20Session)).session;
  }
  return session;
}
const complete = (s: T20Session) => s.core.phase === "COMPLETE";

export type InningsRow = { team: string; runs: number; wickets: number; balls: number; target: number | null; phaseRuns: number[]; phaseBalls: number[]; phaseWickets: number[]; aggression: number[][] };
export type MatchRow = { season: number; fixture: string; home: string; away: string; innings: InningsRow[]; winner: string | null; bowling: { id: string; balls: number; runs: number }[]; batRuns: number; commands: number; eventBytes: number; eventGzipBytes: number };

function rowOf(season: number, fixture: string, s: T20Session): MatchRow {
  const innings: InningsRow[] = s.core.innings.map((l) => ({
    team: l.innings.battingTeamId, runs: l.innings.runs, wickets: l.innings.wickets, balls: l.innings.legalBalls, target: l.innings.targetToWin ?? null,
    phaseRuns: [0, 0, 0], phaseBalls: [0, 0, 0], phaseWickets: [0, 0, 0], aggression: [0, 1, 2].map(() => [0, 0, 0, 0, 0]),
  }));
  const balls = [0, 0], plans = new Map<string, number>();
  let batRuns = 0;
  for (const e of s.events) {
    const p = e.payload as Record<string, unknown>;
    if (e.type === "BATTING_PLAN_CHANGED") plans.set(p.playerId as string, p.aggression as number);
    if (e.type !== "DELIVERY_RECORDED") continue;
    const d = p.event as { inningsIndex: 0 | 1; strikerId: string; legalBall: boolean; batRuns: number; extras: Record<string, number>; dismissal: unknown };
    const b = balls[d.inningsIndex]!, phase = b < 36 ? 0 : b < 90 ? 1 : 2, row = innings[d.inningsIndex]!;
    row.phaseRuns[phase]! += d.batRuns + Object.values(d.extras).reduce((x, y) => x + y, 0);
    batRuns += d.batRuns;
    if (d.dismissal) row.phaseWickets[phase]! += 1;
    if (d.legalBall) {
      row.phaseBalls[phase]! += 1;
      row.aggression[phase]![plans.get(d.strikerId) ?? 2]! += 1;
      balls[d.inningsIndex]! += 1;
    }
  }
  for (const row of innings) if (row.phaseRuns.reduce((a, b) => a + b, 0) !== row.runs) throw new Error("PHASE_RUNS_DO_NOT_ADD_UP");
  const card = projectT20Scorecard(s), text = JSON.stringify(s.events);
  return {
    season, fixture, home: s.setup.teams[0].teamId, away: s.setup.teams[1].teamId, innings, winner: s.core.result?.winnerTeamId ?? null,
    bowling: card.innings.flatMap((i) => Object.entries(i.bowling).filter(([, b]) => b.legalBalls > 0).map(([id, b]) => ({ id, balls: b.legalBalls, runs: b.runsConceded }))),
    batRuns, commands: s.commands.length, eventBytes: text.length, eventGzipBytes: gzipSync(text).length,
  };
}

const scheduleFor = (prefix: string, season: number) =>
  generateRosterSeasonSchedule(pack, { seasonId: "season-1", gameId: "t20-tempo", seasonSeed: `${prefix}-${season}`, startDate: "2027-01-03" });

function playSeason(arm: string, prefix: string, season: number): MatchRow[] {
  const schedule = scheduleFor(prefix, season), step = stepFor(arm), rows: MatchRow[] = [];
  let state = createRosterCareerDayState("t20-tempo", schedule, pack);
  for (const fixture of schedule.fixtures) {
    while (state.currentDate < fixture.matchDayDate) state = advanceRosterCareerDay(state, schedule, pack);
    const teams = selectRosterFixtureTeamsV2(pack, schedule, state, fixture.fixtureId);
    const session = play(createRosterT20Session(pack, { gameId: "t20-tempo", matchId: fixture.matchId, seed: fixture.matchSeed, format: "T20", selection: { groundId: fixture.groundId, teams } }, model), step, complete);
    const s = session as unknown as T20Session;
    state = applyRosterMatchCondition(state, conditionDeltaFromCompletedT20Session({ seasonId: "season-1", fixtureId: fixture.fixtureId, matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, session: s }), schedule, pack);
    rows.push(rowOf(season, fixture.fixtureId, s));
  }
  return rows;
}

export type ChaseRow = { season: number; fixture: string; target: number; won: Record<string, 0 | 0.5 | 1>; runs: Record<string, number>; wickets: Record<string, number> };
function chaseSeason(prefix: string, season: number, rules: readonly T20FixtureChaseRule[]): ChaseRow[] {
  const schedule = scheduleFor(prefix, season), state0 = createRosterCareerDayState("t20-tempo", schedule, pack);
  let state = state0;
  return schedule.fixtures.map((fixture) => {
    while (state.currentDate < fixture.matchDayDate) state = advanceRosterCareerDay(state, schedule, pack);
    const teams = selectRosterFixtureTeamsV2(pack, schedule, state, fixture.fixtureId);
    const interval = play(createRosterT20Session(pack, { gameId: "t20-tempo", matchId: fixture.matchId, seed: fixture.matchSeed, format: "T20", selection: { groundId: fixture.groundId, teams } }, model),
      stepFor("v3-K0"), (s) => s.core.activeInningsIndex === 1);
    const row: ChaseRow = { season, fixture: fixture.fixtureId, target: 0, won: {}, runs: {}, wickets: {} };
    for (const rule of rules) {
      const s = play(interval, stepFor(`v3-${rule}`), complete) as unknown as T20Session, chase = s.core.innings[1]!.innings;
      row.target = chase.targetToWin!;
      row.won[rule] = s.core.result!.winnerTeamId === chase.battingTeamId ? 1 : s.core.result!.winnerTeamId === null ? 0.5 : 0;
      row.runs[rule] = chase.runs;
      row.wickets[rule] = chase.wickets;
    }
    return row;
  });
}

const [mode, ...rest] = process.argv.slice(2);
const arm = mode === "season" ? rest.shift()! : "";
const [prefix, first, last, out, only] = rest;
const rules = only ? CHASE_RULES.filter((rule) => only.split(",").includes(rule)) : CHASE_RULES;
if ((mode !== "season" && mode !== "chase") || !out) throw new Error("usage: season <arm> <prefix> <first> <last> <out> | chase <prefix> <first> <last> <out>");
const rows: unknown[] = [];
const started = Date.now();
for (let season = Number(first); season <= Number(last); season += 1) {
  rows.push(...(mode === "season" ? playSeason(arm, prefix!, season) : chaseSeason(prefix!, season, rules)));
  console.error(`${mode} ${arm} season ${season}: ${rows.length} rows, ${Math.round((Date.now() - started) / 1000)} s`);
  writeFileSync(out, JSON.stringify({ mode, arm, prefix, first: Number(first), last: season, model: model.modelId, rows }));
}
