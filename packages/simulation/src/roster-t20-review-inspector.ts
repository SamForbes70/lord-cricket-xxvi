import type { StagedRosterPack } from "@lcxxvi/contracts";
import { replayRosterT20ReviewEvents, rosterT20ReviewMatchAsV5, type RosterT20SessionV4 } from "./roster-t20-review-match.js";
import { inspectUmpiredDelivery, type T20ReviewInspection } from "./t20-review-inspector.js";

/** `inspectT20ReviewDelivery` for a roster pack's match, LC_T20_MATCH_ROSTER_V4. Never throws. */
export const inspectRosterT20ReviewDelivery = (s: Pick<RosterT20SessionV4, "setup" | "events">, pack: StagedRosterPack, sequence: number): T20ReviewInspection =>
  inspectUmpiredDelivery(s.events, sequence, (events) => rosterT20ReviewMatchAsV5(replayRosterT20ReviewEvents(s.setup, pack, events)));
