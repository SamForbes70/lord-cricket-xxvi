import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema } from "./core.js";

/**
 * Owner decision 198 (docs/pavilion/SLIM_SAVED_REPLIES.md): what a saved match command record keeps of the reply.
 *
 * A match command record (the IndexedDB `commands` store, written by `IndexedDbSaveRepository.commit`) holds the reply in
 * its `responseJson` string. Until this version the string was the whole reply, match view and catalogue included
 * (about 1.6 million characters a command late in a five-day match), and nothing read it back. A record written from
 * this version holds this slim reply instead: the identifying fields, the revision, the error and the verification,
 * marked with `savedReplyVersion`. The record's own shape (commandId, requestCanonical, responseJson,
 * committedRevision) is unchanged, and older records (a whole reply, or the empty string an imported history stores)
 * are kept and read as they are.
 */
export const MATCH_SAVED_REPLY_SLIM_VERSION = "LC_MATCH_SAVED_REPLY_SLIM_V1" as const;

export const MatchSavedReplySlimV1Schema = z.strictObject({
  savedReplyVersion: z.literal(MATCH_SAVED_REPLY_SLIM_VERSION),
  /** The page-worker protocol version of the reply (apps/web/src/match/protocol.ts UI_VERSION). */
  version: z.literal("LC_T20_UI_V2"),
  requestId: IDSchema,
  revision: CounterSchema,
  pins: z.strictObject({
    engine: z.string().regex(/^LC_[A-Z0-9_]+$/),
    eventChain: z.string().regex(/^LC_[A-Z0-9_]+$/),
    worldHash: HashSchema,
    rulesHash: HashSchema,
    modelHash: HashSchema,
    stagePackHash: HashSchema,
  }),
  error: z.string().nullable(),
  verification: z.strictObject({
    revision: CounterSchema,
    eventsSha256: HashSchema,
    scorecardSha256: HashSchema,
    eventCount: CounterSchema,
    replay: z.literal(true),
    resimulation: z.literal(true),
    humanRequests: CounterSchema,
    systemAutopilotRequests: CounterSchema,
  }).nullable(),
});
export type MatchSavedReplySlimV1 = z.infer<typeof MatchSavedReplySlimV1Schema>;
