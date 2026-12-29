import type { DeliveryHighlightCue } from "@lcxxvi/contracts";
import { matchKits } from "../club-art/kit.js";
import { dismissedId } from "../match/match-moments.js";
import type { View } from "../match/protocol.js";
import { lightFor } from "../stadium/venue.js";
import { directionOf, type ReplayKind } from "./moments.js";
import type { ReplayInput } from "./replay.js";
import { panelFor } from "./umpire-list.js";

/** Turns a recorded ball into the replay's facts. Nothing is added: an unrecorded fielder stays unnamed. */
export function replayInput(view: View, cue: DeliveryHighlightCue, kind: ReplayKind, hatTrick: boolean): ReplayInput | null {
  const ledger = view.innings[cue.inningsIndex], [first, second] = view.teams;
  if (!ledger || !first || !second) return null;
  const club = (t: typeof first) => ({ teamId: t.id, name: t.name, colours: t.colours }), [a, b] = matchKits(club(first), club(second)), home = ledger.innings.battingTeamId === first.id;
  const bat = home ? first : second, bowl = home ? second : first, member = (playerId: string) => ({ playerId, name: view.names[playerId] ?? playerId, role: "" });
  const out = dismissedId(view, cue), fielder = out ? ledger.dismissals[out]?.fielderId : null;
  return {
    kind, over: cue.overBallLabel, hatTrick, batter: member(out ?? cue.strikerId), batting: { club: club(bat), kit: home ? a : b },
    bowler: member(cue.bowlerId), bowling: { club: club(bowl), kit: home ? b : a, team: bowl.playerIds.map(member) }, fielder: fielder ? member(fielder) : null,
    leftHanded: cue.strikerHand === "L", aerial: cue.trajectory !== "EDGE" && cue.trajectory !== "GROUND", direction: directionOf(cue),
    hour: lightFor(view.format, cue.inningsIndex, view.redBall?.localSeconds ?? null), whites: view.format === "RED_BALL", seed: `${view.matchId ?? ""}|${cue.sequence}`, umpires: panelFor(view.matchId),
  };
}
