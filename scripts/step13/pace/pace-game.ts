/**
 * Bowling speed and stamina trial: play T20 matches with the candidate `calibrated-t20-05-c1` (pace-model.ts) and the
 * candidate captain (pace-captain.ts). RESEARCH ONLY; nothing in the game imports this file and no game file is changed.
 *
 * As the round 4 harness (scripts/stage-c/t2004/t2004-game.ts), each ball's request is the engine's own, the ball comes
 * from the research generator with the ball's components, and the engine's scoring functions score it. Two ways to commit:
 *  - `engine`: every command through `executeT20Command` and every ball through `applyT20FixtureResolution`;
 *  - `fast` (the default for measuring): the same scoring kernel and ledger functions with the engine's state changes
 *    copied here, without the event hashes. tests/unit/step13-pace-trial.test.ts checks that the two agree, and that with
 *    no pace model the fast way plays calibrated-t20-04 ball for ball as the released game does.
 *
 * Stamina is worked out from the recorded balls alone (`staminaFromBalls`), so a match would need no new saved state.
 */
import { adviseT20Captain, battingSkill, TAIL_BELOW, type T20BowlingEffort } from "@lcxxvi/ai";
import type { BowlingPlan, DeliveryRecorded, Player, T20Command } from "@lcxxvi/contracts";
import { T20_CONDITION_POLICY, T20_LATER_SLOTS, T20_POWERPLAY_SLOTS } from "@lcxxvi/data";
import { bowlingSpeedRange, FEARSOME_SPEED, type BowlingSpeedRange, type ExecutedLength } from "@lcxxvi/data/bowling-speed";
import { contextFromLedger, reduceInningsLedger, scoreDelivery, selectInningsBatter, selectInningsBowler } from "@lcxxvi/domain";
import {
  applyT20FixtureResolution, createT20Session, executeT20Command, fixtureAutopilotStep, fixtureAutopilotStepV3, type FrozenT20Setup, type T20Session,
} from "@lcxxvi/simulation";
import { bowlingPlanFields, publicT20CaptainView } from "../../../apps/batch/src/tactical-match.js";
import { generateResearchDelivery, type ResearchComponents } from "../../stage-d/odi-research-generator.js";
import { componentsFor, repeatedSpellBalls } from "../../stage-c/t2004/t2004-model.js";
import { t20Request } from "../../stage-c/t2004/t2004-game.js";
import { paceAggression, paceBowlerChoice, paceEffort, shownFatigue, type OpposingBowlerView, type OwnBowlerView } from "./pace-captain.js";
import {
  afterBall, afterInnings, afterOver, BASE_T20_04, effortInForce, freshStamina, paceComponents, speedAt, staminaLabel, type PaceBall, type PaceModel, type StaminaState,
} from "./pace-model.js";

/** How one side is captained. `effort` forces one effort on every ball; everything else stays the captain's. */
export type Captain = Readonly<{ kind: "V6" | "PACE" | "PACE_UNWATCHED"; effort?: T20BowlingEffort; plainBatting?: boolean }>;
export type PaceMatch = Readonly<{
  setup: FrozenT20Setup;
  /** Null plays calibrated-t20-04 itself, with LC_T20_CONDITIONS_V1's fatigue. */
  model: PaceModel | null;
  captains: Readonly<Record<string, Captain>>;
  /** Speed ranges that replace the function's, by player id. */
  ranges?: Readonly<Record<string, BowlingSpeedRange>>;
  staminaRatings?: Readonly<Record<string, number>>;
  commit?: "fast" | "engine";
  /** Called with each ball's request before it is bowled, for pace-probe.ts. It must not change anything. */
  probe?: (ball: ProbeBall) => void;
  /** Ball choice trial only (scripts/step13/balls): chooses each ball's length and kind and adds its terms. Absent: no change. */
  balls?: BallHook;
}>;
/** What is known before a ball is bowled, by the match itself. The hook gives its chooser only the public part. */
export type BallMoment = Readonly<{ setup: FrozenT20Setup; attemptOrdinal: number; inn: number; over: number; legalBalls: number; wicketsLost: number;
  bowler: Readonly<Player>; striker: Readonly<Player>; ballsFaced: number; aggression: number; /** 1 to 11. */ battingPosition: number; bowlingTeamId: string; plannedLength: BowlingPlan["length"];
  seamBp: number; turnBp: number; repeated: (length: BowlingPlan["length"]) => number }>;
