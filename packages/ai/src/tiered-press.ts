/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md section 6; owner item 173, Q6):
 * `LC_TIERED_PRESS_OFFICER_V1`, the answer rule of the computer clubs' press conferences and of the managed club's
 * assistant. Pure and deterministic. It reads only the public-observation view below: the question, the round, the tier,
 * the club's place in the table after the match, its recent tier results and a seeded number from 0 to 99. The view has
 * no player id, rating, morale, trait or bond, not even the club's own; the player a question names is chosen by the
 * simulation's topic step from the public scorecards and never reaches this rule.
 */
export const TIERED_PRESS_OFFICER_V1_ID = "LC_TIERED_PRESS_OFFICER_V1" as const;

export type TieredPressOfficerTopic = "WIN" | "LOSS" | "TARGET" | "CAPTAIN" | "SLUMP" | "FORM" | "STAR" | "MISFIRE";
export type TieredPressOfficerAnswer = "A" | "B" | "C";

/** Explicit allow-list (design section 6). Public facts only. */
export interface TieredPressPublicViewV1 {
  readonly topic: TieredPressOfficerTopic;
  /** The round of the tier match the conference follows, 1 to 14. */
  readonly roundNumber: number;
  readonly tierNumber: 1 | 2 | 3;
  /** The club's place in its tier table after the day's matches, 1 to 8. */
  readonly clubPlace: number;
  /** The club's last tier results this season, oldest first, this match included (at most 5). */
  readonly lastResults: readonly ("W" | "L" | "N")[];
  readonly matchResult: "W" | "L" | "N";
  /** TARGET only: whether the club is in the named target's places after the match; null for other topics. */
  readonly inTargetPlaces: boolean | null;
  /** The seeded answer draw, 0 to 99 (`LC_TIERED_PRESS_V1`, "ANSWER"). */
  readonly draw: number;
}

/** Tier losses in a row at the end of `lastResults`. */
function lossRun(results: readonly ("W" | "L" | "N")[]): number {
  let n = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === "L"; i -= 1) n += 1;
  return n;
}

/** The rule of design section 6. A computer club never promises a place (SLUMP is never answered A). */
export function adviseTieredPressV1(view: TieredPressPublicViewV1): TieredPressOfficerAnswer {
  switch (view.topic) {
    case "TARGET": return view.roundNumber === 1 ? "B" : view.inTargetPlaces === true ? "A" : "B";
    case "CAPTAIN": return "A";
    case "SLUMP": return view.draw < 60 ? "C" : "B";
    case "FORM": return view.draw < 50 ? "A" : "B";
    case "STAR": return view.draw < 60 ? "A" : "B";
    case "WIN": return view.draw < 50 ? "A" : "C";
    case "LOSS": return lossRun(view.lastResults) >= 3 && view.draw < 50 ? "B" : view.draw < 60 ? "A" : "C";
    case "MISFIRE": return view.draw < 50 ? "A" : "C";
  }
}
