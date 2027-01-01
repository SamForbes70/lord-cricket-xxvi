import {
  MATCH_MOMENT_IDS, MATCH_MOMENT_VERSION, MOMENT_CONSEQUENCES_VERSION, MOMENT_DRAW_V2_VERSION,
  type MatchMomentId, type MatchMomentSetup, type MomentConsequence, type MomentExemption,
} from "@lcxxvi/contracts";
import { careerChoice, careerOrderOf, careerPlace, planMoment, singleMomentFor, streakerBall, type MomentFormat, type MomentMatch, type MomentPlan } from "./draw-v1.js";

/**
 * LC_UNUSUAL_MOMENT_DRAW_V2 (ADR 052): the same matches, overs and places as V1, with three differences. A moment has a
 * consequence. A wombat and a kangaroo stand where the hedgehog and the squirrel stood. And nothing is remembered in a browser:
 * the answer is worked out from the match's own identity alone, so a set-up can be checked and an import cannot change it.
 */
const V1_NAMES = ["bees", "toast", "hedgehog", "dog", "sprinklers", "lights", "balloon", "squirrel", "tent", "car", "proposal"] as const;
type V1Name = (typeof V1_NAMES)[number];
const renamed = (id: V1Name): MatchMomentId => MATCH_MOMENT_IDS[V1_NAMES.indexOf(id)]!;

/** The figures. Changing one is a new version of the table. The marks they were measured against are in docs/pavilion/step13/T20_MOMENTS_MEASUREMENT.md and MOMENT_CONSEQUENCES_ODI.md. */
export const MOMENT_REST_BP = 1000, MOMENT_DAMP_OVERS = 3, MOMENT_DAMP_BP = 1500, MOMENT_SCUFF_BP = 500;
const consequence = (kind: MomentConsequence["kind"], more: Partial<MomentConsequence> = {}): MomentConsequence =>
  ({ kind, restBp: 0, dampOvers: 0, dampBp: 0, oversLost: 0, scuffBp: 0, minutesLost: 0, ...more });
const DAMP = { dampOvers: MOMENT_DAMP_OVERS, dampBp: MOMENT_DAMP_BP };
/**
 * LC_MOMENT_CONSEQUENCES_V2: what each moment does in each kind of match (owner decision, 28 December 2026). V1 took three overs
 * from a one-day match and missed its mark. Nothing else differs: docs/pavilion/step13/MOMENT_CONSEQUENCES_ODI.md, section 5.
 */
export function consequenceOf(id: MatchMomentId, format: MomentFormat): MomentConsequence {
  const long = format === "RED_BALL";
  switch (id) {
    case "bees": case "balloon": return long ? consequence("TIME_LOST", { minutesLost: 20 }) : consequence("REST", { restBp: MOMENT_REST_BP });
    case "tent": return long ? consequence("TIME_LOST", { minutesLost: 5 }) : consequence("REST", { restBp: MOMENT_REST_BP });
    case "toast": return long ? consequence("TIME_LOST", { minutesLost: 30 }) : consequence("OVERS_LOST", { oversLost: 1 });
    case "lights": if (long) throw new Error("MOMENT_NOT_IN_FORMAT"); return consequence("OVERS_LOST", { oversLost: 1 });
    case "dog": return consequence("DAMP_BALL", DAMP);
    case "sprinklers": return consequence("DAMP_BALL", { ...DAMP, minutesLost: long ? 11 : 0 });
    case "car": return consequence("SCUFFED_PITCH", { scuffBp: MOMENT_SCUFF_BP, minutesLost: long ? 10 : 0 });
    case "wombat": case "kangaroo": case "proposal": return consequence("NONE");
  }
}
const entry = (exempt: MomentExemption | null, plan: MomentPlan<V1Name> | null, format: MomentFormat): MatchMomentSetup => {
  const id = plan && renamed(plan.id);
  return { version: MATCH_MOMENT_VERSION, draw: MOMENT_DRAW_V2_VERSION, consequences: MOMENT_CONSEQUENCES_VERSION, exempt,
    planned: id && !exempt ? { id, innings: plan.innings, over: plan.over, consequence: consequenceOf(id, format) } : null };
};
/** The set-up entry of an exhibition or a tournament match. The same names always give the same entry, so the set-up's validator works it out again and refuses any other. */
export const singleMatchMoment = (match: MomentMatch, exempt: MomentExemption | null = null): MatchMomentSetup => entry(exempt, singleMomentFor(V1_NAMES, match), match.format);

/**
 * The set-up entry of a career's match (ADR 054), and what the career must remember for its next one. `n` is the club's own match
 * since the career began, counted from 1, and `owedBlock` is what the match before it gave back. A block of 23 has one moment. It is
 * in the block's planned match or, when the runner is due there, in the first after it in the same block without the runner. V1
 * needed a note in the browser for that. Nothing here needs a match the career has not reached, so a block can run over two seasons.
 */
export function careerMatchMoment(input: Readonly<{ careerId: string; n: number; matchId: string; format: MomentFormat; owedBlock: number | null; exempt?: MomentExemption | null }>): Readonly<{ setup: MatchMomentSetup; owedBlock: number | null }> {
  const { careerId, n, matchId, format } = input, { block, place, slot } = careerPlace(careerId, n);
  const due = place === slot || (place > slot && input.owedBlock === block), here = due && streakerBall(matchId) === null;
  const id = here ? careerChoice(careerOrderOf(V1_NAMES, careerId), block, format) : null;
  return { setup: entry(input.exempt ?? null, id && planMoment(id, format, `${careerId}|${matchId}`), format), owedBlock: due && !here ? block : null };
}