export type ChosenBall = Readonly<{ length: BowlingPlan["length"]; speedShift: number; components: (model: PaceModel | null, ball: PaceBall) => ResearchComponents; after: (event: DeliveryRecorded, row: PaceBallRow) => void }>;
export type BallHook = (moment: BallMoment, tools: Readonly<{ request: Readonly<Record<string, unknown>>; variationRating: number; ball: PaceBall; model: PaceModel | null }>) => ChosenBall;
export type ProbeBall = Readonly<{ request: Readonly<Record<string, unknown>>; variationRating: number; ball: PaceBall; legalBalls: number; strikerBallsFaced: number; strikerSkill: number; wicketsLost: number }>;

export type PaceBallRow = Readonly<{
  inn: number; over: number; bowler: string; striker: string; vsPace: number; effort: BowlingPlan["effort"]; speed: number; staminaBefore: number;
  executed: string; legal: boolean; contact: string; runs: number; batRuns: number; wides: number; noBalls: number; wicket: string; aggression: number;
}>;
export type PaceMatchResult = Readonly<{ session: T20Session; rows: readonly PaceBallRow[]; stamina: StaminaState }>;

type State = { s: T20Session; stamina: StaminaState; recent: Map<string, { over: number; speed: number }[]>; history: Map<string, { over: number; intended: string }[]>; rows: PaceBallRow[]; /** Who has reached 160 in the over in progress. */ fearsomeNow: string | null };

const players = (setup: FrozenT20Setup) => new Map(setup.teams.flatMap((t) => t.xi).map((p) => [p.playerId, p as Readonly<Player>]));

export function rangesFor(setup: FrozenT20Setup, overrides: Readonly<Record<string, BowlingSpeedRange>> = {}): ReadonlyMap<string, BowlingSpeedRange> {
  const out = new Map<string, BowlingSpeedRange>();
  for (const p of players(setup).values()) {
    const range = overrides[p.playerId] ?? bowlingSpeedRange(p.playerId, p.bowlingStyle);
    if (range) out.set(p.playerId, range);
  }
  return out;
}

/** Stamina rebuilt from the public record: each ball's bowler and speed, the overs and the innings. */
export function staminaFromBalls(m: PaceModel, setup: FrozenT20Setup, rows: readonly PaceBallRow[], ratings: ReadonlyMap<string, number>, ranges = rangesFor(setup)): StaminaState {
  const side = (id: string) => setup.teams.find((t) => t.playerIds.includes(id))!.playerIds;
  let state = freshStamina(setup.teams.flatMap((t) => t.playerIds)), legal = 0, innings = 0, reached160 = false;
  for (const row of rows) {
    if (row.inn !== innings) { state = afterInnings(m, state); innings = row.inn; legal = 0; reached160 = false; }
    state = afterBall(m, state, row.bowler, { speed: row.speed, effort: row.effort, range: ranges.get(row.bowler)! }, ratings.get(row.bowler)!);
    reached160 ||= row.speed >= FEARSOME_SPEED;
    if (row.legal && ++legal % 6 === 0) { state = afterOver(m, state, side(row.bowler), row.bowler, reached160, ratings.get(row.bowler)!); reached160 = false; }
  }
  return state;
}

