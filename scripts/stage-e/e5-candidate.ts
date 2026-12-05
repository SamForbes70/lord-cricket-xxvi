/**
 * Stage E research slice E5 (the fifth registered red-ball round, a model refit): build a `calibrated-red-ball-03`
 * candidate pack file and print its SHA-256. Registered in docs/pavilion/stage-e/E5_RED_BALL_ROUND_5.md, Part A, before
 * any E5 candidate was run.
 *
 * RESEARCH ONLY. The output is research data read by e1-red-game.ts through the D1 research generator; it is not a
 * TypeScript pack, it is not registered, and no game path can reach it. It is E2's chosen candidate f6
 * (`calibrated-red-ball-02`, docs/pavilion/stage-e/fit-e2/f6-params.json) unchanged, plus four innings terms:
 *  - `wicket` (innings 1 and innings 4, bp): in that innings, in every sub-phase, added to the bowled and the lbw
 *    intercepts (a log-odds term), and the catch chance of a covered aerial shot or edge is raised by
 *    round(2,400 x (exp(wicket / 10,000) - 1)) bp (E2's base catch opportunity, 2,400 bp), so that every main way of
 *    getting out moves by about the same factor;
 *  - `scoring` (innings 1 and innings 4, bp): in that innings, in every sub-phase, added to the "1", "2", "3" and "4"
 *    run categories of a ground shot (the scoring outcomes against a dot).
 * Innings 2 and 3 keep f6's values. The innings values reach the generator through the harness's innings-keyed
 * sub-phase keys (`<sub-phase>_I<n>`, scripts/stage-e/e1-red-game.ts); with every innings term 0 the candidate plays
 * f6's match exactly (unit test).
 *
 *   node --import tsx scripts/stage-e/e5-candidate.ts <params.json> <out-pack.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import type { ResearchComponents } from "../stage-d/odi-research-generator.js";
import { buildE2Candidate, type E2Params } from "./e2-candidate.js";

export const E5_CANDIDATE_MODEL_ID = "calibrated-red-ball-03";
/** The innings that get their own terms (batting order, 1 to 4). */
export const E5_INNINGS = ["I1", "I4"] as const;
export type E5Innings = (typeof E5_INNINGS)[number];
export type InningsTerms = { wicket: number; scoring: number };
export type E5Params = E2Params & { innings: Record<E5Innings, InningsTerms> };
/** E2's base catch opportunity (scripts/stage-e/e2-fit.ts), used to tie the catch chance to the wicket term. */
export const E5_BASE_OPPORTUNITY_BP = 2400;
const SUBS = { EARLY: "RED_EARLY", MIDDLE: "RED_MIDDLE", LATE: "RED_LATE" } as const;

/** The catch-chance change (bp) that goes with a wicket term (see the file comment). */
export function catchDeltaBp(wicket: number): number {
  return Math.round(E5_BASE_OPPORTUNITY_BP * (Math.exp(wicket / 10000) - 1));
}

/** g0 (Part A, A5): f6 unchanged with every innings term 0. */
export function g0Params(f6: E2Params): E5Params {
  const { note: _note, ...rest } = f6;
  void _note;
  return { ...JSON.parse(JSON.stringify(rest)), candidate: "g0", innings: { I1: { wicket: 0, scoring: 0 }, I4: { wicket: 0, scoring: 0 } } };
}

export function buildE5Candidate(params: E5Params): { modelId: string; candidate: string; components: ResearchComponents } {
  const { innings, ...e2 } = params;
  const built = buildE2Candidate(e2 as E2Params);
  const delivery = built.components.delivery as unknown as Record<string, Record<string, unknown>>;
  for (const inn of E5_INNINGS) {
    const t = innings[inn];
    const n = inn.slice(1);
    for (const phase of ["EARLY", "MIDDLE", "LATE"] as const) {
      const key = `${SUBS[phase]}_I${n}`;
      const catchBp = params.catchPhase[phase] + catchDeltaBp(t.wicket);
      delivery.catchOpportunityPhaseBp![key] = { AERIAL: catchBp, EDGE: catchBp };
      delivery.dismissalPhaseBp![key] = { BOWLED: params.dismissalBowled[phase] + t.wicket, LBW: params.dismissalLbw[phase] + t.wicket };
      delivery.runsPhaseBp![key] = { GROUND: {
        "1": params.runsGround1[phase] + t.scoring, "2": params.runsGround23[phase] + t.scoring,
        "3": params.runsGround23[phase] + t.scoring, "4": params.runsGround4[phase] + t.scoring,
      } };
    }
  }
  return { modelId: E5_CANDIDATE_MODEL_ID, candidate: params.candidate, components: built.components };
}

export function writeE5Candidate(params: E5Params, out: string): string {
  const built = buildE5Candidate(params);
  const componentsSha256 = createHash("sha256").update(canonicalJson(built.components)).digest("hex");
  writeFileSync(out, JSON.stringify({
    ...built,
    status: "RESEARCH_ONLY",
    gameplayIntegrationPermitted: false,
    registered: false,
    basis: "E2's calibrated-red-ball-02 (f6) unchanged plus innings-1 and innings-4 wicket and scoring terms; see docs/pavilion/stage-e/E5_RED_BALL_ROUND_5.md",
    source: { dataset: "Cricsheet tests_json.zip", licence: "ODC-By-1.0", reference: "men's Tests between two full members from 2009-11-24", fitPeriod: "2009-11-24 to 2020-12-31" },
    attribution: "Derived from Cricsheet data (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).",
    params,
    componentsSha256,
  }, null, 1) + "\n");
  return componentsSha256;
}

function main() {
  const [paramsPath, out] = process.argv.slice(2);
  if (!paramsPath || !out) throw new Error("usage: e5-candidate.ts <params.json> <out-pack.json>");
  const params = JSON.parse(readFileSync(paramsPath, "utf8")) as E5Params;
  console.log(`${out}: ${params.candidate} components SHA-256 ${writeE5Candidate(params, out)}`);
}

if (process.argv[1] && /e5-candidate\.ts$/.test(process.argv[1])) main();
