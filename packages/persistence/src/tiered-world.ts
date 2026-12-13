import {
  canonicalJson, CareerMatchDigestSchema, compareCodePoints, CompletedLifecycleModelMatchEventArchiveSchema, LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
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
  PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V10_VERSION, PersistentWorldPortableV11ManifestSchema,
  PersistentWorldStateV10CoreSchema, PersistentWorldStateV10MatchDayStoredSchema, PersistentWorldStateV10Schema, TIERED_OPENING_CHECKPOINT_VERSION,
  TIERED_SEASON_HISTORY_ROW_SCOPE, TIERED_SEASON_HISTORY_VERSION, TIERED_STORED_OPENING_ROW_SCOPE, TIERED_STORED_OPENING_VERSION, TieredOpeningCheckpointSchema,
  TieredSeasonHistoryIndexEntrySchema, TieredSeasonHistorySchema, type PersistentWorldPortableV11Manifest, type PersistentWorldStateV10,
  type PersistentWorldStateV10MatchDay, type TieredOpeningCheckpoint, type TieredSeasonHistory, type TieredStoredOpening,
  CLUB_CASH_LEDGER_ENTRY_V2_VERSION, PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION,
  PersistentWorldPortableV12ManifestSchema, PersistentWorldStateV11CoreSchema, PersistentWorldStateV11MatchDayStoredSchema, PersistentWorldStateV11Schema,
  TIERED_STORED_OPENING_V2_VERSION, TieredScoutingStateV1CoreSchema, type PersistentWorldPortableV12Manifest, type PersistentWorldStateV11,
  type PersistentWorldStateV11MatchDay,
} from "@lcxxvi/contracts/tiered";
import { indexZip, makeZip, makeZipFromParts, parseZip, zipSourceOf, type ZipSource } from "./archive.js";
import { createGzipCollector, createIncrementalSha256, gunzipStreamChunks, ndjsonLines } from "./streaming.js";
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
  // Stage 5E: world state V10 has V9's fields and checks; only its storage differs.
  // Stage 7A: world state V11 has V10's fields and checks, with economy V3 and the scouting state.
  const v9 = version === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION;
  const v10 = version === PERSISTENT_WORLD_STATE_V10_VERSION;
  const v11 = version === PERSISTENT_WORLD_STATE_V11_VERSION;
  assertTiered(version === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION || v9 || v10 || v11, `STATE_VERSION_UNSUPPORTED:${String(version)}`);
  const state: TieredOpeningState = v11 ? PersistentWorldStateV11Schema.parse(raw) : v10 ? PersistentWorldStateV10Schema.parse(raw) : v9 ? PersistentWorldStateV9Schema.parse(raw) : PersistentWorldStateV8Lifecycle3Schema.parse(raw);
  const { stateSha256, ...core } = state;
  const coreSchema = v11 ? PersistentWorldStateV11CoreSchema : v10 ? PersistentWorldStateV10CoreSchema : v9 ? PersistentWorldStateV9CoreSchema : PersistentWorldStateV8Lifecycle3CoreSchema;
  assertTiered((await sha256Of(coreSchema.parse(core))) === stateSha256, "STATE_HASH_MISMATCH");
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
    // Stage 7A: a V11 career's cash ledger keeps its V1 entries and adds V2 entries (the only ones that may be scouting fees).
    const entryVersionOk = entry.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_VERSION || (v11 && entry.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_V2_VERSION);
    assertTiered(entryVersionOk && entry.sequence === i + 1 && entry.prevEntrySha256 === prev, `CASH_LEDGER_CHAIN:${i}`);
    assertTiered((await sha256Of(entryCore)) === entrySha256, `CASH_LEDGER_HASH:${i}`);
    const before = balances.get(entry.teamId);
    assertTiered(before !== undefined && before + entry.creditK - entry.debitK === entry.balanceAfterK && entry.balanceAfterK >= 0, `CASH_LEDGER_BALANCE:${i}`);
    balances.set(entry.teamId, entry.balanceAfterK);
    prev = entrySha256;
  }
  for (const b of cash.balances) assertTiered(balances.get(b.teamId) === b.balanceK, `CASH_BALANCE:${b.teamId}`);
  if (v11) await validateScoutingBindings(state as PersistentWorldStateV11);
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

/**
 * Stage 7A: a V11 opening's scouting state: its hash, its season, one entry per club of the world in team id order, each
 * club's fee the fee of its level in the rules it holds and equal to the club's scouting fees of this season in the cash
 * ledger, and each club's knowledge: one entry for every player at a club or a free agent, by player id, matches seen
 * within the rules' cap and each range's low at most its high. (The rules themselves, and that every range holds the
 * player's true rating, are checked by the game when the season is played.)
 */
async function validateScoutingBindings(state: PersistentWorldStateV11): Promise<void> {
  const { scoutingSha256, ...core } = state.scouting;
  assertTiered((await sha256Of(TieredScoutingStateV1CoreSchema.parse(core))) === scoutingSha256, "SCOUTING_HASH_MISMATCH");
  assertTiered(core.seasonNumber === state.currentSeasonNumber, "SCOUTING_SEASON");
  const teams = state.lifecycle.activeWorld.teams.map((t) => t.teamId).sort(compareCodePoints);
  assertTiered(core.clubs.map((c) => c.teamId).join() === teams.join(), "SCOUTING_CLUBS");
  const fees = new Map<string, number>();
  for (const e of state.economy.cash.ledger) if (e.type === "SCOUTING_FEE" && e.seasonNumber === state.currentSeasonNumber) fees.set(e.teamId, (fees.get(e.teamId) ?? 0) + e.debitK);
  const live = [...state.lifecycle.activeWorld.players.map((p) => p.playerId), ...state.economy.freeAgents.map((f) => f.playerId)].sort(compareCodePoints);
  for (const club of core.clubs) {
    assertTiered(core.config.levels.find((l) => l.level === club.level)?.feeK === club.feeK && (fees.get(club.teamId) ?? 0) === club.feeK, `SCOUTING_FEE:${club.teamId}`);
    assertTiered(club.known.length === live.length, `SCOUTING_KNOWN:${club.teamId}`);
    club.known.forEach((e, i) => assertTiered(
      e[0] === live[i] && e[1] <= core.config.matchesSeenCap && e[2] <= e[3] && e[4] <= e[5] && e[6] <= e[7] && e[8] <= e[9],
      `SCOUTING_KNOWN:${club.teamId}:${e[0]}`,
    ));
  }
}

