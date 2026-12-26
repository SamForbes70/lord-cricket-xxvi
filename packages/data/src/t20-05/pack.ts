/**
 * calibrated-t20-05's own component (ADR 051): bowling speed and stamina, and the bowler's choice of ball. EVERY number the
 * version adds is reached from this one object, and the model's hash covers all of it.
 *
 * ############################################################################################################
 * ##  NOT FINAL. The speed values passed every mark (docs/pavilion/step13/PACE_TRIAL_2.md) but the owner    ##
 * ##  has not yet accepted them, and the ball choice trial (docs/pavilion/step13/                           ##
 * ##  BALL_CHOICE_PASS_MARKS.md) is still being measured. While `status` is                                 ##
 * ##  NOT_FINAL the model hash is worked out from whatever is here, is pinned nowhere, and the model is     ##
 * ##  marked unreleased (packages/simulation/src/model-registry.ts), so no normal start accepts it.         ##
 * ##                                                                                                        ##
 * ##  To put the final values in: change `pace` and `balls` below (and the owner's named speeds, if any),   ##
 * ##  set `status` to FINAL, then follow "What is left" in docs/pavilion/step13/T20_05_BUILD.md.             ##
 * ############################################################################################################
 */
import { BALL_PACK_START, type BallPack } from "../balls/index.js";
import { BOWLING_SPEED_BANDS, BOWLING_SPEED_VERSION, type NamedBowlingSpeed } from "../bowling-speed.js";
import { PACE_C2, type PaceModel } from "./pace.js";

/** Which balls a bowler has; whether a ball came out and was read; how a bowler picks. The engine's replays depend on all three. */
export const BALL_SET_VERSION = "LC_BALL_SET_V1" as const;
export const BALL_READ_VERSION = "LC_BALL_READ_V1" as const;
export const BOWLER_CHOICE_VERSION = "LC_BOWLER_CHOICE_V1" as const;

export type T20BowlingPack = Readonly<{
  manifest: Readonly<{ schemaVersion: "1.0.0"; modelId: "calibrated-t20-05"; packVersion: "LC_CALIBRATED_T20_05_BOWLING_V1"; status: "NOT_FINAL" | "FINAL";
    functions: Readonly<{ speed: typeof BOWLING_SPEED_VERSION; ballSet: typeof BALL_SET_VERSION; ballRead: typeof BALL_READ_VERSION; bowlerChoice: typeof BOWLER_CHOICE_VERSION }> }>;
  /** The speed function's bands, and the speeds this version names itself. `sourcePackId` is the world the player is in. */
  speeds: Readonly<{ bands: typeof BOWLING_SPEED_BANDS; named: readonly NamedBowlingSpeed[] }>;
  pace: PaceModel;
  balls: BallPack;
}>;

export const T20_05_BOWLING_PACK: T20BowlingPack = Object.freeze({
  manifest: Object.freeze({
    schemaVersion: "1.0.0", modelId: "calibrated-t20-05", packVersion: "LC_CALIBRATED_T20_05_BOWLING_V1", status: "NOT_FINAL",
    functions: Object.freeze({ speed: BOWLING_SPEED_VERSION, ballSet: BALL_SET_VERSION, ballRead: BALL_READ_VERSION, bowlerChoice: BOWLER_CHOICE_VERSION }),
  }),
  speeds: Object.freeze({ bands: BOWLING_SPEED_BANDS, named: Object.freeze([
    // Halen Orinmere, the eight-club world's one express bowler, may pass 160 in this version (owner approval, 26 December
    // 2026). The ball trial's speeds for them (usual 149.0, best 161.5 km/h), NOT FINAL like every other number here.
    // Named here and not in NAMED_BOWLING_SPEEDS, so the speed function and every other model and world stay as they are.
    Object.freeze({ sourcePackId: "fictional-eight-01", playerId: "p143", range: Object.freeze({ speedClass: "EXPRESS", normal: 1490, best: 1615 } as const) }),
  ]) }),
  // The second speed trial's values: every mark passed (PACE_TRIAL_2.md). NOT FINAL until the owner accepts them.
  pace: PACE_C2,
  // NOT FINAL: the ball choice trial's starting values, not yet tuned.
  balls: BALL_PACK_START,
});
