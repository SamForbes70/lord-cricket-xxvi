import { AnySuperOverRecordSchema, type AnySuperOverRecord, T20_SUPER_OVER_RECORD_V2_SCHEMA_ID, T20_SUPER_OVER_RECORD_V3_SCHEMA_ID, T20_SUPER_OVER_RECORD_V4_SCHEMA_ID, CALIBRATED_T20_04_MODEL_ID, CALIBRATED_T20_05_MODEL_ID, ODI_SUPER_OVER_RECORD_V2_SCHEMA_ID, RosterSeasonStateSchema, RosterSeasonPortableManifestSchema, type RosterSeasonState, StagedRosterPackSchema, type StagedRosterPack, canonicalJson, replayDelegationJournal, type DelegationJournal, replayDirectiveJournal, directiveJournalNeedsExport, DIRECTIVE_JOURNAL_VERSION, DIRECTIVE_JOURNAL_V2_VERSION, DIRECTIVE_JOURNAL_V3_VERSION, DIRECTIVE_JOURNAL_V4_VERSION, DIRECTIVE_JOURNAL_V5_VERSION, type DirectiveJournal, SeasonPortableManifestSchema, SeasonPortableManifestV2Schema, SeasonPortableManifestV3Schema, SeasonSaveSummarySchema, SeasonArchiveSchema, PERSISTENT_WORLD_PORTABLE_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V2_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V3_ARCHIVE_VERSION, PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION, PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION, PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION, PERSISTENT_WORLD_SAVE_SCHEMA_VERSION, PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION, PERSISTENT_WORLD_SAVE_V3_SCHEMA_VERSION, PersistentWorldPortableManifestSchema, PersistentWorldPortableV2ManifestSchema, PersistentWorldPortableV3ManifestSchema, PersistentWorldSaveSummarySchema, type CompletedCareerMatchEventArchive, type PersistentWorldPortableManifest, type PersistentWorldPortableV2Manifest, type PersistentWorldPortableV3Manifest, type PersistentWorldSaveSummary, type PersistentWorldState, type PersistentWorldStateV2, type PersistentWorldStateV3, type SeasonPortableManifest, type SeasonPortableManifestV2, type SeasonPortableManifestV3, type SeasonSaveSummary, type SeasonArchive, type T20SeasonState, CareerAwardsLedgerSchema, type CareerAwardsLedger, type NewGameWorldCopy,
  PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION,
  PersistentWorldPortableV4ManifestSchema,
  type PersistentWorldPortableV4Manifest,
  PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION,
  PersistentWorldPortableV5ManifestSchema,
  type PersistentWorldPortableV5Manifest,
  PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION,
  PersistentWorldPortableV6ManifestSchema,
  type PersistentWorldPortableV6Manifest,
  PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION,
  PersistentWorldPortableV7ManifestSchema,
  type PersistentWorldPortableV7Manifest,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION,
  type PersistentWorldStateV6,
  PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION,
  PersistentWorldPortableV8ManifestSchema,
  type PersistentWorldPortableV8Manifest,
  PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION,
  PersistentWorldPortableV24ManifestSchema,
  type PersistentWorldPortableV24Manifest,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION,
  type PersistentWorldStateV7,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION,
  type PersistentWorldStateV23,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION,
  type PersistentWorldStateV5,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION,
  type PersistentWorldStateV4,
  PROBABILITY_MODEL_ID,
} from "@lcxxvi/contracts";
import { SAVE_SCHEMA_VERSION, PRESENTATION_SAVE_SCHEMA_VERSION, ROSTER_SAVE_SCHEMA_VERSION, sha256Bytes, type SaveSummary } from "./index.js";
import { SEASON_SAVE_SCHEMA_VERSION, SEASON_PRESENTATION_SAVE_SCHEMA_VERSION, ROSTER_SEASON_SAVE_VERSION, validateCompletedCareerMatchEventArchive, validateSeasonMatchEventArchiveSet, validateStoredWorldCopy, validateT20SeasonArchive, validateT20SeasonState, type AnyCareerMatchEventArchive,
  gunzipBytes,
  gzipBytes,
} from "./season.js";
import { createGzipCollector, createIncrementalSha256, gunzipChunks, ndjsonLines } from "./streaming.js";
import { MAX_ARCHIVE_BYTES, makeZip, makeZipFromParts, parseZip, type Entry, type PartsEntry } from "./zip.js";
// Stage 7A.0: the zip code moved to zip.ts, so the three-tier career worker can load it only with its export and import.
export { indexZip, makeZip, makeZipFromParts, parseZip, zipSourceOf, type ZipSource } from "./zip.js";
import { compareMatchEventArchiveExportOrder, createPersistentWorldMatchEventArchiveValidator, createPreparedCareerMatchEventArchiveCollector, type PreparedCareerMatchEventArchives, validatePersistentWorldMatchEventArchiveSet, validatePersistentWorldState, validatePersistentWorldStateV2, validatePersistentWorldStateV3, validatePersistentWorldStateV4, validatePersistentWorldStateV5, validatePersistentWorldStateV6, validatePersistentWorldStateV7, validatePersistentWorldStateV23, type AnyPersistentWorldState } from "./persistent-world.js";

export const ARCHIVE_EXTENSION = ".lcxxvi";
export const ARCHIVE_VERSION = "LC_ARCHIVE_V1" as const;
export const PRESENTATION_ARCHIVE_VERSION = "LC_ARCHIVE_V2_PRESENTATION" as const;
export const ROSTER_ARCHIVE_VERSION = "LC_ARCHIVE_V3_ROSTER" as const;
export const DELEGATION_ARCHIVE_VERSION = "LC_ARCHIVE_V4_DELEGATION" as const;
/**
 * Stage 14 (owner decision 8a, 17 November 2026): a match archive that also carries the match's super-over record in
 * `super-over.json`. Delegation is optional in this version (present when `delegation.json` is listed). Roster-pack
 * matches never have super overs, so this version never embeds a roster pack. Older readers refuse it.
 */
export const SUPER_OVER_ARCHIVE_VERSION = "LC_ARCHIVE_V5_SUPER_OVER" as const;
/**
 * Rollout step 2 (docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md): a standalone T20 match archive whose match
 * recorded a gameplay model other than synthetic-alpha-01 (`setup.versions.model`). The layout is V1's (or V2's, with
 * `world-copy.json`, when `saveSchema` is the presentation save), with `delegation.json` and `super-over.json` each optional
 * (listed when present). Its super-over record is LC_T20_SUPER_OVER_RECORD_V2, naming the match's model. It never
 * embeds a roster pack. Its pins must name the match's own model and hash, and V1 to V5 archives
 * must name synthetic-alpha-01, so neither version can carry the other's matches. Older readers refuse it.
 */
export const GAMEPLAY_MODEL_ARCHIVE_VERSION = "LC_ARCHIVE_V6_GAMEPLAY_MODEL" as const;
/**
 * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): a roster match archive whose match is an
 * `LC_T20_ROSTER_SETUP_V3` match on a gameplay model (the player's own fixture of a gameplay-model career). The roster
 * layout of V3 (`roster-pack.json`, roster save schema), with `delegation.json` optional (listed when present), never a
 * super over. Its pins name the match's own model and hash and the engine `LC_T20_MATCH_ROSTER_V3`. V3 and V4 roster
 * archives must hold an `LC_T20_ROSTER_SETUP_V2` match, and this version only a V3 one. Older readers refuse it.
 */
export const ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION = "LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL" as const;
/**
 * P1 item 3, stage 1 (docs/design/TACTICAL_DIRECTIVES.md; ADR 043): a standalone T20 match archive that also carries the
 * match's directive journal (LC_DIRECTIVE_JOURNAL_V1) in `directive-journal.json`. The layout is V6's for a gameplay
 * model match and V1's for a synthetic-alpha-01 one (V2's with `world-copy.json` when `saveSchema` is the presentation
 * save), with `delegation.json` and `super-over.json` each optional (listed when present). Never a roster pack. Its pins
 * name the match's own model and hash. The journal is not needed to replay the match, only to explain it and to keep
 * the match on captain V7. Older readers refuse it; V1 to V7 archives keep their meaning and are still read.
 */
export const DIRECTIVES_ARCHIVE_VERSION = "LC_ARCHIVE_V8_DIRECTIVES" as const;
/**
 * Calibrated one-day model release (docs/decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md): a standalone one-day match
 * archive whose match recorded the one-day gameplay model (`setup.versions.model` calibrated-odi-01, an `LC_ODI_SETUP_V2`
 * match). The layout is V6's: V1's (or V2's, with `world-copy.json`, when `saveSchema` is the presentation save), with
 * `delegation.json` and `super-over.json` each optional (listed when present); its super-over record is
 * LC_ODI_SUPER_OVER_RECORD_V2. It never embeds a roster pack. Its pins name the match's own model and hash. V6 holds only
 * T20 matches and V1 to V5 only synthetic-alpha-01 matches, so no older version can carry these matches. Older readers
 * refuse it; V1 to V8 keep their meaning and are still read.
 */
export const ODI_GAMEPLAY_MODEL_ARCHIVE_VERSION = "LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL" as const;
/**
 * One-day tournament rollout (docs/decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md): a roster match archive whose
 * match is an `LC_ODI_ROSTER_SETUP_V3` match on the one-day gameplay model (the player's fixture of a new one-day tour or
 * auctioned tournament). V7's layout (`roster-pack.json`, roster save schema), with `delegation.json` optional (listed
 * when present), never a super over. Its pins name the match's own model and hash and the engine
 * `LC_ODI_MATCH_ROSTER_V3`. V3 and V4 roster archives hold only synthetic-alpha-01 roster matches and V7 only T20
 * roster set-up V3 matches, so no older version can carry these matches. Older readers refuse it; V1 to V9 keep their
 * meaning and are still read.
 */
export const ODI_ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION = "LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL" as const;
/**
 * calibrated-t20-04 release (docs/decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md): a standalone T20 match archive whose match
 * recorded the new-exhibition T20 model calibrated-t20-04 (`setup.versions.model`; set up through an `LC_T20_SETUP_V3`
 * request, whose frozen set-up keeps `setupVersion` LC_T20_SETUP_V1 as V2's does). V6's layout: V1's (or V2's, with
 * `world-copy.json`, when `saveSchema` is the presentation save), with `delegation.json`, `super-over.json` (an
 * LC_T20_SUPER_OVER_RECORD_V3) and `directive-journal.json` each optional (listed when present). Never a roster pack. Its
 * pins name the match's own model and hash. V6 and V8 refuse a calibrated-t20-04 match, so no older version can carry
 * these matches. Older readers refuse it; V1 to V10 keep their meaning and are still read.
 */
export const T20_EXHIBITION_MODEL_ARCHIVE_VERSION = "LC_ARCHIVE_V11_T20_EXHIBITION_MODEL" as const;
/**
 * ADR 049 (docs/decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md): a calibrated-t20-04 standalone T20 match
 * archive whose directive journal is LC_DIRECTIVE_JOURNAL_V2 (the player set a bowling-line or death-yorker order). V11's
 * layout, with `directive-journal.json` required and holding a V2 journal. V8 and V11 hold only V1 journals and refuse a
 * V2 one, and this version refuses a V1 one, so every older archive keeps its meaning. Older readers refuse it; V1 to V11
 * keep their meaning and are still read.
 */
export const T20_EXHIBITION_DIRECTIVES_ARCHIVE_VERSION = "LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES" as const;
/**
 * One-day standing orders, stage 1 (docs/design/ONE_DAY_STANDING_ORDERS.md; owner item 227 of 24 December 2026): a
 * standalone one-day gameplay-model match archive with the player's standing orders. V9's layout, with
 * `directive-journal.json` required and holding an LC_DIRECTIVE_JOURNAL_V3. Never a T20 or roster match. A one-day match
 * without orders is still written as V9, byte for byte; V9 has no place for a journal, and V8, V11 and V12 refuse a
 * one-day one. Older readers refuse it; V1 to V12 keep their meaning and are still read.
 */
export const ODI_DIRECTIVES_ARCHIVE_VERSION = "LC_ARCHIVE_V13_ODI_DIRECTIVES" as const;
/**
 * Tactical captain V8 (docs/pavilion/step12/OPPONENT_CHASE_V8.md; owner item 283): a calibrated-t20-04 standalone T20
 * match archive whose computer side is captained by V8 and whose player has set standing orders. V12's layout, with
 * `directive-journal.json` required and holding an LC_DIRECTIVE_JOURNAL_V4. V8, V11 and V12 refuse a V4 journal and this
 * version refuses every other. A match without orders is still written as V11, byte for byte. Older readers refuse it;
 * V1 to V13 keep their meaning and are still read.
 */
export const T20_EXHIBITION_CAPTAIN_V8_ARCHIVE_VERSION = "LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8" as const;
/**
 * ADR 051: a calibrated-t20-05 standalone T20 match archive (bowling speed, stamina and the bowler's choice of ball). V14's
 * layout, with `directive-journal.json` ALWAYS there and holding an LC_DIRECTIVE_JOURNAL_V5, with or without standing
 * orders: a match without a journal would be captained by V6 after import. No other version holds such a match, and this one
 * holds no other. Older readers refuse it; V1 to V14 keep their meaning and are still read.
 */
export const T20_SPEED_AND_BALLS_ARCHIVE_VERSION = "LC_ARCHIVE_V15_T20_SPEED_AND_BALLS" as const;
/**
 * ADR 052: a standalone T20 match with an LC_T20_SETUP_V5 set-up, played by LC_T20_MATCH_V5 (an unusual moment that counts,
 * or none). V15's layout and rules; the set-up in `game.json` carries the moment and `events.ndjson` its event. No other
 * version holds such a match, and this one holds no other. Older readers refuse it; V1 to V15 keep their meaning and are
 * still read.
 */
export const T20_MOMENTS_ARCHIVE_VERSION = "LC_ARCHIVE_V16_T20_MOMENTS" as const;
/**
 * ADR 052: a standalone one-day match with an LC_ODI_SETUP_V3 set-up, played by LC_ODI_MATCH_V2. V9's layout and rules, with
 * `directive-journal.json` (an LC_DIRECTIVE_JOURNAL_V3) there only when the player has set standing orders. No other version
 * holds such a match, V9 and V13 included, and this one holds no other. Older readers refuse it; V1 to V16 keep their meaning
 * and are still read.
 */
export const ODI_MOMENTS_ARCHIVE_VERSION = "LC_ARCHIVE_V17_ODI_MOMENTS" as const;
/**
 * ADR 052: a standalone five-day match with an LC_RED5_SETUP_V2 set-up, played by LC_RED5_MATCH_V2 (an unusual moment that
 * counts, or none). The layout of V1, V2 and V4 without a roster: `world-copy.json` and `delegation.json` when it has them. No
 * other version holds such a match, and this one holds no other. Older readers refuse it. V17 is the one-day version.
 */
export const RED5_MOMENTS_ARCHIVE_VERSION = "LC_ARCHIVE_V18_RED5_MOMENTS" as const;
/**
 * ADR 053: a standalone T20 match with an LC_T20_SETUP_V6 set-up, played by LC_T20_MATCH_V6 (umpires that err, and reviews).
 * V16's layout and rules; `events.ndjson` carries the appeals and reviews, and a match may have been saved while a review
 * waits for its answer. No other version holds such a match, and this one holds no other. Older readers refuse it; V1 to
 * V18 keep their meaning and are still read.
 */
export const T20_REVIEWS_MATCH_ARCHIVE_VERSION = "LC_ARCHIVE_V19_T20_REVIEWS" as const;
/**
 * ADR 054: a roster match archive whose match has an LC_T20_ROSTER_SETUP_V4 set-up, played by LC_T20_MATCH_ROSTER_V4 (the
 * player's own match of a world state V27 career, with its moment, umpires and reviews). V7's layout, with
 * `directive-journal.json` ALWAYS there and holding an LC_DIRECTIVE_JOURNAL_V5, as in V15: it names the computer captain. No
 * other version holds such a match, and this one holds no other. Older readers refuse it; V1 to V19 keep their meaning and are
 * still read. V20 and V21 are kept for one-day and five-day reviews.
 */
export const ROSTER_T20_REVIEWS_ARCHIVE_VERSION = "LC_ARCHIVE_V22_ROSTER_T20_REVIEWS" as const;
const MAX_PERSISTENT_ARCHIVE_BYTES = 160 * 1024 * 1024;
const MAX_PERSISTENT_EXPANDED_BYTES = 160 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export type ArchivePins = {
  engine: string;
  eventChain: string;
  random: string;
  model: string;
  modelHash: string;
  rules: string;
  rulesHash: string;
  worldHash: string;
};
export type ArchiveManifest = {
  archiveVersion: typeof ARCHIVE_VERSION | typeof PRESENTATION_ARCHIVE_VERSION | typeof ROSTER_ARCHIVE_VERSION | typeof DELEGATION_ARCHIVE_VERSION | typeof SUPER_OVER_ARCHIVE_VERSION | typeof GAMEPLAY_MODEL_ARCHIVE_VERSION | typeof ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION | typeof DIRECTIVES_ARCHIVE_VERSION | typeof ODI_GAMEPLAY_MODEL_ARCHIVE_VERSION | typeof ODI_ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION | typeof T20_EXHIBITION_MODEL_ARCHIVE_VERSION | typeof T20_EXHIBITION_DIRECTIVES_ARCHIVE_VERSION | typeof ODI_DIRECTIVES_ARCHIVE_VERSION | typeof T20_EXHIBITION_CAPTAIN_V8_ARCHIVE_VERSION | typeof T20_SPEED_AND_BALLS_ARCHIVE_VERSION | typeof T20_MOMENTS_ARCHIVE_VERSION | typeof ODI_MOMENTS_ARCHIVE_VERSION | typeof RED5_MOMENTS_ARCHIVE_VERSION | typeof T20_REVIEWS_MATCH_ARCHIVE_VERSION | typeof ROSTER_T20_REVIEWS_ARCHIVE_VERSION;
  saveSchema: typeof SAVE_SCHEMA_VERSION | typeof PRESENTATION_SAVE_SCHEMA_VERSION | typeof ROSTER_SAVE_SCHEMA_VERSION;
  exportedAt: string;
  summary: SaveSummary;
  pins: ArchivePins;
  files: Record<string, { bytes: number; sha256: string }>;
  embeddedPacks: string[];
  worldCopySha256?: string;
  rosterPackSha256?: string;
};

