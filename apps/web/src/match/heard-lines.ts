/**
 * Which of the commentators' lines this browser has already shown or played, so the next match can choose others
 * (docs/pavilion/step13/COMMENTARY_VARIETY.md). It is kept in the browser beside the commentary settings, in no saved
 * match or career, and "Reset game data" clears it with them (the backup taken first copies it, as it copies every setting). If it is missing, damaged or blocked, everything counts as new.
 *
 * The words of a match must not change once said, so a match never sees what is heard after it was first opened: it keeps the
 * number the counter stood at then, and only what was heard up to that number counts for it, whenever it is opened again.
 */
const KEY = "lcxxvi-commentary-heard";
const VERSION = 1;
/** Matches whose number is kept. One older than these is treated as new if it is opened again. */
export const MATCHES_KEPT = 60;
/** Far more lines than there are; a limit on what a damaged or strange copy can grow to. */
const LINES_KEPT = 6000;

interface Heard {
  /** The number the next match opened will get as its own. */
  next: number;
  /** Matches opened, oldest first, each with its number. */
  matches: [string, number][];
  /** For each line, the numbers it was heard at, rising. */
  lines: Map<string, number[]>;
}

const whole = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

function read(): Heard {
  const heard: Heard = { next: 1, matches: [], lines: new Map() };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as { v?: unknown; n?: unknown; m?: unknown; l?: unknown } | null;
    if (!kept || kept.v !== VERSION || !whole(kept.n) || !Array.isArray(kept.m) || typeof kept.l !== "object" || kept.l === null) return heard;
    for (const row of kept.m as unknown[]) if (Array.isArray(row) && typeof row[0] === "string" && whole(row[1])) heard.matches.push([row[0], row[1]]);
    for (const [line, at] of Object.entries(kept.l)) if (Array.isArray(at)) {
      const numbers = at.filter(whole).sort((a, b) => a - b);
      if (numbers.length > 0) heard.lines.set(line, numbers);
    }
    // A number may only grow, whatever has happened to the copy that was kept.
    heard.next = Math.max(kept.n, 1, ...heard.matches.map(([, at]) => at + 1), ...[...heard.lines.values()].map((at) => at.at(-1)!));
  } catch {
    return { next: 1, matches: [], lines: new Map() };
  }
  return heard;
}

function write(heard: Heard): void {
  heard.matches = heard.matches.slice(-MATCHES_KEPT);
  // No match kept can ask about a time before the oldest of them, so of the earlier numbers only the latest matters.
  const oldest = heard.matches[0]?.[1] ?? heard.next;
  let rows = [...heard.lines].map(([line, at]): [string, number[]] => [line, at.filter((n, i) => n > oldest || !(at[i + 1]! <= oldest))]);
  if (rows.length > LINES_KEPT) rows = rows.sort((a, b) => b[1].at(-1)! - a[1].at(-1)!).slice(0, LINES_KEPT);
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, n: heard.next, m: heard.matches, l: Object.fromEntries(rows) }));
  } catch {
    /* it is only a memory: without it the commentators choose as if nothing had been heard */
  }
}

/** The match on the screen: held here so that nothing another tab does to the store can change its words. */
let open: { match: string; at: number; before: ReadonlyMap<string, number>; told: Set<string> } | null = null;

/** What had been heard before this match was first opened: each line and when. The same map for as long as it is on screen. */
export function heardBefore(match: string): ReadonlyMap<string, number> {
  if (open?.match === match) return open.before;
  const heard = read();
  let at = heard.matches.find(([id]) => id === match)?.[1];
  if (at === undefined) {
    at = heard.next;
    heard.next += 1;
    heard.matches.push([match, at]);
    write(heard);
  }
  const before = new Map<string, number>();
  for (const [line, numbers] of heard.lines) {
    const last = numbers.filter((n) => n <= at!).at(-1);
    if (last !== undefined) before.set(line, last);
  }
  open = { match, at, before, told: new Set() };
  return before;
}

/** These lines of the match on screen have now been shown or played. */
export function markHeard(match: string, lines: readonly string[]): void {
  if (open?.match !== match) return;
  const { at, told } = open;
  const news = lines.filter((line) => !told.has(line));
  if (news.length === 0) return;
  for (const line of news) told.add(line);
  const heard = read();
  let changed = false;
  for (const line of news) {
    const numbers = heard.lines.get(line) ?? [];
    if ((numbers.at(-1) ?? 0) > at) continue;
    // Later than the number of every match opened so far, so that none of them sees it.
    heard.lines.set(line, [...numbers, Math.max(heard.next, at + 1)]);
    changed = true;
  }
  if (changed) write(heard);
}
