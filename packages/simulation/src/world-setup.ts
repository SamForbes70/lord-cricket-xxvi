import {
  CALIBRATED_T20_05_MODEL_ID,
  CALIBRATED_T20_02_MODEL_ID,
  CALIBRATED_T20_03_MODEL_ID,
  CALIBRATED_T20_MODEL_ID,
  canonicalJson,
  AnyT20MatchSetupRequestSchema,
  AnyODIMatchSetupRequestSchema,
  AnyRed5MatchSetupRequestSchema,
  type Player,
  type Ground,
  type RuleManifest,
  type DefaultWorldManifest,
  type MatchVersions,
  type T20TeamSelection,
  type MatchMomentSetup,
  type PlannedMoment,
} from "@lcxxvi/contracts";
import {
  DELIVERY_STAGE_PACK,
  DELIVERY_STAGE_PACK_SHA256,
  FROZEN_WORLD_PINS,
  MODEL_PACK_SHA256,
  RULE_MANIFESTS,
  SYNTHETIC_ALPHA_PACK,
  isBowlingCapable,
  validateDefaultWorld,
} from "@lcxxvi/data";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import { isOneDayGameplayModel, isT20BallChoiceModel, isT20ExhibitionModel, MODEL_REGISTRY, registeredModel, type RegisteredModel } from "./model-registry.js";

const VERIFIED_SETUP_INSTANCES = new WeakSet<object>();
const VERIFIED_ODI_SETUP_INSTANCES = new WeakSet<object>();
const VERIFIED_RED5_SETUP_INSTANCES = new WeakSet<object>();
/** In-process authenticity marker: a JSON object with fabricated hashes is not a validated 07A setup. */
export function isVerifiedFrozenT20Setup(
  value: unknown,
): value is FrozenT20Setup {
  return (
    !!value && typeof value === "object" && VERIFIED_SETUP_INSTANCES.has(value)
  );
}
const REQUIRED_MODEL = canonicalJson(SYNTHETIC_ALPHA_PACK);
const REQUIRED_STAGE = canonicalJson(DELIVERY_STAGE_PACK);
const T20_RULE = RULE_MANIFESTS.find((rule) => rule.rulesId === "LC_T20_01");
if (!T20_RULE)
  throw new Error("INVALID_SETUP: frozen T20 rule manifest missing");
const REQUIRED_RULE = canonicalJson(T20_RULE);
const ODI_RULE = RULE_MANIFESTS.find((rule) => rule.rulesId === "LC_ODI_01");
if (!ODI_RULE)
  throw new Error("INVALID_SETUP: frozen ODI rule manifest missing");
const REQUIRED_ODI_RULE = canonicalJson(ODI_RULE);
const RED5_RULE = RULE_MANIFESTS.find((rule) => rule.rulesId === "LC_RED5_01");
if (!RED5_RULE) throw new Error("INVALID_SETUP: frozen red-ball rule manifest missing");
const REQUIRED_RED5_RULE = canonicalJson(RED5_RULE);

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`INVALID_T20_SETUP: ${message}`);
}
/** Freeze validated copies rather than caller-owned input objects. Arrays are frozen too. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
export type FrozenTeamSelection = Readonly<{
  teamId: string;
  name: string;
  playerIds: readonly string[];
  xi: readonly Readonly<Player>[];
  captainId: string;
  keeperId: string;
}>;
type FrozenT20SetupFields = Readonly<{
  gameId: string;
  matchId: string;
  seed: string;
  format: "T20";
  teams: readonly [FrozenTeamSelection, FrozenTeamSelection];
  ground: Readonly<Ground>;
  versions: Readonly<MatchVersions>;
  stagePackHash: string;
  modelStatus: "SYNTHETIC_ALPHA";
  worldSeed: string;
  fixtureOnly: true;
}>;
/** What a request of V1 to V4 freezes to. */
export type FrozenT20SetupV1 = FrozenT20SetupFields & Readonly<{ setupVersion: "LC_T20_SETUP_V1" }>;
/** ADR 052: a V5 request keeps its own version, because it has one more entry. */
export type FrozenT20SetupV5 = FrozenT20SetupFields & Readonly<{ setupVersion: "LC_T20_SETUP_V5"; moment: Readonly<MatchMomentSetup> }>;
export type FrozenT20Setup = FrozenT20SetupV1 | FrozenT20SetupV5;
/**
 * Accepts the exact original UTF-8 world file bytes. It cannot be tricked by
 * JSON reformatting, altered manifests or a forged caller-supplied hash.
 */
