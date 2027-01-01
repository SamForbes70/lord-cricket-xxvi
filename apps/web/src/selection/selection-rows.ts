import { assistanceBand } from "@lcxxvi/projections";
import { FORM_ORDER, formWord, type RecentDays } from "../world/player-form.js";
import { WORKLOAD_DAYS, oversText } from "../world/freshness.js";
import { bowlingKind } from "../match/player-facts.js";
import { averagesOf, canBowl, type Averages, type SquadSkills, type Totals } from "../match/squad-numbers.js";

/**
 * What every selection list knows of a player it may show exactly (owner item 406): the user's own squad, or a side in a
 * match without hidden ratings. Built by the screen from what is stored or public; anything the career does not record is
 * null and the list says so.
 */
export type SelectionRow = {
  id: string; name: string; role: string; score: number; batHand: "L" | "R"; bowlHand: "L" | "R"; bowlingStyle: string | null;
  skills: SquadSkills; batting: number; bowling: number; fielding: number; keeping: number;
  /** Recorded matches; null when none are kept for this kind of match. */
  rates: { label: string; sums: Totals } | null;
  days: RecentDays | null;
  /** Only in a career where tiredness counts. Absent, no word, sort, filter, warning or comparison about it is shown. */
  freshness?: Freshness | undefined;
  /** Balls bowled for the club in the seven days before this match; null where a match has no season around it. */
  lately: number | null;
};
/** How tired a player is, in the words of the career that supplies it. "NORMAL_WORK" is ordinary for a front-line bowler and is never shown as a warning. */
export type Freshness = { /** 0 is fully fresh. */ tiredPercent: number; level: "FRESH" | "NORMAL_WORK" | "HEAVY_WORK" | "NEEDS_REST"; label: string; /** One plain sentence. */ text: string };
/** Whether a freshness level is worth pointing out beside the player. */
export const isTired = (f: Freshness | undefined): boolean => f?.level === "HEAVY_WORK" || f?.level === "NEEDS_REST";
export type SelectionGround = { seamBp: number; turnBp: number };

export type PitchFit = "Suits" | "Fair" | "Little help";
export const PITCH_WORDS: Record<PitchFit, string> = { Suits: "Pitch suits", Fair: "Pitch is fair", "Little help": "Pitch gives little help" };
/**
 * How much the ground helps the kind of ball a player bowls: the one part of a pitch the match engine gives to some
 * players and not others (`effectiveMovementBp`: seam help for pace, spin help for everyone else). Null for a player who
 * does not bowl, because no pitch suits one batter more than another in this game.
 */
export function pitchFit(p: Pick<SelectionRow, "role" | "bowlingStyle">, ground: SelectionGround | null): PitchFit | null {
  if (!ground || !canBowl(p)) return null;
  const band = assistanceBand(bowlingKind(p.bowlingStyle!) === "pace" ? ground.seamBp : ground.turnBp);
  return band === "LOW" ? "Little help" : band === "NEUTRAL" ? "Fair" : "Suits";
}

export const SORTS = {
  score: "Score", squad: "Squad list", order: "Batting order", role: "Role", form: "Form", fresh: "Freshness", pitch: "Suits the pitch",
  battingAverage: "Batting average", strikeRate: "Strike rate", bowlingAverage: "Bowling average", economy: "Economy rate", runs: "Runs", wickets: "Wickets",
  batting: "Batting", vsPace: "Batting v pace", vsSpin: "Batting v spin", power: "Power", defence: "Defence", bowls: "Pace, then spin", bowling: "Bowling",
  control: "Control", movement: "Movement", variation: "Variation", stamina: "Stamina", fielding: "Fielding", keeping: "Keeping",
} as const;
export type Sort = keyof typeof SORTS;
const RECORDS: readonly Sort[] = ["form", "fresh", "battingAverage", "strikeRate", "bowlingAverage", "economy", "runs", "wickets"];
/** The orders that mean something here: no form or average in a match with no season, no pitch without a ground. */
export const sortsFor = (has: { records: boolean; ground: boolean; fresh?: boolean; stamina?: boolean }): Sort[] =>
  (Object.keys(SORTS) as Sort[]).filter((s) => (has.records || !RECORDS.includes(s)) && (has.ground || s !== "pitch") && (has.fresh || s !== "fresh") && (has.stamina || s !== "stamina"));

