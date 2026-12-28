import { useCallback, useState } from "react";
import type { View } from "../match/protocol.js";
import { crestPicture } from "./crest.js";
import { streakerInput } from "./match-input.js";
import { smallScreen } from "./ReplayPlayer.js";
import ScenePlayer from "./ScenePlayer.js";
import { makeStreaker, STREAKER_LABEL } from "./streaker.js";

/** The interruption, over the match. The match itself is not told of it. */
export default function StreakerPlayer({ view, reduced, onDone }: { view: View; reduced: boolean; onDone: () => void }) {
  const [input] = useState(() => streakerInput(view)), [phone] = useState(smallScreen);
  const make = useCallback(async (tick: () => Promise<void>) => makeStreaker(input!, await crestPicture(input!.batting.club, 200), tick), [input]);
  return input && <ScenePlayer make={make} label={STREAKER_LABEL} reduced={reduced} modal={phone} stillMs={6000} onDone={onDone} />;
}
