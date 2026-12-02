/**
 * Stage D research slice D1: build a `calibrated-odi-01` candidate pack file from calibrated-t20-03's registered
 * components plus a small set of one-day parameters, and print its SHA-256.
 *
 * RESEARCH ONLY. The output is research data read by d1-odi-game.ts through the research generator; it is not a
 * TypeScript pack, it is not registered, and no game path can reach it. calibrated-t20-03's packs are read from the
 * unchanged registry and copied, never modified.
 *
 * What the candidate reuses from the T20 calibrated model (C2 to C7):
 *  - skill component: calibrated-t20-01's skill V5 terms unchanged, re-centred on the world pack's ODI rating means
 *    (the same rule as C2: batting skills over keepers, batters and all-rounders, bowling skills over bowling-capable
 *    players), because the engine reads `skills.ODI`;
 *  - delivery component: calibrated-t20-03's delivery V4 values unchanged (run values, ring and deep cover, aggression
 *    terms, catch chances, dismissal intercepts, stumping, pitch), plus one-day phase keys (ODI_EARLY, ODI_MIDDLE,
 *    ODI_LATE) for the phase-keyed terms, which on T20 packs exist only for T20 phases;
 *  - tactics component: calibrated-t20-01's tactics V1 unchanged (design choices, not fitted).
 *
 * The one-day parameters (`params`), each per phase (EARLY, MIDDLE, LATE) in bp:
 *  - missPad: the MISS and PAD contact intercept (tied); edge: the EDGE intercept; aerial: the AERIAL intercept;
 *  - catchPhase: added to the catch chance of a covered aerial shot or edge (tied);
 *  - topAggression: the C7 top-aggression aerial catch term;
 *  - hitWicket: the HIT_WICKET intercept (one value, all phases);
 *  - dismissalPhase (stages 2 and 3a): added to the bowled and lbw intercepts after a miss or pad (tied);
 *  - runsGround4, runsGround1 (stage 3b): added to the "4" and "1" run categories of a ground shot;
 *  - legality (stage 3c): the one-day legality component, added to the WIDE and NO_BALL categories;
 *  - missRuns (stage 4a): added to the "1" and "4" run categories after a MISS (byes) or a PAD (leg-byes).
 *
 *   node --import tsx scripts/stage-d/d1-candidate.ts <params.json> <out-pack.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import { CALIBRATED_T20_03_MODEL_HASH } from "@lcxxvi/data";
import { registeredComponents, type ResearchComponents, type ResearchDeliveryComponent } from "./odi-research-generator.js";

export type PhaseValues = { EARLY: number; MIDDLE: number; LATE: number };
export type CandidateParams = {
  candidate: string;
  note?: string;
  missPad: PhaseValues;
  edge: PhaseValues;
  aerial: PhaseValues;
  catchPhase: PhaseValues;
  topAggression: PhaseValues;
  hitWicket: number;
  /** Stage 2 (section 4c): added to the bowled and lbw intercepts after a miss or pad (tied), by phase. Absent: 0. */
  dismissalPhase?: PhaseValues;
  /** Stage 3b: added to the "4" and "1" run categories of a ground shot, by phase. Absent: no term. */
  runsGround4?: PhaseValues;
  runsGround1?: PhaseValues;
  /** Stage 3c: the one-day legality component, added to the WIDE and NO_BALL categories in every phase. Absent: no term. */
  legality?: { WIDE: number; NO_BALL: number };
  /** Stage 4a: added to the "1" and "4" run categories after a MISS (byes) or PAD (leg-byes), all phases. Absent: no term. */
  missRuns?: { MISS: number; PAD: number };
};
/** ODI rating means of the world pack (fictional-eight-01), by C2's rule; see the file comment. */
export const ODI_CENTRES = { TIMING: 61, POWER: 60, DEFENCE: 59, ROTATION: 59, CONTROL: 61, MOVEMENT: 60, VARIATION: 59 } as const;
const KEY = { EARLY: "ODI_EARLY", MIDDLE: "ODI_MIDDLE", LATE: "ODI_LATE" } as const;

