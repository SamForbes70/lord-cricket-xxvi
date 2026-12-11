import {
  canonicalJson, CareerMatchDigestSchema, CompletedLifecycleModelMatchEventArchiveSchema, LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES, StagedRosterPackSchema, type CareerMatchDigest, type CompletedLifecycleModelMatchEventArchive, type StagedRosterPack,
} from "@lcxxvi/contracts";
import {
  CLUB_CASH_LEDGER_ENTRY_VERSION, COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE, CompletedInternationalMatchEventArchiveCoreSchema,
  CompletedInternationalMatchEventArchiveSchema, CompletedTieredSeasonRecordCoreSchema, CompletedTieredSeasonRecordSchema,
  INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION,
  PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, PersistentWorldPortableV9ManifestSchema, PersistentWorldStateV8Lifecycle3CoreSchema,
  PersistentWorldStateV8Lifecycle3Schema, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, TieredCareerProjectionCoreSchema, TieredMatchDigestSetSchema,
  TieredSeasonStateCoreSchema, TieredWorldSaveSummarySchema, type CompletedInternationalMatchEventArchive, type CompletedTieredSeasonRecord,
  type PersistentWorldPortableV9Manifest, type PersistentWorldStateV8Lifecycle3, type T20InternationalMatchCompletion,
  type T20TierMatchCompletion, type TieredMatchDigestSet, type TieredWorldSaveSummary,
  PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION, PersistentWorldStateV8MatchDayCoreSchema, PersistentWorldStateV8MatchDaySchema,
  COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, COMPLETED_TIERED_SEASON_RECORD_V2_VERSION, COMPLETED_TIERED_SEASON_RECORD_VERSION,
  CompletedTieredSeasonRecordV2CoreSchema, CompletedTieredSeasonRecordV2Schema, PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION,
  PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION, PersistentWorldPortableV10ManifestSchema,
  PersistentWorldStateV9CoreSchema, PersistentWorldStateV9MatchDayCoreSchema, PersistentWorldStateV9MatchDaySchema, PersistentWorldStateV9Schema,
  type PersistentWorldPortableV10Manifest, type TieredMatchDayState, type TieredOpeningState,
} from "@lcxxvi/contracts/tiered";
import { makeZip, makeZipFromParts, parseZip } from "./archive.js";
import { createGzipCollector, createIncrementalSha256, gunzipChunks, ndjsonLines } from "./streaming.js";
import { PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED, assertPersistentWorldArchiveStoredTotal, assertStoredArchiveRowsWithinLimit } from "./persistent-world.js";
import { CAREER_MATCH_EVENTS_GZIP_SCOPE, SEASON_WRITER_LEASE_MS, gunzipBase64ToText, gunzipBytes, gzipBytes, gzipToBase64, seasonSha256Text } from "./season.js";

/**
 * Plan step 5, stage 3 part C (docs/pavilion/step5/STAGE3C_PERSISTENCE_AND_STORAGE.md): persistence of the 24-club
 * career (`LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3`), its finished seasons, kept archives, digests and roster packs,
 * and export V9 (`LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`) with import.
 *
 * The patterns are world state V7's (`IndexedDbPersistentWorldRepository`): every payload and hash is prepared before
 * one read-write transaction opens; three checkpoint generations in a ring (serial modulo 3); a writer lease; a stale
 * revision is refused; finished seasons are rows bound by hash; a load tries the newest checkpoint first and falls back
 * to an older one when a checkpoint or a row it needs is damaged. The repository runs on a small store interface, so the
 * same code runs on IndexedDB in the browser and in memory in the headless tests and runs.
 *
 * The game record's `recordType` is `PERSISTENT_TIERED_WORLD`, so the eight-team repository (which reads only
 * `PERSISTENT_WORLD` records) never lists or loads a 24-club career, and this repository never loads an eight-team one.
 */