export function verifyFrozenWorldBytes(
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
): {
  world: ReturnType<typeof validateDefaultWorld>["world"];
  manifest: DefaultWorldManifest;
} {
  assert(
    worldBytes instanceof Uint8Array && worldBytes.byteLength > 0,
    "world bytes missing",
  );
  const rawHash = sha256Hex(worldBytes);
  assert(
    rawHash === FROZEN_WORLD_PINS.worldFileSha256,
    "world file bytes are not the frozen published world",
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(worldBytes),
    );
  } catch {
    throw new Error("INVALID_T20_SETUP: world bytes are not strict UTF-8 JSON");
  }
  const validated = validateDefaultWorld(parsed, manifestInput);
  assert(
    worldBytes.byteLength === validated.manifest.worldByteLength,
    "world file length mismatch",
  );
  assert(
    rawHash === validated.manifest.worldFileSha256,
    "world file manifest hash mismatch",
  );
  const canonicalHash = sha256Hex(canonicalStateBytes(validated.world));
  assert(
    canonicalHash === validated.manifest.worldCanonicalSha256,
    "canonical world manifest hash mismatch",
  );
  assert(
    canonicalHash === FROZEN_WORLD_PINS.worldCanonicalSha256,
    "published canonical world pin mismatch",
  );
  return validated;
}

/**
 * Pass 07A immutable, pre-toss T20 bootstrap. This function NEVER samples a
 * toss, starts an innings, grants gameplay or mutates the world/selected XIs.
 * The caller passes frozen trusted rule/model/stage objects and file bytes.
 */
export function validateT20MatchSetup(
  input: unknown,
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
  ruleInput: unknown = T20_RULE,
  modelInput: unknown = SYNTHETIC_ALPHA_PACK,
  stageInput: unknown = DELIVERY_STAGE_PACK,
): FrozenT20Setup {
  return buildT20MatchSetup(input, worldBytes, manifestInput, ruleInput, modelInput, stageInput, null);
}

/**
 * Stage C RESEARCH ONLY (owner decision, 25 November 2026, option A). The same validation as
 * validateT20MatchSetup, on the same synthetic-alpha-01 request, but the frozen set-up records the research model
 * named by the explicit `researchModelId` argument in `versions.model` and `versions.modelHash`, so the engine
 * generates with that model and every record names it truthfully. Used only by research scripts and tests: no game
 * set-up, career, save, UI or default calls it, and a session built from it cannot be rehydrated from a save
 * (rehydration goes through validateT20MatchSetup). `modelStatus` stays "SYNTHETIC_ALPHA" because the frozen set-up
 * type is a persisted literal that this change must not widen.
 */
export function validateT20ResearchMatchSetup(
  input: unknown,
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
  researchModelId: typeof CALIBRATED_T20_MODEL_ID | typeof CALIBRATED_T20_02_MODEL_ID | typeof CALIBRATED_T20_03_MODEL_ID,
): FrozenT20Setup {
  // C6: calibrated-t20-02 is a second research model, reachable only here, like calibrated-t20-01.
  // C7: calibrated-t20-03 (aggression balance) is reachable here as well.
  assert(researchModelId === CALIBRATED_T20_MODEL_ID || researchModelId === CALIBRATED_T20_02_MODEL_ID ||
    researchModelId === CALIBRATED_T20_03_MODEL_ID, "unsupported research model ID");
  return buildT20MatchSetup(input, worldBytes, manifestInput, T20_RULE, SYNTHETIC_ALPHA_PACK, DELIVERY_STAGE_PACK,
    MODEL_REGISTRY[researchModelId]);
}

/**
 * ADR 052, MEASURING ONLY: a V5 set-up with the moment a paired trial wants in place of the one the match's name gives. Used
 * only by scripts and tests. It cannot be saved and opened again or imported, because both go through validateT20MatchSetup.
 */
export function validateT20MomentResearchSetup(
  input: unknown, worldBytes: Readonly<Uint8Array>, manifestInput: unknown, planned: PlannedMoment | null,
): FrozenT20Setup {
  return buildT20MatchSetup(input, worldBytes, manifestInput, T20_RULE, SYNTHETIC_ALPHA_PACK, DELIVERY_STAGE_PACK, null, { planned });
}

