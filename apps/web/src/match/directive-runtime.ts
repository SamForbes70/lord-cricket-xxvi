/**
 * P1 item 3, stage 1 (docs/design/TACTICAL_DIRECTIVES.md): applies standing orders in a live T20 match.
 *
 * The directive compiler (`@lcxxvi/ai`, directives.ts) is pure. This module gives it its public context from the match
 * state, works out the plan a side would otherwise play, and proposes the ordinary command (SET_BATTING_PLAN or
 * SET_BOWLING_PLAN) that brings the plan in line with the orders before the next ball. The match worker asks it before
 * every ball, as it asks the computer captain (advance-with-captains.ts). Nothing here draws a random number or reads
 * the seed; the commands it proposes are recorded and replayed like any other.
 *
 * The plan a side would otherwise play (the "base"):
 * - the player's side: the plan last set by hand. For a batter, the last SET_BATTING_PLAN for that batter that the
 *   compiler did not produce (journal APPLIED entries name the compiler's commands); level 2, NORMAL if none. For the
 *   bowler, the last hand SET_BOWLING_PLAN of the current over; the engine's reset plan (good length, normal effort)
 *   if none, as every new over starts from it.
 * - a computer side: its captain's advice (ai-opponent.ts).
 */
import {
  compileODIBattingDirectives,
  compileT20BattingDirectives,
  compileT20BowlingDirectives,
  ODI_DIRECTIVE_COMPILER_ID,
  t20BowlerStyleOf,
  type BattingPlanValues,
  type BowlingPlanValues,
  type ODIDirectiveContext,
  type T20DirectiveContext,
} from "@lcxxvi/ai";
import {
  appendDirectiveEntry,
  appliedDirectivesByCommand,
  directiveSheetNeedsV2,
  emptyDirectiveJournal,
  emptyDirectiveJournalV4,
  emptyDirectiveJournalV5,
  isCalledBall,
  standingOrderId,
  standingOrderOf,
  emptyODIDirectiveJournal,
  isEmptyDirectiveSheet,
  PROBABILITY_MODEL_ID,
  upgradeDirectiveJournalToV2,
  type DirectiveJournal,
  type DirectiveSheet,
  type DirectiveSource,
  type LeftOutLength,
  type ODICommand,
  type ODIDirectiveSheet,
  type T20Command,
} from "@lcxxvi/contracts";
import { EXHIBITION_T20_MODEL_ID, isT20BallChoiceModel, odiBallLimit, registeredModelById, t20CalledBallFor, t20PlanningBalls, GAMEPLAY_T20_MODEL_ID, type ODISession, type T20Session } from "@lcxxvi/simulation";
import { bowlingPlanFields } from "./bowling-plan.js";
import { CAREER_LAUNCH_V5_LIFECYCLE_MODEL, CAREER_LAUNCH_V6_TIERED, CAREER_LAUNCH_V8_TIERED_REVIEWS, type Request } from "./protocol.js";

/** The refusal for a bowling-line or death-yorker order outside a calibrated-t20-04 match (ADR 049). */
export const BOWLING_ORDERS_MODEL_REFUSAL = "Bowling-line and death-yorker orders are available only in T20 exhibitions on calibrated-t20-04 or calibrated-t20-05.";

/**
 * The journal a new match starts with, or null. It names the computer captain for the whole match. V8
 * (docs/pavilion/step12/OPPONENT_CHASE_V8.md) captains only the matches it was measured for: a T20 exhibition on
 * calibrated-t20-04 with the world's players as they are, and a career match on calibrated-t20-03, eight-team or
 * three-tier (docs/pavilion/step13/TIERED_CAPTAIN_TEST.md, owner item 342), whose journal takes no orders. Any other T20
 * exhibition (edited players, another model) keeps V7, a one-day exhibition its one-day journal, and every other match
 * (an edited eight-team career, an imported squad) no journal and so V6. A three-tier launch does not say whether the
 * career began from an edit set, so those matches have V8 too.
 */
