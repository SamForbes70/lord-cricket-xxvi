import type { Player } from "@lcxxvi/contracts";
import { TIERED_FEATURED_PACK_V3_ID } from "@lcxxvi/contracts/tiered";
import { TIERED_FEATURED_PACK_V2 } from "./tiered-featured-players-v2.js";

/**
 * The third star pack, `featured-tiers-24-03` (owner request 20; docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 15),
 * for world state V27 careers with the default names and the abilities list.
 *
 * - `stars` are the second pack's, but Julian Penwright keeps wicket for Brighton (team-24, tier 3) and not for Hobart, by
 *   the owner's decision of 1 January 2027. He is the only Julian Penwright of these careers. Nothing else about him differs.
 * - `guests` and `guestPlaces` are the second pack's, unchanged.
 * - `cast` are the thirteen cricketers the owner named: solid players, not stars. Five have one freak rating of 95.
 * - `castPlaces` holds one more ready place at each club, never a star's or a guest's. No club has two of the thirteen;
 *   which clubs they join follows from the career's seed (`tieredCastPlaces` in the simulation package).
 *
 * As before, a player takes the place and the id, so squad sizes, nations and lists stay as they were. Their quirks are in
 * tiered-quirks.ts, outside this hash, because they are words only and no save holds them.
 */
type FeaturedV3Player = (typeof TIERED_FEATURED_PACK_V2.guests)[number];
type Skills = Player["skills"]["T20"];

const allFormats = (s: Skills): Player["skills"] => ({ T20: { ...s }, ODI: { ...s }, RED_BALL: { ...s } });
const skills = (
  [defence, timing, power, rotation, vsPace, vsSpin]: readonly [number, number, number, number, number, number],
  [control, movement, variation, stamina]: readonly [number, number, number, number],
  [catching, groundFielding, throwing, keeping]: readonly [number, number, number, number],
) => allFormats({ defence, timing, power, rotation, vsPace, vsSpin, control, movement, variation, stamina, catching, groundFielding, throwing, keeping });
const NO_BOWLING = [18, 18, 16] as const;