/** A 24-club career as saved: at a season's opening, or after a match day (stage 4A); world state V8 or V9 (stage 4C). */
export type TieredCareerSaveState = TieredOpeningState | TieredMatchDayState;

export function isTieredMatchDaySave(state: TieredCareerSaveState): state is TieredMatchDayState {
  return isMatchDayVersion(state.worldStateVersion);
}

const isMatchDayVersion = (version: unknown) =>
  version === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION ||
  version === PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION;

/** Stage 7A: world state V11 is stored as V10 is (an opening row a season, history rows, a match day by its progress). */
const storedAsV10 = (version: unknown) => version === PERSISTENT_WORLD_STATE_V10_VERSION || version === PERSISTENT_WORLD_STATE_V11_VERSION;

/** The season-opening state a save belongs to (the save itself at an opening). */
export function tieredSaveOpening(state: TieredCareerSaveState): TieredOpeningState {
  return isTieredMatchDaySave(state) ? state.opening : state;
}

/**
 * Stage 4C: the row scope and record version of a save's finished seasons. A world state V8 career keeps
 * `COMPLETED_TIERED_SEASON_RECORD_V1` rows; a V9 career keeps `COMPLETED_TIERED_SEASON_RECORD_V2` rows.
 */
export function tieredRecordScopeOf(opening: TieredOpeningState): { scope: string; version: CompletedTieredSeasonRecord["completedSeasonVersion"] } {
  return recordsAreV2(opening.worldStateVersion)
    ? { scope: COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_V2_VERSION }
    : { scope: COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_VERSION };
}

/** World states V9, V10 (stage 5E) and V11 (stage 7A) keep record V2 rows. */
const recordsAreV2 = (version: unknown) => version === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION || storedAsV10(version);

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
  assertTiered(isMatchDayVersion(version), `STATE_VERSION_UNSUPPORTED:${String(version)}`);
  let state: TieredMatchDayState;
  let opening: TieredOpeningState;
  if (version === PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION) {
    // Stage 5E: the hash covers the progress, the revision and the opening's hash; the opening is checked on its own.
    // Stage 7A: a V11 match-day save is stored the same way, beside a V11 opening.
    const v11 = version === PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION;
    const { opening: rawOpening, ...rest } = raw as Record<string, unknown>;
    const stored = v11 ? PersistentWorldStateV11MatchDayStoredSchema.parse(rest) : PersistentWorldStateV10MatchDayStoredSchema.parse(rest);
    const { stateSha256, ...core } = stored;
    assertTiered((await sha256Of(core)) === stateSha256, "MATCH_DAY_STATE_HASH_MISMATCH");
    opening = await validateTieredWorldState(rawOpening);
    const openingVersion = v11 ? PERSISTENT_WORLD_STATE_V11_VERSION : PERSISTENT_WORLD_STATE_V10_VERSION;
    assertTiered(opening.worldStateVersion === openingVersion && opening.stateSha256 === stored.openingStateSha256, "MATCH_DAY_OPENING_BINDING");
    state = v11
      ? { ...(stored as Omit<PersistentWorldStateV11MatchDay, "opening">), opening: opening as PersistentWorldStateV11 } satisfies PersistentWorldStateV11MatchDay
      : { ...(stored as Omit<PersistentWorldStateV10MatchDay, "opening">), opening: opening as PersistentWorldStateV10 } satisfies PersistentWorldStateV10MatchDay;
  } else {
    state = v9 ? PersistentWorldStateV9MatchDaySchema.parse(raw) : PersistentWorldStateV8MatchDaySchema.parse(raw);
    const { stateSha256, ...core } = state;
    assertTiered((await sha256Of(v9 ? PersistentWorldStateV9MatchDayCoreSchema.parse(core) : PersistentWorldStateV8MatchDayCoreSchema.parse(core))) === stateSha256, "MATCH_DAY_STATE_HASH_MISMATCH");
    opening = await validateTieredWorldState(state.opening);
  }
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
  const managedTier = opening.controlledTeamId === null ? null : season.tiers.find((t) => t.teamIds.includes(opening.controlledTeamId!))!.tierId;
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
  return isMatchDayVersion(version) ? validateTieredMatchDayState(raw) : validateTieredWorldState(raw);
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
  /** Stage 5F: a streamed import's rows, prepared and checked as its file was read for this state. */
  preparedImport?: PreparedTieredImport;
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
/**
 * Stage 5F: the rows a streamed import has stored as it read and checked its file (finished seasons, digest sets, roster
 * packs and archives, each prepared exactly as `commit` would prepare it), named by scope and key, with the roster
 * packs the archives use. Only the streamed import makes these, bound to the state they were checked against; the
 * commit then writes the save that names them.
 */
type PreparedTieredImport = Readonly<{ stateSha256: string; rows: readonly PreparedRow[]; packs: readonly string[] }>;
const PREPARED_IMPORTS = new WeakSet<object>();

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

// ----- Stage 5E: world state V10's storage ---------------------------------------------------------------------------

/** Export V10 holds world state V8 or V9; a world state V10 career is exported as V11 (stage 5E). */
export const TIERED_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9 = "LC_TIERED_WORLD_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9";
/** Export V11 holds only world state V10 (stage 5E). */
export const TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10 = "LC_TIERED_WORLD_EXPORT_V11_REQUIRES_WORLD_STATE_V10";
export const TIERED_EXPORT_V12_REQUIRES_WORLD_STATE_V11 = "LC_TIERED_WORLD_EXPORT_V12_REQUIRES_WORLD_STATE_V11";
type PortableFormat = "V9" | "V10" | "V11" | "V12";
type PortableManifest = PersistentWorldPortableV9Manifest | PersistentWorldPortableV10Manifest | PersistentWorldPortableV11Manifest | PersistentWorldPortableV12Manifest;

/** The rows a world state V10 season opening is stored as: the opening without its history, and one row a finished season. */
type StoredOpeningRows = { opening: PreparedRow; history: PreparedRow[] };

/**
 * Splits a world state V10 season opening into its stored rows (stage 5E). Finished season k's history row holds the
 * players who retired after season k and the economy ledger entries of season k; the stored opening keeps the rest,
 * with the ledger entries of the season under way. Joining the rows again gives the opening back exactly (checked
 * here, entry by entry), so the rows are a pure function of the state and the state's own hash binds them.
 */
