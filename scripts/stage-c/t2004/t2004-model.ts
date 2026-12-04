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

/**
 * Round 2 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND2.md): the `-03` coverage and run-value terms that the refit
 * may change, each an existing value of the delivery component (`runsCoverageBp` and `runsAggressionBp`).
 */
export const REFIT_PARAMS = ["RING.0", "DEEP.0", "AGG.0", "DEEP.4", "AGG.4", "DEEP.6", "RING.4"] as const;
export type RefitParam = (typeof REFIT_PARAMS)[number];
/**
 * Round 3 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND3.md): the skill component's timing and power terms on a four
 * and a six, one value `TP` written to all four places (`runs["4"]` and `runs["6"]`, `TIMING` and `POWER`), as C6 fitted
 * them for `-02`. Absent: `-03`'s skill V5 value (1,200).
 */
export const SKILL_REFIT_PARAMS = ["TP"] as const;
export type SkillRefitParam = (typeof SKILL_REFIT_PARAMS)[number];
/** Every value a refit may name: round 2's delivery values, then round 3's skill value. */
export const ALL_REFIT_PARAMS = [...REFIT_PARAMS, ...SKILL_REFIT_PARAMS] as const;
/**
 * Round 4 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md): rotation on a dot, the skill component's
 * `runs["0"].ROTATION`, as C6 fitted it for `-02`. Absent: `-03`'s value (-13,000). Kept apart from `ALL_REFIT_PARAMS`
 * so that rounds 2 and 3 are unchanged.
 */
export const ROUND4_REFIT_PARAMS = ["ROT"] as const;
export type Round4RefitParam = (typeof ROUND4_REFIT_PARAMS)[number];
/** Every value a refit may name in round 4: round 3's eight, then `ROT`. */
export const R4_REFIT_PARAMS = [...ALL_REFIT_PARAMS, ...ROUND4_REFIT_PARAMS] as const;
export type RefitValues = Readonly<Partial<Record<RefitParam | SkillRefitParam | Round4RefitParam, number>>>;

export type Candidate = Readonly<{
  id: string;
  field: FieldMode;
  /** T2: k in bp per repeated ball (0: no term). */
  predictabilityK: number;
  /** T3 off-stump size s in bp (0: no off-stump term). */
  offS: number;
  /** T3 leg-stump terms on or off. */
  legTerms: boolean;
  /** Round 2. T2's count: this over only (round 1, the default) or the bowler's current spell. */
  predictabilityScope?: "over" | "spell";
  /** Round 2. The largest count T2 uses (round 1: 5, the most an over allows). */
  predictabilityCap?: number;
  /** Round 2. Off-stump share of the bowled chance, b bp (lbw gets b / 2); 0 or absent: none (round 1). */
  offB?: number;
  /** Round 2. The off-stump run cost on a four is s / offRunDivisor (round 1: 2, the default). */
  offRunDivisor?: number;
  /** Round 2. Refitted values of the delivery component's coverage and run-value terms (absent: `-03`'s values). */
  refit?: RefitValues;
  /**
   * Round 3. The off-stump run cost on a four in bp, set directly (it then replaces s / offRunDivisor). Absent: s /
   * offRunDivisor, as rounds 1 and 2.
   */
  offRunBp?: number;
}>;

/** `calibrated-t20-03` as registered, through the research path. */
export const CALIBRATED_T20_03: Candidate = Object.freeze({ id: "calibrated-t20-03", field: "01", predictabilityK: 0, offS: 0, legTerms: false });

