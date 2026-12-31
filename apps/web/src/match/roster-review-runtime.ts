import { captainReviews } from "@lcxxvi/ai/review-captain";
import type { StagedRosterPack } from "@lcxxvi/contracts";
import {
  createRosterT20ReviewSession, executeRosterT20ReviewCommand, inspectRosterT20ReviewDelivery, rehydrateRosterT20ReviewSession, replayRosterT20ReviewEvents, rosterT20AppealsSeen,
  rosterT20ReviewEventChainManifest, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4,
} from "@lcxxvi/simulation/roster-t20-review";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import type { SharedReviewEngine } from "./review-match.js";
import { shownBy } from "./review-view.js";

/** A match on a roster pack has every part a reader of a V6 match reads: only its set-up and its engine's name differ. */
const own = (session: unknown) => session as RosterT20SessionV4, shown = (session: RosterT20SessionV4) => session as unknown as T20SessionV6;
const seen: SharedReviewEngine["seen"] = (session) => rosterT20AppealsSeen(own(session));
/** ADR 054: review-runtime.ts for a three-tier career's match. A file of its own, fetched only when such a match starts, opens or is added to its career. */
export const ROSTER_REVIEW_ENGINE = Object.freeze({
  execute: (session: T20SessionV6, raw: unknown) => { const done = executeRosterT20ReviewCommand(own(session), raw); return { ...done, session: shown(done.session) }; },
  begin: (pack: StagedRosterPack, request: object) => shown(createRosterT20ReviewSession(pack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", ...request })),
  rehydrate: (raw: unknown, pack: StagedRosterPack) => shown(rehydrateRosterT20ReviewSession(raw, pack)),
  /** The match replayed from its events, once its commands have been played again and every byte compared. */
  check: (session: T20SessionV6, pack: StagedRosterPack) => {
    rehydrateRosterT20ReviewSession(own(session), pack);
    return shown(replayRosterT20ReviewEvents(own(session).setup, pack, own(session).events, rosterT20ReviewEventChainManifest(own(session))));
  },
  played: (session: object) => rosterT20ReviewMatchAsV5(own(session)), seen,
  inspect: (session: unknown, pack: StagedRosterPack, sequence: number) => inspectRosterT20ReviewDelivery(own(session), pack, sequence),
  // What a computer club answers comes from the public note, and nothing else.
  ...shownBy(seen, (session) => { const note = rosterT20ReviewNoteFor(own(session)); return note && captainReviews(note); }),
});
export type RosterReviewEngine = typeof ROSTER_REVIEW_ENGINE;
