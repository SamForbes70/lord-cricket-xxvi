import { T20_05_BOWLING_PACK, type T20BowlingPack } from "./pack.js";
/**
 * calibrated-t20-06 (ADR 054, owner item 393): calibrated-t20-05 for the three-tier world. Every number is calibrated-t20-05's,
 * from the same objects. Only the named speeds differ, because a name belongs to one world:
 *
 * - Halen Orinmere's speed is the eight-club world's and is not here. In the three-tier world `p143` can be a leg spinner.
 * - Lachlan Stuart, the star of the pack `featured-tiers-24-02`, has the speed of owner item 292. The star's birth date is part of
 *   the name, because `p115` is somebody else in a career without the stars.
 *
 * Only the roster engine `LC_T20_MATCH_ROSTER_V4` plays it. A match asks for its model by name.
 */
export const T20_06_BOWLING_PACK: T20BowlingPack = Object.freeze({
  manifest: Object.freeze({ ...T20_05_BOWLING_PACK.manifest, modelId: "calibrated-t20-06", packVersion: "LC_CALIBRATED_T20_06_BOWLING_V1" }),
  speeds: Object.freeze({ bands: T20_05_BOWLING_PACK.speeds.bands, named: Object.freeze([
    Object.freeze({ sourcePackId: "featured-tiers-24-02", playerId: "p115", birthDate: "2002-10-03", range: Object.freeze({ speedClass: "EXPRESS", normal: 1490, best: 1615 } as const) }),
  ]) }),
  pace: T20_05_BOWLING_PACK.pace,
  balls: T20_05_BOWLING_PACK.balls,
});
/** SHA-256 of LC canonical JSON of T20_06_BOWLING_PACK; verified by the simulation model registry at load. */
export const T20_06_BOWLING_PACK_SHA256 = "2a4755eca1c9a50bb5602a66aae97c9d9dfc615a9e52a193bab664552687e26d";
/** The model hash, made as calibrated-t20-05's is, with this bowling pack in place of its own. */
export const CALIBRATED_T20_06_MODEL_HASH = "447373807b619014953afdc306321eb564d1f72ce72a68542c2cf068b42dba08";
