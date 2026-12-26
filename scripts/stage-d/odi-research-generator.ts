/**
 * Stage D research slice D1: a research copy of the conditional delivery generator that takes its calibrated
 * components as an argument instead of reading them from the model registry.
 *
 * RESEARCH ONLY. Nothing in the game imports this file. packages/simulation/src/generator.ts, the model registry, the
 * probability packs, the random stream and every persisted format are unchanged. The game's one-day engine
 * (packages/simulation/src/odi-match.ts) always generates with synthetic-alpha-01; this file exists so that a candidate
 * one-day model (`calibrated-odi-01`, docs/pavilion/stage-d/D1_ODI_CALIBRATION.md) can be measured inside the real
 * one-day engine without registering it. The harness (d1-odi-game.ts) builds the engine's own request, calls
 * `generateResearchDelivery`, and hands the resolution to the engine's existing `applyODIFixtureResolution`, so the
 * frozen scoring kernel, rules, reducer and ledger stay the engine's.
 *
 * Fidelity, checked by tests/unit/stage-d-odi-research-generator.test.ts:
 *  - with no components (`NO_COMPONENTS`) it reproduces synthetic-alpha-01 exactly (the real generator's resolution);
 *  - with calibrated-t20-03's components it reproduces the real generator called with modelId calibrated-t20-03.
 * D1 stage 3 adds two optional research keys to the delivery component, `runsPhaseBp` (run values by phase) and
 * `legalityBp` (a one-day legality component); absent, they add no term (docs/pavilion/stage-d/D1_STAGE3_ODI_CALIBRATION.md).
 * D1 stage 4 adds `missRunsBp` (the leg-bye and bye run term after a pad or miss); absent, it adds no term
 * (docs/pavilion/stage-d/D1_STAGE4_ODI_CALIBRATION.md).
 * The one generalisation: every phase-keyed term (contact intercepts, catch-chance and bowled or lbw terms by phase,
 * the top-aggression catch term) is looked up by the request's own phase. The registered T20 packs carry only T20_*
 * keys, so for them this is exactly the real generator's `phase.startsWith("T20_")` rule; a one-day research pack
 * carries ODI_EARLY, ODI_MIDDLE and ODI_LATE keys.
 */
import {
  canonicalJson, DELIVERY_GENERATOR_VERSION, DELIVERY_STAGE_PACK_ID, GenerateDeliveryRequestSchema, GeneratedDeliverySchema,
  EXP_LUT_VERSION, PROBABILITY_VERSION, RANDOM_VERSION,
  type DeliveryResolution, type GenerateDeliveryRequest, type GeneratedDelivery, type ProbabilityCategory, type ProbabilityMass,
  type RandomAddress,
} from "@lcxxvi/contracts";
import { DELIVERY_STAGE_PACK, DELIVERY_STAGE_PACK_SHA256, EXP_LUT_SHA256 } from "@lcxxvi/data";
import { validateDeliveryResolution } from "@lcxxvi/domain";
import {
  chooseCategoricalMass, contactCategories, createProbabilityService, createRandomService, DELIVERY_DRAW_REGISTRY, effectiveMovementBp,
  expectedGeneratorPhase, generatorRuleHash, legalityCategories, registeredModel, roundDivTiesAway, type DrawKey,
} from "@lcxxvi/simulation";

export type ContactId = "MISS" | "PAD" | "GROUND" | "AERIAL" | "EDGE" | "HIT_WICKET";
export type RunId = "0" | "1" | "2" | "3" | "4" | "6";
export type LengthId = "YORKER" | "FULL" | "GOOD" | "SHORT" | "FULL_TOSS";
export type Skill = "TIMING" | "POWER" | "DEFENCE" | "ROTATION" | "CONTROL" | "MOVEMENT" | "VARIATION";
type Terms = Readonly<Record<string, Readonly<Partial<Record<Skill, number>>>>>;
type ByContact = Readonly<Record<ContactId, number>>;
type ByRun = Readonly<Record<RunId, number>>;