/** The record must belong to this exact match; the engine replay check happens where the engine is available. */
function validateSuperOverForSession(record: AnySuperOverRecord, session: Record<string, unknown>): void {
  const setup = asRecord(session.setup, "ARCHIVE_SETUP");
  if (record.gameId !== setup.gameId || record.baseLastEventHash !== session.lastEventHash) throw new Error("ARCHIVE_SUPER_OVER_MATCH_MISMATCH");
  // Rollout step 2: a V2 super-over record names its match's own gameplay model; any other record a synthetic-alpha-01 match.
  const recorded = sessionModel(session);
  // ADR 045: the one-day V2 record likewise names its one-day match's model.
  // ADR 048: the T20 V3 record (calibrated-t20-04) likewise names its match's model. ADR 051: and the V4 record (calibrated-t20-05).
  if (record.schemaId === T20_SUPER_OVER_RECORD_V2_SCHEMA_ID || record.schemaId === T20_SUPER_OVER_RECORD_V3_SCHEMA_ID || record.schemaId === T20_SUPER_OVER_RECORD_V4_SCHEMA_ID || record.schemaId === ODI_SUPER_OVER_RECORD_V2_SCHEMA_ID
    ? recorded?.model !== record.modelId || recorded?.modelHash !== record.modelHash
    : recorded?.model !== PROBABILITY_MODEL_ID) throw new Error("ARCHIVE_SUPER_OVER_MODEL_MISMATCH");
}
function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`${label}_INVALID`);
  return value as Record<string, unknown>;
}
function validateDelegationForSession(journal: DelegationJournal, session: Record<string, unknown>): void {
  const setup = asRecord(session.setup, "ARCHIVE_SETUP");
  const teams = Array.isArray(setup.teams) ? setup.teams.map(team => asRecord(team, "ARCHIVE_TEAM").teamId) : [];
  if (!Number.isSafeInteger(session.revision) || journal.changes.some(change => change.matchRevision > Number(session.revision) || !teams.includes(change.teamId))) {
    throw new Error("ARCHIVE_DELEGATION_SESSION_MISMATCH");
  }
}
function validateDirectivesForSession(journal: DirectiveJournal, session: Record<string, unknown>): void {
  const setup = asRecord(session.setup, "ARCHIVE_SETUP");
  const teams = Array.isArray(setup.teams) ? setup.teams.map(team => asRecord(team, "ARCHIVE_TEAM").teamId) : [];
  if (setup.format !== (journal.version === DIRECTIVE_JOURNAL_V3_VERSION ? "ODI" : "T20") || !Number.isSafeInteger(session.revision) ||
    journal.entries.some(entry => entry.matchRevision > Number(session.revision) || !teams.includes(entry.teamId))) {
    throw new Error("ARCHIVE_DIRECTIVES_SESSION_MISMATCH");
  }
}
function strictKeys(
  value: unknown,
  keys: readonly string[],
  label: string,
): void {
  const record = asRecord(value, label);
  const actual = Object.keys(record).sort(),
    expected = [...keys].sort();
  if (
    actual.length !== expected.length ||
    actual.some((k, i) => k !== expected[i])
  )
    throw new Error(`${label}_FIELDS_INVALID`);
}
function requireString(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || value.length === 0)
    throw new Error(`${label}_INVALID`);
}
function requireNonNegativeInteger(
  value: unknown,
  label: string,
): asserts value is number {
  if (!Number.isSafeInteger(value) || Number(value) < 0)
    throw new Error(`${label}_INVALID`);
}
function validateSummary(value: unknown): asserts value is SaveSummary {
  strictKeys(
    value,
    [
      "saveId",
      "kind",
      "title",
      "matchGameId",
      "matchId",
      "teams",
      "ground",
      "phase",
      "revision",
      "eventCount",
      "lastEventHash",
      "updatedAt",
      "completed",
    ],
    "ARCHIVE_SUMMARY",
  );
  const summary = value as Record<string, unknown>;
  for (const key of [
    "saveId",
    "title",
    "matchGameId",
    "matchId",
    "ground",
    "phase",
    "updatedAt",
  ] as const)
    requireString(summary[key], `ARCHIVE_SUMMARY_${key}`);
  if (
    !(["AUTO", "MANUAL", "IMPORTED"] as const).includes(
      summary.kind as "AUTO" | "MANUAL" | "IMPORTED",
    )
  )
    throw new Error("ARCHIVE_SUMMARY_kind_INVALID");
  if (
    !Array.isArray(summary.teams) ||
    summary.teams.length !== 2 ||
    summary.teams.some((team) => typeof team !== "string" || team.length === 0)
  )
    throw new Error("ARCHIVE_SUMMARY_teams_INVALID");
  requireNonNegativeInteger(summary.revision, "ARCHIVE_SUMMARY_revision");
  requireNonNegativeInteger(summary.eventCount, "ARCHIVE_SUMMARY_eventCount");
  if (
    typeof summary.lastEventHash !== "string" ||
    typeof summary.completed !== "boolean" ||
    Number.isNaN(Date.parse(String(summary.updatedAt)))
  )
    throw new Error("ARCHIVE_SUMMARY_FIELDS_INVALID");
}
function validateFileManifest(
  value: unknown,
  names: readonly string[] = ["game.json", "events.ndjson"],
): asserts value is Record<string, { bytes: number; sha256: string }> {
  strictKeys(value, names, "ARCHIVE_FILES");
  const files = value as Record<string, unknown>;
  for (const name of names) {
    strictKeys(files[name], ["bytes", "sha256"], `ARCHIVE_FILE_${name}`);
    const meta = files[name] as Record<string, unknown>;
    requireNonNegativeInteger(meta.bytes, `ARCHIVE_FILE_${name}_bytes`);
    if (typeof meta.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(meta.sha256))
      throw new Error(`ARCHIVE_FILE_${name}_sha256_INVALID`);
  }
}

function validateRosterArchivePins(session: Record<string, unknown>, pins: ArchivePins): void {
  const setup = asRecord(session.setup, "ARCHIVE_SETUP");
  const versions = asRecord(setup.versions, "ARCHIVE_SETUP_VERSIONS");
  const execution = asRecord(session.executionManifest, "ARCHIVE_EXECUTION");
  const actual = { engine: execution.engine, eventChain: execution.eventChain, random: versions.random,
    model: versions.model, modelHash: versions.modelHash, rules: versions.rules,
    rulesHash: versions.rulesHash, worldHash: versions.worldHash };
  const expectedEngine = setup.setupVersion === "LC_T20_ROSTER_SETUP_V2" ? "LC_T20_MATCH_ROSTER_V2" : setup.setupVersion === "LC_T20_ROSTER_SETUP_V3" ? "LC_T20_MATCH_ROSTER_V3" : setup.setupVersion === "LC_T20_ROSTER_SETUP_V4" ? "LC_T20_MATCH_ROSTER_V4" : setup.setupVersion === "LC_ODI_ROSTER_SETUP_V2" ? "LC_ODI_MATCH_ROSTER_V2" : setup.setupVersion === "LC_ODI_ROSTER_SETUP_V3" ? "LC_ODI_MATCH_ROSTER_V3" : setup.setupVersion === "LC_RED5_ROSTER_SETUP_V2" ? "LC_RED5_MATCH_ROSTER_V2" : null;
  if (canonicalJson(pins) !== canonicalJson(actual) || execution.engine !== expectedEngine ||
      execution.worldHash !== versions.worldHash || execution.modelHash !== versions.modelHash ||
      execution.rulesHash !== versions.rulesHash || execution.randomVersion !== versions.random) throw new Error("ARCHIVE_ROSTER_PINS_MISMATCH");
}

/**
 * The one rule for which archive version holds a match of a T20 exhibition model (ADR 048, 049, 051, 052 and 053): by its model,
 * then by the version of the journal it carries, or null for none, then by whether its set-up is LC_T20_SETUP_V5 or V6. The writer picks its version here, and the reader accepts a
 * match in no other. A model that is not listed is no exhibition model, and none of these versions holds its matches.
 */
