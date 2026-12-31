import type { MatchReviewsView } from "./protocol.js";
import { reviewLine } from "./review-line.js";
import { waitingAppeal, type ReviewSession, type SharedReviewEngine } from "./review-match.js";

/** ADR 053: what the page is given of a match's umpires and reviews, for both formats. It comes with the engines (review-runtime.ts). */
type Seen = Pick<SharedReviewEngine, "seen">;
export type ReviewLines = <E extends { sequence: number }>(session: ReviewSession, events: readonly E[], name: (playerId: string) => string, teamName: (teamId: string) => string) =>
  { events: E[]; reviewWords: (sequence: number) => ReturnType<typeof reviewLine> & { reviewTeam: string } };

/** An answer to the appeal a match waits for: who gives it, and what it is. */
export type ReviewAnswer = Readonly<{ teamId: string; review: boolean; by: "AI" | "SYSTEM" }>;
/**
 * Who answers in the worker's place of the player: the computer captain for its own side; and, when several overs are played at
 * once and the player's side is not sure, the program, which always says no (decision 377). Null: the player is asked.
 */
export function answerFor(session: unknown, computerTeamId: string | null, several: boolean, engine: Pick<SharedReviewEngine, "answers"> | null): ReviewAnswer | null {
  const appeal = waitingAppeal(session);
  if (!appeal) return null;
  const teamId = appeal.reviewTeamId;
  if (teamId === computerTeamId) return { teamId, review: engine!.answers(session as ReviewSession) === true, by: "AI" };
  return several && appeal.feeling === "UNSURE" ? { teamId, review: false, by: "SYSTEM" } : null;
}
/** What the page is told about the umpires and the reviews. An umpire's number stays here: the page has the grade. */
export function reviewsView(session: ReviewSession, engine: Seen): MatchReviewsView {
  const { ends, upstairs } = session.setup.umpires, shown = ({ id, form }: (typeof ends)[number]) => ({ id, form });
  const at = (session.events as { type: string; sequence: number }[]).filter((e) => e.type === "REVIEW_DECIDED").map((e) => e.sequence), { pending, reviewsLeft } = session.core.reviews;
  return {
    umpires: { ends: [shown(ends[0]), shown(ends[1])], upstairs: shown(upstairs) }, left: { ...reviewsLeft },
    pending: pending && structuredClone(pending), seen: structuredClone(engine.seen(session)).map((x, i) => ({ sequence: at[i]!, ...x })),
  };
}
/** For the commentary: the match's entries with each appeal that is over just before its ball, and what to say of it. */
export function withReviewLines<E extends { sequence: number }>(session: ReviewSession, engine: Seen, events: readonly E[], name: (playerId: string) => string, teamName: (teamId: string) => string) {
  const told = new Map(reviewsView(session, engine).seen.map((x) => [x.sequence, x] as const));
  return {
    events: [...events, ...(session.events as unknown as E[]).filter((e) => told.has(e.sequence))].sort((a, b) => a.sequence - b.sequence),
    reviewWords: (sequence: number) => { const x = told.get(sequence)!, side = teamName(x.appeal.reviewTeamId); return { ...reviewLine(x, name, side), reviewTeam: side }; },
  };
}
/** All of it, for the engine that finds the appeals and the computer's answers. */
export const shownBy = (seen: SharedReviewEngine["seen"], answers: SharedReviewEngine["answers"]): Pick<SharedReviewEngine, "answers" | "answer" | "view" | "lines"> => ({
  answers, view: (session) => reviewsView(session, { seen }), lines: (session, events, name, teamName) => withReviewLines(session, { seen }, events, name, teamName),
  answer(session, computerTeamId, several) {
    const a = answerFor(session, computerTeamId, several, { answers });
    return a && { origin: a.by === "AI" ? "AI" : "HUMAN", command: { kind: "REVIEW_DECISION", payload: { teamId: a.teamId, review: a.review }, actorId: a.by === "AI" ? `AI:${a.teamId}` : "SYSTEM" } };
  },
});
