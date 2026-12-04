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
  // ADR 045: the calibrated one-day model.
  "calibrated-odi-01": "calibrated one-day 2026",
});

/** For example "calibrated 2026 (calibrated-t20-03)". An unknown identifier is shown as it is. */
export function matchEngineLabel(modelId: string | null | undefined): string {
  if (!modelId) return "not recorded";
  const name = NAMES[modelId];
  return name ? `${name} (${modelId})` : modelId;
}
