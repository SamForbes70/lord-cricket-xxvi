/**
 * One-day standing orders, stage 1: the one-day directive compiler (docs/design/ONE_DAY_STANDING_ORDERS.md; owner item 227
 * of 24 December 2026). Batting orders only.
 *
 * It turns the orders in force into the batting plan the one-day engine already reads (aggression and intent), ball by
 * ball; the caller sends that as the ordinary SET_BATTING_PLAN command, so the engine never sees an order and a match
 * replays from its recorded commands. Pure and deterministic, from public facts only: no seed, random draw, hidden
 * rating or future action.
 *
 * It is written apart from the T20 compiler (directives.ts) so that neither can change the other by accident. They share
 * only what has no format in it: the ranking of the opposition's bowlers and the name of a tempo order.
 */
import type { DirectiveSource, ODIDirectiveSheet } from "@lcxxvi/contracts";
import { battingSkill } from "./batting-policy.js";
import { directiveTempoName, resolveDirectiveBowlers, type BattingPlanValues, type CompiledBatting, type T20DirectiveContext } from "./directives.js";

/** The rule version, named in the "Why?" dialog. Not stored in any file. */
export const ODI_DIRECTIVE_COMPILER_ID = "LC_ODI_DIRECTIVE_COMPILER_V1" as const;
export const ODI_INNINGS_BALLS = 300;
/** The three parts of a one-day innings that a tempo order names, as its journal and the screen word them. */
export const ODI_DIRECTIVE_PHASE_NAMES = ["overs 1 to 10", "overs 11 to 40", "overs 41 to 50"] as const;

/** What the one-day compiler may read about the ball about to be bowled: public facts only, with ODI skills. */
export type ODIDirectiveContext = Readonly<Pick<T20DirectiveContext,
  "strikerId" | "partnerId" | "strikerSkills" | "partnerSkills" | "bowlerId" | "oppositionBowlers" | "oppositionKeeperId"> & {
  /** Legal balls already bowled in the innings (0 to 299). */
  inningsLegalBalls: number;
  /** Legal balls the innings has: 300, unless a moment took overs from it (ADR 052). The orders' phases stay as they are named. */
  ballLimit?: number;
}>;

/** 0: overs 1 to 10, 1: overs 11 to 40, 2: overs 41 to 50 (the one-day fielding phases). */
export function odiDirectivePhase(inningsLegalBalls: number): 0 | 1 | 2 {
  return inningsLegalBalls < 60 ? 0 : inningsLegalBalls < 240 ? 1 : 2;
}
const clamp = (n: number) => Math.max(0, Math.min(4, n)) as BattingPlanValues["aggression"];

/**
 * The striker's plan under a side's orders. `base` is the plan the side would otherwise play (set by hand).
 *
 * Aggression: the striker's tempo level for the phase replaces the base, whatever the chase asks (owner item 227: a set
 * tempo stands until the last over); then the target order adds its boost against the targeted bowler, or the see-off
 * order takes its drop off against that bowler (clamped to 0 to 4).
 * Intent: the striker's own ROTATE or PROTECT; a FARM batter on strike plays NORMAL; a weaker partner of a FARM batter
 * plays ROTATE.
 * In the last over (six legal balls or fewer left) every order steps aside and the base stands.
 */
export function compileODIBattingDirectives(ctx: ODIDirectiveContext, sheet: ODIDirectiveSheet, base: BattingPlanValues): CompiledBatting {
  const sources: DirectiveSource[] = [];
  const { strikerId, partnerId, bowlerId } = ctx;
  if (strikerId === null || (ctx.ballLimit ?? ODI_INNINGS_BALLS) - ctx.inningsLegalBalls <= 6) return { ...base, sources };
  let { aggression, intent } = base;
  const setAggression = (directive: "TEMPO" | "TARGET" | "SEE_OFF", value: number, subjectId: string, note: string) => {
    const next = clamp(value);
    if (next === aggression) return;
    sources.push({ directive, field: "aggression", value: next, base: aggression, subjectId, note });
    aggression = next;
  };
  const setIntent = (directive: "STRIKE" | "FARM", next: BattingPlanValues["intent"], subjectId: string, note: string) => {
    if (next === intent) return;
    sources.push({ directive, field: "intent", value: next, base: intent, subjectId, note });
    intent = next;
  };

  const order = sheet.batters[strikerId];
  const phase = odiDirectivePhase(ctx.inningsLegalBalls);
  const level = order?.tempo?.levels[phase] ?? null;
  if (order && level !== null) {
    setAggression("TEMPO", level, strikerId, `${directiveTempoName(order)}: aggression ${level} in ${ODI_DIRECTIVE_PHASE_NAMES[phase]}`);
  }
  const { targetId, seeOffId } = resolveDirectiveBowlers(ctx, sheet);
  if (bowlerId !== null && sheet.target && targetId === bowlerId) {
    const { boost, bowler } = sheet.target;
    setAggression("TARGET", aggression + boost, bowlerId, `${bowler === "FIFTH_BOWLER" ? "Target their fifth bowler" : "Target this bowler"}: +${boost}`);
  } else if (bowlerId !== null && sheet.seeOff && seeOffId === bowlerId) {
    const { drop, bowler } = sheet.seeOff;
    setAggression("SEE_OFF", aggression - drop, bowlerId, `${bowler === "STRONGEST_BOWLER" ? "See off their strongest bowler" : "See off this bowler"}: -${drop}`);
  }

  if (order?.strike === "ROTATE") setIntent("STRIKE", "ROTATE", strikerId, "Rotate the strike");
  else if (order?.strike === "PROTECT") setIntent("STRIKE", "PROTECT", strikerId, "Protect the wicket");
  else if (order?.strike === "FARM") setIntent("FARM", "NORMAL", strikerId, "Farm the strike: this batter keeps it and plays normally");
  else if (partnerId !== null && sheet.batters[partnerId]?.strike === "FARM" && ctx.strikerSkills && ctx.partnerSkills &&
    battingSkill(ctx.strikerSkills) < battingSkill(ctx.partnerSkills)) {
    setIntent("FARM", "ROTATE", partnerId, "Farm the strike for the partner: look for the single");
  }
  return { aggression, intent, sources };
}
