import type { View } from "../match/protocol.js";
import { hashOf, streakerBall } from "./moments.js";

/**
 * LC_UNUSUAL_MOMENT_DRAW_V1: which matches stop for something unusual, which moment it is and after which over. All of it
 * is worked out from names the page already holds. It uses none of the match's random numbers, the match is never told,
 * and the design is docs/pavilion/step13/UNUSUAL_MOMENTS_DESIGN.md. Keep this list as it is: a later wave needs a V2.
 */
export const UNUSUAL_VERSION = "LC_UNUSUAL_MOMENT_DRAW_V1";
/** One moment in this many matches, planned for one of the first `UNUSUAL_SLOTS` so that it can still move on inside its block. */
export const UNUSUAL_ONE_IN = 23, UNUSUAL_SLOTS = 17;
const ROUNDS = 14;

export const MOMENTS = {
  bees: { place: "Chester-le-Street", year: "2019", label: "Play stops. A swarm of bees has come to the match.", report: "Bees stopped play" },
  toast: { place: "Brisbane", year: "2017/18", label: "Play stops. Burnt toast has set off the fire alarm.", report: "Burnt toast stopped play" },
  hedgehog: { place: "Gloucester", year: "1957", label: "Play stops. A hedgehog is walking across the pitch.", report: "A hedgehog stopped play" },
  dog: { place: "Bready", year: "2021", label: "Play stops. A dog has the ball.", report: "A dog stopped play and gave the ball back" },
  sprinklers: { place: "Dehradun", year: "2019", label: "Play stops. The sprinklers have come on.", report: "The sprinklers stopped play" },
  lights: { place: "Cuttack", year: "2025", label: "Play stops. The lights have gone out.", report: "The lights went out" },
  balloon: { place: "Lurgashall", year: "2023", label: "Play stops. A hot air balloon is landing on the ground.", report: "A hot air balloon stopped play" },
  squirrel: { place: "Cape Town", year: "2016", label: "Play stops. A squirrel is running between the wickets.", report: "A squirrel stopped play" },
  tent: { place: "Canterbury", year: "2015", label: "Play stops. Somebody has put up a tent on the outfield.", report: "A tent on the outfield stopped play" },
  car: { place: "India", year: "2017", label: "Play stops. A lost driver is on the outfield.", report: "A lost driver stopped play" },
  proposal: { place: "Manchester", year: "2021", label: "Play stops. There is a proposal in the stand.", report: "A proposal in the stand stopped play, and the answer was yes" },
} as const;
export type MomentId = keyof typeof MOMENTS;
export const MOMENT_IDS = Object.keys(MOMENTS) as MomentId[];

type Format = View["format"];
/** Only the lights care what kind of match it is: a five-day match is played by day. */
const fits = (id: MomentId, format: Format) => id !== "lights" || format !== "RED_BALL";
const draw = (what: string, key: string, n: number) => hashOf(`${UNUSUAL_VERSION}|${what}|${key}`) % n;

/** The club's match number since the career began, counted from 1, or null when the launch does not say. Later seasons end in their number; a career of one season has none. */
export function careerMatchNumber(launch: { seasonId?: unknown; roundNumber?: unknown }): number | null {
  const { seasonId, roundNumber: round } = launch;
  if (typeof seasonId !== "string" || typeof round !== "number" || !Number.isInteger(round) || round < 1 || round > ROUNDS) return null;
  return (Number(/-s(\d{3,})$/.exec(seasonId)?.[1] ?? 1) - 1) * ROUNDS + round;
}
/** Every career goes through the whole list in an order of its own before anything comes back. */
export const careerOrder = (saveId: string): MomentId[] => MOMENT_IDS.map((id) => [hashOf(`${UNUSUAL_VERSION}|order|${saveId}|${id}`), id] as const).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(([, id]) => id);
/** Where match `n` of a career stands: its block of 23, its place in it from 0, and the place the block's moment is planned for. */
export const careerPlace = (saveId: string, n: number) => { const block = Math.floor((n - 1) / UNUSUAL_ONE_IN); return { block, place: (n - 1) % UNUSUAL_ONE_IN, slot: draw("slot", `${saveId}|${block}`, UNUSUAL_SLOTS) }; };

/** A block's moment that the runner pushed out of its match, and the match that has it now. */
export type Owed = { block: number; match: string | null };
export type Notes = { read: (saveId: string) => Owed | null; write: (saveId: string, owed: Owed) => void };

