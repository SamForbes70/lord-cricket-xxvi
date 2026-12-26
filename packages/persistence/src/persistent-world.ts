import {
  canonicalJson,
  MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES,
  CareerMatchDigestSchema,
  type CareerMatchDigest,
  CompletedSeasonRecordCoreSchema,
  CompletedSeasonRecordSchema,
  MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES,
  MAX_PERSISTENT_SEASONS,
  PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION,
  PERSISTENT_WORLD_STATE_V2_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V3_SCHEMA_VERSION,
  PERSISTENT_WORLD_STATE_V3_VERSION,
  PERSISTENT_WORLD_STATE_V4_VERSION,
  PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION,
  PersistentWorldStateV4CoreSchema,
  PersistentWorldStateV4Schema,
  type PersistentWorldStateV4,
  type PersistentWorldStateV4Core,
  PERSISTENT_WORLD_STATE_V5_VERSION,
  PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION,
  PersistentWorldStateV5CoreSchema,
  PersistentWorldStateV5Schema,
  PersistentWorldStateV5StoredSchema,
  type PersistentWorldStateV5,
  type PersistentWorldStateV5Core,
  type PersistentWorldStateV5Stored,
  PERSISTENT_WORLD_STATE_V6_VERSION,
  PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION,
  PersistentWorldStateV6CoreSchema,
  PersistentWorldStateV6Schema,
  PersistentWorldStateV6StoredSchema,
  type PersistentWorldStateV6,
  type PersistentWorldStateV6Core,
  type PersistentWorldStateV6Stored,
  PERSISTENT_WORLD_STATE_V7_VERSION,
  PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION,
  PersistentWorldStateV7CoreSchema,
  PersistentWorldStateV7Schema,
  PersistentWorldStateV7StoredSchema,
  type PersistentWorldStateV7,
  type PersistentWorldStateV7Core,
  type PersistentWorldStateV7Stored,
  PERSISTENT_WORLD_STATE_V23_VERSION,
  PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION,
  PersistentWorldStateV23CoreSchema,
  PersistentWorldStateV23Schema,
  PersistentWorldStateV23StoredSchema,
  type PersistentWorldStateV23,
  type PersistentWorldStateV23Core,
  type PersistentWorldStateV23Stored,
  LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  isLifecycleSeasonState,
  PersistentCareerProjectionCoreSchema,
  PersistentCareerProjectionSchema,
  PersistentWorldSaveSummarySchema,
  PersistentWorldStateCoreSchema,
  PersistentWorldStateSchema,
  PersistentWorldStateV2CoreSchema,
  PersistentWorldStateV2Schema,
  PersistentWorldStateV3CoreSchema,
  PersistentWorldStateV3Schema,
  PlayerLifecycleStateSchema,
  PlayerLifecycleStateV2Schema,
  SquadEconomyStateSchema,
  SeasonCheckpointInspectionSchema,
  SeasonDurableCommandSchema,
  StagedRosterPackSchema,
  CareerAwardsLedgerSchema,
  type CareerAwardsLedger,
  type CompletedSeasonRecord,
  type NewGameWorldCopy,
  type PersistentCareerProjection,
  type PersistentCareerProjectionCore,
  type PersistentWorldSaveSummary,
  type PersistentWorldState,
  type PersistentWorldStateCore,
  type PersistentWorldStateV2,
  type PersistentWorldStateV2Core,
  type PersistentWorldStateV3,
  type PersistentWorldStateV3Core,
  type SeasonCheckpointGenerationOption,
  type ActivePersistentSeasonState,
  type SeasonCheckpointInspection,
  type SeasonDurableCommand,
  type StagedRosterPack,
  type T20SeasonMatchCompletion,
} from "@lcxxvi/contracts";
import { DB_NAME, DB_VERSION, sha256Bytes } from "./index.js";
import {
  CAREER_AWARDS_LEDGER_SCOPE,
  CAREER_MATCH_EVENTS_SCOPE,
  CAREER_MATCH_DIGEST_SCOPE,
  CAREER_MATCH_EVENTS_GZIP_SCOPE,
  gzipToBase64,
  gunzipBase64ToText,
  careerMatchEventArchiveByteLength,
  createT20SeasonArchive,
  SEASON_PRESENTATION_SAVE_SCHEMA_VERSION,
  readableSummaries,
  SEASON_RECORD_TYPE,
  SEASON_SAVE_SCHEMA_VERSION,
  SEASON_WRITER_LEASE_MS,
  seasonSha256Text,
  validateActivePersistentSeasonState,
  validateAnyCareerMatchEventArchive,
  validateStoredWorldCopy,
  validateT20SeasonArchive,
  validateT20SeasonState,
  type AnyCareerMatchEventArchive,
  type SeasonCheckpoint,
  projectionRowsForScope,
} from "./season.js";

export const PERSISTENT_WORLD_RECORD_TYPE = "PERSISTENT_WORLD" as const;
export const PERSISTENT_CAREER_PROJECTION_SCOPE = "PERSISTENT_CAREER_V1" as const;
export const COMPLETED_SEASON_RECORD_SCOPE = "COMPLETED_SEASON_RECORD_V1" as const;
export const PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE = "PERSISTENT_LIFECYCLE_ROSTER_PACK_V1" as const;

export type AnyPersistentWorldState =
  | PersistentWorldState
  | PersistentWorldStateV2
  | PersistentWorldStateV3
  | PersistentWorldStateV4
  | PersistentWorldStateV5
  | PersistentWorldStateV6
  | PersistentWorldStateV7
  | PersistentWorldStateV23;

type PersistentWorldSchemaVersion =
  | typeof PERSISTENT_WORLD_SAVE_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_SAVE_V3_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION
  | typeof PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION;

const ALLOWED_PERSISTENT_WORLD_SCHEMAS: readonly PersistentWorldSchemaVersion[] = [
  PERSISTENT_WORLD_SAVE_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V3_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION,
];

function isPresentationPersistentSchema(schemaVersion: string): boolean {
  return (
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION
  );
}

/** The number in the save schema's name; 8 is the three-tier career's, which has a repository of its own. */
function persistentSchemaTier(schemaVersion: string): 1 | 2 | 3 | 4 | 5 | 6 | 7 | 9 {
  if (
    schemaVersion === PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION
  ) {
    return 9;
  }
  if (
    schemaVersion === PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION
  ) {
    return 7;
  }
  if (
    schemaVersion === PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION
  ) {
    return 6;
  }
  if (
    schemaVersion === PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION
  ) {
    return 5;
  }
  if (
    schemaVersion === PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION
  ) {
    return 4;
  }
  if (
    schemaVersion === PERSISTENT_WORLD_SAVE_V3_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION
  ) {
    return 3;
  }
  if (
    schemaVersion === PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION ||
    schemaVersion === PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION
  ) {
    return 2;
  }
  return 1;
}

type PersistentWorldGameRecord = PersistentWorldSaveSummary & {
  recordType: typeof PERSISTENT_WORLD_RECORD_TYPE;
  schemaVersion: PersistentWorldSchemaVersion;
  worldCopySha256?: string;
  checkpointSerial: number;
  checkpointGeneration: number;
};

type SourceSeasonGameRecord = {
  saveId: string;
  recordType: string;
  schemaVersion: string;
  revision: number;
  stateSha256: string;
  worldCopySha256?: string;
};

type CommandRecord = SeasonDurableCommand & { saveId: string };
type LeaseRecord = { key: string; saveId: string; ownerId: string; expiresAt: number };
type SettingRecord = { key: string; value: unknown };
/** A stored archive row (either archive scope), as `streamStoredMatchEventArchiveRows` reads it. */
export type StoredMatchEventArchiveRow = ProjectionRecord;

type ProjectionRecord = {
  saveId: string;
  scope: string;
  key: string;
  payload: string;
  sha256: string;
};

export type PersistentWorldDurableCommit = {
  saveId: string;
  kind: "AUTO" | "MANUAL" | "IMPORTED";
  title: string;
  expectedRevision: number | null;
  state: AnyPersistentWorldState;
  command: SeasonDurableCommand | null;
  idempotentCommandReplay?: boolean;
  ownerId: string;
  now: number;
  updatedAt: string;
  setActive?: boolean;
  worldCopy?: NewGameWorldCopy | null;
  matchEventArchives?: readonly AnyCareerMatchEventArchive[];
  /**
   * An import's archives already validated against this state and held only in stored form
   * (`readPersistentWorldPortableArchivePrepared`, docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md). Not with
   * `matchEventArchives`.
   */
  preparedMatchEventArchives?: PreparedCareerMatchEventArchives;
  seasonRosterPacks?: readonly StagedRosterPack[];
  testAbortAfterWrites?: boolean;
  copySource?: {
    saveId: string;
    sourceRecordType: typeof SEASON_RECORD_TYPE | typeof PERSISTENT_WORLD_RECORD_TYPE;
    revision: number;
    stateSha256: string;
    isUpgrade?: boolean;
    now: () => number;
  };
};

export type PersistentWorldLoadResult = {
  summary: PersistentWorldSaveSummary;
  state: AnyPersistentWorldState;
  recovered: boolean;
  recoveredFromGeneration: number | null;
  corruptedGenerations: readonly number[];
  worldCopy?: NewGameWorldCopy | null;
};

function req<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
  });
}

function leaseKey(saveId: string) {
  return `lease:${saveId}`;
}

function activeKey() {
  return "activeSeasonSaveId";
}

