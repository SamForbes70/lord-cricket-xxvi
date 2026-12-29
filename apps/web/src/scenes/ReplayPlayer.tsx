import { useCallback, useState } from "react";
import type { DeliveryHighlightCue } from "@lcxxvi/contracts";
import { matchKits } from "../club-art/kit.js";
import { dismissedId } from "../match/match-moments.js";
import type { View } from "../match/protocol.js";
import { lightFor } from "../stadium/venue.js";
import { crestPicture } from "./crest.js";
import { directionOf, type ReplayKind } from "./moments.js";
import { makeReplay, replayWords, type ReplayInput } from "./replay.js";
import ScenePlayer from "./ScenePlayer.js";
import { panelFor } from "./umpire-list.js";

/** A ball chosen for a replay, with the match as it stood when the ball was recorded. */
export type ReplayBall = { view: View; cue: DeliveryHighlightCue; kind: ReplayKind; hatTrick: boolean };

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

/** Plays one ball again. A ball with too little on record shows nothing. */
export default function ReplayPlayer({ ball, reduced, onDone }: { ball: ReplayBall; reduced: boolean; onDone: () => void }) {
  const [input] = useState(() => replayInput(ball.view, ball.cue, ball.kind, ball.hatTrick));
  return input && <Replay input={input} reduced={reduced} onDone={onDone} />;
}

/** On a phone the match picture is a thin strip, so there a scene takes the whole screen. */
export const smallScreen = (): boolean => window.matchMedia("(max-width: 800px), (max-height: 480px)").matches;

function Replay({ input, reduced, onDone }: { input: ReplayInput; reduced: boolean; onDone: () => void }) {
  const make = useCallback(async (tick: () => Promise<void>) => {
    const [batting, bowling] = await Promise.all([crestPicture(input.batting.club, 200), crestPicture(input.bowling.club, 200)]);
    return makeReplay(input, { batting, bowling }, tick);
  }, [input]);
  const [phone] = useState(smallScreen);
  return <ScenePlayer make={make} label={`Replay. ${replayWords(input)}`} reduced={reduced} modal={phone} stillMs={5000} onDone={onDone} />;
}