async function storedOpeningRowsOf(opening: PersistentWorldStateV10 | PersistentWorldStateV11): Promise<StoredOpeningRows> {
  const current = opening.currentSeasonNumber;
  const histories: TieredSeasonHistory[] = opening.completedSeasons.map((ref, i) => ({
    historyVersion: TIERED_SEASON_HISTORY_VERSION, seasonId: ref.seasonId, seasonNumber: i + 1, retiredPlayers: [], economyLedger: [],
  }));
  for (const r of opening.lifecycle.retiredPlayers) {
    assertTiered(r.retiredAfterSeasonNumber < current, `SEASON_HISTORY_RETIRED:${r.playerId}`);
    histories[r.retiredAfterSeasonNumber - 1]!.retiredPlayers.push(r);
  }
  const ledger = opening.economy.ledger;
  let split = 0;
  while (split < ledger.length && ledger[split]!.seasonNumber < current) {
    histories[ledger[split]!.seasonNumber - 1]!.economyLedger.push(ledger[split]!);
    split += 1;
  }
  const live = ledger.slice(split);
  const joined = joinSeasonHistory(histories, live);
  assertTiered(
    joined.retiredPlayers.length === opening.lifecycle.retiredPlayers.length && joined.retiredPlayers.every((r, i) => r === opening.lifecycle.retiredPlayers[i]) &&
      joined.ledger.length === ledger.length && joined.ledger.every((e, i) => e === ledger[i]),
    "SEASON_HISTORY_ORDER",
  );
  const history: PreparedRow[] = [];
  const index: TieredStoredOpening["seasonHistory"] = [];
  for (const h of histories) {
    const text = canonicalJson(h);
    const sha256 = await seasonSha256Text(text);
    history.push({ scope: TIERED_SEASON_HISTORY_ROW_SCOPE, key: h.seasonId, payload: text, sha256 });
    index.push({ seasonId: h.seasonId, seasonNumber: h.seasonNumber, retiredPlayerCount: h.retiredPlayers.length, economyLedgerEntryCount: h.economyLedger.length, historySha256: sha256 });
  }
  const { retiredPlayers: _retired, ...lifecycle } = opening.lifecycle;
  void _retired;
  // Stage 7A: a V11 opening is stored opening V2, in the same rows and the same shape.
  const stored = {
    storedOpeningVersion: opening.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION ? TIERED_STORED_OPENING_V2_VERSION : TIERED_STORED_OPENING_VERSION,
    state: { ...opening, lifecycle, economy: { ...opening.economy, ledger: live } }, seasonHistory: index,
  };
  const text = canonicalJson(stored);
  return { opening: { scope: TIERED_STORED_OPENING_ROW_SCOPE, key: opening.stateSha256, payload: text, sha256: await seasonSha256Text(text) }, history };
}

/** The retired players (by player id, as the lifecycle keeps them) and the ledger (in order) of finished seasons' rows and the live ledger. */
function joinSeasonHistory(histories: readonly TieredSeasonHistory[], live: readonly TieredStoredOpening["state"]["economy"]["ledger"][number][]) {
  return {
    retiredPlayers: histories.flatMap((h) => h.retiredPlayers).sort((a, b) => compareCodePoints(a.playerId, b.playerId)),
    ledger: [...histories.flatMap((h) => h.economyLedger), ...live],
  };
}

/**
 * The opening a stored opening row and its history rows give back (stage 5E): each row checked by its hash and its
 * place in the opening's history index, then joined. The caller validates the result as a world state V10 and checks
 * its hash against the checkpoint's reference.
 */
async function openingFromStoredRows(openingRow: TieredProjectionRow | undefined, historyRows: ReadonlyMap<string, TieredProjectionRow | undefined>): Promise<unknown> {
  assertTiered(openingRow && (await seasonSha256Text(openingRow.payload)) === openingRow.sha256, "STORED_OPENING_ROW");
  const raw = JSON.parse(openingRow.payload) as Record<string, unknown>;
  assertTiered(
    Object.keys(raw).sort().join() === "seasonHistory,state,storedOpeningVersion" &&
      (raw.storedOpeningVersion === TIERED_STORED_OPENING_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V2_VERSION) &&
      typeof raw.state === "object" && raw.state !== null &&
      // Stage 7A: stored opening V1 holds a V10 opening and V2 a V11 opening.
      (raw.state as { worldStateVersion?: unknown }).worldStateVersion ===
        (raw.storedOpeningVersion === TIERED_STORED_OPENING_V2_VERSION ? PERSISTENT_WORLD_STATE_V11_VERSION : PERSISTENT_WORLD_STATE_V10_VERSION),
    "STORED_OPENING_SHAPE",
  );
  const index = TieredSeasonHistoryIndexEntrySchema.array().parse(raw.seasonHistory);
  const histories: TieredSeasonHistory[] = [];
  for (const [i, entry] of index.entries()) {
    const row = historyRows.get(entry.seasonId);
    assertTiered(entry.seasonNumber === i + 1 && row && row.sha256 === entry.historySha256 && (await seasonSha256Text(row.payload)) === row.sha256, `SEASON_HISTORY_ROW:${entry.seasonId}`);
    const history = TieredSeasonHistorySchema.parse(JSON.parse(row.payload));
    assertTiered(
      history.seasonId === entry.seasonId && history.seasonNumber === entry.seasonNumber && history.retiredPlayers.length === entry.retiredPlayerCount &&
        history.economyLedger.length === entry.economyLedgerEntryCount,
      `SEASON_HISTORY_BINDING:${entry.seasonId}`,
    );
    histories.push(history);
  }
  const state = raw.state as { lifecycle?: Record<string, unknown>; economy?: Record<string, unknown> };
  assertTiered(typeof state.lifecycle === "object" && state.lifecycle !== null && !("retiredPlayers" in state.lifecycle), "STORED_OPENING_LIFECYCLE");
  assertTiered(typeof state.economy === "object" && state.economy !== null && Array.isArray(state.economy.ledger), "STORED_OPENING_ECONOMY");
  const joined = joinSeasonHistory(histories, state.economy.ledger as TieredStoredOpening["state"]["economy"]["ledger"]);
  return { ...state, lifecycle: { ...state.lifecycle, retiredPlayers: joined.retiredPlayers }, economy: { ...state.economy, ledger: joined.ledger } };
}

