import {
  canonicalJson, compareCodePoints, CompletedLifecycleModelMatchEventArchiveSchema, LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  LimitedOversMomentEventSchema, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES, MOMENT_EVENT_TYPE, StagedRosterPackSchema, type CompletedLifecycleModelMatchEventArchive, type StagedRosterPack,
} from "@lcxxvi/contracts";
import {
  CLUB_CASH_LEDGER_ENTRY_VERSION, COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE, CompletedInternationalMatchEventArchiveCoreSchema,
  CompletedInternationalMatchEventArchiveSchema, CompletedTieredSeasonRecordCoreSchema, CompletedTieredSeasonRecordSchema,
  INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION, PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION,
  PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, PersistentWorldStateV8Lifecycle3CoreSchema,
  PersistentWorldStateV8Lifecycle3Schema, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, TieredCareerProjectionCoreSchema, TieredMatchDigestSetSchema,
  TieredSeasonStateCoreSchema, TieredWorldSaveSummarySchema, type CompletedInternationalMatchEventArchive, type CompletedTieredSeasonRecord,
  type PersistentWorldStateV8Lifecycle3, type T20InternationalMatchCompletion,
  type T20TierMatchCompletion, type TieredMatchDigestSet, type TieredWorldSaveSummary,
  PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION, PersistentWorldStateV8MatchDayCoreSchema, PersistentWorldStateV8MatchDaySchema,
  COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, COMPLETED_TIERED_SEASON_RECORD_V2_VERSION, COMPLETED_TIERED_SEASON_RECORD_VERSION,
  CompletedTieredSeasonRecordV2CoreSchema, CompletedTieredSeasonRecordV2Schema,
  PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION,
  PersistentWorldStateV9CoreSchema, PersistentWorldStateV9MatchDayCoreSchema, PersistentWorldStateV9MatchDaySchema, PersistentWorldStateV9Schema,
  type TieredMatchDayState, type TieredOpeningState,
  PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V10_VERSION,
  PersistentWorldStateV10CoreSchema, PersistentWorldStateV10MatchDayStoredSchema, PersistentWorldStateV10Schema, TIERED_OPENING_CHECKPOINT_VERSION,
  TIERED_SEASON_HISTORY_ROW_SCOPE, TIERED_SEASON_HISTORY_VERSION, TIERED_STORED_OPENING_ROW_SCOPE, TIERED_STORED_OPENING_VERSION, TieredOpeningCheckpointSchema,
  TieredSeasonHistoryIndexEntrySchema, TieredSeasonHistorySchema, type PersistentWorldStateV10,
  type PersistentWorldStateV10MatchDay, type TieredOpeningCheckpoint, type TieredSeasonHistory, type TieredStoredOpening,
  CLUB_CASH_LEDGER_ENTRY_V2_VERSION, PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION,
  PersistentWorldStateV11CoreSchema, PersistentWorldStateV11MatchDayStoredSchema, PersistentWorldStateV11Schema,
  TIERED_STORED_OPENING_V2_VERSION, TieredScoutingStateV1CoreSchema, type PersistentWorldStateV11, type PersistentWorldStateV11MatchDay,
  CLUB_CASH_LEDGER_ENTRY_V3_VERSION, PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V12_VERSION, PersistentWorldStateV12CoreSchema,
  PersistentWorldStateV12MatchDayStoredSchema, PersistentWorldStateV12Schema, TIERED_STORED_OPENING_V3_VERSION, TieredAuctionRecordV1CoreSchema,
  type PersistentWorldStateV12, type PersistentWorldStateV12MatchDay,
  PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V13_VERSION, PersistentWorldStateV13CoreSchema, PersistentWorldStateV13MatchDayStoredSchema,
  PersistentWorldStateV13Schema, TIERED_STORED_OPENING_V4_VERSION, TieredScoutingStateV2CoreSchema, type PersistentWorldStateV13, type PersistentWorldStateV13MatchDay,
  PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V14_VERSION, PersistentWorldStateV14CoreSchema, PersistentWorldStateV14MatchDayStoredSchema,
  PersistentWorldStateV14Schema, TIERED_STORED_OPENING_V5_VERSION, TieredRenewalRecordV1CoreSchema, type PersistentWorldStateV14, type PersistentWorldStateV14MatchDay,
  PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, PersistentWorldStateV15CoreSchema, PersistentWorldStateV15MatchDayStoredSchema,
  PersistentWorldStateV15Schema, TIERED_STORED_OPENING_V6_VERSION, TieredRenewalRecordV2CoreSchema, TieredMoraleStateV1CoreSchema, MAX_TIERED_FRIENDS, MAX_TIERED_RIVALS,
  type PersistentWorldStateV15, type PersistentWorldStateV15MatchDay,
  PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V16_VERSION, PersistentWorldStateV16CoreSchema, PersistentWorldStateV16MatchDayStoredSchema,
  PersistentWorldStateV16Schema, TIERED_STORED_OPENING_V7_VERSION, type PersistentWorldStateV16, type PersistentWorldStateV16MatchDay,
  PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION, PersistentWorldStateV17CoreSchema, PersistentWorldStateV17MatchDayStoredSchema,
  PersistentWorldStateV17Schema, TIERED_STORED_OPENING_V8_VERSION, TieredMoraleStateV2CoreSchema, TieredRenewalRecordV3CoreSchema, TIERED_TRAIT_CHANGE_KEPT_SEASONS,
  type PersistentWorldStateV17, type PersistentWorldStateV17MatchDay,
  PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION, PersistentWorldStateV18CoreSchema, PersistentWorldStateV18MatchDayStoredSchema,
  PersistentWorldStateV18Schema, TIERED_STORED_OPENING_V9_VERSION, TieredMoraleStateV3CoreSchema, TieredPressRecordV1CoreSchema,
  type PersistentWorldStateV18, type PersistentWorldStateV18MatchDay,
  COMPLETED_TIERED_SEASON_RECORD_V3_ROW_SCOPE, COMPLETED_TIERED_SEASON_RECORD_V3_VERSION, CompletedTieredSeasonRecordV3CoreSchema, CompletedTieredSeasonRecordV3Schema,
  PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V20_VERSION, PersistentWorldStateV20CoreSchema, PersistentWorldStateV20MatchDayStoredSchema,
  PersistentWorldStateV20Schema, T20TierMatchCompletionV3CoreSchema, TIERED_STORED_OPENING_V11_VERSION, tierFixturePlayed, type PersistentWorldStateV20,
  type PersistentWorldStateV20MatchDay, type T20TierMatchCompletionV3, type TieredSeasonCompletion,
  PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V21_VERSION, PersistentWorldStateV21CoreSchema, PersistentWorldStateV21MatchDayStoredSchema,
  PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V22_VERSION, PersistentWorldStateV22CoreSchema, PersistentWorldStateV22MatchDayStoredSchema,
  PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V24_VERSION, PersistentWorldStateV24CoreSchema, PersistentWorldStateV24MatchDayStoredSchema,
  PersistentWorldStateV24Schema, TIERED_STORED_OPENING_V14_VERSION, type PersistentWorldStateV24, type PersistentWorldStateV24MatchDay,
  PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, PersistentWorldStateV26CoreSchema, PersistentWorldStateV26MatchDayStoredSchema,
  PersistentWorldStateV26Schema, TIERED_STORED_OPENING_V16_VERSION, type PersistentWorldStateV26, type PersistentWorldStateV26MatchDay,
  COMPLETED_TIERED_SEASON_RECORD_V4_ROW_SCOPE, COMPLETED_TIERED_SEASON_RECORD_V4_VERSION, CompletedInternationalReviewsMatchEventArchiveCoreSchema,
  CompletedInternationalReviewsMatchEventArchiveSchema, CompletedTieredReviewsMatchEventArchiveCoreSchema, CompletedTieredReviewsMatchEventArchiveSchema,
  CompletedTieredSeasonRecordV4CoreSchema, CompletedTieredSeasonRecordV4Schema, INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION,
  PERSISTENT_WORLD_STATE_V27_VERSION, PersistentWorldStateV27CoreSchema, PersistentWorldStateV27MatchDayStoredSchema, PersistentWorldStateV27Schema,
  PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V28_VERSION, PersistentWorldStateV28CoreSchema, PersistentWorldStateV28MatchDayStoredSchema,
  PersistentWorldStateV28Schema, TIERED_STORED_OPENING_V18_VERSION, TieredSeasonStateV5CoreSchema, type PersistentWorldStateV28, type PersistentWorldStateV28MatchDay,
  TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION, TIERED_STORED_OPENING_V17_VERSION, TieredSeasonStateV4CoreSchema, type CompletedInternationalReviewsMatchEventArchive,
  type CompletedTieredReviewsMatchEventArchive, type PersistentWorldStateV27, type PersistentWorldStateV27MatchDay,
  PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V25_VERSION, PersistentWorldStateV25CoreSchema, PersistentWorldStateV25MatchDayStoredSchema,
  PersistentWorldStateV25Schema, TIERED_STORED_OPENING_V15_VERSION, type PersistentWorldStateV25, type PersistentWorldStateV25MatchDay,
  PersistentWorldStateV22Schema, TIERED_STORED_OPENING_V13_VERSION, type PersistentWorldStateV22, type PersistentWorldStateV22MatchDay,
  PersistentWorldStateV21Schema, TIERED_STORED_OPENING_V12_VERSION, tieredUserOrderProblem, type PersistentWorldStateV21, type PersistentWorldStateV21MatchDay, type TieredUserOrderV1,
  PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V19_VERSION, PersistentWorldStateV19CoreSchema, PersistentWorldStateV19MatchDayStoredSchema,
  PersistentWorldStateV19Schema, TIERED_STORED_OPENING_V10_VERSION, type PersistentWorldStateV19, type PersistentWorldStateV19MatchDay,
  PERSISTENT_WORLD_IDENTITY_V3_VERSION, TIERED_WORLD_EDIT_SET_ROW_SCOPE, WorldEditSetV1CoreSchema, WorldEditSetV1Schema, type WorldEditSetV1,
} from "@lcxxvi/contracts/tiered";
import { PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED, assertStoredArchiveRowsWithinLimit } from "./persistent-world.js";
import { CAREER_MATCH_EVENTS_GZIP_SCOPE, SEASON_WRITER_LEASE_MS, gunzipBase64ToText, seasonSha256Text } from "./season.js";
import {
  PREPARED_ARCHIVES, PREPARED_IMPORTS, archiveRow, assertTiered, digestRow, openingShaOfCheckpoint, tieredArchiveFixtureId,
  type CheckpointRow, type PreparedRow, type PreparedTieredArchives, type PreparedTieredImport,
} from "./tiered-internal.js";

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
const MAX_ROW_TEXT_BYTES = 64 * 1024 * 1024;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
const encoder = new TextEncoder();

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
  // Step 6: world state V12 has V11's fields and checks, with economy V4 (cash ledger entries V3: auction signing fees)
  // and the record of the last auction.
  // Stage 7D: world state V13 has V12's fields and checks, with the scouting state V2 (targets, their fees in the ledger).
  // Stage 7F: world state V14 has V13's fields and checks, with the record of the managed club's last renewals.
  // Stage 8A: world state V15 has V14's fields and checks, with the morale state (and renewal records V2).
  // The name layer: world state V16 has V15's fields and checks, with a reference to the name layer (presentation only).
  // Stage 8B: world state V17 has V15's fields and checks, with morale state V2 (traits), renewal records V3 and the
  // name layer reference or null.
  // Stage 8C: world state V18 has V17's fields and checks, with morale state V3 (press reason codes).
  // Stage E2b: world state V19 has V18's fields and checks, with identity V2 or V3 and lifecycle V3 or V4.
  // Stage 9B: world state V20 has V19's fields and checks, with the weather rules it plays by.
  // World state V21 has V20's fields and checks, with the remembered batting order.
  // World state V22 has V21's fields and checks, with either name layer (or none) and the career's star players (or none).
  // World state V24 has V22's fields and checks (its internationals are captained by fixture captain V3).
  // World state V25 has V24's fields and checks, with the abilities list (or none) and the second star pack (or none).
  // World state V26 has V25's fields and checks (its club fixtures are captained by fixture captain V3 too).
  // World state V27 has V26's fields and checks on season state V4, with the count behind the career's moments.
  // World state V28 has V27's fields and checks on season state V5, with the real nations and their ranking.
  const v28 = version === PERSISTENT_WORLD_STATE_V28_VERSION;
  const v27 = version === PERSISTENT_WORLD_STATE_V27_VERSION || v28;
  const v26 = version === PERSISTENT_WORLD_STATE_V26_VERSION || v27;
  const v25 = version === PERSISTENT_WORLD_STATE_V25_VERSION || v26;
  const v24 = version === PERSISTENT_WORLD_STATE_V24_VERSION || v25;
  const v22 = version === PERSISTENT_WORLD_STATE_V22_VERSION || v24;
  const v21 = version === PERSISTENT_WORLD_STATE_V21_VERSION || v22;
  const v20 = version === PERSISTENT_WORLD_STATE_V20_VERSION || v21;
  const v19 = version === PERSISTENT_WORLD_STATE_V19_VERSION || v20;
  const v18 = version === PERSISTENT_WORLD_STATE_V18_VERSION || v19;
  const v17 = version === PERSISTENT_WORLD_STATE_V17_VERSION || v18;
  const v16 = version === PERSISTENT_WORLD_STATE_V16_VERSION;
  const v15 = version === PERSISTENT_WORLD_STATE_V15_VERSION || v16 || v17;
  const v14 = version === PERSISTENT_WORLD_STATE_V14_VERSION || v15;
  const v13 = version === PERSISTENT_WORLD_STATE_V13_VERSION || v14;
  const v12 = version === PERSISTENT_WORLD_STATE_V12_VERSION || v13;
  const v11 = version === PERSISTENT_WORLD_STATE_V11_VERSION;
  assertTiered(version === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION || v9 || v10 || v11 || v12, `STATE_VERSION_UNSUPPORTED:${String(version)}`);
  const state: TieredOpeningState = v28 ? PersistentWorldStateV28Schema.parse(raw) : v27 ? PersistentWorldStateV27Schema.parse(raw) : v26 ? PersistentWorldStateV26Schema.parse(raw) : v25 ? PersistentWorldStateV25Schema.parse(raw) : v24 ? PersistentWorldStateV24Schema.parse(raw) : v22 ? PersistentWorldStateV22Schema.parse(raw) : v21 ? PersistentWorldStateV21Schema.parse(raw) : v20 ? PersistentWorldStateV20Schema.parse(raw) : v19 ? PersistentWorldStateV19Schema.parse(raw) : v18 ? PersistentWorldStateV18Schema.parse(raw) : v17 ? PersistentWorldStateV17Schema.parse(raw) : v16 ? PersistentWorldStateV16Schema.parse(raw) : v15 ? PersistentWorldStateV15Schema.parse(raw) : v14 ? PersistentWorldStateV14Schema.parse(raw) : v13 ? PersistentWorldStateV13Schema.parse(raw) : v12 ? PersistentWorldStateV12Schema.parse(raw) : v11 ? PersistentWorldStateV11Schema.parse(raw) : v10 ? PersistentWorldStateV10Schema.parse(raw) : v9 ? PersistentWorldStateV9Schema.parse(raw) : PersistentWorldStateV8Lifecycle3Schema.parse(raw);
  const { stateSha256, ...core } = state;
  const coreSchema = v28 ? PersistentWorldStateV28CoreSchema : v27 ? PersistentWorldStateV27CoreSchema : v26 ? PersistentWorldStateV26CoreSchema : v25 ? PersistentWorldStateV25CoreSchema : v24 ? PersistentWorldStateV24CoreSchema : v22 ? PersistentWorldStateV22CoreSchema : v21 ? PersistentWorldStateV21CoreSchema : v20 ? PersistentWorldStateV20CoreSchema : v19 ? PersistentWorldStateV19CoreSchema : v18 ? PersistentWorldStateV18CoreSchema : v17 ? PersistentWorldStateV17CoreSchema : v16 ? PersistentWorldStateV16CoreSchema : v15 ? PersistentWorldStateV15CoreSchema : v14 ? PersistentWorldStateV14CoreSchema : v13 ? PersistentWorldStateV13CoreSchema : v12 ? PersistentWorldStateV12CoreSchema : v11 ? PersistentWorldStateV11CoreSchema : v10 ? PersistentWorldStateV10CoreSchema : v9 ? PersistentWorldStateV9CoreSchema : PersistentWorldStateV8Lifecycle3CoreSchema;
  assertTiered((await sha256Of(coreSchema.parse(core))) === stateSha256, "STATE_HASH_MISMATCH");
  const worldId = state.worldIdentity.worldId;

  // The current season: hash, ids, and the opening of a season.
  const season = state.currentSeason;
  const { stateSha256: seasonSha, ...seasonCore } = season;
  assertTiered((await sha256Of((v28 ? TieredSeasonStateV5CoreSchema : v27 ? TieredSeasonStateV4CoreSchema : TieredSeasonStateCoreSchema).parse(seasonCore))) === seasonSha, "SEASON_STATE_HASH_MISMATCH");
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
  if (state.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION) assertUserOrder(state.userOrder, state);

  // Economy: hash, cash ledger chain and balances, budgets bound to the season, one contract per active player.
  const { economySha256, ...economyCore } = state.economy;
  assertTiered((await sha256Of(economyCore)) === economySha256, "ECONOMY_HASH_MISMATCH");
  const cash = state.economy.cash;
  const balances = new Map<string, number>(cash.balances.map((b) => [b.teamId, 0]));
  let prev: string | null = null;
  for (const [i, entry] of cash.ledger.entries()) {
    const { entrySha256, ...entryCore } = entry;
    // Stage 7A: a V11 career's cash ledger keeps its V1 entries and adds V2 entries (the only ones that may be scouting fees).
    // Step 6: a V12 career's ledger also takes V3 entries (the only ones that may be auction signing fees).
    const entryVersionOk = entry.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_VERSION || ((v11 || v12) && entry.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_V2_VERSION) ||
      (v12 && entry.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_V3_VERSION);
    assertTiered(entryVersionOk && entry.sequence === i + 1 && entry.prevEntrySha256 === prev, `CASH_LEDGER_CHAIN:${i}`);
    assertTiered((await sha256Of(entryCore)) === entrySha256, `CASH_LEDGER_HASH:${i}`);
    const before = balances.get(entry.teamId);
    assertTiered(before !== undefined && before + entry.creditK - entry.debitK === entry.balanceAfterK && entry.balanceAfterK >= 0, `CASH_LEDGER_BALANCE:${i}`);
    balances.set(entry.teamId, entry.balanceAfterK);
    prev = entrySha256;
  }
  for (const b of cash.balances) assertTiered(balances.get(b.teamId) === b.balanceK, `CASH_BALANCE:${b.teamId}`);
  if (v11 || v12) await validateScoutingBindings(state as PersistentWorldStateV11 | PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28);
  if (v12) await validateAuctionBindings(state as PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28);
  if (v14) await validateRenewalBindings(state as PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28);
  if (v15) await validateMoraleBindings(state as PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28);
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
    // Stage 9B: a wash-out has neither archive nor digest, so a V20 career's season may count fewer than its 192 matches;
    // the count is checked against the season's record where that is read (`load` and `validateTieredDigestSet`).
    const counted = entry.keptFixtureIds.length + entry.digestCount;
    assertTiered(new Set(entry.keptFixtureIds).size === entry.keptFixtureIds.length && (v20 ? counted <= 192 : counted === 192), `ARCHIVE_INDEX_COUNTS:${entry.seasonId}`);
    assertTiered((entry.managedTierId === null) === (state.controlledTeamId === null), `ARCHIVE_INDEX_MANAGED_TIER:${entry.seasonId}`);
  }

  // World state V27: the managed club's matches so far are those of its career row (wash-outs left out), and only the
  // block of 23 its last match was in can still be owed a moment.
  if (state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION) assertTiered(state.nations.seasonRankings.length === completed, "NATION_RANKING_SEASONS");
  if (state.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION) {
    const row = state.careerProjection.teamHistory.find((t) => t.teamId === state.controlledTeamId);
    assertTiered(state.matchesBefore === (row ? row.played - row.noResults : 0), "MOMENT_COUNT");
    assertTiered(state.owedBlock === null || (state.matchesBefore > 0 && state.owedBlock === Math.floor((state.matchesBefore - 1) / 23)), "MOMENT_OWED");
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
async function validateScoutingBindings(state: PersistentWorldStateV11 | PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28): Promise<void> {
  const { scoutingSha256, ...core } = state.scouting;
  const v2 = core.scoutingVersion === "LC_TIERED_SCOUTING_STATE_V2";
  assertTiered((await sha256Of((v2 ? TieredScoutingStateV2CoreSchema : TieredScoutingStateV1CoreSchema).parse(core))) === scoutingSha256, "SCOUTING_HASH_MISMATCH");
  assertTiered(core.seasonNumber === state.currentSeasonNumber, "SCOUTING_SEASON");
  const teams = state.lifecycle.activeWorld.teams.map((t) => t.teamId).sort(compareCodePoints);
  assertTiered(core.clubs.map((c) => c.teamId).join() === teams.join(), "SCOUTING_CLUBS");
  const fees = new Map<string, number>();
  for (const e of state.economy.cash.ledger) if (e.type === "SCOUTING_FEE" && e.seasonNumber === state.currentSeasonNumber) fees.set(e.teamId, (fees.get(e.teamId) ?? 0) + e.debitK);
  const live = [...state.lifecycle.activeWorld.players.map((p) => p.playerId), ...state.economy.freeAgents.map((f) => f.playerId)].sort(compareCodePoints);
  const liveIds = new Set(live);
  for (const club of core.clubs) {
    // Stage 7D: on state V2 a club's scouting fees are its level's and its targets' together; its targets are within its
    // level's slots, each a player in the game outside its own squad, once.
    let targetFeesK = 0;
    if (v2 && "targets" in club && "targets" in core.config) {
      const own = new Set(state.lifecycle.activeWorld.teams.find((t) => t.teamId === club.teamId)?.squadIds ?? []);
      const slots = core.config.targets.find((t) => t.level === club.level)?.slots ?? 0;
      assertTiered(club.targets.length <= slots && new Set(club.targets.map((t) => t[0])).size === club.targets.length &&
        club.targets.every(([id]) => liveIds.has(id) && !own.has(id)), `SCOUTING_TARGETS:${club.teamId}`);
      targetFeesK = club.targets.length * core.config.targetFeeK;
    }
    assertTiered(core.config.levels.find((l) => l.level === club.level)?.feeK === club.feeK && (fees.get(club.teamId) ?? 0) === club.feeK + targetFeesK, `SCOUTING_FEE:${club.teamId}`);
    assertTiered(club.known.length === live.length, `SCOUTING_KNOWN:${club.teamId}`);
    club.known.forEach((e, i) => assertTiered(
      e[0] === live[i] && e[1] <= core.config.matchesSeenCap && e[2] <= e[3] && e[4] <= e[5] && e[6] <= e[7] && e[8] <= e[9],
      `SCOUTING_KNOWN:${club.teamId}:${e[0]}`,
    ));
  }
}

/**
 * Step 6: a V12 opening's last auction: none before the first rollover, nor before the first auction of a career upgraded from V11
 * (owner decision 78); otherwise its hash, the season it signed for (this one), the
 * managed club, each lot a player once, each sold lot's winner a club of the world, and its fees equal to the auction
 * signing fees of the cash ledger entry by entry, in lot order. That the results are the auction's own (the same
 * decisions give the same squads) is checked by replaying the rollover, not here.
 */
async function validateAuctionBindings(state: PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28): Promise<void> {
  const record = state.lastAuction;
  if (state.completedSeasons.length === 0) { assertTiered(record === null, "AUCTION_RECORD_BEFORE_ROLLOVER"); return; }
  if (record === null) {
    // Owner decision 78: a V11 career upgraded at a season opening has finished seasons but holds no auction until the
    // end of that season. Once a career has held an auction (an auction contract or signing fee), every opening names one.
    const held = state.economy.cash.ledger.some((e) => e.type === "AUCTION_SIGNING_FEE") ||
      state.economy.ledger.some((e) => e.contractId !== null && e.contractId.startsWith("ct-auc-")) ||
      state.economy.contracts.some((c) => c.contractId.startsWith("ct-auc-"));
    assertTiered(!held, "AUCTION_RECORD_MISSING");
    return;
  }
  const { recordSha256, ...core } = record;
  assertTiered((await sha256Of(TieredAuctionRecordV1CoreSchema.parse(core))) === recordSha256, "AUCTION_RECORD_HASH_MISMATCH");
  assertTiered(core.seasonNumber === state.currentSeasonNumber && core.managedTeamId === state.controlledTeamId, "AUCTION_RECORD_BINDING");
  const teams = new Set(state.lifecycle.activeWorld.teams.map((t) => t.teamId));
  const players = new Set<string>();
  const fees: string[] = [];
  for (const lot of core.lots) {
    assertTiered(!players.has(lot.playerId) && (lot.winnerTeamId === null ? lot.feeK === 0 : teams.has(lot.winnerTeamId)), `AUCTION_LOT:${lot.playerId}`);
    players.add(lot.playerId);
    if (lot.winnerTeamId !== null && lot.feeK > 0) fees.push(`${lot.winnerTeamId}:${lot.feeK}`);
  }
  const charged = state.economy.cash.ledger.filter((e) => e.type === "AUCTION_SIGNING_FEE" && e.seasonNumber === core.seasonNumber).map((e) => `${e.teamId}:${e.debitK}`);
  assertTiered(charged.join() === fees.join(), "AUCTION_FEES_LEDGER");
}

/**
 * Stage 7F: a V14 opening's last renewals: none before the first rollover, nor before the first renewals of a career
 * upgraded from V13 (item 113), nor without a managed club; otherwise its hash, the season (this one), the managed club,
 * each expiring player once, and the managed club's renewals of this season in the economy ledger exactly the renewed
 * players of the record, a player the user kept at his asking wage and chosen term. That the outcomes are the rollover's
 * own (the same decisions give the same squads) is checked by replaying it, not here.
 */
async function validateRenewalBindings(state: PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28): Promise<void> {
  const record = state.lastRenewals;
  if (state.completedSeasons.length === 0 || state.controlledTeamId === null) { assertTiered(record === null, "RENEWAL_RECORD_UNEXPECTED"); return; }
  const mine = (id: string | null) => id !== null && id.startsWith("ct-mren-");
  if (record === null) {
    // Item 113: a V13 career upgraded at a season opening holds no renewals of its own until that season's end. Once the
    // user has kept a player (a manager renewal contract), every opening names its renewals.
    assertTiered(!state.economy.ledger.some((e) => mine(e.contractId)) && !state.economy.contracts.some((c) => mine(c.contractId)), "RENEWAL_RECORD_MISSING");
    return;
  }
  const { recordSha256, ...core } = record;
  // Stage 8A: a V15 opening's record is V2 (each player's morale and chance of refusing, by the curve), or V1 in the season
  // a V14 career was upgraded. A V14 opening's record is V1.
  // Stage 8B: a V17 opening's record is V3 (with each player's loyalty), or V2 or V1 in the season a career was upgraded.
  const v2 = core.renewalVersion === "LC_TIERED_RENEWAL_RECORD_V2";
  const v3 = core.renewalVersion === "LC_TIERED_RENEWAL_RECORD_V3";
  const traitOpening = state.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;
  const moraleOpening = state.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION || traitOpening;
  assertTiered((!v2 || moraleOpening) && (!v3 || traitOpening), "RENEWAL_RECORD_VERSION");
  assertTiered((await sha256Of((v3 ? TieredRenewalRecordV3CoreSchema : v2 ? TieredRenewalRecordV2CoreSchema : TieredRenewalRecordV1CoreSchema).parse(core))) === recordSha256, "RENEWAL_RECORD_HASH_MISMATCH");
  if (v2) for (const p of core.players) assertTiered("refusalPercent" in p && p.refusalPercent === refusalPercentOf(p.morale), `RENEWAL_RECORD_REFUSAL:${p.playerId}`);
  if (v3) {
    for (const p of core.players) {
      assertTiered("loyalty" in p && p.refusalPercent === Math.max(1, Math.min(40, refusalPercentOf(p.morale) + [4, 0, -4][p.loyalty]!)), `RENEWAL_RECORD_REFUSAL:${p.playerId}`);
    }
  }
  assertTiered(core.seasonNumber === state.currentSeasonNumber && core.managedTeamId === state.controlledTeamId, "RENEWAL_RECORD_BINDING");
  assertTiered(core.players.every((p, i) => i === 0 || compareCodePoints(core.players[i - 1]!.playerId, p.playerId) < 0), "RENEWAL_RECORD_PLAYERS");
  const renewed = core.players.filter((p) => p.outcome === "RENEWED" || p.outcome === "COMPUTER_RENEWED");
  const ledger = state.economy.ledger.filter((e) => e.type === "CONTRACT_RENEWED" && e.seasonNumber === core.seasonNumber && e.teamId === core.managedTeamId);
  assertTiered(canonicalJson(ledger.map((e) => e.playerId).sort(compareCodePoints)) === canonicalJson(renewed.map((p) => p.playerId)), "RENEWAL_RECORD_LEDGER");
  for (const p of renewed) {
    const e = ledger.find((x) => x.playerId === p.playerId)!;
    assertTiered(mine(e.contractId) === (p.outcome === "RENEWED") && e.termSeasons === p.termSeasons && e.annualWageK === p.askingWageK, `RENEWAL_RECORD_ENTRY:${p.playerId}`);
  }
}

/**
 * Item 133's refusal curve P2 (as the simulation's `tieredRefusalPercent`), to check a record V2's percents; stage 8B:
 * a record V3's are the curve plus 4, 0 or -4 by loyalty, clamped to 1 to 40 (item 155).
 */
const refusalPercentOf = (m: number) => (m >= 50 ? Math.max(2, 10 - Math.trunc(((m - 50) * 8) / 35)) : Math.min(35, 10 + Math.trunc(((50 - m) * 25) / 35)));

/**
 * Stage 8A: a V15 opening's morale state: its hash, the season (this one), one entry for every player at a club or a
 * free agent, by player id; one captain for each club, a player of its squad, by team id; each bond between two live
 * players named once (lower id first), by the two ids, and no player with more than two friends or one rival. That the
 * values are the rules' own is checked by replaying the season, not here.
 */
async function validateMoraleBindings(state: PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28): Promise<void> {
  const { moraleSha256, ...core } = state.morale;
  // Stage 8B: a V17 opening's morale state is V2 (each player's traits, the kept trait changes); stage 8C: V18's is V3.
  const v3 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;
  const v2 = state.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION || v3;
  assertTiered((await sha256Of((v3 ? TieredMoraleStateV3CoreSchema : v2 ? TieredMoraleStateV2CoreSchema : TieredMoraleStateV1CoreSchema).parse(core))) === moraleSha256, "MORALE_HASH_MISMATCH");
  if (v2 && "traitChanges" in core) {
    // Each kept trait change: a live player's latest (one a player, by player id), within 3 seasons, one level, its
    // trait now at the level it changed to unless a later season changed it again (it would then be the latest).
    const traitsOf = new Map(core.players.map((p) => [p[0], p[6]]));
    core.traitChanges.forEach(([id, trait, from, to, season], i) => {
      const prev = core.traitChanges[i - 1];
      assertTiered(traitsOf.has(id) && (!prev || compareCodePoints(prev[0], id) < 0), `MORALE_TRAIT_CHANGE:${id}`);
      assertTiered(Math.abs(from - to) === 1 && season < core.seasonNumber && core.seasonNumber - season <= TIERED_TRAIT_CHANGE_KEPT_SEASONS, `MORALE_TRAIT_CHANGE:${id}`);
      assertTiered(traitsOf.get(id)!.charCodeAt(trait) - 48 === to, `MORALE_TRAIT_CHANGE:${id}`);
    });
  }
  assertTiered(core.seasonNumber === state.currentSeasonNumber, "MORALE_SEASON");
  const live = [...state.lifecycle.activeWorld.players.map((p) => p.playerId), ...state.economy.freeAgents.map((f) => f.playerId)].sort(compareCodePoints);
  assertTiered(core.players.length === live.length && core.players.every((p, i) => p[0] === live[i]), "MORALE_PLAYERS");
  const teams = state.lifecycle.activeWorld.teams.map((t) => t).sort((a, b) => compareCodePoints(a.teamId, b.teamId));
  assertTiered(core.captains.length === teams.length && core.captains.every(([t, c], i) => t === teams[i]!.teamId && teams[i]!.squadIds.includes(c)), "MORALE_CAPTAINS");
  const liveIds = new Set(live);
  const friends = new Map<string, number>(), rivals = new Map<string, number>();
  core.bonds.forEach(([a, b, kind], i) => {
    const prev = core.bonds[i - 1];
    assertTiered(liveIds.has(a) && liveIds.has(b) && compareCodePoints(a, b) < 0 && (!prev || compareCodePoints(`${prev[0]}\u0000${prev[1]}`, `${a}\u0000${b}`) < 0), `MORALE_BOND:${a}:${b}`);
    const count = kind === "FRIEND" ? friends : rivals;
    for (const id of [a, b]) count.set(id, (count.get(id) ?? 0) + 1);
  });
  assertTiered([...friends.values()].every((n) => n <= MAX_TIERED_FRIENDS) && [...rivals.values()].every((n) => n <= MAX_TIERED_RIVALS), "MORALE_BOND_CAPS");
}

/** A 24-club career as saved: at a season's opening, or after a match day (stage 4A); world state V8 or V9 (stage 4C). */
export type TieredCareerSaveState = TieredOpeningState | TieredMatchDayState;

export function isTieredMatchDaySave(state: TieredCareerSaveState): state is TieredMatchDayState {
  return isMatchDayVersion(state.worldStateVersion);
}

const isMatchDayVersion = (version: unknown) =>
  version === PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION ||
  version === PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION ||
  version === PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION ||
  version === PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION ||
  version === PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION ||
  version === PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION;

/** Stage 7A: world state V11 is stored as V10 is (an opening row a season, history rows, a match day by its progress); step 6: V12 too. */
const storedAsV10 = (version: unknown) => version === PERSISTENT_WORLD_STATE_V10_VERSION || version === PERSISTENT_WORLD_STATE_V11_VERSION || version === PERSISTENT_WORLD_STATE_V12_VERSION ||
  version === PERSISTENT_WORLD_STATE_V13_VERSION || version === PERSISTENT_WORLD_STATE_V14_VERSION || version === PERSISTENT_WORLD_STATE_V15_VERSION ||
  version === PERSISTENT_WORLD_STATE_V16_VERSION || version === PERSISTENT_WORLD_STATE_V17_VERSION || version === PERSISTENT_WORLD_STATE_V18_VERSION ||
  version === PERSISTENT_WORLD_STATE_V19_VERSION || version === PERSISTENT_WORLD_STATE_V20_VERSION || version === PERSISTENT_WORLD_STATE_V21_VERSION ||
  version === PERSISTENT_WORLD_STATE_V22_VERSION || version === PERSISTENT_WORLD_STATE_V24_VERSION || version === PERSISTENT_WORLD_STATE_V25_VERSION || version === PERSISTENT_WORLD_STATE_V26_VERSION || version === PERSISTENT_WORLD_STATE_V27_VERSION || version === PERSISTENT_WORLD_STATE_V28_VERSION;

/** The season-opening state a save belongs to (the save itself at an opening). */
export function tieredSaveOpening(state: TieredCareerSaveState): TieredOpeningState {
  return isTieredMatchDaySave(state) ? state.opening : state;
}

/** The scope and version of a kind of finished-season record row. */
export type TieredRecordRows = Readonly<{ scope: string; version: CompletedTieredSeasonRecord["completedSeasonVersion"] }>;
const RECORD_ROWS_V1: TieredRecordRows = { scope: COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_VERSION };
const RECORD_ROWS_V2: TieredRecordRows = { scope: COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_V2_VERSION };
const RECORD_ROWS_V3: TieredRecordRows = { scope: COMPLETED_TIERED_SEASON_RECORD_V3_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_V3_VERSION };
const RECORD_ROWS_V4: TieredRecordRows = { scope: COMPLETED_TIERED_SEASON_RECORD_V4_ROW_SCOPE, version: COMPLETED_TIERED_SEASON_RECORD_V4_VERSION };

/**
 * Stage 4C: the row scopes and record versions a save's finished seasons may have. A world state V8 career keeps
 * `COMPLETED_TIERED_SEASON_RECORD_V1` rows; a career on V9 to V19 keeps `COMPLETED_TIERED_SEASON_RECORD_V2` rows. Stage 9B:
 * a career with wash-outs (V20 to V24) keeps V3 rows for the seasons it finished with them, after the V2 rows of those it finished before.
 */
export function tieredRecordRowsOf(worldStateVersion: unknown): readonly TieredRecordRows[] {
  // World states V27 and V28: no career is upgraded to them, so every season it finished is record V4.
  if (worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION || worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION) return [RECORD_ROWS_V4];
  if (worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION || worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION || worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION || worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION || worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION || worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION) return [RECORD_ROWS_V3, RECORD_ROWS_V2];
  return worldStateVersion === PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION || storedAsV10(worldStateVersion) ? [RECORD_ROWS_V2] : [RECORD_ROWS_V1];
}

/** The rows a record is kept in for a career, or undefined when the career may not hold that version. */
export function tieredRecordRowOf(opening: TieredOpeningState, record: CompletedTieredSeasonRecord): TieredRecordRows | undefined {
  return tieredRecordRowsOf(opening.worldStateVersion).find((r) => r.version === record.completedSeasonVersion);
}

/** Stage 9B: once a career has finished a season on world state V20, no later one may be an older record. */
export function recordFollows(previous: CompletedTieredSeasonRecord["completedSeasonVersion"] | null, next: CompletedTieredSeasonRecord["completedSeasonVersion"]): boolean {
  if (previous === COMPLETED_TIERED_SEASON_RECORD_V4_VERSION) return next === previous;
  return previous !== COMPLETED_TIERED_SEASON_RECORD_V3_VERSION || next === COMPLETED_TIERED_SEASON_RECORD_V3_VERSION;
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
  assertTiered(isMatchDayVersion(version), `STATE_VERSION_UNSUPPORTED:${String(version)}`);
  let state: TieredMatchDayState;
  let opening: TieredOpeningState;
  if (version === PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION ||
    version === PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION ||
    version === PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION ||
    version === PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION ||
    version === PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION || version === PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION) {
    // Stage 5E: the hash covers the progress, the revision and the opening's hash; the opening is checked on its own.
    // Stage 7A: a V11 match-day save is stored the same way, beside a V11 opening.
    const v11 = version === PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION;
    const v12 = version === PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION;
    // Stage 7D: a V13 match-day save beside a V13 opening; stage 7F: V14 beside V14.
    const v13 = version === PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION;
    const v14 = version === PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION;
    // Stage 8A: V15 beside V15.
    const v15 = version === PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION;
    // The name layer: V16 beside V16.
    const v16 = version === PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION;
    // Stage 8B: V17 beside V17.
    const v17 = version === PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION;
    // Stage 8C: V18 beside V18, with the season's press record.
    const v18 = version === PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION;
    // Stage E2b: V19 beside V19, with the season's press record.
    const v19 = version === PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION;
    // Stage 9B: V20 beside V20, with season progress V3 (wash-outs).
    const v20 = version === PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION;
    // V21 beside V21, with the remembered order as it stands.
    const v21 = version === PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION;
    // V22 beside V22.
    const v22 = version === PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION;
    // V24 beside V24, V25 beside V25, V26 beside V26 and V27 beside V27 (season progress V4).
    // V28 beside V28 (season progress V5).
    const v28 = version === PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION;
    const v27 = version === PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION || v28;
    const v26 = version === PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION || v27;
    const v25 = version === PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION || v26;
    const v24 = version === PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION || v25;
    const { opening: rawOpening, ...rest } = raw as Record<string, unknown>;
    const stored = v28 ? PersistentWorldStateV28MatchDayStoredSchema.parse(rest) : v27 ? PersistentWorldStateV27MatchDayStoredSchema.parse(rest) : v26 ? PersistentWorldStateV26MatchDayStoredSchema.parse(rest) : v25 ? PersistentWorldStateV25MatchDayStoredSchema.parse(rest) : v24 ? PersistentWorldStateV24MatchDayStoredSchema.parse(rest) : v22 ? PersistentWorldStateV22MatchDayStoredSchema.parse(rest) : v21 ? PersistentWorldStateV21MatchDayStoredSchema.parse(rest) : v20 ? PersistentWorldStateV20MatchDayStoredSchema.parse(rest) : v19 ? PersistentWorldStateV19MatchDayStoredSchema.parse(rest) : v18 ? PersistentWorldStateV18MatchDayStoredSchema.parse(rest) : v17 ? PersistentWorldStateV17MatchDayStoredSchema.parse(rest) : v16 ? PersistentWorldStateV16MatchDayStoredSchema.parse(rest) : v15 ? PersistentWorldStateV15MatchDayStoredSchema.parse(rest) : v14 ? PersistentWorldStateV14MatchDayStoredSchema.parse(rest) : v13 ? PersistentWorldStateV13MatchDayStoredSchema.parse(rest) : v12 ? PersistentWorldStateV12MatchDayStoredSchema.parse(rest) : v11 ? PersistentWorldStateV11MatchDayStoredSchema.parse(rest) : PersistentWorldStateV10MatchDayStoredSchema.parse(rest);
    const { stateSha256, ...core } = stored;
    assertTiered((await sha256Of(core)) === stateSha256, "MATCH_DAY_STATE_HASH_MISMATCH");
    opening = await validateTieredWorldState(rawOpening);
    const openingVersion = v28 ? PERSISTENT_WORLD_STATE_V28_VERSION : v27 ? PERSISTENT_WORLD_STATE_V27_VERSION : v26 ? PERSISTENT_WORLD_STATE_V26_VERSION : v25 ? PERSISTENT_WORLD_STATE_V25_VERSION : v24 ? PERSISTENT_WORLD_STATE_V24_VERSION : v22 ? PERSISTENT_WORLD_STATE_V22_VERSION : v21 ? PERSISTENT_WORLD_STATE_V21_VERSION : v20 ? PERSISTENT_WORLD_STATE_V20_VERSION : v19 ? PERSISTENT_WORLD_STATE_V19_VERSION : v18 ? PERSISTENT_WORLD_STATE_V18_VERSION : v17 ? PERSISTENT_WORLD_STATE_V17_VERSION : v16 ? PERSISTENT_WORLD_STATE_V16_VERSION : v15 ? PERSISTENT_WORLD_STATE_V15_VERSION : v14 ? PERSISTENT_WORLD_STATE_V14_VERSION : v13 ? PERSISTENT_WORLD_STATE_V13_VERSION : v12 ? PERSISTENT_WORLD_STATE_V12_VERSION : v11 ? PERSISTENT_WORLD_STATE_V11_VERSION : PERSISTENT_WORLD_STATE_V10_VERSION;
    assertTiered(opening.worldStateVersion === openingVersion && opening.stateSha256 === stored.openingStateSha256, "MATCH_DAY_OPENING_BINDING");
    state = v28
      ? { ...(stored as Omit<PersistentWorldStateV28MatchDay, "opening">), opening: opening as PersistentWorldStateV28 } satisfies PersistentWorldStateV28MatchDay
      : v27
      ? { ...(stored as Omit<PersistentWorldStateV27MatchDay, "opening">), opening: opening as PersistentWorldStateV27 } satisfies PersistentWorldStateV27MatchDay
      : v26
      ? { ...(stored as Omit<PersistentWorldStateV26MatchDay, "opening">), opening: opening as PersistentWorldStateV26 } satisfies PersistentWorldStateV26MatchDay
      : v25
      ? { ...(stored as Omit<PersistentWorldStateV25MatchDay, "opening">), opening: opening as PersistentWorldStateV25 } satisfies PersistentWorldStateV25MatchDay
      : v24
      ? { ...(stored as Omit<PersistentWorldStateV24MatchDay, "opening">), opening: opening as PersistentWorldStateV24 } satisfies PersistentWorldStateV24MatchDay
      : v22
      ? { ...(stored as Omit<PersistentWorldStateV22MatchDay, "opening">), opening: opening as PersistentWorldStateV22 } satisfies PersistentWorldStateV22MatchDay
      : v21
      ? { ...(stored as Omit<PersistentWorldStateV21MatchDay, "opening">), opening: opening as PersistentWorldStateV21 } satisfies PersistentWorldStateV21MatchDay
      : v20
      ? { ...(stored as Omit<PersistentWorldStateV20MatchDay, "opening">), opening: opening as PersistentWorldStateV20 } satisfies PersistentWorldStateV20MatchDay
      : v19
      ? { ...(stored as Omit<PersistentWorldStateV19MatchDay, "opening">), opening: opening as PersistentWorldStateV19 } satisfies PersistentWorldStateV19MatchDay
      : v18
      ? { ...(stored as Omit<PersistentWorldStateV18MatchDay, "opening">), opening: opening as PersistentWorldStateV18 } satisfies PersistentWorldStateV18MatchDay
      : v17
      ? { ...(stored as Omit<PersistentWorldStateV17MatchDay, "opening">), opening: opening as PersistentWorldStateV17 } satisfies PersistentWorldStateV17MatchDay
      : v16
      ? { ...(stored as Omit<PersistentWorldStateV16MatchDay, "opening">), opening: opening as PersistentWorldStateV16 } satisfies PersistentWorldStateV16MatchDay
      : v15
      ? { ...(stored as Omit<PersistentWorldStateV15MatchDay, "opening">), opening: opening as PersistentWorldStateV15 } satisfies PersistentWorldStateV15MatchDay
      : v14
      ? { ...(stored as Omit<PersistentWorldStateV14MatchDay, "opening">), opening: opening as PersistentWorldStateV14 } satisfies PersistentWorldStateV14MatchDay
      : v13
      ? { ...(stored as Omit<PersistentWorldStateV13MatchDay, "opening">), opening: opening as PersistentWorldStateV13 } satisfies PersistentWorldStateV13MatchDay
      : v12
      ? { ...(stored as Omit<PersistentWorldStateV12MatchDay, "opening">), opening: opening as PersistentWorldStateV12 } satisfies PersistentWorldStateV12MatchDay
      : v11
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
  // Stage 9B: the season's wash-outs, which keep neither archive nor digest. That each is its fixture's draw is checked
  // by the game when the season is continued, and by the caller on an import.
  const washouts = (p.tierCompletions as readonly (readonly TieredSeasonCompletion[])[]).flat().filter((c): c is T20TierMatchCompletionV3 => !tierFixturePlayed(c));
  await assertWashoutHashes(washouts);
  const washedOut = new Set(washouts.map((c) => c.fixtureId));
  p.tierCompletions.forEach((list, i) => {
    const schedule = season.tiers[i]!.schedule;
    const fixtures = new Map(schedule.fixtures.map((f) => [f.fixtureId, f]));
    for (const c of list) {
      const f = fixtures.get(c.fixtureId);
      assertTiered(
        f && c.tierId === TIER_IDS[i] && c.seasonId === season.seasonId && c.scheduleSha256 === schedule.scheduleSha256 && c.matchId === f.matchId &&
          c.fixtureOrdinal === f.ordinal && c.roundNumber === f.roundNumber && c.matchDayDate === f.matchDayDate && c.matchDayDate <= p.lastPlayedDate && !ids.has(c.fixtureId) &&
          (tierFixturePlayed(c) || (c.homeTeamId === f.homeTeamId && c.awayTeamId === f.awayTeamId && c.groundId === f.groundId)),
        `MATCH_DAY_COMPLETION:${c.fixtureId}`,
      );
      // Stage 4C: only the managed club's own fixtures are user-played.
      if (c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V2" || (c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V4" && c.source === "USER_MATCH")) assertTiered(c.homeTeamId === opening.controlledTeamId || c.awayTeamId === opening.controlledTeamId, `MATCH_DAY_USER_MATCH:${c.fixtureId}`);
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
    if (washedOut.has(r.fixtureId)) {
      assertTiered(r.kind === "CLUB" && r.tierId !== null && !r.keepsArchive && !r.digestWritten, `MATCH_DAY_KEEP_WASHOUT:${r.fixtureId}`);
      continue;
    }
    assertTiered(r.digestWritten === !r.keepsArchive, `MATCH_DAY_KEEP_DIGEST:${r.fixtureId}`);
    if (r.kind === "CLUB") assertTiered(r.tierId !== null && r.keepsArchive === (r.tierId === managedTier), `MATCH_DAY_KEEP_RULE:${r.fixtureId}`);
    else assertTiered(r.tierId === null && (managedTier !== null || !r.keepsArchive), `MATCH_DAY_KEEP_RULE:${r.fixtureId}`);
  }
  const unkept = p.keepRecords.filter((r) => !r.keepsArchive && !washedOut.has(r.fixtureId)).map((r) => r.fixtureId);
  assertTiered(canonicalJson(p.digests.map((d) => d.fixtureId)) === canonicalJson(unkept), "MATCH_DAY_DIGESTS");
  if (state.worldStateVersion === PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION ||
    state.worldStateVersion === PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION) await validatePressBindings(state);
  if (state.worldStateVersion === PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION || state.worldStateVersion === PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION) assertUserOrder(state.userOrder, opening);
  VERIFIED_MATCH_DAY_STATES.add(state);
  return state;
}

/** World state V21, V22 and V24: the remembered order names only players of the managed club, each once, with a specialist keeper. */
function assertUserOrder(order: TieredUserOrderV1 | null, opening: TieredOpeningState): void {
  const { teams, players } = opening.lifecycle.activeWorld;
  const squad = new Set(teams.find((t) => t.teamId === opening.controlledTeamId)?.squadIds);
  const problem = tieredUserOrderProblem(order, opening.controlledTeamId === null ? null : players.filter((p) => squad.has(p.playerId)));
  assertTiered(problem === null, `USER_ORDER_${problem}`);
}

/**
 * Stage 8C: a V18 match-day save's press record: its hash, this season and the managed club (or no record without a
 * managed club), and one conference for each of the managed club's played tier fixtures in play order, the latest
 * played one possibly still open. That the topics are the season's own is checked when the season is continued.
 */
async function validatePressBindings(state: PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay): Promise<void> {
  const record = state.press;
  const managed = state.opening.controlledTeamId;
  if (managed === null) { assertTiered(record === null, "PRESS_RECORD_UNEXPECTED"); return; }
  assertTiered(record !== null, "PRESS_RECORD_MISSING");
  const { pressSha256, ...core } = record;
  assertTiered((await sha256Of(TieredPressRecordV1CoreSchema.parse(core))) === pressSha256, "PRESS_HASH_MISMATCH");
  assertTiered(core.seasonNumber === state.opening.currentSeasonNumber && core.managedTeamId === managed, "PRESS_SEASON");
  const played = state.progress.tierCompletions.flat().filter((c) => c.homeTeamId === managed || c.awayTeamId === managed)
    .sort((a, b) => compareCodePoints(a.matchDayDate, b.matchDayDate)).map((c) => c.fixtureId);
  // A conference may be skipped only when it had no question (a no result in round 1 has one, the target); the order holds.
  let at = 0;
  for (const [fixtureId] of core.conferences) {
    while (at < played.length && played[at] !== fixtureId) at += 1;
    assertTiered(at < played.length, `PRESS_ORDER:${fixtureId}`);
    at += 1;
  }
}

/** Validates either kind of save state. */
export async function validateTieredCareerSaveState(raw: unknown): Promise<TieredCareerSaveState> {
  const version = typeof raw === "object" && raw !== null ? (raw as { worldStateVersion?: unknown }).worldStateVersion : undefined;
  return isMatchDayVersion(version) ? validateTieredMatchDayState(raw) : validateTieredWorldState(raw);
}

/** Stage 9B: each wash-out's own hash over its other fields. */
async function assertWashoutHashes(washouts: readonly T20TierMatchCompletionV3[]): Promise<void> {
  for (const c of washouts) {
    const { sourceCompletionSha256, ...core } = c;
    assertTiered((await sha256Of(T20TierMatchCompletionV3CoreSchema.parse(core))) === sourceCompletionSha256, `WASHOUT_HASH_MISMATCH:${c.fixtureId}`);
  }
}

/** Every match played of the season under way in a match-day state, by fixture id (a wash-out has no archive or digest to bind). */
export function completionsOfProgress(state: TieredMatchDayState): Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion> {
  const out = new Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion>();
  for (const list of state.progress.tierCompletions) for (const c of list) if (tierFixturePlayed(c)) out.set(c.fixtureId, c);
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
  // Stage 9B: record V3 (world state V20) has V2's fields and checks, the season's seed, and completions that may be wash-outs.
  const v3 = (raw as { completedSeasonVersion?: unknown } | null)?.completedSeasonVersion === COMPLETED_TIERED_SEASON_RECORD_V3_VERSION;
  // Record V4 (world state V27) has V3's fields and checks; every match played is completion V4.
  const v4 = (raw as { completedSeasonVersion?: unknown } | null)?.completedSeasonVersion === COMPLETED_TIERED_SEASON_RECORD_V4_VERSION;
  const record: CompletedTieredSeasonRecord = v4 ? CompletedTieredSeasonRecordV4Schema.parse(raw) : v3 ? CompletedTieredSeasonRecordV3Schema.parse(raw) : v2 ? CompletedTieredSeasonRecordV2Schema.parse(raw) : CompletedTieredSeasonRecordSchema.parse(raw);
  const { recordSha256, ...core } = record;
  assertTiered((await sha256Of(v4 ? CompletedTieredSeasonRecordV4CoreSchema.parse(core) : v3 ? CompletedTieredSeasonRecordV3CoreSchema.parse(core) : v2 ? CompletedTieredSeasonRecordV2CoreSchema.parse(core) : CompletedTieredSeasonRecordCoreSchema.parse(core))) === recordSha256, "RECORD_HASH_MISMATCH");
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
  await assertWashoutHashes(washoutsOfRecord(record));
  VERIFIED_RECORDS.add(record);
  return record;
}

/** A tiered season's kept archive: a club fixture's lifecycle archive V3 or an international's archive V4; V5 and V6 in a world state V27 career. */
export type TieredMatchEventArchive = CompletedLifecycleModelMatchEventArchive | CompletedInternationalMatchEventArchive | CompletedTieredReviewsMatchEventArchive | CompletedInternationalReviewsMatchEventArchive;

export { tieredArchiveFixtureId };

/** Stage 9B: a finished season's wash-outs. */
function washoutsOfRecord(record: CompletedTieredSeasonRecord): T20TierMatchCompletionV3[] {
  return record.tiers.flatMap((t) => (t.completedMatches as readonly TieredSeasonCompletion[]).filter((c): c is T20TierMatchCompletionV3 => !tierFixturePlayed(c)));
}

/** Every match played of a finished season, by fixture id (club fixtures and internationals; stage 9B: no wash-out). */
export function completionsOfRecord(record: CompletedTieredSeasonRecord): Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion> {
  const out = new Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion>();
  for (const tier of record.tiers) for (const c of tier.completedMatches) if (tierFixturePlayed(c)) out.set(c.fixtureId, c);
  for (const c of record.internationalCompletions) out.set(c.internationalFixtureId, c);
  return out;
}

/**
 * Validates a kept archive: its schema, hash and event chain, its model, and its binding to the completion it records
 * (fixture, match, source completion and scorecard hashes). The roster pack it names is checked by the caller.
 */
export async function validateTieredMatchEventArchive(raw: unknown, completion: T20TierMatchCompletion | T20InternationalMatchCompletion, modelHash: string): Promise<TieredMatchEventArchive> {
  const version = typeof raw === "object" && raw !== null ? (raw as { archiveVersion?: unknown }).archiveVersion : undefined;
  const archive: TieredMatchEventArchive = version === TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION ? CompletedTieredReviewsMatchEventArchiveSchema.parse(raw)
    : version === INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION ? CompletedInternationalReviewsMatchEventArchiveSchema.parse(raw)
    : version === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION
    ? CompletedInternationalMatchEventArchiveSchema.parse(raw)
    : version === LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION ? CompletedLifecycleModelMatchEventArchiveSchema.parse(raw) : (() => { throw new Error(`LC_TIERED_WORLD_ARCHIVE_VERSION:${String(version)}`); })();
  const { archiveSha256, ...core } = archive;
  const reviews = archive.archiveVersion === TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION || archive.archiveVersion === INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION;
  const canonicalCore = canonicalJson(archive.archiveVersion === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION ? CompletedInternationalMatchEventArchiveCoreSchema.parse(core)
    : archive.archiveVersion === TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION ? CompletedTieredReviewsMatchEventArchiveCoreSchema.parse(core)
    : archive.archiveVersion === INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION ? CompletedInternationalReviewsMatchEventArchiveCoreSchema.parse(core) : core);
  assertTiered(encoder.encode(canonicalJson(archive)).byteLength <= MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES, "ARCHIVE_TOO_LARGE");
  assertTiered((await seasonSha256Text(canonicalCore)) === archiveSha256, "ARCHIVE_HASH_MISMATCH");
  for (let i = 0; i < archive.events.length; i += 1) {
    const ev = archive.events[i]!;
    assertTiered(ev.sequence === i + 1 && (i === 0 || ev.previousHash === archive.events[i - 1]!.eventHash), `ARCHIVE_CHAIN:${i}`);
    const expected = await seasonSha256Text(canonicalJson([ev.version, ev.sequence, ev.commandId, ev.type, ev.payload, ev.previousHash, ev.stateHash]));
    assertTiered(ev.eventHash === expected, `ARCHIVE_EVENT_HASH:${i}`);
  }
  assertTiered(archive.eventChain.eventCount === archive.events.length && archive.eventChain.finalEventHash === archive.events.at(-1)!.eventHash, "ARCHIVE_FINAL_HASH");
  assertTiered(archive.modelId === (reviews ? "calibrated-t20-06" : "calibrated-t20-03") && archive.modelHash === modelHash, "ARCHIVE_MODEL");
  const fixtureId = tieredArchiveFixtureId(archive);
  if (archive.archiveVersion === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION || archive.archiveVersion === INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION) {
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
      (reviews ? c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V4" : c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V1" || c.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V2") && c.fixtureId === fixtureId && c.matchId === archive.matchId && c.seasonId === archive.seasonId &&
        c.scheduleSha256 === archive.scheduleSha256 && c.fixtureOrdinal === archive.fixtureOrdinal && c.roundNumber === archive.roundNumber &&
        c.matchDayDate === archive.matchDayDate && c.source === archive.source && c.sourceCompletionSha256 === archive.sourceCompletionSha256 &&
        c.scorecardSha256 === archive.scorecardSha256,
      `ARCHIVE_COMPLETION_BINDING:${fixtureId}`,
    );
  }
  if (reviews) assertReviewsMoment(archive.preparation.moment, archive.events, completion);
  const teams = archive.preparation.selection.teams.map((t) => canonicalJson([t.teamId, t.playerIds]));
  const selected = completion.selectedTeams.map((t) => canonicalJson([t.teamId, t.playerIds]));
  assertTiered(canonicalJson(teams) === canonicalJson(selected), `ARCHIVE_ELEVENS:${fixtureId}`);
  return archive;
}

/**
 * World state V27: a kept match's moment event is the one its set-up planned, the completion's ball limits and reworked
 * target are that event's (120 balls each and no target without one), and an international has none (owner item 370).
 */
function assertReviewsMoment(planned: CompletedTieredReviewsMatchEventArchive["preparation"]["moment"], events: readonly Readonly<{ type: string; payload: unknown }>[], completion: T20TierMatchCompletion | T20InternationalMatchCompletion): void {
  const seen = events.filter((e) => e.type === MOMENT_EVENT_TYPE).map((e) => LimitedOversMomentEventSchema.parse(e.payload));
  assertTiered(seen.length <= 1 && (seen.length === 0 || planned.planned !== null), "ARCHIVE_MOMENT");
  if (completion.completionVersion === "LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1") { assertTiered(planned.planned === null, "ARCHIVE_INTERNATIONAL_MOMENT"); return; }
  if (completion.completionVersion !== "LC_T20_TIER_MATCH_COMPLETION_V4") return;
  assertTiered(canonicalJson([completion.ballLimits, completion.reworkedTarget]) === canonicalJson(seen[0] ? [seen[0].ballLimits, seen[0].target?.after ?? null] : [[120, 120], null]), `ARCHIVE_BALL_LIMITS:${completion.fixtureId}`);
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
    // The keep rule: every club fixture played in the managed tier, and no other club fixture.
    if (entry.managedTierId !== null) {
      const tier = record.tiers.find((t) => t.tierId === entry.managedTierId)!;
      const clubKept = new Set((tier.completedMatches as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed).map((c) => c.fixtureId));
      const allClub = record.tiers.flatMap((t) => t.completedMatches.map((c) => c.fixtureId));
      assertTiered(allClub.every((id) => kept.has(id) === clubKept.has(id)), `ARCHIVE_KEEP_RULE:${entry.seasonId}`);
    } else assertTiered(kept.size === 0, `ARCHIVE_KEEP_RULE:${entry.seasonId}`);
  }
  return set;
}

// ----- Store ---------------------------------------------------------------------------------------------------------

export type TieredStoreName = "games" | "snapshots" | "projections" | "settings";
export type TieredProjectionRow = { saveId: string; scope: string; key: string; payload: string; sha256: string };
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
  /**
   * Stage E2b: the world edit set of a career started from one (identity V3), when it is not yet stored: written once,
   * unchanged, in its own row keyed by its hash. Every commit of such a career needs it supplied or stored.
   */
  worldEditSet?: WorldEditSetV1;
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

/** The first of a finished season's rows, over the scopes its career may use, whose record is the one the state names. */
export function recordRowNamed(rows: readonly (TieredProjectionRow | undefined)[], recordSha256: unknown): TieredProjectionRow | undefined {
  return rows.find((r) => r !== undefined && storedRecordSha256(r) === recordSha256);
}

/** Stage 9B: export V21 holds only world state V20 (wash-outs). */
export const TIERED_EXPORT_V21_REQUIRES_WORLD_STATE_V20 = "LC_TIERED_WORLD_EXPORT_V21_REQUIRES_WORLD_STATE_V20";
/** Export V22 holds only world state V21 (the remembered batting order). */
export const TIERED_EXPORT_V22_REQUIRES_WORLD_STATE_V21 = "LC_TIERED_WORLD_EXPORT_V22_REQUIRES_WORLD_STATE_V21";
/** Export V23 holds only world state V22 (the default names and the two star players). */
export const TIERED_EXPORT_V23_REQUIRES_WORLD_STATE_V22 = "LC_TIERED_WORLD_EXPORT_V23_REQUIRES_WORLD_STATE_V22";
/** Export V25 holds only world state V24 (fixture captain V3 in internationals). */
export const TIERED_EXPORT_V25_REQUIRES_WORLD_STATE_V24 = "LC_TIERED_WORLD_EXPORT_V25_REQUIRES_WORLD_STATE_V24";
export const TIERED_EXPORT_V26_REQUIRES_WORLD_STATE_V25 = "LC_TIERED_WORLD_EXPORT_V26_REQUIRES_WORLD_STATE_V25";
export const TIERED_EXPORT_V27_REQUIRES_WORLD_STATE_V26 = "LC_TIERED_WORLD_EXPORT_V27_REQUIRES_WORLD_STATE_V26";
export const TIERED_EXPORT_V28_REQUIRES_WORLD_STATE_V27 = "LC_TIERED_WORLD_EXPORT_V28_REQUIRES_WORLD_STATE_V27";
export const TIERED_EXPORT_V29_REQUIRES_WORLD_STATE_V28 = "LC_TIERED_WORLD_EXPORT_V29_REQUIRES_WORLD_STATE_V28";
/** Export V9 holds only a season-opening state; a match-day save is exported from its next season opening (stage 4A). */
export const TIERED_EXPORT_REQUIRES_SEASON_OPENING = "LC_TIERED_WORLD_EXPORT_REQUIRES_SEASON_OPENING";
/** Stage 4C: export V9 holds only world state V8; a world state V9 career, or any match-day save, is exported as V10. */
export const TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8 = "LC_TIERED_WORLD_EXPORT_V9_REQUIRES_WORLD_STATE_V8";

export type { PreparedTieredArchives };

export type TieredStreamedOptions = {
  /** Stops between archives; the call then rejects with the signal's reason and writes nothing. */
  signal?: AbortSignal;
  /** Awaited after each archive, so a worker can report progress and its event loop can turn. */
  onArchive?: (done: number, total: number) => Promise<void> | void;
};

// ----- Stage 5E: world state V10's storage ---------------------------------------------------------------------------

/** Export V10 holds world state V8 or V9; a world state V10 career is exported as V11 (stage 5E). */
export const TIERED_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9 = "LC_TIERED_WORLD_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9";
/** Export V11 holds only world state V10 (stage 5E). */
export const TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10 = "LC_TIERED_WORLD_EXPORT_V11_REQUIRES_WORLD_STATE_V10";
export const TIERED_EXPORT_V12_REQUIRES_WORLD_STATE_V11 = "LC_TIERED_WORLD_EXPORT_V12_REQUIRES_WORLD_STATE_V11";
/** Step 6: export V13 holds only world state V12 (the pre-season auction). */
export const TIERED_EXPORT_V13_REQUIRES_WORLD_STATE_V12 = "LC_TIERED_WORLD_EXPORT_V13_REQUIRES_WORLD_STATE_V12";
/** Stage 7D: export V14 holds only world state V13 (targeted scouting). */
export const TIERED_EXPORT_V14_REQUIRES_WORLD_STATE_V13 = "LC_TIERED_WORLD_EXPORT_V14_REQUIRES_WORLD_STATE_V13";
/** Stage 7F: export V15 holds only world state V14 (the managed club's own renewals). */
export const TIERED_EXPORT_V15_REQUIRES_WORLD_STATE_V14 = "LC_TIERED_WORLD_EXPORT_V15_REQUIRES_WORLD_STATE_V14";
/** Stage 8A: export V16 holds only world state V15 (morale, captains and team-mates). */
export const TIERED_EXPORT_V16_REQUIRES_WORLD_STATE_V15 = "LC_TIERED_WORLD_EXPORT_V16_REQUIRES_WORLD_STATE_V15";
/** The name layer: export V17 holds only world state V16 (V15 with the name layer). */
export const TIERED_EXPORT_V17_REQUIRES_WORLD_STATE_V16 = "LC_TIERED_WORLD_EXPORT_V17_REQUIRES_WORLD_STATE_V16";
/** Stage 8B: export V18 holds only world state V17 (personality traits, with or without the name layer). */
export const TIERED_EXPORT_V18_REQUIRES_WORLD_STATE_V17 = "LC_TIERED_WORLD_EXPORT_V18_REQUIRES_WORLD_STATE_V17";
/** Stage 8C: export V19 holds only world state V18 (press conferences). */
export const TIERED_EXPORT_V19_REQUIRES_WORLD_STATE_V18 = "LC_TIERED_WORLD_EXPORT_V19_REQUIRES_WORLD_STATE_V18";
/** Stage E2b: export V20 holds only world state V19 (every new three-tier career, with or without a world edit set). */
export const TIERED_EXPORT_V20_REQUIRES_WORLD_STATE_V19 = "LC_TIERED_WORLD_EXPORT_V20_REQUIRES_WORLD_STATE_V19";

/** The rows a world state V10 season opening is stored as: the opening without its history, and one row a finished season. */
export type StoredOpeningRows = { opening: PreparedRow; history: PreparedRow[] };

/** Stage 7C (item 68): the opening rows a commit of this opening writes, or null when it writes none. */
export const openingRowsFor = (opening: TieredOpeningState): Promise<StoredOpeningRows> | null =>
  storedAsV10(opening.worldStateVersion) ? storedOpeningRowsOf(opening as PersistentWorldStateV10 | PersistentWorldStateV11 | PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28) : null;

/**
 * Splits a world state V10 season opening into its stored rows (stage 5E). Finished season k's history row holds the
 * players who retired after season k and the economy ledger entries of season k; the stored opening keeps the rest,
 * with the ledger entries of the season under way. Joining the rows again gives the opening back exactly (checked
 * here, entry by entry), so the rows are a pure function of the state and the state's own hash binds them.
 */
async function storedOpeningRowsOf(opening: PersistentWorldStateV10 | PersistentWorldStateV11 | PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28): Promise<StoredOpeningRows> {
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
    // Step 6: a V12 opening is stored opening V3, in the same rows and the same shape.
    // Stage 7D: a V13 opening is stored opening V4, in the same rows and the same shape; stage 7F: V14 is stored opening V5.
    // Stage 8A: a V15 opening is stored opening V6.
    // The name layer: a V16 opening is stored opening V7. Stage 8B: a V17 opening is stored opening V8.
    // Stage 8C: a V18 opening is stored opening V9.
    // Stage E2b: a V19 opening is stored opening V10.
    // Stage 9B: a V20 opening is stored opening V11.
    // A V21 opening is stored opening V12, a V22 opening V13, a V24 opening V14, a V25 opening V15, a V26 opening V16, a V27 opening V17, a V28 opening V18.
    storedOpeningVersion: opening.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION ? TIERED_STORED_OPENING_V18_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION ? TIERED_STORED_OPENING_V17_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION ? TIERED_STORED_OPENING_V16_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION ? TIERED_STORED_OPENING_V15_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION ? TIERED_STORED_OPENING_V14_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION ? TIERED_STORED_OPENING_V13_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION ? TIERED_STORED_OPENING_V12_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION ? TIERED_STORED_OPENING_V11_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION ? TIERED_STORED_OPENING_V10_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION ? TIERED_STORED_OPENING_V9_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION ? TIERED_STORED_OPENING_V8_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION ? TIERED_STORED_OPENING_V7_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION ? TIERED_STORED_OPENING_V6_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION ? TIERED_STORED_OPENING_V5_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION ? TIERED_STORED_OPENING_V4_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION ? TIERED_STORED_OPENING_V3_VERSION
      : opening.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION ? TIERED_STORED_OPENING_V2_VERSION : TIERED_STORED_OPENING_VERSION,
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
      (raw.storedOpeningVersion === TIERED_STORED_OPENING_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V2_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V3_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V4_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V5_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V6_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V7_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V8_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V9_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V10_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V11_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V12_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V13_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V14_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V15_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V16_VERSION || raw.storedOpeningVersion === TIERED_STORED_OPENING_V17_VERSION ||
        raw.storedOpeningVersion === TIERED_STORED_OPENING_V18_VERSION) &&
      typeof raw.state === "object" && raw.state !== null &&
      // Stage 7A: stored opening V1 holds a V10 opening and V2 a V11 opening; step 6: V3 a V12 opening.
      (raw.state as { worldStateVersion?: unknown }).worldStateVersion ===
        (raw.storedOpeningVersion === TIERED_STORED_OPENING_V18_VERSION ? PERSISTENT_WORLD_STATE_V28_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V17_VERSION ? PERSISTENT_WORLD_STATE_V27_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V16_VERSION ? PERSISTENT_WORLD_STATE_V26_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V15_VERSION ? PERSISTENT_WORLD_STATE_V25_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V14_VERSION ? PERSISTENT_WORLD_STATE_V24_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V13_VERSION ? PERSISTENT_WORLD_STATE_V22_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V12_VERSION ? PERSISTENT_WORLD_STATE_V21_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V11_VERSION ? PERSISTENT_WORLD_STATE_V20_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V10_VERSION ? PERSISTENT_WORLD_STATE_V19_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V9_VERSION ? PERSISTENT_WORLD_STATE_V18_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V8_VERSION ? PERSISTENT_WORLD_STATE_V17_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V7_VERSION ? PERSISTENT_WORLD_STATE_V16_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V6_VERSION ? PERSISTENT_WORLD_STATE_V15_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V5_VERSION ? PERSISTENT_WORLD_STATE_V14_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V4_VERSION ? PERSISTENT_WORLD_STATE_V13_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V3_VERSION ? PERSISTENT_WORLD_STATE_V12_VERSION
          : raw.storedOpeningVersion === TIERED_STORED_OPENING_V2_VERSION ? PERSISTENT_WORLD_STATE_V11_VERSION : PERSISTENT_WORLD_STATE_V10_VERSION),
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
    const recordRows = tieredRecordRowsOf(state.worldStateVersion);
    const indexOf = new Map(state.seasonArchiveIndex.map((e) => [e.seasonId, e]));
    // A match-day save's season under way: the archives its played matches keep (stage 4A).
    const progressCompletions = isTieredMatchDaySave(saved) ? completionsOfProgress(saved) : null;
    const progressKept = new Set(isTieredMatchDaySave(saved) ? saved.progress.keepRecords.filter((r) => r.keepsArchive).map((r) => r.fixtureId) : []);
    const currentSeasonId = state.currentSeason.seasonId;
    // Stage 5E: a world state V10 checkpoint names its opening by hash; the opening is stored once, as rows.
    const v10Opening = storedAsV10(state.worldStateVersion) ? state as PersistentWorldStateV10 | PersistentWorldStateV11 | PersistentWorldStateV12 | PersistentWorldStateV13 | PersistentWorldStateV14 | PersistentWorldStateV15 | PersistentWorldStateV16 | PersistentWorldStateV17 | PersistentWorldStateV18 | PersistentWorldStateV19 | PersistentWorldStateV20 | PersistentWorldStateV21 | PersistentWorldStateV22 | PersistentWorldStateV24 | PersistentWorldStateV25 | PersistentWorldStateV26 | PersistentWorldStateV27 | PersistentWorldStateV28 : null;
    let checkpoint: unknown = saved;
    let openingRows: StoredOpeningRows | null = null;
    let openingRowSha: string | null = null;
    const stagedOpening = input.preparedImport?.openingSha256;
    if (v10Opening) {
      if (isTieredMatchDaySave(saved)) {
        const { opening: _opening, ...stored } = saved as PersistentWorldStateV10MatchDay | PersistentWorldStateV11MatchDay | PersistentWorldStateV12MatchDay | PersistentWorldStateV13MatchDay | PersistentWorldStateV14MatchDay | PersistentWorldStateV15MatchDay | PersistentWorldStateV16MatchDay | PersistentWorldStateV17MatchDay | PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay;
        void _opening;
        checkpoint = stored;
      } else {
        checkpoint = {
          checkpointVersion: TIERED_OPENING_CHECKPOINT_VERSION, seasonId: currentSeasonId, openingStateSha256: v10Opening.stateSha256, revision: v10Opening.revision,
        } satisfies TieredOpeningCheckpoint;
      }
      // Stage 7C (item 68): a streamed import stores the opening's rows with its other rows (`openingRowsFor`).
      openingRowSha = this.storedOpenings(v10Opening).get(input.saveId) ?? stagedOpening ?? null;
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
      const kind = tieredRecordRowOf(state, record);
      assertTiered(kind, `RECORD_VERSION:${record.seasonId}`);
      const text = canonicalJson(record);
      rows.push({ scope: kind.scope, key: record.seasonId, payload: text, sha256: await seasonSha256Text(text) });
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
    const preparedSeasons = new Set(recordRows.flatMap((r) => [...preparedKeys(r.scope)]));
    const editRow = await worldEditSetRowFor(state, input.worldEditSet);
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
        const stored: (TieredProjectionRow | undefined)[] = [];
        for (const r of recordRows) stored.push((await tx.get("projections", [input.saveId, r.scope, seasonId])) as TieredProjectionRow | undefined);
        assertTiered(recordRowNamed(stored, sha), `RECORD_ROW_MISSING:${seasonId}`);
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
      // Stage E2b: a career from a world edit set keeps the set once, in its own row, never rewritten.
      if (state.worldIdentity.worldIdentityVersion === PERSISTENT_WORLD_IDENTITY_V3_VERSION) {
        const setSha = state.worldIdentity.worldEdit.worldEditSetSha256;
        const stored = (await tx.get("projections", [input.saveId, TIERED_WORLD_EDIT_SET_ROW_SCOPE, setSha])) as TieredProjectionRow | undefined;
        if (stored) assertTiered(!editRow || stored.sha256 === editRow.sha256, "WORLD_EDIT_SET_ROW_CONFLICT");
        else {
          assertTiered(editRow, "WORLD_EDIT_SET_ROW_MISSING");
          tx.put("projections", { saveId: input.saveId, ...editRow } satisfies TieredProjectionRow);
        }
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
        } else if (openingRowSha !== stagedOpening) {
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
   * Stage E2b: the world edit set a career from one keeps (identity V3), checked against the hash the identity names
   * (`WORLD_EDIT_SET_HASH`): its row's text hash, the strict schema and the set's seal. Null for a career without one.
   * Applying it to the pinned base again (`WORLD_EDIT_EFFECTIVE_WORLD`) is the caller's (`verifyWorldEditCareer`).
   */
  async loadWorldEditSet(saveId: string, state: TieredCareerSaveState): Promise<WorldEditSetV1 | null> {
    const opening = tieredSaveOpening(state);
    if (opening.worldIdentity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION) return null;
    const sha = opening.worldIdentity.worldEdit.worldEditSetSha256;
    const row = await this.store.readOnly(["projections"], async (tx) => (await tx.get("projections", [saveId, TIERED_WORLD_EDIT_SET_ROW_SCOPE, sha])) as TieredProjectionRow | undefined);
    assertTiered(row && (await seasonSha256Text(row.payload)) === row.sha256, "WORLD_EDIT_SET_HASH");
    return parseWorldEditSetOf(JSON.parse(row.payload), sha);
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
        // Stage 9B: a V20 career's are V3 rows for the seasons it finished on V20, V2 rows for those before.
        const recordRows = tieredRecordRowsOf((opening as { worldStateVersion?: unknown } | null)?.worldStateVersion);
        const refs = (opening as { completedSeasons?: { seasonId?: unknown; recordSha256?: unknown }[] } | null)?.completedSeasons ?? [];
        const index = (opening as { seasonArchiveIndex?: { seasonId?: unknown }[] } | null)?.seasonArchiveIndex ?? [];
        const records = new Map<string, TieredProjectionRow | undefined>();
        const digests = new Map<string, TieredProjectionRow | undefined>();
        for (const ref of Array.isArray(refs) ? refs : []) {
          if (typeof ref?.seasonId !== "string") continue;
          const stored: (TieredProjectionRow | undefined)[] = [];
          for (const r of recordRows) stored.push((await tx.get("projections", [saveId, r.scope, ref.seasonId])) as TieredProjectionRow | undefined);
          records.set(ref.seasonId, recordRows.length === 1 ? stored[0] : recordRowNamed(stored, ref.recordSha256));
        }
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
            const v12 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION;
            const v13 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION;
            const v14 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION;
            const v15 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION;
            const v16 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION;
            const v17 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION;
            const v18 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION;
            const v19 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION;
            const v20 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION;
            const v21 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION;
            const v22 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION;
            const v24 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION;
            const v25 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION;
            const v26 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION;
            const v28 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;
            const v27 = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION;
            saved = await validateTieredMatchDayState({ ...(v28 ? PersistentWorldStateV28MatchDayStoredSchema : v27 ? PersistentWorldStateV27MatchDayStoredSchema : v26 ? PersistentWorldStateV26MatchDayStoredSchema : v25 ? PersistentWorldStateV25MatchDayStoredSchema : v24 ? PersistentWorldStateV24MatchDayStoredSchema : v22 ? PersistentWorldStateV22MatchDayStoredSchema : v21 ? PersistentWorldStateV21MatchDayStoredSchema : v20 ? PersistentWorldStateV20MatchDayStoredSchema : v19 ? PersistentWorldStateV19MatchDayStoredSchema : v18 ? PersistentWorldStateV18MatchDayStoredSchema : v17 ? PersistentWorldStateV17MatchDayStoredSchema : v16 ? PersistentWorldStateV16MatchDayStoredSchema : v15 ? PersistentWorldStateV15MatchDayStoredSchema : v14 ? PersistentWorldStateV14MatchDayStoredSchema : v13 ? PersistentWorldStateV13MatchDayStoredSchema : v12 ? PersistentWorldStateV12MatchDayStoredSchema : v11 ? PersistentWorldStateV11MatchDayStoredSchema : PersistentWorldStateV10MatchDayStoredSchema).parse(parsed), opening });
          }
          this.storedOpenings(opening).set(saveId, v10.opening!.sha256);
        } else {
          saved = await validateTieredCareerSaveState(parsed);
        }
        assertTiered(saved.revision === row.revision, "CHECKPOINT_REVISION");
        const state = tieredSaveOpening(saved);
        let lastVersion: CompletedTieredSeasonRecord["completedSeasonVersion"] | null = null;
        for (const [k, ref] of state.completedSeasons.entries()) {
          const r = records.get(ref.seasonId);
          assertTiered(r && (await seasonSha256Text(r.payload)) === r.sha256, `RECORD_ROW:${ref.seasonId}`);
          const loadedRecord = await validateCompletedTieredSeasonRecord(JSON.parse(r.payload), ref.recordSha256);
          assertTiered(tieredRecordRowOf(state, loadedRecord) && recordFollows(lastVersion, loadedRecord.completedSeasonVersion), `RECORD_VERSION:${ref.seasonId}`);
          lastVersion = loadedRecord.completedSeasonVersion;
          const entry = state.seasonArchiveIndex[k]!;
          assertTiered(entry.keptFixtureIds.length + entry.digestCount === 192 - washoutsOfRecord(loadedRecord).length, `ARCHIVE_INDEX_COUNTS:${ref.seasonId}`);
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
    // A season's record is in one scope (V1 for world state V8, V2 from V9, stage 4C; V3 for V20, stage 9B; V4 for V27 and V28); the hash binds the row.
    const row = await this.store.readOnly(["projections"], async (tx) => {
      const rows: (TieredProjectionRow | undefined)[] = [];
      for (const r of [RECORD_ROWS_V4, RECORD_ROWS_V3, RECORD_ROWS_V2, RECORD_ROWS_V1]) rows.push((await tx.get("projections", [saveId, r.scope, seasonId])) as TieredProjectionRow | undefined);
      return recordRowNamed(rows, recordSha256);
    });
    assertTiered(row, `RECORD_ROW_MISSING:${seasonId}`);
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

  /**
   * A kept match's events for counting (the Hall of Fame), never for a replay: the text is checked against its row's hash
   * and tied by hash to the result it belongs to, but its events are not hashed again one by one, which takes most of
   * `loadMatchEventArchive`'s time. It reads every archive version, since all carry these fields.
   */
  async loadMatchEventsToCount(saveId: string, fixtureId: string, completion: Readonly<{ sourceCompletionSha256: string; scorecardSha256: string }>): Promise<{ rosterPackSha256: string; events: readonly unknown[] } | null> {
    const row = await this.store.readOnly(["projections"], (tx) => tx.get("projections", [saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE, fixtureId])) as TieredProjectionRow | undefined;
    if (!row) return null;
    const text = await gunzipBase64ToText(row.payload, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES);
    assertTiered((await seasonSha256Text(text)) === row.sha256, `ARCHIVE_ROW_HASH:${fixtureId}`);
    const archive = JSON.parse(text) as { rosterPackSha256: string; sourceCompletionSha256: string; scorecardSha256: string; events: readonly unknown[] };
    assertTiered(archive.sourceCompletionSha256 === completion.sourceCompletionSha256 && archive.scorecardSha256 === completion.scorecardSha256, `ARCHIVE_COMPLETION_BINDING:${fixtureId}`);
    return archive;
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
}

/** Stage E2b: a world edit set checked against the hash a career's identity V3 names: strict schema and seal. */
export async function parseWorldEditSetOf(raw: unknown, expectedSha256: string): Promise<WorldEditSetV1> {
  const parsed = WorldEditSetV1Schema.safeParse(raw);
  assertTiered(parsed.success, "WORLD_EDIT_SET_HASH");
  const { worldEditSetSha256, ...core } = parsed.data;
  assertTiered(worldEditSetSha256 === expectedSha256 && (await sha256Of(WorldEditSetV1CoreSchema.parse(core))) === worldEditSetSha256, "WORLD_EDIT_SET_HASH");
  return parsed.data;
}

/** Stage E2b: the row a supplied world edit set is stored in, checked against the state's identity; null when none is supplied. */
async function worldEditSetRowFor(state: TieredOpeningState, set: WorldEditSetV1 | undefined): Promise<Omit<TieredProjectionRow, "saveId"> | null> {
  if (state.worldIdentity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION) {
    assertTiered(set === undefined, "WORLD_EDIT_SET_WITHOUT_IDENTITY_V3");
    return null;
  }
  if (set === undefined) return null;
  const checked = await parseWorldEditSetOf(set, state.worldIdentity.worldEdit.worldEditSetSha256);
  const payload = canonicalJson(checked);
  return { scope: TIERED_WORLD_EDIT_SET_ROW_SCOPE, key: checked.worldEditSetSha256, payload, sha256: await seasonSha256Text(payload) };
}

/** The title of the copy recovered from a damaged career with this title. */
export const recoveredTitle = (title: string): string => `${title.slice(0, 220)} (Recovered)`;
