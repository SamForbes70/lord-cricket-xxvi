import type { T20TeamSelection } from "@lcxxvi/contracts";
import { seasonXIV2BowlingScore, type SeasonXIV2Candidate } from "./fixture-policy-v2.js";
import { selectSeasonXIV4, type TieredSelectionPositions } from "./tiered-selection-v4.js";

/** The policy label of `selectSeasonXIV5`'s elevens in a match's hashed outcome. */
export const SEASON_XI_RESTED_V5_POLICY_ID = "LC_SEASON_XI_RESTED_V5" as const;
/** Points a bowling skill that 10,000 of starting tiredness takes off a bowler when an eleven is picked. */
export const RESTED_V5_POINTS_FOR_ALL_TIRED = 4;

const UNKNOWN: TieredSelectionPositions = { positionOf: () => null, isReserveKeeper: () => false, alwaysPlays: () => false };

/**
 * `LC_SEASON_XI_RESTED_V5` (owner item 407): V4, with a tired bowler's bowling worth less today. The club's captain and a player
 * who always plays are never rested. Nor is anyone when the change would leave a worse bowler today than the one left out: V4 alone
 * would sometimes give a tired all-rounder's place to a batter, or drop a good fresh quick to keep a spinner in the side.
 */
export function selectSeasonXIV5(teamId: string, squad: readonly SeasonXIV2Candidate[], tired: ReadonlyMap<string, number>, positions: TieredSelectionPositions = UNKNOWN, morale?: Parameters<typeof selectSeasonXIV4>[3]): T20TeamSelection {
  const captain = morale?.captainOf(teamId) ?? null, usual = selectSeasonXIV4(teamId, squad, positions, morale);
  const counted = new Map(squad.map((c) => [c.player.playerId, tired.get(c.player.playerId) ?? 0] as const).filter(([id, bp]) => bp > 0 && id !== captain && !positions.alwaysPlays(id)));
  const byId = new Map(squad.map((c) => [c.player.playerId, c]));
  // Readiness is counted in points on each of the three bowling skills.
  const less = (id: string) => ((tired.get(id) ?? 0) * RESTED_V5_POINTS_FOR_ALL_TIRED) / 10_000;
  const bowling = (id: string) => seasonXIV2BowlingScore(byId.get(id)!) + 3 * (morale?.points(id) ?? 0) - 3 * less(id);
  const best = (from: readonly string[], not: readonly string[]) => from.filter((id) => !not.includes(id)).sort((a, b) => bowling(b) - bowling(a) || (a < b ? -1 : 1));
  const leastTired = (ids: readonly string[]) => [...ids].sort((a, b) => counted.get(a)! - counted.get(b)! || (a < b ? -1 : 1))[0];
  while (counted.size > 0) {
    const today = squad.map((c) => (counted.has(c.player.playerId) ? { ...c, condition: { ...c.condition, bowlingReadiness: c.condition.bowlingReadiness - less(c.player.playerId) } } : c));
    const eleven = selectSeasonXIV4(teamId, today, positions, morale);
    const left = best(usual.playerIds, eleven.playerIds), came = best(eleven.playerIds, usual.playerIds);
    const worse = left.find((id, i) => bowling(id) > bowling(came[i]!) + 1e-9);
    if (worse === undefined) return eleven;
    // One bowler's tiredness is set aside, and the eleven is picked again: the one wrongly left out, or the least tired.
    counted.delete(counted.has(worse) ? worse : leastTired(left.filter((id) => counted.has(id))) ?? leastTired([...counted.keys()])!);
  }
  return usual;
}
