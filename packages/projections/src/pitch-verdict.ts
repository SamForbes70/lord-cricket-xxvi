import type { PitchTendency } from "@lcxxvi/contracts";
import { classifyPitchTendency, PITCH_HEADLINE } from "./tactical-briefing.js";

/**
 * A plain-words pitch verdict for the pitch inspection (E5). Pure and unsaved: it reads the ground's seam and spin
 * assistance (basis points, 5000 is neutral) through the same thresholds as the tactical briefing, and says only what
 * the model uses those values for: how much the ball moves for pace and spin bowlers.
 */
export type PitchVerdict = { tendency: PitchTendency; headline: string; detail: string };

const VERDICT: Record<PitchTendency, Pick<PitchVerdict, "detail">> = {
  LIVE_BOTH: { detail: "Both pace and spin bowlers get more help than usual." },
  SEAM_FRIENDLY: { detail: "Pace bowlers get extra movement; spin starts close to normal." },
  SPIN_FRIENDLY: { detail: "Spinners get turn, and more as the pitch wears." },
  FLAT: { detail: "Little help for pace or spin bowlers." },
  BALANCED: { detail: "No strong help for pace or spin bowlers." },
};

export function pitchVerdict(seamBp: number, turnBp: number): PitchVerdict {
  const tendency = classifyPitchTendency(seamBp, turnBp);
  return { tendency, headline: PITCH_HEADLINE[tendency], ...VERDICT[tendency] };
}