const T20_EXHIBITION_ARCHIVES: readonly Readonly<{ model: string; journal: DirectiveJournal["version"] | null; setup?: "LC_T20_SETUP_V5" | "LC_T20_SETUP_V6"; version: ArchiveManifest["archiveVersion"] }>[] = [
  { model: CALIBRATED_T20_04_MODEL_ID, journal: null, version: T20_EXHIBITION_MODEL_ARCHIVE_VERSION },
  { model: CALIBRATED_T20_04_MODEL_ID, journal: DIRECTIVE_JOURNAL_VERSION, version: T20_EXHIBITION_MODEL_ARCHIVE_VERSION },
  { model: CALIBRATED_T20_04_MODEL_ID, journal: DIRECTIVE_JOURNAL_V2_VERSION, version: T20_EXHIBITION_DIRECTIVES_ARCHIVE_VERSION },
  { model: CALIBRATED_T20_04_MODEL_ID, journal: DIRECTIVE_JOURNAL_V4_VERSION, version: T20_EXHIBITION_CAPTAIN_V8_ARCHIVE_VERSION },
  { model: CALIBRATED_T20_05_MODEL_ID, journal: DIRECTIVE_JOURNAL_V5_VERSION, version: T20_SPEED_AND_BALLS_ARCHIVE_VERSION },
  { model: CALIBRATED_T20_05_MODEL_ID, journal: DIRECTIVE_JOURNAL_V5_VERSION, setup: "LC_T20_SETUP_V5", version: T20_MOMENTS_ARCHIVE_VERSION },
  { model: CALIBRATED_T20_05_MODEL_ID, journal: DIRECTIVE_JOURNAL_V5_VERSION, setup: "LC_T20_SETUP_V6", version: T20_REVIEWS_MATCH_ARCHIVE_VERSION },
];
const isT20ExhibitionArchiveModel = (recorded: { model: unknown } | null): boolean => !!recorded && T20_EXHIBITION_ARCHIVES.some((a) => a.model === recorded.model);
function t20ExhibitionArchiveVersion(session: Record<string, unknown>, journal: DirectiveJournal["version"] | null): ArchiveManifest["archiveVersion"] {
  const model = sessionModel(session)?.model, recorded = asRecord(session.setup, "ARCHIVE_SETUP").setupVersion;
  const setup = recorded === "LC_T20_SETUP_V5" || recorded === "LC_T20_SETUP_V6" ? recorded : undefined;
  const held = T20_EXHIBITION_ARCHIVES.find((a) => a.model === model && a.journal === journal && a.setup === setup);
  if (!held) throw new Error("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  return held.version;
}
/** ADR 052: whether this is a one-day match for V17. Its set-up and the engine its pins name must agree. */
function isODIMomentsMatch(setup: Record<string, unknown> | null, pins: ArchivePins): boolean {
  const moments = setup?.setupVersion === "LC_ODI_SETUP_V3";
  if ((pins.engine === "LC_ODI_MATCH_V2") !== moments) throw new Error("ARCHIVE_VERSION_PINS_MISMATCH");
  return moments;
}
/** The model a match archive's session records, or null when the session does not record one. */
function sessionModel(session: Record<string, unknown>): { model: unknown; modelHash: unknown; format: unknown } | null {
  const setup = session.setup && typeof session.setup === "object" ? session.setup as Record<string, unknown> : null;
  const versions = setup?.versions && typeof setup.versions === "object" ? setup.versions as Record<string, unknown> : null;
  return versions ? { model: versions.model, modelHash: versions.modelHash, format: setup!.format } : null;
}
/**
 * V6 carries exactly the T20 matches, and V9 (ADR 045) exactly the one-day matches, whose setup records a model other
 * than synthetic-alpha-01, with pins naming that model; V1 to V5 carry only synthetic-alpha-01 matches and pins. Roster
 * archives are checked by their own pins rule. `modelFormat` is the format the archive version holds a gameplay-model
 * match of (T20 for V6, ODI for V9), or null for V1 to V5.
 */
function validateArchiveModel(session: Record<string, unknown>, pins: ArchivePins, modelFormat: "T20" | "ODI" | null, roster: boolean): void {
  const gameplayVersion = modelFormat !== null;
  if (roster) {
    if (gameplayVersion) throw new Error("ARCHIVE_MODEL_VERSION_MISMATCH");
    return;
  }
  const recorded = sessionModel(session);
  const gameplayModel = !!recorded && recorded.model !== PROBABILITY_MODEL_ID;
  if (gameplayModel !== gameplayVersion || (pins.model !== PROBABILITY_MODEL_ID) !== gameplayVersion)
    throw new Error("ARCHIVE_MODEL_VERSION_MISMATCH");
  if (gameplayVersion && (recorded!.format !== modelFormat || recorded!.model !== pins.model || recorded!.modelHash !== pins.modelHash))
    throw new Error("ARCHIVE_MODEL_PINS_MISMATCH");
}

/** ADR 052: the five-day set-up V2, the engine that plays it and archive V18 come together or not at all. True for such a match. */
function isRed5MomentsMatch(session: Record<string, unknown>, pins: ArchivePins): boolean {
  const moments = (session.setup as { setupVersion?: unknown } | null | undefined)?.setupVersion === "LC_RED5_SETUP_V2";
  if (moments !== (pins.engine === "LC_RED5_MATCH_V2")) throw new Error("ARCHIVE_VERSION_PINS_MISMATCH");
  return moments;
}

export async function createPortableArchive(
  session: unknown,
  summary: SaveSummary,
  pins: ArchivePins,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  rosterPackRaw: unknown | null = null,
  delegationRaw: unknown | null = null,
  superOverRaw: unknown | null = null,
  directivesRaw: unknown | null = null,
): Promise<Uint8Array> {
  const sessionRecord = asRecord(session, "ARCHIVE_SESSION");
  const setup = sessionRecord.setup ? asRecord(sessionRecord.setup, "ARCHIVE_SETUP") : null;
  const rosterModel = setup?.setupVersion === "LC_T20_ROSTER_SETUP_V3";
  // ADR 046: a one-day roster set-up V3 (the one-day gameplay model) is written as V10.
  const odiRosterModel = setup?.setupVersion === "LC_ODI_ROSTER_SETUP_V3";
  // ADR 054: a roster set-up V4 is written as V22, always with its captain's journal.
  const rosterReviews = setup?.setupVersion === "LC_T20_ROSTER_SETUP_V4";
  const isRoster = rosterModel || odiRosterModel || rosterReviews || ["LC_T20_ROSTER_SETUP_V2", "LC_ODI_ROSTER_SETUP_V2", "LC_RED5_ROSTER_SETUP_V2"].includes(String(setup?.setupVersion));
  const rosterPack = rosterPackRaw === null ? null : StagedRosterPackSchema.parse(rosterPackRaw);
  if (isRoster !== Boolean(rosterPack) || (rosterPack && worldCopyRaw !== null)) throw new Error("ARCHIVE_ROSTER_REQUIRED");
  if (rosterPack) validateRosterArchivePins(sessionRecord, pins);
  if ((rosterModel || odiRosterModel || rosterReviews) && pins.model === PROBABILITY_MODEL_ID) throw new Error("ARCHIVE_MODEL_PINS_MISMATCH");
  if (rosterPack && (setup?.rosterPackHash !== await sha256Bytes(encoder.encode(canonicalJson(rosterPack))) || asRecord(setup?.versions, "ARCHIVE_SETUP_VERSIONS").worldHash !== await sha256Bytes(encoder.encode(canonicalJson(rosterPack.world))) || pins.worldHash !== asRecord(setup?.versions, "ARCHIVE_SETUP_VERSIONS").worldHash)) throw new Error("ARCHIVE_ROSTER_MISMATCH");
  const recordedModel = isRoster ? null : sessionModel(sessionRecord);
  // ADR 048: a calibrated-t20-04 match (new standalone T20 exhibitions) is written as V11.
  const exhibitionModel = isT20ExhibitionArchiveModel(recordedModel);
  const gameplayModel = !!recordedModel && recordedModel.model !== PROBABILITY_MODEL_ID;
  // ADR 045: a one-day gameplay-model match is written as V9; a T20 one as V6, as before.
  const oneDayModel = gameplayModel && recordedModel!.format === "ODI";
  // Synthetic-alpha-01 matches keep exactly the checks and versions they had; only a gameplay-model match is checked here.
  if (gameplayModel || pins.model !== PROBABILITY_MODEL_ID) validateArchiveModel(sessionRecord, pins, gameplayModel ? (oneDayModel ? "ODI" : "T20") : null, isRoster);
  const oneDayMoments = isODIMomentsMatch(setup, pins);
  const red5Moments = isRed5MomentsMatch(sessionRecord, pins);
  const gameText = canonicalJson(session);
  const events = sessionRecord.events;
  if (!Array.isArray(events)) throw new Error("ARCHIVE_SESSION_EVENTS_INVALID");
  const eventsText =
    events.map((e: unknown) => canonicalJson(e)).join("\n") +
    (events.length ? "\n" : "");
  const payloads: Entry[] = [
    { name: "game.json", data: encoder.encode(gameText) },
    { name: "events.ndjson", data: encoder.encode(eventsText) },
  ];
  const worldCopy = worldCopyRaw === null ? null : await validateStoredWorldCopy(worldCopyRaw);
  if (worldCopy) payloads.push({ name: "world-copy.json", data: encoder.encode(canonicalJson(worldCopy)) });
  if (rosterPack) payloads.push({ name: "roster-pack.json", data: encoder.encode(canonicalJson(rosterPack)) });
  const delegation = delegationRaw === null ? null : replayDelegationJournal(delegationRaw);
  if (delegation) {
    validateDelegationForSession(delegation, sessionRecord);
    payloads.push({ name: "delegation.json", data: encoder.encode(canonicalJson(delegation)) });
  }
  const superOver = superOverRaw === null ? null : AnySuperOverRecordSchema.parse(superOverRaw);
  if (superOver) {
    if (rosterPack) throw new Error("ARCHIVE_SUPER_OVER_ROSTER_UNSUPPORTED");
    validateSuperOverForSession(superOver, sessionRecord);
    payloads.push({ name: "super-over.json", data: encoder.encode(canonicalJson(superOver)) });
  }
  // ADR 043: a journal travels only once the player has set standing orders (a SHEET entry). Without one (no orders,
  // or only the computer captain's applications) the archive is exactly what it was before directives existed, so
  // older builds still read it.
  const journal = directivesRaw === null ? null : replayDirectiveJournal(directivesRaw);
  const directives = directiveJournalNeedsExport(journal) ? journal : null;
  if (exhibitionModel && (rosterPack || recordedModel?.format !== "T20")) throw new Error("ARCHIVE_MODEL_VERSION_MISMATCH");
  // ADR 049 and 051: a V2, V4 or V5 journal only for a match of an exhibition model, whose version the one rule above picks.
  const exhibitionVersion = exhibitionModel ? t20ExhibitionArchiveVersion(sessionRecord, directives?.version ?? null) : null;
  if (rosterReviews !== (Boolean(rosterPack) && directives?.version === DIRECTIVE_JOURNAL_V5_VERSION)) throw new Error("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  if (!exhibitionModel && !rosterReviews && (directives?.version === DIRECTIVE_JOURNAL_V2_VERSION || directives?.version === DIRECTIVE_JOURNAL_V4_VERSION || directives?.version === DIRECTIVE_JOURNAL_V5_VERSION)) throw new Error("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  // A one-day journal only for a one-day gameplay-model match, which then writes V13 (or V17).
  const oneDayDirectives = directives?.version === DIRECTIVE_JOURNAL_V3_VERSION;
  if (oneDayDirectives && !oneDayModel) throw new Error("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  if (directives) {
    if (rosterPack && !rosterReviews) throw new Error("ARCHIVE_DIRECTIVES_ROSTER_UNSUPPORTED");
    validateDirectivesForSession(directives, sessionRecord);
    payloads.push({ name: "directive-journal.json", data: encoder.encode(canonicalJson(directives)) });
  }
  const files: Record<string, { bytes: number; sha256: string }> = {};
  for (const p of payloads)
    files[p.name] = {
      bytes: p.data.length,
      sha256: await sha256Bytes(p.data),
    };
  const manifest: ArchiveManifest = {
    archiveVersion: exhibitionVersion ?? (rosterReviews ? ROSTER_T20_REVIEWS_ARCHIVE_VERSION : red5Moments ? RED5_MOMENTS_ARCHIVE_VERSION : oneDayMoments ? ODI_MOMENTS_ARCHIVE_VERSION : oneDayDirectives ? ODI_DIRECTIVES_ARCHIVE_VERSION : directives ? DIRECTIVES_ARCHIVE_VERSION : odiRosterModel ? ODI_ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION : rosterModel ? ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION : oneDayModel ? ODI_GAMEPLAY_MODEL_ARCHIVE_VERSION : gameplayModel ? GAMEPLAY_MODEL_ARCHIVE_VERSION : superOver ? SUPER_OVER_ARCHIVE_VERSION : delegation ? DELEGATION_ARCHIVE_VERSION : rosterPack ? ROSTER_ARCHIVE_VERSION : worldCopy ? PRESENTATION_ARCHIVE_VERSION : ARCHIVE_VERSION),
    saveSchema: rosterPack ? ROSTER_SAVE_SCHEMA_VERSION : worldCopy ? PRESENTATION_SAVE_SCHEMA_VERSION : SAVE_SCHEMA_VERSION,
    exportedAt,
    summary,
    pins,
    files,
    embeddedPacks: rosterPack ? ["roster-pack.json"] : worldCopy ? ["world-copy.json"] : [],
    ...(rosterPack ? { rosterPackSha256: files["roster-pack.json"]!.sha256 } : {}),
    ...(worldCopy ? { worldCopySha256: files["world-copy.json"]!.sha256 } : {}),
  };
  const manifestData = encoder.encode(canonicalJson(manifest));
  const archive = makeZip([{ name: "manifest.json", data: manifestData }, ...payloads]);
  if (archive.length > MAX_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

export async function readPortableArchive(
  bytes: Uint8Array,
  expected: ArchivePins | readonly (ArchivePins | Omit<ArchivePins, "worldHash">)[],
): Promise<{
  session: unknown;
  summary: SaveSummary;
  manifest: ArchiveManifest;
  worldCopy: NewGameWorldCopy | null;
  rosterPack: StagedRosterPack | null;
  delegationJournal: DelegationJournal | null;
  superOverRecord: AnySuperOverRecord | null;
  /** V8, V12 to V16, V19, V22, and V11 and V17 when they list one: the match's directive journal (V2 only in V12, V3 only in V13 and V17, V4 only in V14, V5 only in V15, V16, V19 and V22). */
  directiveJournal: DirectiveJournal | null;
}> {
  const files = parseZip(bytes);
  const allowed = new Set(["manifest.json", "game.json", "events.ndjson", "world-copy.json", "roster-pack.json", "delegation.json", "super-over.json", "directive-journal.json"]);
  for (const name of files.keys())
    if (!allowed.has(name)) throw new Error("ARCHIVE_FILE_NOT_ALLOWED");
  for (const required of ["manifest.json", "game.json", "events.ndjson"])
    if (!files.has(required)) throw new Error(`ARCHIVE_MISSING_${required}`);
  let manifestValue: unknown;
  try {
    manifestValue = JSON.parse(
      decoder.decode(files.get("manifest.json")!),
    ) as unknown;
  } catch {
    throw new Error("ARCHIVE_MANIFEST_JSON_INVALID");
  }
  const version = asRecord(manifestValue, "ARCHIVE_MANIFEST").archiveVersion;
  if (version !== ARCHIVE_VERSION && version !== PRESENTATION_ARCHIVE_VERSION && version !== ROSTER_ARCHIVE_VERSION && version !== DELEGATION_ARCHIVE_VERSION && version !== SUPER_OVER_ARCHIVE_VERSION && version !== GAMEPLAY_MODEL_ARCHIVE_VERSION && version !== ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION && version !== DIRECTIVES_ARCHIVE_VERSION && version !== ODI_GAMEPLAY_MODEL_ARCHIVE_VERSION && version !== ODI_ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION && version !== T20_EXHIBITION_MODEL_ARCHIVE_VERSION && version !== T20_EXHIBITION_DIRECTIVES_ARCHIVE_VERSION && version !== ODI_DIRECTIVES_ARCHIVE_VERSION && version !== T20_EXHIBITION_CAPTAIN_V8_ARCHIVE_VERSION && version !== T20_SPEED_AND_BALLS_ARCHIVE_VERSION && version !== T20_MOMENTS_ARCHIVE_VERSION && version !== ODI_MOMENTS_ARCHIVE_VERSION && version !== RED5_MOMENTS_ARCHIVE_VERSION && version !== T20_REVIEWS_MATCH_ARCHIVE_VERSION && version !== ROSTER_T20_REVIEWS_ARCHIVE_VERSION) throw new Error("ARCHIVE_VERSION_UNSUPPORTED");
  // V9 (ADR 045) has V6's layout rules; only the format of the match it holds differs.
  // V13 is V9 with the one-day directive journal required.
  const odiDirectivesVersion = version === ODI_DIRECTIVES_ARCHIVE_VERSION;
  // V17 (ADR 052) is V9 with that journal optional.
  const odiMomentsVersion = version === ODI_MOMENTS_ARCHIVE_VERSION;
  const odiGameplayVersion = version === ODI_GAMEPLAY_MODEL_ARCHIVE_VERSION || odiDirectivesVersion || odiMomentsVersion;
  const gameplayVersion = version === GAMEPLAY_MODEL_ARCHIVE_VERSION;
  // V11 (ADR 048) has V6's layout rules, with the directive journal optional as well. V12 (ADR 049) is V11 with the
  // journal required (a V2 one), V14 the same with a V4 one, and V15 (ADR 051) with a V5 one, as V16 (ADR 052) and V19 (ADR 053) do.
  const exhibitionDirectivesVersion = version === T20_EXHIBITION_DIRECTIVES_ARCHIVE_VERSION || version === T20_EXHIBITION_CAPTAIN_V8_ARCHIVE_VERSION || version === T20_SPEED_AND_BALLS_ARCHIVE_VERSION || version === T20_MOMENTS_ARCHIVE_VERSION || version === T20_REVIEWS_MATCH_ARCHIVE_VERSION;
  const exhibitionVersion = version === T20_EXHIBITION_MODEL_ARCHIVE_VERSION || exhibitionDirectivesVersion;
  const modelLayoutVersion = gameplayVersion || odiGameplayVersion || exhibitionVersion;
  const directivesVersion = version === DIRECTIVES_ARCHIVE_VERSION;
  const red5MomentsVersion = version === RED5_MOMENTS_ARCHIVE_VERSION;
  const rosterModelVersion = version === ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION;
  // V10 (ADR 046) has V7's layout rules; only the format of the roster match it holds differs.
  const odiRosterModelVersion = version === ODI_ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION;
  // V22 (ADR 054) has them too, with the directive journal required.
  const rosterReviewsVersion = version === ROSTER_T20_REVIEWS_ARCHIVE_VERSION;
  const listedFiles = asRecord(manifestValue, "ARCHIVE_MANIFEST").files;
  // V5 always carries super overs; V6 carries them when it lists `super-over.json`.
  const hasSuperOver = version === SUPER_OVER_ARCHIVE_VERSION ||
    ((modelLayoutVersion || directivesVersion) && !!listedFiles && typeof listedFiles === "object" && Object.hasOwn(listedFiles as object, "super-over.json"));
  const hasDelegation = version === DELEGATION_ARCHIVE_VERSION ||
    ((hasSuperOver || modelLayoutVersion || rosterModelVersion || odiRosterModelVersion || rosterReviewsVersion || directivesVersion || red5MomentsVersion) && !!listedFiles && typeof listedFiles === "object" && Object.hasOwn(listedFiles as object, "delegation.json"));
  const saveSchema = asRecord(manifestValue, "ARCHIVE_MANIFEST").saveSchema;
  const hasDirectives = directivesVersion || rosterReviewsVersion || exhibitionDirectivesVersion || odiDirectivesVersion ||
    ((exhibitionVersion || odiMomentsVersion) && !!listedFiles && typeof listedFiles === "object" && Object.hasOwn(listedFiles as object, "directive-journal.json"));
  const presentation = version === PRESENTATION_ARCHIVE_VERSION || ((version === DELEGATION_ARCHIVE_VERSION || hasSuperOver || modelLayoutVersion || directivesVersion || red5MomentsVersion) && saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION);
  const roster = version === ROSTER_ARCHIVE_VERSION || rosterModelVersion || odiRosterModelVersion || rosterReviewsVersion || (version === DELEGATION_ARCHIVE_VERSION && saveSchema === ROSTER_SAVE_SCHEMA_VERSION);
  strictKeys(
    manifestValue,
    [
      "archiveVersion",
      "saveSchema",
      "exportedAt",
      "summary",
      "pins",
      "files",
      "embeddedPacks",
      ...(presentation ? ["worldCopySha256"] : []),
      ...(roster ? ["rosterPackSha256"] : []),
    ],
    "ARCHIVE_MANIFEST",
  );
  const manifest = manifestValue as ArchiveManifest;
  if (
    !(manifest.archiveVersion === ARCHIVE_VERSION && manifest.saveSchema === SAVE_SCHEMA_VERSION) &&
    !(manifest.archiveVersion === PRESENTATION_ARCHIVE_VERSION && manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION) &&
    !(manifest.archiveVersion === ROSTER_ARCHIVE_VERSION && manifest.saveSchema === ROSTER_SAVE_SCHEMA_VERSION) &&
    !(manifest.archiveVersion === DELEGATION_ARCHIVE_VERSION && [SAVE_SCHEMA_VERSION, PRESENTATION_SAVE_SCHEMA_VERSION, ROSTER_SAVE_SCHEMA_VERSION].includes(manifest.saveSchema)) &&
    !(manifest.archiveVersion === SUPER_OVER_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === GAMEPLAY_MODEL_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === ODI_GAMEPLAY_MODEL_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION && manifest.saveSchema === ROSTER_SAVE_SCHEMA_VERSION) &&
    !(manifest.archiveVersion === ODI_ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION && manifest.saveSchema === ROSTER_SAVE_SCHEMA_VERSION) &&
    !(manifest.archiveVersion === ROSTER_T20_REVIEWS_ARCHIVE_VERSION && manifest.saveSchema === ROSTER_SAVE_SCHEMA_VERSION) &&
    !(manifest.archiveVersion === DIRECTIVES_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === T20_EXHIBITION_MODEL_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === T20_EXHIBITION_DIRECTIVES_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === T20_EXHIBITION_CAPTAIN_V8_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === T20_SPEED_AND_BALLS_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === T20_MOMENTS_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === T20_REVIEWS_MATCH_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === ODI_MOMENTS_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === RED5_MOMENTS_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION)) &&
    !(manifest.archiveVersion === ODI_DIRECTIVES_ARCHIVE_VERSION && (manifest.saveSchema === SAVE_SCHEMA_VERSION || manifest.saveSchema === PRESENTATION_SAVE_SCHEMA_VERSION))
  )
    throw new Error("ARCHIVE_VERSION_UNSUPPORTED");
  if (
    typeof manifest.exportedAt !== "string" ||
    Number.isNaN(Date.parse(manifest.exportedAt))
  )
    throw new Error("ARCHIVE_EXPORTED_AT_INVALID");
  validateSummary(manifest.summary);
  const payloadNames = roster ? ["game.json", "events.ndjson", "roster-pack.json"] : presentation ? ["game.json", "events.ndjson", "world-copy.json"] : ["game.json", "events.ndjson"];
  if (hasDelegation) payloadNames.push("delegation.json");
  if (hasSuperOver) payloadNames.push("super-over.json");
  if (hasDirectives) payloadNames.push("directive-journal.json");
  if (files.has("directive-journal.json") !== hasDirectives) throw new Error("ARCHIVE_DIRECTIVES_FILE_MISMATCH");
  if (files.has("delegation.json") !== hasDelegation) throw new Error("ARCHIVE_DELEGATION_FILE_MISMATCH");
  if (files.has("super-over.json") !== hasSuperOver) throw new Error("ARCHIVE_SUPER_OVER_FILE_MISMATCH");
  if (files.has("roster-pack.json") !== roster) throw new Error("ARCHIVE_ROSTER_FILE_MISMATCH");
  if (files.has("world-copy.json") !== presentation) throw new Error("ARCHIVE_WORLD_COPY_FILE_MISMATCH");
  validateFileManifest(manifest.files, payloadNames);
  if (
    !Array.isArray(manifest.embeddedPacks) ||
    canonicalJson(manifest.embeddedPacks) !== canonicalJson(roster ? ["roster-pack.json"] : presentation ? ["world-copy.json"] : [])
  )
    throw new Error("ARCHIVE_EMBEDDED_PACKS_UNSUPPORTED");
  strictKeys(
    manifest.pins,
    [
      "engine",
      "eventChain",
      "random",
      "model",
      "modelHash",
      "rules",
      "rulesHash",
      "worldHash",
    ],
    "ARCHIVE_PINS",
  );
  const manifestPins = manifest.pins as unknown as Record<string, unknown>;
  if (Array.isArray(expected)) {
    const matches = expected.some((pins) =>
      ("worldHash" in pins || roster) && Object.entries(pins).every(([key, value]) => manifestPins[key] === value),
    );
    if (!matches) throw new Error("ARCHIVE_PINS_UNSUPPORTED");
  } else {
    for (const [key, value] of Object.entries(expected)) {
      if (manifestPins[key] !== value)
        throw new Error(`ARCHIVE_PIN_UNSUPPORTED_${key}`);
    }
  }
  for (const name of payloadNames) {
    const data = files.get(name);
    if (!data) throw new Error(`ARCHIVE_MISSING_${name}`);
    const meta = manifest.files[name];
    if (
      !meta ||
      meta.bytes !== data.length ||
      meta.sha256 !== (await sha256Bytes(data))
    )
      throw new Error(`ARCHIVE_HASH_MISMATCH_${name}`);
  }
  let rosterPack: StagedRosterPack | null = null;
  if (roster) {
    const data = files.get("roster-pack.json")!;
    if (await sha256Bytes(data) !== manifest.rosterPackSha256) throw new Error("ARCHIVE_ROSTER_HASH_MISMATCH");
    let raw: unknown;
    try { raw = JSON.parse(decoder.decode(data)); } catch { throw new Error("ARCHIVE_ROSTER_JSON_INVALID"); }
    rosterPack = StagedRosterPackSchema.parse(raw);
  }
  let worldCopy: NewGameWorldCopy | null = null;
  if (presentation) {
    const data = files.get("world-copy.json")!;
    if (await sha256Bytes(data) !== manifest.worldCopySha256) throw new Error("ARCHIVE_WORLD_COPY_HASH_MISMATCH");
    let raw: unknown;
    try { raw = JSON.parse(decoder.decode(data)); } catch { throw new Error("ARCHIVE_WORLD_COPY_JSON_INVALID"); }
    worldCopy = await validateStoredWorldCopy(raw);
  }
  let session: unknown;
  try {
    session = JSON.parse(decoder.decode(files.get("game.json")!)) as unknown;
  } catch {
    throw new Error("ARCHIVE_GAME_JSON_INVALID");
  }
  const eventText = decoder.decode(files.get("events.ndjson")!);
  const archiveEvents = eventText.trim()
    ? eventText
        .trimEnd()
        .split("\n")
        .map((line) => JSON.parse(line))
    : [];
  const gameRecord = asRecord(session, "ARCHIVE_GAME");
  if (isRed5MomentsMatch(gameRecord, manifest.pins) !== red5MomentsVersion) throw new Error("ARCHIVE_VERSION_PINS_MISMATCH");
  // Rollout step 2: V6 only for a gameplay-model match with matching pins; V1 to V5 only for synthetic-alpha-01.
  if (exhibitionVersion) {
    // V11, V12 and V14: an LC_T20_SETUP_V3 match (V15: LC_T20_SETUP_V4, V16: LC_T20_SETUP_V5, V19: LC_T20_SETUP_V6), its pins naming its own model.
    const recorded = sessionModel(gameRecord);
    if (!recorded || recorded.format !== "T20" || recorded.model !== manifest.pins.model || recorded.modelHash !== manifest.pins.modelHash)
      throw new Error("ARCHIVE_MODEL_PINS_MISMATCH");
    // ADR 052: only the new engine plays a V16 match, and it plays no other.
    if ((version === T20_MOMENTS_ARCHIVE_VERSION) !== (manifest.pins.engine === "LC_T20_MATCH_V5")) throw new Error("ARCHIVE_VERSION_PINS_MISMATCH");
    // ADR 053: and the same for V19.
    if ((version === T20_REVIEWS_MATCH_ARCHIVE_VERSION) !== (manifest.pins.engine === "LC_T20_MATCH_V6")) throw new Error("ARCHIVE_VERSION_PINS_MISMATCH");
  } else if (directivesVersion) {
    // V8: pins name the match's own model, whichever it is.
    const recorded = sessionModel(gameRecord);
    if (!recorded || recorded.format !== "T20" || recorded.model !== manifest.pins.model || recorded.modelHash !== manifest.pins.modelHash)
      throw new Error("ARCHIVE_MODEL_PINS_MISMATCH");
  } else if (modelLayoutVersion || manifest.pins.model !== PROBABILITY_MODEL_ID || sessionModel(gameRecord)?.model !== PROBABILITY_MODEL_ID)
    validateArchiveModel(gameRecord, manifest.pins, gameplayVersion ? "T20" : odiGameplayVersion ? "ODI" : null, roster);
  let delegationJournal: DelegationJournal | null = null;
  if (hasDelegation) {
    let raw: unknown;
    try { raw = JSON.parse(decoder.decode(files.get("delegation.json")!)); } catch { throw new Error("ARCHIVE_DELEGATION_JSON_INVALID"); }
    delegationJournal = replayDelegationJournal(raw);
    validateDelegationForSession(delegationJournal, gameRecord);
  }
  const setup = gameRecord.setup ? asRecord(gameRecord.setup, "ARCHIVE_SETUP") : null;
  if (isODIMomentsMatch(setup, manifest.pins) !== odiMomentsVersion) throw new Error("ARCHIVE_VERSION_PINS_MISMATCH");
  if ((["LC_T20_ROSTER_SETUP_V2", "LC_T20_ROSTER_SETUP_V3", "LC_T20_ROSTER_SETUP_V4", "LC_ODI_ROSTER_SETUP_V2", "LC_ODI_ROSTER_SETUP_V3", "LC_RED5_ROSTER_SETUP_V2"].includes(String(setup?.setupVersion))) !== roster) throw new Error("ARCHIVE_ROSTER_VERSION_MISMATCH");
  // Rollout step 3: a roster set-up V3 (gameplay model) match only in V7, and V7 only for one; its pins name its model.
  if ((setup?.setupVersion === "LC_T20_ROSTER_SETUP_V3") !== rosterModelVersion) throw new Error("ARCHIVE_MODEL_VERSION_MISMATCH");
  // ADR 048: an exhibition model's match only in its own versions, and those only for one (never a roster match). Which of
  // them it is follows from its journal, below.
  if ((!roster && isT20ExhibitionArchiveModel(sessionModel(gameRecord))) !== exhibitionVersion) throw new Error("ARCHIVE_MODEL_VERSION_MISMATCH");
  // ADR 046: a one-day roster set-up V3 match only in V10, and V10 only for one.
  if ((setup?.setupVersion === "LC_ODI_ROSTER_SETUP_V3") !== odiRosterModelVersion) throw new Error("ARCHIVE_MODEL_VERSION_MISMATCH");
  // ADR 054: a roster set-up V4 match only in V22, and V22 only for one.
  if ((setup?.setupVersion === "LC_T20_ROSTER_SETUP_V4") !== rosterReviewsVersion) throw new Error("ARCHIVE_MODEL_VERSION_MISMATCH");
  if ((rosterModelVersion || odiRosterModelVersion || rosterReviewsVersion) && manifest.pins.model === PROBABILITY_MODEL_ID) throw new Error("ARCHIVE_MODEL_PINS_MISMATCH");
  if (rosterPack) validateRosterArchivePins(gameRecord, manifest.pins);
  if (rosterPack && (setup?.rosterPackHash !== manifest.rosterPackSha256 || asRecord(setup?.versions, "ARCHIVE_SETUP_VERSIONS").worldHash !== await sha256Bytes(encoder.encode(canonicalJson(rosterPack.world))) || manifest.pins.worldHash !== asRecord(setup?.versions, "ARCHIVE_SETUP_VERSIONS").worldHash)) throw new Error("ARCHIVE_ROSTER_MISMATCH");
  const sessionEvents = gameRecord.events;
  if (
    !Array.isArray(sessionEvents) ||
    canonicalJson(sessionEvents) !== canonicalJson(archiveEvents)
  )
    throw new Error("ARCHIVE_EVENT_STREAM_MISMATCH");
  let superOverRecord: AnySuperOverRecord | null = null;
  if (hasSuperOver) {
    let raw: unknown;
    try { raw = JSON.parse(decoder.decode(files.get("super-over.json")!)); } catch { throw new Error("ARCHIVE_SUPER_OVER_JSON_INVALID"); }
    superOverRecord = AnySuperOverRecordSchema.parse(raw);
    validateSuperOverForSession(superOverRecord, gameRecord);
  }
  let directiveJournal: DirectiveJournal | null = null;
  if (hasDirectives) {
    let raw: unknown;
    try { raw = JSON.parse(decoder.decode(files.get("directive-journal.json")!)); } catch { throw new Error("ARCHIVE_DIRECTIVES_JSON_INVALID"); }
    directiveJournal = replayDirectiveJournal(raw);
    // V8 holds only V1 journals, and V22 only V5 ones. Those of V11, V12, V14, V15, V16 and V19 are checked by the one rule, below.
    if (!exhibitionVersion && !odiGameplayVersion && directiveJournal.version !== (rosterReviewsVersion ? DIRECTIVE_JOURNAL_V5_VERSION : DIRECTIVE_JOURNAL_VERSION)) throw new Error("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    // V13 and V17 hold exactly the one-day journals.
    if ((directiveJournal.version === DIRECTIVE_JOURNAL_V3_VERSION) !== odiGameplayVersion) throw new Error("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    // This build writes V8 only for a journal with a SHEET entry; any valid journal is accepted on read all the same.
    validateDirectivesForSession(directiveJournal, gameRecord);
  }
  if (exhibitionVersion && t20ExhibitionArchiveVersion(gameRecord, directiveJournal?.version ?? null) !== version) throw new Error("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  return { session, summary: manifest.summary, manifest, worldCopy, rosterPack, delegationJournal, superOverRecord, directiveJournal };
}


export const SEASON_PORTABLE_ARCHIVE_VERSION = "LC_T20_SEASON_PORTABLE_V1" as const;
export const SEASON_PRESENTATION_ARCHIVE_VERSION = "LC_T20_SEASON_PORTABLE_V2" as const;
export const SEASON_EVENT_ARCHIVES_PORTABLE_VERSION = "LC_T20_SEASON_PORTABLE_V3_EVENT_ARCHIVES" as const;

export async function createSeasonPortableArchive(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  completedArchiveRaw: unknown | null = null,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  awardsLedgerRaw: unknown | null = null,
): Promise<Uint8Array> {
  const state = await validateT20SeasonState(stateRaw);
  const summary = SeasonSaveSummarySchema.parse(summaryRaw);
  if (summary.seasonId !== state.seasonId || summary.stateSha256 !== state.stateSha256 || summary.revision !== state.revision)
    throw new Error("SEASON_ARCHIVE_SUMMARY_STATE_MISMATCH");
  const completedArchive = completedArchiveRaw === null ? null : await validateT20SeasonArchive(completedArchiveRaw);
  if ((state.phase === "COMPLETE") !== Boolean(completedArchive))
    throw new Error("SEASON_ARCHIVE_COMPLETION_PAYLOAD_MISMATCH");
  if (completedArchive && completedArchive.stateSha256 !== state.stateSha256)
    throw new Error("SEASON_ARCHIVE_FINAL_STATE_MISMATCH");
  const validatedEventArchives = matchEventArchivesRaw && matchEventArchivesRaw.length > 0
    ? (await validateSeasonMatchEventArchiveSet(matchEventArchivesRaw, state)).archives
    : [];
  const payloads: Entry[] = [
    { name: "game.json", data: encoder.encode(canonicalJson(state)) },
    { name: "events.ndjson", data: encoder.encode(state.completedMatches.map((m) => canonicalJson(m)).join("\n") + (state.completedMatches.length ? "\n" : "")) },
    { name: "projection.json", data: encoder.encode(canonicalJson(state.projection)) },
  ];
  if (completedArchive) payloads.push({ name: "season-archive.json", data: encoder.encode(canonicalJson(completedArchive)) });
  const worldCopy = worldCopyRaw === null ? null : await validateStoredWorldCopy(worldCopyRaw);
  if (worldCopy) payloads.push({ name: "world-copy.json", data: encoder.encode(canonicalJson(worldCopy)) });
  if (validatedEventArchives.length > 0) {
    payloads.push({
      name: "match-events.ndjson",
      data: encoder.encode(validatedEventArchives.map((a) => canonicalJson(a)).join("\n") + "\n"),
    });
  }
  // awards-ledger.json is no longer written: it is derived from the match events and is
  // rebuilt on import. Writing it widened this archive version in place (audit 16 Nov 2026).
  void awardsLedgerRaw;
  const fileMeta: Record<string, { bytes: number; sha256: string }> = {};
  for (const payload of payloads) fileMeta[payload.name] = { bytes: payload.data.length, sha256: await sha256Bytes(payload.data) };
  const manifestValues = {
    exportedAt,
    summary,
    files: fileMeta,
  };
  const manifest = validatedEventArchives.length > 0
    ? SeasonPortableManifestV3Schema.parse({
        ...manifestValues,
        archiveVersion: SEASON_EVENT_ARCHIVES_PORTABLE_VERSION,
        saveSchema: worldCopy ? SEASON_PRESENTATION_SAVE_SCHEMA_VERSION : SEASON_SAVE_SCHEMA_VERSION,
        ...(worldCopy ? { worldCopySha256: fileMeta["world-copy.json"]!.sha256 } : {}),
        matchEventArchiveCount: validatedEventArchives.length,
      })
    : worldCopy
      ? SeasonPortableManifestV2Schema.parse({
          ...manifestValues,
          archiveVersion: SEASON_PRESENTATION_ARCHIVE_VERSION,
          saveSchema: SEASON_PRESENTATION_SAVE_SCHEMA_VERSION,
          worldCopySha256: fileMeta["world-copy.json"]!.sha256,
        })
      : SeasonPortableManifestSchema.parse({
          ...manifestValues,
          archiveVersion: SEASON_PORTABLE_ARCHIVE_VERSION,
          saveSchema: SEASON_SAVE_SCHEMA_VERSION,
        });
  const archive = makeZip([{ name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) }, ...payloads]);
  if (archive.length > MAX_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

export async function readSeasonPortableArchive(bytes: Uint8Array): Promise<{
  state: T20SeasonState;
  summary: SeasonSaveSummary;
  manifest: SeasonPortableManifest | SeasonPortableManifestV2 | SeasonPortableManifestV3;
  seasonArchive: SeasonArchive | null;
  worldCopy: NewGameWorldCopy | null;
  matchEventArchives: CompletedCareerMatchEventArchive[];
  awardsLedger: CareerAwardsLedger | null;
}> {
  const files = parseZip(bytes);
  const allowed = new Set(["manifest.json", "game.json", "events.ndjson", "projection.json", "season-archive.json", "world-copy.json", "match-events.ndjson", "awards-ledger.json"]);
  for (const name of files.keys()) if (!allowed.has(name)) throw new Error("SEASON_ARCHIVE_FILE_NOT_ALLOWED");
  for (const required of ["manifest.json", "game.json", "events.ndjson", "projection.json"])
    if (!files.has(required)) throw new Error(`SEASON_ARCHIVE_MISSING_${required}`);
  let manifestRaw: unknown;
  try { manifestRaw = JSON.parse(decoder.decode(files.get("manifest.json")!)); } catch { throw new Error("SEASON_ARCHIVE_MANIFEST_JSON_INVALID"); }
  const version = (manifestRaw as { archiveVersion?: unknown } | null)?.archiveVersion;
  if (
    version !== SEASON_PORTABLE_ARCHIVE_VERSION &&
    version !== SEASON_PRESENTATION_ARCHIVE_VERSION &&
    version !== SEASON_EVENT_ARCHIVES_PORTABLE_VERSION
  ) {
    throw new Error("SEASON_ARCHIVE_VERSION_UNSUPPORTED");
  }
  const manifest = version === SEASON_EVENT_ARCHIVES_PORTABLE_VERSION
    ? SeasonPortableManifestV3Schema.parse(manifestRaw)
    : version === SEASON_PRESENTATION_ARCHIVE_VERSION
      ? SeasonPortableManifestV2Schema.parse(manifestRaw)
      : SeasonPortableManifestSchema.parse(manifestRaw);
  const expectsWorldCopy =
    manifest.archiveVersion === SEASON_PRESENTATION_ARCHIVE_VERSION ||
    (manifest.archiveVersion === SEASON_EVENT_ARCHIVES_PORTABLE_VERSION && manifest.saveSchema === SEASON_PRESENTATION_SAVE_SCHEMA_VERSION);
  if (expectsWorldCopy !== files.has("world-copy.json")) throw new Error("SEASON_ARCHIVE_WORLD_COPY_FILE_MISMATCH");
  if ((manifest.archiveVersion === SEASON_EVENT_ARCHIVES_PORTABLE_VERSION) !== files.has("match-events.ndjson"))
    throw new Error("SEASON_ARCHIVE_MATCH_EVENTS_FILE_MISMATCH");
  const actualPayloadNames = [...files.keys()].filter((name) => name !== "manifest.json").sort();
  const declaredNames = Object.keys(manifest.files).sort();
  if (canonicalJson(actualPayloadNames) !== canonicalJson(declaredNames)) throw new Error("SEASON_ARCHIVE_FILE_SET_MISMATCH");
  for (const name of declaredNames) {
    const data = files.get(name);
    if (!data) throw new Error(`SEASON_ARCHIVE_MISSING_${name}`);
    const meta = manifest.files[name]!;
    if (data.length !== meta.bytes || await sha256Bytes(data) !== meta.sha256) throw new Error(`SEASON_ARCHIVE_HASH_MISMATCH_${name}`);
  }
  let worldCopy: NewGameWorldCopy | null = null;
  if (expectsWorldCopy) {
    const payload = files.get("world-copy.json")!;
    const expectedCopyHash = "worldCopySha256" in manifest ? manifest.worldCopySha256 : undefined;
    if (!expectedCopyHash || await sha256Bytes(payload) !== expectedCopyHash) throw new Error("SEASON_ARCHIVE_WORLD_COPY_HASH_MISMATCH");
    let raw: unknown;
    try { raw = JSON.parse(decoder.decode(payload)); } catch { throw new Error("SEASON_ARCHIVE_WORLD_COPY_JSON_INVALID"); }
    worldCopy = await validateStoredWorldCopy(raw);
  }
  let stateRaw: unknown;
  try { stateRaw = JSON.parse(decoder.decode(files.get("game.json")!)); } catch { throw new Error("SEASON_ARCHIVE_GAME_JSON_INVALID"); }
  const state = await validateT20SeasonState(stateRaw);
  const summary = SeasonSaveSummarySchema.parse(manifest.summary);
  if (summary.seasonId !== state.seasonId || summary.stateSha256 !== state.stateSha256 || summary.revision !== state.revision) throw new Error("SEASON_ARCHIVE_SUMMARY_STATE_MISMATCH");
  const eventText = decoder.decode(files.get("events.ndjson")!);
  const eventLines = eventText.length ? eventText.split("\n").filter(Boolean) : [];
  if (eventLines.length !== state.completedMatches.length) throw new Error("SEASON_ARCHIVE_EVENT_COUNT_MISMATCH");
  for (let index = 0; index < eventLines.length; index += 1) {
    let parsed: unknown; try { parsed = JSON.parse(eventLines[index]!); } catch { throw new Error("SEASON_ARCHIVE_EVENT_JSON_INVALID"); }
    if (canonicalJson(parsed) !== canonicalJson(state.completedMatches[index])) throw new Error(`SEASON_ARCHIVE_EVENT_MISMATCH_${index}`);
  }
  let matchEventArchives: CompletedCareerMatchEventArchive[] = [];
  if (manifest.archiveVersion === SEASON_EVENT_ARCHIVES_PORTABLE_VERSION) {
    const matchEventsText = decoder.decode(files.get("match-events.ndjson")!);
    const lines = matchEventsText.length ? matchEventsText.split("\n").filter(Boolean) : [];
    if (lines.length !== manifest.matchEventArchiveCount) throw new Error("SEASON_ARCHIVE_MATCH_EVENT_ARCHIVE_COUNT_MISMATCH");
    const rawArchives = lines.map((line) => {
      try { return JSON.parse(line); } catch { throw new Error("SEASON_ARCHIVE_MATCH_EVENT_ARCHIVE_JSON_INVALID"); }
    });
    matchEventArchives = (await validateSeasonMatchEventArchiveSet(rawArchives, state)).archives;
  }
  let projectionRaw: unknown;
  try { projectionRaw = JSON.parse(decoder.decode(files.get("projection.json")!)); } catch { throw new Error("SEASON_ARCHIVE_PROJECTION_JSON_INVALID"); }
  if (canonicalJson(projectionRaw) !== canonicalJson(state.projection)) throw new Error("SEASON_ARCHIVE_PROJECTION_MISMATCH");
  let seasonArchive: SeasonArchive | null = null;
  if (files.has("season-archive.json")) {
    let raw: unknown; try { raw = JSON.parse(decoder.decode(files.get("season-archive.json")!)); } catch { throw new Error("SEASON_ARCHIVE_FINAL_JSON_INVALID"); }
    seasonArchive = await validateT20SeasonArchive(SeasonArchiveSchema.parse(raw));
    if (seasonArchive.stateSha256 !== state.stateSha256) throw new Error("SEASON_ARCHIVE_FINAL_STATE_MISMATCH");
  }
  if ((state.phase === "COMPLETE") !== Boolean(seasonArchive)) throw new Error("SEASON_ARCHIVE_COMPLETION_PAYLOAD_MISMATCH");
  let awardsLedger: CareerAwardsLedger | null = null;
  if (files.has("awards-ledger.json")) {
    let ledgerRaw: unknown;
    try { ledgerRaw = JSON.parse(decoder.decode(files.get("awards-ledger.json")!)); } catch { throw new Error("SEASON_ARCHIVE_AWARDS_LEDGER_JSON_INVALID"); }
    awardsLedger = CareerAwardsLedgerSchema.parse(ledgerRaw);
  }
  return { state, summary, manifest, seasonArchive, worldCopy, matchEventArchives, awardsLedger };
}

export const ROSTER_SEASON_PORTABLE_VERSION = "LC_T20_ROSTER_SEASON_PORTABLE_V1" as const;

async function validateRosterArchiveContents(stateRaw: unknown, packRaw: unknown, summaryRaw: unknown) {
  const state = RosterSeasonStateSchema.parse(stateRaw);
  const rosterPack = StagedRosterPackSchema.parse(packRaw);
  const summary = SeasonSaveSummarySchema.parse(summaryRaw);
  const bytes = (value: unknown) => encoder.encode(canonicalJson(value));
  const { stateSha256, ...core } = state;
  if (await sha256Bytes(bytes(core)) !== stateSha256 ||
      await sha256Bytes(bytes(rosterPack)) !== state.schedule.rosterPackHash ||
      await sha256Bytes(bytes(rosterPack.world)) !== state.schedule.worldHash ||
      state.careerState.rosterPackHash !== state.schedule.rosterPackHash ||
      state.careerState.scheduleSha256 !== state.schedule.scheduleSha256 ||
      summary.stateSha256 !== stateSha256 || summary.seasonId !== state.schedule.request.seasonId ||
      summary.careerId !== state.careerId || summary.controlledTeamId !== state.controlledTeamId ||
      summary.currentDate !== state.careerState.currentDate || summary.revision !== state.revision ||
      summary.completedFixtures !== state.outcomes.length || summary.phase !== state.phase) {
    throw new Error("ROSTER_SEASON_ARCHIVE_BINDING_MISMATCH");
  }
  return { state, rosterPack, summary };
}

export async function createRosterSeasonPortableArchive(stateRaw: unknown, packRaw: unknown, summaryRaw: unknown, exportedAt: string): Promise<Uint8Array> {
  const { state, rosterPack, summary } = await validateRosterArchiveContents(stateRaw, packRaw, summaryRaw);
  const payloads: Entry[] = [
    { name: "game.json", data: encoder.encode(canonicalJson(state)) },
    { name: "roster-pack.json", data: encoder.encode(canonicalJson(rosterPack)) },
  ];
  const files: Record<string, { bytes: number; sha256: string }> = {};
  for (const item of payloads) files[item.name] = { bytes: item.data.length, sha256: await sha256Bytes(item.data) };
  const manifest = RosterSeasonPortableManifestSchema.parse({ archiveVersion: ROSTER_SEASON_PORTABLE_VERSION,
    saveSchema: ROSTER_SEASON_SAVE_VERSION, exportedAt, summary, files, rosterPackSha256: files["roster-pack.json"]!.sha256 });
  const archive = makeZip([{ name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) }, ...payloads]);
  if (archive.length > MAX_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

export async function readRosterSeasonPortableArchive(bytes: Uint8Array): Promise<{ state: RosterSeasonState; rosterPack: StagedRosterPack; summary: SeasonSaveSummary }> {
  const files = parseZip(bytes);
  if (canonicalJson([...files.keys()].sort()) !== canonicalJson(["game.json", "manifest.json", "roster-pack.json"])) throw new Error("ROSTER_SEASON_ARCHIVE_FILE_SET_MISMATCH");
  const parse = (name: string): unknown => {
    try { return JSON.parse(decoder.decode(files.get(name)!)); } catch { throw new Error("ROSTER_SEASON_ARCHIVE_JSON_INVALID"); }
  };
  const raw = parse("manifest.json");
  if ((raw as { archiveVersion?: unknown } | null)?.archiveVersion !== ROSTER_SEASON_PORTABLE_VERSION) throw new Error("ROSTER_SEASON_ARCHIVE_VERSION_UNSUPPORTED");
  const manifest = RosterSeasonPortableManifestSchema.parse(raw);
  if (canonicalJson(Object.keys(manifest.files).sort()) !== canonicalJson(["game.json", "roster-pack.json"])) throw new Error("ROSTER_SEASON_ARCHIVE_FILE_SET_MISMATCH");
  for (const name of ["game.json", "roster-pack.json"]) {
    const payload = files.get(name)!; const meta = manifest.files[name]!;
    if (payload.length !== meta.bytes || await sha256Bytes(payload) !== meta.sha256) throw new Error("ROSTER_SEASON_ARCHIVE_HASH_MISMATCH");
  }
  if (manifest.rosterPackSha256 !== manifest.files["roster-pack.json"]!.sha256) throw new Error("ROSTER_SEASON_ARCHIVE_PACK_MISMATCH");
  return validateRosterArchiveContents(parse("game.json"), parse("roster-pack.json"), manifest.summary);
}

export async function createPersistentWorldPortableArchive(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  awardsLedgerRaw: unknown | null = null,
): Promise<Uint8Array> {
  const state = await validatePersistentWorldState(stateRaw);
  const summary = PersistentWorldSaveSummarySchema.parse(summaryRaw);
  if (
    summary.worldId !== state.worldIdentity.worldId ||
    summary.careerId !== state.careerId ||
    summary.controlledTeamId !== state.controlledTeamId ||
    summary.currentSeasonNumber !== state.currentSeasonNumber ||
    summary.currentCalendarYear !== state.currentCalendarYear ||
    summary.completedSeasonCount !== state.completedSeasons.length ||
    summary.seasonId !== state.currentSeason.seasonId ||
    summary.currentDate !== state.currentSeason.careerState.currentDate ||
    summary.revision !== state.revision ||
    summary.completedFixtures !== state.currentSeason.completedMatches.length ||
    summary.phase !== state.currentSeason.phase ||
    summary.stateSha256 !== state.stateSha256
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_SUMMARY_MISMATCH");
  }

  const validatedEventArchives =
    matchEventArchivesRaw && matchEventArchivesRaw.length > 0
      ? (await validatePersistentWorldMatchEventArchiveSet(matchEventArchivesRaw, state)).archives
      : [];
  const worldCopy = worldCopyRaw === null ? null : await validateStoredWorldCopy(worldCopyRaw);

  const payloads: Entry[] = [
    { name: "game.json", data: encoder.encode(canonicalJson(state)) },
    {
      name: "completed-seasons.ndjson",
      data: encoder.encode(
        state.completedSeasons.map((record) => canonicalJson(record)).join("\n") +
          (state.completedSeasons.length > 0 ? "\n" : ""),
      ),
    },
    {
      name: "career-projection.json",
      data: encoder.encode(canonicalJson(state.careerProjection)),
    },
    {
      name: "active-events.ndjson",
      data: encoder.encode(
        state.currentSeason.completedMatches.map((m) => canonicalJson(m)).join("\n") +
          (state.currentSeason.completedMatches.length > 0 ? "\n" : ""),
      ),
    },
  ];
  if (worldCopy) {
    payloads.push({ name: "world-copy.json", data: encoder.encode(canonicalJson(worldCopy)) });
  }
  if (validatedEventArchives.length > 0) {
    payloads.push({
      name: "match-events.ndjson",
      data: encoder.encode(
        validatedEventArchives.map((archive) => canonicalJson(archive)).join("\n") + "\n",
      ),
    });
  }

  // awards-ledger.json is no longer written: it is derived from the match events and is
  // rebuilt on import. Writing it widened this archive version in place (audit 16 Nov 2026).
  void awardsLedgerRaw;
  const fileMeta: Record<string, { bytes: number; sha256: string }> = {};
  for (const payload of payloads) {
    fileMeta[payload.name] = {
      bytes: payload.data.length,
      sha256: await sha256Bytes(payload.data),
    };
  }

  const manifest = PersistentWorldPortableManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_ARCHIVE_VERSION,
    saveSchema: worldCopy
      ? PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION
      : PERSISTENT_WORLD_SAVE_SCHEMA_VERSION,
    ...(worldCopy ? { worldCopySha256: fileMeta["world-copy.json"]!.sha256 } : {}),
    exportedAt,
    summary,
    careerProjectionSha256: state.careerProjection.projectionSha256,
    matchEventArchiveCount: validatedEventArchives.length,
    files: fileMeta,
  });
  const archive = makeZip([
    { name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) },
    ...payloads,
  ]);
  if (archive.length > MAX_PERSISTENT_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

export async function readPersistentWorldPortableArchive(bytes: Uint8Array): Promise<{
  state: PersistentWorldState;
  summary: PersistentWorldSaveSummary;
  manifest: PersistentWorldPortableManifest;
  worldCopy: NewGameWorldCopy | null;
  matchEventArchives: CompletedCareerMatchEventArchive[];
  awardsLedger: CareerAwardsLedger | null;
}> {
  const files = parseZip(bytes, MAX_PERSISTENT_ARCHIVE_BYTES, MAX_PERSISTENT_EXPANDED_BYTES);
  const allowed = new Set([
    "manifest.json",
    "game.json",
    "completed-seasons.ndjson",
    "career-projection.json",
    "active-events.ndjson",
    "world-copy.json",
    "match-events.ndjson",
    "awards-ledger.json",
  ]);
  for (const name of files.keys()) {
    if (!allowed.has(name)) throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_NOT_ALLOWED");
  }
  for (const required of [
    "manifest.json",
    "game.json",
    "completed-seasons.ndjson",
    "career-projection.json",
    "active-events.ndjson",
  ]) {
    if (!files.has(required)) throw new Error(`PERSISTENT_WORLD_ARCHIVE_MISSING_${required}`);
  }

  let manifestRaw: unknown;
  try {
    manifestRaw = JSON.parse(decoder.decode(files.get("manifest.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_MANIFEST_JSON_INVALID");
  }
  if (
    (manifestRaw as { archiveVersion?: unknown } | null)?.archiveVersion !==
    PERSISTENT_WORLD_PORTABLE_ARCHIVE_VERSION
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_VERSION_UNSUPPORTED");
  }
  const manifest = PersistentWorldPortableManifestSchema.parse(manifestRaw);
  const expectsWorldCopy =
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION;
  if (expectsWorldCopy !== files.has("world-copy.json")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_FILE_MISMATCH");
  }
  if ((manifest.matchEventArchiveCount > 0) !== files.has("match-events.ndjson")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENTS_FILE_MISMATCH");
  }
  const actualPayloadNames = [...files.keys()].filter((name) => name !== "manifest.json").sort();
  const declaredNames = Object.keys(manifest.files).sort();
  if (canonicalJson(actualPayloadNames) !== canonicalJson(declaredNames)) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_SET_MISMATCH");
  }
  for (const name of declaredNames) {
    const data = files.get(name);
    if (!data) throw new Error(`PERSISTENT_WORLD_ARCHIVE_MISSING_${name}`);
    const meta = manifest.files[name]!;
    if (data.length !== meta.bytes || (await sha256Bytes(data)) !== meta.sha256) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_HASH_MISMATCH_${name}`);
    }
  }

  let worldCopy: NewGameWorldCopy | null = null;
  if (expectsWorldCopy) {
    const payload = files.get("world-copy.json")!;
    if (!manifest.worldCopySha256 || (await sha256Bytes(payload)) !== manifest.worldCopySha256) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_HASH_MISMATCH");
    }
    let raw: unknown;
    try {
      raw = JSON.parse(decoder.decode(payload));
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_JSON_INVALID");
    }
    worldCopy = await validateStoredWorldCopy(raw);
  }

  let stateRaw: unknown;
  try {
    stateRaw = JSON.parse(decoder.decode(files.get("game.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_GAME_JSON_INVALID");
  }
  const state = await validatePersistentWorldState(stateRaw);
  const summary = PersistentWorldSaveSummarySchema.parse(manifest.summary);
  if (
    summary.worldId !== state.worldIdentity.worldId ||
    summary.careerId !== state.careerId ||
    summary.controlledTeamId !== state.controlledTeamId ||
    summary.currentSeasonNumber !== state.currentSeasonNumber ||
    summary.currentCalendarYear !== state.currentCalendarYear ||
    summary.completedSeasonCount !== state.completedSeasons.length ||
    summary.seasonId !== state.currentSeason.seasonId ||
    summary.currentDate !== state.currentSeason.careerState.currentDate ||
    summary.revision !== state.revision ||
    summary.completedFixtures !== state.currentSeason.completedMatches.length ||
    summary.phase !== state.currentSeason.phase ||
    summary.stateSha256 !== state.stateSha256 ||
    manifest.careerProjectionSha256 !== state.careerProjection.projectionSha256
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_SUMMARY_MISMATCH");
  }

  const historyText = decoder.decode(files.get("completed-seasons.ndjson")!);
  const historyLines = historyText.length ? historyText.split("\n").filter(Boolean) : [];
  if (historyLines.length !== state.completedSeasons.length) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_HISTORY_COUNT_MISMATCH");
  }
  for (let i = 0; i < historyLines.length; i += 1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(historyLines[i]!);
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_HISTORY_JSON_INVALID");
    }
    if (canonicalJson(parsed) !== canonicalJson(state.completedSeasons[i])) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_HISTORY_MISMATCH_${i}`);
    }
  }

  let careerProjectionRaw: unknown;
  try {
    careerProjectionRaw = JSON.parse(decoder.decode(files.get("career-projection.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_CAREER_PROJECTION_JSON_INVALID");
  }
  if (canonicalJson(careerProjectionRaw) !== canonicalJson(state.careerProjection)) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_CAREER_PROJECTION_MISMATCH");
  }

  const activeEventsText = decoder.decode(files.get("active-events.ndjson")!);
  const activeEventLines = activeEventsText.length
    ? activeEventsText.split("\n").filter(Boolean)
    : [];
  if (activeEventLines.length !== state.currentSeason.completedMatches.length) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_COUNT_MISMATCH");
  }
  for (let i = 0; i < activeEventLines.length; i += 1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(activeEventLines[i]!);
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_JSON_INVALID");
    }
    if (canonicalJson(parsed) !== canonicalJson(state.currentSeason.completedMatches[i])) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_MISMATCH_${i}`);
    }
  }

  let matchEventArchives: CompletedCareerMatchEventArchive[] = [];
  if (manifest.matchEventArchiveCount > 0) {
    const matchEventsText = decoder.decode(files.get("match-events.ndjson")!);
    const lines = matchEventsText.length ? matchEventsText.split("\n").filter(Boolean) : [];
    if (lines.length !== manifest.matchEventArchiveCount) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_COUNT_MISMATCH");
    }
    const rawArchives = lines.map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_JSON_INVALID");
      }
    });
    const validatedArchives = (
      await validatePersistentWorldMatchEventArchiveSet(rawArchives, state)
    ).archives;
    matchEventArchives = await Promise.all(
      validatedArchives.map((archive) => validateCompletedCareerMatchEventArchive(archive)),
    );
  }

  let awardsLedger: CareerAwardsLedger | null = null;
  if (files.has("awards-ledger.json")) {
    let ledgerRaw: unknown;
    try { ledgerRaw = JSON.parse(decoder.decode(files.get("awards-ledger.json")!)); } catch { throw new Error("PERSISTENT_WORLD_ARCHIVE_AWARDS_LEDGER_JSON_INVALID"); }
    awardsLedger = CareerAwardsLedgerSchema.parse(ledgerRaw);
  }
  return { state, summary, manifest, worldCopy, matchEventArchives, awardsLedger };
}

export async function createPersistentWorldPortableArchiveV2(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
  awardsLedgerRaw: unknown | null = null,
): Promise<Uint8Array> {
  const state = await validatePersistentWorldStateV2(stateRaw);
  const summary = PersistentWorldSaveSummarySchema.parse(summaryRaw);
  if (
    summary.worldId !== state.worldIdentity.worldId ||
    summary.careerId !== state.careerId ||
    summary.controlledTeamId !== state.controlledTeamId ||
    summary.currentSeasonNumber !== state.currentSeasonNumber ||
    summary.currentCalendarYear !== state.currentCalendarYear ||
    summary.completedSeasonCount !== state.completedSeasons.length ||
    summary.seasonId !== state.currentSeason.seasonId ||
    summary.currentDate !== state.currentSeason.careerState.currentDate ||
    summary.revision !== state.revision ||
    summary.completedFixtures !== state.currentSeason.completedMatches.length ||
    summary.phase !== state.currentSeason.phase ||
    summary.stateSha256 !== state.stateSha256
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_SUMMARY_MISMATCH");
  }

  const validatedEventArchives =
    matchEventArchivesRaw && matchEventArchivesRaw.length > 0
      ? (await validatePersistentWorldMatchEventArchiveSet(matchEventArchivesRaw, state)).archives
      : [];
  const worldCopy = worldCopyRaw === null ? null : await validateStoredWorldCopy(worldCopyRaw);

  const packMap = new Map<string, StagedRosterPack>();
  if (seasonRosterPacksRaw) {
    for (const rawPack of seasonRosterPacksRaw) {
      const parsedPack = StagedRosterPackSchema.parse(rawPack);
      const packSha = await sha256Bytes(encoder.encode(canonicalJson(parsedPack)));
      packMap.set(packSha, parsedPack);
    }
  }
  if (state.lifecycle.activeRosterPack) {
    const activePack = StagedRosterPackSchema.parse(state.lifecycle.activeRosterPack);
    const activeSha = await sha256Bytes(encoder.encode(canonicalJson(activePack)));
    packMap.set(activeSha, activePack);
  }
  const sortedRosterPacks = [...packMap.entries()].sort(([a], [b]) => a.localeCompare(b));

  const payloads: Entry[] = [
    { name: "game.json", data: encoder.encode(canonicalJson(state)) },
    {
      name: "completed-seasons.ndjson",
      data: encoder.encode(
        state.completedSeasons.map((record) => canonicalJson(record)).join("\n") +
          (state.completedSeasons.length > 0 ? "\n" : ""),
      ),
    },
    {
      name: "career-projection.json",
      data: encoder.encode(canonicalJson(state.careerProjection)),
    },
    {
      name: "active-events.ndjson",
      data: encoder.encode(
        state.currentSeason.completedMatches.map((m) => canonicalJson(m)).join("\n") +
          (state.currentSeason.completedMatches.length > 0 ? "\n" : ""),
      ),
    },
  ];
  if (sortedRosterPacks.length > 0) {
    payloads.push({
      name: "lifecycle-roster-packs.ndjson",
      data: encoder.encode(
        sortedRosterPacks
          .map(([sha256, rosterPack]) => canonicalJson({ sha256, rosterPack }))
          .join("\n") + "\n",
      ),
    });
  }
  if (worldCopy) {
    payloads.push({ name: "world-copy.json", data: encoder.encode(canonicalJson(worldCopy)) });
  }
  if (validatedEventArchives.length > 0) {
    payloads.push({
      name: "match-events.ndjson",
      data: encoder.encode(
        validatedEventArchives.map((archive) => canonicalJson(archive)).join("\n") + "\n",
      ),
    });
  }

  // awards-ledger.json is no longer written: it is derived from the match events and is
  // rebuilt on import. Writing it widened this archive version in place (audit 16 Nov 2026).
  void awardsLedgerRaw;
  const fileMeta: Record<string, { bytes: number; sha256: string }> = {};
  for (const payload of payloads) {
    fileMeta[payload.name] = {
      bytes: payload.data.length,
      sha256: await sha256Bytes(payload.data),
    };
  }

  const manifest = PersistentWorldPortableV2ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V2_ARCHIVE_VERSION,
    saveSchema: worldCopy
      ? PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION
      : PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION,
    ...(worldCopy ? { worldCopySha256: fileMeta["world-copy.json"]!.sha256 } : {}),
    exportedAt,
    summary,
    careerProjectionSha256: state.careerProjection.projectionSha256,
    lifecycleSha256: state.lifecycle.lifecycleSha256,
    rosterPackHashes: sortedRosterPacks.map(([sha256]) => sha256),
    matchEventArchiveCount: validatedEventArchives.length,
    files: fileMeta,
  });
  const archive = makeZip([
    { name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) },
    ...payloads,
  ]);
  if (archive.length > MAX_PERSISTENT_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

export async function readPersistentWorldPortableArchiveV2(bytes: Uint8Array): Promise<{
  state: PersistentWorldStateV2;
  summary: PersistentWorldSaveSummary;
  manifest: PersistentWorldPortableV2Manifest;
  worldCopy: NewGameWorldCopy | null;
  matchEventArchives: AnyCareerMatchEventArchive[];
  seasonRosterPacks: StagedRosterPack[];
  awardsLedger: CareerAwardsLedger | null;
}> {
  const files = parseZip(bytes, MAX_PERSISTENT_ARCHIVE_BYTES, MAX_PERSISTENT_EXPANDED_BYTES);
  const allowed = new Set([
    "manifest.json",
    "game.json",
    "completed-seasons.ndjson",
    "career-projection.json",
    "active-events.ndjson",
    "lifecycle-roster-packs.ndjson",
    "world-copy.json",
    "match-events.ndjson",
    "awards-ledger.json",
  ]);
  for (const name of files.keys()) {
    if (!allowed.has(name)) throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_NOT_ALLOWED");
  }
  for (const required of [
    "manifest.json",
    "game.json",
    "completed-seasons.ndjson",
    "career-projection.json",
    "active-events.ndjson",
  ]) {
    if (!files.has(required)) throw new Error(`PERSISTENT_WORLD_ARCHIVE_MISSING_${required}`);
  }

  let manifestRaw: unknown;
  try {
    manifestRaw = JSON.parse(decoder.decode(files.get("manifest.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_MANIFEST_JSON_INVALID");
  }
  if (
    (manifestRaw as { archiveVersion?: unknown } | null)?.archiveVersion !==
    PERSISTENT_WORLD_PORTABLE_V2_ARCHIVE_VERSION
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_VERSION_UNSUPPORTED");
  }
  const manifest = PersistentWorldPortableV2ManifestSchema.parse(manifestRaw);
  const expectsWorldCopy =
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION;
  if (expectsWorldCopy !== files.has("world-copy.json")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_FILE_MISMATCH");
  }
  if ((manifest.matchEventArchiveCount > 0) !== files.has("match-events.ndjson")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENTS_FILE_MISMATCH");
  }
  if ((manifest.rosterPackHashes.length > 0) !== files.has("lifecycle-roster-packs.ndjson")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACKS_FILE_MISMATCH");
  }
  const actualPayloadNames = [...files.keys()].filter((name) => name !== "manifest.json").sort();
  const declaredNames = Object.keys(manifest.files).sort();
  if (canonicalJson(actualPayloadNames) !== canonicalJson(declaredNames)) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_SET_MISMATCH");
  }
  for (const name of declaredNames) {
    const data = files.get(name);
    if (!data) throw new Error(`PERSISTENT_WORLD_ARCHIVE_MISSING_${name}`);
    const meta = manifest.files[name]!;
    if (data.length !== meta.bytes || (await sha256Bytes(data)) !== meta.sha256) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_HASH_MISMATCH_${name}`);
    }
  }

  let worldCopy: NewGameWorldCopy | null = null;
  if (expectsWorldCopy) {
    const payload = files.get("world-copy.json")!;
    if (!manifest.worldCopySha256 || (await sha256Bytes(payload)) !== manifest.worldCopySha256) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_HASH_MISMATCH");
    }
    let raw: unknown;
    try {
      raw = JSON.parse(decoder.decode(payload));
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_JSON_INVALID");
    }
    worldCopy = await validateStoredWorldCopy(raw);
  }

  let stateRaw: unknown;
  try {
    stateRaw = JSON.parse(decoder.decode(files.get("game.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_GAME_JSON_INVALID");
  }
  const state = await validatePersistentWorldStateV2(stateRaw);
  const summary = PersistentWorldSaveSummarySchema.parse(manifest.summary);
  if (
    summary.worldId !== state.worldIdentity.worldId ||
    summary.careerId !== state.careerId ||
    summary.controlledTeamId !== state.controlledTeamId ||
    summary.currentSeasonNumber !== state.currentSeasonNumber ||
    summary.currentCalendarYear !== state.currentCalendarYear ||
    summary.completedSeasonCount !== state.completedSeasons.length ||
    summary.seasonId !== state.currentSeason.seasonId ||
    summary.currentDate !== state.currentSeason.careerState.currentDate ||
    summary.revision !== state.revision ||
    summary.completedFixtures !== state.currentSeason.completedMatches.length ||
    summary.phase !== state.currentSeason.phase ||
    summary.stateSha256 !== state.stateSha256 ||
    manifest.careerProjectionSha256 !== state.careerProjection.projectionSha256 ||
    manifest.lifecycleSha256 !== state.lifecycle.lifecycleSha256
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_SUMMARY_MISMATCH");
  }

  const historyText = decoder.decode(files.get("completed-seasons.ndjson")!);
  const historyLines = historyText.length ? historyText.split("\n").filter(Boolean) : [];
  if (historyLines.length !== state.completedSeasons.length) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_HISTORY_COUNT_MISMATCH");
  }
  for (let i = 0; i < historyLines.length; i += 1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(historyLines[i]!);
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_HISTORY_JSON_INVALID");
    }
    if (canonicalJson(parsed) !== canonicalJson(state.completedSeasons[i])) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_HISTORY_MISMATCH_${i}`);
    }
  }

  let careerProjectionRaw: unknown;
  try {
    careerProjectionRaw = JSON.parse(decoder.decode(files.get("career-projection.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_CAREER_PROJECTION_JSON_INVALID");
  }
  if (canonicalJson(careerProjectionRaw) !== canonicalJson(state.careerProjection)) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_CAREER_PROJECTION_MISMATCH");
  }

  const activeEventsText = decoder.decode(files.get("active-events.ndjson")!);
  const activeEventLines = activeEventsText.length
    ? activeEventsText.split("\n").filter(Boolean)
    : [];
  if (activeEventLines.length !== state.currentSeason.completedMatches.length) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_COUNT_MISMATCH");
  }
  for (let i = 0; i < activeEventLines.length; i += 1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(activeEventLines[i]!);
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_JSON_INVALID");
    }
    if (canonicalJson(parsed) !== canonicalJson(state.currentSeason.completedMatches[i])) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_MISMATCH_${i}`);
    }
  }

  const seasonRosterPacks: StagedRosterPack[] = [];
  if (manifest.rosterPackHashes.length > 0) {
    const packsText = decoder.decode(files.get("lifecycle-roster-packs.ndjson")!);
    const lines = packsText.length ? packsText.split("\n").filter(Boolean) : [];
    if (lines.length !== manifest.rosterPackHashes.length) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_COUNT_MISMATCH");
    }
    const readPackHashes: string[] = [];
    for (const line of lines) {
      let parsedLine: { sha256?: unknown; rosterPack?: unknown };
      try {
        parsedLine = JSON.parse(line) as { sha256?: unknown; rosterPack?: unknown };
      } catch {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_JSON_INVALID");
      }
      const pack = StagedRosterPackSchema.parse(parsedLine.rosterPack);
      const actualSha = await sha256Bytes(encoder.encode(canonicalJson(pack)));
      if (parsedLine.sha256 !== actualSha) {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_HASH_MISMATCH");
      }
      readPackHashes.push(actualSha);
      seasonRosterPacks.push(pack);
    }
    if (
      canonicalJson([...readPackHashes].sort()) !==
      canonicalJson([...manifest.rosterPackHashes].sort())
    ) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_SET_MISMATCH");
    }
  }

  let matchEventArchives: AnyCareerMatchEventArchive[] = [];
  if (manifest.matchEventArchiveCount > 0) {
    const matchEventsText = decoder.decode(files.get("match-events.ndjson")!);
    const lines = matchEventsText.length ? matchEventsText.split("\n").filter(Boolean) : [];
    if (lines.length !== manifest.matchEventArchiveCount) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_COUNT_MISMATCH");
    }
    const rawArchives = lines.map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_JSON_INVALID");
      }
    });
    matchEventArchives = (
      await validatePersistentWorldMatchEventArchiveSet(rawArchives, state)
    ).archives;
  }

  let awardsLedger: CareerAwardsLedger | null = null;
  if (files.has("awards-ledger.json")) {
    let ledgerRaw: unknown;
    try { ledgerRaw = JSON.parse(decoder.decode(files.get("awards-ledger.json")!)); } catch { throw new Error("PERSISTENT_WORLD_ARCHIVE_AWARDS_LEDGER_JSON_INVALID"); }
    awardsLedger = CareerAwardsLedgerSchema.parse(ledgerRaw);
  }
  return { state, summary, manifest, worldCopy, matchEventArchives, seasonRosterPacks, awardsLedger };
}

