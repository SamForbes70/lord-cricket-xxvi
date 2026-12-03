/**
 * Stage C research: candidate `calibrated-t20-04` (docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md).
 *
 * RESEARCH ONLY. Nothing in the game imports this file. The engine, generator, model registry, probability packs,
 * field registry (`LC_FIELD_CONTRACT_01`), defaults, captains and persisted formats are unchanged.
 *
 * A candidate is `calibrated-t20-03`'s three registered components plus, per ball:
 *  - T1, the research field mapping `LC_FIELD_CONTRACT_02` (ADR 013 orientation, reflected for the other hand), applied
 *    to the request's slot sectors (the generator's fielder choice reads nothing else about where a fielder stands);
 *  - T2, predictability, and T3, the line channel, as additive integer basis-point terms (feature 10,000) folded into a
 *    per-ball copy of the tactics component's `length.contact` and `length.runs` rows, which the generator already
 *    applies by executed length. So every term goes through the integer probability service and EXP_LUT, on existing
 *    categories, and no draw is added, removed or reordered.
 * Pure and deterministic.
 */
import { CALIBRATED_T20_03_MODEL_HASH, FIELD_REGISTRY } from "@lcxxvi/data";
import { registeredComponents, type ResearchComponents, type ResearchTacticsComponent } from "../../stage-d/odi-research-generator.js";

export const T2004_RESEARCH_VERSION = "LC_STAGE_C_T20_04_RESEARCH_V1" as const;
/** The research name of the corrected field contract. Not registered; `LC_FIELD_CONTRACT_01` is unchanged. */
export const FIELD_CONTRACT_02_ID = "LC_FIELD_CONTRACT_02" as const;
/** The owner's bound (decision C4): every new term at most 0.7 logit (7,000 bp) at its largest feature value. */
export const TERM_BOUND_BP = 7000;

type Hand = "R" | "L";
type LengthId = "YORKER" | "FULL" | "GOOD" | "SHORT" | "FULL_TOSS";
type Line = "OFF" | "STUMPS" | "LEG";
const EXECUTED: readonly LengthId[] = ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS"];

/**
 * T1. Each slot's sector in the recorded shot-sector convention (ADR 013, ADR 041): 0 third man, 1 point, 2 cover,
 * 3 mid-off, 4 mid-on, 5 midwicket, 6 square leg, 7 fine leg, for the hand the field is set for. Depths and every other
 * property stay those of `LC_FIELD_CONTRACT_01`.
 */
export const FIELD_CONTRACT_02_SECTORS: Readonly<Record<string, number>> = Object.freeze({
  "slip-1": 0, "slip-2": 0, point: 1, cover: 2, "mid-off": 3, "mid-on": 4, midwicket: 5,
  "deep-square-leg": 6, "fine-leg": 7, "deep-cover": 2, "long-on": 4,
});

/**
 * Field handling for a candidate:
 *  - `01`: the engine's `LC_FIELD_CONTRACT_01` sector, whatever the hand (what every registered model does);
 *  - `02`: contract 02, the field set for the hand of the batter on strike (a real captain mirrors it), so a slot's
 *    batter-relative sector is the table's value for either hand;
 *  - `02-unmirrored`: contract 02 with the field always set for a right-hander, so a left-hander sees `7 - sector`
 *    (diagnostic only).
 */
export type FieldMode = "01" | "02" | "02-unmirrored";

export function slotSector(slotId: string, strikerHand: Hand, mode: FieldMode): number {
  if (mode === "01") {
    const p = FIELD_REGISTRY.positions.find((x) => x.slotId === slotId);
    if (!p) throw new Error(`UNKNOWN_FIELD_POSITION ${slotId}`);
    return p.sector;
  }
  const s = FIELD_CONTRACT_02_SECTORS[slotId];
  if (s === undefined) throw new Error(`UNKNOWN_FIELD_POSITION ${slotId}`);
  const setFor: Hand = mode === "02" ? strikerHand : "R";
  return setFor === strikerHand ? s : 7 - s;
}

/** T3's fixed leg-stump terms (design values, not selected). */
export const LEG_TERMS = Object.freeze({ contact: { PAD: 1000, AERIAL: 500 }, runs: { "4": -1000 } });

export type Candidate = Readonly<{
  id: string;
  field: FieldMode;
  /** T2: k in bp per repeated ball (0: no term). */
  predictabilityK: number;
  /** T3 off-stump size s in bp (0: no off-stump term). */
  offS: number;
  /** T3 leg-stump terms on or off. */
  legTerms: boolean;
}>;

/** `calibrated-t20-03` as registered, through the research path. */
export const CALIBRATED_T20_03: Candidate = Object.freeze({ id: "calibrated-t20-03", field: "01", predictabilityK: 0, offS: 0, legTerms: false });