function buildT20MatchSetup(
  input: unknown,
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
  ruleInput: unknown,
  modelInput: unknown,
  stageInput: unknown,
  research: RegisteredModel | null,
  momentTrial: Readonly<{ planned: PlannedMoment | null }> | null = null,
): FrozenT20Setup {
  const request = AnyT20MatchSetupRequestSchema.parse(input);
  const { world, manifest } = verifyFrozenWorldBytes(worldBytes, manifestInput);
  assert(request.setup.format === "T20", "only T20 setup is supported");
  assert(request.setup.worldPackId === world.packId, "wrong world ID");
  assert(request.setup.randomId === manifest.randomId, "unsupported random ID");
  // V2 (owner decision, 29 November 2026): the request itself names a registered gameplay model other than
  // synthetic-alpha-01. V1 requests keep the world manifest's model, as before. The research entry point stays V1.
  let gameplay: RegisteredModel | null = null;
  if (request.setupVersion === "LC_T20_SETUP_V2") {
    assert(research === null, "a research set-up must use a V1 request");
    gameplay = registeredModel(request.setup.modelId, request.modelHash);
    assert(gameplay !== null && gameplay.gameplay && gameplay.modelId !== manifest.modelId, "unsupported gameplay model");
  } else if (request.setupVersion === "LC_T20_SETUP_V3") {
    // ADR 048: V3 names the T20 exhibition model (calibrated-t20-04) and nothing else; V2 never names it.
    assert(research === null, "a research set-up must use a V1 request");
    gameplay = registeredModel(request.setup.modelId, request.modelHash);
    assert(isT20ExhibitionModel(gameplay) && gameplay.modelId !== manifest.modelId, "unsupported gameplay model");
  } else if (request.setupVersion === "LC_T20_SETUP_V4" || request.setupVersion === "LC_T20_SETUP_V5") {
    // ADR 051 and 052: V4 and V5 name calibrated-t20-05 and nothing else; V2 and V3 never name it.
    assert(research === null, "a research set-up must use a V1 request");
    gameplay = registeredModel(request.setup.modelId, request.modelHash);
    assert(isT20BallChoiceModel(gameplay) && gameplay.modelId === CALIBRATED_T20_05_MODEL_ID, "unsupported gameplay model");
  } else {
    assert(request.setup.modelId === manifest.modelId, "unsupported model ID");
  }
  // ADR 052: the moment is worked out from the match's own name, never taken on trust.
  let moment: MatchMomentSetup | null = null;
  if (request.setupVersion === "LC_T20_SETUP_V5") {
    const { matchId, groundId, teamIds } = request.setup;
    const expected = singleMatchMoment({ matchId, format: "T20", ground: groundId, teams: teamIds.map((id) => ({ id })) }, request.moment.exempt);
    assert(momentTrial !== null || canonicalJson(request.moment) === canonicalJson(expected), "the moment is not this match's");
    moment = structuredClone(momentTrial ? { ...expected, planned: momentTrial.planned } : expected);
  } else assert(momentTrial === null, "a moment trial must use a V5 request");
  const chosen = research ?? gameplay;
  assert(
    request.setup.rulesId === "LC_T20_01" &&
      world.rulesIds.includes(request.setup.rulesId),
    "unsupported T20 rules",
  );
  assert(
    !request.setup.capabilities.limitedOversRain &&
      !request.setup.capabilities.superOver &&
      !request.setup.capabilities.injuries &&
      !request.setup.capabilities.prediction,
    "unsupported gameplay capability enabled",
  );
  assert(
    request.worldFileSha256 === manifest.worldFileSha256 &&
      request.worldCanonicalSha256 === manifest.worldCanonicalSha256,
    "setup world hash mismatch",
  );
  assert(
    canonicalJson(ruleInput) === REQUIRED_RULE,
    "non-pinned T20 rule manifest",
  );
  assert(
    canonicalJson(modelInput) === REQUIRED_MODEL,
    "non-pinned probability pack",
  );
  assert(
    canonicalJson(stageInput) === REQUIRED_STAGE,
    "non-pinned conditional-delivery stage pack",
  );
  const ruleHash = sha256Hex(canonicalStateBytes(ruleInput));
  assert(request.rulesHash === ruleHash, "T20 rules hash mismatch");
  assert(
    gameplay !== null ||
      (request.modelHash === MODEL_PACK_SHA256 && request.modelHash === manifest.modelHash),
    "probability model hash mismatch",
  );
  assert(
    request.stagePackHash === DELIVERY_STAGE_PACK_SHA256 &&
      request.stagePackHash === manifest.stagePackHash,
    "stage pack hash mismatch",
  );
  assert(
    (ruleInput as RuleManifest).format === "T20" &&
      (ruleInput as RuleManifest).allocatedBalls === 120 &&
      (ruleInput as RuleManifest).bowlerMaxBalls === 24 &&
      (stageInput as typeof DELIVERY_STAGE_PACK).noLiveMatchOrCalibration,
    "T20 setup cannot enable unsupported game rules or live play",
  );
  assert(new Set(request.setup.teamIds).size === 2, "teams must differ");
  assert(
    request.selectedTeams.every(
      (selection, index) => selection.teamId === request.setup.teamIds[index],
    ),
    "selection order must equal match team order",
  );
  const byId = new Map(
    world.players.map((player) => [player.playerId, player]),
  );
  const selectedTeams = request.selectedTeams.map(
    (selection: T20TeamSelection): FrozenTeamSelection => {
      const team = world.teams.find(
        (candidate) => candidate.teamId === selection.teamId,
      );
      assert(!!team, `unknown team ${selection.teamId}`);
      assert(
        new Set(selection.playerIds).size === 11,
        `duplicate player in XI ${selection.teamId}`,
      );
      const teamSquad = new Set(team.squadIds);
      assert(
        selection.playerIds.every((id) => teamSquad.has(id) && byId.has(id)),
        `XI player not in own squad ${selection.teamId}`,
      );
      assert(
        selection.playerIds.includes(selection.captainId),
        `captain not selected ${selection.teamId}`,
      );
      assert(
        selection.playerIds.includes(selection.keeperId),
        `keeper not selected ${selection.teamId}`,
      );
      const players = selection.playerIds.map((id) => byId.get(id)!);
      assert(
        players.find((p) => p.playerId === selection.keeperId)?.role ===
          "KEEPER",
        `designated keeper ineligible ${selection.teamId}`,
      );
      assert(
        players.filter(isBowlingCapable).length >= 5,
        `XI lacks five bowling-capable players ${selection.teamId}`,
      );
      return deepFreeze({
        teamId: team.teamId,
        name: team.name,
        playerIds: [...selection.playerIds],
        xi: players.map((player) => structuredClone(player)),
        captainId: selection.captainId,
        keeperId: selection.keeperId,
      });
    },
  ) as [FrozenTeamSelection, FrozenTeamSelection];
  const allPlayers = selectedTeams.flatMap((team) => team.playerIds);
  assert(new Set(allPlayers).size === 22, "teams cannot share XI players");
  const ground = world.grounds.find(
    (g) => g.groundId === request.setup.groundId,
  );
  assert(!!ground, "unknown match ground");
  const versions: MatchVersions = {
    schema: "1.0.0",
    engine: "LC_T20_SETUP_V1",
    random: manifest.randomId,
    rules: request.setup.rulesId,
    rulesHash: ruleHash,
    model: chosen ? chosen.modelId : manifest.modelId,
    modelHash: chosen ? chosen.modelHash : MODEL_PACK_SHA256,
    worldHash: manifest.worldCanonicalSha256,
  };
  const frozen: FrozenT20Setup = deepFreeze({
    ...(moment ? { setupVersion: "LC_T20_SETUP_V5" as const, moment } : { setupVersion: "LC_T20_SETUP_V1" as const }),
    gameId: request.setup.gameId,
    matchId: request.setup.matchId,
    seed: request.setup.seed,
    format: "T20" as const,
    teams: selectedTeams,
    ground: structuredClone(ground),
    versions,
    stagePackHash: DELIVERY_STAGE_PACK_SHA256,
    modelStatus: "SYNTHETIC_ALPHA" as const,
    worldSeed: manifest.worldSeed,
    fixtureOnly: true as const,
  });
  VERIFIED_SETUP_INSTANCES.add(frozen);
  return frozen;
}