export const TIERED_WORLD_RECORD_TYPE = "PERSISTENT_TIERED_WORLD" as const;
export const TIERED_WORLD_CHECKPOINT_GENERATIONS = 3;
const MAX_PORTABLE_V9_BYTES = 160 * 1024 * 1024;
const MAX_PORTABLE_V9_EXPANDED_BYTES = 1024 * 1024 * 1024;
const MAX_ROW_TEXT_BYTES = 64 * 1024 * 1024;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function assertTiered(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_WORLD_${code}`);
}

const sha256Of = (value: unknown) => seasonSha256Text(canonicalJson(value));

// ----- Validation ----------------------------------------------------------------------------------------------------

const VERIFIED_STATES = new WeakSet<object>();
const VERIFIED_RECORDS = new WeakSet<object>();

/** The season id and game id of a season (`<worldId>-s001`, `<careerId>-game-s001`), as the simulation names them. */
export function tieredSeasonIdsOf(worldId: string, careerId: string, seasonNumber: number) {
  const suffix = `s${String(seasonNumber).padStart(3, "0")}`;
  return { seasonId: `${worldId}-${suffix}`, gameId: `${careerId}-game-${suffix}` };
}

/**
 * Validates a 24-club world state: its schema and hash, the hashes of the season state, lifecycle, economy, career
 * projection and cash ledger, and the bindings between them. A state is accepted only at a season opening (no match of
 * the current season played): the persisted career saves at each season boundary (stage 3 part C deviation 2).
 */
export async function validateTieredWorldState(raw: unknown): Promise<TieredOpeningState> {
  if (typeof raw === "object" && raw !== null && VERIFIED_STATES.has(raw)) return raw as TieredOpeningState;
  const version = typeof raw === "object" && raw !== null ? (raw as { worldStateVersion?: unknown }).worldStateVersion : undefined;
  // Stage 4C: world state V9 has V8 with lifecycle V3's fields and checks; only its finished-season rows differ.
  const v9 = version === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION;
  assertTiered(version === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION || v9, `STATE_VERSION_UNSUPPORTED:${String(version)}`);
  const state: TieredOpeningState = v9 ? PersistentWorldStateV9Schema.parse(raw) : PersistentWorldStateV8Lifecycle3Schema.parse(raw);
  const { stateSha256, ...core } = state;
  assertTiered((await sha256Of(v9 ? PersistentWorldStateV9CoreSchema.parse(core) : PersistentWorldStateV8Lifecycle3CoreSchema.parse(core))) === stateSha256, "STATE_HASH_MISMATCH");
  const worldId = state.worldIdentity.worldId;

  // The current season: hash, ids, and the opening of a season.
  const season = state.currentSeason;
  const { stateSha256: seasonSha, ...seasonCore } = season;
  assertTiered((await sha256Of(TieredSeasonStateCoreSchema.parse(seasonCore))) === seasonSha, "SEASON_STATE_HASH_MISMATCH");
  const ids = tieredSeasonIdsOf(worldId, state.careerId, state.currentSeasonNumber);
  assertTiered(season.seasonId === ids.seasonId && season.gameId === ids.gameId, "SEASON_ID_BINDING");
  assertTiered(season.careerId === state.careerId && season.controlledTeamId === state.controlledTeamId, "SEASON_CAREER_BINDING");
  assertTiered(season.careerState.startDate.slice(0, 4) === String(state.currentCalendarYear).padStart(4, "0"), "SEASON_CALENDAR_YEAR");
  assertTiered(
    season.phase === "ACTIVE" && season.revision === 0 && season.internationalCompletions.length === 0 && season.tiers.every((t) => t.completedMatches.length === 0),
    "MID_SEASON_STATE_NOT_SUPPORTED",
  );
  const seasonTeams = season.tiers.flatMap((t) => t.teamIds);
  assertTiered(new Set(seasonTeams).size === 24, "SEASON_TIERS_NOT_A_PARTITION");
  season.tiers.forEach((t, i) => assertTiered(t.tierId === TIER_IDS[i] && t.schedule.tierId === t.tierId && t.projection.tierId === t.tierId, `SEASON_TIER_ORDER:${i}`));
  assertTiered(state.controlledTeamId === null || seasonTeams.includes(state.controlledTeamId), "CONTROLLED_TEAM_NOT_IN_WORLD");

  // Lifecycle: hash and squads of the 24 clubs.
  const { lifecycleSha256, ...lifecycleCore } = state.lifecycle;
  assertTiered((await sha256Of(lifecycleCore)) === lifecycleSha256, "LIFECYCLE_HASH_MISMATCH");
  const lifecycleTeams = state.lifecycle.activeWorld.teams.map((t) => t.teamId);
  assertTiered(lifecycleTeams.length === 24 && seasonTeams.every((t) => lifecycleTeams.includes(t)), "LIFECYCLE_TEAMS");
  const activePlayerIds = new Set(state.lifecycle.activeWorld.players.map((p) => p.playerId));

  // Economy: hash, cash ledger chain and balances, budgets bound to the season, one contract per active player.
  const { economySha256, ...economyCore } = state.economy;
  assertTiered((await sha256Of(economyCore)) === economySha256, "ECONOMY_HASH_MISMATCH");
  const cash = state.economy.cash;
  const balances = new Map<string, number>(cash.balances.map((b) => [b.teamId, 0]));
  let prev: string | null = null;
  for (const [i, entry] of cash.ledger.entries()) {
    const { entrySha256, ...entryCore } = entry;
    assertTiered(entry.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_VERSION && entry.sequence === i + 1 && entry.prevEntrySha256 === prev, `CASH_LEDGER_CHAIN:${i}`);
    assertTiered((await sha256Of(entryCore)) === entrySha256, `CASH_LEDGER_HASH:${i}`);
    const before = balances.get(entry.teamId);
    assertTiered(before !== undefined && before + entry.creditK - entry.debitK === entry.balanceAfterK && entry.balanceAfterK >= 0, `CASH_LEDGER_BALANCE:${i}`);
    balances.set(entry.teamId, entry.balanceAfterK);
    prev = entrySha256;
  }
  for (const b of cash.balances) assertTiered(balances.get(b.teamId) === b.balanceK, `CASH_BALANCE:${b.teamId}`);
  const tierOf = new Map(season.tiers.flatMap((t) => t.teamIds.map((id) => [id, t.tierId] as const)));
  for (const b of state.economy.clubBudgets) {
    assertTiered(b.seasonNumber === state.currentSeasonNumber && b.tierId === tierOf.get(b.teamId), `ECONOMY_BUDGET_BINDING:${b.teamId}`);
    assertTiered(
      b.committedWagesK + b.deadCapWagesK + b.pendingOfferReservedWagesK <= b.annualWageBudgetK &&
        b.availableWageSpaceK === b.annualWageBudgetK - b.committedWagesK - b.deadCapWagesK - b.pendingOfferReservedWagesK,
      `ECONOMY_BUDGET_INVARIANT:${b.teamId}`,
    );
  }
  assertTiered(state.economy.negotiationWindow.seasonNumber === state.currentSeasonNumber, "ECONOMY_SEASON_BINDING");
  assertTiered(state.economy.contracts.length === activePlayerIds.size && state.economy.contracts.every((c) => activePlayerIds.has(c.playerId)), "ECONOMY_CONTRACTS");

  // Career projection, finished seasons and their archive index.
  const { projectionSha256, ...projectionCore } = state.careerProjection;
  assertTiered((await sha256Of(TieredCareerProjectionCoreSchema.parse(projectionCore))) === projectionSha256, "CAREER_PROJECTION_HASH_MISMATCH");
  const completed = state.completedSeasons.length;
  assertTiered(completed === state.currentSeasonNumber - 1 && state.seasonArchiveIndex.length === completed, "COMPLETED_SEASON_COUNT");
  assertTiered(state.careerProjection.worldId === worldId && state.careerProjection.completedSeasonCount === completed && state.careerProjection.activeSeasonNumber === state.currentSeasonNumber, "CAREER_PROJECTION_BINDING");
  state.completedSeasons.forEach((ref, i) => {
    const expected = tieredSeasonIdsOf(worldId, state.careerId, i + 1).seasonId;
    assertTiered(ref.seasonId === expected && state.seasonArchiveIndex[i]!.seasonId === expected, `COMPLETED_SEASON_ORDER:${i + 1}`);
    assertTiered(state.careerProjection.rollOfHonour[i]?.seasonId === expected, `ROLL_OF_HONOUR:${i + 1}`);
  });
  for (const entry of state.seasonArchiveIndex) {
    assertTiered(new Set(entry.keptFixtureIds).size === entry.keptFixtureIds.length && entry.keptFixtureIds.length + entry.digestCount === 192, `ARCHIVE_INDEX_COUNTS:${entry.seasonId}`);
    assertTiered((entry.managedTierId === null) === (state.controlledTeamId === null), `ARCHIVE_INDEX_MANAGED_TIER:${entry.seasonId}`);
  }

  // Nationality ledger: an append-only sequence, one entry a player.
  const seen = new Set<string>();
  state.nationalityLedger.forEach((e, i) => {
    assertTiered(e.sequence === i + 1 && !seen.has(e.playerId) && e.seasonNumber <= state.currentSeasonNumber, `NATIONALITY_LEDGER:${i}`);
    seen.add(e.playerId);
  });

  // The receipt of the last rollover names this season's opening and the last finished season.
  const receipt = state.lastRolloverReceipt;
  if (completed === 0) assertTiered(receipt === null && state.revision === 0, "FIRST_SEASON_RECEIPT");
  else {
    assertTiered(receipt !== null, "ROLLOVER_RECEIPT_MISSING");
    const last = state.completedSeasons[completed - 1]!;
    assertTiered(
      receipt.toSeasonNumber === state.currentSeasonNumber && receipt.closedSeasonId === last.seasonId && receipt.closedSeasonRecordSha256 === last.recordSha256 &&
        receipt.nextSeasonId === season.seasonId && receipt.nextStartDate === season.careerState.startDate && receipt.nextCalendarSha256 === season.calendar.calendarSha256 &&
        receipt.nextTierScheduleSha256s.every((sha, i) => sha === season.tiers[i]!.schedule.scheduleSha256),
      "ROLLOVER_RECEIPT_BINDING",
    );
  }
  VERIFIED_STATES.add(state);
  return state;
}

/** A 24-club career as saved: at a season's opening, or after a match day (stage 4A); world state V8 or V9 (stage 4C). */
export type TieredCareerSaveState = TieredOpeningState | TieredMatchDayState;

export function isTieredMatchDaySave(state: TieredCareerSaveState): state is TieredMatchDayState {
  return state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION;
}

/** The season-opening state a save belongs to (the save itself at an opening). */
export function tieredSaveOpening(state: TieredCareerSaveState): TieredOpeningState {
  return isTieredMatchDaySave(state) ? state.opening : state;
}

/**
 * Stage 4C: the row scope and record version of a save's finished seasons. A world state V8 career keeps
 * `COMPLETED_TIERED_SEASON_RECORD_V1` rows; a V9 career keeps `COMPLETED_TIERED_SEASON_RECORD_V2` rows.
 */
export function tieredRecordScopeOf(opening: TieredOpeningState): { scope: string; version: CompletedTieredSeasonRecord["completedSeasonVersion"] } {
  return opening.worldStateVersion === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION
    ? { scope: COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_V2_VERSION }
    : { scope: COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_VERSION };
}

const VERIFIED_MATCH_DAY_STATES = new WeakSet<object>();
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/**
 * Validates a match-day state (`LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_MATCH_DAY`, stage 4A): its schema and hash,
 * the season opening it holds (every check of `validateTieredWorldState`), and the progress's bindings to that opening:
 * the season, the condition state's dates, the call-ups' calendar, each completion's tier, schedule or calendar and
 * date, one keep record for each match with the keep rule applied, and a digest for exactly the matches that keep no
 * archive. That the results are the simulation's own is checked when the season is continued from the state.
 */
export async function validateTieredMatchDayState(raw: unknown): Promise<TieredMatchDayState> {
  if (typeof raw === "object" && raw !== null && VERIFIED_MATCH_DAY_STATES.has(raw)) return raw as TieredMatchDayState;
  const version = typeof raw === "object" && raw !== null ? (raw as { worldStateVersion?: unknown }).worldStateVersion : undefined;
  // Stage 4C: the V9 match-day save holds a world state V9 opening and season progress V2.
  const v9 = version === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION;
  assertTiered(version === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION || v9, `STATE_VERSION_UNSUPPORTED:${String(version)}`);
  const state: TieredMatchDayState = v9 ? PersistentWorldStateV9MatchDaySchema.parse(raw) : PersistentWorldStateV8MatchDaySchema.parse(raw);
  const { stateSha256, ...core } = state;
  assertTiered((await sha256Of(v9 ? PersistentWorldStateV9MatchDayCoreSchema.parse(core) : PersistentWorldStateV8MatchDayCoreSchema.parse(core))) === stateSha256, "MATCH_DAY_STATE_HASH_MISMATCH");
  const opening = await validateTieredWorldState(state.opening);
  assertTiered(state.revision > opening.revision, "MATCH_DAY_REVISION");
  const season = opening.currentSeason;
  const p = state.progress;
  assertTiered(p.seasonId === season.seasonId, "MATCH_DAY_SEASON");
  const start = season.careerState.startDate;
  assertTiered(
    p.careerState.careerId === season.careerState.careerId && p.careerState.startDate === start && p.careerState.finalScheduledDate === season.careerState.finalScheduledDate &&
      p.careerState.currentDate === p.lastPlayedDate && p.lastPlayedDate >= start && p.lastPlayedDate <= season.careerState.finalScheduledDate &&
      daysBetween(start, p.lastPlayedDate) === p.dayOffset,
    "MATCH_DAY_DATES",
  );
  assertTiered(p.callUps.seasonId === season.seasonId && p.callUps.calendarSha256 === season.calendar.calendarSha256, "MATCH_DAY_CALL_UPS");
  const ids = new Set<string>();
  p.tierCompletions.forEach((list, i) => {
    const schedule = season.tiers[i]!.schedule;
    const fixtures = new Map(schedule.fixtures.map((f) => [f.fixtureId, f]));
    for (const c of list) {
      const f = fixtures.get(c.fixtureId);
      assertTiered(
        f && c.tierId === TIER_IDS[i] && c.seasonId === season.seasonId && c.scheduleSha256 === schedule.scheduleSha256 && c.matchId === f.matchId &&
          c.fixtureOrdinal === f.ordinal && c.roundNumber === f.roundNumber && c.matchDayDate === f.matchDayDate && c.matchDayDate <= p.lastPlayedDate && !ids.has(c.fixtureId),
        `MATCH_DAY_COMPLETION:${c.fixtureId}`,
      );
      // Stage 4C: only the managed club's own fixtures are user-played.
      if (c.completionVersion !== "LC_T20_TIER_MATCH_COMPLETION_V1") assertTiered(c.homeTeamId === opening.controlledTeamId || c.awayTeamId === opening.controlledTeamId, `MATCH_DAY_USER_MATCH:${c.fixtureId}`);
      ids.add(c.fixtureId);
    }
  });
  const internationals = new Map(season.calendar.fixtures.map((f) => [f.internationalFixtureId, f]));
  for (const c of p.internationalCompletions) {
    const f = internationals.get(c.internationalFixtureId);
    assertTiered(
      f && c.seasonId === season.seasonId && c.calendarSha256 === season.calendar.calendarSha256 && c.matchId === f.matchId && c.matchDate === f.matchDate &&
        c.matchDate <= p.lastPlayedDate && !ids.has(c.internationalFixtureId),
      `MATCH_DAY_INTERNATIONAL:${c.internationalFixtureId}`,
    );
    ids.add(c.internationalFixtureId);
  }
  assertTiered(p.keepRecords.length === ids.size && p.keepRecords.every((r) => ids.has(r.fixtureId)) && new Set(p.keepRecords.map((r) => r.fixtureId)).size === ids.size, "MATCH_DAY_KEEP_RECORDS");
  const managedTier = state.opening.controlledTeamId === null ? null : season.tiers.find((t) => t.teamIds.includes(state.opening.controlledTeamId!))!.tierId;
  for (const r of p.keepRecords) {
    assertTiered(r.digestWritten === !r.keepsArchive, `MATCH_DAY_KEEP_DIGEST:${r.fixtureId}`);
    if (r.kind === "CLUB") assertTiered(r.tierId !== null && r.keepsArchive === (r.tierId === managedTier), `MATCH_DAY_KEEP_RULE:${r.fixtureId}`);
    else assertTiered(r.tierId === null && (managedTier !== null || !r.keepsArchive), `MATCH_DAY_KEEP_RULE:${r.fixtureId}`);
  }
  const unkept = p.keepRecords.filter((r) => !r.keepsArchive).map((r) => r.fixtureId);
  assertTiered(canonicalJson(p.digests.map((d) => d.fixtureId)) === canonicalJson(unkept), "MATCH_DAY_DIGESTS");
  VERIFIED_MATCH_DAY_STATES.add(state);
  return state;
}

/** Validates either kind of save state. */
export async function validateTieredCareerSaveState(raw: unknown): Promise<TieredCareerSaveState> {
  const version = typeof raw === "object" && raw !== null ? (raw as { worldStateVersion?: unknown }).worldStateVersion : undefined;
  return version === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION ? validateTieredMatchDayState(raw) : validateTieredWorldState(raw);
}

/** Every completion of the season under way in a match-day state, by fixture id. */
export function completionsOfProgress(state: TieredMatchDayState): Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion> {
  const out = new Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion>();
  for (const list of state.progress.tierCompletions) for (const c of list) out.set(c.fixtureId, c);
  for (const c of state.progress.internationalCompletions) out.set(c.internationalFixtureId, c);
  return out;
}

/** Validates a finished season's record: schema, hash, three full tiers and the season's 24 internationals. */
export async function validateCompletedTieredSeasonRecord(raw: unknown, expectedSha256?: string): Promise<CompletedTieredSeasonRecord> {
  if (typeof raw === "object" && raw !== null && VERIFIED_RECORDS.has(raw)) {
    assertTiered(expectedSha256 === undefined || (raw as CompletedTieredSeasonRecord).recordSha256 === expectedSha256, "RECORD_REFERENCE_MISMATCH");
    return raw as CompletedTieredSeasonRecord;
  }
  // Stage 4C: record V2 (world state V9) has V1's fields and checks; its completions may be user-played.
  const v2 = (raw as { completedSeasonVersion?: unknown } | null)?.completedSeasonVersion === COMPLETED_TIERED_SEASON_RECORD_V2_VERSION;
  const record: CompletedTieredSeasonRecord = v2 ? CompletedTieredSeasonRecordV2Schema.parse(raw) : CompletedTieredSeasonRecordSchema.parse(raw);
  const { recordSha256, ...core } = record;
  assertTiered((await sha256Of(v2 ? CompletedTieredSeasonRecordV2CoreSchema.parse(core) : CompletedTieredSeasonRecordCoreSchema.parse(core))) === recordSha256, "RECORD_HASH_MISMATCH");
  assertTiered(expectedSha256 === undefined || recordSha256 === expectedSha256, "RECORD_REFERENCE_MISMATCH");
  const fixtureIds = new Set<string>();
  record.tiers.forEach((tier, i) => {
    assertTiered(tier.tierId === TIER_IDS[i] && tier.championTeamId === tier.table[0]!.teamId && tier.runnerUpTeamId === tier.table[1]!.teamId, `RECORD_TIER:${i}`);
    for (const c of tier.completedMatches) {
      assertTiered(c.tierId === tier.tierId && c.seasonId === record.seasonId && c.scheduleSha256 === tier.scheduleSha256 && !fixtureIds.has(c.fixtureId), `RECORD_COMPLETION:${c.fixtureId}`);
      fixtureIds.add(c.fixtureId);
    }
  });
  for (const c of record.internationalCompletions) {
    assertTiered(c.seasonId === record.seasonId && c.calendarSha256 === record.calendarSha256 && !fixtureIds.has(c.internationalFixtureId), `RECORD_INTERNATIONAL:${c.internationalFixtureId}`);
    fixtureIds.add(c.internationalFixtureId);
  }
  assertTiered(record.championTeamId === record.tiers[0].championTeamId, "RECORD_CHAMPION");
  VERIFIED_RECORDS.add(record);
  return record;
}

/** A tiered season's kept archive: a club fixture's lifecycle archive V3 or an international's archive V4. */
export type TieredMatchEventArchive = CompletedLifecycleModelMatchEventArchive | CompletedInternationalMatchEventArchive;

export function tieredArchiveFixtureId(archive: { archiveVersion: string; fixtureId?: string; internationalFixtureId?: string }): string {
  return archive.archiveVersion === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION ? archive.internationalFixtureId! : archive.fixtureId!;
}

/** Every completion of a finished season, by fixture id (club fixtures and internationals). */
export function completionsOfRecord(record: CompletedTieredSeasonRecord): Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion> {
  const out = new Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion>();
  for (const tier of record.tiers) for (const c of tier.completedMatches) out.set(c.fixtureId, c);
  for (const c of record.internationalCompletions) out.set(c.internationalFixtureId, c);
  return out;
}

/**
 * Validates a kept archive: its schema, hash and event chain, its model, and its binding to the completion it records
 * (fixture, match, source completion and scorecard hashes). The roster pack it names is checked by the caller.
 */
export async function validateTieredMatchEventArchive(raw: unknown, completion: T20TierMatchCompletion | T20InternationalMatchCompletion, modelHash: string): Promise<TieredMatchEventArchive> {
  const version = typeof raw === "object" && raw !== null ? (raw as { archiveVersion?: unknown }).archiveVersion : undefined;
  const archive: TieredMatchEventArchive = version === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION
    ? CompletedInternationalMatchEventArchiveSchema.parse(raw)
    : version === LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION ? CompletedLifecycleModelMatchEventArchiveSchema.parse(raw) : (() => { throw new Error(`LC_TIERED_WORLD_ARCHIVE_VERSION:${String(version)}`); })();
  const { archiveSha256, ...core } = archive;
  const canonicalCore = canonicalJson(archive.archiveVersion === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION ? CompletedInternationalMatchEventArchiveCoreSchema.parse(core) : core);
  assertTiered(encoder.encode(canonicalJson(archive)).byteLength <= MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES, "ARCHIVE_TOO_LARGE");
  assertTiered((await seasonSha256Text(canonicalCore)) === archiveSha256, "ARCHIVE_HASH_MISMATCH");
  for (let i = 0; i < archive.events.length; i += 1) {
    const ev = archive.events[i]!;
    assertTiered(ev.sequence === i + 1 && (i === 0 || ev.previousHash === archive.events[i - 1]!.eventHash), `ARCHIVE_CHAIN:${i}`);
    const expected = await seasonSha256Text(canonicalJson([ev.version, ev.sequence, ev.commandId, ev.type, ev.payload, ev.previousHash, ev.stateHash]));
    assertTiered(ev.eventHash === expected, `ARCHIVE_EVENT_HASH:${i}`);
  }
  assertTiered(archive.eventChain.eventCount === archive.events.length && archive.eventChain.finalEventHash === archive.events.at(-1)!.eventHash, "ARCHIVE_FINAL_HASH");
  assertTiered(archive.modelId === "calibrated-t20-03" && archive.modelHash === modelHash, "ARCHIVE_MODEL");
  const fixtureId = tieredArchiveFixtureId(archive);
  if (archive.archiveVersion === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION) {
    const c = completion as T20InternationalMatchCompletion;
    assertTiered(
      c.completionVersion === "LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1" && c.internationalFixtureId === fixtureId && c.matchId === archive.matchId &&
        c.seasonId === archive.seasonId && c.calendarSha256 === archive.calendarSha256 && c.matchDate === archive.matchDate &&
        c.sourceCompletionSha256 === archive.sourceCompletionSha256 && c.scorecardSha256 === archive.scorecardSha256,
      `ARCHIVE_COMPLETION_BINDING:${fixtureId}`,
    );
  } else {
    const c = completion as T20TierMatchCompletion;
    assertTiered(
      (c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V1" || c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V2") && c.fixtureId === fixtureId && c.matchId === archive.matchId && c.seasonId === archive.seasonId &&
        c.scheduleSha256 === archive.scheduleSha256 && c.fixtureOrdinal === archive.fixtureOrdinal && c.roundNumber === archive.roundNumber &&
        c.matchDayDate === archive.matchDayDate && c.source === archive.source && c.sourceCompletionSha256 === archive.sourceCompletionSha256 &&
        c.scorecardSha256 === archive.scorecardSha256,
      `ARCHIVE_COMPLETION_BINDING:${fixtureId}`,
    );
  }
  const teams = archive.preparation.selection.teams.map((t) => canonicalJson([t.teamId, t.playerIds]));
  const selected = completion.selectedTeams.map((t) => canonicalJson([t.teamId, t.playerIds]));
  assertTiered(canonicalJson(teams) === canonicalJson(selected), `ARCHIVE_ELEVENS:${fixtureId}`);
  return archive;
}

/** Validates a season's digest set against its archive index entry and record: the digests of exactly the matches with no kept archive. */
export async function validateTieredDigestSet(raw: unknown, entry: PersistentWorldStateV8Lifecycle3["seasonArchiveIndex"][number], record?: CompletedTieredSeasonRecord): Promise<TieredMatchDigestSet> {
  const set = TieredMatchDigestSetSchema.parse(raw);
  assertTiered(set.seasonId === entry.seasonId && set.digests.length === entry.digestCount && (await sha256Of(set)) === entry.digestSetSha256, `DIGEST_SET_BINDING:${entry.seasonId}`);
  if (record) {
    const kept = new Set(entry.keptFixtureIds);
    const all = [...completionsOfRecord(record).keys()];
    assertTiered(entry.keptFixtureIds.every((id) => all.includes(id)), `ARCHIVE_INDEX_UNKNOWN_FIXTURE:${entry.seasonId}`);
    const expected = new Set(all.filter((id) => !kept.has(id)));
    assertTiered(set.digests.length === expected.size && set.digests.every((d) => expected.has(d.fixtureId)), `DIGEST_SET_FIXTURES:${entry.seasonId}`);
    // The keep rule: every club fixture of the managed tier, and no other club fixture.
    if (entry.managedTierId !== null) {
      const tier = record.tiers.find((t) => t.tierId === entry.managedTierId)!;
      const clubKept = new Set(tier.completedMatches.map((c) => c.fixtureId));
      const allClub = record.tiers.flatMap((t) => t.completedMatches.map((c) => c.fixtureId));
      assertTiered(allClub.every((id) => kept.has(id) === clubKept.has(id)), `ARCHIVE_KEEP_RULE:${entry.seasonId}`);
    } else assertTiered(kept.size === 0, `ARCHIVE_KEEP_RULE:${entry.seasonId}`);
  }
  return set;
}

// ----- Store ---------------------------------------------------------------------------------------------------------

export type TieredStoreName = "games" | "snapshots" | "projections" | "settings";
export type TieredProjectionRow = { saveId: string; scope: string; key: string; payload: string; sha256: string };
type CheckpointRow = { saveId: string; generation: number; checkpointSerial: number; revision: number; payload: string; sha256: string; createdAt: string };
type LeaseRow = { key: string; saveId: string; ownerId: string; expiresAt: number };
export type TieredGameRecord = TieredWorldSaveSummary & {
  recordType: typeof TIERED_WORLD_RECORD_TYPE;
  schemaVersion: typeof PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION;
  checkpointSerial: number;
  checkpointGeneration: number;
};

/** One transaction of a store: reads are awaited, writes are queued and land together when the transaction commits. */
export interface TieredStoreTransaction {
  get(store: TieredStoreName, key: IDBValidKey): Promise<unknown>;
  put(store: TieredStoreName, value: unknown): void;
  delete(store: TieredStoreName, key: IDBValidKey): void;
  projectionRows(saveId: string, scope: string): Promise<TieredProjectionRow[]>;
}

/**
 * The storage the repository runs on: IndexedDB in the browser (`IndexedDbTieredWorldStore`), memory in tests and
 * headless runs (`MemoryTieredWorldStore`). `readWrite` is atomic: if `run` throws, no write of the transaction lands.
 */
export interface TieredWorldStore {
  readWrite<T>(stores: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T>;
  readOnly<T>(stores: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T>;
}

const KEY_PATHS: Record<TieredStoreName, readonly string[]> = {
  games: ["saveId"], snapshots: ["saveId", "generation"], projections: ["saveId", "scope", "key"], settings: ["key"],
};
const keyString = (key: IDBValidKey): string => JSON.stringify(key);
const keyOf = (store: TieredStoreName, value: Record<string, unknown>): string => {
  const path = KEY_PATHS[store];
  return keyString(path.length === 1 ? (value[path[0]!] as IDBValidKey) : path.map((p) => value[p] as IDBValidKey));
};

/**
 * A store in memory with IndexedDB's semantics: values are copied in and out, and a read-write transaction applies its
 * writes only when its function returns. For tests it can damage a stored value (`tamper`) and report row sizes.
 */
export class MemoryTieredWorldStore implements TieredWorldStore {
  private readonly data: Record<TieredStoreName, Map<string, unknown>> = { games: new Map(), snapshots: new Map(), projections: new Map(), settings: new Map() };

  private transaction(pending: Map<string, { store: TieredStoreName; key: string; value: unknown | undefined }> | null): TieredStoreTransaction {
    const read = (store: TieredStoreName, key: string) => {
      const staged = pending?.get(`${store}\u0000${key}`);
      if (staged) return staged.value === undefined ? undefined : structuredClone(staged.value);
      const value = this.data[store].get(key);
      return value === undefined ? undefined : structuredClone(value);
    };
    return {
      get: async (store, key) => read(store, keyString(key)),
      put: (store, value) => {
        assertTiered(pending, "READ_ONLY_TRANSACTION");
        const key = keyOf(store, value as Record<string, unknown>);
        pending.set(`${store}\u0000${key}`, { store, key, value: structuredClone(value) });
      },
      delete: (store, key) => {
        assertTiered(pending, "READ_ONLY_TRANSACTION");
        pending.set(`${store}\u0000${keyString(key)}`, { store, key: keyString(key), value: undefined });
      },
      projectionRows: async (saveId, scope) => {
        const keys = new Set<string>();
        for (const [key, value] of this.data.projections) { const row = value as TieredProjectionRow; if (row.saveId === saveId && row.scope === scope) keys.add(key); }
        for (const p of pending?.values() ?? []) if (p.store === "projections") keys.add(p.key);
        const rows: TieredProjectionRow[] = [];
        for (const key of [...keys].sort()) {
          const row = read("projections", key) as TieredProjectionRow | undefined;
          if (row && row.saveId === saveId && row.scope === scope) rows.push(row);
        }
        return rows;
      },
    };
  }

  async readWrite<T>(_stores: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> {
    const pending = new Map<string, { store: TieredStoreName; key: string; value: unknown | undefined }>();
    const result = await run(this.transaction(pending));
    for (const { store, key, value } of pending.values()) {
      if (value === undefined) this.data[store].delete(key);
      else this.data[store].set(key, value);
    }
    return result;
  }

  async readOnly<T>(_stores: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> {
    return run(this.transaction(null));
  }

  /** Test hook: replaces a stored value as damage on the device would. */
  tamper(store: TieredStoreName, key: IDBValidKey, change: (value: Record<string, unknown>) => Record<string, unknown> | undefined): void {
    const k = keyString(key);
    const value = this.data[store].get(k) as Record<string, unknown> | undefined;
    assertTiered(value, `TAMPER_NO_VALUE:${k}`);
    const next = change(structuredClone(value));
    if (next === undefined) this.data[store].delete(k);
    else this.data[store].set(k, next);
  }

  /** Bytes stored (UTF-8 length of payloads) by store and projection scope, for the measurements. */
  sizeReport(saveId: string): Record<string, { rows: number; bytes: number }> {
    const out: Record<string, { rows: number; bytes: number }> = {};
    const add = (name: string, text: string) => { const e = (out[name] ??= { rows: 0, bytes: 0 }); e.rows += 1; e.bytes += encoder.encode(text).byteLength; };
    for (const v of this.data.snapshots.values()) { const row = v as CheckpointRow; if (row.saveId === saveId) add("snapshots", row.payload); }
    for (const v of this.data.projections.values()) { const row = v as TieredProjectionRow; if (row.saveId === saveId) add(row.scope, row.payload); }
    for (const v of this.data.games.values()) { const row = v as TieredGameRecord; if (row.saveId === saveId) add("games", JSON.stringify(row)); }
    return out;
  }
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function idbDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
  });
}

/**
 * The browser store: the game's IndexedDB database (`lord-cricket-xxvi`, version 1), the same object stores the
 * eight-team repository uses. Opening creates them exactly as `IndexedDbPersistentWorldRepository` does when the
 * database is new. Not run by the unit tests (no IndexedDB in Node); stage 4 drives it from the browser.
 */
export class IndexedDbTieredWorldStore implements TieredWorldStore {
  private dbPromise: Promise<IDBDatabase> | null = null;
  constructor(private readonly databaseName = "lord-cricket-xxvi") {}

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, 1);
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
    });
    return this.dbPromise;
  }

  private wrap(tx: IDBTransaction): TieredStoreTransaction {
    return {
      get: (store, key) => idbRequest(tx.objectStore(store).get(key)),
      put: (store, value) => { tx.objectStore(store).put(value); },
      delete: (store, key) => { tx.objectStore(store).delete(key); },
      projectionRows: (saveId, scope) => idbRequest(tx.objectStore("projections").getAll(IDBKeyRange.bound([saveId, scope], [saveId, scope, []]))) as Promise<TieredProjectionRow[]>,
    };
  }

  async readWrite<T>(stores: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> {
    const db = await this.open();
    const tx = db.transaction([...stores], "readwrite");
    const done = idbDone(tx);
    let result: T;
    try {
      result = await run(this.wrap(tx));
    } catch (error) {
      try { tx.abort(); } catch { /* already finished */ }
      try { await done; } catch { /* expected abort */ }
      throw error;
    }
    await done;
    return result;
  }

  async readOnly<T>(stores: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> {
    const db = await this.open();
    const tx = db.transaction([...stores], "readonly");
    const done = idbDone(tx);
    const result = await run(this.wrap(tx));
    await done;
    return result;
  }
}

// ----- Repository ----------------------------------------------------------------------------------------------------

const leaseKey = (saveId: string) => `lease:${saveId}`;

export type TieredWorldCommit = {
  saveId: string;
  kind: "AUTO" | "MANUAL" | "IMPORTED";
  title: string;
  /** The revision this commit expects to replace; null for a new save. */
  expectedRevision: number | null;
  /** A season-opening state, or (stage 4A) a match-day state. */
  state: TieredCareerSaveState;
  ownerId: string;
  now: number;
  updatedAt: string;
  /** Finished seasons not yet stored; every reference in the state must have a stored or supplied row. */
  completedRecords?: readonly CompletedTieredSeasonRecord[];
  digestSets?: readonly TieredMatchDigestSet[];
  archives?: readonly TieredMatchEventArchive[];
  rosterPacks?: readonly StagedRosterPack[];
  /** Archives already checked by `readPortableV9Prepared` for this state (stage 4A streamed import): stored as prepared. */
  preparedArchives?: PreparedTieredArchives;
  setActive?: boolean;
  /** Test hook: every write is queued, then the transaction aborts (an interrupted write). */
  testAbortAfterWrites?: boolean;
};

export type TieredWorldLoadResult = {
  summary: TieredWorldSaveSummary;
  /** A season-opening state, or (stage 4A) a match-day state. */
  state: TieredCareerSaveState;
  recovered: boolean;
  recoveredFromGeneration: number | null;
  corruptedGenerations: readonly number[];
};

function summaryFor(input: { saveId: string; kind: TieredWorldCommit["kind"]; title: string; updatedAt: string }, saved: TieredCareerSaveState): TieredWorldSaveSummary {
  const state = tieredSaveOpening(saved);
  const season = state.currentSeason;
  // A match-day save (stage 4A) reports its progress: the date of its last played day and the matches played so far.
  const progress = isTieredMatchDaySave(saved) ? saved.progress : null;
  return TieredWorldSaveSummarySchema.parse({
    saveId: input.saveId, kind: input.kind, title: input.title, worldId: state.worldIdentity.worldId, careerId: state.careerId,
    controlledTeamId: state.controlledTeamId, currentSeasonNumber: state.currentSeasonNumber, currentCalendarYear: state.currentCalendarYear,
    completedSeasonCount: state.completedSeasons.length, seasonId: season.seasonId, currentDate: progress?.lastPlayedDate ?? season.careerState.currentDate, revision: saved.revision,
    completedFixtures: progress ? progress.tierCompletions.reduce((n, l) => n + l.length, 0) : season.tiers.reduce((n, t) => n + t.completedMatches.length, 0),
    phase: season.phase, stateSha256: saved.stateSha256,
    updatedAt: input.updatedAt, completedInternationals: progress ? progress.internationalCompletions.length : season.internationalCompletions.length,
    controlledTeamTierId: state.controlledTeamId === null ? null : season.tiers.find((t) => t.teamIds.includes(state.controlledTeamId!))!.tierId,
  });
}

/**
 * The record hash a stored finished-season row carries. The row's `sha256` is the hash of its payload text (as for
 * every row); the record's own `recordSha256` (the hash of its core, which the state references) is read from the
 * payload. No hashing: this runs inside the commit's transaction.
 */
function storedRecordSha256(row: TieredProjectionRow): string | null {
  try {
    const value = (JSON.parse(row.payload) as { recordSha256?: unknown }).recordSha256;
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

type PreparedRow = { scope: string; key: string; payload: string; sha256: string };

/** Export V9 holds only a season-opening state; a match-day save is exported from its next season opening (stage 4A). */
export const TIERED_EXPORT_REQUIRES_SEASON_OPENING = "LC_TIERED_WORLD_EXPORT_REQUIRES_SEASON_OPENING";
/** Stage 4C: export V9 holds only world state V8; a world state V9 career, or any match-day save, is exported as V10. */
export const TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8 = "LC_TIERED_WORLD_EXPORT_V9_REQUIRES_WORLD_STATE_V8";

/**
 * Archives an import has already checked (stage 4A, item 30): each one's stored row, prepared once while the file was
 * read, so the commit stores it without checking or compressing it again. Only `readPortableV9Prepared` makes these,
 * and they are bound to the state they were checked against.
 */
export type PreparedTieredArchives = Readonly<{
  stateSha256: string;
  rows: readonly Readonly<{ fixtureId: string; payload: string; sha256: string; rosterPackSha256: string }>[];
}>;
const PREPARED_ARCHIVES = new WeakSet<object>();

export type TieredStreamedOptions = {
  /** Stops between archives; the call then rejects with the signal's reason and writes nothing. */
  signal?: AbortSignal;
  /** Awaited after each archive, so a worker can report progress and its event loop can turn. */
  onArchive?: (done: number, total: number) => Promise<void> | void;
};

/** Prepares an archive's stored row: base64 of gzip of its canonical JSON (`CAREER_MATCH_EVENTS_GZIP_V1`). */
async function archiveRow(archive: TieredMatchEventArchive): Promise<PreparedRow> {
  const text = canonicalJson(archive);
  return { scope: CAREER_MATCH_EVENTS_GZIP_SCOPE, key: tieredArchiveFixtureId(archive), payload: await gzipToBase64(text), sha256: await seasonSha256Text(text) };
}

/** Prepares a digest set's stored row (compressed as the archives are; the hash is of the canonical JSON). */
async function digestRow(set: TieredMatchDigestSet): Promise<PreparedRow> {
  const text = canonicalJson(set);
  return { scope: TIERED_MATCH_DIGEST_SET_ROW_SCOPE, key: set.seasonId, payload: await gzipToBase64(text), sha256: await seasonSha256Text(text) };
}

export class TieredWorldRepository {
  constructor(readonly store: TieredWorldStore) {}

  async acquireLease(saveId: string, ownerId: string, now: number): Promise<boolean> {
    return this.store.readWrite(["settings"], async (tx) => {
      const current = (await tx.get("settings", leaseKey(saveId))) as LeaseRow | undefined;
      if (current && current.ownerId !== ownerId && current.expiresAt > now) return false;
      tx.put("settings", { key: leaseKey(saveId), saveId, ownerId, expiresAt: now + SEASON_WRITER_LEASE_MS } satisfies LeaseRow);
      return true;
    });
  }

  async releaseLease(saveId: string, ownerId: string): Promise<void> {
    await this.store.readWrite(["settings"], async (tx) => {
      const current = (await tx.get("settings", leaseKey(saveId))) as LeaseRow | undefined;
      if (current?.ownerId === ownerId) tx.delete("settings", leaseKey(saveId));
    });
  }

  /**
   * Commits a state and the rows it needs, atomically. Everything is validated and every payload prepared before the
   * transaction opens; inside it the save's record type, lease and revision are checked, the checkpoint is written to
   * the next generation of the ring, and the rows and the game record follow.
   */
  async commit(input: TieredWorldCommit): Promise<{ summary: TieredWorldSaveSummary }> {
    const saved = await validateTieredCareerSaveState(input.state);
    const state = tieredSaveOpening(saved);
    assertTiered(input.updatedAt.length > 0 && !Number.isNaN(Date.parse(input.updatedAt)), "UPDATED_AT_INVALID");
    const refs = new Map(state.completedSeasons.map((r) => [r.seasonId, r.recordSha256]));
    const recordRows = tieredRecordScopeOf(state);
    const indexOf = new Map(state.seasonArchiveIndex.map((e) => [e.seasonId, e]));
    // A match-day save's season under way: the archives its played matches keep (stage 4A).
    const progressCompletions = isTieredMatchDaySave(saved) ? completionsOfProgress(saved) : null;
    const progressKept = new Set(isTieredMatchDaySave(saved) ? saved.progress.keepRecords.filter((r) => r.keepsArchive).map((r) => r.fixtureId) : []);
    const currentSeasonId = state.currentSeason.seasonId;
    const payload = canonicalJson(saved);
    const snapshotSha = await seasonSha256Text(payload);

    const rows: PreparedRow[] = [];
    const suppliedRecords = new Map<string, CompletedTieredSeasonRecord>();
    for (const raw of input.completedRecords ?? []) {
      const ref = refs.get((raw as CompletedTieredSeasonRecord).seasonId);
      assertTiered(ref, `RECORD_NOT_IN_STATE:${(raw as CompletedTieredSeasonRecord).seasonId}`);
      const record = await validateCompletedTieredSeasonRecord(raw, ref);
      assertTiered(record.completedSeasonVersion === recordRows.version, `RECORD_VERSION:${record.seasonId}`);
      const text = canonicalJson(record);
      rows.push({ scope: recordRows.scope, key: record.seasonId, payload: text, sha256: await seasonSha256Text(text) });
      suppliedRecords.set(record.seasonId, record);
    }
    for (const raw of input.digestSets ?? []) {
      const entry = indexOf.get((raw as TieredMatchDigestSet).seasonId);
      assertTiered(entry, `DIGEST_SET_NOT_IN_STATE:${(raw as TieredMatchDigestSet).seasonId}`);
      const set = await validateTieredDigestSet(raw, entry, suppliedRecords.get(entry.seasonId));
      rows.push(await digestRow(set));
    }
    const packShas = new Set<string>();
    for (const raw of input.rosterPacks ?? []) {
      const pack = StagedRosterPackSchema.parse(raw);
      const text = canonicalJson(pack);
      const sha = await seasonSha256Text(text);
      packShas.add(sha);
      rows.push({ scope: PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, key: sha, payload: text, sha256: sha });
    }
    // Archives: each one a kept match of a finished season, bound to its completion, on a stored or supplied pack.
    // Checked and compressed before the transaction opens (no hashing inside an IndexedDB transaction).
    const modelHash = state.currentSeason.modelHash;
    const neededRecordSeasons = new Set<string>();
    for (const raw of input.archives ?? []) {
      const seasonId = (raw as { seasonId?: string }).seasonId ?? "";
      const fixtureId = tieredArchiveFixtureId(raw as TieredMatchEventArchive);
      if (progressCompletions !== null && seasonId === currentSeasonId) {
        assertTiered(progressKept.has(fixtureId), `ARCHIVE_NOT_KEPT:${fixtureId}`);
        continue;
      }
      assertTiered(indexOf.get(seasonId)?.keptFixtureIds.includes(fixtureId), `ARCHIVE_NOT_KEPT:${fixtureId}`);
      if (!suppliedRecords.has(seasonId)) neededRecordSeasons.add(seasonId);
    }
    const storedRecords = new Map<string, CompletedTieredSeasonRecord>();
    for (const seasonId of neededRecordSeasons) storedRecords.set(seasonId, await this.loadCompletedSeason(input.saveId, seasonId, refs.get(seasonId)!));
    const packsToFind = new Set<string>();
    for (const raw of input.archives ?? []) {
      const seasonId = (raw as { seasonId: string }).seasonId;
      const fixtureId = tieredArchiveFixtureId(raw as TieredMatchEventArchive);
      const completion = progressCompletions !== null && seasonId === currentSeasonId
        ? progressCompletions.get(fixtureId)
        : completionsOfRecord(suppliedRecords.get(seasonId) ?? storedRecords.get(seasonId)!).get(fixtureId);
      assertTiered(completion, `ARCHIVE_UNKNOWN_FIXTURE:${fixtureId}`);
      const valid = await validateTieredMatchEventArchive(raw, completion, modelHash);
      if (!packShas.has(valid.rosterPackSha256)) packsToFind.add(valid.rosterPackSha256);
      rows.push(await archiveRow(valid));
    }
    if (input.preparedArchives) {
      // Checked by `readPortableV9Prepared` against this very state; bound to its hash so they cannot be reused.
      assertTiered(PREPARED_ARCHIVES.has(input.preparedArchives) && input.preparedArchives.stateSha256 === saved.stateSha256, "PREPARED_ARCHIVES_NOT_BOUND");
      for (const row of input.preparedArchives.rows) {
        if (!packShas.has(row.rosterPackSha256)) packsToFind.add(row.rosterPackSha256);
        rows.push({ scope: CAREER_MATCH_EVENTS_GZIP_SCOPE, key: row.fixtureId, payload: row.payload, sha256: row.sha256 });
      }
    }
    // Every archive the keep rule kept must be stored: those of the finished seasons this commit adds, and those of
    // the matches a match-day state has played (stage 4A). Checked inside the transaction against stored and new rows.
    const mustHaveArchive = new Set<string>(progressKept);
    for (const set of input.digestSets ?? []) for (const id of indexOf.get(set.seasonId)!.keptFixtureIds) mustHaveArchive.add(id);
    const suppliedDigestSeasons = new Set((input.digestSets ?? []).map((d) => d.seasonId));

    return this.store.readWrite(["games", "snapshots", "projections", "settings"], async (tx) => {
      const existing = (await tx.get("games", input.saveId)) as (TieredGameRecord | { recordType?: string }) | undefined;
      assertTiered(!existing || existing.recordType === TIERED_WORLD_RECORD_TYPE, "SAVE_ID_CONFLICT");
      const game = existing as TieredGameRecord | undefined;
      const lease = (await tx.get("settings", leaseKey(input.saveId))) as LeaseRow | undefined;
      assertTiered(lease && lease.ownerId === input.ownerId && lease.expiresAt > input.now, "SAVE_READ_ONLY");
      const durableRevision = game?.revision ?? 0;
      if (input.expectedRevision === null) assertTiered(!game, "SAVE_ALREADY_EXISTS");
      else assertTiered(game && durableRevision === input.expectedRevision, `SAVE_STALE_REVISION:${input.expectedRevision}:${durableRevision}`);
      assertTiered(!game || saved.revision >= game.revision, "SAVE_REVISION_DOWNGRADE");

      // Every row the state names is supplied or already stored with the hash it names.
      for (const [seasonId, sha] of refs) {
        if (suppliedRecords.has(seasonId)) continue;
        const row = (await tx.get("projections", [input.saveId, recordRows.scope, seasonId])) as TieredProjectionRow | undefined;
        assertTiered(row && storedRecordSha256(row) === sha, `RECORD_ROW_MISSING:${seasonId}`);
      }
      for (const entry of state.seasonArchiveIndex) {
        if (suppliedDigestSeasons.has(entry.seasonId)) continue;
        const row = (await tx.get("projections", [input.saveId, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, entry.seasonId])) as TieredProjectionRow | undefined;
        assertTiered(row && row.sha256 === entry.digestSetSha256, `DIGEST_ROW_MISSING:${entry.seasonId}`);
      }
      for (const sha of packsToFind) {
        const packRow = (await tx.get("projections", [input.saveId, PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, sha])) as TieredProjectionRow | undefined;
        assertTiered(packRow && packRow.sha256 === sha, `ARCHIVE_ROSTER_PACK_MISSING:${sha}`);
      }
      // The archive ceiling (ADR 042) on every stored archive row of this save, old and new.
      const archiveRows = new Map((await tx.projectionRows(input.saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE)).map((r) => [r.key, r.payload]));
      for (const row of rows) if (row.scope === CAREER_MATCH_EVENTS_GZIP_SCOPE) archiveRows.set(row.key, row.payload);
      try { assertStoredArchiveRowsWithinLimit([...archiveRows.values()].map((p) => ({ payload: p }))); } catch { throw new Error(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED); }
      for (const id of mustHaveArchive) assertTiered(archiveRows.has(id), `ARCHIVE_ROW_MISSING:${id}`);

      const serial = (game?.checkpointSerial ?? -1) + 1;
      const generation = serial % TIERED_WORLD_CHECKPOINT_GENERATIONS;
      tx.put("snapshots", { saveId: input.saveId, generation, checkpointSerial: serial, revision: saved.revision, payload, sha256: snapshotSha, createdAt: input.updatedAt } satisfies CheckpointRow);
      for (const row of rows) tx.put("projections", { saveId: input.saveId, ...row } satisfies TieredProjectionRow);
      const summary = summaryFor(input, saved);
      tx.put("games", { ...summary, recordType: TIERED_WORLD_RECORD_TYPE, schemaVersion: PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, checkpointSerial: serial, checkpointGeneration: generation } satisfies TieredGameRecord);
      if (input.setActive !== false) tx.put("settings", { key: "activeTieredWorldSaveId", value: input.saveId });
      tx.put("settings", { ...lease, expiresAt: input.now + SEASON_WRITER_LEASE_MS } satisfies LeaseRow);
      if (input.testAbortAfterWrites) throw new Error("SEASON_SAVE_INJECTED_ABORT");
      return { summary };
    });
  }

  /**
   * Loads the newest checkpoint that is whole: its payload matches its hash, the state validates, and every finished
   * season and digest row it references is present with the hash it names. Finished seasons stay rows (read them with
   * `loadCompletedSeason`); only their hashes are checked here.
   */
  async load(saveId: string): Promise<TieredWorldLoadResult | null> {
    // Read every row a candidate checkpoint names inside one read-only transaction, then check them after it.
    type Candidate = { row: CheckpointRow; parsed: unknown; records: Map<string, TieredProjectionRow | undefined>; digests: Map<string, TieredProjectionRow | undefined> };
    const read = await this.store.readOnly(["games", "snapshots", "projections"], async (tx) => {
      const game = (await tx.get("games", saveId)) as TieredGameRecord | { recordType?: string } | undefined;
      if (!game) return null;
      assertTiered(game.recordType === TIERED_WORLD_RECORD_TYPE, "SAVE_RECORD_TYPE");
      const record = game as TieredGameRecord;
      const candidates: Candidate[] = [];
      for (let generation = 0; generation < TIERED_WORLD_CHECKPOINT_GENERATIONS; generation += 1) {
        const row = (await tx.get("snapshots", [saveId, generation])) as CheckpointRow | undefined;
        if (!row || row.checkpointSerial > record.checkpointSerial) continue;
        let parsed: unknown = null;
        try { parsed = JSON.parse(row.payload); } catch { parsed = null; }
        // A match-day checkpoint (stage 4A) names its rows through the season opening it holds.
        const parsedVersion = (parsed as { worldStateVersion?: unknown } | null)?.worldStateVersion;
        const opening = parsedVersion === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION || parsedVersion === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION
          ? (parsed as { opening?: unknown }).opening : parsed;
        // Stage 4C: a world state V9 career's finished seasons are record V2 rows.
        const recordScope = (opening as { worldStateVersion?: unknown } | null)?.worldStateVersion === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION
          ? COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE : COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE;
        const refs = (opening as { completedSeasons?: { seasonId?: unknown }[] } | null)?.completedSeasons ?? [];
        const index = (opening as { seasonArchiveIndex?: { seasonId?: unknown }[] } | null)?.seasonArchiveIndex ?? [];
        const records = new Map<string, TieredProjectionRow | undefined>();
        const digests = new Map<string, TieredProjectionRow | undefined>();
        for (const ref of Array.isArray(refs) ? refs : []) if (typeof ref?.seasonId === "string") records.set(ref.seasonId, (await tx.get("projections", [saveId, recordScope, ref.seasonId])) as TieredProjectionRow | undefined);
        for (const e of Array.isArray(index) ? index : []) if (typeof e?.seasonId === "string") digests.set(e.seasonId, (await tx.get("projections", [saveId, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, e.seasonId])) as TieredProjectionRow | undefined);
        candidates.push({ row, parsed, records, digests });
      }
      return { record, candidates: candidates.sort((a, b) => b.row.checkpointSerial - a.row.checkpointSerial) };
    });
    if (read === null) return null;
    const { record, candidates } = read;
    const corrupted: number[] = [];
    for (const { row, parsed, records, digests } of candidates) {
      try {
        assertTiered(parsed !== null && (await seasonSha256Text(row.payload)) === row.sha256, "CHECKPOINT_HASH");
        const saved = await validateTieredCareerSaveState(parsed);
        assertTiered(saved.revision === row.revision, "CHECKPOINT_REVISION");
        const state = tieredSaveOpening(saved);
        for (const ref of state.completedSeasons) {
          const r = records.get(ref.seasonId);
          assertTiered(r && (await seasonSha256Text(r.payload)) === r.sha256, `RECORD_ROW:${ref.seasonId}`);
          const loadedRecord = await validateCompletedTieredSeasonRecord(JSON.parse(r.payload), ref.recordSha256);
          assertTiered(loadedRecord.completedSeasonVersion === tieredRecordScopeOf(state).version, `RECORD_VERSION:${ref.seasonId}`);
        }
        for (const entry of state.seasonArchiveIndex) {
          const r = digests.get(entry.seasonId);
          assertTiered(r && r.sha256 === entry.digestSetSha256, `DIGEST_ROW:${entry.seasonId}`);
          assertTiered((await seasonSha256Text(await gunzipBase64ToText(r.payload, MAX_ROW_TEXT_BYTES))) === r.sha256, `DIGEST_ROW_HASH:${entry.seasonId}`);
        }
        const recovered = row.checkpointSerial !== record.checkpointSerial;
        const summary = summaryFor({ saveId, kind: record.kind, title: record.title, updatedAt: recovered ? row.createdAt : record.updatedAt }, saved);
        return { summary, state: saved, recovered, recoveredFromGeneration: recovered ? row.generation : null, corruptedGenerations: corrupted };
      } catch {
        corrupted.push(row.generation);
      }
    }
    throw new Error("SEASON_SAVE_CORRUPT_NO_VALID_CHECKPOINT");
  }

  /** A finished season's record, read from its row on demand and checked against the hash the state names. */
  async loadCompletedSeason(saveId: string, seasonId: string, recordSha256: string): Promise<CompletedTieredSeasonRecord> {
    // A save keeps its records in one scope (V1 for world state V8, V2 for V9, stage 4C); the hash binds the row either way.
    const row = await this.store.readOnly(["projections"], async (tx) =>
      ((await tx.get("projections", [saveId, COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, seasonId])) ??
        (await tx.get("projections", [saveId, COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE, seasonId])))) as TieredProjectionRow | undefined;
    assertTiered(row && storedRecordSha256(row) === recordSha256, `RECORD_ROW_MISSING:${seasonId}`);
    assertTiered((await seasonSha256Text(row.payload)) === row.sha256, `RECORD_ROW_HASH:${seasonId}`);
    return validateCompletedTieredSeasonRecord(JSON.parse(row.payload), recordSha256);
  }

  /** A finished season's digests (the matches with no kept archive), checked against the state's index entry. */
  async loadDigestSet(saveId: string, entry: PersistentWorldStateV8Lifecycle3["seasonArchiveIndex"][number]): Promise<TieredMatchDigestSet> {
    const row = await this.store.readOnly(["projections"], (tx) => tx.get("projections", [saveId, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, entry.seasonId])) as TieredProjectionRow | undefined;
    assertTiered(row && row.sha256 === entry.digestSetSha256, `DIGEST_ROW_MISSING:${entry.seasonId}`);
    const text = await gunzipBase64ToText(row.payload, MAX_ROW_TEXT_BYTES);
    assertTiered((await seasonSha256Text(text)) === row.sha256, `DIGEST_ROW_HASH:${entry.seasonId}`);
    return validateTieredDigestSet(JSON.parse(text), entry);
  }

  /** One kept archive, decompressed and checked on demand (null if the match kept none). */
  async loadMatchEventArchive(saveId: string, fixtureId: string, completion: T20TierMatchCompletion | T20InternationalMatchCompletion, modelHash: string): Promise<TieredMatchEventArchive | null> {
    const row = await this.store.readOnly(["projections"], (tx) => tx.get("projections", [saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE, fixtureId])) as TieredProjectionRow | undefined;
    if (!row) return null;
    const text = await gunzipBase64ToText(row.payload, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES);
    assertTiered((await seasonSha256Text(text)) === row.sha256, `ARCHIVE_ROW_HASH:${fixtureId}`);
    return validateTieredMatchEventArchive(JSON.parse(text), completion, modelHash);
  }

  /** A stored roster pack by hash. */
  async loadRosterPack(saveId: string, sha256: string): Promise<StagedRosterPack | null> {
    const row = await this.store.readOnly(["projections"], (tx) => tx.get("projections", [saveId, PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, sha256])) as TieredProjectionRow | undefined;
    if (!row) return null;
    assertTiered((await seasonSha256Text(row.payload)) === sha256, `ROSTER_PACK_ROW:${sha256}`);
    return StagedRosterPackSchema.parse(JSON.parse(row.payload));
  }

  async listRows(saveId: string, scope: string): Promise<TieredProjectionRow[]> {
    return this.store.readOnly(["projections"], (tx) => tx.projectionRows(saveId, scope));
  }

  // ----- Export V9 and import ----------------------------------------------------------------------------------------

  /**
   * Export V9 of a save: `manifest.json` and gzip entries `game.json.gz` (the state, finished seasons by reference),
   * `completed-seasons.ndjson.gz`, `match-digests.ndjson.gz`, `lifecycle-roster-packs.ndjson.gz` and
   * `match-events.ndjson.gz` (the kept archives). Every row is checked as it is read. With the same `exportedAt` the
   * same save gives the same bytes.
   */
  async exportPortableV9(saveId: string, exportedAt: string): Promise<Uint8Array> {
    const loaded = await this.load(saveId);
    assertTiered(loaded, "EXPORT_SAVE_NOT_FOUND");
    assertTiered(!loaded.recovered, "EXPORT_REQUIRES_CURRENT_CHECKPOINT");
    assertTiered(!isTieredMatchDaySave(loaded.state), TIERED_EXPORT_REQUIRES_SEASON_OPENING);
    assertTiered(loaded.state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8);
    const state = loaded.state;
    const records: CompletedTieredSeasonRecord[] = [];
    for (const ref of state.completedSeasons) records.push(await this.loadCompletedSeason(saveId, ref.seasonId, ref.recordSha256));
    const digestSets: TieredMatchDigestSet[] = [];
    for (const entry of state.seasonArchiveIndex) digestSets.push(await this.loadDigestSet(saveId, entry));
    const archiveLines: string[] = [];
    const packShas = new Set<string>();
    for (const [i, entry] of state.seasonArchiveIndex.entries()) {
      const completions = completionsOfRecord(records[i]!);
      for (const fixtureId of entry.keptFixtureIds) {
        const archive = await this.loadMatchEventArchive(saveId, fixtureId, completions.get(fixtureId)!, state.currentSeason.modelHash);
        assertTiered(archive, `EXPORT_ARCHIVE_MISSING:${fixtureId}`);
        packShas.add(archive.rosterPackSha256);
        archiveLines.push(canonicalJson(archive));
      }
    }
    const packs: { sha256: string; rosterPack: StagedRosterPack }[] = [];
    for (const sha of [...packShas].sort()) {
      const pack = await this.loadRosterPack(saveId, sha);
      assertTiered(pack, `EXPORT_ROSTER_PACK_MISSING:${sha}`);
      packs.push({ sha256: sha, rosterPack: pack });
    }
    const ndjson = (lines: readonly string[]) => lines.map((l) => `${l}\n`).join("");
    const payloads: { name: string; text: string }[] = [
      { name: "game.json", text: canonicalJson(state) },
      { name: "completed-seasons.ndjson", text: ndjson(records.map((r) => canonicalJson(r))) },
      { name: "match-digests.ndjson", text: ndjson(digestSets.map((d) => canonicalJson(d))) },
      { name: "lifecycle-roster-packs.ndjson", text: ndjson(packs.map((p) => canonicalJson(p))) },
      { name: "match-events.ndjson", text: ndjson(archiveLines) },
    ];
    const files: Record<string, { bytes: number; sha256: string }> = {};
    const entries: { name: string; data: Uint8Array }[] = [];
    for (const p of payloads) {
      const data = encoder.encode(p.text);
      files[p.name] = { bytes: data.byteLength, sha256: await seasonSha256Text(p.text) };
      entries.push({ name: `${p.name}.gz`, data: await gzipBytes(data) });
    }
    const manifest: PersistentWorldPortableV9Manifest = PersistentWorldPortableV9ManifestSchema.parse({
      archiveVersion: PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, compression: "gzip", saveSchema: PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, exportedAt,
      summary: { ...loaded.summary, kind: loaded.summary.kind }, careerProjectionSha256: state.careerProjection.projectionSha256,
      lifecycleSha256: state.lifecycle.lifecycleSha256, economySha256: state.economy.economySha256, rosterPackHashes: packs.map((p) => p.sha256),
      matchEventArchiveCount: archiveLines.length, files, nationPackCanonicalSha256: state.worldIdentity.nationPackCanonicalSha256,
    });
    return makeZip([{ name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) }, ...entries]);
  }

  /**
   * Reads and fully validates an export V9 without writing anything: the file set, each file's size and hash, the
   * state, every finished season against its reference, every digest set against the index, every archive against its
   * completion and the keep rule, and every roster pack an archive names. Any difference refuses the whole file.
   */
  static async readPortableV9(bytes: Uint8Array): Promise<{
    manifest: PersistentWorldPortableV9Manifest; state: PersistentWorldStateV8Lifecycle3; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; archives: TieredMatchEventArchive[]; rosterPacks: StagedRosterPack[];
  }> {
    const zip = parseZip(bytes, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
    const manifestBytes = zip.get("manifest.json");
    assertTiered(manifestBytes, "IMPORT_MANIFEST_MISSING");
    const manifestRaw = JSON.parse(decoder.decode(manifestBytes)) as { archiveVersion?: unknown };
    assertTiered(manifestRaw.archiveVersion === PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, `IMPORT_ARCHIVE_VERSION:${String(manifestRaw.archiveVersion)}`);
    const manifest = PersistentWorldPortableV9ManifestSchema.parse(manifestRaw);
    const names = ["game.json", "completed-seasons.ndjson", "match-digests.ndjson", "lifecycle-roster-packs.ndjson", "match-events.ndjson"];
    assertTiered(canonicalJson(Object.keys(manifest.files).sort()) === canonicalJson([...names].sort()), "IMPORT_FILE_SET");
    assertTiered(canonicalJson([...zip.keys()].sort()) === canonicalJson(["manifest.json", ...names.map((n) => `${n}.gz`)].sort()), "IMPORT_ZIP_ENTRIES");
    const texts = new Map<string, string>();
    let expanded = 0;
    for (const name of names) {
      const data = await gunzipBytes(zip.get(`${name}.gz`)!, MAX_PORTABLE_V9_EXPANDED_BYTES - expanded);
      expanded += data.byteLength;
      const text = decoder.decode(data);
      assertTiered(data.byteLength === manifest.files[name]!.bytes && (await seasonSha256Text(text)) === manifest.files[name]!.sha256, `IMPORT_FILE_HASH:${name}`);
      texts.set(name, text);
    }
    const lines = (name: string): unknown[] => {
      const text = texts.get(name)!;
      if (text.length === 0) return [];
      assertTiered(text.endsWith("\n"), `IMPORT_NDJSON_END:${name}`);
      return text.slice(0, -1).split("\n").map((l) => { assertTiered(l.length > 0, `IMPORT_BLANK_LINE:${name}`); return JSON.parse(l) as unknown; });
    };
    const read = await validateTieredWorldState(JSON.parse(texts.get("game.json")!));
    assertTiered(read.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, `IMPORT_STATE_VERSION:${read.worldStateVersion}`);
    const state = read;
    assertTiered(
      manifest.summary.stateSha256 === state.stateSha256 && manifest.summary.revision === state.revision && manifest.summary.worldId === state.worldIdentity.worldId &&
        manifest.summary.careerId === state.careerId && manifest.summary.currentSeasonNumber === state.currentSeasonNumber &&
        manifest.summary.completedSeasonCount === state.completedSeasons.length && manifest.careerProjectionSha256 === state.careerProjection.projectionSha256 &&
        manifest.lifecycleSha256 === state.lifecycle.lifecycleSha256 && manifest.economySha256 === state.economy.economySha256 &&
        manifest.nationPackCanonicalSha256 === state.worldIdentity.nationPackCanonicalSha256,
      "IMPORT_MANIFEST_STATE_BINDING",
    );
    const recordsRaw = lines("completed-seasons.ndjson");
    assertTiered(recordsRaw.length === state.completedSeasons.length, "IMPORT_RECORD_COUNT");
    const records: CompletedTieredSeasonRecord[] = [];
    for (const [i, raw] of recordsRaw.entries()) records.push(await validateCompletedTieredSeasonRecord(raw, state.completedSeasons[i]!.recordSha256));
    const digestRaw = lines("match-digests.ndjson");
    assertTiered(digestRaw.length === state.seasonArchiveIndex.length, "IMPORT_DIGEST_SET_COUNT");
    const digestSets: TieredMatchDigestSet[] = [];
    for (const [i, raw] of digestRaw.entries()) {
      const set = await validateTieredDigestSet(raw, state.seasonArchiveIndex[i]!, records[i]!);
      for (const d of set.digests) CareerMatchDigestSchema.parse(d satisfies CareerMatchDigest);
      digestSets.push(set);
    }
    const packsRaw = lines("lifecycle-roster-packs.ndjson") as { sha256?: unknown; rosterPack?: unknown }[];
    const rosterPacks: StagedRosterPack[] = [];
    const packShas = new Set<string>();
    for (const item of packsRaw) {
      assertTiered(typeof item === "object" && item !== null && Object.keys(item).sort().join() === "rosterPack,sha256", "IMPORT_ROSTER_PACK_LINE");
      const pack = StagedRosterPackSchema.parse(item.rosterPack);
      const sha = await seasonSha256Text(canonicalJson(pack));
      assertTiered(sha === item.sha256 && !packShas.has(sha), "IMPORT_ROSTER_PACK_HASH");
      packShas.add(sha);
      rosterPacks.push(pack);
    }
    assertTiered(canonicalJson([...packShas].sort()) === canonicalJson(manifest.rosterPackHashes), "IMPORT_ROSTER_PACK_SET");
    const archivesRaw = lines("match-events.ndjson");
    const expected = state.seasonArchiveIndex.flatMap((e, i) => e.keptFixtureIds.map((id) => ({ id, season: i })));
    assertTiered(archivesRaw.length === expected.length && manifest.matchEventArchiveCount === expected.length, "IMPORT_ARCHIVE_COUNT");
    const archives: TieredMatchEventArchive[] = [];
    let storedBytes = 0;
    const usedPacks = new Set<string>();
    for (const [i, raw] of archivesRaw.entries()) {
      const { id, season } = expected[i]!;
      assertTiered(tieredArchiveFixtureId(raw as TieredMatchEventArchive) === id, `IMPORT_ARCHIVE_ORDER:${id}`);
      const archive = await validateTieredMatchEventArchive(raw, completionsOfRecord(records[season]!).get(id)!, state.currentSeason.modelHash);
      assertTiered(packShas.has(archive.rosterPackSha256), `IMPORT_ARCHIVE_ROSTER_PACK:${id}`);
      usedPacks.add(archive.rosterPackSha256);
      storedBytes += encoder.encode(await gzipToBase64(canonicalJson(archive))).byteLength;
      archives.push(archive);
    }
    assertTiered(usedPacks.size === packShas.size, "IMPORT_UNUSED_ROSTER_PACK");
    assertPersistentWorldArchiveStoredTotal(storedBytes);
    return { manifest, state, records, digestSets, archives, rosterPacks };
  }

  /**
   * Export V9 streamed (stage 4A, item 30; the ADR 044 manner): the same bytes as `exportPortableV9`, but the kept
   * archives are read one at a time, appended to a gzip stream and an incremental SHA-256, and released before the
   * next is read. Each stored row is checked by its hash and its binding to the kept fixture as it is read; its event
   * chain was checked when it was committed and is checked again by every import.
   */
  async exportPortableV9Streamed(saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
    return this.exportStreamed(saveId, exportedAt, options, "V9");
  }

  /**
   * Export V10 streamed (stage 4C): export V9's layout and manner for any 24-club save, at a season opening or after a
   * match day, world state V8 or V9. A match-day save's kept archives of the season under way follow the finished
   * seasons' archives, in play order. With the same `exportedAt` the same save gives the same bytes.
   */
  async exportPortableV10Streamed(saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
    return this.exportStreamed(saveId, exportedAt, options, "V10");
  }

  private async exportStreamed(saveId: string, exportedAt: string, options: TieredStreamedOptions, format: "V9" | "V10"): Promise<Uint8Array> {
    options.signal?.throwIfAborted();
    const loaded = await this.load(saveId);
    assertTiered(loaded, "EXPORT_SAVE_NOT_FOUND");
    assertTiered(!loaded.recovered, "EXPORT_REQUIRES_CURRENT_CHECKPOINT");
    if (format === "V9") {
      assertTiered(!isTieredMatchDaySave(loaded.state), TIERED_EXPORT_REQUIRES_SEASON_OPENING);
      assertTiered(loaded.state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8);
    }
    const saved = loaded.state;
    const state = tieredSaveOpening(saved);
    // The kept archives in file order: each finished season's, then (V10) those the season under way has kept so far.
    const kept = [
      ...state.seasonArchiveIndex.flatMap((entry) => entry.keptFixtureIds.map((fixtureId) => ({ seasonId: entry.seasonId, fixtureId }))),
      ...(isTieredMatchDaySave(saved) ? saved.progress.keepRecords.filter((r) => r.keepsArchive).map((r) => ({ seasonId: saved.progress.seasonId, fixtureId: r.fixtureId })) : []),
    ];
    const records: CompletedTieredSeasonRecord[] = [];
    for (const ref of state.completedSeasons) records.push(await this.loadCompletedSeason(saveId, ref.seasonId, ref.recordSha256));
    const digestSets: TieredMatchDigestSet[] = [];
    for (const entry of state.seasonArchiveIndex) digestSets.push(await this.loadDigestSet(saveId, entry));
    const hash = createIncrementalSha256();
    const gzip = createGzipCollector();
    const newline = encoder.encode("\n");
    const packShas = new Set<string>();
    let archiveCount = 0;
    let eventBytes = 0;
    let eventParts: Uint8Array[];
    const total = kept.length;
    try {
      for (const entry of kept) {
        {
          const fixtureId = entry.fixtureId;
          options.signal?.throwIfAborted();
          const row = await this.store.readOnly(["projections"], (tx) => tx.get("projections", [saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE, fixtureId])) as TieredProjectionRow | undefined;
          assertTiered(row, `EXPORT_ARCHIVE_MISSING:${fixtureId}`);
          const text = await gunzipBase64ToText(row.payload, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES);
          assertTiered((await seasonSha256Text(text)) === row.sha256, `ARCHIVE_ROW_HASH:${fixtureId}`);
          const head = JSON.parse(text) as { seasonId?: unknown; rosterPackSha256?: unknown; archiveVersion: string; fixtureId?: string; internationalFixtureId?: string };
          assertTiered(head.seasonId === entry.seasonId && tieredArchiveFixtureId(head) === fixtureId && typeof head.rosterPackSha256 === "string", `EXPORT_ARCHIVE_BINDING:${fixtureId}`);
          packShas.add(head.rosterPackSha256 as string);
          const bytes = encoder.encode(text);
          hash.update(bytes);
          hash.update(newline);
          eventBytes += bytes.byteLength + newline.byteLength;
          await gzip.write(bytes);
          await gzip.write(newline);
          archiveCount += 1;
          await options.onArchive?.(archiveCount, total);
        }
      }
      options.signal?.throwIfAborted();
      eventParts = (await gzip.close()).parts;
    } catch (error) {
      await gzip.abort(error);
      throw error;
    }
    const packs: { sha256: string; rosterPack: StagedRosterPack }[] = [];
    for (const sha of [...packShas].sort()) {
      const pack = await this.loadRosterPack(saveId, sha);
      assertTiered(pack, `EXPORT_ROSTER_PACK_MISSING:${sha}`);
      packs.push({ sha256: sha, rosterPack: pack });
    }
    const ndjson = (lines: readonly string[]) => lines.map((l) => `${l}\n`).join("");
    const payloads: { name: string; text: string }[] = [
      { name: "game.json", text: canonicalJson(saved) },
      { name: "completed-seasons.ndjson", text: ndjson(records.map((r) => canonicalJson(r))) },
      { name: "match-digests.ndjson", text: ndjson(digestSets.map((d) => canonicalJson(d))) },
      { name: "lifecycle-roster-packs.ndjson", text: ndjson(packs.map((p) => canonicalJson(p))) },
    ];
    const files: Record<string, { bytes: number; sha256: string }> = {};
    const entries: { name: string; parts: Uint8Array[] }[] = [];
    for (const p of payloads) {
      const data = encoder.encode(p.text);
      files[p.name] = { bytes: data.byteLength, sha256: await seasonSha256Text(p.text) };
      entries.push({ name: `${p.name}.gz`, parts: [await gzipBytes(data)] });
    }
    files["match-events.ndjson"] = { bytes: eventBytes, sha256: hash.hex() };
    entries.push({ name: "match-events.ndjson.gz", parts: eventParts });
    const manifestFields = {
      compression: "gzip", saveSchema: PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, exportedAt,
      summary: { ...loaded.summary, kind: loaded.summary.kind }, careerProjectionSha256: state.careerProjection.projectionSha256,
      lifecycleSha256: state.lifecycle.lifecycleSha256, economySha256: state.economy.economySha256, rosterPackHashes: packs.map((p) => p.sha256),
      matchEventArchiveCount: archiveCount, files, nationPackCanonicalSha256: state.worldIdentity.nationPackCanonicalSha256,
    };
    const manifest: PersistentWorldPortableV9Manifest | PersistentWorldPortableV10Manifest = format === "V9"
      ? PersistentWorldPortableV9ManifestSchema.parse({ archiveVersion: PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, ...manifestFields })
      : PersistentWorldPortableV10ManifestSchema.parse({ archiveVersion: PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION, ...manifestFields, stateVersion: saved.worldStateVersion });
    options.signal?.throwIfAborted();
    return makeZipFromParts([{ name: "manifest.json", parts: [encoder.encode(canonicalJson(manifest))] }, ...entries]);
  }

  /**
   * Reads and fully validates an export V9 as `readPortableV9` does, with the same checks in the same order and the
   * same refusal codes, but without holding every archive (stage 4A, item 30). The match-event payload is decompressed
   * twice, chunk by chunk: first to check its size, hash and lines, then to check each archive in turn and prepare its
   * stored row. The archives come back prepared for `commit`, bound to the state, not as objects.
   */
  static async readPortableV9Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
    manifest: PersistentWorldPortableV9Manifest; state: PersistentWorldStateV8Lifecycle3; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  }> {
    const read = await TieredWorldRepository.readPrepared(bytes, options, "V9");
    assertTiered(read.state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, `IMPORT_STATE_VERSION:${read.state.worldStateVersion}`);
    return { ...read, manifest: read.manifest as PersistentWorldPortableV9Manifest, state: read.state };
  }

  /**
   * Reads and fully validates an export V10 (stage 4C) as `readPortableV9Prepared` reads a V9: the same checks and
   * refusal codes, for any 24-club save state, with the kept archives of a match-day save's season under way checked
   * against the save's own completions.
   */
  static async readPortableV10Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
    manifest: PersistentWorldPortableV10Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  }> {
    const read = await TieredWorldRepository.readPrepared(bytes, options, "V10");
    return { ...read, manifest: read.manifest as PersistentWorldPortableV10Manifest };
  }

  /** The archive version a portable file's manifest names, read without validating anything else. */
  static portableArchiveVersion(bytes: Uint8Array): string {
    const zip = parseZip(bytes, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
    const manifestBytes = zip.get("manifest.json");
    assertTiered(manifestBytes, "IMPORT_MANIFEST_MISSING");
    return String((JSON.parse(decoder.decode(manifestBytes)) as { archiveVersion?: unknown }).archiveVersion);
  }

  private static async readPrepared(bytes: Uint8Array, options: TieredStreamedOptions, format: "V9" | "V10"): Promise<{
    manifest: PersistentWorldPortableV9Manifest | PersistentWorldPortableV10Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  }> {
    options.signal?.throwIfAborted();
    const zip = parseZip(bytes, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
    const manifestBytes = zip.get("manifest.json");
    assertTiered(manifestBytes, "IMPORT_MANIFEST_MISSING");
    const manifestRaw = JSON.parse(decoder.decode(manifestBytes)) as { archiveVersion?: unknown };
    const expectedVersion = format === "V9" ? PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION : PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION;
    assertTiered(manifestRaw.archiveVersion === expectedVersion, `IMPORT_ARCHIVE_VERSION:${String(manifestRaw.archiveVersion)}`);
    const manifest = format === "V9" ? PersistentWorldPortableV9ManifestSchema.parse(manifestRaw) : PersistentWorldPortableV10ManifestSchema.parse(manifestRaw);
    const names = ["game.json", "completed-seasons.ndjson", "match-digests.ndjson", "lifecycle-roster-packs.ndjson", "match-events.ndjson"];
    assertTiered(canonicalJson(Object.keys(manifest.files).sort()) === canonicalJson([...names].sort()), "IMPORT_FILE_SET");
    assertTiered(canonicalJson([...zip.keys()].sort()) === canonicalJson(["manifest.json", ...names.map((n) => `${n}.gz`)].sort()), "IMPORT_ZIP_ENTRIES");
    const texts = new Map<string, string>();
    let expanded = 0;
    for (const name of names.slice(0, -1)) {
      const data = await gunzipBytes(zip.get(`${name}.gz`)!, MAX_PORTABLE_V9_EXPANDED_BYTES - expanded);
      expanded += data.byteLength;
      const text = decoder.decode(data);
      assertTiered(data.byteLength === manifest.files[name]!.bytes && (await seasonSha256Text(text)) === manifest.files[name]!.sha256, `IMPORT_FILE_HASH:${name}`);
      texts.set(name, text);
    }
    // Pass 1 over the match events: size, hash, and the line rules of `readPortableV9` (ends with a newline, no blank line).
    const eventsName = "match-events.ndjson";
    const eventsGz = zip.get(`${eventsName}.gz`)!;
    const eventLimit = MAX_PORTABLE_V9_EXPANDED_BYTES - expanded;
    const eventHash = createIncrementalSha256();
    let eventBytes = 0;
    let lineCount = 0;
    let previousByte = 0x0a;
    let blankLine = false;
    const utf8 = new TextDecoder("utf-8", { fatal: true });
    for await (const chunk of gunzipChunks(eventsGz, eventLimit)) {
      eventHash.update(chunk);
      utf8.decode(chunk, { stream: true });
      for (let i = 0; i < chunk.byteLength; i += 1) {
        const b = chunk[i]!;
        if (b === 0x0a) {
          if (previousByte === 0x0a) blankLine = true;
          lineCount += 1;
        }
        previousByte = b;
      }
      eventBytes += chunk.byteLength;
    }
    utf8.decode();
    assertTiered(eventBytes === manifest.files[eventsName]!.bytes && eventHash.hex() === manifest.files[eventsName]!.sha256, `IMPORT_FILE_HASH:${eventsName}`);
    const lines = (name: string): unknown[] => {
      const text = texts.get(name)!;
      if (text.length === 0) return [];
      assertTiered(text.endsWith("\n"), `IMPORT_NDJSON_END:${name}`);
      return text.slice(0, -1).split("\n").map((l) => { assertTiered(l.length > 0, `IMPORT_BLANK_LINE:${name}`); return JSON.parse(l) as unknown; });
    };
    const gameRaw = JSON.parse(texts.get("game.json")!) as unknown;
    const saved: TieredCareerSaveState = format === "V9" ? await validateTieredWorldState(gameRaw) : await validateTieredCareerSaveState(gameRaw);
    if (format === "V9") assertTiered(saved.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, `IMPORT_STATE_VERSION:${saved.worldStateVersion}`);
    else assertTiered((manifest as PersistentWorldPortableV10Manifest).stateVersion === saved.worldStateVersion, "IMPORT_MANIFEST_STATE_BINDING");
    const state = tieredSaveOpening(saved);
    assertTiered(
      manifest.summary.stateSha256 === saved.stateSha256 && manifest.summary.revision === saved.revision && manifest.summary.worldId === state.worldIdentity.worldId &&
        manifest.summary.careerId === state.careerId && manifest.summary.currentSeasonNumber === state.currentSeasonNumber &&
        manifest.summary.completedSeasonCount === state.completedSeasons.length && manifest.careerProjectionSha256 === state.careerProjection.projectionSha256 &&
        manifest.lifecycleSha256 === state.lifecycle.lifecycleSha256 && manifest.economySha256 === state.economy.economySha256 &&
        manifest.nationPackCanonicalSha256 === state.worldIdentity.nationPackCanonicalSha256,
      "IMPORT_MANIFEST_STATE_BINDING",
    );
    const recordsRaw = lines("completed-seasons.ndjson");
    assertTiered(recordsRaw.length === state.completedSeasons.length, "IMPORT_RECORD_COUNT");
    const records: CompletedTieredSeasonRecord[] = [];
    for (const [i, raw] of recordsRaw.entries()) {
      const record = await validateCompletedTieredSeasonRecord(raw, state.completedSeasons[i]!.recordSha256);
      assertTiered(record.completedSeasonVersion === tieredRecordScopeOf(state).version, `IMPORT_RECORD_VERSION:${record.seasonId}`);
      records.push(record);
    }
    const digestRaw = lines("match-digests.ndjson");
    assertTiered(digestRaw.length === state.seasonArchiveIndex.length, "IMPORT_DIGEST_SET_COUNT");
    const digestSets: TieredMatchDigestSet[] = [];
    for (const [i, raw] of digestRaw.entries()) {
      const set = await validateTieredDigestSet(raw, state.seasonArchiveIndex[i]!, records[i]!);
      for (const d of set.digests) CareerMatchDigestSchema.parse(d satisfies CareerMatchDigest);
      digestSets.push(set);
    }
    const packsRaw = lines("lifecycle-roster-packs.ndjson") as { sha256?: unknown; rosterPack?: unknown }[];
    const rosterPacks: StagedRosterPack[] = [];
    const packShas = new Set<string>();
    for (const item of packsRaw) {
      assertTiered(typeof item === "object" && item !== null && Object.keys(item).sort().join() === "rosterPack,sha256", "IMPORT_ROSTER_PACK_LINE");
      const pack = StagedRosterPackSchema.parse(item.rosterPack);
      const sha = await seasonSha256Text(canonicalJson(pack));
      assertTiered(sha === item.sha256 && !packShas.has(sha), "IMPORT_ROSTER_PACK_HASH");
      packShas.add(sha);
      rosterPacks.push(pack);
    }
    assertTiered(canonicalJson([...packShas].sort()) === canonicalJson(manifest.rosterPackHashes), "IMPORT_ROSTER_PACK_SET");
    if (eventBytes > 0) {
      assertTiered(previousByte === 0x0a, `IMPORT_NDJSON_END:${eventsName}`);
      assertTiered(!blankLine, `IMPORT_BLANK_LINE:${eventsName}`);
    }
    // The kept archives: each finished season's, then (V10, a match-day save) those of the season under way, in play order.
    const progressKept = isTieredMatchDaySave(saved) ? saved.progress.keepRecords.filter((r) => r.keepsArchive).map((r) => ({ id: r.fixtureId, season: records.length })) : [];
    const expected = [...state.seasonArchiveIndex.flatMap((e, i) => e.keptFixtureIds.map((id) => ({ id, season: i }))), ...progressKept];
    assertTiered(lineCount === expected.length && manifest.matchEventArchiveCount === expected.length, "IMPORT_ARCHIVE_COUNT");
    // Pass 2: each archive in turn, checked as `readPortableV9` checks it, then its stored row prepared and the archive released.
    const rows: { fixtureId: string; payload: string; sha256: string; rosterPackSha256: string }[] = [];
    const completions = [...records.map((r) => completionsOfRecord(r)), ...(isTieredMatchDaySave(saved) ? [completionsOfProgress(saved)] : [])];
    let storedBytes = 0;
    const usedPacks = new Set<string>();
    let i = 0;
    for await (const line of ndjsonLines(gunzipChunks(eventsGz, eventLimit))) {
      options.signal?.throwIfAborted();
      const { id, season } = expected[i]!;
      const raw = JSON.parse(decoder.decode(line)) as unknown;
      assertTiered(tieredArchiveFixtureId(raw as TieredMatchEventArchive) === id, `IMPORT_ARCHIVE_ORDER:${id}`);
      const archive = await validateTieredMatchEventArchive(raw, completions[season]!.get(id)!, state.currentSeason.modelHash);
      assertTiered(packShas.has(archive.rosterPackSha256), `IMPORT_ARCHIVE_ROSTER_PACK:${id}`);
      usedPacks.add(archive.rosterPackSha256);
      const row = await archiveRow(archive);
      storedBytes += encoder.encode(row.payload).byteLength;
      rows.push({ fixtureId: id, payload: row.payload, sha256: row.sha256, rosterPackSha256: archive.rosterPackSha256 });
      i += 1;
      await options.onArchive?.(i, expected.length);
    }
    assertTiered(i === expected.length, "IMPORT_ARCHIVE_COUNT");
    assertTiered(usedPacks.size === packShas.size, "IMPORT_UNUSED_ROSTER_PACK");
    assertPersistentWorldArchiveStoredTotal(storedBytes);
    const preparedArchives: PreparedTieredArchives = { stateSha256: saved.stateSha256, rows };
    PREPARED_ARCHIVES.add(preparedArchives);
    return { manifest, state: saved, records, digestSets, preparedArchives, rosterPacks };
  }

  /**
   * Imports an export V9 or V10 (stage 4C) as a new save, read with `readPortableV9Prepared` or `readPortableV10Prepared`
   * by the archive version its manifest names. Nothing is written unless the whole file validates.
   */
  async importPortableStreamed(
    bytes: Uint8Array, input: { saveId: string; title: string; ownerId: string; now: number; updatedAt: string }, options: TieredStreamedOptions = {},
  ): Promise<{ summary: TieredWorldSaveSummary }> {
    const v10 = TieredWorldRepository.portableArchiveVersion(bytes) === PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION;
    const read = await TieredWorldRepository.readPrepared(bytes, options, v10 ? "V10" : "V9");
    options.signal?.throwIfAborted();
    assertTiered(await this.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
    return this.commit({
      saveId: input.saveId, kind: "IMPORTED", title: input.title, expectedRevision: null, state: read.state, ownerId: input.ownerId, now: input.now,
      updatedAt: input.updatedAt, completedRecords: read.records, digestSets: read.digestSets, preparedArchives: read.preparedArchives, rosterPacks: read.rosterPacks,
    });
  }

  /** Imports an export V9 as `importPortableV9` does, reading it with `readPortableV9Prepared` (stage 4A, item 30). */
  async importPortableV9Streamed(
    bytes: Uint8Array, input: { saveId: string; title: string; ownerId: string; now: number; updatedAt: string }, options: TieredStreamedOptions = {},
  ): Promise<{ summary: TieredWorldSaveSummary }> {
    const read = await TieredWorldRepository.readPortableV9Prepared(bytes, options);
    options.signal?.throwIfAborted();
    assertTiered(await this.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
    return this.commit({
      saveId: input.saveId, kind: "IMPORTED", title: input.title, expectedRevision: null, state: read.state, ownerId: input.ownerId, now: input.now,
      updatedAt: input.updatedAt, completedRecords: read.records, digestSets: read.digestSets, preparedArchives: read.preparedArchives, rosterPacks: read.rosterPacks,
    });
  }

  /** Imports an export V9 as a new save (kind IMPORTED). Nothing is written unless the whole file validates. */
  async importPortableV9(bytes: Uint8Array, input: { saveId: string; title: string; ownerId: string; now: number; updatedAt: string }): Promise<{ summary: TieredWorldSaveSummary }> {
    const read = await TieredWorldRepository.readPortableV9(bytes);
    assertTiered(await this.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
    return this.commit({
      saveId: input.saveId, kind: "IMPORTED", title: input.title, expectedRevision: null, state: read.state, ownerId: input.ownerId, now: input.now,
      updatedAt: input.updatedAt, completedRecords: read.records, digestSets: read.digestSets, archives: read.archives, rosterPacks: read.rosterPacks,
    });
  }
}