async function buildPersistentWorldV3Contents(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
  worldVersion: "V3" | "V4" | "V5" | "V6" | "V7" | "V23" = "V3",
): Promise<{
  state: PersistentWorldStateV3 | PersistentWorldStateV4 | PersistentWorldStateV5 | PersistentWorldStateV6 | PersistentWorldStateV7 | PersistentWorldStateV23;
  summary: PersistentWorldSaveSummary;
  worldCopy: NewGameWorldCopy | null;
  sortedRosterPacks: [string, StagedRosterPack][];
  eventArchiveCount: number;
  payloads: Entry[];
}> {
  const state =
    worldVersion === "V23"
      ? await validatePersistentWorldStateV23(stateRaw)
      : worldVersion === "V7"
      ? await validatePersistentWorldStateV7(stateRaw)
      : worldVersion === "V6"
      ? await validatePersistentWorldStateV6(stateRaw)
      : worldVersion === "V5"
      ? await validatePersistentWorldStateV5(stateRaw)
      : worldVersion === "V4"
        ? await validatePersistentWorldStateV4(stateRaw)
        : await validatePersistentWorldStateV3(stateRaw);
  const summary = PersistentWorldSaveSummarySchema.parse(summaryRaw);
  if (
    summary.worldId !== state.worldIdentity.worldId ||
    summary.careerId !== state.careerId ||
    summary.controlledTeamId !== state.controlledTeamId ||
    summary.currentSeasonNumber !== state.currentSeasonNumber ||
    summary.currentCalendarYear !== state.currentCalendarYear ||
    summary.completedSeasonCount !== state.completedSeasons.length ||
    summary.seasonId !== state.currentSeason.seasonId ||
    summary.currentDate !== state.currentSeason.careerState.currentDate ||
    summary.revision !== state.revision ||
    summary.completedFixtures !== state.currentSeason.completedMatches.length ||
    summary.phase !== state.currentSeason.phase ||
    summary.stateSha256 !== state.stateSha256
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_SUMMARY_MISMATCH");
  }

  const validatedEventArchives =
    matchEventArchivesRaw && matchEventArchivesRaw.length > 0
      ? (await validatePersistentWorldMatchEventArchiveSet(matchEventArchivesRaw, state)).archives
      : [];
  const worldCopy = worldCopyRaw === null ? null : await validateStoredWorldCopy(worldCopyRaw);

  const packMap = new Map<string, StagedRosterPack>();
  if (seasonRosterPacksRaw) {
    for (const rawPack of seasonRosterPacksRaw) {
      const parsedPack = StagedRosterPackSchema.parse(rawPack);
      const packSha = await sha256Bytes(encoder.encode(canonicalJson(parsedPack)));
      packMap.set(packSha, parsedPack);
    }
  }
  if (state.lifecycle.activeRosterPack) {
    const activePack = StagedRosterPackSchema.parse(state.lifecycle.activeRosterPack);
    const activeSha = await sha256Bytes(encoder.encode(canonicalJson(activePack)));
    packMap.set(activeSha, activePack);
  }
  if (worldVersion === "V4" || worldVersion === "V5" || worldVersion === "V6" || worldVersion === "V7" || worldVersion === "V23") {
    // The stored rows are the full history; the embedded packs are included in case a row is missing.
    for (const pack of state.lifecycle.historicalRosterPacks) {
      const parsedPack = StagedRosterPackSchema.parse(pack);
      packMap.set(await sha256Bytes(encoder.encode(canonicalJson(parsedPack))), parsedPack);
    }
    assertLifecycleArchivePacksPresent(validatedEventArchives, new Set(packMap.keys()));
  }
  const sortedRosterPacks = [...packMap.entries()].sort(([a], [b]) => a.localeCompare(b));

  const payloads: Entry[] = [
    { name: "game.json", data: encoder.encode(canonicalJson(state)) },
    {
      name: "completed-seasons.ndjson",
      data: encoder.encode(
        state.completedSeasons.map((record) => canonicalJson(record)).join("\n") +
          (state.completedSeasons.length > 0 ? "\n" : ""),
      ),
    },
    {
      name: "career-projection.json",
      data: encoder.encode(canonicalJson(state.careerProjection)),
    },
    {
      name: "economy.json",
      data: encoder.encode(canonicalJson(state.economy)),
    },
    {
      name: "active-events.ndjson",
      data: encoder.encode(
        state.currentSeason.completedMatches.map((m) => canonicalJson(m)).join("\n") +
          (state.currentSeason.completedMatches.length > 0 ? "\n" : ""),
      ),
    },
  ];
  if (sortedRosterPacks.length > 0) {
    payloads.push({
      name: "lifecycle-roster-packs.ndjson",
      data: encoder.encode(
        sortedRosterPacks
          .map(([sha256, rosterPack]) => canonicalJson({ sha256, rosterPack }))
          .join("\n") + "\n",
      ),
    });
  }
  if (worldCopy) {
    payloads.push({ name: "world-copy.json", data: encoder.encode(canonicalJson(worldCopy)) });
  }
  if (validatedEventArchives.length > 0) {
    payloads.push({
      name: "match-events.ndjson",
      data: encoder.encode(
        validatedEventArchives.map((archive) => canonicalJson(archive)).join("\n") + "\n",
      ),
    });
  }

  return {
    state,
    summary,
    worldCopy,
    sortedRosterPacks,
    eventArchiveCount: validatedEventArchives.length,
    payloads,
  };
}

