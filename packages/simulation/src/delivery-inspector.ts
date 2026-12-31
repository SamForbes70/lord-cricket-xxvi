/**
 * "Why did that happen?" delivery inspector (P1 item 2, docs/design/DELIVERY_INSPECTOR.md).
 *
 * A read-only projection of one recorded delivery of a T20 or one-day match. It never changes a session, a save, the
 * event chain or any stored value, and it is never called by the engine, the replay reducer or a computer captain.
 *
 * How it stays faithful to what the engine did:
 * 1. The state just before the ball is rebuilt by the engine's own replay reducer (`replayT20EventsFromInitial`,
 *    `replayODIEventsFromInitial`) over the recorded events before it, which checks every event and state hash.
 * 2. The generator request is rebuilt from that state with the same field mapping as the engine's private `generate`.
 * 3. The engine's own `generateDelivery` is called with that request. It is a pure function of the request: its random
 *    stream is addressed by (seed, match, innings, attempt, stage), with no cursor, so calling it again consumes nothing
 *    and reads only this ball's own addresses. The SHA-256 of its trace must equal the `traceHash` the engine recorded
 *    in the DELIVERY_RECORDED event, and its scored delivery must equal the recorded one. Otherwise nothing is shown.
 *    The raw draws and addresses never leave this module.
 * 4. The whole-ball outcome distribution is an exact enumeration of the generator's branches, using the generator's
 *    exported category builders and a copy of its private ones (marked MIRROR below). The copy is checked on every
 *    inspected ball: along the path the ball took, each stage's distribution must equal the engine's trace mass for
 *    mass. If any stage differs the distribution is reported as unavailable instead of approximated.
 */
import {
  EXP_LUT_VERSION,
  ODI_EVENT_CHAIN_VERSION,
  PROBABILITY_MASS,
  PROBABILITY_VERSION,
  RANDOM_VERSION,
  T20_EVENT_CHAIN_VERSION,
  canonicalJson,
  type DeliveryRecorded,
  type DeliveryResolution,
  type GenerateDeliveryRequest,
  type Player,
  type ProbabilityCategory,
  type ProbabilityMass,
} from "@lcxxvi/contracts";
import {
  DELIVERY_STAGE_PACK,
  DELIVERY_STAGE_PACK_SHA256,
  EXP_LUT_SHA256,
  FIELD_REGISTRY,
  ODI_FIELD_REGISTRY,
  type CalibratedLengthId,
  type CalibratedRunId,
  type CalibratedSkill,
  type CalibratedTerms,
} from "@lcxxvi/data";
import { contextFromLedger, scoreDelivery } from "@lcxxvi/domain";
import { createStateHasher } from "./determinism.js";
import {
  DELIVERY_DRAW_REGISTRY,
  calibratedEdgeCoverBp,
  calibratedFieldCover,
  calibratedPitchBp,
  calibratedSpreadAttackBp,
  conditionedContactCategories,
  coveringFielder,
  effectiveMovementBp,
  executedLengthCategories,
  expectedGeneratorPhase,
  generateDelivery,
  generatorTacticsPack,
  missRunTerms,
  oneDayLegalityTerms,
  oneDayRunsPhaseTerms,
  phaseEntry,
  phaseKeyOf,
  sectorCategories,
  type DrawKey,
} from "./generator.js";
import { createProbabilityService, legalityCategories, roundDivTiesAway } from "./probability.js";
import { registeredModel, type RegisteredModel } from "./model-registry.js";
import { nextT20Ball, replayT20EventsFromInitial, t20BallConditions, t20MomentCore, t20PlannedBowling, t20SlotSector, t20SpellRepeatedLengthBalls, type T20Session } from "./t20-match.js";
import { odiBallConditions, odiMomentCore, odiSetupModel, replayODIEventsFromInitial, type ODISession } from "./odi-match.js";

export const DELIVERY_INSPECTOR_VERSION = "LC_DELIVERY_INSPECTOR_V1" as const;

/** Whole-ball outcome classes. Runs include byes and leg byes; a wicket on any ball counts as a wicket. */
export const INSPECTOR_OUTCOME_IDS = ["DOT", "ONE", "TWO", "THREE", "FOUR", "SIX", "WIDE_OR_NO_BALL", "WICKET"] as const;
export type InspectorOutcomeId = (typeof INSPECTOR_OUTCOME_IDS)[number];

