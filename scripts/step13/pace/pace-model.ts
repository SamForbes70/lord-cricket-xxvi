/**
 * Bowling speed and stamina trial (phase 2a; docs/pavilion/step13/PACE_TRIAL.md): the candidate T20 model
 * `calibrated-t20-05-c1`.
 *
 * RESEARCH ONLY. Nothing in the game imports this file. The engine, generator, draw registry, random stream, model
 * registry, probability packs, conditions policy and every saved format are unchanged, and the candidate is not
 * registered, so no game path can name it.
 *
 * The candidate is `calibrated-t20-04` (its research form, which the release test shows is the same ball for ball) plus:
 *  - stamina: what a ball costs by its speed and the bowler's stamina rating, and what rest gives back. It takes the
 *    place of LC_T20_CONDITIONS_V1's fatigue: the generator's existing tiredness terms read 10,000 less stamina;
 *  - speed on the batter: additive basis-point terms (feature 10,000) folded into a copy of the tactics component's
 *    contact and run rows, which the generator already applies by executed length. The ball's speed depends on the
 *    length bowled, so each row gets the terms of the speed the ball would have at that length. Every term goes through the
 *    integer probability service on existing categories. No draw is added, removed or reordered.
 *
 * DESIGN CHOICES, NOT FITTED: the project has no recorded ball speeds. Pure and deterministic; integers throughout.
 */
import { ballSpeed, type BowlingEffortLevel, type BowlingSpeedRange, type ExecutedLength } from "@lcxxvi/data/bowling-speed";
import { speedTerms, tiredTerm, type PaceModel } from "@lcxxvi/data/t20-05";
import { componentsFor, candidate, type Candidate } from "../../stage-c/t2004/t2004-model.js";
import type { ResearchComponents } from "../../stage-d/odi-research-generator.js";

export const PACE_CANDIDATE_ID = "calibrated-t20-05-c1" as const;
/** The trial's conditions, beside `LC_T20_CONDITIONS_V1`, which is unchanged. */
export const PACE_CONDITIONS_ID = "LC_T20_CONDITIONS_V2_TRIAL" as const;

/** `calibrated-t20-04` as the research harness plays it (round 4's final candidate; tests/unit/calibrated-t20-04-release.test.ts). */
export const BASE_T20_04: Candidate = candidate({
  field: "02", predictabilityK: 1400, predictabilityScope: "spell", predictabilityCap: 5, offS: 3000, offB: 2000, offRunBp: 1500, legTerms: true, refit: {},
});

/** The stamina and speed functions and values are shared with the match engine (packages/data/src/t20-05/pace.ts). */
export * from "@lcxxvi/data/t20-05";

const EXECUTED: readonly ExecutedLength[] = ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS"];
export type PaceBall = Readonly<{
  range: BowlingSpeedRange; staminaBp: number; matchId: string; attemptOrdinal: number; bowlerId: string;
  effort: BowlingEffortLevel; vsPaceRating: number;
  line: "OFF" | "STUMPS" | "LEG"; intendedLength: "YORKER" | "FULL" | "GOOD" | "SHORT"; repeatedLengthBalls: number;
  /** Ball choice trial only: a slower or quicker ball, in tenths of a km/h. Absent: no change. */
  speedShift?: number;
}>;
export const speedAt = (b: PaceBall, executedLength: ExecutedLength | null): number =>
  ballSpeed({ range: b.range, effort: b.effort, executedLength, matchId: b.matchId, attemptOrdinal: b.attemptOrdinal, bowlerId: b.bowlerId, staminaBp: b.staminaBp }) + (b.speedShift ?? 0);

type Mutable = { length: { contact: Record<string, Record<string, number>>; runs: Record<string, Record<string, number>> }; effort: { contact: Record<string, number>; runs: Record<string, number> } };
const cache = new Map<string, ResearchComponents>();
/** The components one ball is generated with. The registered packs are frozen and never changed: only copies are edited. */
export function paceComponents(m: PaceModel, b: PaceBall): ResearchComponents {
  const base = componentsFor(BASE_T20_04, b.line, b.intendedLength, b.repeatedLengthBalls);
  const pace = b.range.speedClass !== "SPIN";
  const terms = EXECUTED.map((length) => (pace ? speedTerms(m, speedAt(b, length), b.vsPaceRating, b.effort) : { missEdgeBp: 0, fourBp: 0 }));
  const tired = tiredTerm(m, b.staminaBp);
  const effort = pace && b.effort !== "NORMAL" && (m.effort.missEdgeBp !== 0 || m.effort.boundaryBp !== 0);
  if (!effort && tired === 0 && terms.every((t) => t.missEdgeBp === 0 && t.fourBp === 0)) return base;
  const n = Math.min(b.repeatedLengthBalls, 5);
  const key = JSON.stringify([b.line, b.intendedLength, n, effort, m.effort, tired, terms.map((t) => [t.missEdgeBp, t.fourBp])]);
  const hit = cache.get(key);
  if (hit) return hit;
  const tactics = JSON.parse(JSON.stringify(base.tactics)) as Mutable;
  EXECUTED.forEach((length, i) => {
    const contact = tactics.length.contact[length]!, runs = tactics.length.runs[length]!, t = terms[i]!;
    contact.MISS! += t.missEdgeBp + tired; contact.EDGE! += t.missEdgeBp + tired; runs["4"]! += t.fourBp;
  });
  if (effort) {
    tactics.effort.contact.MISS! += m.effort.missEdgeBp; tactics.effort.contact.EDGE! += m.effort.missEdgeBp;
    tactics.effort.runs["4"]! += m.effort.boundaryBp; tactics.effort.runs["6"]! += m.effort.boundaryBp;
  }
  const out = { ...base, tactics: tactics as unknown as NonNullable<ResearchComponents["tactics"]> };
  if (cache.size > 20000) cache.clear();
  cache.set(key, out);
  return out;
}
