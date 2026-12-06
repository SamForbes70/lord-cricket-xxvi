/**
 * Stage E research slice E6 (the sixth registered red-ball round, owner answer "1 please" of 6 December 2026): the
 * research red-ball captain rule `LC_E6_RESEARCH_RED5_CAPTAIN_V5`, its registered tuning grid and its fresh seeds.
 *
 * RESEARCH ONLY. Nothing here is reachable from the game; the game's captain (`adviseRed5Captain`,
 * LC_RED5_TACTICAL_CAPTAIN_V1), `tacticalRed5Step`, V2, V3 and V4 (scripts/stage-e/e2-captain.ts, e3-captain.ts,
 * e4-captain.ts) are not changed. Registered in docs/pavilion/stage-e/E6_RED_BALL_ROUND_6.md, Part A, before any V5
 * candidate was run. The model in every E6 arm is E5's f7 (`calibrated-red-ball-03`, fit-e5/g1-pack.json), unchanged.
 *
 * V5 is V4 at E4's chosen point p5 (`V4_GRID.p5`: first innings 450 with 6 down or 150 overs, cap 600; κ 3.5; big lead
 * 450; follow-on lead 250) with four constants changed and nothing else:
 *  - `firstOvers` (the first-innings overs trigger, O): fixed at 120 at registration (V4: 150);
 *  - `firstRuns` (the first-innings declaration score, A), tuned over 525 and 550 (V4: 450);
 *  - `followOnLead` (L), tuned over 275 and 300 (V4: 250);
 *  - `thirdRate` (κ), tuned over 2.5 and 3.0 (V4: 3.5).
 * The rules themselves are V3's (`v3ShouldDeclare`, `v3EnforceFollowOn`) through the same step (`researchCaptainStep`),
 * so V5 at V4's constants is V4 command for command at every state of a match (unit test).
 */
import type { Red5Command } from "@lcxxvi/contracts";
import type { Red5Session } from "@lcxxvi/simulation";
import { researchCaptainStep, v3Rules, type V3Params } from "./e3-captain.js";
import { V4_GRID } from "./e4-captain.js";
import { E5_EARLIER_ROUND_REPEATS, E5_FIT_REPEATS, E5_MEASUREMENT_REPEATS, E5_SMOKE_REPEAT } from "./e5-fit.js";

export const RESEARCH_CAPTAIN_V5 = "LC_E6_RESEARCH_RED5_CAPTAIN_V5" as const;

/** V4 as chosen in E4 (p5). */
export const V5_FROM_V4: V3Params = V4_GRID.p5!;

/** Fixed at registration (Part A, A2): the first-innings overs trigger O = 120 (V4: 150). Everything else not tuned is V4's. */
export const V5_FIXED = { firstOvers: 120 } as const;

/** The registered tuning grid (Part A, A3): 2 x 2 x 2 over A (firstRuns), L (followOnLead) and κ (thirdRate). */
export const V5_GRID: Readonly<Record<string, V3Params>> = Object.fromEntries(
  [525, 550].flatMap((firstRuns) => [275, 300].flatMap((followOnLead) => [2.5, 3.0].map((thirdRate) => ({ firstRuns, followOnLead, thirdRate })))).map((p, i) => [
    `q${i + 1}`, { ...V5_FROM_V4, ...V5_FIXED, ...p },
  ]),
);

/**
 * The registered choice (Part A, A5), committed and pushed before any measurement arm: q4 (A 525, L 300, κ 3.0, O 120),
 * the smallest J_cap among q1 to q8 on the tuning seeds (corpus repeats 70 to 73, f7) against real train
 * (docs/pavilion/stage-e/tune-e6/choice.json). `LC_E6_RESEARCH_RED5_CAPTAIN_V5` means V5 at these values.
 */
export const V5_CHOSEN_POINT: string | null = "q4";

/** A V5 grid point by id (q1 to q8). */
export function v5GridPoint(id: string): V3Params {
  const p = V5_GRID[id];
  if (!p) throw new Error(`UNKNOWN_V5_GRID_POINT ${id}`);
  return p;
}

/** The V5 captain with given constants: V3's rules through V3's step. */
export function researchCaptainV5Step(p: V3Params): (s: Red5Session) => Red5Command {
  const rules = v3Rules(p);
  return (s) => researchCaptainStep(s, rules);
}

/** The model of every E6 arm: E5's chosen candidate f7, unchanged. */
export const E6_MODEL_PACK = "docs/pavilion/stage-e/fit-e5/g1-pack.json" as const;

/** Corpus repeats that earlier red-ball rounds (E1 to E5) played game records on. */
export const E6_EARLIER_ROUND_REPEATS: readonly number[] = [
  ...E5_EARLIER_ROUND_REPEATS, ...E5_FIT_REPEATS, ...E5_MEASUREMENT_REPEATS, E5_SMOKE_REPEAT,
].sort((a, b) => a - b);
/** E6's fresh seeds (Part A, A6). None is in `E6_EARLIER_ROUND_REPEATS` (unit test). */
export const E6_TUNING_REPEATS: readonly number[] = [70, 71, 72, 73];
export const E6_MEASUREMENT_REPEATS: readonly number[] = [80, 81, 82, 83, 84, 85, 86, 87, 88, 89];
export const E6_SMOKE_REPEAT = 97;

/** Every repeat of a game file must lie in `allowed` (and so be fresh). `repeats` is the file's [first, last]. */
export function assertRepeatsIn(reps: readonly number[] | undefined, allowed: readonly number[], kind: string, path: string): void {
  if (!reps || reps.length !== 2) throw new Error(`NO_REPEATS ${path}`);
  for (let r = reps[0]!; r <= reps[1]!; r += 1) {
    if (E6_EARLIER_ROUND_REPEATS.includes(r)) throw new Error(`SEED_NOT_FRESH repeat ${r} in ${path}`);
    if (!allowed.includes(r)) throw new Error(`NOT_A_${kind}_REPEAT repeat ${r} in ${path}`);
  }
}
