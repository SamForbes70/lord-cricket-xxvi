import { RULE_MANIFESTS, SYNTHETIC_ALPHA_PACK } from "@lcxxvi/data";
import type { StagedRosterPack } from "@lcxxvi/contracts";
import { CompletedTieredReviewsMatchEventArchiveCoreSchema, CompletedTieredReviewsMatchEventArchiveSchema, TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION, type T20TierMatchCompletionV4 } from "@lcxxvi/contracts/tiered";
import type { CareerArchivedReplaySummary } from "./career-replay.js";
import { canonicalStateBytes, createStateHasher, sha256Hex } from "./determinism.js";
import { archivedDeliveries } from "./player-lifecycle.js";
import { validateStagedRosterPack } from "./roster-import.js";
import { createRosterT20ReviewSession, replayRosterT20ReviewEvents, type RosterT20SessionV4 } from "./roster-t20-review-match.js";
import { projectT20Scorecard } from "./t20-match.js";
import { tieredMatchView } from "./tiered-reviews-match.js";

const hasher = createStateHasher();
function assertReplay(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_REVIEWS_REPLAY_${code}`);
}
export const isTieredReviewsArchive = (archive: Readonly<{ archiveVersion: string }>): boolean => archive.archiveVersion === TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION;

/**
 * `replayCompletedLifecycleMatchEventArchive` for a match a world state V27 career kept (ADR 054): the same checks and the same
 * answer. `session` is the match as every reader knows it; `umpired` is the match itself, with its appeals and reviews, and `pack` is
 * its checked roster, which explaining a ball needs.
 */
export function replayTieredReviewsMatchEventArchive(
  archiveInput: unknown, packInput: StagedRosterPack, completion: Pick<T20TierMatchCompletionV4, "fixtureId" | "matchId" | "sourceCompletionSha256" | "scorecardSha256">,
): CareerArchivedReplaySummary & { umpired: RosterT20SessionV4; pack: StagedRosterPack } {
  const archive = CompletedTieredReviewsMatchEventArchiveSchema.parse(archiveInput), { archiveSha256, ...core } = archive;
  assertReplay(sha256Hex(canonicalStateBytes(CompletedTieredReviewsMatchEventArchiveCoreSchema.parse(core))) === archiveSha256, "HASH_MISMATCH");
  const pack = validateStagedRosterPack(packInput, RULE_MANIFESTS.map((rule) => rule.rulesId), SYNTHETIC_ALPHA_PACK.manifest.variationIds);
  assertReplay(hasher.hash(pack) === archive.rosterPackSha256, "ROSTER_PACK_MISMATCH");
  assertReplay(archive.fixtureId === completion.fixtureId && archive.matchId === completion.matchId && archive.sourceCompletionSha256 === completion.sourceCompletionSha256 &&
    archive.scorecardSha256 === completion.scorecardSha256, "COMPLETION_MISMATCH");
  const initial = createRosterT20ReviewSession(pack, archive.preparation);
  assertReplay(initial.setup.versions.modelHash === archive.modelHash, "MODEL_MISMATCH");
  const umpired = replayRosterT20ReviewEvents(initial.setup, pack, archive.events as unknown as RosterT20SessionV4["events"], archive.eventChain);
  assertReplay(umpired.core.phase === "COMPLETE", "INCOMPLETE");
  const session = tieredMatchView(umpired), scorecard = projectT20Scorecard(session), scorecardSha256 = hasher.hash(scorecard);
  assertReplay(scorecardSha256 === archive.scorecardSha256, "SCORECARD_MISMATCH");
  return {
    session, scorecard, scorecardSha256, eventCount: archive.events.length, finalEventHash: archive.eventChain.finalEventHash, finalStateHash: archive.eventChain.finalStateHash,
    deliveries: archivedDeliveries(archive.events), umpired, pack,
  };
}
