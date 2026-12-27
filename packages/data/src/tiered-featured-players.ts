import type { Player } from "@lcxxvi/contracts";
import { TIERED_FEATURED_PACK_ID } from "@lcxxvi/contracts/tiered";

/**
 * The six star players of the three-tier career (owner items 269, 285 and 289; docs/pavilion/step5/TIER_NAMES_V2_BUILD.md), one
 * at each of six tier 1 clubs: all are 24 when a career starts on 1 March 2027, right-handed, and on a contract of
 * `contractSeasons` seasons.
 *
 * Each takes the place, and the id, of one starting player of their club: so the club's squad size, its nation, the
 * order of every list and every draw keyed by a player id stay as they were, and only that player's own name, age,
 * hands and ratings differ. Their strong ratings go up to 95, and `ratingCeiling` lets them stay there when players
 * develop at the end of a season; every other player keeps the usual limits. They age, tire, lose form, ask for wages and
 * retire as anyone does.
 */
export type FeaturedPlayer = Readonly<Pick<Player, "playerId" | "name" | "birthDate" | "batHand" | "bowlHand" | "bowlingStyle" | "role" | "skills" | "shotSectorWeights"> & { teamId: string }>;

const penwright = {
  defence: 82, timing: 93, power: 90, rotation: 88, vsPace: 92, vsSpin: 90, control: 15, movement: 20, variation: 15, stamina: 72,
  catching: 92, groundFielding: 84, throwing: 82, keeping: 95,
};
const forbes = {
  defence: 66, timing: 86, power: 95, rotation: 78, vsPace: 82, vsSpin: 84, control: 87, movement: 87, variation: 89, stamina: 84,
  catching: 94, groundFielding: 95, throwing: 93, keeping: 20,
};
/** Opens the batting. */
const alexForbes = {
  defence: 91, timing: 95, power: 87, rotation: 89, vsPace: 95, vsSpin: 89, control: 18, movement: 20, variation: 16, stamina: 78,
  catching: 88, groundFielding: 84, throwing: 80, keeping: 20,
};
/** Middle order: strongest against spin and at the finish. */
const bracewell = {
  defence: 84, timing: 91, power: 94, rotation: 93, vsPace: 88, vsSpin: 95, control: 20, movement: 18, variation: 18, stamina: 80,
  catching: 91, groundFielding: 88, throwing: 86, keeping: 20,
};
/** Off spin. */
const taylor = {
  defence: 52, timing: 48, power: 50, rotation: 56, vsPace: 46, vsSpin: 54, control: 89, movement: 87, variation: 88, stamina: 86,
  catching: 86, groundFielding: 80, throwing: 78, keeping: 20,
};
/** Express pace. The engine has no bowling speed, so pace shows as movement and variation that hurry the batter. */
const stuart = {
  defence: 34, timing: 30, power: 52, rotation: 32, vsPace: 34, vsSpin: 28, control: 85, movement: 89, variation: 88, stamina: 85,
  catching: 74, groundFielding: 80, throwing: 91, keeping: 15,
};

export const TIERED_FEATURED_PACK: Readonly<{ featuredPackId: typeof TIERED_FEATURED_PACK_ID; ratingCeiling: number; contractSeasons: number; players: readonly FeaturedPlayer[] }> = {
  featuredPackId: TIERED_FEATURED_PACK_ID,
  ratingCeiling: 95,
  contractSeasons: 3,
  players: [
    {
      playerId: "p020", teamId: "team-01", name: "Paul Bracewell", birthDate: "2002-08-19", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "BATTER",
      skills: { T20: { ...bracewell }, ODI: { ...bracewell }, RED_BALL: { ...bracewell } }, shotSectorWeights: [420, 580, 700, 860, 980, 880, 680, 460],
    },
    {
      playerId: "p029", teamId: "team-02", name: "Sam Forbes", birthDate: "2002-09-14", batHand: "R", bowlHand: "R", bowlingStyle: "LEG_SPIN", role: "ALLROUNDER",
      skills: { T20: { ...forbes }, ODI: { ...forbes }, RED_BALL: { ...forbes } }, shotSectorWeights: [420, 560, 640, 780, 960, 900, 700, 440],
    },
    {
      playerId: "p041", teamId: "team-03", name: "Julian Penwright", birthDate: "2002-11-20", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "KEEPER",
      skills: { T20: { ...penwright }, ODI: { ...penwright }, RED_BALL: { ...penwright } }, shotSectorWeights: [520, 700, 860, 640, 720, 820, 640, 500],
    },
    {
      playerId: "p093", teamId: "team-05", name: "Alex Forbes", birthDate: "2002-07-08", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "BATTER",
      skills: { T20: { ...alexForbes }, ODI: { ...alexForbes }, RED_BALL: { ...alexForbes } }, shotSectorWeights: [480, 760, 900, 820, 700, 640, 560, 440],
    },
    {
      playerId: "p103", teamId: "team-06", name: "Lachlan Stuart", birthDate: "2002-10-03", batHand: "R", bowlHand: "R", bowlingStyle: "FAST", role: "BOWLER",
      skills: { T20: { ...stuart }, ODI: { ...stuart }, RED_BALL: { ...stuart } }, shotSectorWeights: [400, 480, 520, 700, 900, 860, 620, 420],
    },
    {
      playerId: "p125", teamId: "team-07", name: "Wade Taylor", birthDate: "2002-05-22", batHand: "R", bowlHand: "R", bowlingStyle: "OFF_SPIN", role: "BOWLER",
      skills: { T20: { ...taylor }, ODI: { ...taylor }, RED_BALL: { ...taylor } }, shotSectorWeights: [440, 560, 640, 700, 820, 780, 640, 460],
    },
  ],
};

/** The canonical hash of `TIERED_FEATURED_PACK`, which a career's reference to it names. */
export const TIERED_FEATURED_PACK_CANONICAL_SHA256 = "216390ff77b7b9dcf81514ee568580e2758dfff47bc193cdff28fa576fe50fa7";