export type InspectorCategory = { id: string; probability: number; allowed: boolean };
export type InspectorStage = {
  /** The generator's draw key (DELIVERY_DRAW_REGISTRY), for labels only. */
  key: DrawKey;
  categories: InspectorCategory[];
  selectedId: string;
};
export type InspectorFactors = {
  format: "T20" | "ODI";
  modelId: string;
  /** Which calibrated components the model adds to synthetic-alpha-01's packs. */
  components: { skill: boolean; delivery: boolean; tactics: boolean };
  phase: GenerateDeliveryRequest["phase"];
  situation: {
    inningsIndex: number;
    runs: number;
    wickets: number;
    legalBalls: number;
    allocatedBalls: number | null;
    targetToWin: number | null;
    freeHit: boolean;
  };
  batter: {
    playerId: string;
    defence: number; timing: number; power: number; rotation: number; vsPace: number; vsSpin: number;
    /** The matchup rating the contact stage read: vsPace against pace and medium, vsSpin otherwise. */
    matchupUsed: "vsPace" | "vsSpin";
    aggression: number;
    intent: "NORMAL" | "ROTATE" | "PROTECT";
  };
  nonStrikerId: string;
  bowler: {
    playerId: string;
    style: string;
    control: number; movement: number;
    /** Read only by a model with a skill pack; null otherwise. */
    variation: number | null;
    fatigueBp: number;
    line: string; intendedLength: string; effort: string;
  };
  conditions: {
    seamBp: number; turnBp: number;
    /** Movement after the pitch and fatigue adjustments, the contact stage's MOVEMENT feature. */
    effectiveMovementBp: number;
  };
  field: {
    keeperId: string; keeping: number;
    deep: number; ring: number; slips: number;
  };
};
export type DeliveryInspection =
  | {
      version: typeof DELIVERY_INSPECTOR_VERSION;
      status: "UNAVAILABLE";
      sequence: number;
      reason: string;
    }
  | {
      version: typeof DELIVERY_INSPECTOR_VERSION;
      status: "VERIFIED";
      sequence: number;
      /** 1-based over and ball of the innings, as the ball was announced (a wide or no-ball repeats the ball number). */
      over: number;
      ball: number;
      factors: InspectorFactors;
      /** Each random stage the engine drew for this ball, in order, with the category it selected. */
      stages: InspectorStage[];
      /** The whole-ball distribution before the ball, or null when it could not be shown exactly. */
      outcomes: { id: InspectorOutcomeId; probability: number }[] | null;
      outcomesUnavailableReason: string | null;
      realisedOutcome: InspectorOutcomeId;
    };

const hasher = createStateHasher();
const hash = (value: unknown) => hasher.hash(value);
const probability = createProbabilityService();
const MASS = PROBABILITY_MASS;
const DRAW_KEYS = Object.keys(DELIVERY_DRAW_REGISTRY) as DrawKey[];

export function unavailable(sequence: number, reason: string): DeliveryInspection {
  return { version: DELIVERY_INSPECTOR_VERSION, status: "UNAVAILABLE", sequence, reason };
}
function keyOf(stageName: string, drawIndex: number): DrawKey {
  const key = DRAW_KEYS.find((k) => DELIVERY_DRAW_REGISTRY[k].stageName === stageName && DELIVERY_DRAW_REGISTRY[k].drawIndex === drawIndex);
  if (!key) throw new Error("INSPECTOR_UNKNOWN_STAGE");
  return key;
}

type AnySession = T20Session | ODISession;
type Format = "T20" | "ODI";
type Positions = readonly { slotId: string; sector: number; depth: "INNER" | "MIDDLE" | "DEEP" }[];

/** A fresh session for the engine's replay reducer, checked against the session's own genesis hash. */
function initialSession(s: AnySession, format: Format, oneDay: OneDayEngine | null = null): AnySession {
  const setupHash = hash(s.setup);
  const genesis = hash([format === "T20" ? T20_EVENT_CHAIN_VERSION : ODI_EVENT_CHAIN_VERSION, setupHash, hash(s.executionManifest)]);
  if (genesis !== s.genesisHash) throw new Error("INSPECTOR_GENESIS_MISMATCH");
  return {
    setup: s.setup, executionManifest: s.executionManifest, revision: 0, events: [], receipts: {}, commands: [],
    genesisHash: s.genesisHash, lastEventHash: s.genesisHash,
    core: {
      phase: "SETUP", setupHash, tossWinnerId: null, tossCallerId: null, battingFirstId: null, activeInningsIndex: 0,
      innings: [], globalAttemptOrdinal: 0, result: null, fieldSlots: [], bowlingPlan: null, battingPlans: {},
      pitch: structuredClone(s.setup.ground.pitchPrior),
      fatigueBp: Object.fromEntries(s.setup.teams.flatMap((t) => t.playerIds).map((id) => [id, 0])),
      ...(oneDay ? oneDay.momentCore((s as ODISession).setup) : t20MomentCore(s.setup as T20Session["setup"])),
    },
  } as AnySession;
}

/**
 * The one-day engine's replay reducer and model lookup, passed in rather than referenced, so that code which explains
 * only T20 balls (`inspectT20Delivery`) does not carry the one-day engine's replay (owner item 67 of 13 December 2026).
 */
type OneDayEngine = { replay: typeof replayODIEventsFromInitial; setupModel: typeof odiSetupModel; momentCore: typeof odiMomentCore; conditions: typeof odiBallConditions };
export const ONE_DAY_ENGINE: OneDayEngine = { replay: replayODIEventsFromInitial, setupModel: odiSetupModel, momentCore: odiMomentCore, conditions: odiBallConditions };

