import { useCallback, useEffect, useState } from "react";
import type { Panel } from "./umpire-list.js";
import type { View } from "../match/protocol.js";
import { crestPicture } from "./crest.js";
import { oversDone } from "./interrupt.js";
import { streakerInput } from "./match-input.js";
import { smallScreen } from "./ReplayPlayer.js";
import ScenePlayer from "./ScenePlayer.js";
import { MOMENTS, noteShown, type MomentId } from "./unusual-list.js";
import { makeUnusual } from "./unusual-scenes.js";

/** An unusual moment, over the match. The picture changes nothing: a moment that counts has already happened in the match's own events, and `after` is what its card says it did. */
export default function UnusualPlayer({ view, id, after, umpires, reduced, onDone }: { view: View; id: MomentId; umpires: Panel; after: string | undefined; reduced: boolean; onDone: () => void }) {
  const [input] = useState(() => streakerInput(view)), [phone] = useState(smallScreen);
  const make = useCallback(async (tick: () => Promise<void>) => makeUnusual(id, { ...input!, seed: `unusual|${view.matchId ?? ""}`, umpires, hour: id === "lights" ? "night" : input!.hour, ...(after ? { after } : {}) }, await crestPicture(input!.batting.club, 200), tick), [after, id, input, umpires, view.matchId]);
  useEffect(() => { if (input && !after) noteShown({ match: view.matchId ?? "", id, ...oversDone(view) }); }, [after, id, input, view]);
  return input && <ScenePlayer make={make} label={MOMENTS[id].label} reduced={reduced} modal={phone} stillMs={6000} onDone={onDone} />;
}
