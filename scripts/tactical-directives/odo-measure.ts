/**
 * One-day standing orders, stage 1 measurement (docs/design/ONE_DAY_STANDING_ORDERS.md, section 6): each batting order on
 * one side against the same match without it, on calibrated-odi-01, in the real one-day engine.
 *
 *   node --import tsx scripts/tactical-directives/odo-measure.ts <out.jsonl> <captain|player> <arm,arm,...> <first> <last> [--check]
 *
 * Matches <first> to <last> - 1 are numbered over the frozen 100-seed corpus, one repeat after another from repeat 41
 * (outside the calibration repeats and the design's pilot, repeat 40). Every arm plays each match twice, with the orders
 * on each side in turn, and is paired with a baseline match of the same seed. Two baselines:
 * - `captain`: both sides on the present one-day captain (LC_ODI_TACTICAL_CAPTAIN_V2). The orders are compiled over the
 *   captain's own batting plan, as a delegated or computer side would have them;
 * - `player`: the side with the orders is a player who sets nothing by hand: the game's default batting plan (level 2,
 *   normal), bowling plan and field, with only the toss, innings, batter and bowler picks made for them. Its orders
 *   come from the game's own proposal (proposeODIDirectiveCommand). The other side is the present one-day captain.
 *
 * Every command comes from the game's own functions; each ball is the engine's ADVANCE of one delivery, after both sides
 * have been asked. Until the orders first change a command the match is the baseline match exactly, so an arm starts
 * from the baseline's own state at that point; `--check` also plays every match from the first ball and compares.
 * One JSON line a match, so a stopped part can be read. Deterministic. MEASUREMENT ONLY: nothing in the game imports it.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { compileODIBattingDirectives, type BattingPlanValues } from "@lcxxvi/ai";
import { appendDirectiveEntry, DIRECTIVE_TEMPO_ROLES, emptyODIDirectiveJournal, type DirectiveJournal, type ODICommand, type ODIDirectiveSheet } from "@lcxxvi/contracts";
import { createODISession, executeODICommand, odiFixtureAutopilotStep, type ODISession } from "@lcxxvi/simulation";
import { proposeOpponentODICommand } from "../../apps/web/src/match/ai-opponent.js";
import { directiveProvenance, odiDirectiveContext, proposeODIDirectiveCommand } from "../../apps/web/src/match/directive-runtime.js";
import { modelChoice, setupFor } from "../stage-d/d1-odi-game.js";

export const ODO_FIRST_REPEAT = 41;
export type Baseline = "captain" | "player";
type Batters = ODIDirectiveSheet["batters"];
const sheet = (s: Partial<ODIDirectiveSheet>): ODIDirectiveSheet => ({ batters: {}, target: null, seeOff: null, ...s });
const places = (order: readonly string[], from: number, to: number, value: Batters[string]) =>
  sheet({ batters: Object.fromEntries(order.slice(from - 1, to).map((id) => [id, value])) });
const role = (name: keyof typeof DIRECTIVE_TEMPO_ROLES): Batters[string] => ({ tempo: { role: name, levels: [...DIRECTIVE_TEMPO_ROLES[name]] } });

/** The arms: the orders of one side, from its batting order. */
export const ODO_ARMS: Record<string, { description: string; sheet: (order: readonly string[]) => ODIDirectiveSheet }> = {
  "target-fifth": { description: "Target their fifth bowler, +1", sheet: () => sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 } }) },
  "target-fifth-2": { description: "Target their fifth bowler, +2", sheet: () => sheet({ target: { bowler: "FIFTH_BOWLER", boost: 2 } }) },
  "see-off-strongest": { description: "See off their strongest bowler, -1", sheet: () => sheet({ seeOff: { bowler: "STRONGEST_BOWLER", drop: 1 } }) },
  "see-off-strongest-2": { description: "See off their strongest bowler, -2", sheet: () => sheet({ seeOff: { bowler: "STRONGEST_BOWLER", drop: 2 } }) },
  "anchor-top3": { description: "Batters 1 to 3 Anchor (1, 2, 3)", sheet: (o) => places(o, 1, 3, role("ANCHOR")) },
  "floater-3to5": { description: "Batters 3 to 5 Floater (2, 2, 4)", sheet: (o) => places(o, 3, 5, role("FLOATER")) },
  "finisher-5to7": { description: "Batters 5 to 7 Finisher (2, 3, 4)", sheet: (o) => places(o, 5, 7, role("FINISHER")) },
  "rotate-all": { description: "Every batter rotates the strike", sheet: (o) => places(o, 1, 11, { strike: "ROTATE" }) },
  "protect-top3": { description: "Batters 1 to 3 protect the wicket", sheet: (o) => places(o, 1, 3, { strike: "PROTECT" }) },
  // Stage 1, full set (owner decision 262), fixed before it was measured. `all-orders`: every order in one side's sheet, each
  // where a sensible captain would use it. `best-orders`: only the orders that did best alone, as a player chasing wins would.
  "all-orders": { description: "Every order together: 1 and 2 Anchor and protect, 3 and 4 Floater and farm, 5 to 7 Finisher, 8 to 11 rotate, target fifth +1, see off strongest -1",
    sheet: (o) => sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 }, seeOff: { bowler: "STRONGEST_BOWLER", drop: 1 }, batters: {
      ...places(o, 1, 2, { ...role("ANCHOR"), strike: "PROTECT" }).batters, ...places(o, 3, 4, { ...role("FLOATER"), strike: "FARM" }).batters,
      ...places(o, 5, 7, role("FINISHER")).batters, ...places(o, 8, 11, { strike: "ROTATE" }).batters } }) },
  "best-orders": { description: "Only the orders that did best alone: 1 to 3 protect, 5 to 7 Finisher, target fifth +1",
    sheet: (o) => sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 }, batters: { ...places(o, 1, 3, { strike: "PROTECT" }).batters, ...places(o, 5, 7, role("FINISHER")).batters } }) },
  "farm-top4": { description: "Batters 1 to 4 farm the strike", sheet: (o) => places(o, 1, 4, { strike: "FARM" }) },
};