export type ResearchSkillComponent = Readonly<{
  centres: Readonly<Record<Skill, number>>;
  contact: Terms;
  runs: Terms;
  cancelMissDismissalSkill: boolean;
}>;
export type ResearchDeliveryComponent = Readonly<{
  contact: Readonly<{ intercept: Readonly<Record<string, ByContact>>; aggression: ByContact }>;
  runs: Readonly<{ GROUND: readonly number[]; AERIAL: readonly number[]; EDGE: readonly number[] }>;
  runsCoverageBp: Readonly<{ RING: ByRun; DEEP: ByRun }>;
  runsAggressionBp: ByRun;
  catchOpportunityBp: Readonly<{ AERIAL: number; EDGE: number }>;
  dismissalInterceptBp: Readonly<{ BOWLED: number; LBW: number; RUN_OUT: number }>;
  runsAggressionDeepBp: ByRun;
  catchOpportunityAggressionBp: Readonly<{ AERIAL: number; EDGE: number }>;
  runOutAggressionBp: number;
  stumping: Readonly<{ numerator: number; denominator: number }>;
  pitch: Readonly<{ centreBp: number; contact: ByContact; runs: ByRun }>;
  catchOpportunityPhaseBp?: Readonly<Record<string, Readonly<{ AERIAL: number; EDGE: number }>>>;
  dismissalPhaseBp?: Readonly<Record<string, Readonly<{ BOWLED: number; LBW: number }>>>;
  catchOpportunityTopAggressionPhaseBp?: Readonly<Record<string, number>>;
  /** D1 stage 3b: added (bp, feature 10,000) to a run category of a covered shot, by phase and contact. Absent: no term. */
  runsPhaseBp?: Readonly<Record<string, Readonly<Partial<Record<"GROUND" | "AERIAL" | "EDGE", Readonly<Partial<ByRun>>>>>>>;
  /** D1 stage 3c: a one-day legality component, added (bp, feature 10,000) to the WIDE and NO_BALL categories. Absent: no term. */
  legalityBp?: Readonly<{ WIDE: number; NO_BALL: number }>;
  /** D1 stage 4a: added (bp, feature 10,000) to the "1" and "4" categories of the run draw after a MISS (byes) or a PAD
   * (leg-byes), tied. The draw keeps its three categories in the same order. Absent: no term. */
  missRunsBp?: Readonly<{ MISS: number; PAD: number }>;
}>;
export type ResearchTacticsComponent = Readonly<{
  length: Readonly<{
    contact: Readonly<Record<LengthId, ByContact>>;
    contactAggression: Readonly<Record<LengthId, ByContact>>;
    runs: Readonly<Record<LengthId, ByRun>>;
    dismissal: Readonly<Record<LengthId, Readonly<{ BOWLED: number; LBW: number }>>>;
  }>;
  effort: Readonly<{ contact: ByContact; runs: ByRun; intendedLengthBp: number }>;
  field: Readonly<{ keeperEdgeBp: number; slipEdgeBp: number }>;
  /** Ball choice trial only (scripts/step13/balls): where a missed yorker goes, and a term on the intended length. Absent: no change. */
  accuracy?: Readonly<{ yorkerMiss: Readonly<{ FULL: number; FULL_TOSS: number }>; intendedBp: number }>;
}>;
/** The three calibrated components, each optional, as the registry carries them for a registered model. */
export type ResearchComponents = Readonly<{
  skill: ResearchSkillComponent | null;
  delivery: ResearchDeliveryComponent | null;
  tactics: ResearchTacticsComponent | null;
}>;
export const NO_COMPONENTS: ResearchComponents = Object.freeze({ skill: null, delivery: null, tactics: null });

/** The components of a registered model (for example calibrated-t20-03), read from the unchanged registry. */
export function registeredComponents(modelId: string, modelHash: string): ResearchComponents {
  const entry = registeredModel(modelId, modelHash);
  if (!entry) throw new Error(`UNREGISTERED_MODEL ${modelId}`);
  return { skill: entry.skillPack, delivery: entry.deliveryPack, tactics: entry.tacticsPack } as unknown as ResearchComponents;
}

const probability = createProbabilityService();
const random = createRandomService(RANDOM_VERSION);
const RUN_IDS = ["0", "1", "2", "3", "4", "6"] as const;
const LENGTHS = ["YORKER", "FULL", "GOOD", "SHORT"] as const;
const SCALE = 10000n;
type Term = { coefficientBp: number; featureBp: number };

function clamp(n: number, low: number, high: number): number {
  return n < low ? low : n > high ? high : n;
}
function rounded(coefficientBp: number, featureBp: number): number {
  return Number(roundDivTiesAway(BigInt(coefficientBp) * BigInt(featureBp), SCALE));
}
function rating(r: number): number { return (r - 50) * 200; }
function cat(id: string, baseWeight: number, interceptBp = 0, terms: Term[] = [], allowed = true): ProbabilityCategory {
  return { id, baseWeight, interceptBp, terms: [...terms], allowed };
}
function effortBp(req: GenerateDeliveryRequest): number {
  return req.bowling.effort === "MAXIMUM" ? 10000 : req.bowling.effort === "CONSERVE" ? -10000 : 0;
}

/** A research request: the engine's own generator request (synthetic-alpha-01 id and hash) plus the bowler's variation. */
export type ResearchRequest = Readonly<{ request: unknown; variationRating: number }>;

