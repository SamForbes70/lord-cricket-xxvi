/**
 * Shared by scripts/rollout/rain-fixtures-from-main.ts (which wrote tests/fixtures/rollout-rain on main before the rain
 * rollout) and tests/unit/rollout-rain-compat.test.ts (which carries the same stored matches on with the current build).
 * Only data and functions that exist unchanged on both builds live here.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
export const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
export const worldManifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8")) as unknown;

export type FixtureRainMatch = {
  name: string;
  format: "T20" | "ODI";
  gameId: string;
  matchId: string;
  seed: string;
  groundId: string;
  teamIds: [string, string];
  rules: { rain: boolean; reviews: boolean };
  /** The stored record is written once the second innings has this many legal balls (mid-match). */
  stopAtSecondInningsBalls: number;
};

export const FIXTURE_RAIN_MATCHES: readonly FixtureRainMatch[] = [
  { name: "t20-rain", format: "T20", gameId: "rain-rollout5-t20", matchId: "rain-m-rollout5-t20", seed: "rain-rollout5-t20-seed-9", groundId: "ground-02", teamIds: ["team-01", "team-02"], rules: { rain: true, reviews: false }, stopAtSecondInningsBalls: 24 },
  { name: "t20-rain-reviews", format: "T20", gameId: "rain-rollout5-t20-drs", matchId: "rain-m-rollout5-t20-drs", seed: "rain-rollout5-t20-drs-seed", groundId: "ground-05", teamIds: ["team-03", "team-06"], rules: { rain: true, reviews: true }, stopAtSecondInningsBalls: 30 },
  { name: "t20-reviews", format: "T20", gameId: "rain-rollout5-t20-rev", matchId: "rain-m-rollout5-t20-rev", seed: "rain-rollout5-t20-rev-seed", groundId: "ground-07", teamIds: ["team-04", "team-08"], rules: { rain: false, reviews: true }, stopAtSecondInningsBalls: 18 },
  { name: "odi-rain", format: "ODI", gameId: "rain-rollout5-odi", matchId: "rain-m-rollout5-odi", seed: "rain-rollout5-odi-seed-11", groundId: "ground-03", teamIds: ["team-05", "team-07"], rules: { rain: true, reviews: false }, stopAtSecondInningsBalls: 6 },
];