export function candidate(spec: Partial<Candidate> & { id?: string }): Candidate {
  const round2: Partial<Candidate> = {
    ...(spec.predictabilityScope !== undefined ? { predictabilityScope: spec.predictabilityScope } : {}),
    ...(spec.predictabilityCap !== undefined ? { predictabilityCap: spec.predictabilityCap } : {}),
    ...(spec.offB !== undefined ? { offB: spec.offB } : {}),
    ...(spec.offRunDivisor !== undefined ? { offRunDivisor: spec.offRunDivisor } : {}),
    ...(spec.refit !== undefined ? { refit: Object.fromEntries(R4_REFIT_PARAMS.filter((p) => spec.refit![p] !== undefined).map((p) => [p, spec.refit![p]!])) } : {}),
    ...(spec.offRunBp !== undefined ? { offRunBp: spec.offRunBp } : {}),
  };
  const suffix = (round2.predictabilityScope === "spell" ? `-spell${round2.predictabilityCap ?? 5}` : "")
    + (round2.offB ? `-b${round2.offB}` : "") + (round2.offRunDivisor !== undefined ? `-d${round2.offRunDivisor}` : "")
    + (round2.refit ? `-r[${R4_REFIT_PARAMS.filter((p) => round2.refit![p] !== undefined).map((p) => `${p}=${round2.refit![p]}`).join(",")}]` : "")
    + (round2.offRunBp !== undefined ? `-rc${round2.offRunBp}` : "");
  const c: Candidate = {
    field: spec.field ?? "02", predictabilityK: spec.predictabilityK ?? 0, offS: spec.offS ?? 0, legTerms: spec.legTerms ?? false,
    id: spec.id ?? `t2004-f${spec.field ?? "02"}-k${spec.predictabilityK ?? 0}-s${spec.offS ?? 0}${spec.legTerms ? "-leg" : ""}${suffix}`,
    ...round2,
  };
  assertBounded(c);
  return c;
}

const capOf = (c: Candidate) => c.predictabilityCap ?? 5;
const divisorOf = (c: Candidate) => c.offRunDivisor ?? 2;
/** The off-stump run cost on a four: round 3's direct value, else s / divisor (rounds 1 and 2). */
const offRunOf = (c: Candidate) => c.offRunBp ?? c.offS / divisorOf(c);

/** Every new term at its largest feature value, in bp (T2's feature N is at most the cap: 5 in round 1). */
export function termSizes(c: Candidate): Record<string, number> {
  const b = c.offB ?? 0;
  return {
    [`predictability.contact (N = ${capOf(c)})`]: capOf(c) * c.predictabilityK,
    "line.OFF.contact.EDGE": c.offS,
    "line.OFF.contact.PAD": c.offS > 0 ? -1000 : 0,
    "line.OFF.runs.4": Math.round(offRunOf(c)),
    ...(c.offB !== undefined ? { "line.OFF.dismissal.BOWLED": b, "line.OFF.dismissal.LBW": b / 2 } : {}),
    "line.LEG.contact.PAD": c.legTerms ? LEG_TERMS.contact.PAD : 0,
    "line.LEG.contact.AERIAL": c.legTerms ? LEG_TERMS.contact.AERIAL : 0,
    "line.LEG.runs.4": c.legTerms ? LEG_TERMS.runs["4"] : 0,
  };
}

export function assertBounded(c: Candidate): void {
  for (const [name, bp] of Object.entries(termSizes(c))) {
    if (!Number.isInteger(bp) || Math.abs(bp) > TERM_BOUND_BP) throw new Error(`TERM_OUT_OF_BOUND ${name} ${bp}`);
  }
  const b = c.offB ?? 0, cap = capOf(c), d = divisorOf(c);
  if (!Number.isInteger(c.predictabilityK) || c.predictabilityK < 0 || !Number.isInteger(c.offS) || c.offS < 0 || !Number.isInteger(d) || d < 1
    || c.offS % d !== 0 || !Number.isInteger(b) || b < 0 || b % 2 !== 0 || !Number.isInteger(cap) || cap < 1
    || (c.predictabilityScope === undefined && c.predictabilityCap !== undefined && cap !== 5)
    || (c.offRunBp !== undefined && (!Number.isInteger(c.offRunBp) || c.offRunBp < 0 || c.offS === 0)))
    throw new Error("BAD_CANDIDATE");
  for (const [p, v] of Object.entries(c.refit ?? {})) {
    if (!(R4_REFIT_PARAMS as readonly string[]).includes(p) || !Number.isInteger(v)) throw new Error(`BAD_REFIT ${p}`);
  }
}

/** T2's feature: earlier legal balls of this over with the same intended length, for a yorker or a short ball. */
export function repeatedLengthBalls(intended: string, earlierLegalIntended: readonly string[]): number {
  if (intended !== "YORKER" && intended !== "SHORT") return 0;
  return Math.min(5, earlierLegalIntended.filter((l) => l === intended).length);
}

