import { useCallback, useEffect, useState } from "react";
import { consequenceSentence } from "@lcxxvi/data/moments";
import type { View } from "../match/protocol.js";
import { crestPicture } from "./crest.js";
import { oversDone } from "./interrupt.js";
import { streakerInput } from "./match-input.js";
import { smallScreen } from "./ReplayPlayer.js";
import ScenePlayer from "./ScenePlayer.js";
import { MOMENTS, noteShown, type MomentId } from "./unusual-list.js";
import { makeUnusual } from "./unusual-scenes.js";

/** An unusual moment, over the match. The picture changes nothing: a moment that counts has already happened in the match's own events, and its card says what it did. */
export default function UnusualPlayer({ view, id, reduced, onDone }: { view: View; id: MomentId; reduced: boolean; onDone: () => void }) {
  const [input] = useState(() => streakerInput(view)), [phone] = useState(smallScreen);
  const make = useCallback(async (tick: () => Promise<void>) => makeUnusual(id, { ...input!, seed: `unusual|${view.matchId ?? ""}`, hour: id === "lights" ? "night" : input!.hour, ...(view.moment ? { after: consequenceSentence(view.moment) } : {}) }, await crestPicture(input!.batting.club, 200), tick), [id, input, view.matchId, view.moment]);
  useEffect(() => { if (input && !view.moment) noteShown({ match: view.matchId ?? "", id, ...oversDone(view) }); }, [id, input, view]);
  return input && <ScenePlayer make={make} label={MOMENTS[id].label} reduced={reduced} modal={phone} stillMs={6000} onDone={onDone} />;
}