/** The engine's state changes (t20-match.ts `reduceEvent`), without events or hashes. Research copy, checked against the engine. */
function fastCommand(s: T20Session, command: T20Command): T20Session {
  const c = structuredClone(s.core), next = { ...s, core: c, revision: s.revision + 1 };
  const i = c.activeInningsIndex, l = c.innings[i]!;
  if (command.kind === "SET_BATTER") {
    const id = command.payload.playerId;
    if (l.innings.northBatterId === null && l.innings.southBatterId === null) l.innings.northBatterId = id;
    else c.innings[i] = selectInningsBatter(l, id);
    const n = c.innings[i]!.innings;
    c.phase = n.northBatterId === null || n.southBatterId === null ? "AWAITING_BATTER" : n.bowlerId === null ? "AWAITING_BOWLER" : "READY";
  } else if (command.kind === "SET_BOWLER") {
    const id = command.payload.bowlerId, field = s.setup.teams.find((t) => t.teamId === l.innings.bowlingTeamId)!;
    const outfield = field.playerIds.filter((p) => p !== field.keeperId && p !== id);
    c.innings[i] = selectInningsBowler(l, id, outfield);
    c.bowlingPlan = { line: "STUMPS", length: "GOOD", variationId: "stock", effort: "NORMAL", bowlerId: id };
    const positions = l.innings.legalBalls < 36 ? T20_POWERPLAY_SLOTS : T20_LATER_SLOTS;
    c.fieldSlots = [...outfield].sort().map((playerId, n) => ({ slotId: positions[n]!, playerId }));
    c.phase = "READY";
  } else if (command.kind === "SET_BATTING_PLAN") c.battingPlans[command.payload.playerId] = { aggression: command.payload.aggression, intent: command.payload.intent };
  else if (command.kind === "SET_BOWLING_PLAN") c.bowlingPlan = { ...command.payload };
  else throw new Error(`FAST_COMMAND ${command.kind}`);
  return next;
}
function fastBall(s: T20Session, event: DeliveryRecorded): T20Session {
  const c = structuredClone(s.core), i = c.activeInningsIndex, l = c.innings[i]!;
  const outcome = reduceInningsLedger(l, event);
  c.innings[i] = outcome.ledger;
  c.globalAttemptOrdinal += 1;
  const style = s.setup.teams.flatMap((t) => t.xi).find((p) => p.playerId === event.bowlerId)!.bowlingStyle;
  const base = style === "FAST" || style === "MEDIUM" ? T20_CONDITION_POLICY.fatigueBaseBp.pace : T20_CONDITION_POLICY.fatigueBaseBp.spin;
  c.fatigueBp[event.bowlerId] = Math.min(10000, c.fatigueBp[event.bowlerId]! + Math.floor((base * T20_CONDITION_POLICY.effortFactorBp[c.bowlingPlan!.effort] + 5000) / 10000));
  if (event.legalBall) {
    const p = c.pitch as { wearPoints: number; turnBp: number; variabilityBp: number; seamBp: number };
    p.wearPoints += 1;
    if (p.wearPoints % 100 === 0) { p.turnBp = Math.min(10000, p.turnBp + 20); p.variabilityBp = Math.min(10000, p.variabilityBp + 10); p.seamBp = Math.max(0, p.seamBp - 10); }
  }
  if (outcome.observation.result) c.result = outcome.observation.result;
  c.phase = outcome.observation.inningsComplete ? "INTERVAL" : outcome.observation.requiredBatterEnd ? "AWAITING_BATTER" : outcome.observation.overCompleted ? "AWAITING_BOWLER" : "READY";
  if (event.legalBall && outcome.ledger.innings.legalBalls % 6 === 0) {
    for (const id of s.setup.teams.find((t) => t.teamId === l.innings.bowlingTeamId)!.playerIds)
      if (id !== event.bowlerId) c.fatigueBp[id] = Math.max(0, c.fatigueBp[id]! - T20_CONDITION_POLICY.recoveryNonBowlerPerOverBp);
  }
  if (outcome.ledger.innings.complete && i === 1) c.phase = "COMPLETE";
  return { ...s, core: c, revision: s.revision + 1 };
}

const sideOf = (s: T20Session, teamId: string) => s.setup.teams.find((t) => t.teamId === teamId)!;

