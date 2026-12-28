/**
 * LC_UNUSUAL_MOMENT_DRAW_V1: which matches stop for something unusual, which moment it is and after which over. All of it is
 * worked out from names a match already has, and uses none of its random numbers. In V1 a moment is a picture only and the
 * match is never told. Keep the answers as they are: older matches still use them. V2 (./draw-v2.ts) builds on them.
 */
export const UNUSUAL_VERSION = "LC_UNUSUAL_MOMENT_DRAW_V1";
/** One moment in this many matches, planned for one of the first `UNUSUAL_SLOTS` so that it can still move on inside its block. */
export const UNUSUAL_ONE_IN = 23, UNUSUAL_SLOTS = 17;
const ROUNDS = 14;
export type MomentFormat = "T20" | "ODI" | "RED_BALL";

export function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}
/** One match in about this many has an uninvited runner. */
export const STREAKER_ONE_IN = 27;
/** The ball after which someone in a barrel runs on, or null, as in most matches. It comes from the match's own public name; it is a picture only and the match never hears of it. */
export function streakerBall(matchId: string | undefined): number | null {
  if (!matchId || hashOf(`streaker|${matchId}`) % STREAKER_ONE_IN !== 0) return null;
  return 14 + (hashOf(`streaker-ball|${matchId}`) % 70);
}

/** Only the lights care what kind of match it is: a five-day match is played by day. */
export const fits = (id: string, format: MomentFormat): boolean => id !== "lights" || format !== "RED_BALL";
const draw = (what: string, key: string, n: number) => hashOf(`${UNUSUAL_VERSION}|${what}|${key}`) % n;

/** The club's match number since the career began, counted from 1, or null when the launch does not say. Later seasons end in their number; a career of one season has none. */
export function careerMatchNumber(launch: { seasonId?: unknown; roundNumber?: unknown }): number | null {
  const { seasonId, roundNumber: round } = launch;
  if (typeof seasonId !== "string" || typeof round !== "number" || !Number.isInteger(round) || round < 1 || round > ROUNDS) return null;
  return (Number(/-s(\d{3,})$/.exec(seasonId)?.[1] ?? 1) - 1) * ROUNDS + round;
}
/** Where match `n` of a career stands: its block of 23, its place in it from 0, and the place the block's moment is planned for. */
export const careerPlace = (saveId: string, n: number) => { const block = Math.floor((n - 1) / UNUSUAL_ONE_IN); return { block, place: (n - 1) % UNUSUAL_ONE_IN, slot: draw("slot", `${saveId}|${block}`, UNUSUAL_SLOTS) }; };
/** Every career goes through the whole list in an order of its own before anything comes back. */
export const careerOrderOf = <Id extends string>(ids: readonly Id[], saveId: string): Id[] => ids.map((id) => [hashOf(`${UNUSUAL_VERSION}|order|${saveId}|${id}`), id] as const).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(([, id]) => id);
/** The moment of a career's block of matches: the next in its order that this kind of match can have. */
export function careerChoice<Id extends string>(order: readonly Id[], block: number, format: MomentFormat): Id | null {
  for (let i = 0; i < order.length; i += 1) { const id = order[(block + i) % order.length]!; if (fits(id, format)) return id; }
  return null;
}

/** A block's moment that the runner pushed out of its match, and the match that has it now. */
export type Owed = { block: number; match: string | null };
export type Notes = { read: (saveId: string) => Owed | null; write: (saveId: string, owed: Owed) => void };

function careerMoment<Id extends string>(ids: readonly Id[], saveId: string, n: number, match: string, format: MomentFormat, notes: Notes): Id | null {
  const { block, place, slot } = careerPlace(saveId, n), taken = streakerBall(match) !== null;
  if (place < slot) return null;
  if (place === slot) { if (taken) notes.write(saveId, { block, match: null }); }
  else {
    const owed = notes.read(saveId);
    if (taken || owed?.block !== block || (owed.match !== null && owed.match !== match)) return null;
    if (owed.match === null) notes.write(saveId, { block, match });
  }
  return taken ? null : careerChoice(careerOrderOf(ids, saveId), block, format);
}
function singleMoment<Id extends string>(ids: readonly Id[], match: string, key: string, format: MomentFormat): Id | null {
  if (draw("match", key, UNUSUAL_ONE_IN) !== 0 || streakerBall(match) !== null) return null;
  const list = ids.filter((id) => fits(id, format));
  return list[draw("which", key, list.length)]!;
}

/** The innings, counted from 0, and the completed over after which the moment is planned. */
export type MomentPlan<Id extends string = string> = { id: Id; innings: number; over: number };
const OVERS: Record<MomentFormat, readonly [readonly [number, number], readonly [number, number]]> = { T20: [[4, 16], [4, 10]], ODI: [[8, 40], [8, 25]], RED_BALL: [[10, 70], [10, 70]] };
export function planMoment<Id extends string>(id: Id, format: MomentFormat, key: string): MomentPlan<Id> {
  // The lamps are on for the second innings of a one-day match.
  const innings = id === "lights" && format === "ODI" ? 1 : draw("innings", key, 2), [from, to] = OVERS[format][innings as 0 | 1];
  return { id, innings, over: from + draw("over", key, to - from + 1) };
}

export type MomentMatch = { matchId?: string | undefined; format: MomentFormat; ground: string; teams: readonly { id: string }[] };
export type MomentLaunch = { matchId?: unknown; saveId?: unknown; seasonId?: unknown; roundNumber?: unknown } | null;
/** The moment of a match that belongs to no career, or null, as in most. Scenarios always have the same name, so they have none, and nor does any match whose name is of another kind. */
export function singleMomentFor<Id extends string>(ids: readonly Id[], view: MomentMatch): MomentPlan<Id> | null {
  // Every tournament names its matches the same way, so the clubs and the ground are part of the draw.
  const match = view.matchId ?? "", key = /^match-[0-9a-f]{24}$/.test(match) ? match : /^tour-m\d+$/.test(match) ? [match, view.ground, ...view.teams.map((t) => t.id)].join("|") : null;
  const id = key && singleMoment(ids, match, key, view.format);
  return id && key ? planMoment(id, view.format, key) : null;
}
/** V1's whole answer. Careers have exactly one moment in every 23 matches; an exhibition or a tournament match takes its own chance. */
export function momentV1<Id extends string>(ids: readonly Id[], view: MomentMatch, launch: MomentLaunch, notes: Notes): MomentPlan<Id> | null {
  const match = view.matchId ?? "";
  if (launch && launch.matchId === match && typeof launch.saveId === "string") {
    const n = careerMatchNumber(launch), id = n === null ? null : careerMoment(ids, launch.saveId, n, match, view.format, notes);
    return id && planMoment(id, view.format, `${launch.saveId}|${match}`);
  }
  return singleMomentFor(ids, view);
}