/** The generator request the engine built for the next ball of a replayed state (mirror of each engine's `generate`). */
function requestFor(s: AnySession, format: Format, oneDay: OneDayEngine | null): { req: GenerateDeliveryRequest; model: RegisteredModel } {
  const l = s.core.innings[s.core.activeInningsIndex];
  if (!l) throw new Error("INSPECTOR_NO_INNINGS");
  // ADR 045: a one-day match generates with its set-up's own model (synthetic-alpha-01 for every V1 set-up).
  const model = format === "T20"
    ? registeredModel(s.setup.versions.model, s.setup.versions.modelHash)
    : oneDay!.setupModel((s as ODISession).setup);
  if (!model) throw new Error("INSPECTOR_UNREGISTERED_MODEL");
  const players = s.setup.teams.flatMap((t) => t.xi as readonly Player[]);
  const player = (id: string) => {
    const found = players.find((p) => p.playerId === id);
    if (!found) throw new Error("INSPECTOR_UNKNOWN_PLAYER");
    return found;
  };
  const positions: Positions = (format === "T20" ? FIELD_REGISTRY : ODI_FIELD_REGISTRY).positions as Positions;
  const named = (slotId: string) => {
    const found = positions.find((p) => p.slotId === slotId);
    if (!found) throw new Error("INSPECTOR_UNKNOWN_FIELD_POSITION");
    return found;
  };
  const context = contextFromLedger(l), bat = player(context.strikerId), bowl = player(context.bowlerId), keeper = player(context.keeperId);
  const skills = bat.skills[format], bowSkills = bowl.skills[format];
  const plan = s.core.bowlingPlan;
  if (!plan) throw new Error("INSPECTOR_NO_BOWLING_PLAN");
  // ADR 051: for calibrated-t20-05, the ball the engine chose from this same state, chosen again; null for every other match.
  const planned = format === "T20" ? t20PlannedBowling(s as T20Session, nextT20Ball(s as T20Session)) : { line: plan.line, intendedLength: plan.length, effort: plan.effort, variationId: "stock" as const };
  const req = {
    kind: "GENERATE_DELIVERY" as const, generatorVersion: "LC_CONDITIONAL_DELIVERY_V1" as const,
    stagePackId: "synthetic-alpha-01-delivery-v1" as const, stagePackHash: DELIVERY_STAGE_PACK_SHA256,
    randomVersion: RANDOM_VERSION, probabilityVersion: PROBABILITY_VERSION, modelId: model.modelId,
    modelHash: model.modelHash, lutVersion: EXP_LUT_VERSION, lutHash: EXP_LUT_SHA256, rulesHash: s.setup.versions.rulesHash,
    matchId: s.setup.matchId, seed: s.setup.seed, attemptOrdinal: s.core.globalAttemptOrdinal, format,
    phase: expectedGeneratorPhase(format, l.innings.legalBalls), context,
    bowling: {
      bowlingStyle: bowl.bowlingStyle!, controlRating: bowSkills.control, movementRating: bowSkills.movement,
      fatigueBp: s.core.fatigueBp[bowl.playerId]!, ...planned,
      ...(model.skillPack ? { variationRating: bowSkills.variation } : {}),
      // ADR 048: calibrated-t20-04's spell count, from the replayed events before this ball, as the engine counts it.
      ...(model.termsPack ? { repeatedLengthBalls: t20SpellRepeatedLengthBalls(model, s.events, l.innings.index, bowl.playerId, planned.intendedLength, l.innings.legalBalls)! } : {}),
    },
    batting: {
      defenceRating: skills.defence, timingRating: skills.timing, powerRating: skills.power, rotationRating: skills.rotation,
      vsPaceRating: skills.vsPace, vsSpinRating: skills.vsSpin,
      aggression: s.core.battingPlans[bat.playerId]?.aggression ?? 2, intent: s.core.battingPlans[bat.playerId]?.intent ?? "NORMAL",
      attemptedStroke: true, shotSectorWeights: [...bat.shotSectorWeights],
    },
    conditions: format === "ODI" ? oneDay!.conditions(s as ODISession) : t20BallConditions(s as T20Session),
    field: {
      keeper: { keepingRating: keeper.skills[format].keeping, catchingRating: keeper.skills[format].catching, throwingRating: keeper.skills[format].throwing },
      slots: s.core.fieldSlots.map((slot) => {
        const f = player(slot.playerId), position = named(slot.slotId);
        return {
          // ADR 048: calibrated-t20-04's field contract 02, as the engine maps it.
          playerId: slot.playerId, sector: format === "T20" ? t20SlotSector(model, slot.slotId, position.sector) : position.sector, depth: position.depth,
          role: slot.slotId.startsWith("slip") ? "SLIP" as const : "NORMAL" as const,
          catchingRating: f.skills[format].catching, throwingRating: f.skills[format].throwing,
        };
      }),
    },
  } as GenerateDeliveryRequest;
  return { req, model };
}

/** ADR 053: the request of a one-day match's next ball, for LC_ODI_MATCH_V3, whose umpires must know what the generator decided. Its tests compare every ball with the one-day engine's own. */
export const odiGeneratorRequest = (s: ODISession): GenerateDeliveryRequest => requestFor(s, "ODI", ONE_DAY_ENGINE).req;

function factorsOf(req: GenerateDeliveryRequest, model: RegisteredModel, format: Format): InspectorFactors {
  const c = req.context, pace = ["FAST", "MEDIUM"].includes(req.bowling.bowlingStyle);
  return {
    format, modelId: model.modelId,
    components: { skill: model.skillPack !== null, delivery: model.deliveryPack !== null, tactics: model.tacticsPack !== null },
    phase: req.phase,
    situation: { inningsIndex: c.inningsIndex, runs: c.runs, wickets: c.wickets, legalBalls: c.legalBalls,
      allocatedBalls: c.allocatedBalls, targetToWin: c.targetToWin, freeHit: c.freeHitPending },
    batter: {
      playerId: c.strikerId, defence: req.batting.defenceRating, timing: req.batting.timingRating, power: req.batting.powerRating,
      rotation: req.batting.rotationRating, vsPace: req.batting.vsPaceRating, vsSpin: req.batting.vsSpinRating,
      matchupUsed: pace ? "vsPace" : "vsSpin", aggression: req.batting.aggression, intent: req.batting.intent,
    },
    nonStrikerId: c.nonStrikerId,
    bowler: {
      playerId: c.bowlerId, style: req.bowling.bowlingStyle, control: req.bowling.controlRating, movement: req.bowling.movementRating,
      variation: req.bowling.variationRating ?? null, fatigueBp: req.bowling.fatigueBp, line: req.bowling.line,
      intendedLength: req.bowling.intendedLength, effort: req.bowling.effort,
    },
    conditions: { seamBp: req.conditions.seamBp, turnBp: req.conditions.turnBp, effectiveMovementBp: effectiveMovementBp(req) },
    field: {
      keeperId: c.keeperId, keeping: req.field.keeper.keepingRating,
      deep: req.field.slots.filter((s) => s.depth === "DEEP").length,
      ring: req.field.slots.filter((s) => s.depth !== "DEEP").length,
      slips: req.field.slots.filter((s) => s.role === "SLIP").length,
    },
  };
}