type FrozenODISetupFields = Readonly<{
  gameId: string;
  matchId: string;
  seed: string;
  format: "ODI";
  teams: readonly [FrozenTeamSelection, FrozenTeamSelection];
  ground: Readonly<Ground>;
  versions: Readonly<MatchVersions>;
  stagePackHash: string;
  modelStatus: "SYNTHETIC_ALPHA";
  worldSeed: string;
  fixtureOnly: true;
}>;
/** What a request of V1 or V2 freezes to. */
export type FrozenODISetupV1 = FrozenODISetupFields & Readonly<{ setupVersion: "LC_ODI_SETUP_V1" }>;
/** ADR 052: a V3 request keeps its own version, because it has one more entry. */
export type FrozenODISetupV3 = FrozenODISetupFields & Readonly<{ setupVersion: "LC_ODI_SETUP_V3"; moment: Readonly<MatchMomentSetup> }>;
export type FrozenODISetup = FrozenODISetupV1 | FrozenODISetupV3;

export function isVerifiedFrozenODISetup(
  value: unknown,
): value is FrozenODISetup {
  return (
    !!value &&
    typeof value === "object" &&
    VERIFIED_ODI_SETUP_INSTANCES.has(value)
  );
}

/**
 * Pass 10 immutable pre-toss ODI bootstrap. Rain/DLS remains disabled.
 * ADR 045: an `LC_ODI_SETUP_V2` request names the registered one-day gameplay model (calibrated-odi-01) in
 * `setup.modelId` and `modelHash`, and the frozen set-up records it in `versions.model` and `versions.modelHash`. The
 * frozen set-up keeps `setupVersion: "LC_ODI_SETUP_V1"` and `modelStatus: "SYNTHETIC_ALPHA"` (they describe the frozen
 * world file, as for T20), so every V1 set-up, and its setup hash, is exactly as before.
 * ADR 052: an `LC_ODI_SETUP_V3` request is V2's with the match's unusual moment, and is frozen as V3.
 */