/** Uncompressed size and sha256 of each payload, as recorded in V3 and V4 manifests. */
async function payloadFileMeta(payloads: readonly Entry[]): Promise<Record<string, { bytes: number; sha256: string }>> {
  const fileMeta: Record<string, { bytes: number; sha256: string }> = {};
  for (const payload of payloads) {
    fileMeta[payload.name] = { bytes: payload.data.length, sha256: await sha256Bytes(payload.data) };
  }
  return fileMeta;
}

function persistentWorldV3ManifestCore(
  contents: Awaited<ReturnType<typeof buildPersistentWorldV3Contents>>,
  exportedAt: string,
  fileMeta: Record<string, { bytes: number; sha256: string }>,
) {
  const { state, summary, worldCopy, sortedRosterPacks, eventArchiveCount } = contents;
  return {
    saveSchema:
      state.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V23_FIXTURE_CAPTAIN"
        ? worldCopy
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION
        : state.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V7"
        ? worldCopy
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION
        : state.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V6"
        ? worldCopy
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION
        : state.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V5"
        ? worldCopy
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION
        : state.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V4"
        ? worldCopy
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION
        : worldCopy
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_V3_SCHEMA_VERSION,
    ...(worldCopy ? { worldCopySha256: fileMeta["world-copy.json"]!.sha256 } : {}),
    exportedAt,
    summary,
    careerProjectionSha256: state.careerProjection.projectionSha256,
    lifecycleSha256: state.lifecycle.lifecycleSha256,
    economySha256: state.economy.economySha256,
    rosterPackHashes: sortedRosterPacks.map(([sha256]) => sha256),
    matchEventArchiveCount: eventArchiveCount,
    files: fileMeta,
  };
}