/** The outcome class of a recorded or enumerated delivery. */
export function inspectorOutcomeOf(d: Pick<DeliveryRecorded, "dismissal" | "legality" | "boundary" | "batRuns" | "extras">): InspectorOutcomeId {
  if (d.dismissal) return "WICKET";
  if (d.legality === "WIDE" || d.legality === "NO_BALL") return "WIDE_OR_NO_BALL";
  if (d.boundary === "SIX") return "SIX";
  if (d.boundary === "FOUR") return "FOUR";
  const runs = d.batRuns + d.extras.byes + d.extras.legByes;
  return runs === 0 ? "DOT" : runs === 1 ? "ONE" : runs === 2 ? "TWO" : "THREE";
}

// ---------------------------------------------------------------------------------------------------------------
// MIRROR of generator.ts private helpers. Checked against the engine's own trace on every inspected ball.
// ---------------------------------------------------------------------------------------------------------------
const SCALE = 10000n;
const RUN_IDS = ["0", "1", "2", "3", "4", "6"] as const;
function clamp(n: number, low: number, high: number): number { return n < low ? low : n > high ? high : n; }
function rounded(coefficientBp: number, featureBp: number): number { return Number(roundDivTiesAway(BigInt(coefficientBp) * BigInt(featureBp), SCALE)); }
function rating(r: number): number { return (r - 50) * 200; }
function cat(id: string, baseWeight: number, interceptBp = 0, terms: ProbabilityCategory["terms"] = [], allowed = true): ProbabilityCategory {
  return { id, baseWeight, interceptBp, terms: [...terms], allowed };
}
// ADR 048: the tactics pack is the one the generator used for this ball (calibrated-t20-04's line and predictability
// terms folded in); for every other model it is the registered pack, as before.
const packs = (req: GenerateDeliveryRequest) => ({ ...registeredModel(req.modelId, req.modelHash)!, tacticsPack: generatorTacticsPack(req) });
function effortBp(req: GenerateDeliveryRequest): number {
  return req.bowling.effort === "MAXIMUM" ? 10000 : req.bowling.effort === "CONSERVE" ? -10000 : 0;
}
function skillRating(req: GenerateDeliveryRequest, skill: CalibratedSkill): number {
  switch (skill) {
    case "TIMING": return req.batting.timingRating;
    case "POWER": return req.batting.powerRating;
    case "DEFENCE": return req.batting.defenceRating;
    case "ROTATION": return req.batting.rotationRating;
    case "CONTROL": return req.bowling.controlRating;
    case "MOVEMENT": return req.bowling.movementRating;
    case "VARIATION": return req.bowling.variationRating ?? 0;
  }
}
function skillTerms(req: GenerateDeliveryRequest, stage: "contact" | "runs", categoryId: string) {
  const pack = packs(req).skillPack;
  if (!pack) return [];
  const row = (pack[stage] as CalibratedTerms)[categoryId];
  if (!row) return [];
  return (Object.keys(row) as CalibratedSkill[]).sort().map((skill) => ({
    coefficientBp: row[skill]!, featureBp: (skillRating(req, skill) - pack.centres[skill]) * 200,
  }));
}
type ChosenFielder = ReturnType<typeof coveringFielder>;
type FieldCover = ReturnType<typeof calibratedFieldCover>;
function missDismissalCategories(req: GenerateDeliveryRequest, contact: "MISS" | "PAD", forbidden: boolean, executed: string): ProbabilityCategory[] {
  const { skillPack, deliveryPack, tacticsPack } = packs(req);
  const isMiss = contact === "MISS";
  const base = isMiss ? DELIVERY_STAGE_PACK.bowled : DELIVERY_STAGE_PACK.lbw;
  const interceptBp = deliveryPack?.dismissalInterceptBp[isMiss ? "BOWLED" : "LBW"] ?? base.interceptBp;
  const allowed = !forbidden && (isMiss || req.bowling.line !== "LEG");
  const cancel = skillPack?.cancelMissDismissalSkill === true ? [
    { coefficientBp: -base.controlBp, featureBp: rating(req.bowling.controlRating) },
    { coefficientBp: -base.defenceBp, featureBp: rating(req.batting.defenceRating) },
  ] : [];
  return [cat(isMiss ? "BOWLED" : "LBW", 1, interceptBp, [
    { coefficientBp: base.controlBp, featureBp: rating(req.bowling.controlRating) },
    { coefficientBp: base.defenceBp, featureBp: rating(req.batting.defenceRating) },
    ...(isMiss && req.bowling.line === "STUMPS" ? [{ coefficientBp: DELIVERY_STAGE_PACK.bowled.stumpsBp, featureBp: 10000 }] : []),
    ...cancel,
    ...(tacticsPack && executed in tacticsPack.length.dismissal
      ? [{ coefficientBp: tacticsPack.length.dismissal[executed as CalibratedLengthId][isMiss ? "BOWLED" : "LBW"], featureBp: 10000 }] : []),
    ...(deliveryPack?.dismissalPhaseBp && phaseKeyOf(req) !== null
      ? [{ coefficientBp: phaseEntry(deliveryPack.dismissalPhaseBp, phaseKeyOf(req)!)[isMiss ? "BOWLED" : "LBW"], featureBp: 10000 }] : []),
  ], allowed), cat("NONE", 1)];
}
function runningCategories(req: GenerateDeliveryRequest, contact: "GROUND" | "AERIAL" | "EDGE", coverageBp: number, cover: FieldCover | null, executed: string): ProbabilityCategory[] {
  const pack = packs(req).deliveryPack;
  const weights = pack ? pack.runs[contact] : DELIVERY_STAGE_PACK.runs[contact];
  const timing = rating(req.batting.timingRating), power = rating(req.batting.powerRating), rotation = rating(req.batting.rotationRating);
  return RUN_IDS.map((id, idx) => {
    const terms: { coefficientBp: number; featureBp: number }[] = [];
    if (pack && cover) {
      if (id === "0") terms.push({ coefficientBp: -3000, featureBp: rotation });
      if (id === "1" && req.batting.intent !== "NORMAL") terms.push({ coefficientBp: req.batting.intent === "ROTATE" ? 3500 : -5000, featureBp: 10000 });
      if (id === "4" || id === "6") terms.push({ coefficientBp: 4000, featureBp: timing }, { coefficientBp: 5000, featureBp: power });
      terms.push({ coefficientBp: pack.runsCoverageBp.RING[id as CalibratedRunId], featureBp: cover.ringBp },
        { coefficientBp: pack.runsCoverageBp.DEEP[id as CalibratedRunId], featureBp: cover.deepBp });
    } else {
      if (id === "0") terms.push({ coefficientBp: 5000, featureBp: coverageBp }, { coefficientBp: -3000, featureBp: rotation });
      if (id === "1" && req.batting.intent !== "NORMAL") terms.push({ coefficientBp: req.batting.intent === "ROTATE" ? 3500 : -5000, featureBp: 10000 });
      if (id === "4" || id === "6") terms.push({ coefficientBp: 4000, featureBp: timing }, { coefficientBp: 5000, featureBp: power }, { coefficientBp: -7000, featureBp: coverageBp });
    }
    const aggression = pack && contact !== "EDGE" ? pack.runsAggressionBp[id as CalibratedRunId] : 0;
    if (aggression !== 0) terms.push({ coefficientBp: aggression, featureBp: (req.batting.aggression - 2) * 10000 });
    if (pack && cover) {
      if (contact !== "EDGE") terms.push({ coefficientBp: pack.runsAggressionDeepBp[id as CalibratedRunId], featureBp: calibratedSpreadAttackBp(req) });
      terms.push({ coefficientBp: pack.pitch.runs[id as CalibratedRunId], featureBp: calibratedPitchBp(req) });
    }
    const tactics = packs(req).tacticsPack;
    if (tactics && contact !== "EDGE") {
      if (executed in tactics.length.runs) terms.push({ coefficientBp: tactics.length.runs[executed as CalibratedLengthId][id as CalibratedRunId], featureBp: 10000 });
      terms.push({ coefficientBp: tactics.effort.runs[id as CalibratedRunId], featureBp: effortBp(req) });
    }
    terms.push(...skillTerms(req, "runs", id));
    terms.push(...oneDayRunsPhaseTerms(req, contact, id));
    const runs = Number(id);
    const remaining = req.context.targetToWin === null ? null : req.context.targetToWin - req.context.runs;
    return cat(id, weights[idx]!, 0, terms, remaining === null || runs <= remaining || runs >= 4);
  });
}
function runOutCategories(req: GenerateDeliveryRequest, fielder: ChosenFielder, attempted: number, automatic: number): ProbabilityCategory[] {
  const pack = packs(req).deliveryPack;
  const remaining = req.context.targetToWin === null ? null : req.context.targetToWin - req.context.runs - automatic;
  const allowed = remaining === null || attempted - 1 < remaining;
  return [cat("RUN_OUT", 1, pack?.dismissalInterceptBp.RUN_OUT ?? DELIVERY_STAGE_PACK.running.interceptBp, [
    { coefficientBp: DELIVERY_STAGE_PACK.running.throwingBp, featureBp: rating(fielder.throwingRating) },
    { coefficientBp: DELIVERY_STAGE_PACK.running.coverageBp, featureBp: fielder.coverageBp },
    { coefficientBp: DELIVERY_STAGE_PACK.running.rotateBp, featureBp: req.batting.intent === "ROTATE" ? 10000 : 0 },
    ...(pack ? [{ coefficientBp: pack.runOutAggressionBp, featureBp: (req.batting.aggression - 2) * 10000 }] : []),
  ], allowed), cat("SAFE", 1)];
}
function catchChanceWeight(req: GenerateDeliveryRequest, contact: "AERIAL" | "EDGE", fielder: ChosenFielder): number {
  const dpack = packs(req).deliveryPack;
  const key = phaseKeyOf(req);
  const phaseBp = dpack?.catchOpportunityPhaseBp && key !== null
    ? phaseEntry(dpack.catchOpportunityPhaseBp, key)[contact] : 0;
  const topBp = dpack?.catchOpportunityTopAggressionPhaseBp && contact === "AERIAL" && key !== null
    ? phaseEntry(dpack.catchOpportunityTopAggressionPhaseBp, key) * Math.max(0, req.batting.aggression - 3) : 0;
  const opportunityBp = dpack ? clamp(dpack.catchOpportunityBp[contact] + dpack.catchOpportunityAggressionBp[contact] * (req.batting.aggression - 2) + phaseBp + topBp, 0, 10000)
    : DELIVERY_STAGE_PACK.catchOpportunityBp[contact];
  return rounded(opportunityBp, contact === "EDGE" ? calibratedEdgeCoverBp(req, fielder) : fielder.coverageBp);
}
function stumpingWeight(req: GenerateDeliveryRequest): number {
  const sigmoid = probability.normalise({ probabilityVersion: PROBABILITY_VERSION, modelId: req.modelId, modelHash: req.modelHash,
    lutVersion: EXP_LUT_VERSION, lutHash: EXP_LUT_SHA256,
    categories: [cat("SUCCESS", 1, 0, [{ coefficientBp: 10000, featureBp: rating(req.field.keeper.keepingRating) }]), cat("FAILURE", 1)] });
  const successMass = BigInt(sigmoid.categories[0]!.mass);
  const stumping = packs(req).deliveryPack?.stumping ?? DELIVERY_STAGE_PACK.stumping;
  const fraction = successMass * BigInt(stumping.numerator) / BigInt(stumping.denominator);
  return Number(roundDivTiesAway(fraction * 1000000000n, 4294967296n));
}

