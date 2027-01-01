import type { BrightonTalk } from "@lcxxvi/projections/colour";

/**
 * A name layer at display time (owner decisions of 17 December 2026; owner items 242 to 248). A career with one keeps the
 * generated world's names in its save, its roster packs and the match worker, so every hash stays as it is; what the
 * screens show is swapped here, after it leaves the simulation:
 *
 * - by id: a `name` beside a `playerId`, `teamId` or `groundId` takes the layer's name for that id;
 * - in text: every other string has each fictional name in `text` replaced, whole words only, longest first, in one
 *   pass (so a swapped name is never swapped again). Names that two players share are left out of `text` by whoever
 *   builds it, since text alone cannot tell them apart.
 *
 * Objects that are not plain (array buffers, typed arrays) and the keys in `skip` are passed through unchanged.
 */
export type DisplayNames = {
  ids: Readonly<Record<string, string>>; text: Readonly<Record<string, string>>;
  /** Owner request 22: who in the match the Brighton lines of the lively commentary may be about; absent when nobody and not the club. */
  brighton?: BrightonTalk;
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function displayNameSwapper(names: DisplayNames, skip: ReadonlySet<string> = new Set()): <T>(value: T) => T {
  const ids = new Map(Object.entries(names.ids));
  const text = new Map(Object.entries(names.text).filter(([from, to]) => from !== "" && from !== to));
  const pattern = text.size === 0 ? null
    : new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...text.keys()].sort((a, b) => b.length - a.length).map(escape).join("|")})(?![\\p{L}\\p{N}])`, "gu");
  const swapText = (s: string) => (pattern ? s.replace(pattern, (m) => text.get(m) ?? m) : s);
  const plain = (v: object) => Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null;
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return swapText(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v === null || typeof v !== "object" || !plain(v)) return v;
    const o = v as Record<string, unknown>;
    const byId = [o.playerId, o.teamId, o.groundId].find((id) => typeof id === "string" && ids.has(id)) as string | undefined;
    const out: Record<string, unknown> = {};
    for (const [k, value] of Object.entries(o)) {
      if (skip.has(k)) out[k] = value;
      else if (k === "name" && typeof value === "string" && byId !== undefined) out[k] = ids.get(byId);
      else out[k] = walk(value);
    }
    return out;
  };
  return <T>(value: T) => walk(value) as T;
}

/** Where the career page leaves a match's display names for the match screen, with the match's game id. */
export const TIERED_DISPLAY_NAMES_KEY = "lcxxvi-tiered-display-names";
type LeftNames = DisplayNames & { matchGameId: string };
/** The same, for as long as the page stays open: enough to play the match when the browser keeps nothing for the site. */
let held: LeftNames | null = null;

function isBrightonTalk(x: unknown): x is BrightonTalk {
  const talk = x as BrightonTalk | undefined;
  return typeof talk?.club === "boolean" && Array.isArray(talk.redheads) && talk.redheads.every((r) => typeof r?.id === "string" && typeof r.name === "string" && typeof r.adult === "boolean");
}

/** The display names left for the last three-tier match opened, or null. */
export function readLeftDisplayNames(): LeftNames | null {
  if (held) return held;
  try {
    const raw = localStorage.getItem(TIERED_DISPLAY_NAMES_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<LeftNames>) : null;
    return parsed && typeof parsed.matchGameId === "string" && typeof parsed.ids === "object" && parsed.ids !== null && typeof parsed.text === "object" && parsed.text !== null
      ? { matchGameId: parsed.matchGameId, ids: parsed.ids, text: parsed.text, ...(isBrightonTalk(parsed.brighton) ? { brighton: parsed.brighton } : {}) } : null;
  } catch {
    return null;
  }
}

/** The display names left for the match `matchGameId`, or null (no layer or another match). */
export function readMatchDisplayNames(matchGameId: string | undefined): DisplayNames | null {
  const left = readLeftDisplayNames();
  return left && left.matchGameId === matchGameId ? { ids: left.ids, text: left.text, ...(left.brighton ? { brighton: left.brighton } : {}) } : null;
}

/** Keeps a match's display names (or clears them when the match has none). */
export function writeMatchDisplayNames(matchGameId: string, names: DisplayNames | null | undefined): void {
  held = names ? { matchGameId, ...names } : null;
  try {
    if (names) localStorage.setItem(TIERED_DISPLAY_NAMES_KEY, JSON.stringify(held));
    else localStorage.removeItem(TIERED_DISPLAY_NAMES_KEY);
  } catch { /* the match plays with the names held here; only a reload would lose them */ }
}
