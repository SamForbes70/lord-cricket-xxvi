import { bowlingKind } from "../match/player-facts.js";
import { averagesOf, type Averages } from "../match/squad-numbers.js";
import type { ClubPlayerView } from "./tiered-views.js";

/** The orders the selection room offers: every one a fact the row shows. */
export const SORTS = {
  squad: "Squad list", order: "Batting order", role: "Role", bowling: "Pace, then spin", bat: "Batting", power: "Power", defence: "Defence", vsPace: "Batting v pace",
  vsSpin: "Batting v spin", bowl: "Bowling", control: "Control", movement: "Movement", variation: "Variation", stamina: "Stamina", fielding: "Fielding", keeping: "Keeping",
  runs: "Runs", battingAverage: "Batting average", strikeRate: "Strike rate", wickets: "Wickets", bowlingAverage: "Bowling average", economy: "Economy",
} as const;
export type Sort = keyof typeof SORTS;
const AVERAGES: readonly Sort[] = ["battingAverage", "strikeRate", "bowlingAverage", "economy"];
const ROLES = ["Wicketkeeper", "Batter", "All-rounder", "Bowler"];

export function sortSquad(players: readonly ClubPlayerView[], sort: Sort, order: readonly string[]): ClubPlayerView[] {
  if (sort === "squad") return [...players];
  const key = (p: ClubPlayerView): number => {
    const f = p.facts;
    if (sort === "order") return order.includes(p.playerId) ? order.indexOf(p.playerId) : 99;
    if (sort === "role") return ROLES.indexOf(p.role);
    if (!f) return 999;
    if (sort === "bowling") return !f.bowlingStyle ? 999 : (bowlingKind(f.bowlingStyle) === "pace" ? 0 : 400) - f.control - f.movement;
    // Someone who does not bowl has no place among the bowlers, whatever the numbers.
    if (["bowl", "control", "movement", "variation", "stamina"].includes(sort) && !f.bowlingStyle) return 999;
    if (AVERAGES.includes(sort)) {
      const n = f.figures ? averagesOf(f.figures.totals)[sort as keyof Averages] : null;
      // Fewer is better for a bowler; no average, no place among those who have one.
      return n === null ? 99_999 : sort === "bowlingAverage" || sort === "economy" ? n : -n;
    }
    if (sort === "runs" || sort === "wickets") return f.figures ? -f.figures.totals[sort] : 1;
    return -f[sort as "power"];
  };
  return players.map((p, i) => ({ p, k: key(p), i })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.p);
}
