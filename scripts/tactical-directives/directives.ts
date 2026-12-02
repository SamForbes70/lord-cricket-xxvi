/**
 * P1 item 3 (granular tactical directives), measurement stage: a research directive compiler.
 *
 * RESEARCH ONLY. Nothing in the game imports this file. The engine, generator, model registry, probability packs,
 * random stream, DELIVERY_DRAW_REGISTRY, captains, defaults and persisted formats are unchanged.
 *
 * A directive is a standing order ("attack their weakest bowler", "bowl the off-stump channel", "yorkers at the death").
 * This file compiles one into the inputs the engine already reads (a batter's aggression and intent, the bowler's line,
 * length and effort), ball by ball, from public information only: the bowling skills of the opposition XI, the bowler
 * of the current over, the phase and the bowler's style. It never reads a seed, a random draw or hidden state, so the
 * same directive set is open to a human and a computer captain (docs/design/TACTICAL_DIRECTIVES.md).
 *
 * Pure and deterministic.
 */
import { t20BowlerSkill, t20BowlerStyleOf, type T20BowlerStyle } from "@lcxxvi/ai";

export const TD_RESEARCH_VERSION = "LC_TACTICAL_DIRECTIVES_RESEARCH_V1" as const;

export type Aggression = 0 | 1 | 2 | 3 | 4;
export type Line = "OFF" | "STUMPS" | "LEG";
export type Length = "YORKER" | "FULL" | "GOOD" | "SHORT";
export type Effort = "CONSERVE" | "NORMAL" | "MAXIMUM";

/** Public bowling facts about one opposition player (the same facts the captain's public view carries). */
export type PublicBowler = Readonly<{
  playerId: string;
  bowlingStyle: string | null;
  control: number;
  movement: number;
  variation: number;
  stamina: number;
}>;

/** Batting directive: attack one named bowler and, optionally, see another one off. */
export type BattingDirective = Readonly<{
  /** Who to attack: the opposition's fifth bowler, the weakest of its five most skilled bowlers by public skill (the
   * five a side needs to bowl its 20 overs; a sixth, weaker bowler often bowls little or nothing). */
  target: "FIFTH_BOWLER" | null;
  /** Aggression levels added against the target (1 in every prototype arm). */
  boost: 0 | 1 | 2;
  /** Who to see off: the strongest opposition bowler by public skill. */
  seeOff: "STRONGEST" | null;
  /** Aggression levels taken off against the bowler being seen off. */
  drop: 0 | 1 | 2;
}>;

/** Bowling directive: a line for the whole innings and a death-overs length rule for pace bowlers. */
export type BowlingDirective = Readonly<{
  /** The line for every ball; null keeps the engine's line for the over (STUMPS, which no captain changes). */
  line: Line | null;
  /** Overs 16 to 20, pace bowlers only: every ball a yorker (ALL), never a yorker (NONE, the yorker balls of the
   * captain's plan bowled at a hard good length), or the captain's own mix (null). */
  deathYorkers: "ALL" | "NONE" | null;
}>;

export type DirectiveSheet = Readonly<{ batting: BattingDirective | null; bowling: BowlingDirective | null }>;
export const NO_DIRECTIVES: DirectiveSheet = Object.freeze({ batting: null, bowling: null });

const clampAggression = (n: number): Aggression => Math.max(0, Math.min(4, n)) as Aggression;

/**
 * The opposition's bowling-capable players (style set, not the keeper) ranked from weakest to strongest by the
 * captain's own public skill measure (t20BowlerSkill: 2 control + 2 movement + variation + stamina / 2), ties by
 * playerId. Fixed for the innings: it reads skills, not fatigue or figures.
 */
export function rankOppositionBowlers(xi: readonly PublicBowler[], keeperId: string): string[] {
  return xi
    .filter((p) => p.bowlingStyle !== null && p.playerId !== keeperId)
    .map((p) => ({ id: p.playerId, skill: t20BowlerSkill(p) }))
    .sort((a, b) => a.skill - b.skill || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((p) => p.id);
}

/** The named bowlers a batting directive refers to, resolved once per innings from public skills. */
export type ResolvedBattingTargets = Readonly<{ targetId: string | null; seeOffId: string | null }>;
export function fifthBowler(ranked: readonly string[]): string | null {
  return ranked.length >= 5 ? ranked[ranked.length - 5]! : ranked[0] ?? null;
}
export function resolveBattingTargets(directive: BattingDirective, ranked: readonly string[]): ResolvedBattingTargets {
  const targetId = directive.target === "FIFTH_BOWLER" ? fifthBowler(ranked) : null;
  const strongest = ranked[ranked.length - 1] ?? null;
  const seeOffId = directive.seeOff === "STRONGEST" && strongest !== targetId ? strongest : null;
  return { targetId, seeOffId };
}

/**
 * The striker's aggression under a batting directive: the captain's level, plus `boost` against the target and minus
 * `drop` against the bowler being seen off, clamped to 0 to 4. In the last over (six legal balls or fewer left) the
 * directive steps aside and the captain's level stands, as everyone swings then.
 */
export function directedAggression(
  captainLevel: Aggression,
  bowlerId: string | null,
  directive: BattingDirective,
  targets: ResolvedBattingTargets,
  ballsLeft: number,
): Aggression {
  if (ballsLeft <= 6 || bowlerId === null) return captainLevel;
  if (targets.targetId !== null && bowlerId === targets.targetId) return clampAggression(captainLevel + directive.boost);
  if (targets.seeOffId !== null && bowlerId === targets.seeOffId) return clampAggression(captainLevel - directive.drop);
  return captainLevel;
}

/**
 * The bowling plan for one ball under a bowling directive. `captain` is the captain's length and effort for the ball;
 * `engineLine` the line the engine holds for the over. Overs 16 to 20 are legal balls 90 and on.
 */
export function directedBowlingPlan(
  captain: Readonly<{ length: Length; effort: Effort }>,
  engineLine: Line,
  inningsLegalBalls: number,
  style: T20BowlerStyle | null,
  directive: BowlingDirective,
): { line: Line; length: Length; effort: Effort } {
  const line = directive.line ?? engineLine;
  const death = inningsLegalBalls >= 90;
  const pace = style !== "SPIN";
  let length = captain.length;
  if (death && pace && directive.deathYorkers === "ALL") length = "YORKER";
  if (death && pace && directive.deathYorkers === "NONE" && length === "YORKER") length = "GOOD";
  return { line, length, effort: captain.effort };
}

/** Pace or spin from a public bowling style (re-exported so the harness and the tests share one rule). */
export const styleOf = t20BowlerStyleOf;
