import { TIERED_FEATURED_PACK_V2_ID } from "@lcxxvi/contracts/tiered";
import { TIERED_FEATURED_PACK, type FeaturedPlayer } from "./tiered-featured-players.js";

/**
 * The second star pack, `featured-tiers-24-02` (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 10): the players of
 * new three-tier careers with the default names and the abilities list.
 *
 * - `stars` are the six of the first pack, unchanged but for their places: each now takes a little-known player's place at
 *   the same club.
 * - `guests` are three more. One goes to each starting tier; the tier and the club follow from the career's seed
 *   (`tieredGuestPlaces` in the simulation package). `guestPlaces` holds the one place each club has ready for them.
 *
 * As in the first pack, a player takes the place and the id, so squad sizes, nations and lists stay as they were.
 */
type GuestPlayer = Readonly<Omit<FeaturedPlayer, "playerId" | "teamId"> & {
  featuredId: string;
  /** The place in the order the computer gives them. */
  position: number;
  /** Whether a club that plays by the computer's choice always picks them when they are fit. */
  alwaysPlays: boolean;
}>;

/** Gritty: the best defence in the game and hard to get out, but no power. */
const yoland = {
  defence: 93, timing: 64, power: 50, rotation: 66, vsPace: 86, vsSpin: 84, control: 20, movement: 20, variation: 18, stamina: 72,
  catching: 70, groundFielding: 68, throwing: 66, keeping: 20,
};
/** The best hands in the game, and not much else. */
const atkins = {
  defence: 38, timing: 34, power: 36, rotation: 46, vsPace: 34, vsSpin: 34, control: 36, movement: 34, variation: 34, stamina: 66,
  catching: 95, groundFielding: 95, throwing: 93, keeping: 30,
};
const bryn = {
  defence: 66, timing: 74, power: 70, rotation: 76, vsPace: 72, vsSpin: 74, control: 15, movement: 18, variation: 16, stamina: 72,
  catching: 86, groundFielding: 80, throwing: 78, keeping: 88,
};

/** Where each star of the first pack now plays, by name. */
const STAR_PLACES: Readonly<Record<string, readonly [featuredId: string, playerId: string]>> = {
  "Paul Bracewell": ["paul-bracewell", "p008"], "Sam Forbes": ["sam-forbes", "p027"], "Julian Penwright": ["julian-penwright", "p059"],
  "Alex Forbes": ["alex-forbes", "p100"], "Lachlan Stuart": ["lachlan-stuart", "p115"], "Wade Taylor": ["wade-taylor", "p135"],
};

export const TIERED_FEATURED_PACK_V2: Readonly<{
  featuredPackId: typeof TIERED_FEATURED_PACK_V2_ID; ratingCeiling: number; contractSeasons: number;
  stars: readonly (FeaturedPlayer & Readonly<{ featuredId: string }>)[];
  guests: readonly GuestPlayer[];
  guestPlaces: readonly (readonly string[])[];
}> = {
  featuredPackId: TIERED_FEATURED_PACK_V2_ID,
  ratingCeiling: TIERED_FEATURED_PACK.ratingCeiling,
  contractSeasons: TIERED_FEATURED_PACK.contractSeasons,
  stars: TIERED_FEATURED_PACK.players.map((p) => ({ ...p, featuredId: STAR_PLACES[p.name]![0], playerId: STAR_PLACES[p.name]![1] })),
  guests: [
    {
      featuredId: "andrew-yoland", name: "Andrew Yoland", birthDate: "2002-06-11", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "BATTER", position: 6, alwaysPlays: false,
      skills: { T20: { ...yoland }, ODI: { ...yoland }, RED_BALL: { ...yoland } }, shotSectorWeights: [640, 720, 760, 620, 700, 780, 640, 560],
    },
    {
      featuredId: "richard-atkins", name: "Richard Atkins", birthDate: "2002-12-04", batHand: "R", bowlHand: "R", bowlingStyle: "MEDIUM", role: "BATTER", position: 8, alwaysPlays: true,
      skills: { T20: { ...atkins }, ODI: { ...atkins }, RED_BALL: { ...atkins } }, shotSectorWeights: [500, 560, 620, 700, 760, 700, 600, 520],
    },
    {
      featuredId: "mark-bryn", name: "Mark Bryn", birthDate: "2002-09-27", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "KEEPER", position: 5, alwaysPlays: false,
      skills: { T20: { ...bryn }, ODI: { ...bryn }, RED_BALL: { ...bryn } }, shotSectorWeights: [520, 640, 700, 760, 820, 780, 660, 560],
    },
  ],
  // In club order: team-01 to 08, 09 to 16 and 17 to 24.
  guestPlaces: [
    ["p019", "p022", "p058", "p080", "p088", "p119", "p138", "p148"],
    ["p177", "p199", "p215", "p227", "p257", "p267", "p285", "p320"],
    ["p337", "p358", "p366", "p400", "p418", "p439", "p443", "p471"],
  ],
};

/** The canonical hash of `TIERED_FEATURED_PACK_V2`, which a career's reference to it names. */
export const TIERED_FEATURED_PACK_V2_CANONICAL_SHA256 = "b7dab26a645e5d0f460ca9dda7cea2945e1ceb3bb34427e8d72af4f4e4486e29";
