/**
 * Rollout step 2 (docs/GAMEPLAY_MODEL_V2_2026-11-29.md): the plain name of the match engine a match records, for the
 * places that already show versions. Display only: the stored identifier is never changed.
 */
const NAMES: Readonly<Record<string, string>> = Object.freeze({
  "synthetic-alpha-01": "synthetic alpha",
  "calibrated-t20-01": "calibrated 2026, first version",
  "calibrated-t20-03": "calibrated 2026",
  // ADR 048: the new-exhibition T20 model (field contract 02, line channel, spell predictability).
  "calibrated-t20-04": "calibrated 2026, fourth version",
  // ADR 051: bowling speed and stamina, and the bowler's choice of ball.
  "calibrated-t20-05": "calibrated 2026, fifth version",
  // ADR 054: the fifth version with the three-tier world's own named fast bowlers.
  "calibrated-t20-06": "calibrated 2026, sixth version",
  // ADR 045: the calibrated one-day model.
  "calibrated-odi-01": "calibrated one-day 2026",
});

/** For example "calibrated 2026 (calibrated-t20-03)". An unknown identifier is shown as it is. */
export function matchEngineLabel(modelId: string | null | undefined): string {
  if (!modelId) return "not recorded";
  const name = NAMES[modelId];
  return name ? `${name} (${modelId})` : modelId;
}

/**
 * The same engines as a player reads about them on a match, squad or career screen: words only, no identifier. The
 * identifier itself is on the About and support page (matchEngineLabel).
 */
const PLAIN: Readonly<Record<string, string>> = Object.freeze({
  "synthetic-alpha-01": "the original match engine",
  "calibrated-t20-01": "the first 2026 T20 match engine",
  "calibrated-t20-03": "the 2026 T20 match engine",
  "calibrated-t20-04": "the fourth 2026 T20 match engine",
  "calibrated-t20-05": "the newest T20 match engine",
  "calibrated-t20-06": "the newest career match engine",
  "calibrated-odi-01": "the 2026 one-day match engine",
});

/** For example "the 2026 T20 match engine". */
export function matchEngineName(modelId: string | null | undefined): string {
  if (!modelId) return "an engine the match did not record";
  return PLAIN[modelId] ?? "an engine this version does not know";
}

/** How far the engine has been checked against real cricket, in one honest sentence. */
export function matchEngineHonesty(modelId: string | null | undefined): string {
  if (modelId?.startsWith("calibrated-t20-")) return "It is modelled on real men's T20 internationals but is not fully calibrated.";
  if (modelId?.startsWith("calibrated-odi-")) return "It is modelled on real men's one-day internationals but is not fully calibrated.";
  return "It has not been calibrated against real cricket.";
}
