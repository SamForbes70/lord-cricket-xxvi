/** Ball choice trial: the values in use. A values file names only what it changes, as nested objects. RESEARCH ONLY. */
import { BALL_PACK_START, type BallPack } from "@lcxxvi/data/balls";
import { PACE_C2, type PaceModel } from "../pace/pace-model.js";

/** The speed model under the balls: the second speed trial's values. */
export const SPEED_MODEL: PaceModel = PACE_C2;
export const paceModelFrom = (changes: object = {}): PaceModel => ({ ...SPEED_MODEL, ...(changes as Partial<PaceModel>) });

const isRow = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
function merged(base: unknown, change: unknown): unknown {
  if (!isRow(base) || !isRow(change)) return change;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(change)) out[key] = merged(base[key], value);
  return out;
}
export const packFrom = (changes: object = {}): BallPack => merged(BALL_PACK_START, changes) as BallPack;
