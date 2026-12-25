import type { PitchTendency } from "@lcxxvi/contracts";
import { pitchVerdict, type PitchVerdict } from "./pitch-verdict.js";

/**
 * Plan step 9, stage 9A (owner item 171; docs/pavilion/step9/STAGE9A_PITCH_DISPLAY.md): plain words about a ground's
 * pitch, the frozen wear rule and selection advice. Pure and unsaved: nothing here reaches a delivery request, a save
 * or a computer club's choice. Every number read is public world-pack data (a ground's seam and spin assistance) or
 * the live pitch the match screen already holds.
 *
 * Bands, from the 24 three-tier grounds (seam 3,592 to 7,483 bp, spin 3,602 to 7,403 bp; seam + spin 8,969 to
 * 13,517 bp). Each assistance value, in basis points with 5,000 neutral, is LOW at 4,500 or below (the pitch
 * verdict's flat line), NEUTRAL from 4,501 to 5,599, HIGH from 5,600 (the verdict's "help" line) to 6,999 and
 * VERY_HIGH from 7,000. The overall band reads seam + spin against the calibrated career model's pitch centre
 * (2 x 5,600 = 11,200, `calibrated-t20-delivery-pack.ts`): BATTING at 10,200 or below, BOWLING at 12,200 or above,
 * EVEN between. On the 24 grounds that is 8 / 5 / 6 / 5 seam grounds and 3 / 7 / 10 / 4 spin grounds per band, and
 * 5 / 13 / 6 overall.
 */
export const GROUND_REPORT_VERSION = "LC_GROUND_REPORT_V1" as const;

export type AssistanceBand = "LOW" | "NEUTRAL" | "HIGH" | "VERY_HIGH";
export type OverallBand = "BATTING" | "EVEN" | "BOWLING";
export type ReportFormat = "T20" | "ODI" | "RED_BALL";

/** The frozen wear rule (`LC_T20_CONDITIONS_V1`, the same numbers in the one-day and red-ball engines). */
export const PITCH_WEAR_RULE = { wearStep: 100, wearTurnDeltaBp: 20, wearSeamDeltaBp: -10 } as const;
/** About how many legal balls a whole match bowls, for the wear sentence only [Inference: 20, 50 and about 450 overs]. */
const LEGAL_BALLS: Record<ReportFormat, number> = { T20: 240, ODI: 600, RED_BALL: 2700 };

export function assistanceBand(bp: number): AssistanceBand {
  if (bp <= 4500) return "LOW";
  if (bp < 5600) return "NEUTRAL";
  if (bp < 7000) return "HIGH";
  return "VERY_HIGH";
}

export function overallBand(seamBp: number, turnBp: number): OverallBand {
  const sum = seamBp + turnBp;
  if (sum <= 10200) return "BATTING";
  if (sum >= 12200) return "BOWLING";
  return "EVEN";
}

const BAND_WORDS: Record<AssistanceBand, string> = { LOW: "little help", NEUTRAL: "about the usual help", HIGH: "strong help", VERY_HIGH: "very strong help" };
const OVERALL_WORDS: Record<OverallBand, string> = {
  BATTING: "Overall a batter's ground: the ball beats the bat a little less often and boundaries come a little more easily.",
  EVEN: "Overall close to the middle of the range: neither batters nor bowlers get much extra.",
  BOWLING: "Overall a bowler's ground: the ball beats the bat a little more often and boundaries are a little harder to find.",
};

/** One decimal on a 0 to 100 scale (wear moves the pitch by 0.1 and 0.2 at a time). */
export function pitchScore(bp: number): string {
  return (Math.round(bp / 10) / 10).toFixed(1);
}

export type GroundCharacter = PitchVerdict & {
  version: typeof GROUND_REPORT_VERSION;
  seamBand: AssistanceBand;
  spinBand: AssistanceBand;
  overall: OverallBand;
  /** "Strong help for seam, very strong help for spin." */
  words: string;
  /** "Seam 61.8 and spin 70.6 out of 100, where 50 is neutral." Shown only when the reader asks for the numbers. */
  numbers: string;
  overallText: string;
};

export function groundCharacter(seamBp: number, turnBp: number): GroundCharacter {
  const seamBand = assistanceBand(seamBp);
  const spinBand = assistanceBand(turnBp);
  const overall = overallBand(seamBp, turnBp);
  return {
    version: GROUND_REPORT_VERSION, ...pitchVerdict(seamBp, turnBp), seamBand, spinBand, overall,
    words: `${BAND_WORDS[seamBand].charAt(0).toUpperCase()}${BAND_WORDS[seamBand].slice(1)} for seam, ${BAND_WORDS[spinBand]} for spin.`,
    numbers: `Seam ${pitchScore(seamBp)} and spin ${pitchScore(turnBp)} out of 100, where 50 is neutral and a higher number helps the bowler more.`,
    overallText: OVERALL_WORDS[overall],
  };
}

/** The frozen wear rule in words, with what it adds up to over a whole match of the format. */
export function wearExplanation(format: ReportFormat): string {
  const steps = Math.floor(LEGAL_BALLS[format] / PITCH_WEAR_RULE.wearStep);
  const spin = pitchScore(steps * PITCH_WEAR_RULE.wearTurnDeltaBp);
  const seam = pitchScore(-steps * PITCH_WEAR_RULE.wearSeamDeltaBp);
  const rule = `Every ${PITCH_WEAR_RULE.wearStep} legal balls the pitch wears: spin help rises by ${pitchScore(PITCH_WEAR_RULE.wearTurnDeltaBp)} and seam help falls by ${pitchScore(-PITCH_WEAR_RULE.wearSeamDeltaBp)}. Each match starts from the ground's own numbers.`;
  const whole = format === "T20"
    ? `A T20 bowls about ${LEGAL_BALLS.T20} legal balls, so by the end spin help is up about ${spin} and seam help down about ${seam}: too small to plan around.`
    : format === "ODI"
      ? `A one-day match bowls about ${LEGAL_BALLS.ODI} legal balls, so by the end spin help is up about ${spin} and seam help down about ${seam}: a small late lift for spinners.`
      : `A five-day match can bowl about ${LEGAL_BALLS.RED_BALL} legal balls, so by the last day spin help can be up about ${spin} and seam help down about ${seam}: spinners matter more late on.`;
  return `${rule} ${whole}`;
}

