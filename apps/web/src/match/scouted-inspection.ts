import type { DeliveryInspection, InspectorFactors } from "@lcxxvi/simulation";

/**
 * Plan step 7, stage 7A (owner item 65 of 13 December 2026): in a three-tier career the page never receives the true
 * ratings of another club's players. The match engine and the inspector still work them out from the true ratings
 * (inside the worker); before an inspection leaves the worker, the ratings of each player the user's club does not
 * own are removed and the part is flagged, and the page shows the club's scouted range instead.
 *
 * Removed for a flagged batter: defence, timing, power, rotation, against pace and against spin. For a flagged bowler:
 * control, movement, variation and the movement after pitch and fatigue (which, with the pitch and the fatigue shown,
 * would give the bowler's movement back). For a flagged wicketkeeper: keeping. The plans, styles, fatigue, field,
 * chances and draws stay: they are not ratings.
 */
export type HiddenInspectionParts = { batter: boolean; bowler: boolean; keeper: boolean };
export type ShownInspection = DeliveryInspection & { hidden?: HiddenInspectionParts };

export function hideInspectionRatings(inspection: DeliveryInspection, hidden: (playerId: string) => boolean): ShownInspection {
  if (inspection.status !== "VERIFIED") return inspection;
  const f = inspection.factors;
  const parts: HiddenInspectionParts = { batter: hidden(f.batter.playerId), bowler: hidden(f.bowler.playerId), keeper: hidden(f.field.keeperId) };
  if (!parts.batter && !parts.bowler && !parts.keeper) return inspection;
  const batter = parts.batter
    ? { playerId: f.batter.playerId, matchupUsed: f.batter.matchupUsed, aggression: f.batter.aggression, intent: f.batter.intent }
    : f.batter;
  const bowler = parts.bowler
    ? { playerId: f.bowler.playerId, style: f.bowler.style, fatigueBp: f.bowler.fatigueBp, line: f.bowler.line, intendedLength: f.bowler.intendedLength, effort: f.bowler.effort }
    : f.bowler;
  const conditions = parts.bowler ? { seamBp: f.conditions.seamBp, turnBp: f.conditions.turnBp } : f.conditions;
  const field = parts.keeper ? { keeperId: f.field.keeperId, deep: f.field.deep, ring: f.field.ring, slips: f.field.slips } : f.field;
  const factors = { ...f, batter, bowler, conditions, field } as unknown as InspectorFactors;
  return { ...inspection, factors, hidden: parts };
}

/** What the page says in place of a removed rating when it holds no scouted range for the player. */
export const NOT_KNOWN_TO_YOUR_CLUB = "Not known to your club";

/**
 * Where the three-tier career leaves, in session storage, its scouted ratings of a launched fixture's other eleven:
 * `{ matchGameId, ratings: { [playerId]: range text } }`. Range text only, never a true rating; read by the match screen.
 */
export const TIERED_SCOUTED_KEY = "lcxxvi-tiered-scouted-ratings";