/**
 * The generator's branch structure (MIRROR of generateDelivery's control flow). `visit` picks which categories of each
 * stage to follow; `leaf` receives each finished branch with its probability (product of stage masses / 2^32).
 */
type Leaf = Pick<DeliveryRecorded, "dismissal" | "legality" | "boundary" | "batRuns" | "extras">;
type Visit = (key: DrawKey, categories: readonly ProbabilityMass[]) => readonly string[];
function walkDelivery(req: GenerateDeliveryRequest, visit: Visit, leaf: (outcome: InspectorOutcomeId, p: number) => void): void {
  const memo = new Map<string, readonly ProbabilityMass[]>();
  const norm = (categories: readonly ProbabilityCategory[]) => {
    const key = canonicalJson(categories);
    let hit = memo.get(key);
    if (!hit) {
      hit = probability.normalise({ probabilityVersion: PROBABILITY_VERSION, modelId: req.modelId, modelHash: req.modelHash,
        lutVersion: EXP_LUT_VERSION, lutHash: EXP_LUT_SHA256, categories }).categories;
      memo.set(key, hit);
    }
    return hit;
  };
  const branch = (key: DrawKey, categories: readonly ProbabilityCategory[], p: number, next: (id: string, p: number) => void) => {
    const dist = norm(categories);
    for (const id of visit(key, dist)) {
      const mass = dist.find((d) => d.id === id)?.mass ?? 0;
      if (mass > 0) next(id, p * mass / MASS);
    }
  };
  const c = req.context;
  const end = (r: Leaf, p: number) => leaf(inspectorOutcomeOf(r), p);
  const noExtras = () => ({ wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 });
  const wicket = { kind: "BOWLED", playerId: c.strikerId, fielderId: null, wicketEnd: c.strikerEnd } as unknown as Leaf["dismissal"];
  branch("EXECUTED_LENGTH", executedLengthCategories(req), 1, (length, p1) => {
    branch("LEGALITY", oneDayLegalityTerms(req, legalityCategories({ controlRating: req.bowling.controlRating, fatigueBp: req.bowling.fatigueBp,
      line: req.bowling.line, effort: req.bowling.effort })), p1, (legality, p2) => {
      const lg = legality as Leaf["legality"];
      if ((lg === "WIDE" || lg === "NO_BALL") && c.targetToWin !== null && c.runs + 1 >= c.targetToWin)
        return end({ legality: lg, dismissal: null, boundary: "NONE", batRuns: 0, extras: noExtras() }, p2);
      const forbidden = lg === "NO_BALL" || c.freeHitPending;
      const afterContact = (contact: string, p3: number) => {
        if (contact === "HIT_WICKET") return end({ legality: lg, dismissal: wicket, boundary: "NONE", batRuns: 0, extras: noExtras() }, p3);
        const field = (fielder: ChosenFielder, sector: number | null, p4: number) =>
          running(lg, contact, length, forbidden, fielder, sector, p4);
        const keeper: ChosenFielder = { playerId: c.keeperId, coverageBp: 0, catchingRating: req.field.keeper.catchingRating,
          throwingRating: req.field.keeper.throwingRating, role: "KEEPER" };
        if (contact === "MISS" || contact === "PAD") {
          return branch("IMMEDIATE_DISMISSAL", missDismissalCategories(req, contact, forbidden, length), p3, (chance, p4) => {
            if (chance !== "NONE") return end({ legality: lg, dismissal: wicket, boundary: "NONE", batRuns: 0, extras: noExtras() }, p4);
            field(keeper, null, p4);
          });
        }
        if (contact === "GROUND" || contact === "AERIAL" || contact === "EDGE") {
          return branch("SECTOR", sectorCategories(req), p3, (sectorId, p4) => {
            const sector = Number(sectorId.split("_")[1]);
            const fielder = coveringFielder(req, sector, contact);
            if ((contact === "AERIAL" || contact === "EDGE") && !forbidden && fielder.coverageBp > 0) {
              const w = catchChanceWeight(req, contact, fielder);
              return branch("FIELD_CHANCE", [cat("CHANCE", w), cat("NO_CHANCE", 10000 - w)], p4, (chance, p5) => {
                if (chance !== "CHANCE") return field(fielder, sector, p5);
                branch("FIELD_CONVERSION", [cat("CATCH", 1, DELIVERY_STAGE_PACK.catchConversion.interceptBp, [
                  { coefficientBp: DELIVERY_STAGE_PACK.catchConversion.catchingBp, featureBp: rating(fielder.catchingRating) },
                ]), cat("DROP", 1)], p5, (conv, p6) => {
                  if (conv === "CATCH") return end({ legality: lg, dismissal: wicket, boundary: "NONE", batRuns: 0, extras: noExtras() }, p6);
                  field(fielder, sector, p6);
                });
              });
            }
            field(fielder, sector, p4);
          });
        }
        field(keeper, null, p3);
      };
      if (lg === "WIDE") afterContact("WIDE", p2);
      else branch("CONTACT", conditionedContactCategories(req, length, forbidden), p2, afterContact);
    });
  });
  function running(lg: Leaf["legality"], contact: string, length: string, forbidden: boolean, fielder: ChosenFielder, sector: number | null, p: number) {
    const wide = contact === "WIDE", missed = contact === "MISS" || contact === "PAD";
    const categories = wide
      ? [cat("1", DELIVERY_STAGE_PACK.runs.WIDE[0]), cat("2", DELIVERY_STAGE_PACK.runs.WIDE[1]), cat("5", DELIVERY_STAGE_PACK.runs.WIDE[2])]
      : missed ? [cat("0", DELIVERY_STAGE_PACK.runs.NONE[0]), cat("1", DELIVERY_STAGE_PACK.runs.NONE[1], 0, missRunTerms(req, contact as "MISS" | "PAD"), contact === "MISS" || req.batting.attemptedStroke),
        cat("4", DELIVERY_STAGE_PACK.runs.NONE[4], 0, missRunTerms(req, contact as "MISS" | "PAD"), contact === "MISS" || req.batting.attemptedStroke)]
      : runningCategories(req, contact as "GROUND" | "AERIAL" | "EDGE", fielder.coverageBp,
        packs(req).deliveryPack ? calibratedFieldCover(req, sector!, contact as "GROUND" | "AERIAL" | "EDGE", fielder) : null, length);
    const chaseRemaining = c.targetToWin === null ? null : c.targetToWin - c.runs - (lg === "WIDE" || lg === "NO_BALL" ? 1 : 0);
    const chaseCategories = categories.map((category) => {
      const value = Number(category.id);
      const boundaryOutcome = wide ? value === 5 : missed ? value === 4 : value >= 4;
      const physicalRuns = wide ? value - 1 : value;
      return chaseRemaining !== null && !boundaryOutcome && physicalRuns > chaseRemaining ? { ...category, allowed: false } : category;
    });
    branch("RUNS", chaseCategories, p, (outcomeId, p2) => {
      const outcome = Number(outcomeId);
      const automatic = lg === "WIDE" || lg === "NO_BALL" ? 1 : 0;
      const extras = noExtras();
      let batRuns = 0, completedRuns = 0, boundary: Leaf["boundary"] = "NONE";
      if (wide) { extras.wides = outcome; if (outcome === 5) boundary = "FOUR"; else completedRuns = outcome - 1; }
      else if (missed) {
        if (contact === "MISS") extras.byes = outcome; else extras.legByes = outcome;
        if (outcome === 4) boundary = "FOUR"; else completedRuns = outcome;
      } else { batRuns = outcome; if (outcome >= 4) boundary = outcome === 4 ? "FOUR" : "SIX"; else completedRuns = outcome; }
      const safe = (p3: number) => {
        if (completedRuns > 0 && completedRuns <= 3 && boundary === "NONE") {
          return branch("RUN_OUT", runOutCategories(req, fielder, completedRuns, automatic), p3, (threat, p4) => {
            if (threat === "RUN_OUT") return end({ legality: lg, dismissal: wicket, boundary, batRuns, extras }, p4);
            end({ legality: lg, dismissal: null, boundary, batRuns, extras }, p4);
          });
        }
        end({ legality: lg, dismissal: null, boundary, batRuns, extras }, p3);
      };
      const spin = !["FAST", "MEDIUM"].includes(req.bowling.bowlingStyle);
      if ((contact === "MISS" && lg === "LEGAL" || wide) && spin && !forbidden && req.batting.aggression > 2 && completedRuns === 0 && boundary === "NONE") {
        const w = stumpingWeight(req);
        return branch("STUMPING", [cat("STUMPED", w), cat("NONE", 1000000000 - w)], p2, (stump, p3) => {
          if (stump === "STUMPED") return end({ legality: lg, dismissal: wicket, boundary, batRuns, extras }, p3);
          safe(p3);
        });
      }
      safe(p2);
    });
  }
}