const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: Parameters<typeof setupFor>[0][] };
const model = modelChoice("calibrated-odi-01");
const PICKS = ["TOSS", "INNINGS", "BATTER", "BOWLER"] as const;
const NO_BATTING = [...PICKS, "BOWLING_PLAN", "FIELD"] as const;

/** The captain's own batting plan for the ball about to be bowled, read from its proposal for a batter with no plan yet. */
function captainBattingPlan(session: ODISession, teamId: string): BattingPlanValues | null {
  const command = proposeOpponentODICommand({ ...session, core: { ...session.core, battingPlans: {} } }, teamId, ["BATTING_PLAN"]);
  return command?.kind === "SET_BATTING_PLAN" ? { aggression: command.payload.aggression as BattingPlanValues["aggression"], intent: command.payload.intent } : null;
}
type Side = { teamId: string; baseline: Baseline; sheet: ODIDirectiveSheet | null };

/** What the side under test does next (its picks and plans), or null. */
function sideCommand(session: ODISession, side: Side, journal: DirectiveJournal): ODICommand | null {
  if (side.baseline === "player") {
    return proposeOpponentODICommand(session, side.teamId, PICKS) ?? (side.sheet && proposeODIDirectiveCommand(session, side.teamId, side.sheet, journal));
  }
  if (!side.sheet) return proposeOpponentODICommand(session, side.teamId);
  const ctx = session.core.phase === "READY" ? odiDirectiveContext(session) : null;
  const plan = ctx?.strikerId ? captainBattingPlan(session, side.teamId) : null;
  if (!ctx?.strikerId || !plan) return proposeOpponentODICommand(session, side.teamId, NO_BATTING);
  const out = compileODIBattingDirectives(ctx, side.sheet, plan);
  const current = session.core.battingPlans[ctx.strikerId];
  // The captain's own rule: a batter with no plan yet always gets one.
  if (current?.aggression === out.aggression && current.intent === out.intent) return null;
  return { commandId: `opponent-odi-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision, actorId: `AI:${side.teamId}`,
    kind: "SET_BATTING_PLAN", payload: { playerId: ctx.strikerId, aggression: out.aggression, intent: out.intent } };
}
function nextCommand(session: ODISession, side: Side, journal: DirectiveJournal): ODICommand {
  for (const { teamId } of session.setup.teams) {
    const command = teamId === side.teamId ? sideCommand(session, side, journal) : proposeOpponentODICommand(session, teamId);
    if (command) return command;
  }
  if (session.core.phase !== "READY") return odiFixtureAutopilotStep(session);
  return { commandId: `ball-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } };
}