export async function createPersistentWorldPortableArchiveV3(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
  awardsLedgerRaw: unknown | null = null,
): Promise<Uint8Array> {
  // awards-ledger.json is no longer written: it is derived from the match events and is
  // rebuilt on import. Writing it widened this archive version in place (audit 16 Nov 2026).
  void awardsLedgerRaw;
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, matchEventArchivesRaw, seasonRosterPacksRaw);
  const fileMeta = await payloadFileMeta(contents.payloads);
  const manifest = PersistentWorldPortableV3ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V3_ARCHIVE_VERSION,
    ...persistentWorldV3ManifestCore(contents, exportedAt, fileMeta),
  });
  const archive = makeZip([
    { name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) },
    ...contents.payloads,
  ]);
  if (archive.length > MAX_PERSISTENT_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

/**
 * V4: the V3 contents with every payload stored gzip-compressed as `<name>.gz` (about 6:1 for match
 * events), so long careers fit the 160 MB export limit. The manifest records uncompressed sizes and hashes.
 */
export async function createPersistentWorldPortableArchiveV4(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
): Promise<Uint8Array> {
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, matchEventArchivesRaw, seasonRosterPacksRaw);
  const fileMeta = await payloadFileMeta(contents.payloads);
  const manifest = PersistentWorldPortableV4ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION,
    compression: "gzip",
    ...persistentWorldV3ManifestCore(contents, exportedAt, fileMeta),
  });
  return gzipPersistentWorldArchive(manifest, contents.payloads);
}

/**
 * V5: the V4 layout for a world state V4 save (docs/design/WORLD_STATE_HISTORY_V4.md). The state embeds
 * only the last two seasons' roster packs, so `seasonRosterPacksRaw` must be every stored pack; the
 * export is refused if a lifecycle match archive names a pack that is not included.
 */
export async function createPersistentWorldPortableArchiveV5(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
): Promise<Uint8Array> {
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, matchEventArchivesRaw, seasonRosterPacksRaw, "V4");
  const fileMeta = await payloadFileMeta(contents.payloads);
  const manifest = PersistentWorldPortableV5ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION,
    compression: "gzip",
    ...persistentWorldV3ManifestCore(contents, exportedAt, fileMeta),
  });
  return gzipPersistentWorldArchive(manifest, contents.payloads);
}