export type GroundReport = GroundCharacter & { wear: string };

/** A pitch report for a fixture: the ground's character and the wear rule for the format. */
export function groundReport(seamBp: number, turnBp: number, format: ReportFormat): GroundReport {
  return { ...groundCharacter(seamBp, turnBp), wear: wearExplanation(format) };
}

export type LivePitchInput = {
  format: ReportFormat;
  /** The ground's starting numbers. */
  startSeamBp: number;
  startTurnBp: number;
  /** The live pitch the engine holds now. */
  seamBp: number;
  turnBp: number;
  wearPoints: number;
};

export type LivePitchReport = { tendency: PitchTendency; wearPoints: number; nextChangeAt: number; headline: string; lines: string[] };

/** The match screen's live pitch: where wear has taken it, and when it next changes. Display only. */
export function livePitchReport(input: LivePitchInput): LivePitchReport {
  const step = PITCH_WEAR_RULE.wearStep;
  const nextChangeAt = (Math.floor(input.wearPoints / step) + 1) * step;
  const steps = Math.floor(input.wearPoints / step);
  const verdict = pitchVerdict(input.seamBp, input.turnBp);
  const lines = [
    verdict.detail,
    `${input.wearPoints} legal ${input.wearPoints === 1 ? "ball" : "balls"} bowled on it so far. ${steps === 0 ? `It has not changed yet: the first change comes after ${nextChangeAt} balls.` : `It has changed ${steps === 1 ? "once" : `${steps} times`} with wear, and changes next after ${nextChangeAt} balls.`}`,
    `The numbers: seam help ${pitchScore(input.seamBp)} out of 100 (started at ${pitchScore(input.startSeamBp)}), spin help ${pitchScore(input.turnBp)} (started at ${pitchScore(input.startTurnBp)}). 50 is neutral.`,
    wearExplanation(input.format),
  ];
  return { tendency: verdict.tendency, headline: verdict.headline, wearPoints: input.wearPoints, nextChangeAt, lines };
}

export type BowlingType = "PACE" | "SPIN";

/** Pace or spin, as the engine reads a bowling style (`generator.ts`: FAST and MEDIUM are pace); null does not bowl. */
export function bowlingTypeOf(style: string | null | undefined): BowlingType | null {
  if (!style) return null;
  return style === "FAST" || style === "MEDIUM" ? "PACE" : "SPIN";
}

export type PitchSelectionAdviceInput = {
  seamBp: number;
  turnBp: number;
  /** Bowlers in the picked XI and in the squad available for the fixture. */
  picked: { pace: number; spin: number };
  available: { pace: number; spin: number };
};

export type PitchSelectionAdvice = { version: typeof GROUND_REPORT_VERSION; tendency: PitchTendency; lines: string[] };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Stage 9A (C1): words for the user's selection, from the pitch verdict and the bowling styles of the user's own squad.
 * Advice only: the suggested XI, the computer clubs and every result are unchanged.
 */
export function pitchSelectionAdvice(input: PitchSelectionAdviceInput): PitchSelectionAdvice {
  const { picked, available } = input;
  const verdict = pitchVerdict(input.seamBp, input.turnBp);
  const lines: string[] = [];
  const have = `Your XI has ${plural(picked.pace, "pace bowler", "pace bowlers")} and ${plural(picked.spin, "spinner", "spinners")}.`;
  const morePace = available.pace > picked.pace;
  const moreSpin = available.spin > picked.spin;
  switch (verdict.tendency) {
    case "SPIN_FRIENDLY":
      lines.push(`${verdict.headline}: spinners get extra turn here.`, have);
      if (available.spin === 0) lines.push("No spinner is available, so your pace bowlers will have to do the work.");
      else if (picked.spin < 2 && moreSpin) lines.push("Consider a second spinner.");
      else if (picked.spin >= 2) lines.push("That suits this pitch.");
      break;
    case "SEAM_FRIENDLY":
      lines.push(`${verdict.headline}: pace bowlers get extra movement here.`, have);
      if (picked.pace < 4 && morePace) lines.push("Consider another pace bowler.");
      else if (picked.pace >= 4) lines.push("That suits this pitch.");
      else lines.push("No other pace bowler is available.");
      break;
    case "LIVE_BOTH":
      lines.push(`${verdict.headline}: both pace and spin get help here.`, have);
      if (picked.spin === 0 && moreSpin) lines.push("Consider a spinner as well as your pace bowlers.");
      else if (picked.pace < 3 && morePace) lines.push("Consider another pace bowler.");
      else lines.push("A mixed attack uses both kinds of help.");
      break;
    case "FLAT":
      lines.push(`${verdict.headline}: little help for any bowler.`, have, "Batting depth may count for more than the type of bowler.");
      break;
    case "BALANCED":
      lines.push(`${verdict.headline}: no strong lean to pace or spin.`, have, "Pick your best bowlers of either kind.");
      break;
  }
  lines.push("Advice only: your picked XI is yours to choose, and computer clubs do not pick by the pitch.");
  return { version: GROUND_REPORT_VERSION, tendency: verdict.tendency, lines };
}