function careerMoment(saveId: string, n: number, match: string, format: Format, notes: Notes): MomentId | null {
  const { block, place, slot } = careerPlace(saveId, n), order = careerOrder(saveId), taken = streakerBall(match) !== null;
  if (place < slot) return null;
  if (place === slot) { if (taken) notes.write(saveId, { block, match: null }); }
  else {
    const owed = notes.read(saveId);
    if (taken || owed?.block !== block || (owed.match !== null && owed.match !== match)) return null;
    if (owed.match === null) notes.write(saveId, { block, match });
  }
  if (taken) return null;
  for (let i = 0; i < order.length; i += 1) { const id = order[(block + i) % order.length]!; if (fits(id, format)) return id; }
  return null;
}
function singleMoment(match: string, key: string, format: Format): MomentId | null {
  if (draw("match", key, UNUSUAL_ONE_IN) !== 0 || streakerBall(match) !== null) return null;
  const list = MOMENT_IDS.filter((id) => fits(id, format));
  return list[draw("which", key, list.length)]!;
}

/** The innings, counted from 0, and the completed over after which the moment is planned. */
export type Plan = { id: MomentId; innings: number; over: number };
const OVERS: Record<Format, readonly [readonly [number, number], readonly [number, number]]> = { T20: [[4, 16], [4, 10]], ODI: [[8, 40], [8, 25]], RED_BALL: [[10, 70], [10, 70]] };
function plan(id: MomentId, format: Format, key: string): Plan {
  // The lamps are on for the second innings of a one-day match.
  const innings = id === "lights" && format === "ODI" ? 1 : draw("innings", key, 2), [from, to] = OVERS[format][innings as 0 | 1];
  return { id, innings, over: from + draw("over", key, to - from + 1) };
}

export type MomentMatch = { matchId?: string | undefined; format: Format; ground: string; teams: readonly { id: string }[] };
export type MomentLaunch = { matchId?: unknown; saveId?: unknown; seasonId?: unknown; roundNumber?: unknown } | null;
/**
 * The moment planned for a match, or null, as in most. Careers have exactly one in every 23 matches; an exhibition or a
 * tournament match takes its own chance. Scenarios always have the same name, so they have none, and nor does any match
 * whose name is of another kind.
 */
export function unusualFor(view: MomentMatch, launch: MomentLaunch, notes: Notes): Plan | null {
  const match = view.matchId ?? "";
  if (launch && launch.matchId === match && typeof launch.saveId === "string") {
    const n = careerMatchNumber(launch), id = n === null ? null : careerMoment(launch.saveId, n, match, view.format, notes);
    return id && plan(id, view.format, `${launch.saveId}|${match}`);
  }
  // Every tournament names its matches the same way, so the clubs and the ground are part of the draw.
  const key = /^match-[0-9a-f]{24}$/.test(match) ? match : /^tour-m\d+$/.test(match) ? [match, view.ground, ...view.teams.map((t) => t.id)].join("|") : null, id = key && singleMoment(match, key, view.format);
  return id && key ? plan(id, view.format, key) : null;
}

/** The page copy of this tab's career match (`LAUNCH_KEY` in career/match-handoff.ts), read only to learn which match of which career it is. */
export function pageLaunch(): MomentLaunch { try { return JSON.parse(sessionStorage.getItem("lcxxvi-career-match-launch") ?? "null") as MomentLaunch; } catch { return null; } }

const OWED = "lcxxvi-moment-owed";
/** The one thing that is remembered, in this browser and beside no save. Without storage a pushed-out moment is lost, and nothing else changes. */
export const browserNotes: Notes = {
  read: (saveId) => { try { const o = JSON.parse(localStorage.getItem(JSON.stringify([OWED, saveId])) ?? "null") as Owed | null; return o && Number.isInteger(o.block) && (o.match === null || typeof o.match === "string") ? o : null; } catch { return null; } },
  write: (saveId, owed) => { try { localStorage.setItem(JSON.stringify([OWED, saveId]), JSON.stringify(owed)); } catch { /* blocked storage */ } },
};

const SHOWN = "lcxxvi-moment-shown";
export type Shown = { match: string; id: MomentId; innings: number; over: number };
/** Kept in this tab for the line in the end-of-match report. Only a moment the player was shown is in it. */
export function noteShown(shown: Shown): void { try { sessionStorage.setItem(SHOWN, JSON.stringify(shown)); } catch { /* blocked storage */ } }
export function shownIn(match: string | undefined): Shown | null {
  try { const s = JSON.parse(sessionStorage.getItem(SHOWN) ?? "null") as Shown | null; return s && match && s.match === match && Object.hasOwn(MOMENTS, s.id) ? s : null; } catch { return null; }
}
const ORDINAL = ["first", "second", "third", "fourth"] as const;
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const reportLine = (s: Shown): string => `${MOMENTS[s.id].report}. It was after the ${nth(s.over)} over of the ${ORDINAL[s.innings] ?? "last"} innings, and no overs were lost.`;
