/**
 * The lively commentary for the match screen, shared by the Commentary tab and the line on the Ground screen: its code and
 * lines are fetched the first time they are wanted, and the exchanges are worked out once for each feed.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { CommentaryEntry, Format } from "@lcxxvi/contracts";
import type { ColourExchange, LivelyCommentary } from "./lively-talk.js";
import { adultHumour, watchAdultHumour } from "../adult-humour.js";
import { readMatchDisplayNames } from "../tiered/display-names.js";
import { heardBefore, markHeard } from "./heard-lines.js";
import { atHandFor } from "./voices-at-hand.js";
import { voicesWanted, watchVoices } from "./voices-setting.js";

type Lively = typeof import("./lively-talk.js");
export interface TalkSource {
  entries: readonly CommentaryEntry[];
  format: Format;
  /** The match's id: the same match always gets the same exchanges. */
  matchKey: string;
  names: Readonly<Record<string, string>>;
  /** A five-day match drawn on time: its feed has no entry for the result. */
  drawn: boolean;
}
export interface Talk {
  exchanges: ReadonlyMap<number, ColourExchange>;
  speakers: Lively["SPEAKERS"];
}

/**
 * One playing of a match, for the memory of what has been heard: practice matches and tournaments use the same match ids
 * again, and the feed's first entry tells them apart.
 */
const playing = ({ entries, format, matchKey }: TalkSource): string => `${format}|${matchKey}|${entries[0]?.presentationDigest ?? ""}`;

/** Counts these exchanges as heard: call it only for what is on the screen or has been played aloud. */
export function useHeard(source: TalkSource, exchanges: readonly (ColourExchange | null | undefined)[]): void {
  const match = playing(source), lines = exchanges.flatMap((x) => (x ? [x.lineKey] : [])).join(" ");
  useEffect(() => {
    if (lines) markHeard(match, lines.split(" "));
  }, [match, lines]);
}
export const heardAloud = (source: TalkSource, exchange: ColourExchange): void => markHeard(playing(source), [exchange.lineKey]);

let loaded: Lively | null = null;
let latest: { source: TalkSource; spoken: boolean; adult: boolean; lively: LivelyCommentary; exchanges: ReadonlyMap<number, ColourExchange> } | null = null;

function exchangesOf(lively: Lively, source: TalkSource, spoken: boolean, adult: boolean): ReadonlyMap<number, ColourExchange> {
  const { entries, format, matchKey, names, drawn } = source, before = latest?.source;
  if (before && latest!.spoken === spoken && latest!.adult === adult && before.entries === entries && before.names === names && before.format === format && before.matchKey === matchKey && before.drawn === drawn) return latest!.exchanges;
  const talk = lively.continueLivelyCommentary(latest?.lively ?? null, entries, { format, matchKey, playerNames: Object.values(names), drawn, spoken, adult, brighton: readMatchDisplayNames(matchKey)?.brighton, ...(entries.length > 0 ? { heard: heardBefore(playing(source)), atHand: atHandFor(playing(source), entries.at(-1)!.sequence) } : {}) });
  latest = { source, spoken, adult, lively: talk, exchanges: new Map(talk.exchanges) };
  return latest.exchanges;
}

/** The exchanges so far, or null while they are not wanted, while they load, or if they cannot be had. */
export function useLively(wanted: boolean, { entries, format, matchKey, names, drawn }: TalkSource): Talk | null {
  const [lively, setLively] = useState<Lively | null>(loaded);
  const spoken = useSyncExternalStore(watchVoices, voicesWanted, voicesWanted);
  const adult = useSyncExternalStore(watchAdultHumour, adultHumour, adultHumour);
  useEffect(() => {
    if (!wanted || lively) return undefined;
    let live = true;
    import("./lively-talk.js").then(
      (module) => {
        loaded = module;
        if (live) setLively(module);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [wanted, lively]);
  return useMemo(() => {
    if (!wanted || !lively) return null;
    // The talk is decoration: if it ever fails, the feed carries on without it.
    try {
      return { exchanges: exchangesOf(lively, { entries, format, matchKey, names, drawn }, spoken, adult), speakers: lively.SPEAKERS };
    } catch (error) {
      console.error("Lively commentary stopped", error);
      latest = null;
      return null;
    }
  }, [wanted, lively, entries, format, matchKey, names, drawn, spoken, adult]);
}
