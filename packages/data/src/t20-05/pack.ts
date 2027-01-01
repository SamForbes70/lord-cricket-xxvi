/**
 * calibrated-t20-05's own component (ADR 051): bowling speed and stamina, and the bowler's choice of ball. EVERY number the
 * version adds is reached from this one object, and the model's hash covers all of it.
 *
 * The values are final. The owner accepted the speed values on 26 December 2026 after the second speed trial passed every
 * mark (docs/pavilion/step13/PACE_TRIAL_2.md). The ball values are the ball choice trial's, fixed before its one result run,
 * which passed every mark it measured (docs/pavilion/step13/BALL_CHOICE_TRIAL.md). Any change here is a new model.
 */
import { BALL_PACK, type BallPack } from "../balls/index.js";
import { BOWLING_SPEED_BANDS, BOWLING_SPEED_VERSION, type NamedBowlingSpeed } from "../bowling-speed.js";
import { PACE_C2, type PaceModel } from "./pace.js";

/** Which balls a bowler has; whether a ball came out and was read; how a bowler picks. The engine's replays depend on all three. */
export const BALL_SET_VERSION = "LC_BALL_SET_V1" as const;
export const BALL_READ_VERSION = "LC_BALL_READ_V1" as const;
export const BOWLER_CHOICE_VERSION = "LC_BOWLER_CHOICE_V1" as const;

/** A name with a birth date holds only for the player born that day, because worlds and star packs use the same ids for different people. */
export type T20NamedSpeed = NamedBowlingSpeed & Readonly<{ birthDate?: string }>;

export type T20BowlingPack = Readonly<{
  manifest: Readonly<{ schemaVersion: "1.0.0"; modelId: "calibrated-t20-05" | "calibrated-t20-06"; packVersion: "LC_CALIBRATED_T20_05_BOWLING_V1" | "LC_CALIBRATED_T20_06_BOWLING_V1"; status: "FINAL";
    functions: Readonly<{ speed: typeof BOWLING_SPEED_VERSION; ballSet: typeof BALL_SET_VERSION; ballRead: typeof BALL_READ_VERSION; bowlerChoice: typeof BOWLER_CHOICE_VERSION }> }>;
  /** The speed function's bands, and the speeds this version names itself. `sourcePackId` is the world the player is in. */
  speeds: Readonly<{ bands: typeof BOWLING_SPEED_BANDS; named: readonly T20NamedSpeed[] }>;
  pace: PaceModel;
  balls: BallPack;
}>;

export const T20_05_BOWLING_PACK: T20BowlingPack = Object.freeze({
  manifest: Object.freeze({
    schemaVersion: "1.0.0", modelId: "calibrated-t20-05", packVersion: "LC_CALIBRATED_T20_05_BOWLING_V1", status: "FINAL",
    functions: Object.freeze({ speed: BOWLING_SPEED_VERSION, ballSet: BALL_SET_VERSION, ballRead: BALL_READ_VERSION, bowlerChoice: BOWLER_CHOICE_VERSION }),
  }),
  speeds: Object.freeze({ bands: BOWLING_SPEED_BANDS, named: Object.freeze([
    // Halen Orinmere, the eight-club world's one express bowler, may pass 160 in this version (owner approval, 26 December
    // 2026). The ball trial's speeds for them (usual 149.0, best 161.5 km/h), accepted with the speed values.
    // Named here and not in NAMED_BOWLING_SPEEDS, so the speed function and every other model and world stay as they are.
    Object.freeze({ sourcePackId: "fictional-eight-01", playerId: "p143", range: Object.freeze({ speedClass: "EXPRESS", normal: 1490, best: 1615 } as const) }),
  ]) }),
  // The second speed trial's values: every mark passed (PACE_TRIAL_2.md). Accepted by the owner, 26 December 2026.
  pace: PACE_C2,
  // The ball choice trial's values, as its result run played them.
  balls: BALL_PACK,
});

/** SHA-256 of LC canonical JSON of T20_05_BOWLING_PACK; verified by the simulation model registry at load. */
export const T20_05_BOWLING_PACK_SHA256 = "71d009fdda70b412b1b16e4a1da4ab0f4570e5652da4e412c285311b8b4de07b";
/**
 * calibrated-t20-05's model hash: SHA-256 of LC canonical JSON of { bowlingPackSha256, deliveryPackSha256, skillPackSha256,
 * tacticsPackSha256, termsPackSha256 }, the last four being calibrated-t20-04's.
 */
export const CALIBRATED_T20_05_MODEL_HASH = "5d391824779bf88e6da62b13914aa57fb5ee89b69b3bf2f7adfdedb01551c94c";