export function validateODIMatchSetup(
  input: unknown,
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
  ruleInput: unknown = ODI_RULE,
  modelInput: unknown = SYNTHETIC_ALPHA_PACK,
  stageInput: unknown = DELIVERY_STAGE_PACK,
): FrozenODISetup {
  return buildODIMatchSetup(input, worldBytes, manifestInput, ruleInput, modelInput, stageInput, null);
}

/**
 * ADR 052, MEASURING ONLY: a V3 set-up with the moment a paired trial wants in place of the one the match's name gives. Used
 * only by scripts and tests. It cannot be saved and opened again or imported, because both go through validateODIMatchSetup.
 */
export function validateODIMomentResearchSetup(
  input: unknown, worldBytes: Readonly<Uint8Array>, manifestInput: unknown, planned: PlannedMoment | null,
): FrozenODISetup {
  return buildODIMatchSetup(input, worldBytes, manifestInput, ODI_RULE, SYNTHETIC_ALPHA_PACK, DELIVERY_STAGE_PACK, { planned });
}

function buildODIMatchSetup(
  input: unknown,
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
  ruleInput: unknown,
  modelInput: unknown,
  stageInput: unknown,
  momentTrial: Readonly<{ planned: PlannedMoment | null }> | null,
): FrozenODISetup {
  const request = AnyODIMatchSetupRequestSchema.parse(input);
  const { world, manifest } = verifyFrozenWorldBytes(worldBytes, manifestInput);
  assert(request.setup.format === "ODI", "only ODI setup is supported");
  assert(request.setup.worldPackId === world.packId, "wrong world ID");
  assert(request.setup.randomId === manifest.randomId, "unsupported random ID");
  // V2 (ADR 045): the request names the one-day gameplay model. V1 keeps the world manifest's model, as before.
  let gameplay: RegisteredModel | null = null;
  if (request.setupVersion === "LC_ODI_SETUP_V2" || request.setupVersion === "LC_ODI_SETUP_V3") {
    gameplay = registeredModel(request.setup.modelId, request.modelHash);
    assert(isOneDayGameplayModel(gameplay) && gameplay.modelId !== manifest.modelId, "unsupported gameplay model");
  } else {
    assert(request.setup.modelId === manifest.modelId, "unsupported model ID");
  }
  // ADR 052: the moment is worked out from the match's own name, never taken on trust.
  let moment: MatchMomentSetup | null = null;
  if (request.setupVersion === "LC_ODI_SETUP_V3") {
    const { matchId, groundId, teamIds } = request.setup;
    const expected = singleMatchMoment({ matchId, format: "ODI", ground: groundId, teams: teamIds.map((id) => ({ id })) }, request.moment.exempt);
    assert(momentTrial !== null || canonicalJson(request.moment) === canonicalJson(expected), "the moment is not this match's");
    moment = structuredClone(momentTrial ? { ...expected, planned: momentTrial.planned } : expected);
  } else assert(momentTrial === null, "a moment trial must use a V3 request");
  assert(
    request.setup.rulesId === "LC_ODI_01" &&
      world.rulesIds.includes(request.setup.rulesId),
    "unsupported ODI rules",
  );
  assert(
    !request.setup.capabilities.limitedOversRain &&
      !request.setup.capabilities.superOver &&
      !request.setup.capabilities.injuries &&
      !request.setup.capabilities.prediction,
    "unsupported gameplay capability enabled",
  );
  assert(
    request.worldFileSha256 === manifest.worldFileSha256 &&
      request.worldCanonicalSha256 === manifest.worldCanonicalSha256,
    "setup world hash mismatch",
  );
  assert(
    canonicalJson(ruleInput) === REQUIRED_ODI_RULE,
    "non-pinned ODI rule manifest",
  );
  assert(
    canonicalJson(modelInput) === REQUIRED_MODEL,
    "non-pinned probability pack",
  );
  assert(
    canonicalJson(stageInput) === REQUIRED_STAGE,
    "non-pinned conditional-delivery stage pack",
  );
  const ruleHash = sha256Hex(canonicalStateBytes(ruleInput));
  assert(request.rulesHash === ruleHash, "ODI rules hash mismatch");
  assert(
    gameplay !== null ||
      (request.modelHash === MODEL_PACK_SHA256 && request.modelHash === manifest.modelHash),
    "probability model hash mismatch",
  );
  assert(
    request.stagePackHash === DELIVERY_STAGE_PACK_SHA256 &&
      request.stagePackHash === manifest.stagePackHash,
    "stage pack hash mismatch",
  );
  assert(
    (ruleInput as RuleManifest).format === "ODI" &&
      (ruleInput as RuleManifest).allocatedBalls === 300 &&
      (ruleInput as RuleManifest).bowlerMaxBalls === 60 &&
      (stageInput as typeof DELIVERY_STAGE_PACK).noLiveMatchOrCalibration,
    "ODI setup cannot enable unsupported game rules or live play",
  );
  assert(new Set(request.setup.teamIds).size === 2, "teams must differ");
  assert(
    request.selectedTeams.every(
      (selection, index) => selection.teamId === request.setup.teamIds[index],
    ),
    "selection order must equal match team order",
  );
  const byId = new Map(
    world.players.map((player) => [player.playerId, player]),
  );
  const selectedTeams = request.selectedTeams.map(
    (selection: T20TeamSelection): FrozenTeamSelection => {
      const team = world.teams.find(
        (candidate) => candidate.teamId === selection.teamId,
      );
      assert(!!team, `unknown team ${selection.teamId}`);
      assert(
        new Set(selection.playerIds).size === 11,
        `duplicate player in XI ${selection.teamId}`,
      );
      const teamSquad = new Set(team.squadIds);
      assert(
        selection.playerIds.every((id) => teamSquad.has(id) && byId.has(id)),
        `XI player not in own squad ${selection.teamId}`,
      );
      assert(
        selection.playerIds.includes(selection.captainId),
        `captain not selected ${selection.teamId}`,
      );
      assert(
        selection.playerIds.includes(selection.keeperId),
        `keeper not selected ${selection.teamId}`,
      );
      const players = selection.playerIds.map((id) => byId.get(id)!);
      assert(
        players.find((p) => p.playerId === selection.keeperId)?.role ===
          "KEEPER",
        `designated keeper ineligible ${selection.teamId}`,
      );
      assert(
        players.filter(isBowlingCapable).length >= 5,
        `XI lacks five bowling-capable players ${selection.teamId}`,
      );
      return deepFreeze({
        teamId: team.teamId,
        name: team.name,
        playerIds: [...selection.playerIds],
        xi: players.map((player) => structuredClone(player)),
        captainId: selection.captainId,
        keeperId: selection.keeperId,
      });
    },
  ) as [FrozenTeamSelection, FrozenTeamSelection];
  const allPlayers = selectedTeams.flatMap((team) => team.playerIds);
  assert(new Set(allPlayers).size === 22, "teams cannot share XI players");
  const ground = world.grounds.find(
    (g) => g.groundId === request.setup.groundId,
  );
  assert(!!ground, "unknown match ground");
  const versions: MatchVersions = {
    schema: "1.0.0",
    engine: "LC_ODI_SETUP_V1",
    random: manifest.randomId,
    rules: request.setup.rulesId,
    rulesHash: ruleHash,
    model: gameplay ? gameplay.modelId : manifest.modelId,
    modelHash: gameplay ? gameplay.modelHash : MODEL_PACK_SHA256,
    worldHash: manifest.worldCanonicalSha256,
  };
  const frozen: FrozenODISetup = deepFreeze({
    ...(moment ? { setupVersion: "LC_ODI_SETUP_V3" as const, moment } : { setupVersion: "LC_ODI_SETUP_V1" as const }),
    gameId: request.setup.gameId,
    matchId: request.setup.matchId,
    seed: request.setup.seed,
    format: "ODI" as const,
    teams: selectedTeams,
    ground: structuredClone(ground),
    versions,
    stagePackHash: DELIVERY_STAGE_PACK_SHA256,
    modelStatus: "SYNTHETIC_ALPHA" as const,
    worldSeed: manifest.worldSeed,
    fixtureOnly: true as const,
  });
  VERIFIED_ODI_SETUP_INSTANCES.add(frozen);
  return frozen;
}


