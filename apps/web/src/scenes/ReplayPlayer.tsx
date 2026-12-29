import { useCallback, useState } from "react";
import type { DeliveryHighlightCue } from "@lcxxvi/contracts";
import type { View } from "../match/protocol.js";
import { crestPicture } from "./crest.js";
import type { ReplayKind } from "./moments.js";
import { makeReplay, replayWords, type ReplayInput } from "./replay.js";
import { replayInput } from "./replay-input.js";
import type { Panel } from "./umpire-list.js";
import ScenePlayer from "./ScenePlayer.js";

/** A ball chosen for a replay, with the match as it stood when the ball was recorded. */
export type ReplayBall = { view: View; cue: DeliveryHighlightCue; kind: ReplayKind; hatTrick: boolean; umpires: Panel };

/** Plays one ball again. A ball with too little on record shows nothing. */
export default function ReplayPlayer({ ball, reduced, onDone }: { ball: ReplayBall; reduced: boolean; onDone: () => void }) {
  const [input] = useState(() => replayInput(ball.view, ball.cue, ball.kind, ball.hatTrick, ball.umpires));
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