export type NewMatchPlace = "EXHIBITION" | "EDITED_EXHIBITION" | "CAREER" | "OTHER";
export function newMatchPlace(start: Pick<Extract<Request, { type: "START" }>, "careerFixture" | "rosterPack" | "worldCopy">): NewMatchPlace {
  const launch = start.careerFixture;
  // The worker has already put the full V6 or V8 launch in place of the page's V7 or V9 copy.
  if (launch?.launchVersion === CAREER_LAUNCH_V6_TIERED || launch?.launchVersion === CAREER_LAUNCH_V8_TIERED_REVIEWS) return "CAREER";
  if (launch) return launch.launchVersion === CAREER_LAUNCH_V5_LIFECYCLE_MODEL && !launch.worldCopy ? "CAREER" : "OTHER";
  return start.rosterPack ? "OTHER" : start.worldCopy ? "EDITED_EXHIBITION" : "EXHIBITION";
}
export function newMatchJournal(format: string, model: string, place: NewMatchPlace): DirectiveJournal | null {
  // ADR 054: a career on the ball-choice model has captain V9 too. Its player gives no standing orders (match.worker.ts).
  if (place === "CAREER" && format === "T20" && isT20BallChoiceModel(registeredModelById(model))) return emptyDirectiveJournalV5();
  if (place === "CAREER") return format === "T20" && model === GAMEPLAY_T20_MODEL_ID ? emptyDirectiveJournalV4(false) : null;
  if (place === "OTHER") return null;
  // ADR 051: every calibrated-t20-05 match is captained by V9, from its first command.
  if (format === "T20" && isT20BallChoiceModel(registeredModelById(model))) return emptyDirectiveJournalV5();
  if (format === "T20") return model === EXHIBITION_T20_MODEL_ID && place === "EXHIBITION" ? emptyDirectiveJournalV4(true) : emptyDirectiveJournal();
  return format === "ODI" && model !== PROBABILITY_MODEL_ID ? emptyODIDirectiveJournal() : null;
}

/** The refusal for a bowling order in a one-day match: its journal (LC_DIRECTIVE_JOURNAL_V3) holds batting orders only. */
export const ODI_BOWLING_ORDERS_REFUSAL = "One-day standing orders are for batting only.";

/**
 * ADR 049: the journal with a new SHEET entry, or the refusal. The bowling-line and death-yorker orders are measured on
 * calibrated-t20-04 only, and only LC_DIRECTIVE_JOURNAL_V2 carries them: the journal becomes V2 when the first such
 * sheet is set on a calibrated-t20-04 match, never otherwise, so every other journal stays V1 byte for byte.
 */
export function journalWithDirectiveSheet(
  journal: DirectiveJournal, model: string, matchRevision: number, teamId: string, sheet: DirectiveSheet,
): { journal: DirectiveJournal } | { error: string } {
  if (journal.version === "LC_DIRECTIVE_JOURNAL_V3") {
    if (Object.keys(sheet.bowlers).length || directiveSheetNeedsV2(sheet)) return { error: ODI_BOWLING_ORDERS_REFUSAL };
    const { batters, target, seeOff } = sheet;
    return { journal: appendDirectiveEntry(journal, { kind: "SHEET", matchRevision, teamId, sheet: { batters, target, seeOff } }) };
  }
  if (journal.version === "LC_DIRECTIVE_JOURNAL_V5") return { journal: appendDirectiveEntry(journal, { kind: "SHEET", matchRevision, teamId, sheet }) };
  const needsV2 = directiveSheetNeedsV2(sheet);
  // A V4 journal (captain V8) holds every T20 order, so it is never upgraded; the model rule is the same.
  const upgrade = needsV2 && journal.version !== "LC_DIRECTIVE_JOURNAL_V4";
  if (needsV2 && model !== EXHIBITION_T20_MODEL_ID) return { error: BOWLING_ORDERS_MODEL_REFUSAL };
  return { journal: appendDirectiveEntry(upgrade ? upgradeDirectiveJournalToV2(journal) : journal, { kind: "SHEET", matchRevision, teamId, sheet }) };
}

