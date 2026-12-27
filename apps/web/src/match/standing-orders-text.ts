/**
 * Words for standing orders (P1 item 3, stage 1; docs/design/TACTICAL_DIRECTIVES.md). Display only.
 */
import { DIRECTIVE_TEMPO_ROLES, type DirectiveSheet, type DirectiveSource } from "@lcxxvi/contracts";

export const PHASE_SHORT = ["Overs 1 to 6", "Overs 7 to 15", "Overs 16 to 20"] as const;
/** One-day standing orders: the three one-day fielding phases. */
export const ODI_PHASE_SHORT = ["Overs 1 to 10", "Overs 11 to 40", "Overs 41 to 50"] as const;
const FIELD_LABELS: Record<DirectiveSource["field"], string> = { aggression: "Aggression", intent: "Intent", length: "Length", effort: "Effort", line: "Line" };
const VALUE_LABELS: Record<string, string> = {
  NORMAL: "normal", ROTATE: "rotate", PROTECT: "protect", SHORT: "short", GOOD: "good length", FULL: "full", YORKER: "yorker",
  CONSERVE: "conserve", MAXIMUM: "maximum", OFF: "off stump", STUMPS: "stumps", LEG: "leg stump",
  NO_YORKERS: "anything but a yorker", NO_SHORT_BALLS: "anything but short", ANY: "any",
};
const valueLabel = (v: string | number) => typeof v === "number" ? String(v) : VALUE_LABELS[v] ?? v.toLowerCase();

export const DIRECTIVE_NAMES: Record<DirectiveSource["directive"], string> = {
  TEMPO: "Tempo", STRIKE: "Strike", FARM: "Farm the strike", TARGET: "Target a bowler", SEE_OFF: "See a bowler off",
  SPELL: "Spell plan", SHORT_BALL_QUOTA: "Short-ball quota", SHORT_BALL_LIMIT: "One short ball an over",
  LINE: "Bowling line", DEATH_YORKERS: "Death yorkers",
};

/** "Aggression 3 (would have been 2): Target their fifth bowler: +1 (Name)". */
export function directiveSourceText(source: DirectiveSource, nameOf: (id: string) => string): string {
  const subject = source.subjectId ? ` (${nameOf(source.subjectId)})` : "";
  return `${FIELD_LABELS[source.field]} ${valueLabel(source.value)} (would have been ${valueLabel(source.base)}): ${source.note}${subject}`;
}

const ROLE_LABELS = { ANCHOR: "Anchor", FLOATER: "Floater", FINISHER: "Finisher", CUSTOM: "Custom tempo" } as const;
const STRIKE_LABELS = { ROTATE: "rotate the strike", PROTECT: "protect the wicket", FARM: "farm the strike" } as const;
const levels = (values: readonly (number | string | null)[]) => values.map((v) => (v === null ? "own plan" : valueLabel(v))).join(", ");

/** One line per order in a sheet, for the "active orders" list. `bowlersChoose`: the match where each bowler chooses the ball (ADR 051). */
export function sheetLines(sheet: DirectiveSheet, nameOf: (id: string) => string, bowlersChoose = false): string[] {
  const lines: string[] = [];
  for (const [id, order] of Object.entries(sheet.batters)) {
    const parts: string[] = [];
    if (order.tempo) parts.push(order.tempo.role === "CUSTOM" ? `custom tempo (${levels(order.tempo.levels)})` : `${ROLE_LABELS[order.tempo.role]} (${order.tempo.levels.join(", ")})`);
    if (order.strike) parts.push(STRIKE_LABELS[order.strike]);
    if (parts.length) lines.push(`${nameOf(id)}: ${parts.join("; ")}`);
  }
  if (sheet.target) lines.push(`Target ${sheet.target.bowler === "FIFTH_BOWLER" ? "their fifth bowler" : nameOf(sheet.target.playerId!)}: +${sheet.target.boost} aggression (not in the last over)`);
  if (sheet.seeOff) lines.push(`See off ${sheet.seeOff.bowler === "STRONGEST_BOWLER" ? "their strongest bowler" : nameOf(sheet.seeOff.playerId!)}: -${sheet.seeOff.drop} aggression (not in the last over)`);
  for (const [id, order] of Object.entries(sheet.bowlers)) {
    const parts: string[] = [];
    if (order.spell) parts.push(`spell ${levels(order.spell)}`);
    if (order.shortBalls) parts.push(order.shortBalls.perOver === 0 ? "no short balls" : `one short ball an over, ball ${order.shortBalls.ball}`);
    if (parts.length) lines.push(`${nameOf(id)}: ${parts.join("; ")}`);
  }
  // ADR 049: the side-level bowling orders.
  if (sheet.line === "OFF") lines.push("Every bowler: bowl the off-stump line");
  if (sheet.deathYorkers === "ALL") lines.push("Pace bowlers, overs 16 to 20: every ball a yorker");
  if (sheet.deathYorkers === "NONE") lines.push(`Pace bowlers, overs 16 to 20: no yorkers (${bowlersChoose ? "they choose from their other balls" : "bowled at a good length"})`);
  return lines;
}

