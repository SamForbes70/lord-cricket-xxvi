import type { WorldPack } from "@lcxxvi/contracts";
import { bowlingScore, suggestedEleven } from "../eleven.js";

type Player = WorldPack["players"][number];
/** Players this version's suggested elevens always carry (owner decision, 26 December 2026): Halen Orinmere, of Moonstone Bay. */
export const T20_05_SUGGESTED_PLAYERS = Object.freeze([Object.freeze({ sourcePackId: "fictional-eight-01", playerId: "p143" })]);

/**
 * The eleven a side is offered for a calibrated-t20-05 match: `suggestedEleven`, with a player named above in place of the
 * specialist bowler with the lowest bowling score, batting last, as in the ball choice trial. Only the offer: the person may
 * pick anyone, the world is unchanged, and every other match keeps `suggestedEleven`.
 */
export function suggestedElevenT2005(squad: readonly Player[], sourcePackId: string): ReturnType<typeof suggestedEleven> {
  const eleven = suggestedEleven(squad, "T20"), byId = new Map(squad.map((p) => [p.playerId, p]));
  let { playerIds } = eleven;
  for (const named of T20_05_SUGGESTED_PLAYERS) {
    if (named.sourcePackId !== sourcePackId || !byId.has(named.playerId) || playerIds.includes(named.playerId)) continue;
    const score = (id: string) => bowlingScore(byId.get(id)!, "T20");
    const out = playerIds.filter((id) => byId.get(id)!.role === "BOWLER").sort((a, b) => score(a) - score(b) || (a < b ? -1 : 1))[0];
    if (out) playerIds = [...playerIds.filter((id) => id !== out), named.playerId];
  }
  return { ...eleven, playerIds };
}