type FrozenRed5SetupFields = Readonly<{
  gameId:string; matchId:string; seed:string; format:"RED_BALL";
  teams: readonly [FrozenTeamSelection,FrozenTeamSelection]; ground:Readonly<Ground>; versions:Readonly<MatchVersions>;
  stagePackHash:string; modelStatus:"SYNTHETIC_ALPHA"; worldSeed:string; fixtureOnly:true;
}>;
export type FrozenRed5SetupV1 = FrozenRed5SetupFields & Readonly<{ setupVersion: "LC_RED5_SETUP_V1" }>;
/** ADR 052: a V2 request keeps its own version, because it has one more entry. */
export type FrozenRed5SetupV2 = FrozenRed5SetupFields & Readonly<{ setupVersion: "LC_RED5_SETUP_V2"; moment: Readonly<MatchMomentSetup> }>;
export type FrozenRed5Setup = FrozenRed5SetupV1 | FrozenRed5SetupV2;
export function isVerifiedFrozenRed5Setup(value:unknown): value is FrozenRed5Setup { return !!value && typeof value === "object" && VERIFIED_RED5_SETUP_INSTANCES.has(value); }
export function validateRed5MatchSetup(input:unknown, worldBytes:Readonly<Uint8Array>, manifestInput:unknown, ruleInput:unknown=RED5_RULE, modelInput:unknown=SYNTHETIC_ALPHA_PACK, stageInput:unknown=DELIVERY_STAGE_PACK): FrozenRed5Setup {
  return buildRed5MatchSetup(input, worldBytes, manifestInput, ruleInput, modelInput, stageInput, null);
}
/**
 * ADR 052, MEASURING AND TESTS ONLY: a V2 set-up with the moment a paired trial wants in place of the one the match's name
 * gives. It cannot be saved and opened again or imported, because both go through validateRed5MatchSetup.
 */