export function playPaceMatch(input: PaceMatch): PaceMatchResult {
  const { setup, model } = input, engine = input.commit === "engine";
  const byId = players(setup), ranges = rangesFor(setup, input.ranges);
  const staminaRating = (id: string) => input.staminaRatings?.[id] ?? byId.get(id)!.skills.T20.stamina;
  const st: State = { s: createT20Session(setup), stamina: freshStamina(setup.teams.flatMap((t) => t.playerIds)), recent: new Map(), history: new Map(), rows: [], fearsomeNow: null };

  const commit = (command: T20Command) => {
    // The toss and the start of an innings always go through the engine; the fast way copies the rest.
    st.s = engine || command.kind === "CONFIRM_TEAMS" || command.kind === "CALL_TOSS" || command.kind === "CHOOSE_INNINGS"
      ? executeT20Command(st.s, command).session : fastCommand(st.s, command);
  };
  const ownView = (id: string): OwnBowlerView => {
    const bowled = st.s.core.innings[st.s.core.activeInningsIndex]!.bowling[id]!.legalBalls;
    return { playerId: id, range: ranges.get(id)!, staminaBp: st.stamina.bp[id]!, staminaRating: staminaRating(id), oversLeft: Math.floor((24 - bowled) / 6),
      fearsomeOvers: st.stamina.fearsomeOvers[id]!, fearsomeNow: st.fearsomeNow === id };
  };

  /** One command, or null when the next ball is to be bowled. */
  const step = (): T20Command | null => {
    const s = st.s, i = s.core.innings[s.core.activeInningsIndex]?.innings;
    if (!i || !["AWAITING_BATTER", "AWAITING_BOWLER", "READY"].includes(s.core.phase)) return fixtureAutopilotStep(s);
    const bowlCaptain = input.captains[i.bowlingTeamId]!, batCaptain = input.captains[i.battingTeamId]!;
    // The captains read stamina where today's read fatigue. See `shownFatigue`.
    const seen = model ? { ...s, core: { ...s.core, fatigueBp: Object.fromEntries(Object.entries(st.stamina.bp).map(([id, bp]) =>
      [id, bowlCaptain.kind !== "V6" && s.core.phase === "AWAITING_BOWLER" && ranges.has(id) && sideOf(s, i.bowlingTeamId).playerIds.includes(id) ? shownFatigue(ownView(id)) : 10000 - bp])) } } as T20Session : s;
    const unwatched = bowlCaptain.kind === "PACE_UNWATCHED";
    const view = publicT20CaptainView(seen)!, advice = adviseT20Captain(view);
    const base = { expectedRevision: s.revision, commandId: `pace-${String(s.revision + 1).padStart(6, "0")}` };
    if (s.core.phase === "AWAITING_BATTER") return fixtureAutopilotStep(s);
    if (s.core.phase === "AWAITING_BOWLER") {
      const v3 = unwatched ? fixtureAutopilotStepV3(seen) : null;
      let bowlerId = v3?.kind === "SET_BOWLER" ? v3.payload.bowlerId : advice.preferredBowlerId!;
      if (model && bowlCaptain.kind !== "V6") bowlerId = paceBowlerChoice({ legalBalls: i.legalBalls, candidates: view.bowlingCandidates.map((p) => ownView(p.playerId)), baseChoice: bowlerId });
      return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_BOWLER", payload: { teamId: i.bowlingTeamId, bowlerId } };
    }
    const over = Math.floor(i.legalBalls / 6), bowlerId = i.bowlerId!;
    const striker = (i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId)!;
    // Unwatched play sets one plan for the over, so nothing changes after its first ball.
    const overStarted = st.rows.some((r) => r.inn === i.index && r.over === over);
    const v3 = unwatched ? (overStarted ? null : fixtureAutopilotStepV3(seen)) : null;
    if (v3?.kind === "SET_BATTING_PLAN") {
      const planned = v3.payload.aggression;
      const aggression = model && !batCaptain.plainBatting ? aggressionFor(planned, bowlerId, over, i) : planned;
      const current = s.core.battingPlans[v3.payload.playerId] ?? { aggression: 2, intent: "NORMAL" };
      // With a speed step the plan in force can already be the one wanted, though V3 would change it.
      if (current.aggression !== aggression || current.intent !== v3.payload.intent) return { ...v3, ...base, payload: { ...v3.payload, aggression } } as T20Command;
    }
    if (!unwatched) {
      const aggression = model && batCaptain.kind !== "V6" && !batCaptain.plainBatting ? aggressionFor(advice.aggression, bowlerId, over, i) : advice.aggression;
      const plan = s.core.battingPlans[striker];
      if ((plan?.aggression ?? 2) !== aggression || (plan?.intent ?? "NORMAL") !== advice.battingIntent)
        return { ...base, actorId: `AI:${i.battingTeamId}`, kind: "SET_BATTING_PLAN", payload: { playerId: striker, aggression, intent: advice.battingIntent } };
    }
    if (unwatched && overStarted) return null;
    const current = bowlingPlanFields(s.core.bowlingPlan!);
    const pace = ranges.get(bowlerId)!.speedClass !== "SPIN";
    const base3: { length: BowlingPlan["length"]; effort: BowlingPlan["effort"] } = unwatched
      ? i.legalBalls >= 90 ? { length: pace ? "YORKER" : "GOOD", effort: st.stamina.bp[bowlerId]! > 6000 ? "MAXIMUM" : st.stamina.bp[bowlerId]! <= 3000 ? "CONSERVE" : "NORMAL" } : { length: "GOOD", effort: "NORMAL" }
      : { length: advice.bowlingLength, effort: advice.bowlingEffort };
    let effort = base3.effort;
    if (model && bowlCaptain.kind !== "V6") {
      const k = byId.get(striker)!.skills.T20;
      effort = bowlCaptain.effort ?? paceEffort(model, { bowler: ownView(bowlerId), legalBalls: i.legalBalls, wicketsLost: i.wickets,
        strikerBallsFaced: s.core.innings[s.core.activeInningsIndex]!.batting[striker]!.ballsFaced, strikerIsTail: battingSkill(k) < TAIL_BELOW, planned: base3.effort });
      effort = effortInForce(model, effort, st.stamina.bp[bowlerId]!);
    }
    if (current.length !== base3.length || current.effort !== effort)
      return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_BOWLING_PLAN", payload: { ...current, length: base3.length, effort } };
    return null;
  };
  const aggressionFor = (planned: number, bowlerId: string, over: number, i: { legalBalls: number; runs: number; targetToWin: number | null }): number => {
    const fast = (st.recent.get(bowlerId) ?? []).filter((r) => r.over >= over - 2).map((r) => r.speed);
    const seenBowler: OpposingBowlerView = { label: staminaLabel(st.stamina.bp[bowlerId]!), fastestRecent: fast.length ? Math.max(...fast) : null };
    return paceAggression(planned, seenBowler, { legalBalls: i.legalBalls, requiredRate: i.targetToWin === null ? null : (Math.max(0, i.targetToWin - i.runs) * 6) / (120 - i.legalBalls) });
  };

  const bowl = () => {
    const s = st.s, l = s.core.innings[s.core.activeInningsIndex]!, context = contextFromLedger(l);
    const plan = s.core.bowlingPlan!, over = Math.floor(l.innings.legalBalls / 6), bowlerId = context.bowlerId;
    const bowlerKey = `${l.innings.index}:${bowlerId}`, history = st.history.get(bowlerKey) ?? [];
    const repeats = (length: BowlingPlan["length"]) => repeatedSpellBalls(length, over, history);
    const striker = byId.get(context.strikerId)!;
    const { request, variationRating } = t20Request(s, BASE_T20_04);
    const effort = model ? effortInForce(model, plan.effort, st.stamina.bp[bowlerId]!) : plan.effort;
    let ball: PaceBall = { range: ranges.get(bowlerId)!, staminaBp: model ? st.stamina.bp[bowlerId]! : 10000, matchId: setup.matchId, attemptOrdinal: s.core.globalAttemptOrdinal, bowlerId,
      effort, vsPaceRating: striker.skills.T20.vsPace, line: plan.line, intendedLength: plan.length, repeatedLengthBalls: repeats(plan.length) };
    if (model) request.bowling = { ...(request.bowling as object), fatigueBp: 10000 - st.stamina.bp[bowlerId]!, effort };
    const ballsFaced = l.batting[context.strikerId]!.ballsFaced;
    const chosen = input.balls?.({ setup, attemptOrdinal: ball.attemptOrdinal, inn: l.innings.index, over, legalBalls: l.innings.legalBalls, wicketsLost: l.innings.wickets, bowler: byId.get(bowlerId)!, striker,
      ballsFaced, aggression: s.core.battingPlans[context.strikerId]?.aggression ?? 2, battingPosition: l.innings.battingOrder.indexOf(context.strikerId) + 1, bowlingTeamId: l.innings.bowlingTeamId, plannedLength: plan.length,
      seamBp: s.core.pitch.seamBp, turnBp: s.core.pitch.turnBp, repeated: repeats }, { request, variationRating, ball, model });
    if (chosen) {
      ball = { ...ball, intendedLength: chosen.length, repeatedLengthBalls: repeats(chosen.length), speedShift: chosen.speedShift };
      request.bowling = { ...(request.bowling as object), intendedLength: chosen.length };
    }
    input.probe?.({ request, variationRating, ball, legalBalls: l.innings.legalBalls, strikerBallsFaced: ballsFaced, strikerSkill: battingSkill(striker.skills.T20), wicketsLost: l.innings.wickets });
    const generated = generateResearchDelivery({ request, variationRating }, chosen ? chosen.components(model, ball)
      : model ? paceComponents(model, ball) : componentsFor(BASE_T20_04, plan.line, plan.length, ball.repeatedLengthBalls));
    const event = scoreDelivery(context, generated.resolution);
    const speed = speedAt(ball, (event.executedLength ?? null) as ExecutedLength | null);
    st.rows.push({
      inn: l.innings.index, over, bowler: bowlerId, striker: context.strikerId, vsPace: striker.skills.T20.vsPace, effort, speed, staminaBefore: st.stamina.bp[bowlerId]!,
      executed: event.executedLength ?? "", legal: event.legalBall, contact: generated.trace.find((d) => d.stageName === "contact")?.selectedCategoryId ?? "",
      runs: event.batRuns + Object.values(event.extras).reduce((a, b) => a + b, 0), batRuns: event.batRuns, wides: event.extras.wides, noBalls: event.extras.noBalls,
      wicket: event.dismissal?.kind ?? "", aggression: s.core.battingPlans[context.strikerId]?.aggression ?? 2,
    });
    if (speed >= FEARSOME_SPEED) st.fearsomeNow = bowlerId;
    st.recent.set(bowlerId, [...(st.recent.get(bowlerId) ?? []), { over, speed }]);
    if (event.legalBall) st.history.set(bowlerKey, [...history, { over, intended: ball.intendedLength }]);
    chosen?.after(event, st.rows[st.rows.length - 1]!);
    st.s = engine ? applyT20FixtureResolution(s, generated.resolution) : fastBall(s, event);
    if (model) {
      st.stamina = afterBall(model, st.stamina, bowlerId, { speed, effort, range: ranges.get(bowlerId)! }, staminaRating(bowlerId));
      if (event.legalBall && (l.innings.legalBalls + 1) % 6 === 0) st.stamina = afterOver(model, st.stamina, sideOf(s, l.innings.bowlingTeamId).playerIds, bowlerId,
        st.rows.some((r) => r.inn === l.innings.index && r.over === over && r.speed >= FEARSOME_SPEED), staminaRating(bowlerId));
    }
    if (event.legalBall && (l.innings.legalBalls + 1) % 6 === 0) st.fearsomeNow = null;
    if (!engine && st.s.core.phase === "INTERVAL") st.s = secondInnings(st.s);
    if (st.s.core.activeInningsIndex !== s.core.activeInningsIndex) { st.recent.clear(); st.fearsomeNow = null; if (model) st.stamina = afterInnings(model, st.stamina); }
  };

  for (let n = 0; st.s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 4000) throw new Error("LC_PACE_NO_PROGRESS");
    const command = step();
    if (command && command.kind !== "ADVANCE") commit(command); else bowl();
  }
  return { session: st.s, rows: st.rows, stamina: st.stamina };
}