/** Exact whole-ball outcome distribution of a generator request. Exported for tests. */
export function deliveryOutcomeDistribution(req: GenerateDeliveryRequest): Record<InspectorOutcomeId, number> {
  const totals = Object.fromEntries(INSPECTOR_OUTCOME_IDS.map((id) => [id, 0])) as Record<InspectorOutcomeId, number>;
  walkDelivery(req, (_key, categories) => categories.filter((d) => d.mass > 0).map((d) => d.id), (outcome, p) => { totals[outcome] += p; });
  return totals;
}

/** Follows the engine's recorded selections through the mirror and checks each stage's masses against the trace. */
function mirrorMatchesTrace(req: GenerateDeliveryRequest, trace: readonly { stageName: string; address: { drawIndex: number }; selectedCategoryId: string; categories: readonly ProbabilityMass[] }[]): boolean {
  let index = 0, ok = true, leaves = 0;
  walkDelivery(req, (key, categories) => {
    const stage = trace[index++];
    if (!stage || keyOf(stage.stageName, stage.address.drawIndex) !== key ||
        canonicalJson(categories.map((d) => [d.id, d.allowed, d.mass])) !== canonicalJson(stage.categories.map((d) => [d.id, d.allowed, d.mass]))) {
      ok = false;
      return [];
    }
    // RUN_OUT_END does not change the outcome class, so the mirror never asks for it; the trace may still hold it.
    return [stage.selectedCategoryId];
  }, () => { leaves++; });
  const rest = trace.slice(index);
  return ok && leaves === 1 && rest.every((stage) => stage.stageName === DELIVERY_DRAW_REGISTRY.RUN_OUT_END.stageName &&
    stage.address.drawIndex === DELIVERY_DRAW_REGISTRY.RUN_OUT_END.drawIndex) && rest.length <= 1;
}