/**
 * Round 2, T2 over the spell: the bowler's earlier legal balls in his current spell with the same intended length, for a
 * yorker or a short ball. `history` is the bowler's legal balls of this innings so far (over index, intended length).
 * His current spell is this over and each over two before it that he also bowled (overs o, o - 2, o - 4, ... from one
 * end, unbroken). Not capped here: the candidate's cap applies in `componentsFor`.
 */
export function repeatedSpellBalls(intended: string, over: number, history: readonly Readonly<{ over: number; intended: string }>[]): number {
  if (intended !== "YORKER" && intended !== "SHORT") return 0;
  const bowled = new Set(history.map((h) => h.over));
  let start = over;
  while (bowled.has(start - 2)) start -= 2;
  return history.filter((h) => h.over >= start && h.over <= over && (over - h.over) % 2 === 0 && h.intended === intended).length;
}

const BASE = registeredComponents("calibrated-t20-03", CALIBRATED_T20_03_MODEL_HASH);
const cache = new Map<string, ResearchComponents>();
const deliveryCache = new Map<string, ResearchComponents["delivery"]>();
const skillCache = new Map<string, ResearchComponents["skill"]>();

/** Where each refit parameter lives in the delivery component. */
const REFIT_PATH: Readonly<Record<RefitParam, readonly [string, string, string?]>> = Object.freeze({
  "RING.0": ["runsCoverageBp", "RING", "0"], "DEEP.0": ["runsCoverageBp", "DEEP", "0"], "AGG.0": ["runsAggressionBp", "0"],
  "DEEP.4": ["runsCoverageBp", "DEEP", "4"], "AGG.4": ["runsAggressionBp", "4"], "DEEP.6": ["runsCoverageBp", "DEEP", "6"],
  "RING.4": ["runsCoverageBp", "RING", "4"],
});

/** `-03`'s value of a refit parameter. */
export function baseRefitValue(p: RefitParam): number {
  const [a, b, c] = REFIT_PATH[p];
  const x = (BASE.delivery as unknown as Record<string, Record<string, unknown>>)[a]![b];
  return (c === undefined ? x : (x as Record<string, number>)[c]) as number;
}

/** The delivery component for a candidate: `-03`'s, or a JSON copy with the refitted values (the registered pack is frozen and never changed). */
export function deliveryFor(c: Candidate): ResearchComponents["delivery"] {
  if (!c.refit || REFIT_PARAMS.every((p) => c.refit![p] === undefined)) return BASE.delivery;
  const key = JSON.stringify(REFIT_PARAMS.map((p) => c.refit![p] ?? null));
  const hit = deliveryCache.get(key);
  if (hit) return hit;
  const d = JSON.parse(JSON.stringify(BASE.delivery)) as Record<string, Record<string, unknown>>;
  for (const p of REFIT_PARAMS) {
    const v = c.refit[p];
    if (v === undefined) continue;
    const [a, b, k] = REFIT_PATH[p];
    if (k === undefined) d[a]![b] = v; else (d[a]![b] as Record<string, number>)[k] = v;
  }
  const out = d as unknown as ResearchComponents["delivery"];
  deliveryCache.set(key, out);
  return out;
}

/** Round 3: `-03`'s skill value of `TP` (timing and power on a four and a six; the four places hold one value). */
export function baseSkillRefitValue(): number {
  const runs = (BASE.skill as unknown as { runs: Record<string, Record<string, number>> }).runs;
  const values = new Set(["4", "6"].flatMap((r) => [runs[r]!.TIMING!, runs[r]!.POWER!]));
  if (values.size !== 1) throw new Error("TP_NOT_ONE_VALUE");
  return [...values][0]!;
}

/** Round 4: `-03`'s skill value of `ROT` (rotation on a dot, `runs["0"].ROTATION`). */
export function baseRotationValue(): number {
  return (BASE.skill as unknown as { runs: Record<string, Record<string, number>> }).runs["0"]!.ROTATION!;
}

