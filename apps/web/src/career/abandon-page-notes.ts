/**
 * What this tab and browser remember about a career outside the game's database: the writer names the tab uses, the page
 * copy of a career match, and small notes such as "season finale seen". No career is stored here.
 */
const WRITER_KEYS = ["lcxxvi-career-writer-owner", "lcxxvi-roster-career-owner", "lcxxvi-writer-owner"] as const;
const LAUNCH_KEY = "lcxxvi-career-match-launch";
const RESULT_KEYS = ["lcxxvi-career-match-result", "lcxxvi-roster-career-match-result"] as const;

type Stored = Pick<Storage, "getItem" | "removeItem" | "key" | "length">;

/** The names this tab writes saves under: a lease of any other name is another tab's. */
export function tabWriterNames(storage: Pick<Storage, "getItem"> = sessionStorage): string[] {
  return WRITER_KEYS.map((key) => storage.getItem(key)).filter((name): name is string => name !== null);
}

const parsed = (text: string | null): unknown => { try { return JSON.parse(text ?? "null"); } catch { return null; } };

/** Clears the notes about a career that was deleted. Everything else stays; blocked storage has no notes to clear. */
export function forgetAbandonedCareer(saveId: string, matchGameIds: readonly string[], local: Stored = localStorage, session: Stored = sessionStorage): void {
  try {
    const launch = parsed(session.getItem(LAUNCH_KEY)) as { saveId?: unknown; matchGameId?: unknown; fixtureId?: unknown; matchId?: unknown } | null;
    if (launch && (launch.saveId === saveId || matchGameIds.includes(String(launch.matchGameId)))) {
      // The launch and its result are one match's: without its career the match is an exhibition.
      for (const key of RESULT_KEYS) {
        const result = parsed(session.getItem(key)) as { fixtureId?: unknown; matchId?: unknown } | null;
        if (key === RESULT_KEYS[1] || (result && result.fixtureId === launch.fixtureId && result.matchId === launch.matchId)) session.removeItem(key);
      }
      session.removeItem(LAUNCH_KEY);
    }
    // Notes are kept under a JSON list that starts with the note's name and the career: ["lcxxvi-season-finale-seen", save, season].
    for (const storage of [local, session]) {
      const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
      for (const key of keys) {
        const name = key?.startsWith('["lcxxvi-') ? parsed(key) : null;
        if (Array.isArray(name) && name[1] === saveId) storage.removeItem(key!);
      }
    }
  } catch {
    /* storage unavailable */
  }
}
