/**
 * P1 item 3, stage 1: the tactical directive compiler (docs/design/TACTICAL_DIRECTIVES.md, sections 2, 3a and 6;
 * owner decisions C1, C5 and C6 of 2 December 2026).
 *
 * A directive is a standing order. This module turns the orders in force into the plan values the engine already reads
 * (a batter's aggression and intent, the bowler's length and effort), ball by ball. The caller sends them as the
 * ordinary SET_BATTING_PLAN and SET_BOWLING_PLAN commands, so the engine never sees a directive and a match replays from
 * its recorded commands.
 *
 * Pure and deterministic. It reads only public facts (DirectiveContext): the phase and score, who is at the crease and
 * their public batting skills, the bowler of the over and their style, the opposition's public bowling skills, and how
 * many short balls the bowler has already bowled this over (from the recorded plan and deliveries). No seed, random
 * draw, hidden rating or future action. The computer captain V7 chooses from the same directive set through the same
 * functions.
 *
 * Stage 1 (owner decisions): tempo by phase and roles, rotate and farm the strike, target and see off a bowler, a
 * spell (effort) plan and a short-ball quota capped at one an over (C5: the cap lives here, not in the rules). No field
 * directive (stage 2), T20 only (C6).
 *
 * ADR 049 (owner decision 4 of 4 December 2026): two side-level bowling orders for calibrated-t20-04 matches, the
 * off-stump line and death yorkers (ALL or NONE), compiled after the spell and short-ball orders. The leg line is not
 * offered (A7). The computer captain V7 does not use them.
 */
import {
  DIRECTIVE_TEMPO_ROLES,
  EMPTY_DIRECTIVE_SHEET,
  T20_SHORT_BALLS_PER_OVER_LIMIT,
  type BatterDirective,
  type BowlerDirective,
  type DirectiveSheet,
  type DirectiveSource,
} from "@lcxxvi/contracts";
import { battingSkill, TAIL_BELOW, type BatterSkills, type BattingIntent } from "./batting-policy.js";
import {
  adviseT20Captain,
  t20BowlerSkill,
  type T20BowlerStyle,
  type T20BowlingEffort,
  type T20BowlingLength,
  type T20TacticalAdvice,
  type T20TacticalPublicView,
} from "./t20-captain.js";

export const T20_DIRECTIVE_COMPILER_ID = "LC_T20_DIRECTIVE_COMPILER_V1" as const;
export const T20_TACTICAL_CAPTAIN_V7_ID = "LC_T20_TACTICAL_CAPTAIN_V7" as const;

type Aggression = 0 | 1 | 2 | 3 | 4;
/** Public bowling facts about one opposition player, as the captain's public view carries them. */
export type DirectivePublicBowler = Readonly<{
  playerId: string;
  bowlingStyle: string | null;
  control: number;
  movement: number;
  variation: number;
  stamina: number;
}>;

/** Everything the compiler may read about the ball about to be bowled. Public facts only. */
export type T20DirectiveContext = Readonly<{
  /** Legal balls already bowled in the innings (0 to 119). */
  inningsLegalBalls: number;
  inningsRuns: number;
  wicketsLost: number;
  targetToWin: number | null;
  strikerId: string | null;
  /** The striker's place in the batting side's named eleven (0 opens), public team-sheet order; null if unknown. */
  strikerOrder: number | null;
  partnerId: string | null;
  strikerSkills: BatterSkills | null;
  partnerSkills: BatterSkills | null;
  bowlerId: string | null;
  bowlerStyle: T20BowlerStyle | null;
  /** The bowling side's eleven (public bowling skills) and its keeper, to resolve "their fifth bowler". */
  oppositionBowlers: readonly DirectivePublicBowler[];
  oppositionKeeperId: string;
  /** Short balls (intended length SHORT) the current bowler has bowled in this over, wides and no-balls included. */
  shortBallsThisOver: number;
}>;

