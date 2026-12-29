import {
  MATCH_MOMENT_IDS, MATCH_MOMENT_VERSION, MOMENT_CONSEQUENCES_VERSION, MOMENT_DRAW_V2_VERSION,
  type MatchMomentId, type MatchMomentSetup, type MomentConsequence, type MomentExemption,
} from "@lcxxvi/contracts";
import { careerChoice, careerOrderOf, careerPlace, planMoment, singleMomentFor, streakerBall, UNUSUAL_ONE_IN, type MomentFormat, type MomentMatch, type MomentPlan } from "./draw-v1.js";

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
 * The set-up entry of a career's match, for the world state that will hold it (nothing calls it yet). `matchIdOf` names the
 * club's own matches by their number since the career began. The block's moment is in its planned match, or in the first after
 * it in the same block without the runner. V1 needed a note in the browser for that; the career's own fixtures say it here.
 */
export function careerMatchMoment(input: { saveId: string; n: number; format: MomentFormat; matchIdOf: (n: number) => string; exempt?: MomentExemption | null }): MatchMomentSetup {
  const { saveId, n, format, matchIdOf } = input, { block, slot } = careerPlace(saveId, n);
  let due: number | null = null;
  for (let place = slot; place < UNUSUAL_ONE_IN && due === null; place += 1) { const at = block * UNUSUAL_ONE_IN + place + 1; if (streakerBall(matchIdOf(at)) === null) due = at; }
  const id = due === n ? careerChoice(careerOrderOf(V1_NAMES, saveId), block, format) : null;
  return entry(input.exempt ?? null, id && planMoment(id, format, `${saveId}|${matchIdOf(n)}`), format);
}
