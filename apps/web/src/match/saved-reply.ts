import { canonicalJson } from "@lcxxvi/contracts";
import { MATCH_SAVED_REPLY_SLIM_VERSION, MatchSavedReplySlimV1Schema, type MatchSavedReplySlimV1 } from "@lcxxvi/contracts/match-saved-reply";

/**
 * Owner decision 198 (docs/pavilion/SLIM_SAVED_REPLIES.md): the reply a new match command record keeps, as its
 * `responseJson`. It is the controller's reply without the match view and catalogue (and without anything else the
 * reply carries for the page), marked LC_MATCH_SAVED_REPLY_SLIM_V1, so it grows with nothing in the match. The result is
 * validated against MatchSavedReplySlimV1Schema. Nothing in the game reads a stored reply back.
 */
export function slimMatchReplyJson(response: {
  version: string;
  requestId: string;
  revision: number;
  pins: unknown;
  error: string | null;
  verification: unknown;
}): string {
  const slim: MatchSavedReplySlimV1 = MatchSavedReplySlimV1Schema.parse({
    savedReplyVersion: MATCH_SAVED_REPLY_SLIM_VERSION,
    version: response.version,
    requestId: response.requestId,
    revision: response.revision,
    pins: response.pins,
    error: response.error,
    verification: response.verification,
  });
  return canonicalJson(slim);
}

/**
 * Which kind of reply a match command record holds. `FULL` is every record written before owner decision 198 (the
 * whole reply); `EMPTY` is the empty string an imported or rebuilt history stores; `SLIM_V1` is a reply written by
 * slimMatchReplyJson. A record that names the slim version but does not match its schema is `INVALID`. For checks and
 * tests: the game itself never reads a stored reply.
 */
export function savedMatchReplyKind(responseJson: string): "SLIM_V1" | "FULL" | "EMPTY" | "INVALID" {
  if (responseJson === "") return "EMPTY";
  if (!responseJson.includes(MATCH_SAVED_REPLY_SLIM_VERSION)) return "FULL";
  try {
    return MatchSavedReplySlimV1Schema.safeParse(JSON.parse(responseJson)).success ? "SLIM_V1" : "INVALID";
  } catch {
    return "INVALID";
  }
}