/**
 * Explains the recorded delivery at `sequence` (the event's 1-based sequence number) of a T20 or one-day session.
 * The session is not modified. Never throws: a ball that cannot be reproduced exactly is reported as unavailable.
 */
export function inspectDelivery(session: T20Session | ODISession, sequence: number): DeliveryInspection {
  return inspectWith(session, sequence, ONE_DAY_ENGINE);
}

/**
 * Owner item 67 (13 December 2026): `inspectDelivery` for a T20 session only, for code that never holds a one-day match
 * (the three-tier career's worker, whose on-demand explainer then leaves the one-day engine's replay out). For a T20
 * session the answer is exactly `inspectDelivery`'s; any other session is unavailable.
 */
export function inspectT20Delivery(session: T20Session, sequence: number): DeliveryInspection {
  return inspectWith(session, sequence, null);
}

function inspectWith(session: T20Session | ODISession, sequence: number, oneDay: OneDayEngine | null): DeliveryInspection {
  try {
    const format = session.setup.format as string;
    if (format !== "T20" && format !== "ODI") return unavailable(sequence, "The inspector covers T20 and one-day matches only.");
    if (format === "ODI" && !oneDay) return unavailable(sequence, "This explainer covers T20 matches only.");
    const event = session.events[sequence - 1];
    if (!event || event.sequence !== sequence || event.type !== "DELIVERY_RECORDED")
      return unavailable(sequence, "That entry is not a recorded delivery.");
    const payload = event.payload as { event: DeliveryRecorded; attemptOrdinal: number; traceHash: string };
    if (event.commandId.startsWith("fixture-"))
      return unavailable(sequence, "This ball was set by a fixture, not drawn by the engine.");
    const before = format === "T20"
      ? replayT20EventsFromInitial(initialSession(session, "T20") as T20Session, session.events.slice(0, sequence - 1) as T20Session["events"])
      : oneDay!.replay(initialSession(session, "ODI", oneDay) as ODISession, session.events.slice(0, sequence - 1) as ODISession["events"]);
    if (before.core.phase !== "READY" || before.core.globalAttemptOrdinal !== payload.attemptOrdinal)
      return unavailable(sequence, "The state before this ball could not be rebuilt.");
    return explainBall(before, payload, sequence, oneDay);
  } catch (error) {
    return unavailable(sequence, `This ball could not be explained (${error instanceof Error ? error.message : "unknown error"}).`);
  }
}

