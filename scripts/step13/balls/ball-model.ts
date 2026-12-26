/**
 * Ball choice trial (docs/pavilion/step13/BALL_CHOICE_PASS_MARKS.md): folds one ball's terms into the components the
 * research generator reads. RESEARCH ONLY; nothing in the game imports this file.
 *
 * The ball's own logic and every number of it are in packages/data/src/balls. Here its terms are added to a copy of the
 * tactics component by executed length, on top of the speed model's, and held so that speed, effort, tiredness, repetition,
 * ball and read together stay inside the limit on every outcome. No draw is added, removed or reordered.
 */
import { aimTermBp, EXECUTED_LENGTHS, heldTo, type BallCall, type BallOutcome, type BallPack } from "@lcxxvi/data/balls";
import { componentsFor } from "../../stage-c/t2004/t2004-model.js";
import type { ResearchComponents } from "../../stage-d/odi-research-generator.js";
import { BASE_T20_04, paceComponents, type PaceBall, type PaceModel } from "../pace/pace-model.js";

type Rows = Record<string, Record<string, number>>;
type Tactics = { length: { contact: Rows; runs: Rows; dismissal: Rows }; effort: { contact: Record<string, number>; runs: Record<string, number> }; accuracy?: { yorkerMiss: { FULL: number; FULL_TOSS: number }; intendedBp: number } };
/** The largest total on any outcome, in basis points, and where; for mark B10. */
export type Largest = { bp: number; where: string };

export function ballComponents(p: BallPack, call: BallCall, control: number, outcome: BallOutcome, model: PaceModel | null, ball: PaceBall, largest?: Largest): ResearchComponents {
  const present = model ? paceComponents(model, ball) : componentsFor(BASE_T20_04, ball.line, ball.intendedLength, ball.repeatedLengthBalls);
  // The line's own terms are calibrated-t20-04's and are not part of the limit, so the total is measured from here.
  const plain = componentsFor(BASE_T20_04, ball.line, ball.intendedLength, 0).tactics as unknown as Tactics;
  const tactics = JSON.parse(JSON.stringify(present.tactics)) as Tactics;
  const effort = ball.effort === "MAXIMUM" ? 1 : ball.effort === "CONSERVE" ? -1 : 0;
  for (const length of EXECUTED_LENGTHS) {
    const { terms } = outcome.byLength[length];
    for (const group of ["contact", "runs", "dismissal"] as const) for (const [key, bp] of Object.entries(terms[group])) {
      const row = tactics.length[group][length]!;
      const already = row[key]! - plain.length[group][length]![key]! + (group === "dismissal" ? 0 : effort * tactics.effort[group][key]!);
      const add = heldTo(p.boundBp, already, bp);
      row[key]! += add;
      if (largest && Math.abs(already + add) > Math.abs(largest.bp)) { largest.bp = already + add; largest.where = `${group} ${key} at ${length}`; }
    }
  }
  tactics.accuracy = { yorkerMiss: { ...p.accuracy.yorkerMiss }, intendedBp: aimTermBp(p, call, control) };
  return { ...present, tactics: tactics as unknown as NonNullable<ResearchComponents["tactics"]> };
}
