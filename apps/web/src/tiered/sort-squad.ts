import { bowlingKind } from "../match/player-facts.js";
import type { ClubPlayerView } from "./tiered-views.js";

/** The orders the selection room offers: every one a fact the row shows. */
export const SORTS = {
  squad: "Squad list", order: "Batting order", role: "Role", bowling: "Pace, then spin", power: "Power", defence: "Defence", vsPace: "Batting v pace",
  vsSpin: "Batting v spin", control: "Control", movement: "Movement",
} as const;
export type Sort = keyof typeof SORTS;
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
    if ((sort === "control" || sort === "movement") && !f.bowlingStyle) return 999;
    return -f[sort];
  };
  return players.map((p, i) => ({ p, k: key(p), i })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.p);
}