function validate(raw: unknown): GenerateDeliveryRequest {
  canonicalJson(raw);
  const req = GenerateDeliveryRequestSchema.parse(raw);
  if (req.stagePackHash !== DELIVERY_STAGE_PACK_SHA256 || !registeredModel(req.modelId, req.modelHash) || req.lutHash !== EXP_LUT_SHA256 ||
      req.stagePackId !== DELIVERY_STAGE_PACK_ID || req.generatorVersion !== DELIVERY_GENERATOR_VERSION ||
      req.probabilityVersion !== PROBABILITY_VERSION || req.lutVersion !== EXP_LUT_VERSION || req.randomVersion !== RANDOM_VERSION) {
    throw new Error("UNSUPPORTED_GENERATOR_PACK_OR_VERSION");
  }
  if (req.rulesHash !== generatorRuleHash(req.context.rulesId)) throw new Error("UNSUPPORTED_RULES_HASH");
  const format = req.context.rulesId === "LC_T20_01" ? "T20" : req.context.rulesId === "LC_ODI_01" ? "ODI" : "RED_BALL";
  if (req.format !== format || req.phase !== expectedGeneratorPhase(format, req.context.legalBalls)) throw new Error("INCONSISTENT_FORMAT_OR_PHASE");
  if (req.attemptOrdinal !== req.context.deliveryIndex) throw new Error("ATTEMPT_ORDINAL_MISMATCH");
  return req;
}

