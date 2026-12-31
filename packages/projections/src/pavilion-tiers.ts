/**
 * The Pavilion Rating in a three-tier career (owner item 294, phase 2): each tier and the internationals have their own
 * average player, and `factors` say what a good day there would be worth in tier 1. Measured, not guessed, and frozen
 * with this version: docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md. Measured on `calibrated-t20-03`; a career on
 * another model needs its own numbers under a new version.
 */
import { PAVILION_NEEDED, type PavilionDiscipline, type PavilionLevel } from "./pavilion-rating.js";

export const PAVILION_TIER_FACTORS_VERSION = "LC_PAVILION_TIER_FACTORS_V1" as const;

const factors = (batting: number, bowling: number, fielding: number, keeping: number) => ({ BATTING: batting, BOWLING: bowling, FIELDING: fielding, KEEPING: keeping });
const first = (runs: number, innings: number, balls: number, conceded: number, bowled: number, wickets: number, fieldingX1000: number, keepingX1000: number) =>
  ({ batting: { runs, innings, balls }, bowling: { conceded, balls: bowled, wickets }, fieldingX1000, keepingX1000 });

/** The clubs' three tiers. */
export const PAVILION_CLUB_LEVELS: Readonly<Record<string, PavilionLevel>> = {
  "tier-1": { factors: factors(1000, 1000, 1000, 1000), firstPar: first(16836, 922, 12761, 17049, 12698, 666, 4039, 14080) },
  "tier-2": { factors: factors(920, 920, 920, 920), firstPar: first(16836, 922, 12761, 17049, 12698, 666, 4039, 14080) },
  "tier-3": { factors: factors(850, 850, 850, 850), firstPar: first(16836, 922, 12761, 17049, 12698, 666, 4039, 14080) },
};
/** The internationals, a board of their own. */
export const PAVILION_INTERNATIONAL_LEVELS: Readonly<Record<string, PavilionLevel>> = {
  international: { factors: factors(1080, 1080, 1080, 1080), firstPar: first(16836, 922, 12761, 17049, 12698, 666, 4039, 14080) },
};
/** A nation plays six matches a season, so its board asks for half as much. */
export const PAVILION_INTERNATIONAL_NEEDED: Readonly<Record<PavilionDiscipline, number>> = {
  BATTING: PAVILION_NEEDED.BATTING / 2, BOWLING: PAVILION_NEEDED.BOWLING / 2, FIELDING: PAVILION_NEEDED.FIELDING / 2, KEEPING: Math.ceil(PAVILION_NEEDED.KEEPING / 2),
};