/** Plays on from `session`. `states` collects every state passed through, for the arms to branch from. */
export function playFrom(session: ODISession, side: Side, states?: ODISession[]): { session: ODISession; changed: number } {
  let journal: DirectiveJournal = emptyODIDirectiveJournal();
  let changed = 0;
  for (let n = 0; session.core.phase !== "COMPLETE"; n += 1) {
    if (n > 8000) throw new Error("LC_ODO_NO_PROGRESS");
    states?.push(session);
    const command = nextCommand(session, side, journal);
    if (command.kind === "SET_BATTING_PLAN") changed += 1;
    // The receipts and the command list only serve repeated requests and saving; dropping them saves copying them a ball.
    session = { ...executeODICommand(session, command).session, receipts: {}, commands: [] };
    const why = directiveProvenance.get(command);
    if (why) journal = appendDirectiveEntry(journal, { kind: "APPLIED", matchRevision: session.revision, commandId: command.commandId, teamId: why.teamId, by: why.by, plan: why.plan, sources: [...why.sources] });
  }
  return { session, changed };
}
/** The baseline's state just before the arm's orders first ask for something else, or its final state if they never do. */
function firstDifference(states: readonly ODISession[], final: ODISession, side: Side): ODISession {
  const none = emptyODIDirectiveJournal();
  const plain: Side = { ...side, sheet: null };
  return states.find((s) => s.core.phase === "READY" && JSON.stringify(nextCommand(s, side, none)) !== JSON.stringify(nextCommand(s, plain, none))) ?? final;
}

export type OdoRecord = { arm: string; baseline: Baseline; match: number; side: string; winner: string | null; teams: Record<string, { runs: number; wickets: number; balls: number }>; branch: number | null };
function record(arm: string, baseline: Baseline, match: number, side: string, session: ODISession, branch: number | null): OdoRecord {
  const result = session.core.result!;
  return { arm, baseline, match, side, winner: result.kind === "WIN" ? result.winnerTeamId : null, branch,
    teams: Object.fromEntries(session.core.innings.map(({ innings: i }) => [i.battingTeamId, { runs: i.runs, wickets: i.wickets, balls: i.legalBalls }])) };
}
/** The hash of a finished match's cricket: every delivery and the final state, without command ids. */
const cricket = (s: ODISession) => JSON.stringify([s.core.innings, s.core.result]);

export function measureMatch(match: number, baseline: Baseline, arms: readonly string[], check = false): OdoRecord[] {
  const setup = setupFor(corpus.cases[match % corpus.cases.length]!, ODO_FIRST_REPEAT + Math.floor(match / corpus.cases.length), model.registered);
  const out: OdoRecord[] = [];
  let shared: { states: ODISession[]; final: ODISession } | null = null;
  for (const { teamId } of setup.teams) {
    // On the captain baseline both sides play alike, so one baseline match serves both sides.
    if (!shared || baseline === "player") {
      const states: ODISession[] = [];
      shared = { states, final: playFrom(createODISession(setup), { teamId, baseline, sheet: null }, states).session };
    }
    out.push(record("baseline", baseline, match, teamId, shared.final, null));
    for (const arm of arms) {
      const spec = ODO_ARMS[arm];
      if (!spec) throw new Error(`unknown arm ${arm}`);
      const side: Side = { teamId, baseline, sheet: spec.sheet(setup.teams.find((t) => t.teamId === teamId)!.playerIds) };
      const from = firstDifference(shared.states, shared.final, side);
      const played = playFrom(from, side).session;
      if (check && cricket(playFrom(createODISession(setup), side).session) !== cricket(played)) throw new Error(`LC_ODO_BRANCH_MISMATCH ${arm} ${match} ${teamId}`);
      out.push(record(arm, baseline, match, teamId, played, from === shared.final ? null : from.revision));
    }
  }
  return out;
}

if (process.argv[1]?.endsWith("odo-measure.ts")) {
  const [path, baseline, arms, first, last] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!path || (baseline !== "captain" && baseline !== "player") || !arms || !(Number(last) > Number(first))) throw new Error("usage: odo-measure.ts <out.jsonl> <captain|player> <arm,...> <first> <last> [--check]");
  for (let n = Number(first); n < Number(last); n += 1) {
    appendFileSync(path, measureMatch(n, baseline, arms.split(","), process.argv.includes("--check")).map((r) => JSON.stringify(r) + "\n").join(""));
  }
}