/** The finished-season ids a stored opening row's history index names, read without hashing (inside a transaction). */
function historySeasonIdsOf(openingRow: TieredProjectionRow | undefined): string[] {
  try {
    const index = (JSON.parse(openingRow!.payload) as { seasonHistory?: { seasonId?: unknown }[] }).seasonHistory;
    return Array.isArray(index) ? index.map((e) => e?.seasonId).filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * The opening hash a world state V10 checkpoint names, read from the start of its canonical JSON without parsing it:
 * an opening checkpoint (`checkpointVersion` first) or a match-day checkpoint (`openingStateSha256` first). Null for
 * any other checkpoint.
 */
function openingShaOfCheckpoint(payload: string): string | null {
  const match = /^\{(?:"checkpointVersion":"LC_TIERED_OPENING_CHECKPOINT_V1",)?"openingStateSha256":"([0-9a-f]{64})"/.exec(payload);
  return match ? match[1]! : null;
}

/** Each store's V10 openings already stored, by save: the opening object to its stored row's hash (stage 5E). */
const STORED_OPENINGS = new WeakMap<TieredWorldStore, WeakMap<object, Map<string, string>>>();
const STORED_OPENING_ROW_MISSING = "STORED_OPENING_ROW_MISSING";

export class TieredWorldRepository {
  constructor(readonly store: TieredWorldStore) {}

  private storedOpenings(opening: object): Map<string, string> {
    let byOpening = STORED_OPENINGS.get(this.store);
    if (!byOpening) STORED_OPENINGS.set(this.store, (byOpening = new WeakMap()));
    let bySave = byOpening.get(opening);
    if (!bySave) byOpening.set(opening, (bySave = new Map()));
    return bySave;
  }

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
    try {
      return await this.commitOnce(input);
    } catch (error) {
      // Stage 5E: an opening this store had stored for the save is gone; store it again (once).
      if (!(error instanceof Error) || error.message !== STORED_OPENING_ROW_MISSING) throw error;
      const saved = await validateTieredCareerSaveState(input.state);
      this.storedOpenings(tieredSaveOpening(saved)).delete(input.saveId);
      return this.commitOnce(input);
    }
  }

  private async commitOnce(input: TieredWorldCommit): Promise<{ summary: TieredWorldSaveSummary }> {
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
    // Stage 5E: a world state V10 checkpoint names its opening by hash; the opening is stored once, as rows.
    const v10Opening = state.worldStateVersion === PERSISTENT_WORLD_STATE_V10_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION ? state : null;
    let checkpoint: unknown = saved;
    let openingRows: StoredOpeningRows | null = null;
    let openingRowSha: string | null = null;
    if (v10Opening) {
      if (isTieredMatchDaySave(saved)) {
        const { opening: _opening, ...stored } = saved as PersistentWorldStateV10MatchDay | PersistentWorldStateV11MatchDay;
        void _opening;
        checkpoint = stored;
      } else {
        checkpoint = {
          checkpointVersion: TIERED_OPENING_CHECKPOINT_VERSION, seasonId: currentSeasonId, openingStateSha256: v10Opening.stateSha256, revision: v10Opening.revision,
        } satisfies TieredOpeningCheckpoint;
      }
      openingRowSha = this.storedOpenings(v10Opening).get(input.saveId) ?? null;
      if (openingRowSha === null) {
        openingRows = await storedOpeningRowsOf(v10Opening);
        openingRowSha = openingRows.opening.sha256;
      }
    }
    const payload = canonicalJson(checkpoint);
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
    const prepared = input.preparedImport;
    assertTiered(!prepared || (PREPARED_IMPORTS.has(prepared) && prepared.stateSha256 === saved.stateSha256), "PREPARED_IMPORT_NOT_BOUND");
    const preparedKeys = (scope: string) => new Set((prepared?.rows ?? []).filter((r) => r.scope === scope).map((r) => r.key));
    for (const raw of input.digestSets ?? []) {
      const entry = indexOf.get((raw as TieredMatchDigestSet).seasonId);
      assertTiered(entry, `DIGEST_SET_NOT_IN_STATE:${(raw as TieredMatchDigestSet).seasonId}`);
      const set = await validateTieredDigestSet(raw, entry, suppliedRecords.get(entry.seasonId));
      rows.push(await digestRow(set));
    }
    const packShas = preparedKeys(PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE);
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
    for (const sha of prepared?.packs ?? []) if (!packShas.has(sha)) packsToFind.add(sha);
    if (input.preparedArchives) {
      const preparedArchives = input.preparedArchives;
      // Checked by `readPortableV9Prepared` against this very state; bound to its hash so they cannot be reused.
      assertTiered(PREPARED_ARCHIVES.has(preparedArchives) && preparedArchives.stateSha256 === saved.stateSha256, "PREPARED_ARCHIVES_NOT_BOUND");
      for (const row of preparedArchives.rows) {
        if (!packShas.has(row.rosterPackSha256)) packsToFind.add(row.rosterPackSha256);
        rows.push({ scope: CAREER_MATCH_EVENTS_GZIP_SCOPE, key: row.fixtureId, payload: row.payload, sha256: row.sha256 });
      }
    }
    // Every archive the keep rule kept must be stored: those of the finished seasons this commit adds, and those of
    // the matches a match-day state has played (stage 4A). Checked inside the transaction against stored and new rows.
    const mustHaveArchive = new Set<string>(progressKept);
    const suppliedDigestSeasons = new Set([...(input.digestSets ?? []).map((d) => d.seasonId), ...preparedKeys(TIERED_MATCH_DIGEST_SET_ROW_SCOPE)]);
    for (const seasonId of suppliedDigestSeasons) for (const id of indexOf.get(seasonId)!.keptFixtureIds) mustHaveArchive.add(id);
    const preparedSeasons = preparedKeys(recordRows.scope);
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
        if (suppliedRecords.has(seasonId) || preparedSeasons.has(seasonId)) continue;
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
      // The archive ceiling (ADR 042) on every stored archive row of this save, old and new. A streamed import's file
      // was checked against it as it was read, and its rows are already stored (stage 5F).
      if (!prepared) {
        const archiveRows = new Map((await tx.projectionRows(input.saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE)).map((r) => [r.key, r.payload]));
        for (const row of rows) if (row.scope === CAREER_MATCH_EVENTS_GZIP_SCOPE) archiveRows.set(row.key, row.payload);
        try { assertStoredArchiveRowsWithinLimit([...archiveRows.values()].map((p) => ({ payload: p }))); } catch { throw new Error(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED); }
        for (const id of mustHaveArchive) assertTiered(archiveRows.has(id), `ARCHIVE_ROW_MISSING:${id}`);
      }

      const serial = (game?.checkpointSerial ?? -1) + 1;
      const generation = serial % TIERED_WORLD_CHECKPOINT_GENERATIONS;
      if (v10Opening) {
        // Stage 5E: history rows are written once and never change; the opening row is written once for each opening.
        if (openingRows) {
          for (const row of openingRows.history) {
            const stored = (await tx.get("projections", [input.saveId, row.scope, row.key])) as TieredProjectionRow | undefined;
            if (stored) assertTiered(stored.sha256 === row.sha256, `SEASON_HISTORY_ROW_CONFLICT:${row.key}`);
            else tx.put("projections", { saveId: input.saveId, ...row } satisfies TieredProjectionRow);
          }
          tx.put("projections", { saveId: input.saveId, ...openingRows.opening } satisfies TieredProjectionRow);
        } else {
          const stored = (await tx.get("projections", [input.saveId, TIERED_STORED_OPENING_ROW_SCOPE, v10Opening.stateSha256])) as TieredProjectionRow | undefined;
          assertTiered(stored && stored.sha256 === openingRowSha, STORED_OPENING_ROW_MISSING);
        }
        // The checkpoint this one replaces in the ring: its opening row goes when no other checkpoint names it.
        const replaced = (await tx.get("snapshots", [input.saveId, generation])) as CheckpointRow | undefined;
        const old = replaced ? openingShaOfCheckpoint(replaced.payload) : null;
        if (old !== null && old !== v10Opening.stateSha256) {
          let named = false;
          for (let g = 0; g < TIERED_WORLD_CHECKPOINT_GENERATIONS; g += 1) {
            if (g === generation) continue;
            const other = (await tx.get("snapshots", [input.saveId, g])) as CheckpointRow | undefined;
            if (other && openingShaOfCheckpoint(other.payload) === old) named = true;
          }
          if (!named) tx.delete("projections", [input.saveId, TIERED_STORED_OPENING_ROW_SCOPE, old]);
        }
      }
      tx.put("snapshots", { saveId: input.saveId, generation, checkpointSerial: serial, revision: saved.revision, payload, sha256: snapshotSha, createdAt: input.updatedAt } satisfies CheckpointRow);
      for (const row of rows) tx.put("projections", { saveId: input.saveId, ...row } satisfies TieredProjectionRow);
      const summary = summaryFor(input, saved);
      tx.put("games", { ...summary, recordType: TIERED_WORLD_RECORD_TYPE, schemaVersion: PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, checkpointSerial: serial, checkpointGeneration: generation } satisfies TieredGameRecord);
      if (input.setActive !== false) tx.put("settings", { key: "activeTieredWorldSaveId", value: input.saveId });
      tx.put("settings", { ...lease, expiresAt: input.now + SEASON_WRITER_LEASE_MS } satisfies LeaseRow);
      if (input.testAbortAfterWrites) throw new Error("SEASON_SAVE_INJECTED_ABORT");
      return { summary };
    }).then((result) => {
      if (v10Opening) this.storedOpenings(v10Opening).set(input.saveId, openingRowSha!);
      return result;
    });
  }

  /**
   * Loads the newest checkpoint that is whole: its payload matches its hash, the state validates, and every finished
   * season and digest row it references is present with the hash it names. Finished seasons stay rows (read them with
   * `loadCompletedSeason`); only their hashes are checked here.
   */
  async load(saveId: string): Promise<TieredWorldLoadResult | null> {
    // Read every row a candidate checkpoint names inside one read-only transaction, then check them after it.
    type Candidate = {
      row: CheckpointRow; parsed: unknown; records: Map<string, TieredProjectionRow | undefined>; digests: Map<string, TieredProjectionRow | undefined>;
      /** Stage 5E: a world state V10 checkpoint's opening row and its history rows. */
      v10: { openingSha256: string; opening: TieredProjectionRow | undefined; history: Map<string, TieredProjectionRow | undefined> } | null;
    };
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
        // Stage 5E: a world state V10 checkpoint names its opening by hash; the opening is its stored row's state.
        const v10OpeningSha = typeof row.payload === "string" ? openingShaOfCheckpoint(row.payload) : null;
        let v10: Candidate["v10"] = null;
        let opening: unknown;
        if (v10OpeningSha !== null) {
          const openingRow = (await tx.get("projections", [saveId, TIERED_STORED_OPENING_ROW_SCOPE, v10OpeningSha])) as TieredProjectionRow | undefined;
          const history = new Map<string, TieredProjectionRow | undefined>();
          for (const seasonId of historySeasonIdsOf(openingRow)) history.set(seasonId, (await tx.get("projections", [saveId, TIERED_SEASON_HISTORY_ROW_SCOPE, seasonId])) as TieredProjectionRow | undefined);
          v10 = { openingSha256: v10OpeningSha, opening: openingRow, history };
          try { opening = (JSON.parse(openingRow?.payload ?? "null") as { state?: unknown } | null)?.state ?? null; } catch { opening = null; }
        } else {
          opening = isMatchDayVersion(parsedVersion) ? (parsed as { opening?: unknown }).opening : parsed;
        }
        // Stage 4C: a world state V9 career's finished seasons are record V2 rows (and V10's, stage 5E).
        const recordScope = recordsAreV2((opening as { worldStateVersion?: unknown } | null)?.worldStateVersion)
          ? COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE : COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE;
        const refs = (opening as { completedSeasons?: { seasonId?: unknown }[] } | null)?.completedSeasons ?? [];
        const index = (opening as { seasonArchiveIndex?: { seasonId?: unknown }[] } | null)?.seasonArchiveIndex ?? [];
        const records = new Map<string, TieredProjectionRow | undefined>();
        const digests = new Map<string, TieredProjectionRow | undefined>();
        for (const ref of Array.isArray(refs) ? refs : []) if (typeof ref?.seasonId === "string") records.set(ref.seasonId, (await tx.get("projections", [saveId, recordScope, ref.seasonId])) as TieredProjectionRow | undefined);
        for (const e of Array.isArray(index) ? index : []) if (typeof e?.seasonId === "string") digests.set(e.seasonId, (await tx.get("projections", [saveId, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, e.seasonId])) as TieredProjectionRow | undefined);
        candidates.push({ row, parsed, records, digests, v10 });
      }
      return { record, candidates: candidates.sort((a, b) => b.row.checkpointSerial - a.row.checkpointSerial) };
    });
    if (read === null) return null;
    const { record, candidates } = read;
    const corrupted: number[] = [];
    for (const { row, parsed, records, digests, v10 } of candidates) {
      try {
        assertTiered(parsed !== null && (await seasonSha256Text(row.payload)) === row.sha256, "CHECKPOINT_HASH");
        let saved: TieredCareerSaveState;
        if (v10) {
          // Stage 5E: the opening from its rows, checked whole, then bound to the checkpoint by its hash.
          const opening = await validateTieredWorldState(await openingFromStoredRows(v10.opening, v10.history));
          assertTiered(storedAsV10(opening.worldStateVersion) && opening.stateSha256 === v10.openingSha256, "CHECKPOINT_OPENING_BINDING");
          if ((parsed as { checkpointVersion?: unknown }).checkpointVersion === TIERED_OPENING_CHECKPOINT_VERSION) {
            const ref = TieredOpeningCheckpointSchema.parse(parsed);
            assertTiered(ref.seasonId === opening.currentSeason.seasonId && ref.revision === opening.revision, "CHECKPOINT_OPENING_BINDING");
            saved = opening;
          } else {
            const v11 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION;
            saved = await validateTieredMatchDayState({ ...(v11 ? PersistentWorldStateV11MatchDayStoredSchema : PersistentWorldStateV10MatchDayStoredSchema).parse(parsed), opening });
          }
          this.storedOpenings(opening).set(saveId, v10.opening!.sha256);
        } else {
          saved = await validateTieredCareerSaveState(parsed);
        }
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

  /**
   * Export V11 streamed (stage 5E): export V10's layout and manner for a world state V10 career. `game.json` holds the
   * whole state (a match-day save with its whole opening), so the file does not depend on how the save stores it.
   */
  async exportPortableV11Streamed(saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
    return this.exportStreamed(saveId, exportedAt, options, "V11");
  }

  /**
   * Export V12 streamed (stage 7A): export V11's layout and manner for a world state V11 career (scouting). The archive
   * version and manifest state version are new; the entries are the same.
   */
  async exportPortableV12Streamed(saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
    return this.exportStreamed(saveId, exportedAt, options, "V12");
  }

  /** Stage 5E and 7A: a save's export in the version its world state takes: V12 for V11, V11 for V10, V10 otherwise. */
  async exportPortableCurrentStreamed(saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
    const game = await this.store.readOnly(["games"], (tx) => tx.get("games", saveId)) as TieredGameRecord | undefined;
    assertTiered(game, "EXPORT_SAVE_NOT_FOUND");
    const latest = await this.store.readOnly(["snapshots"], (tx) => tx.get("snapshots", [saveId, game.checkpointGeneration])) as CheckpointRow | undefined;
    const stored = latest !== undefined && openingShaOfCheckpoint(latest.payload) !== null;
    return this.exportStreamed(saveId, exportedAt, options, stored ? "STORED" : "V10");
  }

  private async exportStreamed(saveId: string, exportedAt: string, options: TieredStreamedOptions, asked: "V9" | "V10" | "V11" | "V12" | "STORED"): Promise<Uint8Array> {
    options.signal?.throwIfAborted();
    const loaded = await this.load(saveId);
    // "STORED": a save kept with an opening checkpoint (world state V10 or V11) takes V11 or V12 by its opening's version.
    const format: "V9" | "V10" | "V11" | "V12" = asked === "STORED" && loaded
      ? (tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION ? "V12" : "V11")
      : asked === "STORED" ? "V11" : asked;
    assertTiered(loaded, "EXPORT_SAVE_NOT_FOUND");
    assertTiered(!loaded.recovered, "EXPORT_REQUIRES_CURRENT_CHECKPOINT");
    if (format === "V9") {
      assertTiered(!isTieredMatchDaySave(loaded.state), TIERED_EXPORT_REQUIRES_SEASON_OPENING);
      assertTiered(loaded.state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8);
    }
    const isV10State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V10_VERSION;
    const isV11State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION;
    if (format === "V10") assertTiered(!isV10State && !isV11State, TIERED_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9);
    if (format === "V11") assertTiered(isV10State, TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10);
    if (format === "V12") assertTiered(isV11State, TIERED_EXPORT_V12_REQUIRES_WORLD_STATE_V11);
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
    const manifest: PortableManifest = format === "V9"
      ? PersistentWorldPortableV9ManifestSchema.parse({ archiveVersion: PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, ...manifestFields })
      : format === "V10"
        ? PersistentWorldPortableV10ManifestSchema.parse({ archiveVersion: PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION, ...manifestFields, stateVersion: saved.worldStateVersion })
        : format === "V11"
          ? PersistentWorldPortableV11ManifestSchema.parse({ archiveVersion: PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION, ...manifestFields, stateVersion: saved.worldStateVersion })
          : PersistentWorldPortableV12ManifestSchema.parse({ archiveVersion: PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION, ...manifestFields, stateVersion: saved.worldStateVersion });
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

  /** Reads and fully validates an export V11 (stage 5E) as `readPortableV10Prepared` reads a V10, for a world state V10 save. */
  static async readPortableV11Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
    manifest: PersistentWorldPortableV11Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  }> {
    const read = await TieredWorldRepository.readPrepared(bytes, options, "V11");
    return { ...read, manifest: read.manifest as PersistentWorldPortableV11Manifest };
  }

  /** Reads and fully validates an export V12 (stage 7A) as `readPortableV11Prepared` reads a V11, for a world state V11 save. */
  static async readPortableV12Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
    manifest: PersistentWorldPortableV12Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  }> {
    const read = await TieredWorldRepository.readPrepared(bytes, options, "V12");
    return { ...read, manifest: read.manifest as PersistentWorldPortableV12Manifest };
  }

  /** The archive version a portable file's manifest names, read without validating anything else. */
  static portableArchiveVersion(bytes: Uint8Array): string {
    const zip = parseZip(bytes, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
    const manifestBytes = zip.get("manifest.json");
    assertTiered(manifestBytes, "IMPORT_MANIFEST_MISSING");
    return String((JSON.parse(decoder.decode(manifestBytes)) as { archiveVersion?: unknown }).archiveVersion);
  }

  /** Stage 5F: a portable file's entry index and manifest, read from bytes or from the file itself, copying no entry. */
  private static async openPortable(input: Uint8Array | Blob) {
    const source = zipSourceOf(input);
    const zip = await indexZip(source, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
    const at = zip.get("manifest.json");
    assertTiered(at, "IMPORT_MANIFEST_MISSING");
    const manifestRaw = JSON.parse(decoder.decode(await source.read(at.start, at.start + at.size))) as { archiveVersion?: unknown };
    return { source, zip, manifestRaw };
  }

  private static async readPrepared(bytes: Uint8Array, options: TieredStreamedOptions, format: PortableFormat): Promise<{
    manifest: PortableManifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  }> {
    options.signal?.throwIfAborted();
    const { prepared: _prepared, archives, ...read } = await TieredWorldRepository.readPortable(await TieredWorldRepository.openPortable(bytes), options, format);
    void _prepared;
    return { ...read, preparedArchives: archives };
  }

  /**
   * Reads and checks a portable file. Without `stage` it hands back the finished seasons, digest sets, roster packs and
   * archives as checked objects and prepared archive rows. With `stage` (stage 5F, the streamed import) each item's
   * stored row is prepared as `commit` would prepare it and handed to `stage` about 8 MiB at a time, and every
   * decompressed text, parsed object and row is let go once it is checked and stored, so the import holds little more
   * than the state.
   */
  private static async readPortable(opened: { source: ZipSource; zip: Map<string, { start: number; size: number }>; manifestRaw: { archiveVersion?: unknown } }, options: TieredStreamedOptions, format: PortableFormat, stage?: (rows: PreparedRow[]) => Promise<void>): Promise<{
    manifest: PortableManifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
    digestSets: TieredMatchDigestSet[]; prepared: PreparedTieredImport; archives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  }> {
    const { source, zip, manifestRaw } = opened;
    const keep = !stage;
    const expectedVersion = format === "V9" ? PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION : format === "V10" ? PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION
      : format === "V11" ? PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION : PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION;
    assertTiered(manifestRaw.archiveVersion === expectedVersion, `IMPORT_ARCHIVE_VERSION:${String(manifestRaw.archiveVersion)}`);
    const manifest: PortableManifest = format === "V9" ? PersistentWorldPortableV9ManifestSchema.parse(manifestRaw)
      : format === "V10" ? PersistentWorldPortableV10ManifestSchema.parse(manifestRaw)
        : format === "V11" ? PersistentWorldPortableV11ManifestSchema.parse(manifestRaw) : PersistentWorldPortableV12ManifestSchema.parse(manifestRaw);
    const names = ["game.json", "completed-seasons.ndjson", "match-digests.ndjson", "lifecycle-roster-packs.ndjson", "match-events.ndjson"];
    assertTiered(canonicalJson(Object.keys(manifest.files).sort()) === canonicalJson([...names].sort()), "IMPORT_FILE_SET");
    assertTiered(canonicalJson([...zip.keys()].sort()) === canonicalJson(["manifest.json", ...names.map((n) => `${n}.gz`)].sort()), "IMPORT_ZIP_ENTRIES");
    const entry = (name: string) => { const e = zip.get(`${name}.gz`)!; return [e.start, e.start + e.size] as const; };
    // Each payload is checked first, then decompressed again when it is read (stage 5F), so no two are held at once.
    const limits = new Map<string, number>();
    const bytesOf = async (name: string) => gunzipBytes(await source.read(...entry(name)), limits.get(name)!);
    let expanded = 0;
    for (const name of names.slice(0, -1)) {
      limits.set(name, MAX_PORTABLE_V9_EXPANDED_BYTES - expanded);
      const data = await bytesOf(name);
      expanded += data.byteLength;
      assertTiered(data.byteLength === manifest.files[name]!.bytes && (await seasonSha256Text(decoder.decode(data))) === manifest.files[name]!.sha256, `IMPORT_FILE_HASH:${name}`);
    }
    // Pass 1 over the match events: size, hash, and the line rules of `readPortableV9` (ends with a newline, no blank line).
    const eventsName = "match-events.ndjson";
    const events = () => source.stream(...entry(eventsName));
    const eventLimit = MAX_PORTABLE_V9_EXPANDED_BYTES - expanded;
    const eventHash = createIncrementalSha256();
    let eventBytes = 0;
    let lineCount = 0;
    let previousByte = 0x0a;
    let blankLine = false;
    const utf8 = new TextDecoder("utf-8", { fatal: true });
    for await (const chunk of gunzipStreamChunks(events(), eventLimit)) {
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
    const lines = async (name: string): Promise<unknown[]> => {
      const text = decoder.decode(await bytesOf(name));
      if (text.length === 0) return [];
      assertTiered(text.endsWith("\n"), `IMPORT_NDJSON_END:${name}`);
      return text.slice(0, -1).split("\n").map((l) => { assertTiered(l.length > 0, `IMPORT_BLANK_LINE:${name}`); return JSON.parse(l) as unknown; });
    };
    const saved: TieredCareerSaveState = format === "V9"
      ? await validateTieredWorldState(JSON.parse(decoder.decode(await bytesOf("game.json"))))
      : await validateTieredCareerSaveState(JSON.parse(decoder.decode(await bytesOf("game.json"))));
    if (format === "V9") assertTiered(saved.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, `IMPORT_STATE_VERSION:${saved.worldStateVersion}`);
    else assertTiered((manifest as PersistentWorldPortableV10Manifest | PersistentWorldPortableV11Manifest | PersistentWorldPortableV12Manifest).stateVersion === saved.worldStateVersion, "IMPORT_MANIFEST_STATE_BINDING");
    const state = tieredSaveOpening(saved);
    assertTiered(
      manifest.summary.stateSha256 === saved.stateSha256 && manifest.summary.revision === saved.revision && manifest.summary.worldId === state.worldIdentity.worldId &&
        manifest.summary.careerId === state.careerId && manifest.summary.currentSeasonNumber === state.currentSeasonNumber &&
        manifest.summary.completedSeasonCount === state.completedSeasons.length && manifest.careerProjectionSha256 === state.careerProjection.projectionSha256 &&
        manifest.lifecycleSha256 === state.lifecycle.lifecycleSha256 && manifest.economySha256 === state.economy.economySha256 &&
        manifest.nationPackCanonicalSha256 === state.worldIdentity.nationPackCanonicalSha256,
      "IMPORT_MANIFEST_STATE_BINDING",
    );
    // With `stage`, each item's stored row is prepared here, as `commit` would prepare it, and stored in batches.
    const stored: PreparedRow[] = [];
    let batch: PreparedRow[] = [];
    let batchBytes = 0;
    const store = async (row: PreparedRow | null) => {
      if (row) { stored.push(row); batch.push(row); batchBytes += row.payload.length; }
      if (batch.length === 0 || (row && batchBytes < 1 << 23)) return;
      await stage!(batch);
      for (const r of batch) r.payload = "";
      batch = [];
      batchBytes = 0;
    };
    const recordScope = tieredRecordScopeOf(state);
    const recordsRaw = await lines("completed-seasons.ndjson");
    assertTiered(recordsRaw.length === state.completedSeasons.length, "IMPORT_RECORD_COUNT");
    let records: CompletedTieredSeasonRecord[] = [];
    for (const [i, raw] of recordsRaw.entries()) {
      recordsRaw[i] = null;
      const record = await validateCompletedTieredSeasonRecord(raw, state.completedSeasons[i]!.recordSha256);
      assertTiered(record.completedSeasonVersion === recordScope.version, `IMPORT_RECORD_VERSION:${record.seasonId}`);
      records.push(record);
      if (!keep) { const text = canonicalJson(record); await store({ scope: recordScope.scope, key: record.seasonId, payload: text, sha256: await seasonSha256Text(text) }); }
    }
    const digestRaw = await lines("match-digests.ndjson");
    assertTiered(digestRaw.length === state.seasonArchiveIndex.length, "IMPORT_DIGEST_SET_COUNT");
    const digestSets: TieredMatchDigestSet[] = [];
    for (const [i, raw] of digestRaw.entries()) {
      const set = await validateTieredDigestSet(raw, state.seasonArchiveIndex[i]!, records[i]!);
      for (const d of set.digests) CareerMatchDigestSchema.parse(d satisfies CareerMatchDigest);
      if (keep) digestSets.push(set); else await store(await digestRow(set));
    }
    const packsRaw = (await lines("lifecycle-roster-packs.ndjson")) as ({ sha256?: unknown; rosterPack?: unknown } | null)[];
    const rosterPacks: StagedRosterPack[] = [];
    const packShas = new Set<string>();
    for (const [i, item] of packsRaw.entries()) {
      packsRaw[i] = null;
      assertTiered(typeof item === "object" && item !== null && Object.keys(item).sort().join() === "rosterPack,sha256", "IMPORT_ROSTER_PACK_LINE");
      const pack = StagedRosterPackSchema.parse(item.rosterPack);
      const text = canonicalJson(pack);
      const sha = await seasonSha256Text(text);
      assertTiered(sha === item.sha256 && !packShas.has(sha), "IMPORT_ROSTER_PACK_HASH");
      packShas.add(sha);
      if (keep) rosterPacks.push(pack); else await store({ scope: PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, key: sha, payload: text, sha256: sha });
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
    // Each kept archive's completion; without `keep`, the finished seasons themselves are let go here.
    const completions = [...records.map((r) => completionsOfRecord(r)), ...(isTieredMatchDaySave(saved) ? [completionsOfProgress(saved)] : [])];
    const completionOf = expected.map(({ id, season }) => completions[season]!.get(id)!);
    completions.length = 0;
    if (!keep) records = [];
    // Pass 2: each archive in turn, checked as `readPortableV9` checks it, then its stored row prepared and the archive released.
    const rows: PreparedRow[] = [];
    const packs: string[] = [];
    let storedBytes = 0;
    const usedPacks = new Set<string>();
    let i = 0;
    for await (const line of ndjsonLines(gunzipStreamChunks(events(), eventLimit))) {
      options.signal?.throwIfAborted();
      const { id } = expected[i]!;
      const raw = JSON.parse(decoder.decode(line)) as unknown;
      assertTiered(tieredArchiveFixtureId(raw as TieredMatchEventArchive) === id, `IMPORT_ARCHIVE_ORDER:${id}`);
      const archive = await validateTieredMatchEventArchive(raw, completionOf[i]!, state.currentSeason.modelHash);
      assertTiered(packShas.has(archive.rosterPackSha256), `IMPORT_ARCHIVE_ROSTER_PACK:${id}`);
      usedPacks.add(archive.rosterPackSha256);
      const row = await archiveRow(archive);
      storedBytes += row.payload.length; // base64: one byte a character
      if (keep) rows.push(row); else await store(row);
      packs.push(archive.rosterPackSha256);
      i += 1;
      await options.onArchive?.(i, expected.length);
    }
    assertTiered(i === expected.length, "IMPORT_ARCHIVE_COUNT");
    assertTiered(usedPacks.size === packShas.size, "IMPORT_UNUSED_ROSTER_PACK");
    assertPersistentWorldArchiveStoredTotal(storedBytes);
    if (!keep) await store(null);
    const archives: PreparedTieredArchives = { stateSha256: saved.stateSha256, rows: rows.map((r, k) => ({ fixtureId: r.key, payload: r.payload, sha256: r.sha256, rosterPackSha256: packs[k]! })) };
    PREPARED_ARCHIVES.add(archives);
    const prepared: PreparedTieredImport = { stateSha256: saved.stateSha256, rows: stored, packs };
    PREPARED_IMPORTS.add(prepared);
    return { manifest, state: saved, records, digestSets, prepared, archives, rosterPacks };
  }

  /**
   * Imports an export V9, V10 (stage 4C) or V11 (stage 5E) as a new save, read with `readPortableV9Prepared` or `readPortableV10Prepared`
   * by the archive version its manifest names. No save exists unless the whole file validates. Stage 5F: the file may be
   * a `Blob` (the browser's `File`), read in pieces; its rows are stored as it is read and checked, under a save id no
   * save names until the commit writes the game record, and deleted again if any check or the commit fails.
   */
  async importPortableStreamed(
    bytes: Uint8Array | Blob, input: { saveId: string; title: string; ownerId: string; now: number; updatedAt: string }, options: TieredStreamedOptions = {},
  ): Promise<{ summary: TieredWorldSaveSummary; state: TieredCareerSaveState }> {
    const opened = await TieredWorldRepository.openPortable(bytes);
    const archiveVersion = String(opened.manifestRaw.archiveVersion);
    const format: PortableFormat = archiveVersion === PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION ? "V12"
      : archiveVersion === PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION ? "V11" : archiveVersion === PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION ? "V10" : "V9";
    options.signal?.throwIfAborted();
    // Stage 5F: the rows are stored as the file is read and checked, under a save id no save names until the commit
    // writes its game record. If anything fails they are deleted again; a save already at this id is never touched.
    const staged: PreparedRow[] = [];
    try {
      const read = await TieredWorldRepository.readPortable(opened, options, format, async (rows) => {
        await this.store.readWrite(["games", "projections"], async (tx) => {
          assertTiered(!(await tx.get("games", input.saveId)), "SAVE_ALREADY_EXISTS");
          for (const row of rows) tx.put("projections", { saveId: input.saveId, ...row } satisfies TieredProjectionRow);
        });
        staged.push(...rows);
      });
      options.signal?.throwIfAborted();
      assertTiered(await this.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
      const { summary } = await this.commit({
        saveId: input.saveId, kind: "IMPORTED", title: input.title, expectedRevision: null, state: read.state, ownerId: input.ownerId, now: input.now,
        updatedAt: input.updatedAt, preparedImport: read.prepared,
      });
      // The state the import checked and stored, so a caller need not load it straight back.
      return { summary, state: read.state };
    } catch (error) {
      if (staged.length > 0) await this.store.readWrite(["projections"], async (tx) => { for (const r of staged) tx.delete("projections", [input.saveId, r.scope, r.key]); }).catch(() => undefined);
      throw error;
    }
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