const ROLE_ORDER = ["KEEPER", "BATTER", "ALLROUNDER", "BOWLER"];
const FIT_ORDER: Record<PitchFit, number> = { Suits: 2, Fair: 1, "Little help": 0 };
const BOWLING: readonly Sort[] = ["bowling", "control", "movement", "variation", "stamina"];

/** Best first; a player without the number goes last; ties keep the squad's own order. */
export function sortRows<R extends SelectionRow>(rows: readonly R[], sort: Sort, order: readonly string[], ground: SelectionGround | null): R[] {
  if (sort === "squad") return [...rows];
  const value = (r: R): number | null => {
    if (sort === "score") return r.score;
    if (sort === "order") return order.includes(r.id) ? -order.indexOf(r.id) : null;
    if (sort === "role") return 10_000 - 1000 * ROLE_ORDER.indexOf(r.role) + r.score;
    if (sort === "form") return r.days ? FORM_ORDER[formWord(r.role, r.days)] : null;
    if (sort === "fresh") return r.freshness ? -r.freshness.tiredPercent : null;
    if (sort === "pitch") { const fit = pitchFit(r, ground); return fit ? 1000 * FIT_ORDER[fit] + r.bowling : null; }
    if (sort === "runs" || sort === "wickets") return r.rates ? r.rates.sums[sort] : null;
    if (["battingAverage", "strikeRate", "bowlingAverage", "economy"].includes(sort)) {
      const n = r.rates ? averagesOf(r.rates.sums)[sort as keyof Averages] : null;
      return n === null ? null : sort === "bowlingAverage" || sort === "economy" ? -n : n;
    }
    // Someone who does not bowl has no place among the bowlers, whatever the numbers.
    if (sort === "bowls") return !r.bowlingStyle ? null : (bowlingKind(r.bowlingStyle) === "pace" ? 1000 : 0) + r.skills.control + r.skills.movement;
    if (BOWLING.includes(sort) && !r.bowlingStyle) return null;
    if (sort === "keeping") return r.role === "KEEPER" ? r.keeping : null;
    return sort === "batting" || sort === "bowling" || sort === "fielding" ? r[sort] : r.skills[sort as keyof SquadSkills];
  };
  return rows.map((r, i) => ({ r, i, v: value(r) })).sort((a, b) => (a.v === null ? 1 : 0) - (b.v === null ? 1 : 0) || (b.v ?? 0) - (a.v ?? 0) || a.i - b.i).map((x) => x.r);
}

export const SHOWS = { all: "Everyone", picked: "Picked", out: "Not picked", form: "In form", fresh: "Fresh or match fit", pitch: "Suits the pitch", good: "Score 50 or more" } as const;
export type Show = keyof typeof SHOWS;
export const showsFor = (has: { records: boolean; ground: boolean; fresh?: boolean }): Show[] => (Object.keys(SHOWS) as Show[]).filter((s) => (has.records || s !== "form") && (has.ground || s !== "pitch") && (has.fresh || s !== "fresh"));
export function filterRows<R extends SelectionRow>(rows: readonly R[], role: string | null, show: Show, picked: readonly string[], ground: SelectionGround | null): R[] {
  return rows.filter((r) => (role === null || r.role === role) && (
    show === "all" ? true : show === "picked" ? picked.includes(r.id) : show === "out" ? !picked.includes(r.id) : show === "form" ? !!r.days && formWord(r.role, r.days) === "In form"
      : show === "fresh" ? r.freshness !== undefined && !isTired(r.freshness) : show === "pitch" ? pitchFit(r, ground) === "Suits" : r.score >= 50));
}

