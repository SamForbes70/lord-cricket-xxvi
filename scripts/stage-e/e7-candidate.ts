/**
 * Stage E research slice E7 (the seventh registered red-ball round, a model step on late-innings wickets aimed at
 * draws): build a `calibrated-red-ball-04` candidate pack file and print its SHA-256. Registered in
 * docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md, Part A, before any E7 candidate was run.
 *
 * RESEARCH ONLY. The output is research data read by e1-red-game.ts through the D1 research generator; it is not a
 * TypeScript pack, it is not registered, and no game path can reach it. It is E5's chosen candidate f7
 * (`calibrated-red-ball-03`, docs/pavilion/stage-e/fit-e5/g1-params.json) unchanged, plus two wicket terms on the
 * late overs of an innings (overs 81 on, the harness's RED_LATE sub-phase), in E5's form (log-odds bp added to the
 * bowled and the lbw intercepts after a miss or pad, and the catch chance of a covered aerial shot or edge moved by
 * E5's tied amount, `catchDeltaBp`, of the innings' whole late wicket term):
 *  - `late.wicket` (L): overs 81 on of innings 1, 3 and 4. Innings 2 is left out: its late rate already matches real
 *    train (E6's V5-on-f7 records, 1.147 against 1.142 wickets per 10 overs);
 *  - `late.wicketI4` (L4): overs 81 on of innings 4 only, on top of L (the fourth-innings term).
 * In innings 1 and 4 the late value adds to f7's own innings term (innings 1: -1,200; innings 4: +1,400), so the late
 * wicket term of innings 1 is -1,200 + L, of innings 3 is L, and of innings 4 is +1,400 + L + L4; the catch chance is
 * f7's late catch value plus `catchDeltaBp` of that whole term. Run scoring, early and middle overs, innings 2, run
 * outs, stumpings, legality, byes and the team spread are not touched. The values reach the generator through the
 * harness's innings-keyed sub-phase keys (`RED_LATE_I<n>`, scripts/stage-e/e1-red-game.ts, unchanged). A key
 * RED_LATE_I3 is written only when L is not 0, so with both terms 0 the components are f7's exactly (same SHA-256)
 * and the candidate plays f7's match delivery for delivery (unit test).
 *
 *   node --import tsx scripts/stage-e/e7-candidate.ts <params.json> <out-pack.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import type { ResearchComponents } from "../stage-d/odi-research-generator.js";
import { buildE5Candidate, catchDeltaBp, type E5Params } from "./e5-candidate.js";

export const E7_CANDIDATE_MODEL_ID = "calibrated-red-ball-04";
/** The model the late terms are added to: E5's chosen candidate f7 (`calibrated-red-ball-03`), unchanged. */
export const E7_BASE_PARAMS = "docs/pavilion/stage-e/fit-e5/g1-params.json" as const;
export const E7_BASE_PACK = "docs/pavilion/stage-e/fit-e5/g1-pack.json" as const;
export const F7_COMPONENTS_SHA256 = "7bff87804e0a4e30f981f3abc49ee5ed08f173a45b7e016bb1ae2f930bc5fc3f" as const;
export type LateTerms = { wicket: number; wicketI4: number };
export type E7Params = E5Params & { late: LateTerms };

/** h0 (Part A, A3): f7 unchanged with both late terms 0. */
export function h0Params(f7: E5Params): E7Params {
  const { note: _note, ...rest } = f7;
  void _note;
  return { ...JSON.parse(JSON.stringify(rest)), candidate: "h0", late: { wicket: 0, wicketI4: 0 } };
}

/** The whole late-overs wicket term of innings n (1 to 4) under `params` (f7's innings term plus the late terms). */
export function lateWicketTerm(params: E7Params, innings: 1 | 2 | 3 | 4): number {
  const { wicket: L, wicketI4: L4 } = params.late;
  if (innings === 1) return params.innings.I1.wicket + L;
  if (innings === 2) return 0;
  if (innings === 3) return L;
  return params.innings.I4.wicket + L + L4;
}

export function buildE7Candidate(params: E7Params): { modelId: string; candidate: string; components: ResearchComponents } {
  const { late, ...e5 } = params;
  const built = buildE5Candidate(e5 as E5Params);
  const delivery = built.components.delivery as unknown as Record<string, Record<string, Record<string, number>>>;
  const lateValues = (term: number) => ({
    catch: { AERIAL: params.catchPhase.LATE + catchDeltaBp(term), EDGE: params.catchPhase.LATE + catchDeltaBp(term) },
    dismissal: { BOWLED: params.dismissalBowled.LATE + term, LBW: params.dismissalLbw.LATE + term },
  });
  for (const n of [1, 3, 4] as const) {
    if (n === 3 && late.wicket === 0) continue;
    const v = lateValues(lateWicketTerm(params, n));
    delivery.catchOpportunityPhaseBp![`RED_LATE_I${n}`] = v.catch;
    delivery.dismissalPhaseBp![`RED_LATE_I${n}`] = v.dismissal;
  }
  return { modelId: E7_CANDIDATE_MODEL_ID, candidate: params.candidate, components: built.components };
}

export function componentsSha256(components: ResearchComponents): string {
  return createHash("sha256").update(canonicalJson(components)).digest("hex");
}

export function writeE7Candidate(params: E7Params, out: string): string {
  const built = buildE7Candidate(params);
  const sha = componentsSha256(built.components);
  writeFileSync(out, JSON.stringify({
    ...built,
    status: "RESEARCH_ONLY",
    gameplayIntegrationPermitted: false,
    registered: false,
    basis: "E5's calibrated-red-ball-03 (f7) unchanged plus late-overs wicket terms (overs 81 on of innings 1, 3 and 4, and an extra fourth-innings term); see docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md",
    source: { dataset: "Cricsheet tests_json.zip", licence: "ODC-By-1.0", reference: "men's Tests between two full members from 2009-11-24", fitPeriod: "2009-11-24 to 2020-12-31" },
    attribution: "Derived from Cricsheet data (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).",
    params,
    componentsSha256: sha,
  }, null, 1) + "\n");
  return sha;
}

function main() {
  const [paramsPath, out] = process.argv.slice(2);
  if (!paramsPath || !out) throw new Error("usage: e7-candidate.ts <params.json> <out-pack.json>");
  const params = JSON.parse(readFileSync(paramsPath, "utf8")) as E7Params;
  console.log(`${out}: ${params.candidate} components SHA-256 ${writeE7Candidate(params, out)}`);
}

if (process.argv[1] && /e7-candidate\.ts$/.test(process.argv[1])) main();