export type BattingPlanValues = Readonly<{ aggression: Aggression; intent: BattingIntent }>;
/** The bowling line (the plan's own: stumps unless set by hand). */
export type T20BowlingLine = "OFF" | "STUMPS" | "LEG";
/** `line` is the side's own line for the ball, when the caller knows it (ADR 049); absent for a computer side's advice. */
export type BowlingPlanValues = Readonly<{ length: T20BowlingLength; effort: T20BowlingEffort; line?: T20BowlingLine }>;
export type CompiledBatting = BattingPlanValues & { sources: DirectiveSource[] };
/** `line`: the line the orders want, or null when no line order applies (the plan's line then stands as it is). */
export type CompiledBowling = Readonly<{ length: T20BowlingLength; effort: T20BowlingEffort; line: T20BowlingLine | null }> & { sources: DirectiveSource[] };

/** 0: overs 1 to 6, 1: overs 7 to 15, 2: overs 16 to 20 (the captain's phases). */
export function directivePhase(inningsLegalBalls: number): 0 | 1 | 2 {
  return inningsLegalBalls < 36 ? 0 : inningsLegalBalls < 90 ? 1 : 2;
}
const PHASE_NAMES = ["overs 1 to 6", "overs 7 to 15", "overs 16 to 20"] as const;
const clampAggression = (n: number): Aggression => Math.max(0, Math.min(4, n)) as Aggression;

/**
 * The opposition's bowling-capable players (style set, not the keeper), weakest to strongest by the captain's public
 * skill measure (t20BowlerSkill), ties by playerId. Fixed for the match: skills, not fatigue or figures.
 */