export function candidate(spec: Partial<Candidate> & { id?: string }): Candidate {
  const c: Candidate = {
    field: spec.field ?? "02", predictabilityK: spec.predictabilityK ?? 0, offS: spec.offS ?? 0, legTerms: spec.legTerms ?? false,
    id: spec.id ?? `t2004-f${spec.field ?? "02"}-k${spec.predictabilityK ?? 0}-s${spec.offS ?? 0}${spec.legTerms ? "-leg" : ""}`,
  };
  assertBounded(c);
  return c;
}

/** Every new term at its largest feature value, in bp (T2's feature N is at most 5). */
export function termSizes(c: Candidate): Record<string, number> {
  return {
    "predictability.contact (N = 5)": 5 * c.predictabilityK,
    "line.OFF.contact.EDGE": c.offS,
    "line.OFF.contact.PAD": c.offS > 0 ? -1000 : 0,
    "line.OFF.runs.4": Math.round(c.offS / 2),
    "line.LEG.contact.PAD": c.legTerms ? LEG_TERMS.contact.PAD : 0,
    "line.LEG.contact.AERIAL": c.legTerms ? LEG_TERMS.contact.AERIAL : 0,
    "line.LEG.runs.4": c.legTerms ? LEG_TERMS.runs["4"] : 0,
  };
}

export function assertBounded(c: Candidate): void {
  for (const [name, bp] of Object.entries(termSizes(c))) {
    if (!Number.isInteger(bp) || Math.abs(bp) > TERM_BOUND_BP) throw new Error(`TERM_OUT_OF_BOUND ${name} ${bp}`);
  }
  if (!Number.isInteger(c.predictabilityK) || c.predictabilityK < 0 || !Number.isInteger(c.offS) || c.offS < 0 || c.offS % 2 !== 0)
    throw new Error("BAD_CANDIDATE");
}

/** T2's feature: earlier legal balls of this over with the same intended length, for a yorker or a short ball. */
export function repeatedLengthBalls(intended: string, earlierLegalIntended: readonly string[]): number {
  if (intended !== "YORKER" && intended !== "SHORT") return 0;
  return Math.min(5, earlierLegalIntended.filter((l) => l === intended).length);
}

const BASE = registeredComponents("calibrated-t20-03", CALIBRATED_T20_03_MODEL_HASH);
const cache = new Map<string, ResearchComponents>();

/**
 * The components for one ball: `calibrated-t20-03`'s, with T2 and T3 folded into a copy of the tactics component.
 * The registered component is never changed (it is frozen, and only a JSON copy is edited).
 */
export function componentsFor(c: Candidate, line: Line, intended: string, n: number): ResearchComponents {
  const key = `${c.id}|${line}|${intended}|${n}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const contactAdd: Record<string, number> = {}, runsAdd: Record<string, number> = {};
  const add = (into: Record<string, number>, id: string, bp: number) => { if (bp !== 0) into[id] = (into[id] ?? 0) + bp; };
  if (line === "OFF" && c.offS > 0) {
    add(contactAdd, "EDGE", c.offS); add(contactAdd, "PAD", -1000); add(runsAdd, "4", c.offS / 2);
  }
  if (line === "LEG" && c.legTerms) {
    add(contactAdd, "PAD", LEG_TERMS.contact.PAD); add(contactAdd, "AERIAL", LEG_TERMS.contact.AERIAL); add(runsAdd, "4", LEG_TERMS.runs["4"]);
  }
  const predict = c.predictabilityK * n;
  if (Object.keys(contactAdd).length === 0 && Object.keys(runsAdd).length === 0 && predict === 0) {
    cache.set(key, BASE);
    return BASE;
  }
  const tactics = JSON.parse(JSON.stringify(BASE.tactics)) as { length: { contact: Record<string, Record<string, number>>; runs: Record<string, Record<string, number>> } };
  for (const length of EXECUTED) {
    const contact = tactics.length.contact[length]!, runs = tactics.length.runs[length]!;
    for (const [id, bp] of Object.entries(contactAdd)) contact[id] = contact[id]! + bp;
    for (const [id, bp] of Object.entries(runsAdd)) runs[id] = runs[id]! + bp;
    if (predict !== 0 && length === intended) {
      contact.MISS = contact.MISS! - predict; contact.EDGE = contact.EDGE! - predict;
      contact.GROUND = contact.GROUND! + predict; contact.AERIAL = contact.AERIAL! + predict;
    }
  }
  const out: ResearchComponents = { skill: BASE.skill, delivery: BASE.delivery, tactics: tactics as unknown as ResearchTacticsComponent };
  cache.set(key, out);
  return out;
}

export { BASE as CALIBRATED_T20_03_COMPONENTS };