function assertPersistent(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_PERSISTENT_WORLD_${code}`);
}

function seasonStartDateOf(state: ActivePersistentSeasonState): string {
  return isLifecycleSeasonState(state)
    ? state.schedule.request.startDate
    : state.schedule.startDate;
}

export async function sealCompletedSeasonRecord(input: {
  seasonNumber: number;
  calendarYear: number;
  completedSeasonState: unknown;
  completedAt: string;
}): Promise<CompletedSeasonRecord> {
  const state = await validateActivePersistentSeasonState(input.completedSeasonState);
  assertPersistent(state.phase === "COMPLETE", "COMPLETED_RECORD_REQUIRES_COMPLETE_SEASON");
  const seasonArchive = await createT20SeasonArchive(state, input.completedAt);
  const champion = state.projection.table.find((row) => row.rank === 1);
  const runnerUp = state.projection.table.find((row) => row.rank === 2);
  assertPersistent(Boolean(champion) && Boolean(runnerUp), "COMPLETED_RECORD_PODIUM_MISSING");
  const core = CompletedSeasonRecordCoreSchema.parse({
    completedSeasonVersion: "LC_COMPLETED_SEASON_RECORD_V1",
    seasonNumber: input.seasonNumber,
    calendarYear: input.calendarYear,
    seasonId: state.seasonId,
    gameId: state.gameId,
    competitionId: "LC_T20_LEAGUE_01",
    startDate: seasonStartDateOf(state),
    endDate: state.careerState.finalScheduledDate,
    scheduleSha256: state.schedule.scheduleSha256,
    finalSeasonStateSha256: state.stateSha256,
    championTeamId: champion!.teamId,
    runnerUpTeamId: runnerUp!.teamId,
    seasonArchive,
    table: state.projection.table,
    players: state.projection.players,
    leaders: state.projection.leaders,
    completedMatches: state.completedMatches,
  });
  const recordSha256 = await seasonSha256Text(canonicalJson(core));
  return CompletedSeasonRecordSchema.parse({ ...core, recordSha256 });
}

/**
 * Completed-season records that passed full validation in this session, keyed by object identity. A sealed
 * season is carried forward unchanged, so every later commit would otherwise re-parse, re-hash and re-check
 * it (about 23 ms each, measured, per season per commit). Filled only after full validation; an imported or
 * edited record is a new object and is checked in full (audit M1, Phase 2 rule).
 */
const VERIFIED_COMPLETED_SEASON_RECORDS = new WeakMap<object, CompletedSeasonRecord>();

/**
 * Schema parsing copies every completed season, so a carried-forward season would be a new object on each
 * commit and miss the verified-record and prepared-row caches. A season whose input object already passed
 * full validation is kept as that object; anything else stays the freshly parsed copy and is fully checked.
 */
function keepVerifiedCompletedSeasons<T extends { completedSeasons: CompletedSeasonRecord[] }>(
  raw: { completedSeasons: readonly unknown[] },
  core: T,
): T {
  let kept = false;
  const completedSeasons = core.completedSeasons.map((parsed, index) => {
    const input = raw.completedSeasons[index];
    if (typeof input === "object" && input !== null && VERIFIED_COMPLETED_SEASON_RECORDS.has(input)) {
      kept = true;
      return input as CompletedSeasonRecord;
    }
    return parsed;
  });
  return kept ? { ...core, completedSeasons } : core;
}

export async function validateCompletedSeasonRecord(raw: unknown): Promise<CompletedSeasonRecord> {
  if (typeof raw === "object" && raw !== null) {
    const verified = VERIFIED_COMPLETED_SEASON_RECORDS.get(raw);
    if (verified) return verified;
  }
  const record = await validateCompletedSeasonRecordFully(raw);
  if (typeof raw === "object" && raw !== null) VERIFIED_COMPLETED_SEASON_RECORDS.set(raw, record);
  VERIFIED_COMPLETED_SEASON_RECORDS.set(record, record);
  return record;
}

async function validateCompletedSeasonRecordFully(raw: unknown): Promise<CompletedSeasonRecord> {
  const record = CompletedSeasonRecordSchema.parse(raw);
  const { recordSha256, ...coreRaw } = record;
  const core = CompletedSeasonRecordCoreSchema.parse(coreRaw);
  const expectedHash = await seasonSha256Text(canonicalJson(core));
  assertPersistent(recordSha256 === expectedHash, "COMPLETED_SEASON_RECORD_HASH_MISMATCH");
  const archive = await validateT20SeasonArchive(record.seasonArchive);
  assertPersistent(
    archive.seasonId === record.seasonId &&
      archive.scheduleSha256 === record.scheduleSha256 &&
      archive.stateSha256 === record.finalSeasonStateSha256 &&
      archive.championTeamId === record.championTeamId,
    "COMPLETED_SEASON_ARCHIVE_BINDING_MISMATCH",
  );
  assertPersistent(record.endDate >= record.startDate, "COMPLETED_SEASON_DATE_ORDER_INVALID");
  assertPersistent(
    record.startDate.startsWith(`${String(record.calendarYear).padStart(4, "0")}-`),
    "COMPLETED_SEASON_CALENDAR_YEAR_MISMATCH",
  );
  assertPersistent(
    record.table.some((row) => row.rank === 1 && row.teamId === record.championTeamId) &&
      record.table.some((row) => row.rank === 2 && row.teamId === record.runnerUpTeamId) &&
      record.championTeamId !== record.runnerUpTeamId,
    "COMPLETED_SEASON_PODIUM_MISMATCH",
  );
  const fixtureIds = new Set<string>();
  const matchIds = new Set<string>();
  const sourceHashes = new Set<string>();
  for (const [index, completion] of record.completedMatches.entries()) {
    assertPersistent(
      completion.seasonId === record.seasonId &&
        completion.scheduleSha256 === record.scheduleSha256 &&
        completion.fixtureOrdinal === index,
      `COMPLETED_SEASON_MATCH_BINDING:${completion.fixtureId}`,
    );
    assertPersistent(
      !fixtureIds.has(completion.fixtureId) &&
        !matchIds.has(completion.matchId) &&
        !sourceHashes.has(completion.sourceCompletionSha256),
      `COMPLETED_SEASON_DUPLICATE_MATCH:${completion.fixtureId}`,
    );
    fixtureIds.add(completion.fixtureId);
    matchIds.add(completion.matchId);
    sourceHashes.add(completion.sourceCompletionSha256);
  }
  return record;
}

export async function sealPersistentCareerProjection(
  coreRaw: PersistentCareerProjectionCore,
): Promise<PersistentCareerProjection> {
  const core = PersistentCareerProjectionCoreSchema.parse(coreRaw);
  const projectionSha256 = await seasonSha256Text(canonicalJson(core));
  return PersistentCareerProjectionSchema.parse({ ...core, projectionSha256 });
}

export async function validatePersistentCareerProjection(
  raw: unknown,
): Promise<PersistentCareerProjection> {
  const projection = PersistentCareerProjectionSchema.parse(raw);
  const { projectionSha256, ...coreRaw } = projection;
  const core = PersistentCareerProjectionCoreSchema.parse(coreRaw);
  const expectedHash = await seasonSha256Text(canonicalJson(core));
  assertPersistent(projectionSha256 === expectedHash, "CAREER_PROJECTION_HASH_MISMATCH");
  return projection;
}

function persistentStateCore(state: PersistentWorldState): PersistentWorldStateCore {
  const { stateSha256, ...core } = state;
  void stateSha256;
  return PersistentWorldStateCoreSchema.parse(core);
}

export async function sealPersistentWorldState(
  raw: PersistentWorldStateCore,
): Promise<PersistentWorldState> {
  const core = keepVerifiedCompletedSeasons(raw, PersistentWorldStateCoreSchema.parse(raw));
  const stateSha256 = await seasonSha256Text(canonicalJson(core));
  const state = PersistentWorldStateSchema.parse({ ...core, stateSha256 });
  return validatePersistentWorldState(state);
}

export async function validatePersistentWorldState(raw: unknown): Promise<PersistentWorldState> {
  const state = PersistentWorldStateSchema.parse(raw);
  const expectedHash = await seasonSha256Text(canonicalJson(persistentStateCore(state)));
  assertPersistent(state.stateSha256 === expectedHash, "STATE_HASH_MISMATCH");

  if (state.worldIdentity.originKind === "COPIED_FROM_SINGLE_SEASON_V1") {
    assertPersistent(
      Boolean(state.worldIdentity.sourceSingleSeasonSaveId) &&
        Boolean(state.worldIdentity.sourceSingleSeasonFinalStateSha256),
      "COPY_ORIGIN_MISSING_SOURCE_METADATA",
    );
  } else {
    assertPersistent(
      state.worldIdentity.sourceSingleSeasonSaveId === null &&
        state.worldIdentity.sourceSingleSeasonFinalStateSha256 === null,
      "NEW_ORIGIN_UNEXPECTED_SOURCE_METADATA",
    );
  }

  const currentSeason = await validateT20SeasonState(state.currentSeason);
  assertPersistent(
    currentSeason.careerId === state.careerId &&
      currentSeason.controlledTeamId === state.controlledTeamId,
    "CURRENT_SEASON_CAREER_BINDING_MISMATCH",
  );
  assertPersistent(
    currentSeason.schedule.worldPackId === state.worldIdentity.worldPackId &&
      currentSeason.schedule.worldCanonicalSha256 === state.worldIdentity.worldCanonicalSha256,
    "CURRENT_SEASON_WORLD_IDENTITY_MISMATCH",
  );
  assertPersistent(
    state.currentSeasonNumber === state.completedSeasons.length + 1,
    "CURRENT_SEASON_NUMBER_MISMATCH",
  );
  assertPersistent(
    currentSeason.schedule.startDate.startsWith(
      `${String(state.currentCalendarYear).padStart(4, "0")}-`,
    ),
    "CURRENT_CALENDAR_YEAR_MISMATCH",
  );

  const validatedHistory = await Promise.all(
    state.completedSeasons.map((record) => validateCompletedSeasonRecord(record)),
  );

  const seenSeasonIds = new Set<string>();
  const seenGameIds = new Set<string>();
  const seenScheduleHashes = new Set<string>();
  const seenFixtureIds = new Set<string>();
  const seenMatchIds = new Set<string>();
  const seenCompletionSources = new Set<string>();
  const seenCompletionKeys = new Set<string>();

  for (let i = 0; i < validatedHistory.length; i += 1) {
    const record = validatedHistory[i]!;
    assertPersistent(record.seasonNumber === i + 1, `HISTORY_SEASON_NUMBER_GAP:${i}`);
    if (i > 0) {
      const prev = validatedHistory[i - 1]!;
      assertPersistent(
        record.calendarYear > prev.calendarYear && record.startDate > prev.endDate,
        `HISTORY_CALENDAR_REGRESSION:${record.seasonId}`,
      );
    }
    assertPersistent(
      !seenSeasonIds.has(record.seasonId) &&
        !seenGameIds.has(record.gameId) &&
        !seenScheduleHashes.has(record.scheduleSha256),
      `HISTORY_DUPLICATE_SEASON_IDENTITY:${record.seasonId}`,
    );
    seenSeasonIds.add(record.seasonId);
    seenGameIds.add(record.gameId);
    seenScheduleHashes.add(record.scheduleSha256);
    for (const key of record.seasonArchive.completionKeys) {
      assertPersistent(!seenCompletionKeys.has(key), `HISTORY_DUPLICATE_COMPLETION_KEY:${key}`);
      seenCompletionKeys.add(key);
    }
    for (const match of record.completedMatches) {
      assertPersistent(
        !seenFixtureIds.has(match.fixtureId) &&
          !seenMatchIds.has(match.matchId) &&
          !seenCompletionSources.has(match.sourceCompletionSha256),
        `HISTORY_DUPLICATE_MATCH:${match.fixtureId}`,
      );
      seenFixtureIds.add(match.fixtureId);
      seenMatchIds.add(match.matchId);
      seenCompletionSources.add(match.sourceCompletionSha256);
    }
  }

  if (validatedHistory.length > 0) {
    const lastCompleted = validatedHistory.at(-1)!;
    assertPersistent(
      state.currentCalendarYear > lastCompleted.calendarYear &&
        currentSeason.schedule.startDate > lastCompleted.endDate,
      "ACTIVE_SEASON_CALENDAR_REGRESSION",
    );
    assertPersistent(Boolean(state.lastRolloverReceipt), "MISSING_ROLLOVER_RECEIPT");
    const receipt = state.lastRolloverReceipt!;
    assertPersistent(
      receipt.fromSeasonNumber === lastCompleted.seasonNumber &&
        receipt.toSeasonNumber === state.currentSeasonNumber &&
        receipt.closedSeasonId === lastCompleted.seasonId &&
        receipt.closedSeasonStateSha256 === lastCompleted.finalSeasonStateSha256 &&
        receipt.closedSeasonRecordSha256 === lastCompleted.recordSha256 &&
        receipt.nextSeasonId === currentSeason.seasonId &&
        receipt.nextStartDate === currentSeason.schedule.startDate &&
        receipt.nextScheduleSha256 === currentSeason.schedule.scheduleSha256,
      "ROLLOVER_RECEIPT_MISMATCH",
    );
  } else {
    assertPersistent(state.lastRolloverReceipt === null, "UNEXPECTED_ROLLOVER_RECEIPT");
  }

  assertPersistent(
    !seenSeasonIds.has(currentSeason.seasonId) &&
      !seenGameIds.has(currentSeason.gameId) &&
      !seenScheduleHashes.has(currentSeason.schedule.scheduleSha256),
    "ACTIVE_SEASON_IDENTITY_COLLISION",
  );
  for (const cond of currentSeason.careerState.appliedMatchConditions) {
    assertPersistent(
      !seenCompletionKeys.has(cond.matchCompletionKey),
      `ACTIVE_DUPLICATE_COMPLETION_KEY:${cond.matchCompletionKey}`,
    );
  }
  for (const match of currentSeason.completedMatches) {
    assertPersistent(
      !seenFixtureIds.has(match.fixtureId) &&
        !seenMatchIds.has(match.matchId) &&
        !seenCompletionSources.has(match.sourceCompletionSha256),
      `ACTIVE_MATCH_COLLIDES_WITH_HISTORY:${match.fixtureId}`,
    );
  }

  const projection = await validatePersistentCareerProjection(state.careerProjection);
  assertPersistent(
    projection.worldId === state.worldIdentity.worldId &&
      projection.completedSeasonCount === validatedHistory.length &&
      projection.activeSeasonNumber === state.currentSeasonNumber &&
      projection.activeSeasonMatchesApplied === currentSeason.completedMatches.length &&
      projection.totalMatchesApplied ===
        validatedHistory.length * 56 + currentSeason.completedMatches.length &&
      projection.rollOfHonour.length === validatedHistory.length,
    "CAREER_PROJECTION_COUNTS_MISMATCH",
  );
  for (let i = 0; i < validatedHistory.length; i += 1) {
    const honour = projection.rollOfHonour[i]!;
    const record = validatedHistory[i]!;
    assertPersistent(
      honour.seasonNumber === record.seasonNumber &&
        honour.calendarYear === record.calendarYear &&
        honour.seasonId === record.seasonId &&
        honour.championTeamId === record.championTeamId &&
        honour.runnerUpTeamId === record.runnerUpTeamId &&
        honour.finalSeasonStateSha256 === record.finalSeasonStateSha256,
      `ROLL_OF_HONOUR_MISMATCH:${record.seasonId}`,
    );
  }

  return state;
}

function persistentStateV2Core(state: PersistentWorldStateV2): PersistentWorldStateV2Core {
  const { stateSha256, ...core } = state;
  void stateSha256;
  return PersistentWorldStateV2CoreSchema.parse(core);
}

const VERIFIED_STATE_V2_OBJECTS = new WeakSet<object>();
const VERIFIED_STATE_V3_OBJECTS = new WeakSet<object>();
const VERIFIED_LIFECYCLE_OBJECTS = new WeakMap<object, string>();
const VERIFIED_ECONOMY_OBJECTS = new WeakMap<object, string>();
const VERIFIED_LEDGER_ENTRY_OBJECTS = new WeakMap<object, string>();
const VERIFIED_ROSTER_PACK_OBJECTS = new WeakMap<object, { packSha: string; worldJson: string }>();

async function validateSharedLifecycleWorldInvariants(
  state: PersistentWorldStateV2 | PersistentWorldStateV3 | PersistentWorldStateV4 | PersistentWorldStateV5 | PersistentWorldStateV6 | PersistentWorldStateV7 | PersistentWorldStateV23,
): Promise<void> {
  const cachedLifecycleSha = VERIFIED_LIFECYCLE_OBJECTS.get(state.lifecycle as object);
  const lifecycle =
    cachedLifecycleSha === state.lifecycle.lifecycleSha256
      ? state.lifecycle
      : state.worldStateVersion === PERSISTENT_WORLD_STATE_V4_VERSION ||
          state.worldStateVersion === PERSISTENT_WORLD_STATE_V5_VERSION ||
          state.worldStateVersion === PERSISTENT_WORLD_STATE_V6_VERSION ||
          state.worldStateVersion === PERSISTENT_WORLD_STATE_V7_VERSION ||
          state.worldStateVersion === PERSISTENT_WORLD_STATE_V23_VERSION
        ? PlayerLifecycleStateV2Schema.parse(state.lifecycle)
        : PlayerLifecycleStateSchema.parse(state.lifecycle);
  if (cachedLifecycleSha !== lifecycle.lifecycleSha256) {
    const { lifecycleSha256, ...lifecycleCore } = lifecycle;
    const expectedLifecycleHash = await seasonSha256Text(canonicalJson(lifecycleCore));
    assertPersistent(lifecycleSha256 === expectedLifecycleHash, "LIFECYCLE_HASH_MISMATCH");
    VERIFIED_LIFECYCLE_OBJECTS.set(state.lifecycle as object, lifecycleSha256);
  }

  if (state.worldIdentity.originKind === "COPIED_FROM_SINGLE_SEASON_V1") {
    assertPersistent(
      Boolean(state.worldIdentity.sourceSingleSeasonSaveId) &&
        Boolean(state.worldIdentity.sourceSingleSeasonFinalStateSha256),
      "COPY_ORIGIN_MISSING_SOURCE_METADATA",
    );
  } else {
    assertPersistent(
      state.worldIdentity.sourceSingleSeasonSaveId === null &&
        state.worldIdentity.sourceSingleSeasonFinalStateSha256 === null,
      "NEW_ORIGIN_UNEXPECTED_SOURCE_METADATA",
    );
  }

  const currentSeason = await validateActivePersistentSeasonState(state.currentSeason);
  assertPersistent(
    currentSeason.careerId === state.careerId &&
      currentSeason.controlledTeamId === state.controlledTeamId,
    "CURRENT_SEASON_CAREER_BINDING_MISMATCH",
  );
  if (isLifecycleSeasonState(currentSeason)) {
    assertPersistent(Boolean(lifecycle.activeRosterPack), "LIFECYCLE_ROSTER_PACK_REQUIRED");
    const packObj = lifecycle.activeRosterPack as object;
    let cachedPack = VERIFIED_ROSTER_PACK_OBJECTS.get(packObj);
    if (!cachedPack) {
      const packSha = await seasonSha256Text(canonicalJson(lifecycle.activeRosterPack!));
      cachedPack = { packSha, worldJson: canonicalJson(lifecycle.activeRosterPack!.world) };
      VERIFIED_ROSTER_PACK_OBJECTS.set(packObj, cachedPack);
    }
    const activeWorldMatches =
      lifecycle.activeRosterPack!.world === lifecycle.activeWorld ||
      cachedPack.worldJson === canonicalJson(lifecycle.activeWorld);
    assertPersistent(
      cachedPack.packSha === currentSeason.rosterPackSha256 && activeWorldMatches,
      "LIFECYCLE_ROSTER_PACK_BINDING_MISMATCH",
    );
  } else {
    assertPersistent(
      currentSeason.schedule.worldPackId === state.worldIdentity.worldPackId &&
        currentSeason.schedule.worldCanonicalSha256 === state.worldIdentity.worldCanonicalSha256,
      "CURRENT_SEASON_WORLD_IDENTITY_MISMATCH",
    );
  }
  assertPersistent(
    state.currentSeasonNumber === state.completedSeasons.length + 1,
    "CURRENT_SEASON_NUMBER_MISMATCH",
  );
  const currentStartDate = seasonStartDateOf(currentSeason);
  assertPersistent(
    currentStartDate.startsWith(
      `${String(state.currentCalendarYear).padStart(4, "0")}-`,
    ),
    "CURRENT_CALENDAR_YEAR_MISMATCH",
  );

  const validatedHistory = await Promise.all(
    state.completedSeasons.map((record) => validateCompletedSeasonRecord(record)),
  );

  const seenSeasonIds = new Set<string>();
  const seenGameIds = new Set<string>();
  const seenScheduleHashes = new Set<string>();
  const seenFixtureIds = new Set<string>();
  const seenMatchIds = new Set<string>();
  const seenCompletionSources = new Set<string>();
  const seenCompletionKeys = new Set<string>();

  for (let i = 0; i < validatedHistory.length; i += 1) {
    const record = validatedHistory[i]!;
    assertPersistent(record.seasonNumber === i + 1, `HISTORY_SEASON_NUMBER_GAP:${i}`);
    if (i > 0) {
      const prev = validatedHistory[i - 1]!;
      assertPersistent(
        record.calendarYear > prev.calendarYear && record.startDate > prev.endDate,
        `HISTORY_CALENDAR_REGRESSION:${record.seasonId}`,
      );
    }
    assertPersistent(
      !seenSeasonIds.has(record.seasonId) &&
        !seenGameIds.has(record.gameId) &&
        !seenScheduleHashes.has(record.scheduleSha256),
      `HISTORY_DUPLICATE_SEASON_IDENTITY:${record.seasonId}`,
    );
    seenSeasonIds.add(record.seasonId);
    seenGameIds.add(record.gameId);
    seenScheduleHashes.add(record.scheduleSha256);
    for (const key of record.seasonArchive.completionKeys) {
      assertPersistent(!seenCompletionKeys.has(key), `HISTORY_DUPLICATE_COMPLETION_KEY:${key}`);
      seenCompletionKeys.add(key);
    }
    for (const match of record.completedMatches) {
      assertPersistent(
        !seenFixtureIds.has(match.fixtureId) &&
          !seenMatchIds.has(match.matchId) &&
          !seenCompletionSources.has(match.sourceCompletionSha256),
        `HISTORY_DUPLICATE_MATCH:${match.fixtureId}`,
      );
      seenFixtureIds.add(match.fixtureId);
      seenMatchIds.add(match.matchId);
      seenCompletionSources.add(match.sourceCompletionSha256);
    }
  }

  if (validatedHistory.length > 0) {
    const lastCompleted = validatedHistory.at(-1)!;
    assertPersistent(
      state.currentCalendarYear > lastCompleted.calendarYear &&
        currentStartDate > lastCompleted.endDate,
      "ACTIVE_SEASON_CALENDAR_REGRESSION",
    );
    assertPersistent(Boolean(state.lastRolloverReceipt), "MISSING_ROLLOVER_RECEIPT");
    const receipt = state.lastRolloverReceipt!;
    assertPersistent(
      receipt.fromSeasonNumber === lastCompleted.seasonNumber &&
        receipt.toSeasonNumber === state.currentSeasonNumber &&
        receipt.closedSeasonId === lastCompleted.seasonId &&
        receipt.closedSeasonStateSha256 === lastCompleted.finalSeasonStateSha256 &&
        receipt.closedSeasonRecordSha256 === lastCompleted.recordSha256 &&
        receipt.nextSeasonId === currentSeason.seasonId &&
        receipt.nextStartDate === currentStartDate &&
        receipt.nextScheduleSha256 === currentSeason.schedule.scheduleSha256,
      "ROLLOVER_RECEIPT_MISMATCH",
    );
  } else {
    assertPersistent(state.lastRolloverReceipt === null, "UNEXPECTED_ROLLOVER_RECEIPT");
  }

  assertPersistent(
    !seenSeasonIds.has(currentSeason.seasonId) &&
      !seenGameIds.has(currentSeason.gameId) &&
      !seenScheduleHashes.has(currentSeason.schedule.scheduleSha256),
    "ACTIVE_SEASON_IDENTITY_COLLISION",
  );
  for (const cond of currentSeason.careerState.appliedMatchConditions) {
    assertPersistent(
      !seenCompletionKeys.has(cond.matchCompletionKey),
      `ACTIVE_DUPLICATE_COMPLETION_KEY:${cond.matchCompletionKey}`,
    );
  }
  for (const match of currentSeason.completedMatches) {
    assertPersistent(
      !seenFixtureIds.has(match.fixtureId) &&
        !seenMatchIds.has(match.matchId) &&
        !seenCompletionSources.has(match.sourceCompletionSha256),
      `ACTIVE_MATCH_COLLIDES_WITH_HISTORY:${match.fixtureId}`,
    );
  }

  const projection = await validatePersistentCareerProjection(state.careerProjection);
  assertPersistent(
    projection.worldId === state.worldIdentity.worldId &&
      projection.completedSeasonCount === validatedHistory.length &&
      projection.activeSeasonNumber === state.currentSeasonNumber &&
      projection.activeSeasonMatchesApplied === currentSeason.completedMatches.length &&
      projection.totalMatchesApplied ===
        validatedHistory.length * 56 + currentSeason.completedMatches.length &&
      projection.rollOfHonour.length === validatedHistory.length,
    "CAREER_PROJECTION_COUNTS_MISMATCH",
  );
  for (let i = 0; i < validatedHistory.length; i += 1) {
    const honour = projection.rollOfHonour[i]!;
    const record = validatedHistory[i]!;
    assertPersistent(
      honour.seasonNumber === record.seasonNumber &&
        honour.calendarYear === record.calendarYear &&
        honour.seasonId === record.seasonId &&
        honour.championTeamId === record.championTeamId &&
        honour.runnerUpTeamId === record.runnerUpTeamId &&
        honour.finalSeasonStateSha256 === record.finalSeasonStateSha256,
      `ROLL_OF_HONOUR_MISMATCH:${record.seasonId}`,
    );
  }
}

export async function sealPersistentWorldStateV2(
  raw: PersistentWorldStateV2Core,
): Promise<PersistentWorldStateV2> {
  const core = keepVerifiedCompletedSeasons(raw, PersistentWorldStateV2CoreSchema.parse(raw));
  const stateSha256 = await seasonSha256Text(canonicalJson(core));
  const state: PersistentWorldStateV2 = { ...core, stateSha256 };
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V2_OBJECTS.add(state);
  return state;
}

export async function validatePersistentWorldStateV2(raw: unknown): Promise<PersistentWorldStateV2> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATE_V2_OBJECTS.has(raw)) {
    return raw as PersistentWorldStateV2;
  }
  const state = PersistentWorldStateV2Schema.parse(raw);
  const { stateSha256, ...core } = state;
  const expectedHash = await seasonSha256Text(canonicalJson(core));
  assertPersistent(stateSha256 === expectedHash, "STATE_V2_HASH_MISMATCH");
  await validateSharedLifecycleWorldInvariants(state);
  if (typeof raw === "object" && raw !== null && raw === state) {
    VERIFIED_STATE_V2_OBJECTS.add(state);
  }
  return state;
}

function persistentStateV3Core(state: PersistentWorldStateV3): PersistentWorldStateV3Core {
  const { stateSha256, ...core } = state;
  void stateSha256;
  return PersistentWorldStateV3CoreSchema.parse(core);
}

async function validatePersistentEconomyInvariants(
  state: PersistentWorldStateV3 | PersistentWorldStateV4 | PersistentWorldStateV5 | PersistentWorldStateV6 | PersistentWorldStateV7 | PersistentWorldStateV23,
): Promise<void> {
  const cachedEconomySha = VERIFIED_ECONOMY_OBJECTS.get(state.economy as object);
  const economy =
    cachedEconomySha === state.economy.economySha256
      ? state.economy
      : SquadEconomyStateSchema.parse(state.economy);
  if (cachedEconomySha !== economy.economySha256) {
    const { economySha256, ...economyCore } = economy;
    const expectedEconomyHash = await seasonSha256Text(canonicalJson(economyCore));
    assertPersistent(economySha256 === expectedEconomyHash, "ECONOMY_HASH_MISMATCH");

    let prevEntrySha: string | null = null;
    const unverifiedIndices: number[] = [];
    for (let i = 0; i < economy.ledger.length; i += 1) {
      const entry = economy.ledger[i]!;
      assertPersistent(
        entry.sequence === i + 1 && entry.prevEntrySha256 === prevEntrySha,
        `ECONOMY_LEDGER_CHAIN_BROKEN:${i}`,
      );
      if (VERIFIED_LEDGER_ENTRY_OBJECTS.get(entry as object) !== entry.entrySha256) {
        unverifiedIndices.push(i);
      }
      prevEntrySha = entry.entrySha256;
    }
    if (unverifiedIndices.length > 0) {
      await Promise.all(
        unverifiedIndices.map(async (idx) => {
          const entry = economy.ledger[idx]!;
          const { entrySha256, ...entryCore } = entry;
          const expectedEntrySha = await seasonSha256Text(canonicalJson(entryCore));
          assertPersistent(
            entrySha256 === expectedEntrySha,
            `ECONOMY_LEDGER_HASH_MISMATCH:${idx}`,
          );
          VERIFIED_LEDGER_ENTRY_OBJECTS.set(entry as object, entrySha256);
        }),
      );
    }
    VERIFIED_ECONOMY_OBJECTS.set(state.economy as object, economySha256);
  }

  assertPersistent(
    economy.negotiationWindow.seasonNumber === state.currentSeasonNumber,
    "ECONOMY_SEASON_BINDING_MISMATCH",
  );
  for (const clubBudget of economy.clubBudgets) {
    assertPersistent(
      clubBudget.seasonNumber === state.currentSeasonNumber &&
        clubBudget.committedWagesK +
          clubBudget.deadCapWagesK +
          clubBudget.pendingOfferReservedWagesK <=
          clubBudget.annualWageBudgetK &&
        clubBudget.availableWageSpaceK ===
          clubBudget.annualWageBudgetK -
            clubBudget.committedWagesK -
            clubBudget.deadCapWagesK -
            clubBudget.pendingOfferReservedWagesK,
      `ECONOMY_CLUB_BUDGET_INVARIANT:${clubBudget.teamId}`,
    );
  }
  const activePlayerIds = new Set(state.lifecycle.activeWorld.players.map((p) => p.playerId));
  assertPersistent(
    economy.contracts.length === activePlayerIds.size,
    "ECONOMY_CONTRACT_COUNT_MISMATCH",
  );
  for (const contract of economy.contracts) {
    assertPersistent(
      activePlayerIds.has(contract.playerId),
      `ECONOMY_ORPHAN_CONTRACT:${contract.playerId}`,
    );
  }
}

export async function sealPersistentWorldStateV3(
  raw: PersistentWorldStateV3Core,
): Promise<PersistentWorldStateV3> {
  void persistentStateV2Core;
  void persistentStateV3Core;
  const core = keepVerifiedCompletedSeasons(raw, PersistentWorldStateV3CoreSchema.parse(raw));
  const stateSha256 = await seasonSha256Text(canonicalJson(core));
  const state: PersistentWorldStateV3 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V3_OBJECTS.add(state);
  return state;
}

export async function validatePersistentWorldStateV3(raw: unknown): Promise<PersistentWorldStateV3> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATE_V3_OBJECTS.has(raw)) {
    return raw as PersistentWorldStateV3;
  }
  const state = PersistentWorldStateV3Schema.parse(raw);
  const { stateSha256, ...core } = state;
  const expectedHash = await seasonSha256Text(canonicalJson(core));
  assertPersistent(stateSha256 === expectedHash, "STATE_V3_HASH_MISMATCH");
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V3_OBJECTS.add(state);
  return state;
}

const VERIFIED_STATE_V4_OBJECTS = new WeakSet<object>();

/** World state V4: V3 with lifecycle V2 (bounded embedded roster packs). docs/design/WORLD_STATE_HISTORY_V4.md */
export async function sealPersistentWorldStateV4(
  raw: PersistentWorldStateV4Core,
): Promise<PersistentWorldStateV4> {
  const core = keepVerifiedCompletedSeasons(raw, PersistentWorldStateV4CoreSchema.parse(raw));
  const stateSha256 = await seasonSha256Text(canonicalJson(core));
  const state: PersistentWorldStateV4 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V4_OBJECTS.add(state);
  return state;
}

export async function validatePersistentWorldStateV4(raw: unknown): Promise<PersistentWorldStateV4> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATE_V4_OBJECTS.has(raw)) {
    return raw as PersistentWorldStateV4;
  }
  const state = PersistentWorldStateV4Schema.parse(raw);
  const { stateSha256, ...core } = state;
  const expectedHash = await seasonSha256Text(canonicalJson(core));
  assertPersistent(stateSha256 === expectedHash, "STATE_V4_HASH_MISMATCH");
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V4_OBJECTS.add(state);
  return state;
}

const VERIFIED_STATE_V5_OBJECTS = new WeakSet<object>();

/** World state V5 without its finished seasons, which are checked one by one (and cached) instead. */
const PersistentWorldStateV5CoreWithoutSeasonsSchema = PersistentWorldStateV5CoreSchema.omit({ completedSeasons: true });
const PersistentWorldStateV5WithoutSeasonsSchema = PersistentWorldStateV5Schema.omit({ completedSeasons: true });

/**
 * The text a V5 state hash covers: the core with each finished season replaced by its own `recordSha256`
 * (docs/design/WORLD_STATE_V5_SEASON_REFS.md). Each record is bound by that hash, which
 * `validateCompletedSeasonRecord` checks in full.
 */
function persistentWorldStateV5HashText(
  core: Omit<PersistentWorldStateV5, "stateSha256"> | Omit<PersistentWorldStateV6, "stateSha256"> | Omit<PersistentWorldStateV7, "stateSha256"> | Omit<PersistentWorldStateV23, "stateSha256">,
): string {
  return canonicalJson({ ...core, completedSeasons: core.completedSeasons.map((record) => record.recordSha256) });
}

/**
 * Validates each finished season through the identity cache and keeps the input objects, so a season
 * carried forward is checked once in the session, not on every save.
 */
async function verifiedCompletedSeasons(raw: unknown): Promise<CompletedSeasonRecord[]> {
  assertPersistent(Array.isArray(raw), "COMPLETED_SEASONS_INVALID");
  const records = raw as unknown[];
  assertPersistent(records.length <= MAX_PERSISTENT_SEASONS - 1, "COMPLETED_SEASONS_TOO_MANY");
  const kept: CompletedSeasonRecord[] = [];
  for (const record of records) {
    const verified = await validateCompletedSeasonRecord(record);
    kept.push(typeof record === "object" && record !== null ? (record as CompletedSeasonRecord) : verified);
  }
  return kept;
}

/** World state V5: V4 in memory, with finished seasons hashed and stored by reference. */
export async function sealPersistentWorldStateV5(
  raw: PersistentWorldStateV5Core,
): Promise<PersistentWorldStateV5> {
  const { completedSeasons: rawSeasons, ...rest } = raw;
  const core: PersistentWorldStateV5Core = {
    ...PersistentWorldStateV5CoreWithoutSeasonsSchema.parse(rest),
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const stateSha256 = await seasonSha256Text(persistentWorldStateV5HashText(core));
  const state: PersistentWorldStateV5 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V5_OBJECTS.add(state);
  return state;
}

export async function validatePersistentWorldStateV5(raw: unknown): Promise<PersistentWorldStateV5> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATE_V5_OBJECTS.has(raw)) {
    return raw as PersistentWorldStateV5;
  }
  assertPersistent(typeof raw === "object" && raw !== null, "STATE_V5_INVALID");
  const { completedSeasons: rawSeasons, ...rest } = raw as Record<string, unknown>;
  const { stateSha256, ...withoutHash } = PersistentWorldStateV5WithoutSeasonsSchema.parse(rest);
  const core: PersistentWorldStateV5Core = {
    ...withoutHash,
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const expectedHash = await seasonSha256Text(persistentWorldStateV5HashText(core));
  assertPersistent(stateSha256 === expectedHash, "STATE_V5_HASH_MISMATCH");
  const state: PersistentWorldStateV5 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V5_OBJECTS.add(state);
  return state;
}

/** A V5 state as its checkpoint stores it: finished seasons as `{ seasonId, recordSha256 }` references. */
export function persistentWorldStateV5StoredForm(state: PersistentWorldStateV5): PersistentWorldStateV5Stored {
  return {
    ...state,
    completedSeasons: state.completedSeasons.map((record) => ({
      seasonId: record.seasonId,
      recordSha256: record.recordSha256,
    })),
  };
}

const VERIFIED_STATE_V6_OBJECTS = new WeakSet<object>();
const PersistentWorldStateV6CoreWithoutSeasonsSchema = PersistentWorldStateV6CoreSchema.omit({ completedSeasons: true });
const PersistentWorldStateV6WithoutSeasonsSchema = PersistentWorldStateV6Schema.omit({ completedSeasons: true });

/**
 * World state V6 (docs/pavilion/CAREER_FIXTURE_POLICY_V2.md): V5 with a season state V2 as its current season. Hashed,
 * stored and checked exactly as V5 (finished seasons by reference); only the current season's version differs.
 */
export async function sealPersistentWorldStateV6(
  raw: PersistentWorldStateV6Core,
): Promise<PersistentWorldStateV6> {
  const { completedSeasons: rawSeasons, ...rest } = raw;
  const core: PersistentWorldStateV6Core = {
    ...PersistentWorldStateV6CoreWithoutSeasonsSchema.parse(rest),
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const stateSha256 = await seasonSha256Text(persistentWorldStateV5HashText(core));
  const state: PersistentWorldStateV6 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V6_OBJECTS.add(state);
  return state;
}

export async function validatePersistentWorldStateV6(raw: unknown): Promise<PersistentWorldStateV6> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATE_V6_OBJECTS.has(raw)) {
    return raw as PersistentWorldStateV6;
  }
  assertPersistent(typeof raw === "object" && raw !== null, "STATE_V6_INVALID");
  const { completedSeasons: rawSeasons, ...rest } = raw as Record<string, unknown>;
  const { stateSha256, ...withoutHash } = PersistentWorldStateV6WithoutSeasonsSchema.parse(rest);
  const core: PersistentWorldStateV6Core = {
    ...withoutHash,
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const expectedHash = await seasonSha256Text(persistentWorldStateV5HashText(core));
  assertPersistent(stateSha256 === expectedHash, "STATE_V6_HASH_MISMATCH");
  const state: PersistentWorldStateV6 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V6_OBJECTS.add(state);
  return state;
}

/** A V6 state as its checkpoint stores it: finished seasons as references, as for V5. */
export function persistentWorldStateV6StoredForm(state: PersistentWorldStateV6): PersistentWorldStateV6Stored {
  return {
    ...state,
    completedSeasons: state.completedSeasons.map((record) => ({
      seasonId: record.seasonId,
      recordSha256: record.recordSha256,
    })),
  };
}

const VERIFIED_STATE_V7_OBJECTS = new WeakSet<object>();
const PersistentWorldStateV7CoreWithoutSeasonsSchema = PersistentWorldStateV7CoreSchema.omit({ completedSeasons: true });
const PersistentWorldStateV7WithoutSeasonsSchema = PersistentWorldStateV7Schema.omit({ completedSeasons: true });

/**
 * World state V7 (rollout step 3, docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): V6 with a lifecycle season state V3,
 * which names the gameplay model of its T20 fixtures, as its current season. Hashed, stored and checked exactly as V6;
 * that the model is a registered gameplay model is checked where seasons are sealed (simulation).
 */
export async function sealPersistentWorldStateV7(
  raw: PersistentWorldStateV7Core,
): Promise<PersistentWorldStateV7> {
  const { completedSeasons: rawSeasons, ...rest } = raw;
  const core: PersistentWorldStateV7Core = {
    ...PersistentWorldStateV7CoreWithoutSeasonsSchema.parse(rest),
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const stateSha256 = await seasonSha256Text(persistentWorldStateV5HashText(core));
  const state: PersistentWorldStateV7 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V7_OBJECTS.add(state);
  return state;
}

export async function validatePersistentWorldStateV7(raw: unknown): Promise<PersistentWorldStateV7> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATE_V7_OBJECTS.has(raw)) {
    return raw as PersistentWorldStateV7;
  }
  assertPersistent(typeof raw === "object" && raw !== null, "STATE_V7_INVALID");
  const { completedSeasons: rawSeasons, ...rest } = raw as Record<string, unknown>;
  const { stateSha256, ...withoutHash } = PersistentWorldStateV7WithoutSeasonsSchema.parse(rest);
  const core: PersistentWorldStateV7Core = {
    ...withoutHash,
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const expectedHash = await seasonSha256Text(persistentWorldStateV5HashText(core));
  assertPersistent(stateSha256 === expectedHash, "STATE_V7_HASH_MISMATCH");
  const state: PersistentWorldStateV7 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V7_OBJECTS.add(state);
  return state;
}

/** A V7 state as its checkpoint stores it: finished seasons as references, as for V5 and V6. */
export function persistentWorldStateV7StoredForm(state: PersistentWorldStateV7): PersistentWorldStateV7Stored {
  return {
    ...state,
    completedSeasons: state.completedSeasons.map((record) => ({
      seasonId: record.seasonId,
      recordSha256: record.recordSha256,
    })),
  };
}

const VERIFIED_STATE_V23_OBJECTS = new WeakSet<object>();
const PersistentWorldStateV23CoreWithoutSeasonsSchema = PersistentWorldStateV23CoreSchema.omit({ completedSeasons: true });
const PersistentWorldStateV23WithoutSeasonsSchema = PersistentWorldStateV23Schema.omit({ completedSeasons: true });

/**
 * World state V23 (owner item 283, docs/pavilion/step12/T20_CAREER_TEMPO.md section 4): V23 with a lifecycle season state
 * V4, whose computer-run fixtures are captained by `LC_FIXTURE_CAPTAIN_V3`, as its current season. Hashed, stored and
 * checked exactly as V23.
 */
export async function sealPersistentWorldStateV23(
  raw: PersistentWorldStateV23Core,
): Promise<PersistentWorldStateV23> {
  const { completedSeasons: rawSeasons, ...rest } = raw;
  const core: PersistentWorldStateV23Core = {
    ...PersistentWorldStateV23CoreWithoutSeasonsSchema.parse(rest),
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const stateSha256 = await seasonSha256Text(persistentWorldStateV5HashText(core));
  const state: PersistentWorldStateV23 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V23_OBJECTS.add(state);
  return state;
}

export async function validatePersistentWorldStateV23(raw: unknown): Promise<PersistentWorldStateV23> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATE_V23_OBJECTS.has(raw)) {
    return raw as PersistentWorldStateV23;
  }
  assertPersistent(typeof raw === "object" && raw !== null, "STATE_V23_INVALID");
  const { completedSeasons: rawSeasons, ...rest } = raw as Record<string, unknown>;
  const { stateSha256, ...withoutHash } = PersistentWorldStateV23WithoutSeasonsSchema.parse(rest);
  const core: PersistentWorldStateV23Core = {
    ...withoutHash,
    completedSeasons: await verifiedCompletedSeasons(rawSeasons),
  };
  const expectedHash = await seasonSha256Text(persistentWorldStateV5HashText(core));
  assertPersistent(stateSha256 === expectedHash, "STATE_V23_HASH_MISMATCH");
  const state: PersistentWorldStateV23 = { ...core, stateSha256 };
  await validatePersistentEconomyInvariants(state);
  await validateSharedLifecycleWorldInvariants(state);
  VERIFIED_STATE_V23_OBJECTS.add(state);
  return state;
}

/** A V23 state as its checkpoint stores it: finished seasons as references, as for V5 to V7. */
export function persistentWorldStateV23StoredForm(state: PersistentWorldStateV23): PersistentWorldStateV23Stored {
  return {
    ...state,
    completedSeasons: state.completedSeasons.map((record) => ({
      seasonId: record.seasonId,
      recordSha256: record.recordSha256,
    })),
  };
}

/**
 * Reads a stored world checkpoint. A V5 checkpoint's finished seasons are rebuilt from the save's
 * COMPLETED_SEASON_RECORD_V1 rows: each row must match its stored hash and the reference's record hash, or the
 * checkpoint is refused (and recovery tries an older generation).
 */
async function decodePersistentWorldCheckpoint(
  payload: string,
  seasonRecordRows: readonly ProjectionRecord[],
): Promise<AnyPersistentWorldState> {
  const raw = JSON.parse(payload) as { worldStateVersion?: unknown };
  const isV6 = raw?.worldStateVersion === PERSISTENT_WORLD_STATE_V6_VERSION;
  const isV7 = raw?.worldStateVersion === PERSISTENT_WORLD_STATE_V7_VERSION;
  const isV23 = raw?.worldStateVersion === PERSISTENT_WORLD_STATE_V23_VERSION;
  if (raw?.worldStateVersion !== PERSISTENT_WORLD_STATE_V5_VERSION && !isV6 && !isV7 && !isV23) {
    return validateAnyPersistentWorldState(raw);
  }
  const stored = isV23
    ? PersistentWorldStateV23StoredSchema.parse(raw)
    : isV7
    ? PersistentWorldStateV7StoredSchema.parse(raw)
    : isV6 ? PersistentWorldStateV6StoredSchema.parse(raw) : PersistentWorldStateV5StoredSchema.parse(raw);
  const rowsBySeason = new Map(seasonRecordRows.map((row) => [row.key, row] as const));
  const completedSeasons: CompletedSeasonRecord[] = [];
  for (const reference of stored.completedSeasons) {
    const row = rowsBySeason.get(reference.seasonId);
    assertPersistent(Boolean(row), "COMPLETED_SEASON_ROW_MISSING");
    assertPersistent((await seasonSha256Text(row!.payload)) === row!.sha256, "COMPLETED_SEASON_ROW_DAMAGED");
    const seasonRecord = await validateCompletedSeasonRecord(JSON.parse(row!.payload));
    assertPersistent(seasonRecord.recordSha256 === reference.recordSha256, "COMPLETED_SEASON_ROW_MISMATCH");
    completedSeasons.push(seasonRecord);
  }
  return isV23
    ? validatePersistentWorldStateV23({ ...stored, completedSeasons })
    : isV7
    ? validatePersistentWorldStateV7({ ...stored, completedSeasons })
    : isV6
    ? validatePersistentWorldStateV6({ ...stored, completedSeasons })
    : validatePersistentWorldStateV5({ ...stored, completedSeasons });
}

export async function validateAnyPersistentWorldState(
  raw: unknown,
): Promise<AnyPersistentWorldState> {
  const version =
    typeof raw === "object" && raw !== null
      ? (raw as { worldStateVersion?: unknown }).worldStateVersion
      : undefined;
  if (version === PERSISTENT_WORLD_STATE_V23_VERSION) {
    return validatePersistentWorldStateV23(raw);
  }
  if (version === PERSISTENT_WORLD_STATE_V7_VERSION) {
    return validatePersistentWorldStateV7(raw);
  }
  if (version === PERSISTENT_WORLD_STATE_V6_VERSION) {
    return validatePersistentWorldStateV6(raw);
  }
  if (version === PERSISTENT_WORLD_STATE_V5_VERSION) {
    return validatePersistentWorldStateV5(raw);
  }
  if (version === PERSISTENT_WORLD_STATE_V4_VERSION) {
    return validatePersistentWorldStateV4(raw);
  }
  if (version === PERSISTENT_WORLD_STATE_V3_VERSION) {
    return validatePersistentWorldStateV3(raw);
  }
  if (version === PERSISTENT_WORLD_STATE_V2_VERSION) {
    return validatePersistentWorldStateV2(raw);
  }
  return validatePersistentWorldState(raw);
}

export function collectPersistentWorldCompletions(
  state: AnyPersistentWorldState,
): Map<string, T20SeasonMatchCompletion> {
  const byFixture = new Map<string, T20SeasonMatchCompletion>();
  for (const season of state.completedSeasons) {
    for (const completion of season.completedMatches) {
      byFixture.set(completion.fixtureId, completion);
    }
  }
  for (const completion of state.currentSeason.completedMatches) {
    byFixture.set(completion.fixtureId, completion);
  }
  return byFixture;
}

/**
 * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): a world state V7 holds only lifecycle archives V3
 * naming its own season's model (a V7 world never changes model), and no earlier world holds an archive V3. A world state
 * V23 is held to the same rule: a V7 career that became V23 kept its model.
 */
export function assertArchiveModelMatchesWorld(archive: AnyCareerMatchEventArchive, worldState: AnyPersistentWorldState): void {
  if (worldState.worldStateVersion === PERSISTENT_WORLD_STATE_V7_VERSION || worldState.worldStateVersion === PERSISTENT_WORLD_STATE_V23_VERSION) {
    assertPersistent(
      archive.archiveVersion === LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION &&
        archive.modelId === worldState.currentSeason.modelId &&
        archive.modelHash === worldState.currentSeason.modelHash,
      `MATCH_EVENT_ARCHIVE_MODEL_MISMATCH:${archive.fixtureId}`,
    );
  } else {
    assertPersistent(
      archive.archiveVersion !== LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
      `MATCH_EVENT_ARCHIVE_MODEL_NOT_ALLOWED:${archive.fixtureId}`,
    );
  }
}

/**
 * Stored-byte accounting for a world's match archives (docs/decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md).
 *
 * `MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES` limits the bytes the archives take in storage, as
 * docs/design/MATCH_ARCHIVE_STORAGE_V2.md intends, on every path: commit, load, export and import. A stored row
 * counts the UTF-8 length of its payload (base64 of gzip for `CAREER_MATCH_EVENTS_GZIP_V1`, canonical JSON for
 * the older uncompressed scope). An archive that is not yet stored (an export or an import file carries raw
 * JSON) counts the payload this build would store for it: base64 of gzip of its canonical JSON, the same
 * function `commit` uses. Each archive's raw size stays capped by `MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES`.
 */
export const PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED = "LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED" as const;

/** UTF-8 length of a stored archive payload (base64 is ASCII, canonical JSON may not be). */
export function storedArchivePayloadBytes(payload: string): number {
  return new TextEncoder().encode(payload).byteLength;
}

/** Throws `LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED` when a stored total is over the ceiling. */
export function assertPersistentWorldArchiveStoredTotal(storedBytes: number): void {
  if (storedBytes > MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES) {
    throw new Error(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
  }
}

/**
 * The stored total of a world's archive rows, either scope, checked against the ceiling. `commit` (before it writes)
 * and `loadMatchEventArchives` (before it decompresses anything) both use it, so they count the same bytes.
 */
export function assertStoredArchiveRowsWithinLimit(rows: Iterable<{ readonly payload: string }>): number {
  let storedBytes = 0;
  for (const row of rows) storedBytes += storedArchivePayloadBytes(row.payload);
  assertPersistentWorldArchiveStoredTotal(storedBytes);
  return storedBytes;
}

const STORED_ARCHIVE_PAYLOADS = new WeakMap<object, string>();

/**
 * The compressed payload this build stores for a validated archive (base64 of gzip of its canonical JSON). Cached
 * per validated archive object, so an import that validates the file and then commits compresses each archive once.
 */
export async function storedCareerMatchEventArchivePayload(archive: AnyCareerMatchEventArchive): Promise<string> {
  const cached = STORED_ARCHIVE_PAYLOADS.get(archive);
  if (cached !== undefined) return cached;
  const payload = await gzipToBase64(canonicalJson(archive));
  STORED_ARCHIVE_PAYLOADS.set(archive, payload);
  return payload;
}

/** `storedCareerMatchEventArchivePayload` when the caller already has the archive's canonical JSON. */
async function storedPayloadForCanonical(archive: AnyCareerMatchEventArchive, canonical: string): Promise<string> {
  const cached = STORED_ARCHIVE_PAYLOADS.get(archive);
  if (cached !== undefined) return cached;
  const payload = await gzipToBase64(canonical);
  STORED_ARCHIVE_PAYLOADS.set(archive, payload);
  return payload;
}

export async function validatePersistentWorldMatchEventArchiveSet(
  archivesRaw: readonly unknown[],
  worldStateRaw: unknown,
): Promise<{
  archives: AnyCareerMatchEventArchive[];
  /** Raw canonical JSON bytes of the set (reported, not limited as a total). */
  totalBytes: number;
  /** Stored bytes of the set, as this build would store it; limited by MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES. */
  storedBytes: number;
}> {
  const worldState = await validateAnyPersistentWorldState(worldStateRaw);
  const completionByFixture = collectPersistentWorldCompletions(worldState);
  const parsedList = await Promise.all(
    archivesRaw.map((item) => {
      const candidateFixtureId =
        typeof item === "object" &&
        item !== null &&
        typeof (item as { fixtureId?: unknown }).fixtureId === "string"
          ? (item as { fixtureId: string }).fixtureId
          : undefined;
      const completion = candidateFixtureId ? completionByFixture.get(candidateFixtureId) : undefined;
      return validateAnyCareerMatchEventArchive(item, completion);
    }),
  );
  const seenFixtures = new Set<string>();
  const archives: AnyCareerMatchEventArchive[] = [];
  let totalBytes = 0;
  let storedBytes = 0;
  for (const parsed of parsedList) {
    const completion = completionByFixture.get(parsed.fixtureId);
    assertPersistent(Boolean(completion), `MATCH_EVENT_ARCHIVE_UNKNOWN_FIXTURE:${parsed.fixtureId}`);
    assertArchiveModelMatchesWorld(parsed, worldState);
    assertPersistent(
      !seenFixtures.has(parsed.fixtureId),
      `MATCH_EVENT_ARCHIVE_DUPLICATE_FIXTURE:${parsed.fixtureId}`,
    );
    seenFixtures.add(parsed.fixtureId);
    totalBytes += careerMatchEventArchiveByteLength(parsed);
    storedBytes += storedArchivePayloadBytes(await storedCareerMatchEventArchivePayload(parsed));
    assertPersistentWorldArchiveStoredTotal(storedBytes);
    archives.push(parsed);
  }
  archives.sort(
    (a, b) =>
      a.seasonId.localeCompare(b.seasonId) ||
      a.fixtureOrdinal - b.fixtureOrdinal ||
      a.fixtureId.localeCompare(b.fixtureId),
  );
  return { archives, totalBytes, storedBytes };
}

/**
 * Export order of a world's match archives: season, fixture ordinal, fixture id (the order
 * `validatePersistentWorldMatchEventArchiveSet` and `loadMatchEventArchives` sort into).
 */
export function compareMatchEventArchiveExportOrder(
  a: { readonly seasonId: string; readonly fixtureOrdinal: number; readonly fixtureId: string },
  b: { readonly seasonId: string; readonly fixtureOrdinal: number; readonly fixtureId: string },
): number {
  return a.seasonId.localeCompare(b.seasonId) || a.fixtureOrdinal - b.fixtureOrdinal || a.fixtureId.localeCompare(b.fixtureId);
}

/**
 * One archive of a world's set, checked as `validatePersistentWorldMatchEventArchiveSet` checks each member, with its
 * canonical line and the payload this build stores for it.
 */
export type CheckedPersistentWorldMatchEventArchive = {
  archive: AnyCareerMatchEventArchive;
  /** UTF-8 of the archive's canonical JSON (one NDJSON line without its newline). */
  canonicalBytes: Uint8Array;
  /** The compressed payload commit stores (base64 of gzip of the canonical JSON). */
  storedPayload: string;
};

export type PersistentWorldMatchEventArchiveValidator = {
  /** Checks one archive; throws the same codes the set validator throws. */
  add(raw: unknown): Promise<CheckedPersistentWorldMatchEventArchive>;
  readonly count: number;
  /** Raw canonical JSON bytes so far (reported, not limited as a total). */
  readonly totalBytes: number;
  /** Stored bytes so far; limited by MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES after every archive. */
  readonly storedBytes: number;
};

/**
 * The checks of `validatePersistentWorldMatchEventArchiveSet`, one archive at a time
 * (docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md), so export and import never hold the whole set: the archive's own
 * validation against its fixture's completion, an unknown fixture, the world's model, a duplicate fixture, and the
 * stored-byte ceiling of ADR 042 on the running total. `worldState` must already be validated. The set validator also
 * sorts; a streaming caller keeps the order itself.
 */
export function createPersistentWorldMatchEventArchiveValidator(
  worldState: AnyPersistentWorldState,
): PersistentWorldMatchEventArchiveValidator {
  const completionByFixture = collectPersistentWorldCompletions(worldState);
  const seenFixtures = new Set<string>();
  const utf8 = new TextEncoder();
  let count = 0;
  let totalBytes = 0;
  let storedBytes = 0;
  return {
    async add(raw) {
      const candidateFixtureId =
        typeof raw === "object" && raw !== null && typeof (raw as { fixtureId?: unknown }).fixtureId === "string"
          ? (raw as { fixtureId: string }).fixtureId
          : undefined;
      const parsed = await validateAnyCareerMatchEventArchive(
        raw,
        candidateFixtureId ? completionByFixture.get(candidateFixtureId) : undefined,
      );
      assertPersistent(Boolean(completionByFixture.get(parsed.fixtureId)), `MATCH_EVENT_ARCHIVE_UNKNOWN_FIXTURE:${parsed.fixtureId}`);
      assertArchiveModelMatchesWorld(parsed, worldState);
      assertPersistent(!seenFixtures.has(parsed.fixtureId), `MATCH_EVENT_ARCHIVE_DUPLICATE_FIXTURE:${parsed.fixtureId}`);
      seenFixtures.add(parsed.fixtureId);
      const canonical = canonicalJson(parsed);
      const canonicalBytes = utf8.encode(canonical);
      totalBytes +=
        parsed.archiveVersion === "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V1" ? parsed.byteLength : canonicalBytes.byteLength;
      const storedPayload = await storedPayloadForCanonical(parsed, canonical);
      storedBytes += storedArchivePayloadBytes(storedPayload);
      assertPersistentWorldArchiveStoredTotal(storedBytes);
      count += 1;
      return { archive: parsed, canonicalBytes, storedPayload };
    },
    get count() {
      return count;
    },
    get totalBytes() {
      return totalBytes;
    },
    get storedBytes() {
      return storedBytes;
    },
  };
}

/** One imported archive reduced to what commit writes: its stored payload, row hash and sort key. */
export type PreparedCareerMatchEventArchive = {
  readonly fixtureId: string;
  readonly seasonId: string;
  readonly fixtureOrdinal: number;
  /** base64 of gzip of the canonical JSON, the CAREER_MATCH_EVENTS_GZIP_V1 payload. */
  readonly storedPayload: string;
  /** SHA-256 of the canonical JSON, the row's sha256. */
  readonly sha256: string;
  /** The lifecycle roster pack the archive names, if any. */
  readonly rosterPackSha256: string | null;
};

const PREPARED_ARCHIVE_SETS = new WeakSet<object>();

/**
 * An import's match archives, validated against one world state and kept only in their stored (compressed) form, so an
 * import holds at most the stored bytes the ceiling allows instead of every parsed archive
 * (docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md). Only this package creates one; commit refuses any other object and
 * any state other than the one it was validated against.
 */
export type PreparedCareerMatchEventArchives = {
  readonly stateSha256: string;
  readonly archives: readonly PreparedCareerMatchEventArchive[];
  readonly totalBytes: number;
  readonly storedBytes: number;
};

export function isPreparedCareerMatchEventArchives(value: unknown): value is PreparedCareerMatchEventArchives {
  return typeof value === "object" && value !== null && PREPARED_ARCHIVE_SETS.has(value);
}

export type PreparedCareerMatchEventArchiveCollector = {
  /** Validates one raw archive (as the set validator would) and keeps only its stored form. */
  add(raw: unknown): Promise<PreparedCareerMatchEventArchive>;
  /** The prepared set, in export order. */
  finish(): PreparedCareerMatchEventArchives;
};

export function createPreparedCareerMatchEventArchiveCollector(
  worldState: AnyPersistentWorldState,
): PreparedCareerMatchEventArchiveCollector {
  const validator = createPersistentWorldMatchEventArchiveValidator(worldState);
  const prepared: PreparedCareerMatchEventArchive[] = [];
  return {
    async add(raw) {
      const checked = await validator.add(raw);
      const { archive } = checked;
      const item: PreparedCareerMatchEventArchive = Object.freeze({
        fixtureId: archive.fixtureId,
        seasonId: archive.seasonId,
        fixtureOrdinal: archive.fixtureOrdinal,
        storedPayload: checked.storedPayload,
        sha256: await sha256Bytes(checked.canonicalBytes),
        rosterPackSha256: "rosterPackSha256" in archive ? archive.rosterPackSha256 : null,
      });
      prepared.push(item);
      return item;
    },
    finish() {
      const set: PreparedCareerMatchEventArchives = Object.freeze({
        stateSha256: worldState.stateSha256,
        archives: Object.freeze([...prepared].sort(compareMatchEventArchiveExportOrder)),
        totalBytes: validator.totalBytes,
        storedBytes: validator.storedBytes,
      });
      PREPARED_ARCHIVE_SETS.add(set);
      return set;
    },
  };
}

/**
 * A world's stored archive rows as validated archives, one at a time and in export order, with damaged rows skipped,
 * exactly as `loadMatchEventArchives(saveId, worldState)` would return them but without holding every parsed archive
 * (docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md). The caller reads the rows (stored payloads, bounded by the
 * ceiling) first; each is released once its archive has been handed on.
 *
 * Every archive the load accepts is bound to its fixture's completion (season, ordinal and fixture id equal), so the
 * export order is known from the completions before anything is decompressed. Rows with the same key keep their read
 * order, so the first good one wins a duplicate, as in the load.
 */
export async function* streamStoredMatchEventArchiveRows(
  rows: readonly StoredMatchEventArchiveRow[],
  worldState: AnyPersistentWorldState,
  onDamaged?: (fixtureId: string) => void,
): AsyncGenerator<AnyCareerMatchEventArchive> {
  const completionByFixture = collectPersistentWorldCompletions(worldState);
  const pending: Array<StoredMatchEventArchiveRow | undefined> = [...rows];
  // Drop the generator's own reference to the caller's list, so each row can be collected once it is handed on.
  rows = [];
  const order: Array<{ index: number; seasonId: string; fixtureOrdinal: number; fixtureId: string }> = [];
  for (let index = 0; index < pending.length; index += 1) {
    const row = pending[index]!;
    const completion = completionByFixture.get(row.key);
    if (!completion) {
      // The load reports such a row as damaged (UNKNOWN_FIXTURE) and leaves it out.
      onDamaged?.(row.key);
      pending[index] = undefined;
      continue;
    }
    order.push({ index, seasonId: completion.seasonId, fixtureOrdinal: completion.fixtureOrdinal, fixtureId: row.key });
  }
  order.sort((a, b) => compareMatchEventArchiveExportOrder(a, b) || a.index - b.index);
  const seenFixtures = new Set<string>();
  for (const { index } of order) {
    const row = pending[index]!;
    pending[index] = undefined;
    let parsed: AnyCareerMatchEventArchive;
    try {
      const text = await archiveRowText(row);
      if ((await seasonSha256Text(text)) !== row.sha256) throw new Error("ROW_HASH_MISMATCH");
      parsed = await validateAnyCareerMatchEventArchive(JSON.parse(text), completionByFixture.get(row.key));
      if (seenFixtures.has(parsed.fixtureId)) throw new Error(`DUPLICATE_FIXTURE:${parsed.fixtureId}`);
      assertArchiveModelMatchesWorld(parsed, worldState);
    } catch {
      onDamaged?.(row.key);
      continue;
    }
    seenFixtures.add(parsed.fixtureId);
    yield parsed;
  }
}

function persistentSummaryFor(input: PersistentWorldDurableCommit): PersistentWorldSaveSummary {
  return PersistentWorldSaveSummarySchema.parse({
    saveId: input.saveId,
    kind: input.kind,
    title: input.title,
    worldId: input.state.worldIdentity.worldId,
    careerId: input.state.careerId,
    controlledTeamId: input.state.controlledTeamId,
    currentSeasonNumber: input.state.currentSeasonNumber,
    currentCalendarYear: input.state.currentCalendarYear,
    completedSeasonCount: input.state.completedSeasons.length,
    seasonId: input.state.currentSeason.seasonId,
    currentDate: input.state.currentSeason.careerState.currentDate,
    revision: input.state.revision,
    completedFixtures: input.state.currentSeason.completedMatches.length,
    phase: input.state.currentSeason.phase,
    stateSha256: input.state.stateSha256,
    updatedAt: input.updatedAt,
  });
}

export async function recoverPersistentWorldCheckpoint(
  rows: readonly SeasonCheckpoint[],
  currentSerial: number,
  seasonRecordRows: readonly ProjectionRecord[] = [],
): Promise<{
  state: AnyPersistentWorldState;
  checkpoint: SeasonCheckpoint;
  recovered: boolean;
  corruptedGenerations: number[];
}> {
  const corruptedGenerations: number[] = [];
  for (const row of [...rows].sort((a, b) => b.checkpointSerial - a.checkpointSerial)) {
    if ((await seasonSha256Text(row.payload)) !== row.sha256) {
      corruptedGenerations.push(row.generation);
      continue;
    }
    try {
      const state = await decodePersistentWorldCheckpoint(row.payload, seasonRecordRows);
      return {
        state,
        checkpoint: row,
        recovered: row.checkpointSerial !== currentSerial,
        corruptedGenerations,
      };
    } catch {
      corruptedGenerations.push(row.generation);
    }
  }
  throw new Error("SEASON_SAVE_CORRUPT_NO_VALID_CHECKPOINT");
}

export async function inspectPersistentWorldCheckpoints(input: {
  saveId: string;
  title: string;
  currentSerial: number;
  currentGeneration: number;
  rows: readonly SeasonCheckpoint[];
  /** COMPLETED_SEASON_RECORD_V1 rows of the save, needed to read V5 checkpoints. */
  seasonRecordRows?: readonly ProjectionRecord[];
}): Promise<SeasonCheckpointInspection> {
  const corruptedGenerations: number[] = [];
  const validGenerations: SeasonCheckpointGenerationOption[] = [];
  for (const row of [...input.rows].sort((a, b) => b.checkpointSerial - a.checkpointSerial)) {
    if ((await seasonSha256Text(row.payload)) !== row.sha256) {
      corruptedGenerations.push(row.generation);
      continue;
    }
    try {
      const state = await decodePersistentWorldCheckpoint(row.payload, input.seasonRecordRows ?? []);
      validGenerations.push({
        generation: row.generation,
        checkpointSerial: row.checkpointSerial,
        revision: state.revision,
        completedFixtures: state.currentSeason.completedMatches.length,
        currentDate: state.currentSeason.careerState.currentDate,
        phase: state.currentSeason.phase,
        stateSha256: state.stateSha256,
        createdAt: row.createdAt,
      });
    } catch {
      corruptedGenerations.push(row.generation);
    }
  }
  return SeasonCheckpointInspectionSchema.parse({
    saveId: input.saveId,
    title: input.title,
    currentSerial: input.currentSerial,
    currentGeneration: input.currentGeneration,
    corruptedGenerations: corruptedGenerations.sort((a, b) => a - b),
    validGenerations,
  });
}

const PREPARED_COMPLETED_RECORDS = new WeakMap<object, { seasonId: string; payload: string; sha256: string }>();

/** The archive JSON of a stored row, decompressing rows from the compressed scope. */
async function archiveRowText(row: ProjectionRecord): Promise<string> {
  return row.scope === CAREER_MATCH_EVENTS_GZIP_SCOPE
    ? gunzipBase64ToText(row.payload, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES)
    : row.payload;
}

/** COMPLETED_SEASON_RECORD_V1 rows, read only for a V5 save, whose checkpoints store finished seasons by reference. */
function seasonRecordRowsFor(tx: IDBTransaction, saveId: string, schemaVersion: string): Promise<ProjectionRecord[]> {
  return persistentSchemaTier(schemaVersion) >= 5
    ? projectionRowsForScope(tx.objectStore("projections"), saveId, COMPLETED_SEASON_RECORD_SCOPE)
    : Promise.resolve([]);
}

export class IndexedDbPersistentWorldRepository {
  /** `commit` takes `preparedMatchEventArchives` (ADR 044). */
  readonly acceptsPreparedMatchEventArchives = true;
  private dbPromise: Promise<IDBDatabase> | null = null;
  /** saveId + seasonId to the sha256 of the completed-season row this instance last committed. */
  private readonly writtenCompletedRecords = new Map<string, string>();
  constructor(private readonly databaseName = DB_NAME) {}

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        const games = db.createObjectStore("games", { keyPath: "saveId" });
        games.createIndex("updatedAt", "updatedAt");
        games.createIndex("matchGameId", "matchGameId");
        const snapshots = db.createObjectStore("snapshots", { keyPath: ["saveId", "generation"] });
        snapshots.createIndex("saveId", "saveId");
        const events = db.createObjectStore("events", { keyPath: ["saveId", "sequence"] });
        events.createIndex("saveId", "saveId");
        const commands = db.createObjectStore("commands", { keyPath: ["saveId", "commandId"] });
        commands.createIndex("saveId", "saveId");
        db.createObjectStore("worldPacks", { keyPath: "hash" });
        db.createObjectStore("modelPacks", { keyPath: "hash" });
        db.createObjectStore("rulePacks", { keyPath: "hash" });
        db.createObjectStore("projections", { keyPath: ["saveId", "scope", "key"] });
        db.createObjectStore("settings", { keyPath: "key" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Unable to open IndexedDB"));
      request.onblocked = () => reject(new Error("IndexedDB upgrade blocked by another tab"));
    });
    return this.dbPromise;
  }

  async recordTypeOf(saveId: string): Promise<string | null> {
    const db = await this.open();
    const tx = db.transaction("games", "readonly");
    const row = (await req(tx.objectStore("games").get(saveId))) as
      | { recordType?: unknown }
      | undefined;
    await txDone(tx);
    return typeof row?.recordType === "string" ? row.recordType : null;
  }

  async acquireLease(saveId: string, ownerId: string, now: number): Promise<boolean> {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    const key = leaseKey(saveId);
    const current = (await req(store.get(key))) as LeaseRecord | undefined;
    if (current && current.ownerId !== ownerId && current.expiresAt > now) {
      const done = txDone(tx);
      tx.abort();
      try {
        await done;
      } catch {
        /* expected */
      }
      return false;
    }
    store.put({
      key,
      saveId,
      ownerId,
      expiresAt: now + SEASON_WRITER_LEASE_MS,
    } satisfies LeaseRecord);
    await txDone(tx);
    return true;
  }

  async releaseLease(saveId: string, ownerId: string): Promise<void> {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    const key = leaseKey(saveId);
    const current = (await req(store.get(key))) as LeaseRecord | undefined;
    if (current?.ownerId === ownerId) store.delete(key);
    await txDone(tx);
  }

  async activeSaveId(): Promise<string | null> {
    const db = await this.open();
    const tx = db.transaction("settings", "readonly");
    const row = (await req(tx.objectStore("settings").get(activeKey()))) as
      | SettingRecord
      | undefined;
    await txDone(tx);
    return typeof row?.value === "string" ? row.value : null;
  }

  async clearActiveSaveId(saveId: string): Promise<void> {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    const row = (await req(store.get(activeKey()))) as SettingRecord | undefined;
    if (row?.value === saveId) store.delete(activeKey());
    await txDone(tx);
  }

  async list(): Promise<PersistentWorldSaveSummary[]> {
    const db = await this.open();
    const tx = db.transaction("games", "readonly");
    const rows = (await req(tx.objectStore("games").getAll())) as Array<Record<string, unknown>>;
    await txDone(tx);
    return readableSummaries(rows
      .filter((row) => row.recordType === PERSISTENT_WORLD_RECORD_TYPE)
      .map((row) =>
        PersistentWorldSaveSummarySchema.safeParse({
          saveId: row.saveId,
          kind: row.kind,
          title: row.title,
          worldId: row.worldId,
          careerId: row.careerId,
          controlledTeamId: row.controlledTeamId,
          currentSeasonNumber: row.currentSeasonNumber,
          currentCalendarYear: row.currentCalendarYear,
          completedSeasonCount: row.completedSeasonCount,
          seasonId: row.seasonId,
          currentDate: row.currentDate,
          revision: row.revision,
          completedFixtures: row.completedFixtures,
          phase: row.phase,
          stateSha256: row.stateSha256,
          updatedAt: row.updatedAt,
        }),
      ));
  }

  async commit(
    input: PersistentWorldDurableCommit,
  ): Promise<{ summary: PersistentWorldSaveSummary; idempotentReplay: boolean }> {
    const state = await validateAnyPersistentWorldState(input.state);
    const isStateV2 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V2_VERSION;
    const isStateV4 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V4_VERSION;
    const isStateV3 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V3_VERSION;
    const isStateV5 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V5_VERSION;
    const isStateV6 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V6_VERSION;
    const isStateV7 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V7_VERSION;
    const isStateV23 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V23_VERSION;
    /** Lifecycle V2 (two embedded roster packs): world states V4 to V7 and V23. */
    const boundedPacks = isStateV4 || isStateV5 || isStateV6 || isStateV7 || isStateV23;
    const stateTier: ReturnType<typeof persistentSchemaTier> =
      isStateV23 ? 9 : isStateV7 ? 7 : isStateV6 ? 6 : isStateV5 ? 5 : isStateV4 ? 4 : isStateV3 ? 3 : isStateV2 ? 2 : 1;
    const command = input.command ? SeasonDurableCommandSchema.parse(input.command) : null;
    assertPersistent(
      input.updatedAt.length > 0 && !Number.isNaN(Date.parse(input.updatedAt)),
      "UPDATED_AT_INVALID",
    );
    // A V5 checkpoint stores finished seasons as references; their records are the rows written below.
    const payload = state.worldStateVersion === PERSISTENT_WORLD_STATE_V23_VERSION
      ? canonicalJson(persistentWorldStateV23StoredForm(state))
      : state.worldStateVersion === PERSISTENT_WORLD_STATE_V7_VERSION
      ? canonicalJson(persistentWorldStateV7StoredForm(state))
      : state.worldStateVersion === PERSISTENT_WORLD_STATE_V6_VERSION
      ? canonicalJson(persistentWorldStateV6StoredForm(state))
      : state.worldStateVersion === PERSISTENT_WORLD_STATE_V5_VERSION
        ? canonicalJson(persistentWorldStateV5StoredForm(state))
        : canonicalJson(state);
    const snapshotHash = await seasonSha256Text(payload);
    const activeProjectionPayload = canonicalJson(state.currentSeason.projection);
    const activeProjectionHash = await seasonSha256Text(activeProjectionPayload);
    const careerProjectionPayload = canonicalJson(state.careerProjection);
    const careerProjectionHash = await seasonSha256Text(careerProjectionPayload);
    const worldCopy = input.worldCopy ? await validateStoredWorldCopy(input.worldCopy) : null;
    const worldCopyPayload = worldCopy ? canonicalJson(worldCopy) : null;
    const suppliedCopyHash = worldCopyPayload ? await seasonSha256Text(worldCopyPayload) : null;

    // Sealed seasons are carried forward as the same objects, so their serialisation is cached by identity
    // instead of being recomputed on every commit (audit M1).
    const preparedCompletedRecords = await Promise.all(
      state.completedSeasons.map(async (record) => {
        const cached = PREPARED_COMPLETED_RECORDS.get(record as object);
        if (cached) return cached;
        const recordPayload = canonicalJson(record);
        const prepared = {
          seasonId: record.seasonId,
          payload: recordPayload,
          sha256: await seasonSha256Text(recordPayload),
        };
        PREPARED_COMPLETED_RECORDS.set(record as object, prepared);
        return prepared;
      }),
    );

    const candidateRosterPacks: StagedRosterPack[] = [];
    if (input.seasonRosterPacks?.length) {
      for (const pack of input.seasonRosterPacks) {
        candidateRosterPacks.push(StagedRosterPackSchema.parse(pack));
      }
    }
    // World state V4 embeds only the last two seasons' packs; the stored rows are the full history.
    // A new save (first commit, including a copied or imported world) stores the embedded ones too.
    if (boundedPacks && input.expectedRevision === null) {
      for (const pack of state.lifecycle.historicalRosterPacks) {
        candidateRosterPacks.push(StagedRosterPackSchema.parse(pack));
      }
    }
    let preparedActivePack: { hash: string; payload: string } | null = null;
    if ((isStateV2 || isStateV3 || boundedPacks) && state.lifecycle.activeRosterPack) {
      const parsedActivePack = StagedRosterPackSchema.parse(state.lifecycle.activeRosterPack);
      candidateRosterPacks.push(parsedActivePack);
      const activePackPayload = canonicalJson(parsedActivePack);
      preparedActivePack = {
        hash: await seasonSha256Text(activePackPayload),
        payload: activePackPayload,
      };
    }
    const preparedRosterPacks = new Map<string, { hash: string; payload: string }>();
    for (const pack of candidateRosterPacks) {
      const packPayload = canonicalJson(pack);
      const packHash = await seasonSha256Text(packPayload);
      preparedRosterPacks.set(packHash, { hash: packHash, payload: packPayload });
    }

    const preparedArchives: Array<{
      fixtureId: string;
      /** Compressed form written to CAREER_MATCH_EVENTS_GZIP_V1; prepared before the transaction opens. */
      storedPayload: string;
      sha256: string;
    }> = [];
    if (input.preparedMatchEventArchives) {
      // An import validated these against this exact state and kept only their stored form (ADR 044).
      const prepared = input.preparedMatchEventArchives;
      assertPersistent(!input.matchEventArchives?.length, "MATCH_EVENT_ARCHIVES_SUPPLIED_TWICE");
      assertPersistent(
        isPreparedCareerMatchEventArchives(prepared) && prepared.stateSha256 === state.stateSha256,
        "PREPARED_MATCH_EVENT_ARCHIVES_STATE_MISMATCH",
      );
      const completionByFixture = collectPersistentWorldCompletions(state);
      const seenFixtures = new Set<string>();
      for (const item of prepared.archives) {
        assertPersistent(completionByFixture.has(item.fixtureId), `MATCH_EVENT_ARCHIVE_UNKNOWN_FIXTURE:${item.fixtureId}`);
        assertPersistent(!seenFixtures.has(item.fixtureId), `MATCH_EVENT_ARCHIVE_DUPLICATE_FIXTURE:${item.fixtureId}`);
        seenFixtures.add(item.fixtureId);
        preparedArchives.push({ fixtureId: item.fixtureId, storedPayload: item.storedPayload, sha256: item.sha256 });
      }
    } else if (input.matchEventArchives?.length) {
      const validatedSet = await validatePersistentWorldMatchEventArchiveSet(
        input.matchEventArchives,
        state,
      );
      for (const archive of validatedSet.archives) {
        const archivePayload = canonicalJson(archive);
        preparedArchives.push({
          fixtureId: archive.fixtureId,
          storedPayload: await storedCareerMatchEventArchivePayload(archive),
          sha256: await seasonSha256Text(archivePayload),
        });
      }
    }

    const db = await this.open();
    const tx = db.transaction(
      ["games", "snapshots", "commands", "settings", "projections", "worldPacks"],
      "readwrite",
    );
    const games = tx.objectStore("games");
    const snapshots = tx.objectStore("snapshots");
    const commands = tx.objectStore("commands");
    const settings = tx.objectStore("settings");
    const projections = tx.objectStore("projections");

    const abortWith = async (code: string): Promise<never> => {
      const done = txDone(tx);
      tx.abort();
      try {
        await done;
      } catch {
        /* expected abort */
      }
      throw new Error(code);
    };

    const existing = (await req(games.get(input.saveId))) as
      | PersistentWorldGameRecord
      | undefined;
    if (existing && existing.recordType !== PERSISTENT_WORLD_RECORD_TYPE) {
      return abortWith("SEASON_SAVE_ID_CONFLICT");
    }
    if (existing && !ALLOWED_PERSISTENT_WORLD_SCHEMAS.includes(existing.schemaVersion)) {
      return abortWith("SEASON_SAVE_SCHEMA_UNSUPPORTED");
    }
    if (existing && stateTier < persistentSchemaTier(existing.schemaVersion)) {
      return abortWith("SEASON_SAVE_SCHEMA_DOWNGRADE_FORBIDDEN");
    }
    if (existing && suppliedCopyHash && suppliedCopyHash !== existing.worldCopySha256) {
      return abortWith("SEASON_WORLD_COPY_IMMUTABLE");
    }
    if (existing && isPresentationPersistentSchema(existing.schemaVersion) && !existing.worldCopySha256) {
      return abortWith("SEASON_WORLD_COPY_MISSING");
    }
    if (existing && isPresentationPersistentSchema(existing.schemaVersion) && !suppliedCopyHash) {
      return abortWith("SEASON_WORLD_COPY_REQUIRED");
    }
    if (existing && !isPresentationPersistentSchema(existing.schemaVersion) && existing.worldCopySha256) {
      return abortWith("SEASON_WORLD_COPY_VERSION_MISMATCH");
    }

    const copyNow = input.copySource?.now() ?? input.now;
    const lease = (await req(settings.get(leaseKey(input.saveId)))) as LeaseRecord | undefined;
    if (!lease || lease.ownerId !== input.ownerId || lease.expiresAt <= copyNow) {
      return abortWith("SEASON_SAVE_READ_ONLY");
    }

    if (command) {
      const prior = (await req(commands.get([input.saveId, command.commandId]))) as
        | CommandRecord
        | undefined;
      if (prior) {
        if (prior.requestCanonical !== command.requestCanonical) {
          return abortWith("SEASON_SAVE_DUPLICATE_COMMAND_CONFLICT");
        }
        if (input.idempotentCommandReplay && existing) {
          await txDone(tx);
          return {
            summary: PersistentWorldSaveSummarySchema.parse({
              saveId: existing.saveId,
              kind: existing.kind,
              title: existing.title,
              worldId: existing.worldId,
              careerId: existing.careerId,
              controlledTeamId: existing.controlledTeamId,
              currentSeasonNumber: existing.currentSeasonNumber,
              currentCalendarYear: existing.currentCalendarYear,
              completedSeasonCount: existing.completedSeasonCount,
              seasonId: existing.seasonId,
              currentDate: existing.currentDate,
              revision: existing.revision,
              completedFixtures: existing.completedFixtures,
              phase: existing.phase,
              stateSha256: existing.stateSha256,
              updatedAt: existing.updatedAt,
            }),
            idempotentReplay: true,
          };
        }
        return abortWith("SEASON_SAVE_DUPLICATE_COMMAND_ALREADY_COMMITTED");
      }
      assertPersistent(command.committedRevision === state.revision, "COMMAND_REVISION_MISMATCH");
    }

    if (input.copySource) {
      const source = (await req(games.get(input.copySource.saveId))) as
        | SourceSeasonGameRecord
        | undefined;
      const sourceLease = (await req(settings.get(leaseKey(input.copySource.saveId)))) as
        | LeaseRecord
        | undefined;
      const allowedSchemas: readonly string[] =
        input.copySource.sourceRecordType === SEASON_RECORD_TYPE
          ? [SEASON_SAVE_SCHEMA_VERSION, SEASON_PRESENTATION_SAVE_SCHEMA_VERSION]
          : ALLOWED_PERSISTENT_WORLD_SCHEMAS;
      if (
        existing ||
        input.copySource.saveId === input.saveId ||
        !source ||
        source.recordType !== input.copySource.sourceRecordType ||
        !allowedSchemas.includes(source.schemaVersion) ||
        source.revision !== input.copySource.revision ||
        source.stateSha256 !== input.copySource.stateSha256 ||
        (source.worldCopySha256 ?? null) !== suppliedCopyHash ||
        !sourceLease ||
        sourceLease.ownerId !== input.ownerId ||
        sourceLease.expiresAt <= copyNow
      ) {
        return abortWith("SEASON_COPY_SOURCE_CHANGED_OR_LOCKED");
      }
      if (
        input.copySource.sourceRecordType === PERSISTENT_WORLD_RECORD_TYPE &&
        !input.copySource.isUpgrade &&
        state.stateSha256 !== input.copySource.stateSha256
      ) {
        return abortWith("SEASON_COPY_SOURCE_CHANGED_OR_LOCKED");
      }
      if (
        input.copySource.sourceRecordType === SEASON_RECORD_TYPE &&
        (state.worldIdentity.originKind !== "COPIED_FROM_SINGLE_SEASON_V1" ||
          state.worldIdentity.sourceSingleSeasonSaveId !== input.copySource.saveId ||
          state.worldIdentity.sourceSingleSeasonFinalStateSha256 !== input.copySource.stateSha256 ||
          state.completedSeasons[0]?.finalSeasonStateSha256 !== input.copySource.stateSha256)
      ) {
        return abortWith("SEASON_COPY_SOURCE_CHANGED_OR_LOCKED");
      }
    }

    const durableRevision = existing?.revision ?? 0;
    // A career that is gone (abandoned in another tab) has no revision, not revision 0: a late write never brings it back.
    if (input.expectedRevision !== null && (!existing || durableRevision !== input.expectedRevision)) {
      return abortWith(`SEASON_SAVE_STALE_REVISION:${input.expectedRevision}:${durableRevision}`);
    }

    const serial = (existing?.checkpointSerial ?? -1) + 1;
    const generation = serial % 3;
    snapshots.put({
      saveId: input.saveId,
      generation,
      checkpointSerial: serial,
      revision: state.revision,
      payload,
      sha256: snapshotHash,
      createdAt: input.updatedAt,
    } satisfies SeasonCheckpoint);
    if (command) commands.put({ saveId: input.saveId, ...command } satisfies CommandRecord);

    projections.put({
      saveId: input.saveId,
      scope: "T20_SEASON",
      key: state.currentSeason.seasonId,
      payload: activeProjectionPayload,
      sha256: activeProjectionHash,
    } satisfies ProjectionRecord);
    projections.put({
      saveId: input.saveId,
      scope: PERSISTENT_CAREER_PROJECTION_SCOPE,
      key: state.worldIdentity.worldId,
      payload: careerProjectionPayload,
      sha256: careerProjectionHash,
    } satisfies ProjectionRecord);
    const pendingCompletedWrites: Array<[string, string]> = [];
    for (const rec of preparedCompletedRecords) {
      // An unchanged sealed season already written by this repository need not be written again.
      const writtenKey = `${input.saveId}\u0000${rec.seasonId}`;
      if (this.writtenCompletedRecords.get(writtenKey) === rec.sha256) continue;
      pendingCompletedWrites.push([writtenKey, rec.sha256]);
      projections.put({
        saveId: input.saveId,
        scope: COMPLETED_SEASON_RECORD_SCOPE,
        key: rec.seasonId,
        payload: rec.payload,
        sha256: rec.sha256,
      } satisfies ProjectionRecord);
    }

    if (input.copySource || preparedArchives.length > 0 || preparedRosterPacks.size > 0) {
      // Only the rows the loops below use; reading the whole store grew with every career on the device.
      const eventScopes = [CAREER_MATCH_EVENTS_SCOPE, CAREER_MATCH_EVENTS_GZIP_SCOPE] as const;
      const sourceRows = async (scope: string) =>
        input.copySource ? projectionRowsForScope(projections, input.copySource.saveId, scope) : [];
      const sourcePacks = await sourceRows(PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE);
      const sourceEvents = [...(await sourceRows(eventScopes[0])), ...(await sourceRows(eventScopes[1]))];
      const sourceDerived = [
        ...(await sourceRows(CAREER_AWARDS_LEDGER_SCOPE)),
        ...(await sourceRows(CAREER_MATCH_DIGEST_SCOPE)),
      ];
      const targetEvents =
        input.copySource || preparedArchives.length > 0
          ? [
              ...(await projectionRowsForScope(projections, input.saveId, eventScopes[0])),
              ...(await projectionRowsForScope(projections, input.saveId, eventScopes[1])),
            ]
          : [];
      for (const row of sourcePacks) projections.put({ ...row, saveId: input.saveId });
      for (const packItem of preparedRosterPacks.values()) {
        projections.put({
          saveId: input.saveId,
          scope: PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE,
          key: packItem.hash,
          payload: packItem.payload,
          sha256: packItem.hash,
        } satisfies ProjectionRecord);
      }
      if (input.copySource || preparedArchives.length > 0) {
        // One row per fixture, whichever scope holds it; new archives are stored compressed.
        const mergedByFixture = new Map<string, ProjectionRecord>();
        for (const row of sourceEvents) mergedByFixture.set(row.key, { ...row, saveId: input.saveId });
        for (const row of targetEvents) mergedByFixture.set(row.key, row);
        for (const item of preparedArchives) {
          mergedByFixture.set(item.fixtureId, {
            saveId: input.saveId,
            scope: CAREER_MATCH_EVENTS_GZIP_SCOPE,
            key: item.fixtureId,
            payload: item.storedPayload,
            sha256: item.sha256,
          });
        }
        try {
          assertStoredArchiveRowsWithinLimit(mergedByFixture.values());
        } catch {
          return abortWith(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
        }
        // A fixture moving to the compressed scope must not keep a stale uncompressed row.
        for (const row of targetEvents) {
          if (mergedByFixture.get(row.key)?.scope !== row.scope) projections.delete([row.saveId, row.scope, row.key]);
        }
        for (const row of mergedByFixture.values()) projections.put(row);
      }
      for (const row of sourceDerived) projections.put({ ...row, saveId: input.saveId });
    }

    const summary = persistentSummaryFor({ ...input, state });
    const copyHash = existing?.worldCopySha256 ?? suppliedCopyHash;
    if (worldCopyPayload && suppliedCopyHash) {
      const packs = tx.objectStore("worldPacks");
      const previous = (await req(packs.get(suppliedCopyHash))) as
        | { hash: string; payload: string }
        | undefined;
      if (!previous && existing) return abortWith("SEASON_WORLD_COPY_MISSING");
      if (previous && previous.payload !== worldCopyPayload) {
        return abortWith("SEASON_WORLD_COPY_CONFLICT");
      }
      if (!previous) packs.add({ hash: suppliedCopyHash, payload: worldCopyPayload });
    }

    if (preparedActivePack) {
      const packs = tx.objectStore("worldPacks");
      const existingPack = (await req(packs.get(preparedActivePack.hash))) as
        | { hash: string; payload: string }
        | undefined;
      if (!existingPack) {
        packs.add({ hash: preparedActivePack.hash, payload: preparedActivePack.payload });
      }
    }

    const nextSchemaVersion: PersistentWorldSchemaVersion = isStateV23
      ? copyHash
        ? PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION
        : PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION
      : isStateV7
      ? copyHash
        ? PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION
        : PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION
      : isStateV6
      ? copyHash
        ? PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION
        : PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION
      : isStateV5
      ? copyHash
        ? PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION
        : PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION
      : isStateV4
      ? copyHash
        ? PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION
        : PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION
      : isStateV3
      ? copyHash
        ? PERSISTENT_WORLD_PRESENTATION_SAVE_V3_SCHEMA_VERSION
        : PERSISTENT_WORLD_SAVE_V3_SCHEMA_VERSION
      : isStateV2
        ? copyHash
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION
        : copyHash
          ? PERSISTENT_WORLD_PRESENTATION_SAVE_SCHEMA_VERSION
          : PERSISTENT_WORLD_SAVE_SCHEMA_VERSION;

    games.put({
      ...summary,
      recordType: PERSISTENT_WORLD_RECORD_TYPE,
      schemaVersion: nextSchemaVersion,
      ...(copyHash ? { worldCopySha256: copyHash } : {}),
      checkpointSerial: serial,
      checkpointGeneration: generation,
    } satisfies PersistentWorldGameRecord);

    if (input.setActive !== false) {
      settings.put({ key: activeKey(), value: input.saveId } satisfies SettingRecord);
    }
    settings.put({ ...lease, expiresAt: input.now + SEASON_WRITER_LEASE_MS } satisfies LeaseRecord);
    if (input.testAbortAfterWrites) {
      return abortWith("SEASON_SAVE_INJECTED_ABORT");
    }
    await txDone(tx);
    // Only after the transaction has committed.
    for (const [key, sha256] of pendingCompletedWrites) this.writtenCompletedRecords.set(key, sha256);
    return { summary, idempotentReplay: false };
  }

  async load(saveId: string): Promise<PersistentWorldLoadResult | null> {
    const db = await this.open();
    const tx = db.transaction(["games", "snapshots", "worldPacks", "projections"], "readonly");
    const game = (await req(tx.objectStore("games").get(saveId))) as
      | PersistentWorldGameRecord
      | undefined;
    if (!game) {
      await txDone(tx);
      return null;
    }
    if (
      game.recordType !== PERSISTENT_WORLD_RECORD_TYPE ||
      !ALLOWED_PERSISTENT_WORLD_SCHEMAS.includes(game.schemaVersion)
    ) {
      await txDone(tx);
      throw new Error("SEASON_SAVE_SCHEMA_UNSUPPORTED");
    }
    const expectsCopy = isPresentationPersistentSchema(game.schemaVersion);
    if (!expectsCopy && game.worldCopySha256) {
      await txDone(tx);
      throw new Error("SEASON_WORLD_COPY_VERSION_MISMATCH");
    }
    const rows = (await req(
      tx.objectStore("snapshots").index("saveId").getAll(saveId),
    )) as SeasonCheckpoint[];
    const seasonRecordRows = await seasonRecordRowsFor(tx, saveId, game.schemaVersion);
    const worldRow =
      expectsCopy && game.worldCopySha256
        ? ((await req(tx.objectStore("worldPacks").get(game.worldCopySha256))) as
            | { hash: string; payload: string }
            | undefined)
        : undefined;
    await txDone(tx);

    let worldCopy: NewGameWorldCopy | null = null;
    if (expectsCopy) {
      if (
        !worldRow ||
        !game.worldCopySha256 ||
        (await seasonSha256Text(worldRow.payload)) !== game.worldCopySha256
      ) {
        throw new Error("SEASON_WORLD_COPY_MISSING_OR_DAMAGED");
      }
      worldCopy = await validateStoredWorldCopy(JSON.parse(worldRow.payload));
    }

    const recoveredCheckpoint = await recoverPersistentWorldCheckpoint(rows, game.checkpointSerial, seasonRecordRows);
    const { state, checkpoint, recovered, corruptedGenerations } = recoveredCheckpoint;
    const summary = PersistentWorldSaveSummarySchema.parse({
      saveId: game.saveId,
      kind: game.kind,
      title: game.title,
      worldId: state.worldIdentity.worldId,
      careerId: state.careerId,
      controlledTeamId: state.controlledTeamId,
      currentSeasonNumber: state.currentSeasonNumber,
      currentCalendarYear: state.currentCalendarYear,
      completedSeasonCount: state.completedSeasons.length,
      seasonId: state.currentSeason.seasonId,
      currentDate: state.currentSeason.careerState.currentDate,
      revision: state.revision,
      completedFixtures: state.currentSeason.completedMatches.length,
      phase: state.currentSeason.phase,
      stateSha256: state.stateSha256,
      updatedAt: recovered ? checkpoint.createdAt : game.updatedAt,
    });
    return {
      summary,
      state,
      recovered,
      recoveredFromGeneration: recovered ? checkpoint.generation : null,
      corruptedGenerations,
      worldCopy,
    };
  }

  async inspectCheckpoints(saveId: string): Promise<SeasonCheckpointInspection> {
    const db = await this.open();
    const tx = db.transaction(["games", "snapshots", "projections"], "readonly");
    const game = (await req(tx.objectStore("games").get(saveId))) as
      | PersistentWorldGameRecord
      | undefined;
    if (!game || game.recordType !== PERSISTENT_WORLD_RECORD_TYPE) {
      await txDone(tx);
      throw new Error("SEASON_SAVE_NOT_FOUND");
    }
    const rows = (await req(
      tx.objectStore("snapshots").index("saveId").getAll(saveId),
    )) as SeasonCheckpoint[];
    const seasonRecordRows = await seasonRecordRowsFor(tx, saveId, game.schemaVersion);
    await txDone(tx);
    return inspectPersistentWorldCheckpoints({
      saveId,
      title: game.title,
      currentSerial: game.checkpointSerial,
      currentGeneration: game.checkpointGeneration,
      rows,
      seasonRecordRows,
    });
  }

  async loadGeneration(saveId: string, generation: number): Promise<PersistentWorldLoadResult> {
    const db = await this.open();
    const tx = db.transaction(["games", "snapshots", "worldPacks", "projections"], "readonly");
    const game = (await req(tx.objectStore("games").get(saveId))) as
      | PersistentWorldGameRecord
      | undefined;
    if (!game || game.recordType !== PERSISTENT_WORLD_RECORD_TYPE) {
      await txDone(tx);
      throw new Error("SEASON_SAVE_NOT_FOUND");
    }
    const expectsCopy = isPresentationPersistentSchema(game.schemaVersion);
    const row = (await req(
      tx.objectStore("snapshots").get([saveId, generation]),
    )) as SeasonCheckpoint | undefined;
    const seasonRecordRows = await seasonRecordRowsFor(tx, saveId, game.schemaVersion);
    const worldRow =
      expectsCopy && game.worldCopySha256
        ? ((await req(tx.objectStore("worldPacks").get(game.worldCopySha256))) as
            | { hash: string; payload: string }
            | undefined)
        : undefined;
    await txDone(tx);
    if (!row) throw new Error("SEASON_CHECKPOINT_NOT_FOUND");
    let worldCopy: NewGameWorldCopy | null = null;
    if (expectsCopy) {
      if (
        !worldRow ||
        !game.worldCopySha256 ||
        (await seasonSha256Text(worldRow.payload)) !== game.worldCopySha256
      ) {
        throw new Error("SEASON_WORLD_COPY_MISSING_OR_DAMAGED");
      }
      worldCopy = await validateStoredWorldCopy(JSON.parse(worldRow.payload));
    }
    const recoveredCheckpoint = await recoverPersistentWorldCheckpoint([row], row.checkpointSerial, seasonRecordRows);
    const { state, checkpoint } = recoveredCheckpoint;
    const summary = PersistentWorldSaveSummarySchema.parse({
      saveId: game.saveId,
      kind: game.kind,
      title: game.title,
      worldId: state.worldIdentity.worldId,
      careerId: state.careerId,
      controlledTeamId: state.controlledTeamId,
      currentSeasonNumber: state.currentSeasonNumber,
      currentCalendarYear: state.currentCalendarYear,
      completedSeasonCount: state.completedSeasons.length,
      seasonId: state.currentSeason.seasonId,
      currentDate: state.currentSeason.careerState.currentDate,
      revision: state.revision,
      completedFixtures: state.currentSeason.completedMatches.length,
      phase: state.currentSeason.phase,
      stateSha256: state.stateSha256,
      updatedAt: checkpoint.createdAt,
    });
    return {
      summary,
      state,
      recovered: checkpoint.checkpointSerial !== game.checkpointSerial,
      recoveredFromGeneration: generation,
      corruptedGenerations: [],
      worldCopy,
    };
  }

  async loadLifecycleRosterPacks(
    saveId: string,
  ): Promise<Map<string, StagedRosterPack>> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const allRows = await projectionRowsForScope(tx.objectStore("projections"), saveId, PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE);
    await txDone(tx);
    const result = new Map<string, StagedRosterPack>();
    for (const row of allRows) {
      if (row.saveId !== saveId || row.scope !== PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE) continue;
      if ((await seasonSha256Text(row.payload)) !== row.sha256 || row.sha256 !== row.key) {
        throw new Error(`LIFECYCLE_ROSTER_PACK_DAMAGED:${row.key}`);
      }
      result.set(row.key, StagedRosterPackSchema.parse(JSON.parse(row.payload)));
    }
    return result;
  }

  async loadAwardsLedger(saveId: string): Promise<CareerAwardsLedger | null> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const row = (await req(
      tx.objectStore("projections").get([saveId, CAREER_AWARDS_LEDGER_SCOPE, "ledger"]),
    )) as ProjectionRecord | undefined;
    await txDone(tx);
    if (!row) return null;
    if ((await seasonSha256Text(row.payload)) !== row.sha256) {
      throw new Error("CAREER_AWARDS_LEDGER_DAMAGED");
    }
    return CareerAwardsLedgerSchema.parse(JSON.parse(row.payload));
  }

  async saveAwardsLedger(
    saveId: string,
    ledgerRaw: CareerAwardsLedger,
  ): Promise<CareerAwardsLedger> {
    const ledger = CareerAwardsLedgerSchema.parse(ledgerRaw);
    const payload = canonicalJson(ledger);
    const sha256 = await seasonSha256Text(payload);
    const db = await this.open();
    const tx = db.transaction(["games", "projections"], "readwrite");
    // Nothing is written for a career that is gone.
    if ((await req(tx.objectStore("games").getKey(saveId))) !== undefined) {
      tx.objectStore("projections").put({
        saveId,
        scope: CAREER_AWARDS_LEDGER_SCOPE,
        key: "ledger",
        payload,
        sha256,
      } satisfies ProjectionRecord);
    }
    await txDone(tx);
    return ledger;
  }

  /**
   * One fixture's archive, read by key; replaying one match no longer loads every season's archives.
   * Returns `damaged: true` when the row exists but fails its hash or validation.
   */
  async loadMatchEventArchive(
    saveId: string,
    fixtureId: string,
    worldState?: AnyPersistentWorldState,
  ): Promise<{ archive: AnyCareerMatchEventArchive | null; damaged: boolean }> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const store = tx.objectStore("projections");
    const row =
      ((await req(store.get([saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE, fixtureId]))) as ProjectionRecord | undefined) ??
      ((await req(store.get([saveId, CAREER_MATCH_EVENTS_SCOPE, fixtureId]))) as ProjectionRecord | undefined);
    await txDone(tx);
    if (!row) return { archive: null, damaged: false };
    try {
      const text = await archiveRowText(row);
      if ((await seasonSha256Text(text)) !== row.sha256) return { archive: null, damaged: true };
      const completion = worldState ? collectPersistentWorldCompletions(worldState).get(fixtureId) : undefined;
      if (worldState && !completion) throw new Error(`UNKNOWN_FIXTURE:${fixtureId}`);
      const archive = await validateAnyCareerMatchEventArchive(JSON.parse(text), completion);
      if (archive.fixtureId !== fixtureId) throw new Error("FIXTURE_KEY_MISMATCH");
      if (worldState) assertArchiveModelMatchesWorld(archive, worldState);
      return { archive, damaged: false };
    } catch {
      return { archive: null, damaged: true };
    }
  }

  /** Stored per-match digests (docs/design/MATCH_ARCHIVE_STORAGE_V2.md); rows failing hash or schema are skipped. */
  async loadMatchDigests(saveId: string): Promise<Map<string, CareerMatchDigest>> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = await projectionRowsForScope(tx.objectStore("projections"), saveId, CAREER_MATCH_DIGEST_SCOPE);
    await txDone(tx);
    const digests = new Map<string, CareerMatchDigest>();
    for (const row of rows) {
      if ((await seasonSha256Text(row.payload)) !== row.sha256) continue;
      try {
        const digest = CareerMatchDigestSchema.parse(JSON.parse(row.payload));
        if (digest.fixtureId === row.key) digests.set(row.key, digest);
      } catch {
        /* a damaged digest is rebuilt from its archive */
      }
    }
    return digests;
  }

  /**
   * Stores derived digests. They are rebuilt from verified archives, so writing them outside a career
   * commit cannot change career state; a missing or damaged row is simply derived again.
   */
  async saveMatchDigests(saveId: string, digests: readonly CareerMatchDigest[]): Promise<void> {
    if (digests.length === 0) return;
    const rows: ProjectionRecord[] = [];
    for (const raw of digests) {
      const digest = CareerMatchDigestSchema.parse(raw);
      const payload = canonicalJson(digest);
      rows.push({ saveId, scope: CAREER_MATCH_DIGEST_SCOPE, key: digest.fixtureId, payload, sha256: await seasonSha256Text(payload) });
    }
    const db = await this.open();
    const tx = db.transaction(["games", "projections"], "readwrite");
    // Nothing is written for a career that is gone.
    if ((await req(tx.objectStore("games").getKey(saveId))) !== undefined) {
      for (const row of rows) tx.objectStore("projections").put(row);
    }
    await txDone(tx);
  }

  /**
   * The world's archives one at a time in export order, for a streaming export (ADR 044): the same archives, order and
   * damaged-row handling as `loadMatchEventArchives(saveId, worldState)`, holding the stored rows (bounded by the
   * ceiling, which is checked here before anything is decompressed) and one parsed archive at a time.
   */
  async openMatchEventArchiveStream(
    saveId: string,
    worldState: AnyPersistentWorldState,
  ): Promise<AsyncIterable<AnyCareerMatchEventArchive>> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = [
      ...(await projectionRowsForScope(tx.objectStore("projections"), saveId, CAREER_MATCH_EVENTS_SCOPE)),
      ...(await projectionRowsForScope(tx.objectStore("projections"), saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE)),
    ];
    await txDone(tx);
    assertStoredArchiveRowsWithinLimit(rows);
    return streamStoredMatchEventArchiveRows(rows, worldState);
  }

  async loadMatchEventArchives(
    saveId: string,
    worldState?: AnyPersistentWorldState,
  ): Promise<{
    archives: AnyCareerMatchEventArchive[];
    damagedFixtureIds: string[];
    totalBytes: number;
  }> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = [
      ...(await projectionRowsForScope(tx.objectStore("projections"), saveId, CAREER_MATCH_EVENTS_SCOPE)),
      ...(await projectionRowsForScope(tx.objectStore("projections"), saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE)),
    ];
    await txDone(tx);
    const completionByFixture = worldState
      ? collectPersistentWorldCompletions(worldState)
      : new Map<string, T20SeasonMatchCompletion>();
    const archives: AnyCareerMatchEventArchive[] = [];
    const damagedFixtureIds: string[] = [];
    // The ceiling counts stored bytes, as commit does: every row of either scope, before anything is decompressed.
    const totalBytes = assertStoredArchiveRowsWithinLimit(rows);
    const seenFixtures = new Set<string>();
    for (const row of rows) {
      let text: string;
      try {
        text = await archiveRowText(row);
      } catch {
        damagedFixtureIds.push(row.key);
        continue;
      }
      if ((await seasonSha256Text(text)) !== row.sha256) {
        damagedFixtureIds.push(row.key);
        continue;
      }
      try {
        const completion = worldState ? completionByFixture.get(row.key) : undefined;
        if (worldState && !completion) throw new Error(`UNKNOWN_FIXTURE:${row.key}`);
        const parsed = await validateAnyCareerMatchEventArchive(
          JSON.parse(text),
          completion,
        );
        if (seenFixtures.has(parsed.fixtureId)) {
          throw new Error(`DUPLICATE_FIXTURE:${parsed.fixtureId}`);
        }
        if (worldState) assertArchiveModelMatchesWorld(parsed, worldState);
        seenFixtures.add(parsed.fixtureId);
        archives.push(parsed);
      } catch {
        damagedFixtureIds.push(row.key);
      }
    }
    archives.sort(
      (a, b) =>
        a.seasonId.localeCompare(b.seasonId) ||
        a.fixtureOrdinal - b.fixtureOrdinal ||
        a.fixtureId.localeCompare(b.fixtureId),
    );
    return { archives, damagedFixtureIds: damagedFixtureIds.sort(), totalBytes };
  }
}
