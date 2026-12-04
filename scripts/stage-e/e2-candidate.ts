/**
 * Stage E research slice E2 (the second registered red-ball round): build a `calibrated-red-ball-02` candidate pack
 * file and print its SHA-256. Registered in docs/pavilion/stage-e/E2_RED_BALL_ROUND_2.md, Part A.
 *
 * RESEARCH ONLY. The output is research data read by e1-red-game.ts through the D1 research generator; it is not a
 * TypeScript pack, it is not registered, and no game path can reach it. It is E1's candidate structure
 * (scripts/stage-e/e1-candidate.ts, unchanged) with two changes:
 *  - runsGround23 (new, per sub-phase): added to both the "2" and the "3" run categories of a ground shot (tied);
 *  - dismissalBowled and dismissalLbw (per sub-phase) replace E1's tied dismissalPhase: the bowled intercept after a
 *    miss and the lbw intercept after a pad get their own values (the research generator's `dismissalPhaseBp` already
 *    keys BOWLED and LBW separately).
 * Every other value means what it means in E1.
 *
 *   node --import tsx scripts/stage-e/e2-candidate.ts <params.json> <out-pack.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import type { ResearchComponents } from "../stage-d/odi-research-generator.js";
import { buildCandidate, type PhaseValues, type RedCandidateParams } from "./e1-candidate.js";

export const E2_CANDIDATE_MODEL_ID = "calibrated-red-ball-02";
export type E2Params = Omit<RedCandidateParams, "dismissalPhase"> & {
  runsGround23: PhaseValues;
  dismissalBowled: PhaseValues;
  dismissalLbw: PhaseValues;
};
const KEY = { EARLY: "RED_EARLY", MIDDLE: "RED_MIDDLE", LATE: "RED_LATE" } as const;

/** f0 (Part A, A5): E1's chosen candidate e4 unchanged; its tied dismissal value copied to both new values; runsGround23 0. */
export function f0Params(e4: RedCandidateParams): E2Params {
  const { dismissalPhase, note: _note, ...rest } = e4;
  void _note;
  return { ...JSON.parse(JSON.stringify(rest)), candidate: "f0", runsGround23: { EARLY: 0, MIDDLE: 0, LATE: 0 },
    dismissalBowled: { ...dismissalPhase }, dismissalLbw: { ...dismissalPhase } };
}

export function buildE2Candidate(params: E2Params): { modelId: string; candidate: string; components: ResearchComponents } {
  const zero = { EARLY: 0, MIDDLE: 0, LATE: 0 };
  const built = buildCandidate({ ...params, dismissalPhase: zero } as RedCandidateParams);
  const delivery = built.components.delivery as unknown as Record<string, unknown>;
  const dismissal: Record<string, { BOWLED: number; LBW: number }> = {};
  const runsPhase: Record<string, { GROUND: Record<string, number> }> = {};
  for (const phase of ["EARLY", "MIDDLE", "LATE"] as const) {
    dismissal[KEY[phase]] = { BOWLED: params.dismissalBowled[phase], LBW: params.dismissalLbw[phase] };
    runsPhase[KEY[phase]] = { GROUND: { "1": params.runsGround1[phase], "2": params.runsGround23[phase], "3": params.runsGround23[phase], "4": params.runsGround4[phase] } };
  }
  delivery.dismissalPhaseBp = dismissal;
  delivery.runsPhaseBp = runsPhase;
  return { modelId: E2_CANDIDATE_MODEL_ID, candidate: params.candidate, components: built.components };
}

export function writeE2Candidate(params: E2Params, out: string): string {
  const built = buildE2Candidate(params);
  const componentsSha256 = createHash("sha256").update(canonicalJson(built.components)).digest("hex");
  writeFileSync(out, JSON.stringify({
    ...built,
    status: "RESEARCH_ONLY",
    gameplayIntegrationPermitted: false,
    registered: false,
    basis: "E1's calibrated-red-ball-01 structure (calibrated-t20-03 components on RED_BALL ratings) with a tied twos-and-threes run term and separate bowled and lbw terms; see docs/pavilion/stage-e/E2_RED_BALL_ROUND_2.md",
    source: { dataset: "Cricsheet tests_json.zip", licence: "ODC-By-1.0", reference: "men's Tests between two full members from 2009-11-24", fitPeriod: "2009-11-24 to 2020-12-31" },
    attribution: "Derived from Cricsheet data (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).",
    params,
    componentsSha256,
  }, null, 1) + "\n");
  return componentsSha256;
}

function main() {
  const [paramsPath, out] = process.argv.slice(2);
  if (!paramsPath || !out) throw new Error("usage: e2-candidate.ts <params.json> <out-pack.json>");
  const params = JSON.parse(readFileSync(paramsPath, "utf8")) as E2Params;
  console.log(`${out}: ${params.candidate} components SHA-256 ${writeE2Candidate(params, out)}`);
}

if (process.argv[1] && /e2-candidate\.ts$/.test(process.argv[1])) main();