/**
 * V6: the V5 layout for a world state V5 save (docs/design/WORLD_STATE_V5_SEASON_REFS.md). `game.json` holds the
 * full V5 state, finished seasons included, so the archive is self-contained.
 */
export async function createPersistentWorldPortableArchiveV6(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
): Promise<Uint8Array> {
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, matchEventArchivesRaw, seasonRosterPacksRaw, "V5");
  const fileMeta = await payloadFileMeta(contents.payloads);
  const manifest = PersistentWorldPortableV6ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION,
    compression: "gzip",
    ...persistentWorldV3ManifestCore(contents, exportedAt, fileMeta),
  });
  return gzipPersistentWorldArchive(manifest, contents.payloads);
}

/**
 * V7: the V6 layout for a world state V6 save (docs/pavilion/CAREER_FIXTURE_POLICY_V2.md). `game.json` holds the full
 * V6 state. Older readers refuse it, and the V7 reader refuses every other world state version.
 */
export async function createPersistentWorldPortableArchiveV7(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
): Promise<Uint8Array> {
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, matchEventArchivesRaw, seasonRosterPacksRaw, "V6");
  const fileMeta = await payloadFileMeta(contents.payloads);
  const manifest = PersistentWorldPortableV7ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION,
    compression: "gzip",
    ...persistentWorldV3ManifestCore(contents, exportedAt, fileMeta),
  });
  return gzipPersistentWorldArchive(manifest, contents.payloads);
}

/**
 * V8 (rollout step 3, docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): the V7 layout for a world state V7 save.
 * `game.json` holds the full V7 state and its match archives are lifecycle archives V3. Older readers refuse it, and the
 * V8 reader refuses every other world state version.
 */
export async function createPersistentWorldPortableArchiveV8(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
): Promise<Uint8Array> {
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, matchEventArchivesRaw, seasonRosterPacksRaw, "V7");
  const fileMeta = await payloadFileMeta(contents.payloads);
  const manifest = PersistentWorldPortableV8ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION,
    compression: "gzip",
    ...persistentWorldV3ManifestCore(contents, exportedAt, fileMeta),
  });
  return gzipPersistentWorldArchive(manifest, contents.payloads);
}

/**
 * V24 (owner item 283, docs/pavilion/step12/T20_CAREER_TEMPO.md section 4): the V8 layout for a world state V23 save of
 * the eight-team career. Older readers refuse it, and the V24 reader refuses every other world state version.
 */
export async function createPersistentWorldPortableArchiveV24(
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null = null,
  matchEventArchivesRaw: readonly unknown[] | null = null,
  seasonRosterPacksRaw: readonly unknown[] | null = null,
): Promise<Uint8Array> {
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, matchEventArchivesRaw, seasonRosterPacksRaw, "V23");
  const fileMeta = await payloadFileMeta(contents.payloads);
  const manifest = PersistentWorldPortableV24ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION,
    compression: "gzip",
    ...persistentWorldV3ManifestCore(contents, exportedAt, fileMeta),
  });
  return gzipPersistentWorldArchive(manifest, contents.payloads);
}

async function gzipPersistentWorldArchive(manifest: unknown, payloads: readonly Entry[]): Promise<Uint8Array> {
  const compressed: Entry[] = [];
  for (const payload of payloads) {
    compressed.push({ name: `${payload.name}.gz`, data: await gzipBytes(payload.data) });
  }
  const archive = makeZip([
    { name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) },
    ...compressed,
  ]);
  if (archive.length > MAX_PERSISTENT_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

/** The gzip export versions of the eight-team career (V4 to V8, and V24) and the world state version each carries. */
const STREAMED_EXPORT_WORLD_VERSION = {
  [PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION]: "V3",
  [PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION]: "V4",
  [PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION]: "V5",
  [PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION]: "V6",
  [PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION]: "V7",
  [PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION]: "V23",
} as const;

export type PersistentWorldGzipArchiveVersion = keyof typeof STREAMED_EXPORT_WORLD_VERSION;

export function isPersistentWorldGzipArchiveVersion(version: unknown): version is PersistentWorldGzipArchiveVersion {
  return typeof version === "string" && Object.prototype.hasOwnProperty.call(STREAMED_EXPORT_WORLD_VERSION, version);
}

export type StreamedExportOptions = {
  /** Stops the export between archives; the export then rejects with the signal's reason and writes nothing. */
  signal?: AbortSignal;
};

/**
 * Streaming export (docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md): the same bytes as
 * `createPersistentWorldPortableArchiveV4` to `V8` for the same inputs, but the match archives come one at a time from
 * `matchEventArchives` (in export order: season, fixture ordinal, fixture id) and each is validated, hashed, appended to
 * a gzip stream and released before the next is read. Only the compressed match-event payload and the finished file
 * are held, never every archive or the whole NDJSON text. The checks are those of the in-memory writer, one archive at a
 * time, including the stored-byte ceiling of ADR 042. An archive out of order is refused
 * (`PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_ORDER_INVALID`): the in-memory writer sorts, so a different order would change
 * the file.
 */
export async function createPersistentWorldPortableArchiveStreamed(
  archiveVersion: PersistentWorldGzipArchiveVersion,
  stateRaw: unknown,
  summaryRaw: unknown,
  exportedAt: string,
  worldCopyRaw: unknown | null,
  matchEventArchives: AsyncIterable<unknown> | Iterable<unknown> | null,
  seasonRosterPacksRaw: readonly unknown[] | null,
  options: StreamedExportOptions = {},
): Promise<Uint8Array> {
  if (!isPersistentWorldGzipArchiveVersion(archiveVersion)) throw new Error("PERSISTENT_WORLD_ARCHIVE_VERSION_UNSUPPORTED");
  options.signal?.throwIfAborted();
  const worldVersion = STREAMED_EXPORT_WORLD_VERSION[archiveVersion];
  const contents = await buildPersistentWorldV3Contents(stateRaw, summaryRaw, exportedAt, worldCopyRaw, null, seasonRosterPacksRaw, worldVersion);
  const packHashes = worldVersion === "V3" ? null : new Set(contents.sortedRosterPacks.map(([sha256]) => sha256));
  const matchEvents = matchEventArchives
    ? await encodeMatchEventStream(matchEventArchives, contents.state, packHashes, options.signal)
    : null;
  const eventArchiveCount = matchEvents?.count ?? 0;
  const fileMeta = await payloadFileMeta(contents.payloads);
  if (matchEvents && eventArchiveCount > 0) {
    fileMeta["match-events.ndjson"] = { bytes: matchEvents.byteLength, sha256: matchEvents.sha256 };
  }
  const manifestCore = persistentWorldV3ManifestCore({ ...contents, eventArchiveCount }, exportedAt, fileMeta);
  const manifestBody = { archiveVersion, compression: "gzip" as const, ...manifestCore };
  const manifest =
    archiveVersion === PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION
      ? PersistentWorldPortableV24ManifestSchema.parse(manifestBody)
      : archiveVersion === PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION
      ? PersistentWorldPortableV8ManifestSchema.parse(manifestBody)
      : archiveVersion === PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION
        ? PersistentWorldPortableV7ManifestSchema.parse(manifestBody)
        : archiveVersion === PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION
          ? PersistentWorldPortableV6ManifestSchema.parse(manifestBody)
          : archiveVersion === PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION
            ? PersistentWorldPortableV5ManifestSchema.parse(manifestBody)
            : PersistentWorldPortableV4ManifestSchema.parse(manifestBody);
  options.signal?.throwIfAborted();
  const entries: PartsEntry[] = [{ name: "manifest.json", parts: [encoder.encode(canonicalJson(manifest))] }];
  for (const payload of contents.payloads) {
    entries.push({ name: `${payload.name}.gz`, parts: [await gzipBytes(payload.data)] });
  }
  if (matchEvents && eventArchiveCount > 0) entries.push({ name: "match-events.ndjson.gz", parts: matchEvents.gzipParts });
  const archive = makeZipFromParts(entries);
  if (archive.length > MAX_PERSISTENT_ARCHIVE_BYTES) throw new Error("ARCHIVE_SIZE_INVALID");
  return archive;
}

/** Validates, hashes and gzips the match archives one at a time, as the in-memory writer's `match-events.ndjson`. */
async function encodeMatchEventStream(
  source: AsyncIterable<unknown> | Iterable<unknown>,
  state: AnyPersistentWorldState,
  packHashes: ReadonlySet<string> | null,
  signal: AbortSignal | undefined,
): Promise<{ count: number; byteLength: number; sha256: string; gzipParts: Uint8Array[] }> {
  const validator = createPersistentWorldMatchEventArchiveValidator(state);
  const hash = createIncrementalSha256();
  const gzip = createGzipCollector();
  const newline = encoder.encode("\n");
  let byteLength = 0;
  let previous: AnyCareerMatchEventArchive | null = null;
  try {
    for await (const raw of source) {
      signal?.throwIfAborted();
      const { archive, canonicalBytes } = await validator.add(raw);
      if (previous && compareMatchEventArchiveExportOrder(previous, archive) >= 0) {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_ORDER_INVALID");
      }
      if (packHashes) assertLifecycleArchivePacksPresent([archive], packHashes);
      previous = archive;
      hash.update(canonicalBytes);
      hash.update(newline);
      byteLength += canonicalBytes.byteLength + newline.byteLength;
      await gzip.write(canonicalBytes);
      await gzip.write(newline);
    }
    signal?.throwIfAborted();
    const { parts } = await gzip.close();
    return { count: validator.count, byteLength, sha256: hash.hex(), gzipParts: parts };
  } catch (error) {
    await gzip.abort(error);
    throw error;
  }
}

/** Every lifecycle match archive must name a roster pack that the export or import carries. */
function assertLifecycleArchivePacksPresent(
  archives: readonly AnyCareerMatchEventArchive[],
  packHashes: ReadonlySet<string>,
): void {
  for (const archive of archives) {
    if ("rosterPackSha256" in archive && !packHashes.has(archive.rosterPackSha256)) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_MISSING");
    }
  }
}

type PersistentWorldV3ReadResult = {
  state: PersistentWorldStateV3;
  summary: PersistentWorldSaveSummary;
  manifest:
    | PersistentWorldPortableV3Manifest
    | PersistentWorldPortableV4Manifest
    | PersistentWorldPortableV5Manifest
    | PersistentWorldPortableV6Manifest
    | PersistentWorldPortableV7Manifest
    | PersistentWorldPortableV8Manifest
    | PersistentWorldPortableV24Manifest;
  worldCopy: NewGameWorldCopy | null;
  matchEventArchives: AnyCareerMatchEventArchive[];
  seasonRosterPacks: StagedRosterPack[];
  awardsLedger: CareerAwardsLedger | null;
};

export async function readPersistentWorldPortableArchiveV3(bytes: Uint8Array): Promise<PersistentWorldV3ReadResult & { manifest: PersistentWorldPortableV3Manifest }> {
  const files = parseZip(bytes, MAX_PERSISTENT_ARCHIVE_BYTES, MAX_PERSISTENT_EXPANDED_BYTES);
  return (await readPersistentWorldV3Files(files, PERSISTENT_WORLD_PORTABLE_V3_ARCHIVE_VERSION)) as PersistentWorldV3ReadResult & {
    manifest: PersistentWorldPortableV3Manifest;
  };
}

/** Expanded-size budget for a V4 export: all decompressed entries together. */
const MAX_PERSISTENT_V4_EXPANDED_BYTES = 1024 * 1024 * 1024;

/**
 * Reads a V4 export: every payload entry is `<name>.gz`. Each is decompressed under a shared expansion
 * budget (a crafted archive cannot expand without bound), then validated exactly as V3.
 */
export async function readPersistentWorldPortableArchiveV4(bytes: Uint8Array): Promise<PersistentWorldV3ReadResult & { manifest: PersistentWorldPortableV4Manifest }> {
  const files = await gunzipPersistentWorldArchive(bytes);
  return (await readPersistentWorldV3Files(files, PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION)) as PersistentWorldV3ReadResult & {
    manifest: PersistentWorldPortableV4Manifest;
  };
}

type PersistentWorldV5ReadResult = Omit<PersistentWorldV3ReadResult, "state" | "manifest"> & {
  state: PersistentWorldStateV4;
  manifest: PersistentWorldPortableV5Manifest;
};

/** Reads a V5 export: the V4 layout carrying a world state V4 save. */
export async function readPersistentWorldPortableArchiveV5(bytes: Uint8Array): Promise<PersistentWorldV5ReadResult> {
  const files = await gunzipPersistentWorldArchive(bytes);
  return (await readPersistentWorldV3Files(files, PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION)) as unknown as PersistentWorldV5ReadResult;
}

type PersistentWorldV6ReadResult = Omit<PersistentWorldV3ReadResult, "state" | "manifest"> & {
  state: PersistentWorldStateV5;
  manifest: PersistentWorldPortableV6Manifest;
};

/** Reads a V6 export: the V5 layout carrying a world state V5 save. */
export async function readPersistentWorldPortableArchiveV6(bytes: Uint8Array): Promise<PersistentWorldV6ReadResult> {
  const files = await gunzipPersistentWorldArchive(bytes);
  return (await readPersistentWorldV3Files(files, PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION)) as unknown as PersistentWorldV6ReadResult;
}

type PersistentWorldV7ReadResult = Omit<PersistentWorldV3ReadResult, "state" | "manifest"> & {
  state: PersistentWorldStateV6;
  manifest: PersistentWorldPortableV7Manifest;
};

/** Reads a V7 export: the V6 layout carrying a world state V6 save. */
export async function readPersistentWorldPortableArchiveV7(bytes: Uint8Array): Promise<PersistentWorldV7ReadResult> {
  const files = await gunzipPersistentWorldArchive(bytes);
  return (await readPersistentWorldV3Files(files, PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION)) as unknown as PersistentWorldV7ReadResult;
}

type PersistentWorldV8ReadResult = Omit<PersistentWorldV3ReadResult, "state" | "manifest"> & {
  state: PersistentWorldStateV7;
  manifest: PersistentWorldPortableV8Manifest;
};

/** Reads a V8 export: the V7 layout carrying a world state V7 save (a gameplay-model career). */
export async function readPersistentWorldPortableArchiveV8(bytes: Uint8Array): Promise<PersistentWorldV8ReadResult> {
  const files = await gunzipPersistentWorldArchive(bytes);
  return (await readPersistentWorldV3Files(files, PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION)) as unknown as PersistentWorldV8ReadResult;
}

type PersistentWorldV24ReadResult = Omit<PersistentWorldV3ReadResult, "state" | "manifest"> & {
  state: PersistentWorldStateV23;
  manifest: PersistentWorldPortableV24Manifest;
};

/** Reads a V24 export: the V8 layout carrying a world state V23 save (fixture captain V3). */
export async function readPersistentWorldPortableArchiveV24(bytes: Uint8Array): Promise<PersistentWorldV24ReadResult> {
  const files = await gunzipPersistentWorldArchive(bytes);
  return (await readPersistentWorldV3Files(files, PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION)) as unknown as PersistentWorldV24ReadResult;
}

/**
 * Every payload entry of a V4 or V5 export is `<name>.gz`. Each is decompressed under a shared expansion
 * budget (a crafted archive cannot expand without bound), then validated exactly as V3.
 */
async function gunzipPersistentWorldArchive(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const stored = parseZip(bytes, MAX_PERSISTENT_ARCHIVE_BYTES, MAX_PERSISTENT_ARCHIVE_BYTES);
  const files = new Map<string, Uint8Array>();
  let budget = MAX_PERSISTENT_V4_EXPANDED_BYTES;
  for (const [name, data] of stored) {
    if (name === "manifest.json") {
      files.set(name, data);
      continue;
    }
    if (!name.endsWith(".gz")) throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_NOT_ALLOWED");
    let expanded: Uint8Array;
    try {
      expanded = await gunzipBytes(data, budget);
    } catch (error) {
      if (error instanceof Error && error.message === "COMPRESSED_PAYLOAD_TOO_LARGE") throw new Error("ARCHIVE_EXPANDED_SIZE_INVALID");
      throw new Error("PERSISTENT_WORLD_ARCHIVE_COMPRESSION_INVALID");
    }
    budget -= expanded.byteLength;
    files.set(name.slice(0, -".gz".length), expanded);
  }
  return files;
}

/**
 * The match-event payload of an import, decompressed once to measure and hash it and kept compressed, so the reader can
 * stream it line by line later instead of holding the whole text (ADR 044).
 */
type StreamedNdjsonPayload = {
  /** The gzip bytes of `match-events.ndjson.gz`. */
  compressed: Uint8Array;
  /** Decompressed length, sha256 and non-empty line count, as the in-memory reader would see them. */
  byteLength: number;
  sha256: string;
  lineCount: number;
};

async function scanGzipNdjson(compressed: Uint8Array, maxBytes: number): Promise<StreamedNdjsonPayload> {
  const hash = createIncrementalSha256();
  let byteLength = 0;
  let lineCount = 0;
  let lineHasBytes = false;
  for await (const chunk of gunzipChunks(compressed, maxBytes)) {
    hash.update(chunk);
    byteLength += chunk.byteLength;
    for (const b of chunk) {
      if (b === 0x0a) {
        if (lineHasBytes) lineCount += 1;
        lineHasBytes = false;
      } else {
        lineHasBytes = true;
      }
    }
  }
  if (lineHasBytes) lineCount += 1;
  return { compressed, byteLength, sha256: hash.hex(), lineCount };
}

/**
 * `gunzipPersistentWorldArchive` with the match-event payload left compressed and only scanned (length, hash, lines),
 * under the same shared expansion budget and in the same entry order, so the same files are refused with the same codes.
 */