/** Why a proposed command was sent: the directives that set its plan values. Kept beside the command, never sent to the engine. */
export type DirectiveProvenance = Readonly<{ teamId: string; by: "USER" | "CAPTAIN"; plan: "BATTING" | "BOWLING"; sources: readonly DirectiveSource[] }>;
/** Provenance of commands proposed in this worker, by the proposed command object. */
export const directiveProvenance = new WeakMap<object, DirectiveProvenance>();

type EventLike = { type: string; commandId: string; payload: unknown };

/** Short balls (intended length SHORT) the current bowler has bowled in this over, from the recorded plan and deliveries. */
export function shortBallsThisOver(session: Readonly<T20Session>): number {
  const events = session.events as unknown as readonly EventLike[];
  let start = -1;
  for (let n = events.length - 1; n >= 0; n -= 1) {
    if (events[n]!.type === "BOWLER_SELECTED") { start = n; break; }
  }
  if (start < 0) return 0;
  let length = "GOOD";
  let count = 0;
  for (let n = start + 1; n < events.length; n += 1) {
    const e = events[n]!;
    if (e.type === "BOWLING_PLAN_CHANGED") length = String((e.payload as { length?: unknown }).length ?? length);
    else if (e.type === "DELIVERY_RECORDED") {
      // ADR 051: where the bowler chooses the ball, its own record says what it was aimed at.
      const next = events[n + 1];
      const aimed = next?.type === "BALL_RECORDED" ? (next.payload as { meant: { length: string } }).meant.length : length;
      if (aimed === "SHORT") count += 1;
    }
  }
  return count;
}

/** The public context of the ball about to be bowled, or null when no innings is under way. */
export function t20DirectiveContext(session: Readonly<T20Session>): T20DirectiveContext | null {
  const ledger = session.core.innings[session.core.activeInningsIndex];
  if (!ledger) return null;
  const i = ledger.innings;
  const battingTeam = session.setup.teams.find((t) => t.teamId === i.battingTeamId);
  const battingXi = battingTeam?.xi ?? [];
  const bowlingTeam = session.setup.teams.find((t) => t.teamId === i.bowlingTeamId);
  if (!bowlingTeam) return null;
  const skills = (id: string | null) => {
    const s = id ? battingXi.find((p) => p.playerId === id)?.skills.T20 : undefined;
    return s ? { timing: s.timing, power: s.power, defence: s.defence, rotation: s.rotation } : null;
  };
  const strikerId = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
  const partnerId = i.strikerEnd === "NORTH" ? i.southBatterId : i.northBatterId;
  return {
    inningsLegalBalls: t20PlanningBalls(session),
    inningsRuns: i.runs,
    wicketsLost: i.wickets,
    targetToWin: i.targetToWin,
    strikerId,
    strikerOrder: strikerId && battingTeam ? battingTeam.playerIds.indexOf(strikerId) : null,
    partnerId,
    strikerSkills: skills(strikerId),
    partnerSkills: skills(partnerId),
    bowlerId: i.bowlerId,
    bowlerStyle: t20BowlerStyleOf(bowlingTeam.xi.find((p) => p.playerId === i.bowlerId)?.bowlingStyle),
    oppositionBowlers: bowlingTeam.xi.map((p) => ({
      playerId: p.playerId, bowlingStyle: p.bowlingStyle ?? null, control: p.skills.T20.control,
      movement: p.skills.T20.movement, variation: p.skills.T20.variation, stamina: p.skills.T20.stamina,
    })),
    oppositionKeeperId: bowlingTeam.keeperId,
    shortBallsThisOver: shortBallsThisOver(session),
  };
}

