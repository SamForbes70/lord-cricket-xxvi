import { lazy, Suspense, useCallback, useRef, useState, type ReactNode } from "react";
import { useSystemReducedMotion } from "../match/MatchCanvas.js";
import { readReducedMotionSetting } from "../motion-setting.js";
import type { PartyInput } from "./party.js";
import { useScenes } from "./scene-setting.js";

type Player = (props: { party: PartyInput; reduced: boolean; onDone: () => void }) => ReactNode;
/** Loaded when a party first plays. If it cannot be loaded the season's results are still all on the page. */
const PartyPlayer = lazy((): Promise<{ default: Player }> => import("./PartyPlayer.js").catch((): { default: Player } => ({ default: () => null })));

/** Whether this browser has shown a season's party. Never part of a save. */
const partySeenKey = (save: string, season: string | number): string => JSON.stringify(["lcxxvi-party-seen", save, season]);
const seen = (key: string): boolean => { try { return localStorage.getItem(key) === "1"; } catch { return true; } };

/** Plays the party once when the season is over, and offers it again for as long as the season's results are on show. */
export default function SeasonParty({ party, save, season }: { party: PartyInput; save: string; season: string | number }): ReactNode {
  const seenKey = partySeenKey(save, season);
  const system = useSystemReducedMotion(), scenes = useScenes(), first = useRef(party);
  const [open, setOpen] = useState(() => scenes !== "off" && !seen(seenKey));
  const done = useCallback(() => { try { localStorage.setItem(seenKey, "1"); } catch { /* It plays again next time. */ } setOpen(false); }, [seenKey]);
  return (
    <>
      <button type="button" data-testid="party-again" onClick={() => { first.current = party; setOpen(true); }}>Watch the {party.kind === "PROMOTED" ? "promotion" : "champions'"} party</button>
      {open && <Suspense fallback={null}><PartyPlayer party={first.current} reduced={system || readReducedMotionSetting()} onDone={done} /></Suspense>}
    </>
  );
}
