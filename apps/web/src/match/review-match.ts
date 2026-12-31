import type { T20ReviewInspection, T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import type { ODISessionV3 } from "@lcxxvi/simulation/odi-review";
import type { MatchReviewsView, PendingAppeal, SeenAppeal } from "./protocol.js";
import type { ReviewLines } from "./review-view.js";

/** ADR 053. No engine is in this file: what is here is what the worker must know before it fetches one. */
type Saved = { setup?: { setupVersion?: unknown } } | null | undefined;
/** A match with umpires who can be wrong: a T20 match or a one-day match. */
export type ReviewSession = T20SessionV6 | ODISessionV3;
/** What both formats' engines do alike (review-runtime.ts). Each takes its own format's match. */
export interface SharedReviewEngine {
  /** The match without its appeals and reviews, as everything that reads the version before it knows it. */
  played(session: ReviewSession): object;
  seen(session: Pick<T20SessionV6, "events"> | Pick<ODISessionV3, "events">): Omit<SeenAppeal, "sequence">[];
  answers(session: ReviewSession): boolean | null;
  /** The command for an answer the worker gives by itself (answerFor), or null when the player is asked. */
  answer(session: ReviewSession, computerTeamId: string | null, several: boolean): { origin: "AI" | "HUMAN"; command: { kind: "REVIEW_DECISION"; payload: { teamId: string; review: boolean }; actorId: string } } | null;
  inspect(session: ReviewSession, sequence: number): T20ReviewInspection;
  /** What the page is told about the umpires and the reviews. */
  view(session: ReviewSession): MatchReviewsView;
  /** What the commentary is given of them. */
  lines: ReviewLines;
}
/** The engine the worker fetched for a controller, which cannot go on without it. */
export function loadedEngine<E>(reviews: (() => E | null) | undefined): E {
  const engine = reviews?.();
  if (!engine) throw new Error("The engine for this match has not loaded. Reload the page.");
  return engine;
}
/** Whether it is a career match on a roster pack with those umpires (ADR 054), which has an engine of its own and the parts of a T20 match. */
export const isRosterReviewMatch = (raw: unknown): boolean => (raw as Saved)?.setup?.setupVersion === "LC_T20_ROSTER_SETUP_V4";
/** Whether a match, saved or open, is played with umpires who can be wrong. A caller that holds one format says which. */
export const isReviewMatch = <S extends ReviewSession = ReviewSession>(raw: unknown): raw is S => ["LC_T20_SETUP_V6", "LC_ODI_SETUP_V4", "LC_T20_ROSTER_SETUP_V4"].includes((raw as Saved)?.setup?.setupVersion as string);
/** The appeal a match waits for an answer to, or null. */
export const waitingAppeal = (session: unknown): PendingAppeal | null => (isReviewMatch(session) ? session.core.reviews.pending : null);

/** Whether a player's request is the program's own "no" to a review, for the player's side: the one command it may give in their place. */
export const isSkippedReview = (cmd: { kind: string; actorId: string; payload: unknown }, origin: "HUMAN" | "AI"): boolean =>
  cmd.kind === "REVIEW_DECISION" && cmd.actorId === "SYSTEM" && !(cmd.payload as { review: boolean }).review && origin === "HUMAN";

/** The view without reviews of each open match, made once: `session` is replaced and never changed. */
const VIEWS = new WeakMap<object, object>();
/** The match as everything that reads a T20 or a one-day match knows it, without its appeals and reviews. Any other match is itself. */
export function playedMatch<S extends object>(session: S, engine: Pick<SharedReviewEngine, "played"> | null): S {
  if (!isReviewMatch(session)) return session;
  let view = VIEWS.get(session);
  if (!view) { view = engine!.played(session); VIEWS.set(session, view); }
  return view as S;
}