/** What is wrong with the side so far, in plain words, the most serious first. Advice: the match's own rules still decide. */
export function sideWarnings(rows: readonly SelectionRow[], picked: readonly string[], limitedOvers: boolean): string[] {
  const side = rows.filter((r) => picked.includes(r.id)), out: string[] = [];
  if (side.length === 0) return ["Nobody is picked yet."];
  if (!side.some((r) => r.role === "KEEPER")) out.push("No wicketkeeper is picked.");
  // Only the specialist gloves are taken off the attack: a second keeper does not bowl either.
  const bowlers = side.filter(canBowl).length;
  if (bowlers < 5) out.push(limitedOvers ? `Only ${bowlers} ${bowlers === 1 ? "bowler is" : "bowlers are"} picked. You need 5 to get through the overs.` : `Only ${bowlers} ${bowlers === 1 ? "bowler is" : "bowlers are"} picked. Five days is a lot of bowling.`);
  const tired = side.filter((r) => r.freshness?.level === "NEEDS_REST");
  if (tired.length > 0) out.push(`${tired[0]!.freshness!.label}: ${tired.map((r) => r.name).join(", ")}.`);
  return out;
}

export type Compared = { label: string; a: string; b: string; better: "a" | "b" | null };
/** Two players side by side, a line for each fact a pick turns on. */
export function comparePlayers(a: SelectionRow, b: SelectionRow, ground: SelectionGround | null, stamina = false): Compared[] {
  const out: Compared[] = [];
  const add = (label: string, of: (r: SelectionRow) => number | null, text: (n: number) => string = String, lowFirst = false) => {
    const [x, y] = [of(a), of(b)];
    if (x === null && y === null) return;
    const [tx, ty] = [x === null ? "none" : text(x), y === null ? "none" : text(y)];
    out.push({ label, a: tx, b: ty, better: x === null || y === null || tx === ty ? null : (x > y) !== lowFirst ? "a" : "b" });
  };
  const rate = (of: keyof Averages) => (r: SelectionRow) => (r.rates ? averagesOf(r.rates.sums)[of] : null);
  const bowls = (of: (r: SelectionRow) => number) => (r: SelectionRow) => (r.bowlingStyle ? of(r) : null);
  add("Score", (r) => r.score);
  if (a.days || b.days) { const w = (r: SelectionRow) => (r.days ? formWord(r.role, r.days) : "none"); const [x, y] = [w(a), w(b)]; out.push({ label: "Form", a: x, b: y, better: null }); }
  add("Tiredness", (r) => r.freshness?.tiredPercent ?? null, (n) => `${n}%`, true);
  add("Batting average", rate("battingAverage"), (n) => n.toFixed(1));
  add("Strike rate", rate("strikeRate"), (n) => n.toFixed(0));
  add("Bowling average", rate("bowlingAverage"), (n) => n.toFixed(1), true);
  add("Economy rate", rate("economy"), (n) => n.toFixed(1), true);
  if (a.lately !== null || b.lately !== null) out.push({ label: `Bowled in ${WORKLOAD_DAYS} days`, a: oversText(a.lately ?? 0), b: oversText(b.lately ?? 0), better: null });
  if (ground) { const [x, y] = [pitchFit(a, ground), pitchFit(b, ground)]; if (x || y) out.push({ label: "Pitch", a: x ?? "does not bowl", b: y ?? "does not bowl", better: x && y && x !== y ? (FIT_ORDER[x] > FIT_ORDER[y] ? "a" : "b") : null }); }
  add("Batting", (r) => r.batting);
  add("Against pace", (r) => r.skills.vsPace);
  add("Against spin", (r) => r.skills.vsSpin);
  add("Power", (r) => r.skills.power);
  add("Bowling", bowls((r) => r.bowling));
  if (stamina) add("Stamina", bowls((r) => r.skills.stamina));
  add("Fielding", (r) => r.fielding);
  add("Keeping", (r) => (r.role === "KEEPER" ? r.keeping : null));
  return out;
}
