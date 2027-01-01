import type { WorldPack } from "@lcxxvi/contracts";
import { NationPackV2Schema, type NationPackV2 } from "@lcxxvi/contracts/tiered";
import { TIERED_FEATURED_PACK_V3 } from "./tiered-featured-players-v3.js";
import { TIERED_NAME_LAYER_V3_PINS } from "./tiered-name-layer.js";
import { TIERED_WORLD_PINS } from "./world-pins.js";

/** Trust anchor of the real nation pack (owner decisions 274 and 275): its bytes and canonical hash. Written by scripts/names/real-nations-pack.py. */
export const REAL_NATION_PACK_PINS = Object.freeze({
  nationPackId: "real-nations-08-01",
  fileSha256: "04f83bc51aac28c290b719963bd092fb30c8af1955ab0149b8a527b2340dfdd4",
  canonicalSha256: "8f3baf90747760509e26eee4dd722be255ecd83d684ae1ccd8a7b9f3958c65a9",
  byteLength: 19401,
} as const);

/** The home-based players of a nation with too few at the clubs (docs/pavilion/step13/REAL_NATIONS.md). */
export const HOME_BASED_RULE = Object.freeze({
  /** A nation with fewer players at clubs than this as a season opens has a group. */
  belowClubPlayers: 30,
  roles: ["KEEPER", "KEEPER", "BATTER", "BATTER", "BATTER", "BATTER", "BATTER", "BATTER", "ALLROUNDER", "ALLROUNDER", "ALLROUNDER", "BOWLER", "BOWLER", "BOWLER", "BOWLER", "BOWLER"] as const,
  bestRating: 75,
  /** Ages, in whole years of the calendar: as a career opens, as a newcomer joins, and the last one played. */
  openingAge: [20, 33] as const, joiningAge: [19, 21] as const, lastAge: [34, 38] as const,
  /**
   * The young player's place, the last batter's: whoever holds it turns 19 to 21 in the year and makes way at 22, so a group always has
   * somebody of 18 to 21 for the junior place. Nobody joins in the year they turn 18, when they could still be 17 in March.
   */
  youngPlace: 7, youngAge: [19, 21] as const,
});

/** How a real nation picks (decision 275). Form and club points are on the scale of one rating. */
export const REAL_SELECTION_RULE = Object.freeze({
  formMost: 3, formBallsFaced: 60, formBallsBowled: 48,
  /** What a good record counts in tiers 1, 2 and 3. A poor one counts in full. */
  formTierPercent: [100, 80, 60] as const,
  clubPoints: 5,
  juniorAges: [18, 21] as const,
  /** A junior plays the first match against a nation at least this many places lower. */
  juniorPlacesLower: 4,
});

/** The game's own nation points: what the winner takes, by how far above the loser it stood (least gap first). Not the council's method. */
export const NATION_POINTS_RULE = Object.freeze({
  taken: [{ above: 100, points: 2 }, { above: 50, points: 4 }, { above: -49, points: 5 }, { above: -99, points: 6 }, { above: -Infinity, points: 8 }] as const,
  tie: { apart: 50, points: 2 },
});

function assert(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(`INVALID_REAL_NATION_PACK: ${message}`);
}
const unique = (items: readonly string[]) => new Set(items.map((s) => s.toLowerCase())).size === items.length;

/** Structural acceptance of the pack over the three-tier world. Its hashes are checked by `verifyRealNationPackBytes` in the simulation package. */
export function validateRealNationPack(input: unknown, world: WorldPack): NationPackV2 {
  const pack = NationPackV2Schema.parse(input);
  assert(pack.worldCanonicalSha256 === TIERED_WORLD_PINS.worldCanonicalSha256 && pack.nameLayerCanonicalSha256 === TIERED_NAME_LAYER_V3_PINS.canonicalSha256, "bound to another world or name layer");
  assert(pack.nations.every((n, i) => n.nationId === `nation-${String(i + 1).padStart(2, "0")}`), "nations out of order");
  assert(unique(pack.nations.map((n) => n.name)) && unique(pack.nations.map((n) => n.emblem)) && unique(pack.nations.map((n) => n.colours.join())), "two nations look alike");
  assert(pack.nations.every((n, i) => i === 0 || pack.nations[i - 1]!.startingPoints > n.startingPoints), "starting points out of order");
  const teamIds = world.teams.map((t) => t.teamId), grounds = new Set(world.grounds.map((g) => g.groundId));
  assert(Object.keys(pack.clubHomeNation).sort().join() === [...teamIds].sort().join(), "every club needs a home nation");
  const known = [...Object.keys(pack.nationality), ...Object.keys(pack.outside)];
  assert(unique(known) && known.sort().join() === world.players.map((p) => p.playerId).sort().join(), "every player needs one country");
  assert(Object.keys(pack.unmarked).every((id) => pack.nationality[id] !== undefined), "an unmarked player has no nation");
  assert(Object.keys(pack.featuredNationality).sort().join() === [...TIERED_FEATURED_PACK_V3.stars, ...TIERED_FEATURED_PACK_V3.guests, ...TIERED_FEATURED_PACK_V3.cast].map((p) => p.featuredId).sort().join(), "every star, guest and named cricketer needs one nation");
  for (const n of pack.nations) {
    assert(Object.values(pack.nationality).filter((id) => id === n.nationId).length === n.startingClubPlayers, `${n.name}: club players`);
    assert(n.hostClubTeamIds.length >= 3 ? n.venues.length === 0 && n.hostClubTeamIds.every((id) => pack.clubHomeNation[id] === n.nationId) : n.hostClubTeamIds.length === 0 && n.venues.length === 3, `${n.name}: three grounds`);
    assert(n.venues.every((v) => grounds.has(v.basedOnGroundId) && !grounds.has(v.groundId)), `${n.name}: venues`);
  }
  assert(unique(pack.nations.flatMap((n) => n.venues.map((v) => v.groundId))) && unique(pack.nations.flatMap((n) => n.venues.map((v) => v.name))), "two venues alike");
  assert(unique(pack.nations.flatMap((n) => n.family.flatMap((f) => n.given.map((g) => `${g} ${f}`)))), "one invented name in two places");
  return pack;
}
