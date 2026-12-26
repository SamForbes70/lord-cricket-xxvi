import { useCallback } from "react";
import { crestPicture } from "./crest.js";
import { makeParty, partyWords, type PartyInput } from "./party.js";
import ScenePlayer from "./ScenePlayer.js";

/** The winners' party over the whole screen. */
export default function PartyPlayer({ party, reduced, onDone }: { party: PartyInput; reduced: boolean; onDone: () => void }) {
  const make = useCallback(async (tick: () => Promise<void>) => makeParty(party, await crestPicture(party.club), tick), [party]);
  return <ScenePlayer make={make} label={partyWords(party).label} reduced={reduced} modal onDone={onDone} />;
}
