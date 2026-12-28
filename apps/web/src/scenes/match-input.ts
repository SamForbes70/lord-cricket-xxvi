import { matchKits } from "../club-art/kit.js";
import type { View } from "../match/protocol.js";
import { lightFor } from "../stadium/venue.js";
import type { StreakerInput } from "./streaker.js";

/** Who is on the ground and what the light is, for a scene that interrupts the match. */
export function streakerInput(view: View): StreakerInput | null {
  const [first, second] = view.teams, innings = view.innings[view.activeIndex]?.innings;
  if (!first || !second || !innings) return null;
  const club = (t: typeof first) => ({ teamId: t.id, name: t.name, colours: t.colours }), [a, b] = matchKits(club(first), club(second)), home = innings.battingTeamId === first.id, bat = home ? first : second, bowl = home ? second : first;
  const member = (playerId: string) => ({ playerId, name: view.names[playerId] ?? playerId, role: "" }), striker = view.fieldPresentation?.latestHighlight?.strikerId;
  return {
    batting: { club: club(bat), kit: home ? a : b }, bowling: { club: club(bowl), kit: home ? b : a, team: bowl.playerIds.map(member) }, batter: striker && bat.playerIds.includes(striker) ? member(striker) : null,
    hour: lightFor(view.format, view.activeIndex, view.redBall?.localSeconds ?? null), whites: view.format === "RED_BALL", seed: `streaker|${view.matchId ?? ""}`,
  };
}