/**
 * The skill component for a candidate: `-03`'s, or a JSON copy with `TP` written to its four places (round 3) and `ROT`
 * written to `runs["0"].ROTATION` (round 4).
 */
export function skillFor(c: Candidate): ResearchComponents["skill"] {
  const tp = c.refit?.TP, rot = c.refit?.ROT;
  if (tp === undefined && rot === undefined) return BASE.skill;
  const key = `${tp ?? ""}|${rot ?? ""}`;
  const hit = skillCache.get(key);
  if (hit) return hit;
  const s = JSON.parse(JSON.stringify(BASE.skill)) as { runs: Record<string, Record<string, number>> };
  if (tp !== undefined) for (const r of ["4", "6"]) { s.runs[r]!.TIMING = tp; s.runs[r]!.POWER = tp; }
  if (rot !== undefined) s.runs["0"]!.ROTATION = rot;
  const out = s as unknown as ResearchComponents["skill"];
  skillCache.set(key, out);
  return out;
}

/**
 * The components for one ball: `calibrated-t20-03`'s (with the refitted delivery values, if any), with T2 and T3 folded
 * into a copy of the tactics component. `n` is T2's raw count; the candidate's cap applies here.
 * The registered component is never changed (it is frozen, and only a JSON copy is edited).
 */
export function componentsFor(c: Candidate, line: Line, intended: string, n: number): ResearchComponents {
  const key = `${c.id}|${line}|${intended}|${Math.min(n, capOf(c))}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const delivery = deliveryFor(c), skill = skillFor(c);
  const contactAdd: Record<string, number> = {}, runsAdd: Record<string, number> = {}, dismissalAdd: Record<string, number> = {};
  const add = (into: Record<string, number>, id: string, bp: number) => { if (bp !== 0) into[id] = (into[id] ?? 0) + bp; };
  if (line === "OFF" && c.offS > 0) {
    add(contactAdd, "EDGE", c.offS); add(contactAdd, "PAD", -1000); add(runsAdd, "4", offRunOf(c));
  }
  if (line === "OFF" && (c.offB ?? 0) > 0) { add(dismissalAdd, "BOWLED", c.offB!); add(dismissalAdd, "LBW", c.offB! / 2); }
  if (line === "LEG" && c.legTerms) {
    add(contactAdd, "PAD", LEG_TERMS.contact.PAD); add(contactAdd, "AERIAL", LEG_TERMS.contact.AERIAL); add(runsAdd, "4", LEG_TERMS.runs["4"]);
  }
  const predict = c.predictabilityK * Math.min(n, capOf(c));
  if (Object.keys(contactAdd).length === 0 && Object.keys(runsAdd).length === 0 && Object.keys(dismissalAdd).length === 0 && predict === 0) {
    const out = delivery === BASE.delivery && skill === BASE.skill ? BASE : { skill, delivery, tactics: BASE.tactics };
    cache.set(key, out);
    return out;
  }
  const tactics = JSON.parse(JSON.stringify(BASE.tactics)) as {
    length: { contact: Record<string, Record<string, number>>; runs: Record<string, Record<string, number>>; dismissal: Record<string, Record<string, number>> };
  };
  for (const length of EXECUTED) {
    const contact = tactics.length.contact[length]!, runs = tactics.length.runs[length]!, dismissal = tactics.length.dismissal[length]!;
    for (const [id, bp] of Object.entries(contactAdd)) contact[id] = contact[id]! + bp;
    for (const [id, bp] of Object.entries(runsAdd)) runs[id] = runs[id]! + bp;
    for (const [id, bp] of Object.entries(dismissalAdd)) dismissal[id] = dismissal[id]! + bp;
    if (predict !== 0 && length === intended) {
      contact.MISS = contact.MISS! - predict; contact.EDGE = contact.EDGE! - predict;
      contact.GROUND = contact.GROUND! + predict; contact.AERIAL = contact.AERIAL! + predict;
    }
  }
  const out: ResearchComponents = { skill, delivery, tactics: tactics as unknown as ResearchTacticsComponent };
  cache.set(key, out);
  return out;
}

export { BASE as CALIBRATED_T20_03_COMPONENTS };
