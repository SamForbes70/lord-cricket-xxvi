import {
  canonicalJson,
  compareCodePoints,
  MAX_ACTIVE_TEAM_SQUAD_SIZE,
  MIN_ACTIVE_TEAM_SQUAD_SIZE,
  PLAYER_LIFECYCLE_STATE_V2_VERSION,
  type PersistentWorldIdentity,
  type PlayerLifecycleState,
  type PlayerLifecycleStateV2,
  type PlayerTrainingExposureRecord,
  type RetiredPlayerRecord,
  type WorldPack,
} from "@lcxxvi/contracts";
import {
  PLAYER_LIFECYCLE_STATE_V3_VERSION,
  PLAYER_LIFECYCLE_STATE_V4_VERSION,
  PlayerLifecycleStateV3CoreSchema,
  PlayerLifecycleStateV3Schema,
  PlayerLifecycleStateV4CoreSchema,
  PlayerLifecycleStateV4Schema,
  RetiredPlayerRecordV2Schema,
  TieredLifecycleStateSchema,
  type FictionalPlayerLifecycleModelV2,
  type PlayerLifecycleStateV3,
  type PlayerLifecycleStateV3Core,
  type PlayerLifecycleStateV4,
  type PlayerLifecycleStateV4Core,
  type RetiredPlayerRecordV2,
  type TieredLifecycleState,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import {
  aiClubTrainingDirective,
  createInitialPlayerLifecycleState,
  FICTIONAL_PLAYER_LIFECYCLE_MODEL_V1,
  sealPlayerLifecycleState,
  validatePlayerLifecycleState,
} from "./player-lifecycle.js";

/**
 * Plan step 5, stage 3 part B: the 24-club player lifecycle (`LC_PLAYER_LIFECYCLE_STATE_V3_TIERED`). Its rules are the
 * existing lifecycle's (ageing, development, retirement, youth intake), run unchanged by `advancePlayerLifecycleAtSeasonClose`
 * on a lifecycle V2 view of the state. The only difference is the retired record: a V2 record keeps up to 24 clubs.
 *
 * The V2 view carries each retired player's last 8 clubs (the V2 limit); those records are read only to keep their
 * skill-ledger entries, and the state keeps the full V2 records.
 */
const LIFECYCLE_V2_CAREER_TEAM_LIMIT = 8;

function assertTieredLifecycle(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_LIFECYCLE_${code}`);
}

const verifiedTieredLifecycles = new WeakSet<object>();

export function sealTieredLifecycleState(coreInput: PlayerLifecycleStateV3Core): PlayerLifecycleStateV3;
export function sealTieredLifecycleState(coreInput: PlayerLifecycleStateV4Core): PlayerLifecycleStateV4;
export function sealTieredLifecycleState(coreInput: PlayerLifecycleStateV3Core | PlayerLifecycleStateV4Core): TieredLifecycleState;
export function sealTieredLifecycleState(coreInput: PlayerLifecycleStateV3Core | PlayerLifecycleStateV4Core): TieredLifecycleState {
  // Stage E2b: lifecycle state V4 is V3 with lifecycle model V2 (owner item 194).
  if (coreInput.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION) {
    const core = PlayerLifecycleStateV4CoreSchema.parse(coreInput);
    const sealed = PlayerLifecycleStateV4Schema.parse({ ...core, lifecycleSha256: sha256Hex(canonicalStateBytes(core)) });
    verifiedTieredLifecycles.add(sealed);
    return sealed;
  }
  const core = PlayerLifecycleStateV3CoreSchema.parse(coreInput);
  const sealed = PlayerLifecycleStateV3Schema.parse({ ...core, lifecycleSha256: sha256Hex(canonicalStateBytes(core)) });
  verifiedTieredLifecycles.add(sealed);
  return sealed;
}

/**
 * Validates a tiered lifecycle state (V3, or stage E2b's V4): its schema and hash, and the checks
 * `validatePlayerLifecycleState` makes (no active player retired; squads of 18 to 22 with a keeper and five
 * bowling-capable players), plus each player in one squad.
 */
export function validateTieredLifecycleState(raw: unknown): TieredLifecycleState {
  if (typeof raw === "object" && raw !== null && verifiedTieredLifecycles.has(raw)) return raw as TieredLifecycleState;
  const parsed = TieredLifecycleStateSchema.parse(raw);
  const { lifecycleSha256, ...coreRaw } = parsed;
  const core = parsed.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION ? PlayerLifecycleStateV4CoreSchema.parse(coreRaw) : PlayerLifecycleStateV3CoreSchema.parse(coreRaw);
  assertTieredLifecycle(sha256Hex(canonicalStateBytes(core)) === lifecycleSha256, "HASH_MISMATCH");
  if (parsed.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION) {
    const ids = parsed.model.editedPlayerIds;
    assertTieredLifecycle(ids.every((id, i) => i === 0 || ids[i - 1]! < id), "EDITED_PLAYER_IDS_ORDER");
  }
  // The V2 checks on the V2 view (schema, roster pack and squad rules).
  validatePlayerLifecycleState(tieredLifecycleV2View(parsed));
  const retired = new Set(core.retiredPlayers.map((r) => r.playerId));
  const byId = new Map(core.activeWorld.players.map((p) => [p.playerId, p]));
  const seen = new Set<string>();
  for (const team of core.activeWorld.teams) {
    assertTieredLifecycle(team.squadIds.length >= MIN_ACTIVE_TEAM_SQUAD_SIZE && team.squadIds.length <= MAX_ACTIVE_TEAM_SQUAD_SIZE, `SQUAD_SIZE:${team.teamId}`);
    for (const id of team.squadIds) {
      assertTieredLifecycle(!seen.has(id), `PLAYER_IN_TWO_SQUADS:${id}`);
      assertTieredLifecycle(!retired.has(id), `ACTIVE_PLAYER_IS_RETIRED:${id}`);
      assertTieredLifecycle(byId.has(id), `MISSING_SQUAD_PLAYER:${id}`);
      seen.add(id);
    }
    assertTieredLifecycle(team.squadIds.map((id) => byId.get(id)!).filter(isBowlingCapable).length >= 5, `BOWLERS:${team.teamId}`);
  }
  assertTieredLifecycle(seen.size === byId.size, "PLAYER_WITHOUT_SQUAD");
  verifiedTieredLifecycles.add(parsed);
  return parsed;
}

/** Stage E2b: the season-close ceiling of a V4 state's model V2 (95 or 100); undefined for V3 (model V1's 86). */
export function tieredLifecycleSeasonCloseCeiling(state: TieredLifecycleState): number | undefined {
  return state.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION ? state.model.seasonCloseCeiling : undefined;
}

/** Stage E2b: lifecycle model V2 for a career from an edit set: model V1's values with the item 194 ceiling. */
export function fictionalLifecycleModelV2(seasonCloseCeiling: 95 | 100, editedPlayerIds: readonly string[]): FictionalPlayerLifecycleModelV2 {
  return {
    ...FICTIONAL_PLAYER_LIFECYCLE_MODEL_V1,
    modelVersion: "LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V2_EDITED",
    ceilingRule: "ALL_PLAYERS_MODE_MAX",
    seasonCloseCeiling,
    editedPlayerIds: [...editedPlayerIds].sort((a, b) => compareCodePoints(a, b)),
  };
}

/** A V2 retired record from a V2-tiered one: the player's last 8 clubs (the V2 limit). */
function retiredRecordV1(record: RetiredPlayerRecordV2): RetiredPlayerRecord {
  return { ...record, careerTeamIds: record.careerTeamIds.slice(-LIFECYCLE_V2_CAREER_TEAM_LIMIT) };
}

/**
 * The lifecycle V2 view of a tiered state, on which the existing lifecycle functions run unchanged. A V4 state's view
 * holds model V1 (its values are model V2's without the ceiling fields); the ceiling is passed to the season close
 * separately (`tieredLifecycleSeasonCloseCeiling`).
 */
export function tieredLifecycleV2View(state: TieredLifecycleState): PlayerLifecycleStateV2 {
  const { lifecycleSha256: _hash, ...core } = state;
  void _hash;
  const model = core.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION ? modelV1Of(core.model) : core.model;
  return sealPlayerLifecycleState({
    ...core,
    model,
    lifecycleVersion: PLAYER_LIFECYCLE_STATE_V2_VERSION,
    retiredPlayers: core.retiredPlayers.map(retiredRecordV1),
  }) as PlayerLifecycleStateV2;
}

function modelV1Of(model: FictionalPlayerLifecycleModelV2): PlayerLifecycleStateV2["model"] {
  const { ceilingRule: _rule, seasonCloseCeiling: _ceiling, editedPlayerIds: _ids, ...rest } = model;
  void _rule; void _ceiling; void _ids;
  return { ...rest, modelVersion: FICTIONAL_PLAYER_LIFECYCLE_MODEL_V1.modelVersion };
}

/**
 * The tiered state after a V2 view was advanced: every field from the view, and the retired records from `retired`
 * (the full V2 records), which must name exactly the view's retired players. With `like` a V4 state (stage E2b), the
 * result is V4 with `like`'s model V2; otherwise V3.
 */
export function tieredLifecycleFromV2View(view: PlayerLifecycleState, retired: readonly RetiredPlayerRecordV2[]): PlayerLifecycleStateV3;
export function tieredLifecycleFromV2View(view: PlayerLifecycleState, retired: readonly RetiredPlayerRecordV2[], like: TieredLifecycleState | null): TieredLifecycleState;
export function tieredLifecycleFromV2View(view: PlayerLifecycleState, retired: readonly RetiredPlayerRecordV2[], like: TieredLifecycleState | null = null): TieredLifecycleState {
  assertTieredLifecycle(view.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V2_VERSION, "VIEW_NOT_V2");
  const viewIds = view.retiredPlayers.map((r) => r.playerId).sort(compareCodePoints);
  const fullIds = retired.map((r) => r.playerId).sort(compareCodePoints);
  assertTieredLifecycle(canonicalJson(viewIds) === canonicalJson(fullIds), "RETIRED_RECORDS_DIFFER");
  const { lifecycleSha256: _hash, ...core } = view;
  void _hash;
  const retiredPlayers = [...retired].map((r) => RetiredPlayerRecordV2Schema.parse(r)).sort((a, b) => compareCodePoints(a.playerId, b.playerId));
  if (like?.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION) {
    assertTieredLifecycle(canonicalJson(modelV1Of(like.model)) === canonicalJson(core.model), "VIEW_MODEL_DIFFERS");
    return sealTieredLifecycleState({ ...core, lifecycleVersion: PLAYER_LIFECYCLE_STATE_V4_VERSION, model: like.model, retiredPlayers });
  }
  return sealTieredLifecycleState({ ...core, lifecycleVersion: PLAYER_LIFECYCLE_STATE_V3_VERSION, retiredPlayers });
}

/**
 * A new career's lifecycle: `createInitialPlayerLifecycleState` (lifecycle V2 rules, the roster pack used at once) as V3;
 * with `modelV2` (stage E2b, a career from an edit set), as V4 holding that model. Ratings are kept as given.
 */
export function createInitialTieredLifecycleState(input: {
  worldIdentity: PersistentWorldIdentity;
  baseWorld: WorldPack;
  calendarYear: number;
}): PlayerLifecycleStateV3;
export function createInitialTieredLifecycleState(input: {
  worldIdentity: PersistentWorldIdentity;
  baseWorld: WorldPack;
  calendarYear: number;
  modelV2?: FictionalPlayerLifecycleModelV2 | null;
}): TieredLifecycleState;
export function createInitialTieredLifecycleState(input: {
  worldIdentity: PersistentWorldIdentity;
  baseWorld: WorldPack;
  calendarYear: number;
  modelV2?: FictionalPlayerLifecycleModelV2 | null;
}): TieredLifecycleState {
  const view = createInitialPlayerLifecycleState({
    worldIdentity: input.worldIdentity,
    baseWorld: input.baseWorld,
    seasonNumber: 1,
    calendarYear: input.calendarYear,
    useRosterPackImmediately: true,
    lifecycleVersion: PLAYER_LIFECYCLE_STATE_V2_VERSION,
  });
  const v3 = tieredLifecycleFromV2View(view, []);
  if (!input.modelV2) return v3;
  const { lifecycleSha256: _hash, ...core } = v3;
  void _hash;
  return sealTieredLifecycleState({ ...core, lifecycleVersion: PLAYER_LIFECYCLE_STATE_V4_VERSION, model: input.modelV2 });
}

/**
 * A season's training exposure, day by day, as the career records it: every club follows the computer club policy
 * (`aiClubTrainingDirective`), which is applied each day to the exposure so far. In the headless run no club is managed
 * by a person, so the managed club trains by the same policy (stage 3 part B deviation).
 */
export function recordTieredSeasonTraining<S extends TieredLifecycleState>(state: S, daysElapsed: number): S {
  assertTieredLifecycle(Number.isInteger(daysElapsed) && daysElapsed >= 0, "DAYS_ELAPSED");
  const role = new Map(state.activeWorld.players.map((p) => [p.playerId, p.role]));
  const exposure: PlayerTrainingExposureRecord[] = state.seasonTrainingExposure.map((e) => ({ ...e }));
  for (let day = 0; day < daysElapsed; day += 1) {
    for (const entry of exposure) {
      const playerRole = role.get(entry.playerId);
      const directive = playerRole === undefined ? "REST" : aiClubTrainingDirective(playerRole, entry);
      if (directive === "BATTING_PRACTICE") entry.battingPracticeDays += 1;
      else if (directive === "BOWLING_PRACTICE") entry.bowlingPracticeDays += 1;
      else if (directive === "FIELDING_PRACTICE") entry.fieldingPracticeDays += 1;
      else entry.restDays += 1;
    }
  }
  const { lifecycleSha256: _hash, ...core } = state;
  void _hash;
  return sealTieredLifecycleState({ ...core, seasonTrainingExposure: exposure } as PlayerLifecycleStateV3Core | PlayerLifecycleStateV4Core) as S;
}
