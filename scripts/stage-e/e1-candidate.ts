/**
 * Stage E research slice E1: build a `calibrated-red-ball-01` candidate pack file from calibrated-t20-03's registered
 * components plus a small set of red-ball parameters, and print its SHA-256.
 *
 * RESEARCH ONLY. The output is research data read by e1-red-game.ts through the D1 research generator; it is not a
 * TypeScript pack, it is not registered, and no game path can reach it. calibrated-t20-03's packs are read from the
 * unchanged registry and copied, never modified. The red-ball counterpart of scripts/stage-d/d1-candidate.ts, with the
 * same structure:
 *  - skill component: calibrated-t20-01's skill V5 terms unchanged, re-centred on the world pack's RED_BALL rating means
 *    by C2's rule (batting skills over non-bowlers, bowling skills over bowling-capable players), because the red-ball
 *    engine reads `skills.RED_BALL`;
 *  - delivery component: calibrated-t20-03's delivery V4 values unchanged, plus red-ball sub-phase keys (RED_EARLY,
 *    RED_MIDDLE, RED_LATE: innings overs 1 to 20, 21 to 80, 81 on; scripts/stage-e/e1-red-game.ts) for the phase-keyed
 *    terms;
 *  - tactics component: calibrated-t20-01's tactics V1 unchanged.
 *
 * The red-ball parameters (`params`), per sub-phase (EARLY, MIDDLE, LATE) in bp unless stated:
 *  - missPad: the MISS and PAD contact intercept (tied); aerial: the AERIAL intercept; edge: the EDGE intercept;
 *  - catchPhase: added to the catch chance of a covered aerial shot or edge (tied);
 *  - dismissalPhase: added to the bowled and lbw intercepts after a miss or pad (tied);
 *  - runsGround4, runsGround1: added to the "4" and "1" run categories of a ground shot;
 *  - legality (all sub-phases): added to the WIDE and NO_BALL categories;
 *  - missRuns (all sub-phases): added to the "1" and "4" run categories after a MISS (byes) or a PAD (leg-byes);
 *  - hitWicket (one value): the HIT_WICKET intercept; topAggression is 0 in every sub-phase.
 *
 *   node --import tsx scripts/stage-e/e1-candidate.ts <params.json> <out-pack.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import { CALIBRATED_T20_03_MODEL_HASH } from "@lcxxvi/data";
import { registeredComponents, type ResearchComponents, type ResearchDeliveryComponent } from "../stage-d/odi-research-generator.js";

export const CANDIDATE_MODEL_ID = "calibrated-red-ball-01";
export type PhaseValues = { EARLY: number; MIDDLE: number; LATE: number };
export type RedCandidateParams = {
  candidate: string;
  note?: string;
  missPad: PhaseValues;
  aerial: PhaseValues;
  edge: PhaseValues;
  catchPhase: PhaseValues;
  dismissalPhase: PhaseValues;
  runsGround4: PhaseValues;
  runsGround1: PhaseValues;
  legality: { WIDE: number; NO_BALL: number };
  missRuns: { MISS: number; PAD: number };
  hitWicket: number;
};
/** RED_BALL rating means of the world pack (fictional-eight-01) by C2's rule; see the file comment. */
export const RED_BALL_CENTRES = { TIMING: 60, POWER: 56, DEFENCE: 66, ROTATION: 59, CONTROL: 61, MOVEMENT: 60, VARIATION: 60 } as const;
const KEY = { EARLY: "RED_EARLY", MIDDLE: "RED_MIDDLE", LATE: "RED_LATE" } as const;
export const ZERO: PhaseValues = { EARLY: 0, MIDDLE: 0, LATE: 0 };

/** c0: calibrated-t20-03's components on red-ball centres, every red-ball term 0 (the D1 hit-wicket value kept). */
export function c0Params(): RedCandidateParams {
  return { candidate: "e0", missPad: { ...ZERO }, aerial: { ...ZERO }, edge: { ...ZERO }, catchPhase: { ...ZERO }, dismissalPhase: { ...ZERO },
    runsGround4: { ...ZERO }, runsGround1: { ...ZERO }, legality: { WIDE: 0, NO_BALL: 0 }, missRuns: { MISS: 0, PAD: 0 }, hitWicket: -16000 };
}