/**
 * The ball bowled from this state, checked against its record. `recorded` turns the generator's ball into what the match wrote:
 * the same ball in every match but LC_T20_MATCH_V6, whose umpire can change it (t20-review-inspector.ts). It may throw.
 */
export function explainBall(before: AnySession, payload: { event: DeliveryRecorded; traceHash: string }, sequence: number, oneDay: OneDayEngine | null, recorded: (r: DeliveryResolution) => DeliveryResolution = (r) => r): DeliveryInspection {
  const format = before.setup.format as Format, { req, model } = requestFor(before, format, oneDay);
  const generated = generateDelivery(req);
  if (hash(generated.trace) !== payload.traceHash)
    return unavailable(sequence, "The engine's recorded draw for this ball could not be reproduced, so nothing is shown.");
  if (canonicalJson(scoreDelivery(req.context, recorded(generated.resolution))) !== canonicalJson(payload.event))
    return unavailable(sequence, "The recomputed ball does not match the recorded ball, so nothing is shown.");
  const stages: InspectorStage[] = generated.trace.map((stage) => ({
    key: keyOf(stage.stageName, stage.address.drawIndex),
    selectedId: stage.selectedCategoryId,
    categories: stage.categories.map((d) => ({ id: d.id, allowed: d.allowed, probability: d.mass / MASS })),
  }));
  let outcomes: { id: InspectorOutcomeId; probability: number }[] | null = null;
  let outcomesUnavailableReason: string | null = null;
  if (mirrorMatchesTrace(req, generated.trace)) {
    const totals = deliveryOutcomeDistribution(req);
    outcomes = INSPECTOR_OUTCOME_IDS.map((id) => ({ id, probability: totals[id] }));
  } else {
    outcomesUnavailableReason = "The whole-ball chances could not be matched to the engine's own stage chances for this ball.";
  }
  const legalBalls = req.context.legalBalls;
  return {
    version: DELIVERY_INSPECTOR_VERSION, status: "VERIFIED", sequence,
    over: Math.floor(legalBalls / 6) + 1, ball: (legalBalls % 6) + 1,
    factors: factorsOf(req, model, format), stages, outcomes, outcomesUnavailableReason,
    realisedOutcome: inspectorOutcomeOf(payload.event),
  };
}