async function gunzipPersistentWorldArchiveStreamed(
  bytes: Uint8Array,
): Promise<{ files: Map<string, Uint8Array>; matchEvents: StreamedNdjsonPayload | null }> {
  const stored = parseZip(bytes, MAX_PERSISTENT_ARCHIVE_BYTES, MAX_PERSISTENT_ARCHIVE_BYTES);
  const files = new Map<string, Uint8Array>();
  let matchEvents: StreamedNdjsonPayload | null = null;
  let budget = MAX_PERSISTENT_V4_EXPANDED_BYTES;
  for (const [name, data] of stored) {
    if (name === "manifest.json") {
      files.set(name, data);
      continue;
    }
    if (!name.endsWith(".gz")) throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_NOT_ALLOWED");
    const streamed = name === "match-events.ndjson.gz";
    let expandedBytes: number;
    try {
      if (streamed) {
        matchEvents = await scanGzipNdjson(data, budget);
        expandedBytes = matchEvents.byteLength;
      } else {
        const expanded = await gunzipBytes(data, budget);
        files.set(name.slice(0, -".gz".length), expanded);
        expandedBytes = expanded.byteLength;
      }
    } catch (error) {
      if (error instanceof Error && error.message === "COMPRESSED_PAYLOAD_TOO_LARGE") throw new Error("ARCHIVE_EXPANDED_SIZE_INVALID");
      throw new Error("PERSISTENT_WORLD_ARCHIVE_COMPRESSION_INVALID");
    }
    budget -= expandedBytes;
  }
  return { files, matchEvents };
}

/** The lines of a streamed NDJSON payload, decoded one at a time (strict UTF-8, as the in-memory reader decodes). */
async function* streamedNdjsonTextLines(payload: StreamedNdjsonPayload): AsyncGenerator<string> {
  for await (const line of ndjsonLines(gunzipChunks(payload.compressed, payload.byteLength))) {
    yield decoder.decode(line);
  }
}

export type PersistentWorldPreparedReadResult = {
  state: AnyPersistentWorldState;
  summary: PersistentWorldSaveSummary;
  manifest:
    | PersistentWorldPortableV4Manifest
    | PersistentWorldPortableV5Manifest
    | PersistentWorldPortableV6Manifest
    | PersistentWorldPortableV7Manifest
    | PersistentWorldPortableV8Manifest
    | PersistentWorldPortableV24Manifest;
  worldCopy: NewGameWorldCopy | null;
  seasonRosterPacks: StagedRosterPack[];
  /** The archives in stored form only, validated against `state`; null when the export has none. */
  preparedMatchEventArchives: PreparedCareerMatchEventArchives | null;
  matchEventArchiveCount: number;
};

/**
 * Streaming import of a V4 to V8 world export (docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md). Every check of
 * `readPersistentWorldPortableArchiveV4` to `V8` runs on the same data, but `match-events.ndjson` is never held whole: it
 * is decompressed chunk by chunk, each archive is validated against the world state as it arrives, and only its stored
 * (compressed) payload is kept, ready for `commit({ preparedMatchEventArchives })`. Memory is then bounded by the stored
 * bytes the ceiling allows instead of every parsed archive.
 */
export async function readPersistentWorldPortableArchivePrepared(
  bytes: Uint8Array,
  archiveVersion: PersistentWorldGzipArchiveVersion,
): Promise<PersistentWorldPreparedReadResult> {
  if (!isPersistentWorldGzipArchiveVersion(archiveVersion)) throw new Error("PERSISTENT_WORLD_ARCHIVE_VERSION_UNSUPPORTED");
  const { files, matchEvents } = await gunzipPersistentWorldArchiveStreamed(bytes);
  const read = await readPersistentWorldV3Files(files, archiveVersion, matchEvents);
  return {
    state: read.state,
    summary: read.summary,
    manifest: read.manifest as PersistentWorldPreparedReadResult["manifest"],
    worldCopy: read.worldCopy,
    seasonRosterPacks: read.seasonRosterPacks,
    preparedMatchEventArchives: read.preparedMatchEventArchives ?? null,
    matchEventArchiveCount: read.manifest.matchEventArchiveCount,
  };
}

async function readPersistentWorldV3Files(
  files: Map<string, Uint8Array>,
  archiveVersion:
    | typeof PERSISTENT_WORLD_PORTABLE_V3_ARCHIVE_VERSION
    | typeof PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION
    | typeof PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION
    | typeof PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION
    | typeof PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION
    | typeof PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION
    | typeof PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION,
  /** Set by the streaming reader: the match events stay compressed and are prepared, not returned (ADR 044). */
  streamedMatchEvents: StreamedNdjsonPayload | null = null,
): Promise<
  Omit<PersistentWorldV3ReadResult, "state"> & {
    state: PersistentWorldStateV3 | PersistentWorldStateV4 | PersistentWorldStateV5 | PersistentWorldStateV6 | PersistentWorldStateV7 | PersistentWorldStateV23;
    preparedMatchEventArchives?: PreparedCareerMatchEventArchives;
  }
> {
  const hasFile = (name: string) => files.has(name) || (name === "match-events.ndjson" && streamedMatchEvents !== null);
  const isV5 = archiveVersion === PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION;
  const isV6 = archiveVersion === PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION;
  const isV7 = archiveVersion === PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION;
  const isV8 = archiveVersion === PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION;
  const isV24 = archiveVersion === PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION;
  const allowed = new Set([
    "manifest.json",
    "game.json",
    "completed-seasons.ndjson",
    "career-projection.json",
    "economy.json",
    "active-events.ndjson",
    "lifecycle-roster-packs.ndjson",
    "world-copy.json",
    "match-events.ndjson",
    "awards-ledger.json",
  ]);
  for (const name of files.keys()) {
    if (!allowed.has(name)) throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_NOT_ALLOWED");
  }
  for (const required of [
    "manifest.json",
    "game.json",
    "completed-seasons.ndjson",
    "career-projection.json",
    "economy.json",
    "active-events.ndjson",
  ]) {
    if (!hasFile(required)) throw new Error(`PERSISTENT_WORLD_ARCHIVE_MISSING_${required}`);
  }

  let manifestRaw: unknown;
  try {
    manifestRaw = JSON.parse(decoder.decode(files.get("manifest.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_MANIFEST_JSON_INVALID");
  }
  if ((manifestRaw as { archiveVersion?: unknown } | null)?.archiveVersion !== archiveVersion) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_VERSION_UNSUPPORTED");
  }
  // V4, V5 and V6 never carry the derived awards ledger.
  if (archiveVersion !== PERSISTENT_WORLD_PORTABLE_V3_ARCHIVE_VERSION && files.has("awards-ledger.json")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_NOT_ALLOWED");
  }
  const manifest = isV24
    ? PersistentWorldPortableV24ManifestSchema.parse(manifestRaw)
    : isV8
    ? PersistentWorldPortableV8ManifestSchema.parse(manifestRaw)
    : isV7
    ? PersistentWorldPortableV7ManifestSchema.parse(manifestRaw)
    : isV6
    ? PersistentWorldPortableV6ManifestSchema.parse(manifestRaw)
    : isV5
    ? PersistentWorldPortableV5ManifestSchema.parse(manifestRaw)
    : archiveVersion === PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION
      ? PersistentWorldPortableV4ManifestSchema.parse(manifestRaw)
      : PersistentWorldPortableV3ManifestSchema.parse(manifestRaw);
  const expectsWorldCopy =
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION ||
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION ||
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION ||
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION ||
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION ||
    manifest.saveSchema === PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION;
  if (expectsWorldCopy !== files.has("world-copy.json")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_FILE_MISMATCH");
  }
  if ((manifest.matchEventArchiveCount > 0) !== hasFile("match-events.ndjson")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENTS_FILE_MISMATCH");
  }
  if ((manifest.rosterPackHashes.length > 0) !== files.has("lifecycle-roster-packs.ndjson")) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACKS_FILE_MISMATCH");
  }
  const actualPayloadNames = [...files.keys(), ...(streamedMatchEvents ? ["match-events.ndjson"] : [])]
    .filter((name) => name !== "manifest.json")
    .sort();
  const declaredNames = Object.keys(manifest.files).sort();
  if (canonicalJson(actualPayloadNames) !== canonicalJson(declaredNames)) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_FILE_SET_MISMATCH");
  }
  for (const name of declaredNames) {
    const meta = manifest.files[name]!;
    if (name === "match-events.ndjson" && streamedMatchEvents) {
      // Measured and hashed while it was decompressed, chunk by chunk.
      if (streamedMatchEvents.byteLength !== meta.bytes || streamedMatchEvents.sha256 !== meta.sha256) {
        throw new Error(`PERSISTENT_WORLD_ARCHIVE_HASH_MISMATCH_${name}`);
      }
      continue;
    }
    const data = files.get(name);
    if (!data) throw new Error(`PERSISTENT_WORLD_ARCHIVE_MISSING_${name}`);
    if (data.length !== meta.bytes || (await sha256Bytes(data)) !== meta.sha256) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_HASH_MISMATCH_${name}`);
    }
  }

  let worldCopy: NewGameWorldCopy | null = null;
  if (expectsWorldCopy) {
    const payload = files.get("world-copy.json")!;
    if (!manifest.worldCopySha256 || (await sha256Bytes(payload)) !== manifest.worldCopySha256) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_HASH_MISMATCH");
    }
    let raw: unknown;
    try {
      raw = JSON.parse(decoder.decode(payload));
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_WORLD_COPY_JSON_INVALID");
    }
    worldCopy = await validateStoredWorldCopy(raw);
  }

  let stateRaw: unknown;
  try {
    stateRaw = JSON.parse(decoder.decode(files.get("game.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_GAME_JSON_INVALID");
  }
  // A V24 archive carries only world state V23, V8 only V7, V7 only V6, V6 only V5, V5 only V4, and V3 and V4 archives only V3.
  const state = isV24
    ? await validatePersistentWorldStateV23(stateRaw)
    : isV8
    ? await validatePersistentWorldStateV7(stateRaw)
    : isV7
    ? await validatePersistentWorldStateV6(stateRaw)
    : isV6
    ? await validatePersistentWorldStateV5(stateRaw)
    : isV5
      ? await validatePersistentWorldStateV4(stateRaw)
      : await validatePersistentWorldStateV3(stateRaw);
  const summary = PersistentWorldSaveSummarySchema.parse(manifest.summary);
  if (
    summary.worldId !== state.worldIdentity.worldId ||
    summary.careerId !== state.careerId ||
    summary.controlledTeamId !== state.controlledTeamId ||
    summary.currentSeasonNumber !== state.currentSeasonNumber ||
    summary.currentCalendarYear !== state.currentCalendarYear ||
    summary.completedSeasonCount !== state.completedSeasons.length ||
    summary.seasonId !== state.currentSeason.seasonId ||
    summary.currentDate !== state.currentSeason.careerState.currentDate ||
    summary.revision !== state.revision ||
    summary.completedFixtures !== state.currentSeason.completedMatches.length ||
    summary.phase !== state.currentSeason.phase ||
    summary.stateSha256 !== state.stateSha256 ||
    manifest.careerProjectionSha256 !== state.careerProjection.projectionSha256 ||
    manifest.lifecycleSha256 !== state.lifecycle.lifecycleSha256 ||
    manifest.economySha256 !== state.economy.economySha256
  ) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_SUMMARY_MISMATCH");
  }

  let economyRaw: unknown;
  try {
    economyRaw = JSON.parse(decoder.decode(files.get("economy.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_ECONOMY_JSON_INVALID");
  }
  if (canonicalJson(economyRaw) !== canonicalJson(state.economy)) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_ECONOMY_MISMATCH");
  }

  const historyText = decoder.decode(files.get("completed-seasons.ndjson")!);
  const historyLines = historyText.length ? historyText.split("\n").filter(Boolean) : [];
  if (historyLines.length !== state.completedSeasons.length) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_HISTORY_COUNT_MISMATCH");
  }
  for (let i = 0; i < historyLines.length; i += 1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(historyLines[i]!);
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_HISTORY_JSON_INVALID");
    }
    if (canonicalJson(parsed) !== canonicalJson(state.completedSeasons[i])) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_HISTORY_MISMATCH_${i}`);
    }
  }

  let careerProjectionRaw: unknown;
  try {
    careerProjectionRaw = JSON.parse(decoder.decode(files.get("career-projection.json")!));
  } catch {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_CAREER_PROJECTION_JSON_INVALID");
  }
  if (canonicalJson(careerProjectionRaw) !== canonicalJson(state.careerProjection)) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_CAREER_PROJECTION_MISMATCH");
  }

  const activeEventsText = decoder.decode(files.get("active-events.ndjson")!);
  const activeEventLines = activeEventsText.length
    ? activeEventsText.split("\n").filter(Boolean)
    : [];
  if (activeEventLines.length !== state.currentSeason.completedMatches.length) {
    throw new Error("PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_COUNT_MISMATCH");
  }
  for (let i = 0; i < activeEventLines.length; i += 1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(activeEventLines[i]!);
    } catch {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_JSON_INVALID");
    }
    if (canonicalJson(parsed) !== canonicalJson(state.currentSeason.completedMatches[i])) {
      throw new Error(`PERSISTENT_WORLD_ARCHIVE_ACTIVE_EVENT_MISMATCH_${i}`);
    }
  }

  const seasonRosterPacks: StagedRosterPack[] = [];
  if (manifest.rosterPackHashes.length > 0) {
    const packsText = decoder.decode(files.get("lifecycle-roster-packs.ndjson")!);
    const lines = packsText.length ? packsText.split("\n").filter(Boolean) : [];
    if (lines.length !== manifest.rosterPackHashes.length) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_COUNT_MISMATCH");
    }
    const readPackHashes: string[] = [];
    for (const line of lines) {
      let parsedLine: { sha256?: unknown; rosterPack?: unknown };
      try {
        parsedLine = JSON.parse(line) as { sha256?: unknown; rosterPack?: unknown };
      } catch {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_JSON_INVALID");
      }
      const pack = StagedRosterPackSchema.parse(parsedLine.rosterPack);
      const actualSha = await sha256Bytes(encoder.encode(canonicalJson(pack)));
      if (parsedLine.sha256 !== actualSha) {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_HASH_MISMATCH");
      }
      readPackHashes.push(actualSha);
      seasonRosterPacks.push(pack);
    }
    if (
      canonicalJson([...readPackHashes].sort()) !==
      canonicalJson([...manifest.rosterPackHashes].sort())
    ) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_SET_MISMATCH");
    }
  }

  let matchEventArchives: AnyCareerMatchEventArchive[] = [];
  let preparedMatchEventArchives: PreparedCareerMatchEventArchives | undefined;
  if (manifest.matchEventArchiveCount > 0 && streamedMatchEvents) {
    // Streaming (ADR 044). First pass: decode and parse every line, as the in-memory reader does before it validates
    // anything, so a broken line is reported with the same code and precedence; nothing is kept.
    let jsonInvalid = false;
    for await (const line of streamedNdjsonTextLines(streamedMatchEvents)) {
      if (jsonInvalid) continue;
      try {
        JSON.parse(line);
      } catch {
        jsonInvalid = true;
      }
    }
    if (streamedMatchEvents.lineCount !== manifest.matchEventArchiveCount) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_COUNT_MISMATCH");
    }
    if (jsonInvalid) throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_JSON_INVALID");
    // Second pass: validate each archive against the world state and keep only its stored form.
    const collector = createPreparedCareerMatchEventArchiveCollector(state);
    for await (const line of streamedNdjsonTextLines(streamedMatchEvents)) {
      await collector.add(JSON.parse(line));
    }
    preparedMatchEventArchives = collector.finish();
  } else if (manifest.matchEventArchiveCount > 0) {
    const matchEventsText = decoder.decode(files.get("match-events.ndjson")!);
    const lines = matchEventsText.length ? matchEventsText.split("\n").filter(Boolean) : [];
    if (lines.length !== manifest.matchEventArchiveCount) {
      throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_COUNT_MISMATCH");
    }
    const rawArchives = lines.map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_JSON_INVALID");
      }
    });
    matchEventArchives = (
      await validatePersistentWorldMatchEventArchiveSet(rawArchives, state)
    ).archives;
  }
  if (isV5 || isV6 || isV7 || isV8 || isV24) {
    const packHashes = new Set(manifest.rosterPackHashes);
    for (const pack of [state.lifecycle.activeRosterPack, ...state.lifecycle.historicalRosterPacks]) {
      if (pack) packHashes.add(await sha256Bytes(encoder.encode(canonicalJson(pack))));
    }
    assertLifecycleArchivePacksPresent(matchEventArchives, packHashes);
    for (const item of preparedMatchEventArchives?.archives ?? []) {
      if (item.rosterPackSha256 !== null && !packHashes.has(item.rosterPackSha256)) {
        throw new Error("PERSISTENT_WORLD_ARCHIVE_ROSTER_PACK_MISSING");
      }
    }
  }

  let awardsLedger: CareerAwardsLedger | null = null;
  if (files.has("awards-ledger.json")) {
    let ledgerRaw: unknown;
    try { ledgerRaw = JSON.parse(decoder.decode(files.get("awards-ledger.json")!)); } catch { throw new Error("PERSISTENT_WORLD_ARCHIVE_AWARDS_LEDGER_JSON_INVALID"); }
    awardsLedger = CareerAwardsLedgerSchema.parse(ledgerRaw);
  }
  return {
    state,
    summary,
    manifest,
    worldCopy,
    matchEventArchives,
    seasonRosterPacks,
    awardsLedger,
    ...(preparedMatchEventArchives ? { preparedMatchEventArchives } : {}),
  };
}

export async function readAnyPersistentWorldPortableArchive(bytes: Uint8Array): Promise<{
  state: AnyPersistentWorldState;
  summary: PersistentWorldSaveSummary;
  manifest:
    | PersistentWorldPortableManifest
    | PersistentWorldPortableV2Manifest
    | PersistentWorldPortableV3Manifest;
  worldCopy: NewGameWorldCopy | null;
  matchEventArchives: AnyCareerMatchEventArchive[];
  seasonRosterPacks: StagedRosterPack[];
}> {
  const version = peekPortableArchiveVersion(bytes);
  if (version === PERSISTENT_WORLD_PORTABLE_V3_ARCHIVE_VERSION) {
    return readPersistentWorldPortableArchiveV3(bytes);
  }
  if (version === PERSISTENT_WORLD_PORTABLE_V2_ARCHIVE_VERSION) {
    return readPersistentWorldPortableArchiveV2(bytes);
  }
  const v1 = await readPersistentWorldPortableArchive(bytes);
  return { ...v1, seasonRosterPacks: [] };
}

export function peekPortableArchiveVersion(bytes: Uint8Array): string | null {
  try {
    const files = parseZip(bytes, MAX_PERSISTENT_ARCHIVE_BYTES, MAX_PERSISTENT_EXPANDED_BYTES);
    const manifestBytes = files.get("manifest.json");
    if (!manifestBytes) return null;
    const parsed = JSON.parse(decoder.decode(manifestBytes)) as {
      archiveVersion?: unknown;
    } | null;
    return typeof parsed?.archiveVersion === "string" ? parsed.archiveVersion : null;
  } catch {
    return null;
  }
}