/** ADR 049: the choices for the side-level bowling orders (calibrated-t20-04 matches only). */
export const LINE_OPTIONS = [
  { value: "", label: "No line order (the plan's own line)" },
  { value: "OFF", label: "Off-stump line, every ball" },
] as const;
export const DEATH_YORKER_OPTIONS = [
  { value: "", label: "No death-yorker order" },
  { value: "ALL", label: "Every ball a yorker (pace, overs 16 to 20)" },
  { value: "NONE", label: "No yorkers (pace, overs 16 to 20)" },
] as const;

export const TEMPO_OPTIONS = [
  { value: "", label: "No tempo order" },
  { value: "ANCHOR", label: `Anchor (${DIRECTIVE_TEMPO_ROLES.ANCHOR.join(", ")})` },
  { value: "FLOATER", label: `Floater (${DIRECTIVE_TEMPO_ROLES.FLOATER.join(", ")})` },
  { value: "FINISHER", label: `Finisher (${DIRECTIVE_TEMPO_ROLES.FINISHER.join(", ")})` },
  { value: "CUSTOM", label: "Custom by phase" },
] as const;
export const STRIKE_OPTIONS = [
  { value: "ROTATE", label: "Rotate the strike" },
  { value: "PROTECT", label: "Protect the wicket" },
  { value: "FARM", label: "Farm the strike (keep it)" },
] as const;
/**
 * One-day orders: what each gave and cost, one line each, measured alone (the last line: together) against the plan of a player who gives no orders
 * (1,000 to 4,000 matches an order; docs/design/ONE_DAY_STANDING_ORDERS_BUILD.md). Change a line only with a measurement.
 */
export const ODI_ORDER_TRADE_OFFS: readonly (readonly [string, string])[] = [
  ["Anchor (top three)", "one wicket fewer every ten innings; no clear change in runs or wins."],
  ["Floater (3 to 5)", "1 run more, one more wicket lost every three innings; about 1 more win in 100."],
  ["Finisher (5 to 7)", "6 runs more, two more wickets lost every three innings; about 4 more wins in 100."],
  ["Custom", "not tried out. Higher levels look for runs and risk wickets."],
  ["Rotate (everyone)", "5 runs fewer, one more wicket lost every five innings; about 3 fewer wins in 100."],
  ["Protect (top three)", "passes up singles, yet 4 runs more and one wicket fewer every ten innings; about 2 more wins in 100."],
  ["Farm (top four)", "the better batter keeps the strike; no clear change in runs or wins."],
  ["Target (fifth bowler)", "+1: 7 runs more, one more wicket lost every three innings; about 3 more wins in 100. +2: no better, and nearly one more wicket lost every innings."],
  ["See off (strongest bowler)", "-1: one wicket saved every four innings; no clear change in runs or wins. -2: one saved every two innings, but about 2 fewer wins in 100."],
  ["All of them together", "12 runs more, nearly one more wicket lost every innings; about 7 more wins in 100."],
];
export const SPELL_PRESETS = {
  SAVE_FOR_DEATH: ["CONSERVE", "NORMAL", "MAXIMUM"],
  FLAT_OUT: ["MAXIMUM", "MAXIMUM", "MAXIMUM"],
  CONSERVE: ["CONSERVE", "CONSERVE", "CONSERVE"],
} as const;
export const SPELL_OPTIONS = [
  { value: "", label: "No spell plan" },
  { value: "SAVE_FOR_DEATH", label: "Save effort for the death (conserve, normal, maximum)" },
  { value: "FLAT_OUT", label: "Flat out (maximum throughout)" },
  { value: "CONSERVE", label: "Conserve throughout" },
  { value: "CUSTOM", label: "Custom by phase" },
] as const;
