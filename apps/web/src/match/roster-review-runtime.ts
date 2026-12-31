import { captainReviews } from "@lcxxvi/ai/review-captain";
import type { StagedRosterPack } from "@lcxxvi/contracts";
import {
  createRosterT20ReviewSession, executeRosterT20ReviewCommand, inspectRosterT20ReviewDelivery, rehydrateRosterT20ReviewSession, replayRosterT20ReviewEvents, rosterT20AppealsSeen,
  rosterT20ReviewEventChainManifest, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4,
} from "@lcxxvi/simulation/roster-t20-review";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { reviewLine } from "./review-line.js";
import type { ReviewReader } from "./review-runtime.js";

/** A match on a roster pack has every part a reader of a V6 match reads: only its set-up and its engine's name differ. */
const own = (session: Pick<T20SessionV6, "events">) => session as unknown as RosterT20SessionV4, shown = (session: RosterT20SessionV4) => session as unknown as T20SessionV6;
const reader: ReviewReader = {
  execute: (session, raw) => { const done = executeRosterT20ReviewCommand(own(session), raw); return { ...done, session: shown(done.session) }; },
  asV5: (session) => rosterT20ReviewMatchAsV5(own(session)), seen: (session) => rosterT20AppealsSeen(own(session)), line: reviewLine,
  answers: (session) => { const note = rosterT20ReviewNoteFor(own(session)); return note && captainReviews(note); },
};
/** ADR 054: review-runtime.ts for a three-tier career's match. A file of its own, fetched only when such a match starts, opens or is added to its career. */
export const ROSTER_REVIEW_ENGINE = Object.freeze({
  ...reader,
  create: (pack: StagedRosterPack, request: object) => shown(createRosterT20ReviewSession(pack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", ...request })),
  rehydrate: (raw: unknown, pack: StagedRosterPack) => shown(rehydrateRosterT20ReviewSession(raw, pack)),
  replay: (session: T20SessionV6, pack: StagedRosterPack) => shown(replayRosterT20ReviewEvents(own(session).setup, pack, session.events, rosterT20ReviewEventChainManifest(own(session)))),
  inspect: (session: T20SessionV6, pack: StagedRosterPack, sequence: number) => inspectRosterT20ReviewDelivery(own(session), pack, sequence),
});
export type RosterReviewEngine = typeof ROSTER_REVIEW_ENGINE;