export function buildCandidate(params: CandidateParams): { modelId: string; candidate: string; components: ResearchComponents } {
  const t20 = JSON.parse(JSON.stringify(registeredComponents("calibrated-t20-03", CALIBRATED_T20_03_MODEL_HASH))) as {
    skill: Record<string, unknown> & { manifest?: unknown }; delivery: Record<string, unknown> & { manifest?: unknown }; tactics: Record<string, unknown> & { manifest?: unknown };
  };
  const strip = <T extends { manifest?: unknown }>(x: T) => { const { manifest: _m, ...rest } = x; void _m; return rest; };
  const skill = { ...strip(t20.skill), centres: { ...ODI_CENTRES } };
  const base = strip(t20.delivery) as unknown as ResearchDeliveryComponent;
  const intercept: Record<string, Record<string, number>> = {};
  const catchPhase: Record<string, { AERIAL: number; EDGE: number }> = {};
  const top: Record<string, number> = {};
  const dismissal: Record<string, { BOWLED: number; LBW: number }> = {};
  const runsPhase: Record<string, { GROUND: { "4": number; "1": number } }> = {};
  for (const phase of ["EARLY", "MIDDLE", "LATE"] as const) {
    intercept[KEY[phase]] = { MISS: params.missPad[phase], PAD: params.missPad[phase], GROUND: 0, AERIAL: params.aerial[phase], EDGE: params.edge[phase], HIT_WICKET: params.hitWicket };
    catchPhase[KEY[phase]] = { AERIAL: params.catchPhase[phase], EDGE: params.catchPhase[phase] };
    top[KEY[phase]] = params.topAggression[phase];
    const d = params.dismissalPhase?.[phase] ?? 0;
    dismissal[KEY[phase]] = { BOWLED: d, LBW: d };
    runsPhase[KEY[phase]] = { GROUND: { "4": params.runsGround4?.[phase] ?? 0, "1": params.runsGround1?.[phase] ?? 0 } };
  }
  const delivery = {
    ...base,
    contact: { intercept, aggression: base.contact.aggression },
    catchOpportunityPhaseBp: catchPhase,
    catchOpportunityTopAggressionPhaseBp: top,
    ...(params.dismissalPhase ? { dismissalPhaseBp: dismissal } : {}),
    ...(params.runsGround4 || params.runsGround1 ? { runsPhaseBp: runsPhase } : {}),
    ...(params.legality ? { legalityBp: { WIDE: params.legality.WIDE, NO_BALL: params.legality.NO_BALL } } : {}),
    ...(params.missRuns ? { missRunsBp: { MISS: params.missRuns.MISS, PAD: params.missRuns.PAD } } : {}),
  };
  return {
    modelId: "calibrated-odi-01",
    candidate: params.candidate,
    components: { skill, delivery, tactics: strip(t20.tactics) } as unknown as ResearchComponents,
  };
}

function main() {
  const [paramsPath, out] = process.argv.slice(2);
  if (!paramsPath || !out) throw new Error("usage: d1-candidate.ts <params.json> <out-pack.json>");
  const params = JSON.parse(readFileSync(paramsPath, "utf8")) as CandidateParams;
  const built = buildCandidate(params);
  const componentsSha256 = createHash("sha256").update(canonicalJson(built.components)).digest("hex");
  writeFileSync(out, JSON.stringify({
    ...built,
    status: "RESEARCH_ONLY",
    gameplayIntegrationPermitted: false,
    registered: false,
    basis: "calibrated-t20-03 components (skill V5 re-centred on ODI ratings, delivery V4, tactics V1) plus one-day phase terms; see docs/pavilion/stage-d/D1_ODI_CALIBRATION.md",
    source: { dataset: "Cricsheet odis_json.zip", licence: "ODC-By-1.0", reference: "men's ODIs between two full members from 2015-07-05", fitPeriod: "2015-07-05 to 2022-12-31" },
    attribution: "Derived from Cricsheet data (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).",
    params,
    componentsSha256,
  }, null, 1) + "\n");
  console.log(`${out}: ${params.candidate} components SHA-256 ${componentsSha256}`);
}

if (process.argv[1] && /d1-candidate\.ts$/.test(process.argv[1])) main();