/** The batter's plan as last set by hand (not by the compiler); level 2, NORMAL if never set. */
export function handBattingBase(session: Readonly<{ events: readonly unknown[] }>, applied: ReadonlySet<string>, playerId: string): BattingPlanValues {
  const events = session.events as readonly EventLike[];
  for (let n = events.length - 1; n >= 0; n -= 1) {
    const e = events[n]!;
    if (e.type !== "BATTING_PLAN_CHANGED" || applied.has(e.commandId)) continue;
    const p = e.payload as { playerId?: string; aggression?: number; intent?: BattingPlanValues["intent"] };
    if (p.playerId === playerId) return { aggression: (p.aggression ?? 2) as BattingPlanValues["aggression"], intent: p.intent ?? "NORMAL" };
  }
  return { aggression: 2, intent: "NORMAL" };
}

/**
 * The bowler's plan as last set by hand in this over; the engine's reset plan (good length, normal effort, stumps) if
 * none. ADR 049: the hand plan's line too, which a line order replaces.
 */
export function handBowlingBase(session: Readonly<T20Session>, applied: ReadonlySet<string>): BowlingPlanValues {
  const events = session.events as unknown as readonly EventLike[];
  for (let n = events.length - 1; n >= 0; n -= 1) {
    const e = events[n]!;
    if (e.type === "BOWLER_SELECTED") break;
    if (e.type !== "BOWLING_PLAN_CHANGED" || applied.has(e.commandId)) continue;
    const p = e.payload as { length?: BowlingPlanValues["length"]; effort?: BowlingPlanValues["effort"]; line?: BowlingPlanValues["line"] };
    return { length: p.length ?? "GOOD", effort: p.effort ?? "NORMAL", line: p.line ?? "STUMPS" };
  }
  return { length: "GOOD", effort: "NORMAL", line: "STUMPS" };
}

/** ADR 051: is this side bowling to a standing order that leaves lengths out? If the orders behind it have gone, it must be lifted. */
export function bowlingWithLengthsLeftOut(session: Readonly<T20Session>, teamId: string): boolean {
  const plan = session.core.bowlingPlan;
  return session.core.innings[session.core.activeInningsIndex]?.innings.bowlingTeamId === teamId
    && plan !== null && (standingOrderOf(plan.variationId)?.leftOut.length ?? 0) > 0;
}
const LEFT_OUT_NOTES = {
  "DEATH_YORKERS|0": "No yorkers at the death: they choose from their other balls",
  "SHORT_BALL_QUOTA|0": "Short-ball quota: no short balls",
  "SHORT_BALL_QUOTA|1": "Short-ball quota: one an over, on the ball you chose",
} as const;
/**
 * ADR 051: the lengths the orders forbid the bowler now. The compiler is asked what it would do with a plan for each length:
 * where an order would turn it into another ball, the bowler leaves that length out.
 */
function lengthsLeftOut(ctx: T20DirectiveContext, sheet: DirectiveSheet, hand: BowlingPlanValues): DirectiveSource[] {
  return (["YORKER", "SHORT"] as const).flatMap((length) => {
    const by = compileT20BowlingDirectives(ctx, sheet, { ...hand, length }).sources.filter((s) => s.field === "length")
      .find((s) => (length === "YORKER" ? s.directive === "DEATH_YORKERS" : s.directive === "SHORT_BALL_QUOTA"));
    if (!by) return [];
    const some = by.directive === "SHORT_BALL_QUOTA" && (sheet.bowlers[ctx.bowlerId!]?.shortBalls?.perOver ?? 0) > 0 ? 1 : 0;
    return [{ ...by, value: LEFT_OUT_VALUE[length], base: "ANY", note: LEFT_OUT_NOTES[`${by.directive}|${some}` as keyof typeof LEFT_OUT_NOTES] }];
  });
}
const LEFT_OUT_VALUE = { YORKER: "NO_YORKERS", SHORT: "NO_SHORT_BALLS" } as const satisfies Record<LeftOutLength, string>;
/**
 * ADR 051: the bowling orders where the bowler chooses the ball. An order for a length calls one ball of it, if they have
 * one, and the bowler then goes back to choosing. An order against a length is a limit on that choice, kept in the plan
 * beside the captain's leaning for the spell. A ball called by hand is bowled whatever the orders say. With the side's
 * bowling left to a computer captain (`delegated`), or the orders gone, only a limit still standing is lifted.
 */
