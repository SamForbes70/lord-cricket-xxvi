import type { DeliveryHighlightCue } from "@lcxxvi/contracts";
import { toWorld } from "../stadium/camera.js";

/**
 * Which balls get a replay. The choice is made from a hash of the ball's own recorded event, so it is the same however
 * the match is watched, uses none of the match's random numbers and needs nothing stored.
 */
export type ReplayKind = "SIX" | "BOWLED" | "LBW" | "CAUGHT" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "DROP";
/** One in this many of each kind is shown again. Rare ways to be out are always worth another look. */
export const ONE_IN: Record<ReplayKind, number> = { SIX: 3, BOWLED: 3, LBW: 5, CAUGHT: 3, RUN_OUT: 1, STUMPED: 1, HIT_WICKET: 1, DROP: 3 };
/** Balls that must pass between two replays, unless the second is one that is always shown. */
export const REPLAY_GAP = 6;

type Cue = Pick<DeliveryHighlightCue, "sequence" | "deliveryIndex" | "eventHash" | "inningsIndex" | "boundary" | "dismissalKind" | "fieldOutcome" | "trajectory" | "targetPoint" | "sectorStatus">;

export function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}
export function replayKind(cue: Pick<Cue, "boundary" | "dismissalKind" | "fieldOutcome">): ReplayKind | null {
  if (cue.dismissalKind) return cue.dismissalKind;
  if (cue.boundary === "SIX") return "SIX";
  return cue.fieldOutcome === "DROP" ? "DROP" : null;
}
const picked = (cue: Cue, hatTrick: boolean): boolean => {
  const kind = replayKind(cue);
  return kind !== null && (hatTrick || hashOf(`replay|${cue.eventHash}|${cue.sequence}`) % ONE_IN[kind] === 0);
};

/** The replay for this ball, or null. `recent` is the recorded balls before it, in any order. */
export function replayFor(cue: Cue, recent: readonly Cue[], hatTrick = false): ReplayKind | null {
  const kind = replayKind(cue);
  if (!kind || !picked(cue, hatTrick)) return null;
  if (hatTrick || ONE_IN[kind] === 1) return kind;
  const crowded = recent.some((c) => c.inningsIndex === cue.inningsIndex && c.sequence < cue.sequence && cue.deliveryIndex - c.deliveryIndex < REPLAY_GAP && picked(c, false));
  return crowded ? null : kind;
}

/**
 * Where the ball went, as recorded: `x` from -1 on the left to 1 on the right as seen from behind the batter, `front`
 * true towards the bowler's end. Straight ahead when no direction was recorded.
 */
export function directionOf(cue: Pick<Cue, "targetPoint" | "sectorStatus">): { x: number; front: boolean } {
  if (cue.sectorStatus !== "RECORDED_SECTOR") return { x: 0, front: true };
  const w = toWorld({ x: cue.targetPoint.x10 / 10, y: cue.targetPoint.y10 / 10 }), r = Math.hypot(w.x, w.z) || 1;
  return { x: w.x / r, front: w.z >= 0 };
}

/** One match in about this many has an uninvited runner. */
export const STREAKER_ONE_IN = 27;
/**
 * The ball after which someone in a barrel runs on, or null, as in most matches. It comes from the match's own public
 * name, so the same match always gives the same answer; it is a picture only and the match never hears of it.
 */
export function streakerBall(matchId: string | undefined): number | null {
  if (!matchId || hashOf(`streaker|${matchId}`) % STREAKER_ONE_IN !== 0) return null;
  return 14 + (hashOf(`streaker-ball|${matchId}`) % 70);
}
