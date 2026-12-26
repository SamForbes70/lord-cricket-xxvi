import { useEffect, useState } from "react";

type Parts = typeof import("./duel-parts.js");
let loaded: Parts | null = null;

/** What a match with recorded balls adds to the screen (duel-parts.tsx), loaded once such a match is open; null for every other. */
export function useDuelParts(wanted: boolean): Parts | null {
  const [parts, setParts] = useState(loaded);
  useEffect(() => {
    if (!wanted || parts) return undefined;
    let live = true;
    void import("./duel-parts.js").then((m) => { loaded = m; if (live) setParts(m); }).catch(() => undefined);
    return () => { live = false; };
  }, [wanted, parts]);
  return wanted ? parts : null;
}