export function validateRed5MomentResearchSetup(input:unknown, worldBytes:Readonly<Uint8Array>, manifestInput:unknown, planned:PlannedMoment|null): FrozenRed5Setup {
  return buildRed5MatchSetup(input, worldBytes, manifestInput, RED5_RULE, SYNTHETIC_ALPHA_PACK, DELIVERY_STAGE_PACK, { planned });
}
function buildRed5MatchSetup(input:unknown, worldBytes:Readonly<Uint8Array>, manifestInput:unknown, ruleInput:unknown, modelInput:unknown, stageInput:unknown, momentTrial:Readonly<{ planned:PlannedMoment|null }>|null): FrozenRed5Setup {
  const request=AnyRed5MatchSetupRequestSchema.parse(input); const {world,manifest}=verifyFrozenWorldBytes(worldBytes,manifestInput);
  assert(request.setup.format === "RED_BALL", "only red-ball setup is supported");
  assert(request.setup.worldPackId===world.packId,"wrong world ID"); assert(request.setup.randomId===manifest.randomId,"unsupported random ID"); assert(request.setup.modelId===manifest.modelId,"unsupported model ID");
  assert(request.setup.rulesId==="LC_RED5_01" && world.rulesIds.includes(request.setup.rulesId),"unsupported red-ball rules");
  assert(!request.setup.capabilities.limitedOversRain && !request.setup.capabilities.superOver && !request.setup.capabilities.injuries && !request.setup.capabilities.prediction,"unsupported gameplay capability enabled");
  assert(request.worldFileSha256===manifest.worldFileSha256 && request.worldCanonicalSha256===manifest.worldCanonicalSha256,"setup world hash mismatch");
  assert(canonicalJson(ruleInput)===REQUIRED_RED5_RULE,"non-pinned red-ball rule manifest"); assert(canonicalJson(modelInput)===REQUIRED_MODEL,"non-pinned probability pack"); assert(canonicalJson(stageInput)===REQUIRED_STAGE,"non-pinned conditional-delivery stage pack");
  const ruleHash=sha256Hex(canonicalStateBytes(ruleInput)); assert(request.rulesHash===ruleHash,"red-ball rules hash mismatch");
  assert(request.modelHash===MODEL_PACK_SHA256 && request.modelHash===manifest.modelHash,"probability model hash mismatch"); assert(request.stagePackHash===DELIVERY_STAGE_PACK_SHA256 && request.stagePackHash===manifest.stagePackHash,"stage pack hash mismatch");
  const r=ruleInput as RuleManifest; assert(r.format==="RED_BALL" && r.inningsPerTeam===2 && r.allocatedBalls===null && r.bowlerMaxBalls===null && r.declarations && r.followOnLead===200 && r.newBallAfterLegalBalls===480,"red-ball setup rule mismatch");
  assert(new Set(request.setup.teamIds).size===2,"teams must differ");
  const byId=new Map(world.players.map(p=>[p.playerId,p]));
  const selectedTeams=request.selectedTeams.map((selection:T20TeamSelection):FrozenTeamSelection=>{ const t=world.teams.find(x=>x.teamId===selection.teamId); assert(!!t,`unknown team ${selection.teamId}`); assert(new Set(selection.playerIds).size===11,`duplicate player in XI ${selection.teamId}`); const squad=new Set(t.squadIds); assert(selection.playerIds.every(id=>squad.has(id)&&byId.has(id)),`XI player not in own squad ${selection.teamId}`); assert(selection.playerIds.includes(selection.captainId),`captain not selected ${selection.teamId}`); assert(selection.playerIds.includes(selection.keeperId),`keeper not selected ${selection.teamId}`); const players=selection.playerIds.map(id=>byId.get(id)!); assert(players.find(p=>p.playerId===selection.keeperId)?.role==="KEEPER",`designated keeper ineligible ${selection.teamId}`); assert(players.filter(isBowlingCapable).length>=5,`XI lacks five bowling-capable players ${selection.teamId}`); return deepFreeze({teamId:t.teamId,name:t.name,playerIds:[...selection.playerIds],xi:players.map(p=>structuredClone(p)),captainId:selection.captainId,keeperId:selection.keeperId}); }) as [FrozenTeamSelection,FrozenTeamSelection];
  assert(new Set(selectedTeams.flatMap(t=>t.playerIds)).size===22,"teams cannot share XI players"); const ground=world.grounds.find(g=>g.groundId===request.setup.groundId); assert(!!ground,"unknown match ground");
  // ADR 052: the moment is worked out from the match's own name, never taken on trust.
  let moment:MatchMomentSetup|null=null;
  if(request.setupVersion==="LC_RED5_SETUP_V2") {
    const {matchId,groundId,teamIds}=request.setup;
    const expected=singleMatchMoment({matchId,format:"RED_BALL",ground:groundId,teams:teamIds.map(id=>({id}))},request.moment.exempt);
    assert(momentTrial!==null || canonicalJson(request.moment)===canonicalJson(expected),"the moment is not this match's");
    moment=structuredClone(momentTrial?{...expected,planned:momentTrial.planned}:expected);
  } else assert(momentTrial===null,"a moment trial must use a V2 request");
  const versions:MatchVersions={schema:"1.0.0",engine:"LC_RED5_SETUP_V1",random:manifest.randomId,rules:request.setup.rulesId,rulesHash:ruleHash,model:manifest.modelId,modelHash:MODEL_PACK_SHA256,worldHash:manifest.worldCanonicalSha256};
  const frozen:FrozenRed5Setup=deepFreeze({...(moment?{setupVersion:"LC_RED5_SETUP_V2" as const,moment}:{setupVersion:"LC_RED5_SETUP_V1" as const}),gameId:request.setup.gameId,matchId:request.setup.matchId,seed:request.setup.seed,format:"RED_BALL",teams:selectedTeams,ground:structuredClone(ground),versions,stagePackHash:DELIVERY_STAGE_PACK_SHA256,modelStatus:"SYNTHETIC_ALPHA",worldSeed:manifest.worldSeed,fixtureOnly:true}); VERIFIED_RED5_SETUP_INSTANCES.add(frozen); return frozen;
}