function ballChoiceBowlingCommand(
  session: Readonly<T20Session>, ctx: T20DirectiveContext, teamId: string, sheet: DirectiveSheet, hand: BowlingPlanValues, delegated: boolean,
  base: Pick<T20Command, "commandId" | "expectedRevision">,
): T20Command | null {
  const current = session.core.bowlingPlan!, standing = standingOrderOf(current.variationId), orders = !delegated && !isEmptyDirectiveSheet(sheet);
  const out = orders ? compileT20BowlingDirectives(ctx, sheet, { ...hand, length: "GOOD" }) : null;
  const effort = out?.effort ?? current.effort, line = out?.line ?? current.line;
  const asked = standing && out?.sources.some((s) => s.field === "length") ? t20CalledBallFor(session as T20Session, current.bowlerId, out.length) : null;
  const against = orders ? lengthsLeftOut(ctx, sheet, hand) : [];
  const leftOut = against.map((s): LeftOutLength => (s.value === LEFT_OUT_VALUE.YORKER ? "YORKER" : "SHORT"));
  const ball = asked ?? (standing ? { variationId: standingOrderId({ ...standing, leftOut }), length: current.length } : { variationId: current.variationId, length: current.length });
  if (ball.variationId === current.variationId && ball.length === current.length && current.effort === effort && current.line === line) return null;
  const command: T20Command = { ...base, actorId: `USER:${teamId}`, kind: "SET_BOWLING_PLAN", payload: bowlingPlanFields({ ...current, ...ball, line, effort }) };
  const sources = [...(out?.sources ?? []).filter((s) => s.field !== "length" || asked), ...(standing && !asked ? against : [])];
  if (sources.length) directiveProvenance.set(command, { teamId, by: "USER", plan: "BOWLING", sources });
  return command;
}

/**
 * The command that applies the player's standing orders for `teamId` before the next ball, or null when the plans
 * already match (or the side has no orders, or no ball is due). `skip` leaves a plan to a delegated computer captain.
 * The command is the player's own (actor USER:<team>), exactly as the plan controls would send it.
 */
