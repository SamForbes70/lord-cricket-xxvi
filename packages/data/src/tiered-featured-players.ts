import type { Player } from "@lcxxvi/contracts";
import { TIERED_FEATURED_PACK_ID } from "@lcxxvi/contracts/tiered";

/**
 * The two star players of the three-tier career (owner items 245 to 248; docs/pavilion/step5/TIER_NAMES_V2_BUILD.md): both
 * are invented, 24 when a career starts on 1 March 2027, and right-handed.
 *
 * Each takes the place, and the id, of one starting player of their club: so the club's squad size, its nation, the
 * order of every list and every draw keyed by a player id stay as they were, and only that player's own name, age,
 * hands and ratings differ. Their strong ratings go up to 95, and `ratingCeiling` lets them stay there when players
 * develop at the end of a season; every other player keeps the usual limits. They age, tire, lose form, ask for wages and
 * retire as anyone does.
 */
type FeaturedPlayer = Readonly<Pick<Player, "playerId" | "name" | "birthDate" | "batHand" | "bowlHand" | "bowlingStyle" | "role" | "skills" | "shotSectorWeights"> & { teamId: string }>;

const penwright = {
  defence: 82, timing: 93, power: 90, rotation: 88, vsPace: 92, vsSpin: 90, control: 15, movement: 20, variation: 15, stamina: 72,
  catching: 92, groundFielding: 84, throwing: 82, keeping: 95,
};
const forbes = {
  defence: 66, timing: 86, power: 95, rotation: 78, vsPace: 82, vsSpin: 84, control: 93, movement: 92, variation: 95, stamina: 84,
  catching: 94, groundFielding: 95, throwing: 93, keeping: 20,
};

export const TIERED_FEATURED_PACK: Readonly<{ featuredPackId: typeof TIERED_FEATURED_PACK_ID; ratingCeiling: number; players: readonly FeaturedPlayer[] }> = {
  featuredPackId: TIERED_FEATURED_PACK_ID,
  ratingCeiling: 95,
  players: [
    {
      playerId: "p029", teamId: "team-02", name: "Sam Forbes", birthDate: "2002-09-14", batHand: "R", bowlHand: "R", bowlingStyle: "LEG_SPIN", role: "ALLROUNDER",
      skills: { T20: { ...forbes }, ODI: { ...forbes }, RED_BALL: { ...forbes } }, shotSectorWeights: [420, 560, 640, 780, 960, 900, 700, 440],
    },
    {
      playerId: "p041", teamId: "team-03", name: "Julian Penwright", birthDate: "2002-11-20", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "KEEPER",
      skills: { T20: { ...penwright }, ODI: { ...penwright }, RED_BALL: { ...penwright } }, shotSectorWeights: [520, 700, 860, 640, 720, 820, 640, 500],
    },
  ],
};

/** The canonical hash of `TIERED_FEATURED_PACK`, which a career's reference to it names. */
export const TIERED_FEATURED_PACK_CANONICAL_SHA256 = "4c3bc7b46aa4779da090deb2355811f8db3a8650be96c7d04d3fefb1e6e500cd";
