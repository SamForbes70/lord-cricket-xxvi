/**
 * Stage E research slice E4 (the fourth registered red-ball round, owner approval "1a" of 5 December 2026): the research
 * red-ball captain rule `LC_E4_RESEARCH_RED5_CAPTAIN_V4` and its registered tuning grid.
 *
 * RESEARCH ONLY. Nothing here is reachable from the game; the game's captain (`adviseRed5Captain`,
 * LC_RED5_TACTICAL_CAPTAIN_V1), `tacticalRed5Step`, E2's V2 and E3's V3 (scripts/stage-e/e2-captain.ts, e3-captain.ts)
 * are not changed. Registered in docs/pavilion/stage-e/E4_RED_BALL_ROUND_4.md, Part A, before any V4 arm was run.
 *
 * V4 is V3 at E3's chosen point g4 (`V3_GRID.g4`) with two constants retuned and nothing else changed:
 *  - the follow-on lead at or above which the follow-on is enforced (`followOnLead`; V3: 300), and
 *  - the third-innings runs per remaining over (`thirdRate`, κ; V3: 3.0).
 * The rules themselves are V3's (`v3ShouldDeclare`, `v3EnforceFollowOn`) through the same step (`researchCaptainStep`),
 * so V4 at follow-on lead 300 and κ 3.0 is V3 command for command (unit test).
 */
import type { Red5Command } from "@lcxxvi/contracts";
import type { Red5Session } from "@lcxxvi/simulation";
import { researchCaptainStep, v3Rules, V3_GRID, type V3Params } from "./e3-captain.js";

export const RESEARCH_CAPTAIN_V4 = "LC_E4_RESEARCH_RED5_CAPTAIN_V4" as const;

/** V3 as chosen in E3 (g4): first innings 450 with 6 down or 150 overs, cap 600; κ 3.0; big lead 450; follow-on 300. */
export const V4_BASE: V3Params = V3_GRID.g4!;

/** The registered tuning grid (Part A, A3): follow-on lead 225 or 250, κ 3.0, 3.5 or 4.0; every other constant as V3. */
export const V4_GRID: Readonly<Record<string, V3Params>> = Object.fromEntries(
  [225, 250].flatMap((followOnLead) => [3.0, 3.5, 4.0].map((thirdRate) => ({ followOnLead, thirdRate }))).map((p, i) => [
    `p${i + 1}`, { ...V4_BASE, ...p },
  ]),
);

/**
 * The registered choice (Part A, A5), committed before any measurement arm: p5 (follow-on lead 250, κ 3.5), the
 * smallest J_cap among p1 to p6 on the tuning seeds (corpus repeats 30 to 33) against real train
 * (docs/pavilion/stage-e/tune-e4/choice.json). `LC_E4_RESEARCH_RED5_CAPTAIN_V4` means V4 at these values.
 */
export const V4_CHOSEN_POINT: string | null = "p5";

/** A V4 grid point by id (p1 to p6). */
export function v4GridPoint(id: string): V3Params {
  const p = V4_GRID[id];
  if (!p) throw new Error(`UNKNOWN_V4_GRID_POINT ${id}`);
  return p;
}

/** The V4 captain at one grid point: V3's rules with that point's constants. */
export function researchCaptainV4Step(p: V3Params): (s: Red5Session) => Red5Command {
  const rules = v3Rules(p);
  return (s) => researchCaptainStep(s, rules);
}

/** Corpus repeats (seed suffix `-e1r<r>`) that earlier red-ball rounds played game records on. */
export const EARLIER_ROUND_REPEATS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 20, 21, 22, 23, 90];
/** E4's fresh seeds (Part A, A6). None is in `EARLIER_ROUND_REPEATS` (unit test). */
export const E4_TUNING_REPEATS: readonly number[] = [30, 31, 32, 33];
export const E4_MEASUREMENT_REPEATS: readonly number[] = [40, 41, 42, 43, 44, 45, 46, 47, 48, 49];
export const E4_SMOKE_REPEAT = 95;

/**
 * The readiness test (Part A, A8), unchanged from E3 A8 except that the band floor cannot fall below E3's:
 * at least 5 of the 7 measures inside the real train 95% interval, and a headline band count against train of at least
 * max(31, the current captain's count on the same seeds less 2).
 */
export function readinessVerdict(insideOf7: number, trainWithin: number, currentCaptainTrainWithin: number): { floor: number; pass1: boolean; pass2: boolean; ready: boolean } {
  const floor = Math.max(31, currentCaptainTrainWithin - 2);
  const pass1 = insideOf7 >= 5, pass2 = trainWithin >= floor;
  return { floor, pass1, pass2, ready: pass1 && pass2 };
}