export function proposeT20DirectiveCommand(
  session: Readonly<T20Session>,
  teamId: string,
  sheet: DirectiveSheet,
  journal: DirectiveJournal,
  skip: Readonly<{ batting: boolean; bowling: boolean }> = { batting: false, bowling: false },
): T20Command | null {
  if (session.setup.format !== "T20" || session.core.phase !== "READY" || (isEmptyDirectiveSheet(sheet) && !bowlingWithLengthsLeftOut(session, teamId))) return null;
  const ctx = t20DirectiveContext(session);
  const i = session.core.innings[session.core.activeInningsIndex]?.innings;
  if (!ctx || !i) return null;
  const applied = new Set(appliedDirectivesByCommand(journal).keys());
  const base = { commandId: `directive-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision };
  if (i.battingTeamId === teamId && !skip.batting && ctx.strikerId) {
    const out = compileT20BattingDirectives(ctx, sheet, handBattingBase(session, applied, ctx.strikerId));
    const current = session.core.battingPlans[ctx.strikerId];
    if ((current?.aggression ?? 2) !== out.aggression || (current?.intent ?? "NORMAL") !== out.intent) {
      const command: T20Command = { ...base, actorId: `USER:${teamId}`, kind: "SET_BATTING_PLAN", payload: { playerId: ctx.strikerId, aggression: out.aggression, intent: out.intent } };
      if (out.sources.length) directiveProvenance.set(command, { teamId, by: "USER", plan: "BATTING", sources: out.sources });
      return command;
    }
  }
  const current = session.core.bowlingPlan;
  if (journal.version === "LC_DIRECTIVE_JOURNAL_V5")
    return i.bowlingTeamId === teamId && current ? ballChoiceBowlingCommand(session, ctx, teamId, sheet, handBowlingBase(session, applied), skip.bowling, base) : null;
  if (i.bowlingTeamId === teamId && !skip.bowling && current) {
    const hand = handBowlingBase(session, applied);
    const out = compileT20BowlingDirectives(ctx, sheet, hand);
    // ADR 049: a line order sets the line too; without one the plan's line stands as it is.
    const line = out.line ?? current.line;
    if (current.length !== out.length || current.effort !== out.effort || current.line !== line) {
      // The plan's five fields only (bowlerId, line, length, variationId, effort): bowling-plan.ts.
      const command: T20Command = { ...base, actorId: `USER:${teamId}`, kind: "SET_BOWLING_PLAN",
        payload: bowlingPlanFields({ ...current, line, length: out.length, effort: out.effort }) };
      if (out.sources.length) directiveProvenance.set(command, { teamId, by: "USER", plan: "BOWLING", sources: out.sources });
      return command;
    }
  }
  return null;
}

/** One-day standing orders, stage 1: the public context of the ball about to be bowled, with ODI skills, or null. */
export function odiDirectiveContext(session: Readonly<ODISession>): ODIDirectiveContext | null {
  const i = session.core.innings[session.core.activeInningsIndex]?.innings;
  const battingTeam = session.setup.teams.find((t) => t.teamId === i?.battingTeamId);
  const bowlingTeam = session.setup.teams.find((t) => t.teamId === i?.bowlingTeamId);
  if (!i || !battingTeam || !bowlingTeam) return null;
  const skills = (id: string | null) => battingTeam.xi.find((p) => p.playerId === id)?.skills.ODI ?? null;
  const north = i.strikerEnd === "NORTH";
  const strikerId = north ? i.northBatterId : i.southBatterId;
  const partnerId = north ? i.southBatterId : i.northBatterId;
  return {
    inningsLegalBalls: i.legalBalls,
    strikerId,
    partnerId,
    strikerSkills: skills(strikerId),
    partnerSkills: skills(partnerId),
    bowlerId: i.bowlerId,
    oppositionBowlers: bowlingTeam.xi.map((p) => ({
      playerId: p.playerId, bowlingStyle: p.bowlingStyle ?? null, control: p.skills.ODI.control,
      movement: p.skills.ODI.movement, variation: p.skills.ODI.variation, stamina: p.skills.ODI.stamina,
    })),
    oppositionKeeperId: bowlingTeam.keeperId,
    ballLimit: odiBallLimit(session, i.index),
  };
}

/**
 * The one-day match's proposeT20DirectiveCommand: the player's batting orders for `teamId` as the ordinary
 * SET_BATTING_PLAN command before the next ball, or null when the striker's plan already matches. `skipBatting` leaves
 * a batting plan delegated to the computer captain alone.
 */
export function proposeODIDirectiveCommand(
  session: Readonly<ODISession>, teamId: string, sheet: ODIDirectiveSheet, journal: DirectiveJournal, skipBatting = false,
): ODICommand | null {
  if (skipBatting || session.core.phase !== "READY") return null;
  if (session.core.innings[session.core.activeInningsIndex]?.innings.battingTeamId !== teamId) return null;
  const ctx = odiDirectiveContext(session);
  if (!ctx?.strikerId) return null;
  const applied = new Set(appliedDirectivesByCommand(journal).keys());
  const out = compileODIBattingDirectives(ctx, sheet, handBattingBase(session, applied, ctx.strikerId));
  const current = session.core.battingPlans[ctx.strikerId];
  if ((current?.aggression ?? 2) === out.aggression && (current?.intent ?? "NORMAL") === out.intent) return null;
  const command: ODICommand = {
    commandId: `directive-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision,
    actorId: `USER:${teamId}`, kind: "SET_BATTING_PLAN", payload: { playerId: ctx.strikerId, aggression: out.aggression, intent: out.intent },
  };
  if (out.sources.length) directiveProvenance.set(command, { teamId, by: "USER", plan: "BATTING", sources: out.sources });
  return command;
}

