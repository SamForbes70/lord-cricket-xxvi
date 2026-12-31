import type { SharedReviewEngine } from "./review-match.js";
import { shownBy } from "./review-view.js";
import { captainReviewsODI } from "@lcxxvi/ai/odi-review-captain";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { ODI_MATCH_V3_VERSION, ODI_SETUP_V4_VERSION } from "@lcxxvi/contracts/odi-review";
import { T20_MATCH_V6_VERSION, T20_SETUP_V6_VERSION } from "@lcxxvi/contracts/t20-review";
import { matchUmpiresFor } from "@lcxxvi/data/umpires";
import {
  createODIReviewSession, executeODIReviewCommand, inspectODIReviewDelivery, odiAppealsSeen, odiReviewEventChainManifest, odiReviewMatchAsV2, odiReviewNoteFor, rehydrateODIReviewSession,
  replayODIReviewEvents, validateODIReviewMatchSetup, type ODISessionV3,
} from "@lcxxvi/simulation/odi-review";
import {
  createT20ReviewSession, executeT20ReviewCommand, inspectT20ReviewDelivery, rehydrateT20ReviewSession, replayT20ReviewEvents, t20AppealsSeen, t20ReviewEventChainManifest,
  t20ReviewMatchAsV5, t20ReviewNoteFor, validateT20ReviewMatchSetup, type T20SessionV6,
} from "@lcxxvi/simulation/t20-review";

/** The request the version before it would be set up with. */
type PlainSetup = { setup: { matchId: string } };
/**
 * ADR 053: everything the match worker needs for a match with umpires who can be wrong. A file of its own, fetched only when
 * such a match starts or opens, so that no other match waits for it.
 */
export const REVIEW_ENGINE = Object.freeze({
  engine: T20_MATCH_V6_VERSION, execute: executeT20ReviewCommand, rehydrate: rehydrateT20ReviewSession,
  /** A new match from the set-up of the version before it, with the umpires its own name gives. */
  begin: (setup: PlainSetup, world: Readonly<Uint8Array>, manifest: unknown) =>
    createT20ReviewSession(validateT20ReviewMatchSetup({ ...setup, setupVersion: T20_SETUP_V6_VERSION, umpires: matchUmpiresFor(setup.setup.matchId) }, world, manifest)),
  /** The match replayed from its events, once its commands have been played again and every byte compared. */
  check: (s: T20SessionV6, world: Readonly<Uint8Array>, manifest: unknown) => { rehydrateT20ReviewSession(s, world, manifest); return replayT20ReviewEvents(s.setup, s.events, t20ReviewEventChainManifest(s)); },
  played: t20ReviewMatchAsV5, seen: t20AppealsSeen, inspect: inspectT20ReviewDelivery,
  // What a computer club answers comes from the public note, and nothing else.
  ...shownBy(t20AppealsSeen as SharedReviewEngine["seen"], ((session: T20SessionV6) => { const note = t20ReviewNoteFor(session); return note && captainReviews(note); }) as SharedReviewEngine["answers"]),
});
export type ReviewEngine = typeof REVIEW_ENGINE;

/** The same for a one-day match. */
export const ODI_REVIEW_ENGINE = Object.freeze({
  engine: ODI_MATCH_V3_VERSION, execute: executeODIReviewCommand, rehydrate: rehydrateODIReviewSession,
  begin: (setup: PlainSetup, world: Readonly<Uint8Array>, manifest: unknown) =>
    createODIReviewSession(validateODIReviewMatchSetup({ ...setup, setupVersion: ODI_SETUP_V4_VERSION, umpires: matchUmpiresFor(setup.setup.matchId) }, world, manifest)),
  check: (s: ODISessionV3, world: Readonly<Uint8Array>, manifest: unknown) => { rehydrateODIReviewSession(s, world, manifest); return replayODIReviewEvents(s.setup, s.events, odiReviewEventChainManifest(s)); },
  played: odiReviewMatchAsV2, seen: odiAppealsSeen, inspect: inspectODIReviewDelivery,
  ...shownBy(odiAppealsSeen as SharedReviewEngine["seen"], ((session: ODISessionV3) => { const note = odiReviewNoteFor(session); return note && captainReviewsODI(note); }) as SharedReviewEngine["answers"]),
});
export type ODIReviewEngine = typeof ODI_REVIEW_ENGINE;
/** Each format's, by its name. */
export const REVIEW_ENGINES = Object.freeze({ T20: REVIEW_ENGINE, ODI: ODI_REVIEW_ENGINE });