export function rankDirectiveBowlers(xi: readonly DirectivePublicBowler[], keeperId: string): string[] {
  return xi
    .filter((p) => p.bowlingStyle !== null && p.playerId !== keeperId)
    .map((p) => ({ id: p.playerId, skill: t20BowlerSkill(p) }))
    .sort((a, b) => a.skill - b.skill || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((p) => p.id);
}
/** The fifth bowler: the weakest of the five most skilled (the five a side needs for its 20 overs). */
export function directiveFifthBowler(ranked: readonly string[]): string | null {
  return ranked.length >= 5 ? ranked[ranked.length - 5]! : ranked[0] ?? null;
}

/** The bowlers a sheet's target and see-off orders name, resolved from public skills. */
export function resolveDirectiveBowlers(ctx: Pick<T20DirectiveContext, "oppositionBowlers" | "oppositionKeeperId">, sheet: Pick<DirectiveSheet, "target" | "seeOff">): { targetId: string | null; seeOffId: string | null } {
  const ranked = sheet.target?.bowler === "FIFTH_BOWLER" || sheet.seeOff?.bowler === "STRONGEST_BOWLER"
    ? rankDirectiveBowlers(ctx.oppositionBowlers, ctx.oppositionKeeperId) : [];
  const targetId = sheet.target ? (sheet.target.bowler === "FIFTH_BOWLER" ? directiveFifthBowler(ranked) : sheet.target.playerId ?? null) : null;
  const seeOff = sheet.seeOff ? (sheet.seeOff.bowler === "STRONGEST_BOWLER" ? ranked.at(-1) ?? null : sheet.seeOff.playerId ?? null) : null;
  return { targetId, seeOffId: seeOff !== null && seeOff !== targetId ? seeOff : null };
}

/** The tempo order's name, in either format. */
export function directiveTempoName(order: BatterDirective): string {
  const role = order.tempo?.role;
  return role === "ANCHOR" ? "Anchor" : role === "FLOATER" ? "Floater" : role === "FINISHER" ? "Finisher" : "custom tempo";
}

/**
 * The striker's plan under a side's orders. `base` is the plan the side would otherwise play: the captain's advice for
 * a computer side, the plan last set by hand for the player's side.
 *
 * Aggression: the striker's tempo level for the phase replaces the base; then the target order adds its boost against
 * the targeted bowler, or the see-off order takes its drop off against that bowler (clamped to 0 to 4).
 * Intent: the striker's own strike order (ROTATE or PROTECT); otherwise, when the partner has FARM and the striker is
 * the weaker batter by public batting skill, ROTATE to give the partner the strike; a FARM batter on strike plays NORMAL.
 * In the last over (six legal balls or fewer left) every batting order steps aside and the base plan stands, as
 * everyone swings then.
 */
export function compileT20BattingDirectives(ctx: T20DirectiveContext, sheet: DirectiveSheet, base: BattingPlanValues): CompiledBatting {
  const sources: DirectiveSource[] = [];
  const ballsLeft = 120 - ctx.inningsLegalBalls;
  if (ballsLeft <= 6 || ctx.strikerId === null) return { ...base, sources };
  const phase = directivePhase(ctx.inningsLegalBalls);
  const order = sheet.batters[ctx.strikerId];
  let aggression: Aggression = base.aggression;
  const level = order?.tempo?.levels[phase];
  if (order?.tempo && level !== null && level !== undefined && level !== aggression) {
    sources.push({ directive: "TEMPO", field: "aggression", value: level, base: aggression, subjectId: ctx.strikerId,
      note: `${directiveTempoName(order)}: aggression ${level} in ${PHASE_NAMES[phase]}` });
    aggression = level as Aggression;
  }
  const { targetId, seeOffId } = resolveDirectiveBowlers(ctx, sheet);
  if (ctx.bowlerId !== null && targetId === ctx.bowlerId && sheet.target) {
    const next = clampAggression(aggression + sheet.target.boost);
    if (next !== aggression) {
      sources.push({ directive: "TARGET", field: "aggression", value: next, base: aggression, subjectId: targetId,
        note: sheet.target.bowler === "FIFTH_BOWLER" ? `Target their fifth bowler: +${sheet.target.boost}` : `Target this bowler: +${sheet.target.boost}` });
      aggression = next;
    }
  } else if (ctx.bowlerId !== null && seeOffId === ctx.bowlerId && sheet.seeOff) {
    const next = clampAggression(aggression - sheet.seeOff.drop);
    if (next !== aggression) {
      sources.push({ directive: "SEE_OFF", field: "aggression", value: next, base: aggression, subjectId: seeOffId,
        note: sheet.seeOff.bowler === "STRONGEST_BOWLER" ? `See off their strongest bowler: -${sheet.seeOff.drop}` : `See off this bowler: -${sheet.seeOff.drop}` });
      aggression = next;
    }
  }
  let intent: BattingIntent = base.intent;
  const partnerOrder = ctx.partnerId !== null ? sheet.batters[ctx.partnerId] : undefined;
  if (order?.strike === "ROTATE" || order?.strike === "PROTECT") {
    if (order.strike !== intent) {
      sources.push({ directive: "STRIKE", field: "intent", value: order.strike, base: intent, subjectId: ctx.strikerId,
        note: order.strike === "ROTATE" ? "Rotate the strike" : "Protect the wicket" });
      intent = order.strike;
    }
  } else if (order?.strike === "FARM") {
    if (intent !== "NORMAL") {
      sources.push({ directive: "FARM", field: "intent", value: "NORMAL", base: intent, subjectId: ctx.strikerId, note: "Farm the strike: this batter keeps it and plays normally" });
      intent = "NORMAL";
    }
  } else if (partnerOrder?.strike === "FARM" && ctx.strikerSkills && ctx.partnerSkills && battingSkill(ctx.strikerSkills) < battingSkill(ctx.partnerSkills)) {
    if (intent !== "ROTATE") {
      sources.push({ directive: "FARM", field: "intent", value: "ROTATE", base: intent, subjectId: ctx.partnerId, note: "Farm the strike for the partner: look for the single" });
      intent = "ROTATE";
    }
  }
  return { aggression, intent, sources };
}

/**
 * The bowler's plan under a side's orders. `base` as for batting.
 *
 * Effort: the bowler's spell plan for the phase replaces the base.
 * Length: with a short-ball quota, the bowler bowls SHORT on the chosen ball of the over while the over's short balls
 * are under the quota (capped at T20_SHORT_BALLS_PER_OVER_LIMIT), and no other short ball (a base SHORT becomes GOOD).
 * Without a quota, a base SHORT becomes GOOD once the over's limit is reached: the one-bouncer-an-over playing condition,
 * enforced by this compiler only (owner decision C5), for every plan it compiles.
 */
export function compileT20BowlingDirectives(ctx: T20DirectiveContext, sheet: DirectiveSheet, base: BowlingPlanValues): CompiledBowling {
  const sources: DirectiveSource[] = [];
  if (ctx.bowlerId === null) return { length: base.length, effort: base.effort, line: null, sources };
  const phase = directivePhase(ctx.inningsLegalBalls);
  const order: BowlerDirective | undefined = sheet.bowlers[ctx.bowlerId];
  let effort = base.effort;
  const spell = order?.spell?.[phase];
  if (spell !== null && spell !== undefined && spell !== effort) {
    sources.push({ directive: "SPELL", field: "effort", value: spell, base: effort, subjectId: ctx.bowlerId, note: `Spell plan: ${spell.toLowerCase()} effort in ${PHASE_NAMES[phase]}` });
    effort = spell;
  }
  let length = base.length;
  const ballOfOver = ctx.inningsLegalBalls % 6;
  const limit = T20_SHORT_BALLS_PER_OVER_LIMIT;
  if (order?.shortBalls) {
    const allowed = Math.min(order.shortBalls.perOver, limit);
    const want = allowed > 0 && ballOfOver === order.shortBalls.ball - 1 && ctx.shortBallsThisOver < allowed;
    if (want && length !== "SHORT") {
      sources.push({ directive: "SHORT_BALL_QUOTA", field: "length", value: "SHORT", base: length, subjectId: ctx.bowlerId,
        note: `Short-ball quota: ball ${order.shortBalls.ball} of the over` });
      length = "SHORT";
    } else if (!want && length === "SHORT") {
      sources.push({ directive: "SHORT_BALL_QUOTA", field: "length", value: "GOOD", base: length, subjectId: ctx.bowlerId,
        note: allowed === 0 ? "Short-ball quota: no short balls" : `Short-ball quota: the short ball is kept for ball ${order.shortBalls.ball}` });
      length = "GOOD";
    }
  } else if (length === "SHORT" && ctx.shortBallsThisOver >= limit) {
    sources.push({ directive: "SHORT_BALL_LIMIT", field: "length", value: "GOOD", base: length, subjectId: ctx.bowlerId, note: "One short ball an over: this over's short ball has been bowled" });
    length = "GOOD";
  }
  // ADR 049: death yorkers, overs 16 to 20, pace bowlers only (a bowler with no public style counts as pace, as in the
  // round 4 measurement). ALL makes every ball a yorker, so it also stands over a short-ball quota; NONE bowls the
  // plan's yorkers at a good length.
  if (sheet.deathYorkers && phase === 2 && ctx.bowlerStyle !== "SPIN") {
    const want = sheet.deathYorkers === "ALL" ? "YORKER" : length === "YORKER" ? "GOOD" : length;
    if (want !== length) {
      sources.push({ directive: "DEATH_YORKERS", field: "length", value: want, base: length, subjectId: ctx.bowlerId,
        note: sheet.deathYorkers === "ALL" ? "Yorkers at the death: every ball a yorker" : "No yorkers at the death: bowled at a good length" });
      length = want;
    }
  }
  // ADR 049: the off-stump line, every ball.
  let line: T20BowlingLine | null = null;
  if (sheet.line) {
    line = sheet.line;
    const from = base.line ?? "STUMPS";
    if (from !== line) sources.push({ directive: "LINE", field: "line", value: line, base: from, subjectId: ctx.bowlerId, note: "Bowl the off-stump line" });
  }
  return { length, effort, line, sources };
}

/** A sheet with `override`'s orders in place of `base`'s, order by order (used to measure a directive against V7). */
export function mergeDirectiveSheets(base: DirectiveSheet, override: DirectiveSheet): DirectiveSheet {
  const line = override.line ?? base.line, deathYorkers = override.deathYorkers ?? base.deathYorkers;
  return {
    batters: { ...base.batters, ...override.batters },
    target: override.target ?? base.target,
    seeOff: override.seeOff ?? base.seeOff,
    bowlers: { ...base.bowlers, ...override.bowlers },
    // ADR 049: present only when one side has them, so a V1 sheet merges to a V1 sheet.
    ...(line !== undefined ? { line } : {}),
    ...(deathYorkers !== undefined ? { deathYorkers } : {}),
  };
}

/** V7: batters at these places in the named eleven (5 to 7) are its Finishers (2, 3, 4 by phase). */
export const V7_FINISHER_ORDER = [4, 5, 6] as const;
/** V7: a batter whose public timing and power add up to this or more is a power hitter (a Finisher at the death). */
export const V7_POWER_HITTER_AT_LEAST = 150;
/** V7 targets the fifth bowler in a chase when the required rate is at least this. */
export const V7_TARGET_REQUIRED_RATE = 9;

/**
 * LC_T20_TACTICAL_CAPTAIN_V7's own standing orders for the ball about to be bowled, from public facts only. Captain
 * V6's choices stay the base; V7 adds, through the same directive set and compiler a player uses:
 *
 * - tempo: batters 5 to 7 of the named eleven are Finishers (aggression 2, 3, 4 by phase). Added after the first
 *   1,000-match round, in which that order beat V7's first rules at 95% (docs/design/TACTICAL_DIRECTIVES.md, 9c). Any
 *   other power hitter (public timing plus power at least V7_POWER_HITTER_AT_LEAST) on strike while setting a total with
 *   three or more wickets in hand plays aggression 4 in overs 16 to 20 (a custom tempo, null in the other phases);
 * - target: in a chase needing V7_TARGET_REQUIRED_RATE an over or more, every batter attacks the opposition's fifth
 *   bowler at +1 (measured as a fair trade, section 4 of the design);
 * - short-ball quota: in overs 16 to 20 a pace bowler bowls one short ball an over, on ball 4 (V5's death plan already
 *   does; the quota adds the one-an-over cap after a wide or no-ball).
 *
 * Cricket judgement written before measuring, not fitted. The bouncer cap applies to every plan V7 sends.
 */
export function chooseT20CaptainV7Sheet(view: Readonly<T20TacticalPublicView>, ctx: T20DirectiveContext): DirectiveSheet {
  const batters: Record<string, BatterDirective> = {};
  const bowlers: Record<string, BowlerDirective> = {};
  const inHand = 10 - view.wicketsLost;
  const striker = ctx.strikerSkills;
  if (ctx.strikerId !== null && ctx.strikerOrder !== null && (V7_FINISHER_ORDER as readonly number[]).includes(ctx.strikerOrder)) {
    batters[ctx.strikerId] = { tempo: { role: "FINISHER", levels: [2, 3, 4] } };
  } else if (view.targetToWin === null && inHand >= 3 && ctx.strikerId !== null && striker && striker.timing + striker.power >= V7_POWER_HITTER_AT_LEAST && battingSkill(striker) >= TAIL_BELOW) {
    batters[ctx.strikerId] = { tempo: { role: "CUSTOM", levels: [null, null, 4] } };
  }
  const ballsLeft = Math.max(1, 120 - view.inningsLegalBalls);
  const rate = view.targetToWin === null ? 0 : Math.max(0, view.targetToWin - view.inningsRuns) * 6 / ballsLeft;
  const target = view.targetToWin !== null && rate >= V7_TARGET_REQUIRED_RATE ? { bowler: "FIFTH_BOWLER" as const, boost: 1 } : null;
  if (directivePhase(view.inningsLegalBalls) === 2 && ctx.bowlerId !== null && ctx.bowlerStyle !== "SPIN") {
    bowlers[ctx.bowlerId] = { shortBalls: { perOver: 1, ball: 4 } };
  }
  if (Object.keys(batters).length === 0 && Object.keys(bowlers).length === 0 && target === null) return EMPTY_DIRECTIVE_SHEET;
  return { batters, target, seeOff: null, bowlers };
}

export type T20CaptainV7Result = Readonly<{
  advice: T20TacticalAdvice;
  sheet: DirectiveSheet;
  batting: DirectiveSource[];
  bowling: DirectiveSource[];
}>;

/**
 * V7's plans from a base advice (V6's, or V6's after a caller's temperament rules): V7's own sheet, with any `extra`
 * orders in place of V7's own (a measurement arm), compiled through the directive compiler.
 */
export function compileT20CaptainV7(
  view: Readonly<T20TacticalPublicView>,
  ctx: T20DirectiveContext,
  base: T20TacticalAdvice,
  extra: DirectiveSheet | null = null,
): T20CaptainV7Result {
  const own = chooseT20CaptainV7Sheet(view, ctx);
  const sheet = extra ? mergeDirectiveSheets(own, extra) : own;
  const batting = compileT20BattingDirectives(ctx, sheet, { aggression: base.aggression, intent: base.battingIntent });
  const bowling = compileT20BowlingDirectives(ctx, sheet, { length: base.bowlingLength, effort: base.bowlingEffort });
  return {
    advice: { ...base, policyId: T20_TACTICAL_CAPTAIN_V7_ID, aggression: batting.aggression, battingIntent: batting.intent, bowlingLength: bowling.length, bowlingEffort: bowling.effort },
    sheet,
    batting: batting.sources,
    bowling: bowling.sources,
  };
}

/** LC_T20_TACTICAL_CAPTAIN_V7: V6 (adviseT20Captain), then V7's standing orders through the directive compiler. */
export function adviseT20CaptainV7(view: Readonly<T20TacticalPublicView>, ctx: T20DirectiveContext, extra: DirectiveSheet | null = null): T20CaptainV7Result {
  return compileT20CaptainV7(view, ctx, adviseT20Captain(view), extra);
}

export const T20_TACTICAL_CAPTAIN_V8_ID = "LC_T20_TACTICAL_CAPTAIN_V8" as const;
/** V8's two registered candidates (docs/pavilion/step12/OPPONENT_CHASE_V8.md): in a chase, B leaves V7's batting orders out. */
export type T20CaptainV8Candidate = "A" | "B";

/** V8's plans from a base advice (adviseT20CaptainV8Base's, or that after a caller's temperament rules): V7's standing orders. */
export function compileT20CaptainV8(
  view: Readonly<T20TacticalPublicView>,
  ctx: T20DirectiveContext,
  base: T20TacticalAdvice,
  candidate: T20CaptainV8Candidate,
): T20CaptainV7Result {
  const own = chooseT20CaptainV7Sheet(view, ctx);
  const sheet = candidate === "B" && view.targetToWin !== null ? { ...own, batters: {}, target: null } : own;
  const batting = compileT20BattingDirectives(ctx, sheet, { aggression: base.aggression, intent: base.battingIntent });
  const bowling = compileT20BowlingDirectives(ctx, sheet, { length: base.bowlingLength, effort: base.bowlingEffort });
  return {
    advice: { ...base, policyId: T20_TACTICAL_CAPTAIN_V8_ID, aggression: batting.aggression, battingIntent: batting.intent, bowlingLength: bowling.length, bowlingEffort: bowling.effort },
    sheet,
    batting: batting.sources,
    bowling: bowling.sources,
  };
}

/** The named role presets, for display. */
export const DIRECTIVE_ROLE_LEVELS = DIRECTIVE_TEMPO_ROLES;
