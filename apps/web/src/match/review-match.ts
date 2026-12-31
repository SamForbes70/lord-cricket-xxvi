import type { T20Session } from "@lcxxvi/simulation";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import type { T20AppealEvent } from "@lcxxvi/contracts/t20-review";
import type { MatchReviewsView } from "./protocol.js";
import type { ReviewReader } from "./review-runtime.js";

/** ADR 053. No engine is in this file: what is here is what the worker must know before it fetches one. */
type Saved = { setup?: { setupVersion?: unknown } } | null | undefined;
/** Whether it is a career match on a roster pack with those umpires (ADR 054), which has an engine of its own. */
export const isRosterReviewMatch = (raw: unknown): boolean => (raw as Saved)?.setup?.setupVersion === "LC_T20_ROSTER_SETUP_V4";
/** Whether a match, saved or open, is played with umpires who can be wrong. Both kinds have the same parts for a reader. */
export const isReviewMatch = (raw: unknown): raw is T20SessionV6 => (raw as Saved)?.setup?.setupVersion === "LC_T20_SETUP_V6" || isRosterReviewMatch(raw);
/** The appeal a match waits for an answer to, or null. */
export const waitingAppeal = (session: unknown): T20AppealEvent | null => (isReviewMatch(session) ? session.core.reviews.pending : null);

/** An answer to the appeal a match waits for: who gives it, and what it is. */
export type ReviewAnswer = Readonly<{ teamId: string; review: boolean; by: "AI" | "SYSTEM" }>;
/**
 * Who answers in the worker's place of the player: the computer captain for its own side; and, when several overs are played at
 * once and the player's side is not sure, the program, which always says no (decision 377). Null: the player is asked.
 */
export function answerFor(session: unknown, computerTeamId: string | null, several: boolean, engine: Pick<ReviewReader, "answers"> | null): ReviewAnswer | null {
  const appeal = waitingAppeal(session);
  if (!appeal) return null;
  const teamId = appeal.reviewTeamId;
  if (teamId === computerTeamId) return { teamId, review: engine!.answers(session as T20SessionV6) === true, by: "AI" };
  return several && appeal.feeling === "UNSURE" ? { teamId, review: false, by: "SYSTEM" } : null;
}

/** What the page is told about the umpires and the reviews. An umpire's number stays here: the page has the grade. */
export function reviewsView(session: T20SessionV6, engine: Pick<ReviewReader, "seen">): MatchReviewsView {
  const { ends, upstairs } = session.setup.umpires, shown = ({ id, form }: (typeof ends)[number]) => ({ id, form });
  const at = session.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => e.sequence), { pending, reviewsLeft } = session.core.reviews;
  return {
    umpires: { ends: [shown(ends[0]), shown(ends[1])], upstairs: shown(upstairs) }, left: { ...reviewsLeft },
    pending: pending && structuredClone(pending), seen: structuredClone(engine.seen(session)).map((x, i) => ({ sequence: at[i]!, ...x })),
  };
}

/** The V5 view of each open match, made once: `session` is replaced and never changed. */
const VIEWS = new WeakMap<object, T20Session>();
/** The match as everything that reads a T20 match knows it, without its appeals and reviews. Any other match is itself. */
export function playedMatch<S extends object>(session: S, engine: Pick<ReviewReader, "asV5"> | null): S {
  if (!isReviewMatch(session)) return session;
  let view = VIEWS.get(session);
  if (!view) { view = engine!.asV5(session) as T20Session; VIEWS.set(session, view); }
  return view as unknown as S;
}