/** Generate one delivery with the given components. Same draws, addresses and category order as generator.ts. */
export function generateResearchDelivery(input: ResearchRequest, components: ResearchComponents): GeneratedDelivery {
  const req = validate(input.request);
  const skillPack = components.skill, dpack = components.delivery, tactics = components.tactics;
  const variation = input.variationRating;
  const trace: GeneratedDelivery["trace"][number][] = [];
  const seen = new Set<string>();

  function skillRating(skill: Skill): number {
    switch (skill) {
      case "TIMING": return req.batting.timingRating;
      case "POWER": return req.batting.powerRating;
      case "DEFENCE": return req.batting.defenceRating;
      case "ROTATION": return req.batting.rotationRating;
      case "CONTROL": return req.bowling.controlRating;
      case "MOVEMENT": return req.bowling.movementRating;
      case "VARIATION": return variation;
    }
  }
  function skillTerms(stage: "contact" | "runs", categoryId: string): Term[] {
    if (!skillPack) return [];
    const row = skillPack[stage][categoryId];
    if (!row) return [];
    return (Object.keys(row) as Skill[]).sort().map((skill) => ({
      coefficientBp: row[skill]!, featureBp: (skillRating(skill) - skillPack.centres[skill]) * 200,
    }));
  }
  function pitchBp(): number {
    if (!dpack) return 0;
    return clamp(req.conditions.seamBp + req.conditions.turnBp - 2 * dpack.pitch.centreBp, -10000, 10000);
  }
  function spreadAttackBp(): number {
    const spreadBp = Math.min(10000, 2000 * req.field.slots.filter((slot) => slot.depth === "DEEP").length);
    return Math.max(0, req.batting.aggression - 2) * spreadBp;
  }
  function executedLengthCategories(): ProbabilityCategory[] {
    const intent = req.bowling.intendedLength;
    const position = LENGTHS.indexOf(intent);
    const weighted = new Map<string, number>([[intent, DELIVERY_STAGE_PACK.length.intended]]);
    const neighbours = [LENGTHS[position - 1], LENGTHS[position + 1]].filter((v): v is typeof LENGTHS[number] => v !== undefined);
    const piece = DELIVERY_STAGE_PACK.length.neighboursTotal / neighbours.length;
    for (const n of neighbours) weighted.set(n, (weighted.get(n) ?? 0) + piece);
    const error = position < 2 ? "FULL_TOSS" : "FULL";
    weighted.set(error, (weighted.get(error) ?? 0) + DELIVERY_STAGE_PACK.length.gross);
    const accuracy = tactics?.accuracy;
    if (accuracy && intent === "YORKER") { weighted.set("FULL", accuracy.yorkerMiss.FULL); weighted.set("FULL_TOSS", accuracy.yorkerMiss.FULL_TOSS); }
    const scaleTerm = [
      { coefficientBp: DELIVERY_STAGE_PACK.length.intendedControlBp, featureBp: rating(req.bowling.controlRating) },
      { coefficientBp: DELIVERY_STAGE_PACK.length.intendedFatigueBp, featureBp: req.bowling.fatigueBp },
      ...(tactics ? [{ coefficientBp: tactics.effort.intendedLengthBp, featureBp: effortBp(req) }] : []),
      ...(accuracy ? [{ coefficientBp: accuracy.intendedBp, featureBp: 10000 }] : []),
    ];
    return [...LENGTHS, "FULL_TOSS"].filter((id) => (weighted.get(id) ?? 0) > 0)
      .map((id) => cat(id, weighted.get(id)!, 0, id === intent ? scaleTerm : []));
  }
  function tacticsContactTerms(executed: string, id: string): Term[] {
    if (!tactics || !(executed in tactics.length.contact)) return [];
    const length = executed as LengthId, contact = id as ContactId;
    return [
      { coefficientBp: tactics.length.contact[length][contact], featureBp: 10000 },
      { coefficientBp: tactics.length.contactAggression[length][contact], featureBp: (req.batting.aggression - 2) * 10000 },
      { coefficientBp: tactics.effort.contact[contact], featureBp: effortBp(req) },
    ];
  }
  function deliveryContactTerms(id: string): Term[] {
    const phase = dpack?.contact.intercept[req.phase];
    if (!dpack || !phase) return [];
    return [
      { coefficientBp: phase[id as ContactId], featureBp: 10000 },
      { coefficientBp: dpack.contact.aggression[id as ContactId], featureBp: (req.batting.aggression - 2) * 10000 },
      { coefficientBp: dpack.pitch.contact[id as ContactId], featureBp: pitchBp() },
    ];
  }
  function conditionedContactCategories(executed: string, noBallOrFreeHit: boolean): ProbabilityCategory[] {
    const base = contactCategories({
      phase: req.phase, defenceRating: req.batting.defenceRating, timingRating: req.batting.timingRating,
      powerRating: req.batting.powerRating, effectiveMovementBp: effectiveMovementBp(req), aggression: req.batting.aggression,
    });
    const matchup = rating(["FAST", "MEDIUM"].includes(req.bowling.bowlingStyle) ? req.batting.vsPaceRating : req.batting.vsSpinRating);
    return base.map((row) => {
      const extra: Term[] = [];
      const add = (bp: number) => { extra.push({ coefficientBp: bp, featureBp: 10000 }); };
      if (executed === "YORKER" && row.id === "MISS") add(2000);
      if (executed === "YORKER" && row.id === "AERIAL") add(-1000);
      if (executed === "FULL_TOSS" && row.id === "AERIAL") add(5000);
      if (executed === "FULL_TOSS" && row.id === "GROUND") add(2000);
      if (executed === "SHORT" && (row.id === "AERIAL" || row.id === "EDGE")) add(1500);
      if (row.id === "MISS" || row.id === "EDGE") extra.push({ coefficientBp: -2000, featureBp: matchup });
      if (row.id === "GROUND") extra.push({ coefficientBp: 2000, featureBp: matchup });
      return { ...row, allowed: !(noBallOrFreeHit && row.id === "HIT_WICKET"),
        terms: [...row.terms, ...extra, ...skillTerms("contact", row.id), ...deliveryContactTerms(row.id), ...tacticsContactTerms(executed, row.id)] };
    });
  }
  function sectorCategories(): ProbabilityCategory[] {
    return req.batting.shotSectorWeights.map((baseWeight, sector) => {
      const matches = req.bowling.line === "OFF" ? sector <= 2 : req.bowling.line === "STUMPS" ? sector === 3 || sector === 4 : sector >= 5;
      const weight = matches ? Number(roundDivTiesAway(BigInt(baseWeight) * BigInt(DELIVERY_STAGE_PACK.sectorLineMultiplierBp), SCALE)) : baseWeight;
      return cat(`SECTOR_${sector}`, weight);
    });
  }
  type ChosenFielder = { playerId: string; coverageBp: number; catchingRating: number; throwingRating: number; role: string };
  function coveringFielder(sector: number, contact: "GROUND" | "AERIAL" | "EDGE"): ChosenFielder {
    const candidates: ChosenFielder[] = req.field.slots.map((slot) => {
      const step = (slot.sector - sector + 8) % 8;
      const positional = step === 0 ? 10000 : step === 1 || step === 7 ? DELIVERY_STAGE_PACK.coverage.neighbourBp : 0;
      const depth = contact === "GROUND" ? DELIVERY_STAGE_PACK.coverage.ground[slot.depth] : DELIVERY_STAGE_PACK.coverage.aerial[slot.depth];
      const coverageBp = contact === "EDGE" ? slot.role === "SLIP" ? 10000 : slot.role === "GULLY" ? 6000 : 1000 : rounded(depth, positional);
      return { playerId: slot.playerId, coverageBp, catchingRating: slot.catchingRating, throwingRating: slot.throwingRating, role: slot.role };
    });
    if (contact === "EDGE") candidates.push({ playerId: req.context.keeperId, coverageBp: 10000,
      catchingRating: req.field.keeper.catchingRating, throwingRating: req.field.keeper.throwingRating, role: "KEEPER" });
    candidates.sort((a, b) => b.coverageBp - a.coverageBp || (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0));
    return candidates[0]!;
  }
  function edgeCoverBp(chosen: ChosenFielder): number {
    if (!tactics) return chosen.coverageBp;
    const slips = req.field.slots.filter((slot) => slot.role === "SLIP").length;
    return Math.min(10000, tactics.field.keeperEdgeBp + tactics.field.slipEdgeBp * slips);
  }
  function fieldCover(sector: number, contact: "GROUND" | "AERIAL" | "EDGE", chosen: ChosenFielder): { ringBp: number; deepBp: number } {
    if (contact === "EDGE") return { ringBp: edgeCoverBp(chosen), deepBp: 0 };
    let ringBp = 0, deepBp = 0;
    for (const slot of req.field.slots) {
      const step = (slot.sector - sector + 8) % 8;
      const positional = step === 0 ? 10000 : step === 1 || step === 7 ? DELIVERY_STAGE_PACK.coverage.neighbourBp : 0;
      const depth = contact === "GROUND" ? DELIVERY_STAGE_PACK.coverage.ground[slot.depth] : DELIVERY_STAGE_PACK.coverage.aerial[slot.depth];
      const bp = rounded(depth, positional);
      if (slot.depth === "DEEP") deepBp = Math.max(deepBp, bp); else ringBp = Math.max(ringBp, bp);
    }
    return { ringBp, deepBp };
  }
  function missDismissalCategories(contact: "MISS" | "PAD", forbidden: boolean, executed: string): ProbabilityCategory[] {
    const isMiss = contact === "MISS";
    const base = isMiss ? DELIVERY_STAGE_PACK.bowled : DELIVERY_STAGE_PACK.lbw;
    const interceptBp = dpack?.dismissalInterceptBp[isMiss ? "BOWLED" : "LBW"] ?? base.interceptBp;
    const allowed = !forbidden && (isMiss || req.bowling.line !== "LEG");
    const cancel = skillPack?.cancelMissDismissalSkill === true ? [
      { coefficientBp: -base.controlBp, featureBp: rating(req.bowling.controlRating) },
      { coefficientBp: -base.defenceBp, featureBp: rating(req.batting.defenceRating) },
    ] : [];
    const phaseTerm = dpack?.dismissalPhaseBp?.[req.phase];
    return [cat(isMiss ? "BOWLED" : "LBW", 1, interceptBp, [
      { coefficientBp: base.controlBp, featureBp: rating(req.bowling.controlRating) },
      { coefficientBp: base.defenceBp, featureBp: rating(req.batting.defenceRating) },
      ...(isMiss && req.bowling.line === "STUMPS" ? [{ coefficientBp: DELIVERY_STAGE_PACK.bowled.stumpsBp, featureBp: 10000 }] : []),
      ...cancel,
      ...(tactics && executed in tactics.length.dismissal
        ? [{ coefficientBp: tactics.length.dismissal[executed as LengthId][isMiss ? "BOWLED" : "LBW"], featureBp: 10000 }] : []),
      ...(phaseTerm ? [{ coefficientBp: phaseTerm[isMiss ? "BOWLED" : "LBW"], featureBp: 10000 }] : []),
    ], allowed), cat("NONE", 1)];
  }
  function runningCategories(contact: "GROUND" | "AERIAL" | "EDGE", coverageBp: number, cover: { ringBp: number; deepBp: number } | null, executed: string): ProbabilityCategory[] {
    const weights = dpack ? dpack.runs[contact] : DELIVERY_STAGE_PACK.runs[contact];
    const timing = rating(req.batting.timingRating), power = rating(req.batting.powerRating), rotation = rating(req.batting.rotationRating);
    return RUN_IDS.map((id, idx) => {
      const terms: Term[] = [];
      if (dpack && cover) {
        if (id === "0") terms.push({ coefficientBp: -3000, featureBp: rotation });
        if (id === "1" && req.batting.intent !== "NORMAL") terms.push({ coefficientBp: req.batting.intent === "ROTATE" ? 3500 : -5000, featureBp: 10000 });
        if (id === "4" || id === "6") terms.push({ coefficientBp: 4000, featureBp: timing }, { coefficientBp: 5000, featureBp: power });
        terms.push({ coefficientBp: dpack.runsCoverageBp.RING[id], featureBp: cover.ringBp },
          { coefficientBp: dpack.runsCoverageBp.DEEP[id], featureBp: cover.deepBp });
      } else {
        if (id === "0") terms.push({ coefficientBp: 5000, featureBp: coverageBp }, { coefficientBp: -3000, featureBp: rotation });
        if (id === "1" && req.batting.intent !== "NORMAL") terms.push({ coefficientBp: req.batting.intent === "ROTATE" ? 3500 : -5000, featureBp: 10000 });
        if (id === "4" || id === "6") terms.push({ coefficientBp: 4000, featureBp: timing }, { coefficientBp: 5000, featureBp: power }, { coefficientBp: -7000, featureBp: coverageBp });
      }
      const aggression = dpack && contact !== "EDGE" ? dpack.runsAggressionBp[id] : 0;
      if (aggression !== 0) terms.push({ coefficientBp: aggression, featureBp: (req.batting.aggression - 2) * 10000 });
      if (dpack && cover) {
        if (contact !== "EDGE") terms.push({ coefficientBp: dpack.runsAggressionDeepBp[id], featureBp: spreadAttackBp() });
        terms.push({ coefficientBp: dpack.pitch.runs[id], featureBp: pitchBp() });
      }
      if (tactics && contact !== "EDGE") {
        if (executed in tactics.length.runs) terms.push({ coefficientBp: tactics.length.runs[executed as LengthId][id], featureBp: 10000 });
        terms.push({ coefficientBp: tactics.effort.runs[id], featureBp: effortBp(req) });
      }
      terms.push(...skillTerms("runs", id));
      const phaseRuns = dpack?.runsPhaseBp?.[req.phase]?.[contact]?.[id];
      if (phaseRuns) terms.push({ coefficientBp: phaseRuns, featureBp: 10000 });
      const runs = Number(id);
      const remaining = req.context.targetToWin === null ? null : req.context.targetToWin - req.context.runs;
      return cat(id, weights[idx]!, 0, terms, remaining === null || runs <= remaining || runs >= 4);
    });
  }
  function runOutCategories(fielder: ChosenFielder, attempted: number, automatic: number): ProbabilityCategory[] {
    const remaining = req.context.targetToWin === null ? null : req.context.targetToWin - req.context.runs - automatic;
    const allowed = remaining === null || attempted - 1 < remaining;
    return [cat("RUN_OUT", 1, dpack?.dismissalInterceptBp.RUN_OUT ?? DELIVERY_STAGE_PACK.running.interceptBp, [
      { coefficientBp: DELIVERY_STAGE_PACK.running.throwingBp, featureBp: rating(fielder.throwingRating) },
      { coefficientBp: DELIVERY_STAGE_PACK.running.coverageBp, featureBp: fielder.coverageBp },
      { coefficientBp: DELIVERY_STAGE_PACK.running.rotateBp, featureBp: req.batting.intent === "ROTATE" ? 10000 : 0 },
      ...(dpack ? [{ coefficientBp: dpack.runOutAggressionBp, featureBp: (req.batting.aggression - 2) * 10000 }] : []),
    ], allowed), cat("SAFE", 1)];
  }
  function sample(key: DrawKey, categories: readonly ProbabilityCategory[]): string {
    const slot = DELIVERY_DRAW_REGISTRY[key];
    const address: RandomAddress = {
      seed: req.seed, domain: "MATCH_DELIVERY", entityId: `${req.matchId}:${req.context.inningsIndex}`,
      eventOrdinal: req.attemptOrdinal, stageName: slot.stageName, drawIndex: slot.drawIndex,
    };
    const serial = JSON.stringify(address);
    if (seen.has(serial)) throw new Error("DUPLICATE_DELIVERY_DRAW_ADDRESS");
    seen.add(serial);
    const distribution = probability.normalise({ probabilityVersion: PROBABILITY_VERSION, modelId: req.modelId, modelHash: req.modelHash,
      lutVersion: EXP_LUT_VERSION, lutHash: EXP_LUT_SHA256, categories });
    const draw = random.uint32(address);
    const selected = chooseCategoricalMass(distribution.categories, draw);
    trace.push({ stageName: slot.stageName, address, draw, selectedCategoryId: selected.id, categories: distribution.categories as ProbabilityMass[] });
    return selected.id;
  }

  function researchLegalityCategories(): ProbabilityCategory[] {
    const base = legalityCategories({ controlRating: req.bowling.controlRating,
      fatigueBp: req.bowling.fatigueBp, line: req.bowling.line, effort: req.bowling.effort });
    const extra = dpack?.legalityBp;
    if (!extra) return base;
    return base.map((row) => {
      const bp = row.id === "WIDE" ? extra.WIDE : row.id === "NO_BALL" ? extra.NO_BALL : 0;
      return bp ? { ...row, terms: [...row.terms, { coefficientBp: bp, featureBp: 10000 }] } : row;
    });
  }

  function missRunCategories(contact: "MISS" | "PAD"): ProbabilityCategory[] {
    const allowed = contact === "MISS" || req.batting.attemptedStroke;
    const bp = dpack?.missRunsBp?.[contact] ?? 0;
    const terms: Term[] = bp ? [{ coefficientBp: bp, featureBp: 10000 }] : [];
    return [cat("0", DELIVERY_STAGE_PACK.runs.NONE[0]), cat("1", DELIVERY_STAGE_PACK.runs.NONE[1], 0, terms, allowed),
      cat("4", DELIVERY_STAGE_PACK.runs.NONE[4], 0, terms, allowed)];
  }

  const length = sample("EXECUTED_LENGTH", executedLengthCategories()) as DeliveryResolution["executedLength"];
  const legality = sample("LEGALITY", researchLegalityCategories()) as DeliveryResolution["legality"];
  const c = req.context;
  const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 };
  const base: DeliveryResolution = { stage: "DELIVERY", legality, batRuns: 0, extras, completedRuns: 0, attemptedRuns: 0,
    boundary: "NONE", dismissal: null, endsAfter: { ...c.endsBefore }, batContact: false, attemptedStroke: req.batting.attemptedStroke,
    shotSector: null, trajectory: null, executedLength: length, fieldOutcome: "NONE", elapsedSeconds: DELIVERY_STAGE_PACK.elapsedSeconds };
  function finish(r: DeliveryResolution): GeneratedDelivery {
    const validated = validateDeliveryResolution(c, r).resolution;
    return GeneratedDeliverySchema.parse({ kind: "GENERATED_DELIVERY", generatorVersion: DELIVERY_GENERATOR_VERSION,
      modelHash: req.modelHash, stagePackHash: DELIVERY_STAGE_PACK_SHA256, internalOnly: true, trace, resolution: validated });
  }
  if (legality === "WIDE") extras.wides = 1;
  if (legality === "NO_BALL") extras.noBalls = 1;
  if ((legality === "WIDE" || legality === "NO_BALL") && c.targetToWin !== null && c.runs + 1 >= c.targetToWin)
    return finish({ ...base, stage: "IMMEDIATE_PENALTY", batContact: false, attemptedStroke: false });
  const forbidden = legality === "NO_BALL" || c.freeHitPending;
  type ContactClass = "MISS" | "PAD" | "GROUND" | "AERIAL" | "EDGE" | "HIT_WICKET" | "WIDE";
  const contact: ContactClass = legality === "WIDE" ? "WIDE" : sample("CONTACT", conditionedContactCategories(length!, forbidden)) as ContactClass;
  if (contact === "HIT_WICKET") {
    base.dismissal = { kind: "HIT_WICKET", playerId: c.strikerId, fielderId: null, wicketEnd: c.strikerEnd };
    base.endsAfter[c.strikerEnd === "NORTH" ? "north" : "south"] = null;
    return finish(base);
  }
  if (contact === "MISS" || contact === "PAD") {
    const chance = sample("IMMEDIATE_DISMISSAL", missDismissalCategories(contact, forbidden, length!));
    if (chance !== "NONE") {
      base.dismissal = { kind: chance as "BOWLED" | "LBW", playerId: c.strikerId, fielderId: null, wicketEnd: c.strikerEnd };
      base.endsAfter[c.strikerEnd === "NORTH" ? "north" : "south"] = null;
      return finish(base);
    }
  }
  let fielder: ChosenFielder = { playerId: c.keeperId, coverageBp: 0, catchingRating: req.field.keeper.catchingRating,
    throwingRating: req.field.keeper.throwingRating, role: "KEEPER" };
  if (contact === "GROUND" || contact === "AERIAL" || contact === "EDGE") {
    base.batContact = true;
    base.trajectory = contact;
    base.shotSector = Number(sample("SECTOR", sectorCategories()).split("_")[1]);
    fielder = coveringFielder(base.shotSector, contact);
    if (contact === "AERIAL" || contact === "EDGE") {
      if (!forbidden && fielder.coverageBp > 0) {
        const phaseBp = dpack?.catchOpportunityPhaseBp?.[req.phase]?.[contact] ?? 0;
        const topPhase = dpack?.catchOpportunityTopAggressionPhaseBp?.[req.phase];
        const topBp = topPhase !== undefined && contact === "AERIAL" ? topPhase * Math.max(0, req.batting.aggression - 3) : 0;
        const opportunityBp = dpack ? clamp(dpack.catchOpportunityBp[contact] + dpack.catchOpportunityAggressionBp[contact] * (req.batting.aggression - 2) + phaseBp + topBp, 0, 10000)
          : DELIVERY_STAGE_PACK.catchOpportunityBp[contact];
        const chanceWeight = rounded(opportunityBp, contact === "EDGE" ? edgeCoverBp(fielder) : fielder.coverageBp);
        const chance = sample("FIELD_CHANCE", [cat("CHANCE", chanceWeight), cat("NO_CHANCE", 10000 - chanceWeight)]);
        if (chance === "CHANCE") {
          const conv = sample("FIELD_CONVERSION", [cat("CATCH", 1, DELIVERY_STAGE_PACK.catchConversion.interceptBp, [
            { coefficientBp: DELIVERY_STAGE_PACK.catchConversion.catchingBp, featureBp: rating(fielder.catchingRating) },
          ]), cat("DROP", 1)]);
          if (conv === "CATCH") {
            base.fieldOutcome = "CATCH";
            base.dismissal = { kind: "CAUGHT", playerId: c.strikerId, fielderId: fielder.playerId, wicketEnd: c.strikerEnd };
            base.endsAfter[c.strikerEnd === "NORTH" ? "north" : "south"] = null;
            return finish(base);
          }
          base.fieldOutcome = "DROP";
        } else base.fieldOutcome = fielder.coverageBp > 0 ? "STOP" : "NONE";
      } else base.fieldOutcome = fielder.coverageBp > 0 ? "STOP" : "NONE";
    } else base.fieldOutcome = fielder.coverageBp > 0 ? "STOP" : "NONE";
  }
  const wide = contact === "WIDE";
  const missed = contact === "MISS" || contact === "PAD";
  const categories = wide
    ? [cat("1", DELIVERY_STAGE_PACK.runs.WIDE[0]), cat("2", DELIVERY_STAGE_PACK.runs.WIDE[1]), cat("5", DELIVERY_STAGE_PACK.runs.WIDE[2])]
    : missed ? missRunCategories(contact as "MISS" | "PAD")
      : runningCategories(contact as "GROUND" | "AERIAL" | "EDGE", fielder.coverageBp,
        dpack ? fieldCover(base.shotSector!, contact as "GROUND" | "AERIAL" | "EDGE", fielder) : null, length!);
  const chaseRemaining = c.targetToWin === null ? null : c.targetToWin - c.runs - (legality === "WIDE" || legality === "NO_BALL" ? 1 : 0);
  const chaseCategories = categories.map((category) => {
    const value = Number(category.id);
    const boundaryOutcome = wide ? value === 5 : missed ? value === 4 : value >= 4;
    const physicalRuns = wide ? value - 1 : value;
    return chaseRemaining !== null && !boundaryOutcome && physicalRuns > chaseRemaining ? { ...category, allowed: false } : category;
  });
  const outcome = Number(sample("RUNS", chaseCategories));
  const automatic = legality === "WIDE" || legality === "NO_BALL" ? 1 : 0;
  if (wide) {
    extras.wides = outcome;
    if (outcome === 5) base.boundary = "FOUR";
    else base.completedRuns = outcome - 1;
    base.attemptedStroke = false;
  } else if (missed) {
    if (contact === "MISS") extras.byes = outcome;
    else extras.legByes = outcome;
    if (outcome === 4) base.boundary = "FOUR";
    else base.completedRuns = outcome;
  } else {
    base.batRuns = outcome;
    if (outcome >= 4) base.boundary = outcome === 4 ? "FOUR" : "SIX";
    else base.completedRuns = outcome;
  }
  if (base.boundary !== "NONE" && base.fieldOutcome === "STOP") base.fieldOutcome = "NONE";
  const spin = !["FAST", "MEDIUM"].includes(req.bowling.bowlingStyle);
  if ((contact === "MISS" && legality === "LEGAL" || wide) && spin && !forbidden &&
      req.batting.aggression > 2 && base.completedRuns === 0 && base.boundary === "NONE") {
    const sigmoid = probability.normalise({ probabilityVersion: PROBABILITY_VERSION, modelId: req.modelId,
      modelHash: req.modelHash, lutVersion: EXP_LUT_VERSION, lutHash: EXP_LUT_SHA256,
      categories: [cat("SUCCESS", 1, 0, [{ coefficientBp: 10000, featureBp: rating(req.field.keeper.keepingRating) }]), cat("FAILURE", 1)] });
    const successMass = BigInt(sigmoid.categories[0]!.mass);
    const stumping = dpack?.stumping ?? DELIVERY_STAGE_PACK.stumping;
    const fraction = successMass * BigInt(stumping.numerator) / BigInt(stumping.denominator);
    const successWeight = Number(roundDivTiesAway(fraction * 1000000000n, 4294967296n));
    const stump = sample("STUMPING", [cat("STUMPED", successWeight), cat("NONE", 1000000000 - successWeight)]);
    if (stump === "STUMPED") {
      base.dismissal = { kind: "STUMPED", playerId: c.strikerId, fielderId: c.keeperId, wicketEnd: c.strikerEnd };
      base.endsAfter[c.strikerEnd === "NORTH" ? "north" : "south"] = null;
      return finish(base);
    }
  }
  if (base.completedRuns > 0 && base.completedRuns <= 3 && base.boundary === "NONE") {
    const threatened = sample("RUN_OUT", runOutCategories(fielder, base.completedRuns, automatic));
    if (threatened === "RUN_OUT") {
      const end = sample("RUN_OUT_END", [cat("NORTH", 1), cat("SOUTH", 1)]) as "NORTH" | "SOUTH";
      const attempted = base.completedRuns, completed = attempted - 1;
      const firstNorth = c.endsBefore.north, firstSouth = c.endsBefore.south;
      const dismissed = end === "NORTH" ? (attempted % 2 === 0 ? firstNorth : firstSouth) : (attempted % 2 === 0 ? firstSouth : firstNorth);
      const survivor = dismissed === firstNorth ? firstSouth : firstNorth;
      base.completedRuns = completed;
      base.attemptedRuns = attempted;
      base.fieldOutcome = "RUN_OUT";
      base.dismissal = { kind: "RUN_OUT", playerId: dismissed!, fielderId: fielder.playerId, wicketEnd: end };
      base.endsAfter = { north: end === "NORTH" ? null : survivor, south: end === "SOUTH" ? null : survivor };
      if (wide) extras.wides = completed + 1;
      else if (contact === "MISS") extras.byes = completed;
      else if (contact === "PAD") extras.legByes = completed;
      else base.batRuns = completed;
      return finish(base);
    }
  }
  base.attemptedRuns = base.completedRuns;
  if (base.completedRuns % 2 === 1) base.endsAfter = { north: c.endsBefore.south, south: c.endsBefore.north };
  return finish(base);
}