/** Each line of ratings: batting (defence, timing, power, rotation, against pace, against spin), bowling with stamina, then fielding with keeping. */
const cast: readonly FeaturedV3Player[] = [
  {
    featuredId: "stan-mcdougal", name: "Stan McDougal", birthDate: "1997-08-14", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "BATTER", position: 1, alwaysPlays: false,
    skills: skills([74, 72, 62, 68, 75, 66], [...NO_BOWLING, 70], [70, 64, 62, 15]), shotSectorWeights: [560, 760, 840, 700, 620, 600, 560, 520],
  },
  {
    featuredId: "john-elias", name: "John Elias", birthDate: "1995-10-02", batHand: "R", bowlHand: "R", bowlingStyle: "OFF_SPIN", role: "BOWLER", position: 9, alwaysPlays: false,
    skills: skills([46, 44, 42, 50, 42, 50], [74, 66, 68, 70], [66, 60, 60, 15]), shotSectorWeights: [500, 560, 600, 680, 720, 760, 660, 520],
  },
  {
    featuredId: "regenald-kemp", name: "Regenald Kemp", birthDate: "1999-05-21", batHand: "R", bowlHand: "R", bowlingStyle: "FAST", role: "BOWLER", position: 10, alwaysPlays: false,
    skills: skills([36, 34, 42, 38, 36, 34], [70, 72, 62, 95], [62, 68, 70, 15]), shotSectorWeights: [480, 540, 620, 760, 800, 700, 580, 500],
  },
  {
    featuredId: "drew-yodel", name: "Drew Yodel", birthDate: "2002-07-09", batHand: "L", bowlHand: "R", bowlingStyle: null, role: "BATTER", position: 5, alwaysPlays: false,
    skills: skills([64, 74, 72, 72, 68, 72], [...NO_BOWLING, 70], [70, 72, 66, 15]), shotSectorWeights: [540, 640, 720, 760, 740, 800, 700, 560],
  },
  {
    featuredId: "bobby-dazzler", name: "Bobby Dazzler", birthDate: "2000-04-18", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "BATTER", position: 6, alwaysPlays: false,
    skills: skills([48, 70, 95, 58, 70, 62], [...NO_BOWLING, 66], [64, 58, 66, 15]), shotSectorWeights: [360, 460, 620, 900, 980, 960, 720, 420],
  },
  {
    featuredId: "tone-baley", name: "Tone Baley", birthDate: "1998-11-05", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "KEEPER", position: 7, alwaysPlays: false,
    skills: skills([64, 68, 66, 74, 66, 70], [...NO_BOWLING, 72], [75, 68, 66, 76]), shotSectorWeights: [600, 680, 660, 640, 700, 760, 760, 640],
  },
  {
    featuredId: "callum-haggis", name: "Callum Haggis", birthDate: "1997-01-25", batHand: "R", bowlHand: "R", bowlingStyle: "MEDIUM", role: "ALLROUNDER", position: 7, alwaysPlays: false,
    skills: skills([64, 66, 68, 64, 66, 62], [68, 66, 64, 74], [66, 64, 66, 15]), shotSectorWeights: [520, 600, 680, 780, 780, 720, 600, 520],
  },
  {
    featuredId: "craze-parnham", name: "Craze Parnham", birthDate: "2004-09-12", batHand: "R", bowlHand: "R", bowlingStyle: "LEG_SPIN", role: "BOWLER", position: 10, alwaysPlays: false,
    skills: skills([34, 38, 44, 40, 34, 42], [62, 70, 95, 66], [64, 62, 58, 15]), shotSectorWeights: [520, 560, 600, 660, 740, 780, 680, 540],
  },
  {
    featuredId: "scott-headbutt", name: "Scott Headbutt", birthDate: "2001-06-30", batHand: "R", bowlHand: "R", bowlingStyle: "FAST", role: "BOWLER", position: 11, alwaysPlays: false,
    skills: skills([28, 30, 46, 30, 32, 28], [66, 72, 67, 72], [62, 64, 66, 15]), shotSectorWeights: [440, 480, 600, 820, 900, 780, 560, 440],
  },
  {
    featuredId: "chris-thommo", name: "Chris Thommo", birthDate: "2003-12-16", batHand: "R", bowlHand: "L", bowlingStyle: "FAST", role: "BOWLER", position: 11, alwaysPlays: false,
    skills: skills([32, 30, 38, 34, 34, 28], [72, 68, 64, 70], [64, 64, 70, 15]), shotSectorWeights: [500, 560, 620, 720, 760, 720, 600, 520],
  },
  {
    featuredId: "neil-newton", name: "Neil Newton", birthDate: "2005-12-25", batHand: "R", bowlHand: "R", bowlingStyle: null, role: "BATTER", position: 3, alwaysPlays: false,
    skills: skills([70, 72, 62, 74, 70, 68], [...NO_BOWLING, 74], [78, 78, 95, 15]), shotSectorWeights: [600, 760, 780, 700, 660, 680, 620, 560],
  },
  {
    featuredId: "gene-pahiry", name: "Gene Pahiry", birthDate: "1997-04-03", batHand: "L", bowlHand: "L", bowlingStyle: "SLOW_LEFT_ARM", role: "BOWLER", position: 10, alwaysPlays: false,
    skills: skills([42, 38, 34, 44, 36, 44], [75, 67, 65, 71], [62, 60, 58, 15]), shotSectorWeights: [540, 600, 620, 640, 680, 740, 700, 580],
  },
  {
    featuredId: "jimmy-temple", name: "Jimmy Temple", birthDate: "1998-06-21", batHand: "L", bowlHand: "R", bowlingStyle: null, role: "BATTER", position: 4, alwaysPlays: false,
    skills: skills([76, 70, 56, 74, 66, 95], [...NO_BOWLING, 74], [68, 64, 62, 15]), shotSectorWeights: [660, 740, 720, 640, 620, 700, 740, 660],
  },
];

export const TIERED_FEATURED_PACK_V3: Readonly<{
  featuredPackId: typeof TIERED_FEATURED_PACK_V3_ID; ratingCeiling: number; contractSeasons: number;
  stars: typeof TIERED_FEATURED_PACK_V2.stars;
  guests: typeof TIERED_FEATURED_PACK_V2.guests;
  guestPlaces: typeof TIERED_FEATURED_PACK_V2.guestPlaces;
  cast: readonly FeaturedV3Player[];
  castPlaces: readonly (readonly string[])[];
}> = {
  featuredPackId: TIERED_FEATURED_PACK_V3_ID,
  ratingCeiling: TIERED_FEATURED_PACK_V2.ratingCeiling,
  contractSeasons: TIERED_FEATURED_PACK_V2.contractSeasons,
  stars: TIERED_FEATURED_PACK_V2.stars.map((s) => (s.featuredId === "julian-penwright" ? { ...s, playerId: "p465", teamId: "team-24" } : s)),
  guests: TIERED_FEATURED_PACK_V2.guests,
  guestPlaces: TIERED_FEATURED_PACK_V2.guestPlaces,
  cast,
  // In club order: team-01 to 08, 09 to 16 and 17 to 24.
  castPlaces: [
    ["p006", "p028", "p057", "p076", "p093", "p108", "p137", "p158"],
    ["p180", "p186", "p219", "p224", "p259", "p278", "p300", "p306"],
    ["p340", "p359", "p379", "p398", "p420", "p434", "p453", "p468"],
  ],
};

/** The canonical hash of `TIERED_FEATURED_PACK_V3`, which a career's reference to it names. */
export const TIERED_FEATURED_PACK_V3_CANONICAL_SHA256 = "708df9af5c8abbca472abf469b671aca98c55b61ce4fdea2be8c23948fae9d91";
