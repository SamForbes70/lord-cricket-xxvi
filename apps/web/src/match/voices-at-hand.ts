/**
 * What the commentators can be heard saying when their recordings cannot be fetched (docs/pavilion/step13/SPOKEN_COMMENTARY.md).
 * Some recordings are stored with the game; the rest are fetched when wanted. From the moment a fetch fails until one works
 * again, the commentators choose among the stored lines first.
 *
 * The words of a match must not change once said. So each change counts only from the next entry of the match on, and it is
 * kept in the browser, for the same match to read the same after a reload. "Reset game data" clears it with the settings.
 */
const KEY = "lcxxvi-commentary-at-hand";
const VERSION = 1;
const MATCHES_KEPT = 60;
/** A connection that comes and goes more often than this in one match is left as it was. */
const TURNS_KEPT = 200;

export interface AtHand { readonly lines: Set<string>; readonly turns: number[] }
interface Kept { lines: string[]; matches: [string, number[]][] }

function read(): Kept {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as { v?: unknown; l?: unknown; m?: unknown } | null;
    if (!kept || kept.v !== VERSION || !Array.isArray(kept.l) || !Array.isArray(kept.m)) return { lines: [], matches: [] };
    const rising = (turns: unknown): turns is number[] => Array.isArray(turns) && turns.every((n, i) => Number.isSafeInteger(n) && (i === 0 || n > turns[i - 1]));
    return {
      lines: kept.l.filter((line): line is string => typeof line === "string"),
      matches: (kept.m as unknown[]).filter((row): row is [string, number[]] => Array.isArray(row) && typeof row[0] === "string" && rising(row[1])),
    };
  } catch {
    return { lines: [], matches: [] };
  }
}

/** The match on the screen, and the last of its entries that has been read. */
let open: { match: string; read: number; atHand: AtHand } | null = null;

/** The same object for as long as the match is on screen: its turns grow in place, always past the last entry read. */
export function atHandFor(match: string, lastRead: number): AtHand {
  if (open?.match !== match) {
    const { lines, matches } = read();
    open = { match, read: 0, atHand: { lines: new Set(lines), turns: [...(matches.find(([id]) => id === match)?.[1] ?? [])] } };
  }
  open.read = Math.max(open.read, lastRead);
  return open.atHand;
}

/** Whether the match on screen is making do with the stored lines. */
export const makingDo = (): boolean => (open?.atHand.turns.length ?? 0) % 2 === 1;

function turn(stored?: readonly string[]): void {
  if (!open || open.atHand.turns.length >= TURNS_KEPT) return;
  const { match, atHand: { lines, turns } } = open;
  if (stored) {
    // A match that has made do before keeps the lines it had then, or its words could change.
    if (turns.length === 0) lines.clear();
    if (lines.size === 0) for (const line of stored) lines.add(line);
  }
  turns.push(Math.max(open.read, turns.at(-1) ?? 0) + 1);
  try {
    const matches = read().matches.filter(([id]) => id !== match);
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, l: [...lines], m: [...matches, [match, turns]].slice(-MATCHES_KEPT) }));
  } catch {
    /* without it a reload may choose other words for this match */
  }
}
/** A recording could not be fetched: `stored` is every line that can be heard without fetching. */
export function voicesLost(stored: readonly string[]): void {
  if (!makingDo()) turn(stored);
}
/** A recording was fetched. */
export function voicesBack(): void {
  if (makingDo()) turn();
}