/** The engine's `beginInnings` for the chase, copied for the fast way. */
function secondInnings(s: T20Session): T20Session {
  const c = structuredClone(s.core), first = c.innings[0]!, bat = sideOf(s, first.innings.bowlingTeamId), bowl = sideOf(s, first.innings.battingTeamId);
  c.innings.push({ ...structuredClone(first), nextDeliveryIndex: c.globalAttemptOrdinal, currentOverRuns: 0, dismissals: {},
    batting: Object.fromEntries(bat.playerIds.map((id) => [id, { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, dismissed: false }])),
    bowling: Object.fromEntries(bowl.playerIds.map((id) => [id, { runsConceded: 0, legalBalls: 0, wickets: 0, maidens: 0 }])),
    keeperId: bowl.keeperId, outfieldIds: bowl.playerIds.filter((id) => id !== bowl.keeperId).slice(0, 9),
    innings: { index: 1, battingTeamId: bat.teamId, bowlingTeamId: bowl.teamId, runs: 0, wickets: 0, legalBalls: 0, deliveryAttempts: 0,
      targetToWin: first.innings.runs + 1, allocatedBalls: 120, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, northBatterId: null, southBatterId: null,
      strikerEnd: "NORTH", battingOrder: [...bat.playerIds], dismissed: [], bowlerId: null, previousOverBowlerId: null,
      bowlerLegalBalls: Object.fromEntries(bowl.playerIds.map((id) => [id, 0])), freeHitPending: false, ballAgeLegalBalls: 0, complete: false } });
  c.activeInningsIndex = 1; c.fieldSlots = []; c.bowlingPlan = null; c.phase = "AWAITING_BATTER";
  return { ...s, core: c };
}