/**
 * The directive explanation of one recorded ball: the APPLIED entries behind the striker's batting plan and the
 * bowler's plan in force when it was bowled. Read only; for the delivery inspector.
 */
export type BallDirectives = { batting: DirectiveProvenance | null; bowling: DirectiveProvenance | null;
  /** One-day matches: the rule version that worked the orders out. */
  compiler?: typeof ODI_DIRECTIVE_COMPILER_ID };
export function directivesForDelivery(session: Readonly<{ events: readonly unknown[] }>, journal: DirectiveJournal | null, sequence: number): BallDirectives | null {
  if (!journal) return null;
  const events = session.events as readonly (EventLike & { sequence: number })[];
  const index = events.findIndex((e) => e.sequence === sequence);
  const ball = events[index];
  if (!ball || ball.type !== "DELIVERY_RECORDED") return null;
  const delivery = (ball.payload as { event?: { strikerId?: string } }).event;
  const strikerId = delivery?.strikerId ?? null;
  const applied = appliedDirectivesByCommand(journal);
  let batting: DirectiveProvenance | null = null;
  let bowling: DirectiveProvenance | null = null;
  let battingDone = strikerId === null, bowlingDone = false;
  // ADR 051: a called ball is for one ball only. For the balls after it the length comes from the order before it, but the
  // line and effort set with it stay.
  let ballSince = false, calledPlan: DirectiveProvenance | "BY_HAND" | null = null;
  for (let n = index - 1; n >= 0 && !(battingDone && bowlingDone); n -= 1) {
    const e = events[n]!;
    if (!bowlingDone && e.type === "BOWLER_SELECTED") bowlingDone = true;
    if (e.type === "DELIVERY_RECORDED") ballSince = true;
    if (!bowlingDone && e.type === "BOWLING_PLAN_CHANGED") {
      const entry = applied.get(e.commandId);
      const found = entry && entry.plan === "BOWLING" ? { teamId: entry.teamId, by: entry.by, plan: entry.plan, sources: entry.sources } : null;
      if (journal.version === "LC_DIRECTIVE_JOURNAL_V5" && ballSince && isCalledBall((e.payload as { variationId: string }).variationId)) calledPlan ??= found ?? "BY_HAND";
      else { bowlingDone = true; bowling = found; }
    }
    if (!battingDone && e.type === "BATTING_PLAN_CHANGED" && (e.payload as { playerId?: string }).playerId === strikerId) {
      battingDone = true;
      const entry = applied.get(e.commandId);
      if (entry && entry.plan === "BATTING") batting = { teamId: entry.teamId, by: entry.by, plan: entry.plan, sources: entry.sources };
    }
  }
  if (calledPlan !== null) {
    const later = calledPlan === "BY_HAND" ? null : calledPlan, by = later ?? bowling;
    const sources = [...(later?.sources ?? []).filter((s) => s.field !== "length"), ...(bowling?.sources ?? []).filter((s) => s.field === "length")];
    bowling = by && sources.length ? { ...by, sources } : null;
  }
  return { batting, bowling, ...(journal.version === "LC_DIRECTIVE_JOURNAL_V3" ? { compiler: ODI_DIRECTIVE_COMPILER_ID } : {}) };
}
