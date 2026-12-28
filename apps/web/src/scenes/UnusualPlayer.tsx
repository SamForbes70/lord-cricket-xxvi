import { useCallback, useState } from "react";
import type { View } from "../match/protocol.js";
import { crestPicture } from "./crest.js";
import { streakerInput } from "./match-input.js";
import { smallScreen } from "./ReplayPlayer.js";
import ScenePlayer from "./ScenePlayer.js";
import { MOMENTS, type MomentId } from "./unusual.js";
import { makeUnusual } from "./unusual-scenes.js";

/** An unusual moment, over the match. The match itself is not told of it. */
export default function UnusualPlayer({ view, id, reduced, onDone }: { view: View; id: MomentId; reduced: boolean; onDone: () => void }) {
  const [input] = useState(() => streakerInput(view)), [phone] = useState(smallScreen);
  const make = useCallback(async (tick: () => Promise<void>) => makeUnusual(id, { ...input!, seed: `unusual|${view.matchId ?? ""}`, hour: id === "lights" ? "night" : input!.hour }, await crestPicture(input!.batting.club, 200), tick), [id, input, view.matchId]);
  return input && <ScenePlayer make={make} label={MOMENTS[id].label} reduced={reduced} modal={phone} stillMs={6000} onDone={onDone} />;
}
