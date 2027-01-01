/**
 * The Pavilion Rating in a three-tier career (owner item 294, phase 2): each tier and the internationals have their own
 * average player, and `factors` say what a good day there would be worth in tier 1. Measured, not guessed, and frozen
 * with their version: docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md. V1 was measured on `calibrated-t20-03`, which
 * careers up to world state V26 play; V2 (item 411) on world state V27's `calibrated-t20-06` with umpires and reviews.
 * A career on another model needs its own numbers under a new version.
 */
import { PAVILION_NEEDED, type PavilionDiscipline, type PavilionLevel } from "./pavilion-rating.js";

/** One measured set: the clubs' three tiers, and the internationals, a board of their own. */
export type PavilionTierFactors = Readonly<{ version: string; club: Readonly<Record<string, PavilionLevel>>; international: Readonly<Record<string, PavilionLevel>> }>;

const factors = (batting: number, bowling: number, fielding: number, keeping: number) => ({ BATTING: batting, BOWLING: bowling, FIELDING: fielding, KEEPING: keeping });
const first = (runs: number, innings: number, balls: number, conceded: number, bowled: number, wickets: number, fieldingX1000: number, keepingX1000: number) =>
  ({ batting: { runs, innings, balls }, bowling: { conceded, balls: bowled, wickets }, fieldingX1000, keepingX1000 });

/** Careers up to world state V26. */
export const PAVILION_TIER_FACTORS_V1: PavilionTierFactors = {
  version: "LC_PAVILION_TIER_FACTORS_V1",
  club: {
    "tier-1": { factors: factors(1000, 1000, 1000, 1000), firstPar: first(16016, 906, 12644, 16226, 12583, 650, 4462, 9876) },
    "tier-2": { factors: factors(1000, 900, 950, 1000), firstPar: first(16373, 902, 12459, 16577, 12404, 645, 4221, 11285) },
    "tier-3": { factors: factors(910, 830, 900, 1000), firstPar: first(16751, 902, 12506, 16953, 12454, 656, 4131, 12435) },
  },
  international: { international: { factors: factors(1090, 1110, 1080, 1000), firstPar: first(6726, 412, 5436, 6809, 5416, 306, 4993, 7993) } },
};
/** Careers on world state V27. */
export const PAVILION_TIER_FACTORS_V2: PavilionTierFactors = {
  version: "LC_PAVILION_TIER_FACTORS_V2",
  club: {
    "tier-1": { factors: factors(1000, 1000, 1000, 1000), firstPar: first(14220, 908, 12174, 14440, 12110, 674, 4467, 11157) },
    "tier-2": { factors: factors(920, 860, 910, 1000), firstPar: first(15341, 928, 12407, 15556, 12349, 688, 4282, 13700) },
    "tier-3": { factors: factors(920, 810, 890, 1000), firstPar: first(15833, 922, 12422, 16051, 12361, 676, 4382, 12917) },
  },
  international: { international: { factors: factors(1110, 1090, 1050, 1000), firstPar: first(6466, 414, 5450, 6552, 5426, 310, 4828, 7722) } },
};
/** Written out, not imported: the three-tier contracts would join the first page's files. A test holds it to the contract. */
const WORLD_STATE_V27 = "LC_PERSISTENT_WORLD_STATE_V27_REVIEWS";
/** The set for a career, by its opening's world state version. */
export const pavilionTierFactors = (worldStateVersion: string): PavilionTierFactors => (worldStateVersion === WORLD_STATE_V27 ? PAVILION_TIER_FACTORS_V2 : PAVILION_TIER_FACTORS_V1);
/** A nation plays six matches a season, so its board asks for half as much. */
export const PAVILION_INTERNATIONAL_NEEDED: Readonly<Record<PavilionDiscipline, number>> = {
  BATTING: PAVILION_NEEDED.BATTING / 2, BOWLING: PAVILION_NEEDED.BOWLING / 2, FIELDING: PAVILION_NEEDED.FIELDING / 2, KEEPING: Math.ceil(PAVILION_NEEDED.KEEPING / 2),
};
