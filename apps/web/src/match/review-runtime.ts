import { reviewLine } from "./review-line.js";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { matchUmpiresFor } from "@lcxxvi/data/umpires";
import {
  createT20ReviewSession, executeT20ReviewCommand, inspectT20ReviewDelivery, rehydrateT20ReviewSession, replayT20ReviewEvents, t20AppealsSeen, t20ReviewEventChainManifest,
  t20ReviewMatchAsV5, t20ReviewNoteFor, validateT20ReviewMatchSetup,
} from "@lcxxvi/simulation/t20-review";

/**
 * ADR 053: everything the match worker needs for a match with umpires who can be wrong. A file of its own, fetched only when
 * such a match starts or opens, so that no other match waits for it.
 */
export const REVIEW_ENGINE = Object.freeze({
  umpiresFor: matchUmpiresFor, validate: validateT20ReviewMatchSetup, create: createT20ReviewSession, execute: executeT20ReviewCommand,
  replay: replayT20ReviewEvents, chain: t20ReviewEventChainManifest, rehydrate: rehydrateT20ReviewSession,
  asV5: t20ReviewMatchAsV5, seen: t20AppealsSeen, inspect: inspectT20ReviewDelivery,
  /** An appeal in words, for the commentary. */
  line: reviewLine,
  /** What a computer club answers: from the public note, and nothing else. */
  answers: (session: Parameters<typeof t20ReviewNoteFor>[0]): boolean | null => { const note = t20ReviewNoteFor(session); return note && captainReviews(note); },
});
export type ReviewEngine = typeof REVIEW_ENGINE;
/** What reading and playing an open match needs: the same for a career's match (roster-review-runtime.ts). */
export type ReviewReader = Pick<ReviewEngine, "execute" | "asV5" | "seen" | "line" | "answers">;