export function buildCandidate(params: RedCandidateParams): { modelId: string; candidate: string; components: ResearchComponents } {
  const t20 = JSON.parse(JSON.stringify(registeredComponents("calibrated-t20-03", CALIBRATED_T20_03_MODEL_HASH))) as {
    skill: Record<string, unknown> & { manifest?: unknown }; delivery: Record<string, unknown> & { manifest?: unknown }; tactics: Record<string, unknown> & { manifest?: unknown };
  };
  const strip = <T extends { manifest?: unknown }>(x: T) => { const { manifest: _m, ...rest } = x; void _m; return rest; };
  const skill = { ...strip(t20.skill), centres: { ...RED_BALL_CENTRES } };
  const base = strip(t20.delivery) as unknown as ResearchDeliveryComponent;
  const intercept: Record<string, Record<string, number>> = {};
  const catchPhase: Record<string, { AERIAL: number; EDGE: number }> = {};
  const top: Record<string, number> = {};
  const dismissal: Record<string, { BOWLED: number; LBW: number }> = {};
  const runsPhase: Record<string, { GROUND: { "4": number; "1": number } }> = {};
  for (const phase of ["EARLY", "MIDDLE", "LATE"] as const) {
    intercept[KEY[phase]] = { MISS: params.missPad[phase], PAD: params.missPad[phase], GROUND: 0, AERIAL: params.aerial[phase], EDGE: params.edge[phase], HIT_WICKET: params.hitWicket };
    catchPhase[KEY[phase]] = { AERIAL: params.catchPhase[phase], EDGE: params.catchPhase[phase] };
    top[KEY[phase]] = 0;
    dismissal[KEY[phase]] = { BOWLED: params.dismissalPhase[phase], LBW: params.dismissalPhase[phase] };
    runsPhase[KEY[phase]] = { GROUND: { "4": params.runsGround4[phase], "1": params.runsGround1[phase] } };
  }
  const delivery = {
    ...base,
    contact: { intercept, aggression: base.contact.aggression },
    catchOpportunityPhaseBp: catchPhase,
    catchOpportunityTopAggressionPhaseBp: top,
    dismissalPhaseBp: dismissal,
    runsPhaseBp: runsPhase,
    legalityBp: { WIDE: params.legality.WIDE, NO_BALL: params.legality.NO_BALL },
    missRunsBp: { MISS: params.missRuns.MISS, PAD: params.missRuns.PAD },
  };
  return { modelId: CANDIDATE_MODEL_ID, candidate: params.candidate, components: { skill, delivery, tactics: strip(t20.tactics) } as unknown as ResearchComponents };
}

export function writeCandidate(params: RedCandidateParams, out: string): string {
  const built = buildCandidate(params);
  const componentsSha256 = createHash("sha256").update(canonicalJson(built.components)).digest("hex");
  writeFileSync(out, JSON.stringify({
    ...built,
    status: "RESEARCH_ONLY",
    gameplayIntegrationPermitted: false,
    registered: false,
    basis: "calibrated-t20-03 components (skill V5 re-centred on RED_BALL ratings, delivery V4, tactics V1) plus red-ball sub-phase terms; see docs/pavilion/stage-e/E1_RED_BALL_CALIBRATION.md",
    source: { dataset: "Cricsheet tests_json.zip", licence: "ODC-By-1.0", reference: "men's Tests between two full members from 2009-11-24", fitPeriod: "2009-11-24 to 2020-12-31" },
    attribution: "Derived from Cricsheet data (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).",
    params,
    componentsSha256,
  }, null, 1) + "\n");
  return componentsSha256;
}

function main() {
  const [paramsPath, out] = process.argv.slice(2);
  if (!paramsPath || !out) throw new Error("usage: e1-candidate.ts <params.json> <out-pack.json>");
  const params = JSON.parse(readFileSync(paramsPath, "utf8")) as RedCandidateParams;
  console.log(`${out}: ${params.candidate} components SHA-256 ${writeCandidate(params, out)}`);
}

if (process.argv[1] && /e1-candidate\.ts$/.test(process.argv[1])) main();
