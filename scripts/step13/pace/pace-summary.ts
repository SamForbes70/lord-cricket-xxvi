/**
 * Bowling speed and stamina trial: reads pace-measure.ts output files and prints the measures of
 * docs/pavilion/step13/PACE_TRIAL_PASS_MARKS.md. RESEARCH ONLY.
 *
 *   node --import tsx scripts/step13/pace/pace-summary.ts <file.json> [<file.json> ...]
 *
 * Blocks of the same arm are joined. Intervals are 95%, from the paired differences where both arms play the same seeds.
 */
import { readFileSync } from "node:fs";
import type { MatchSummary } from "./pace-measure.js";

const arms = new Map<string, MatchSummary[]>();
for (const path of process.argv.slice(2)) {
  const file = JSON.parse(readFileSync(path, "utf8")) as { arms: Record<string, MatchSummary[]> };
  for (const [arm, rows] of Object.entries(file.arms)) { const name = arm.replace(/^balls:/, ""); arms.set(name, [...(arms.get(name) ?? []), ...rows]); }
}
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const interval = (xs: readonly number[]) => { const m = mean(xs), sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)); return [m, 1.96 * sd / Math.sqrt(xs.length)] as const; };
const show = (xs: readonly number[], scale = 1, digits = 2) => { const [m, h] = interval(xs); return `${(m * scale).toFixed(digits)} (${((m - h) * scale).toFixed(digits)} to ${((m + h) * scale).toFixed(digits)})`; };
const first = (r: MatchSummary) => r.innings[0]!.runs, wickets = (r: MatchSummary) => r.innings[0]!.wickets;
const chase = (r: MatchSummary) => (r.winner === null ? 0.5 : r.winner === r.innings[1]!.team ? 1 : 0);
const won = (r: MatchSummary) => (r.winner === null ? 0.5 : r.winner === r.tested ? 1 : 0);
function paired(a: string, b: string, value: (r: MatchSummary) => number): number[] {
  const left = new Map(arms.get(a)!.map((r) => [`${r.seed}|${r.tested ?? ""}`, r]));
  // Only seeds both arms played.
  return arms.get(b)!.flatMap((r) => { const other = left.get(`${r.seed}|${r.tested ?? ""}`); return other ? [value(r) - value(other)] : []; });
}
for (const [arm, rows] of arms) {
  const effort: Record<string, number> = {};
  for (const r of rows) for (const [k, n] of Object.entries(r.effort)) effort[k] = (effort[k] ?? 0) + n;
  const total = Object.values(effort).reduce((x, y) => x + y, 0);
  const share = (k: "quick" | "other") => { const n = rows.reduce((a, r) => a + r.contact[k][0], 0); return n ? `${((100 * rows.reduce((a, r) => a + r.contact[k][1], 0)) / n).toFixed(1)}% of ${n}` : "none"; };
  console.log(`${arm}: ${rows.length} matches; first innings ${mean(rows.map(first)).toFixed(1)} for ${mean(rows.map(wickets)).toFixed(2)}; chases won ${(100 * mean(rows.map(chase))).toFixed(1)}%; `
    + `effort ${["CONSERVE", "NORMAL", "MAXIMUM"].map((k) => `${k} ${((100 * (effort[k] ?? 0)) / total).toFixed(0)}%`).join(" ")}; pace misses and edges at 160+ ${share("quick")}, below ${share("other")}`);
  const spells = rows.flatMap((r) => (r.spell ? [r.spell] : []));
  if (spells.length) {
    const balls = spells.reduce((a, s) => a + s.balls, 0), hist: Record<number, number> = {};
    for (const s of spells) hist[s.fastOvers] = (hist[s.fastOvers] ?? 0) + 1;
    const after = (n: number) => { const xs = spells.flatMap((s) => (s.staminaAfterFast[n] === undefined ? [] : [s.staminaAfterFast[n]! / 100])); return xs.length ? `${mean(xs).toFixed(0)}%` : "-"; };
    console.log(`  tested bowler: ${(balls / 6 / spells.length).toFixed(2)} overs, ${((6 * spells.reduce((a, s) => a + s.runs, 0)) / balls).toFixed(2)} an over, ${(spells.reduce((a, s) => a + s.wickets, 0) / spells.length).toFixed(2)} wickets; `
      + `overs reaching 160 ${JSON.stringify(hist)}; stamina when next on after the 1st, 2nd, 3rd of them ${after(0)}, ${after(1)}, ${after(2)}`);
  }
  console.log(`  most overs reaching 160 by one bowler ${Math.max(...rows.map((r) => r.mostFastOvers))}; lowest stamina ${Math.min(...rows.map((r) => r.lowestStamina)) / 100}%`);
  if (arm.startsWith("always-")) {
    // The two plays of a seed are not independent, so the interval comes from their average.
    const seeds = new Map<string, number[]>();
    for (const r of rows) seeds.set(r.seed, [...(seeds.get(r.seed) ?? []), 1 - won(r)]);
    console.log(`  by seed, a tie as half ${show([...seeds.values()].map(mean), 100, 1)}`);
    const d = rows.filter((r) => r.winner !== null).map((r) => (r.winner === r.tested ? 0 : 1)); console.log(`  M3 captain's share of ${d.length} decided matches ${show(d, 100, 1)}`);
  }
}
const compare = (label: string, a: string, b: string) => {
  if (!arms.has(a) || !arms.has(b)) return;
  console.log(`${label}: ${b} minus ${a}: first innings ${show(paired(a, b, first))}; wickets ${show(paired(a, b, wickets))}; chases won ${show(paired(a, b, chase), 100, 1)}`);
};
compare("M1", "old", "plain"); compare("  (all bowlers)", "old", "new"); compare("M5", "new", "unwatched");
for (const b of ["swap-express", "swap-fearsome"]) if (arms.has(b) && arms.has("swap-base")) console.log(`M2 ${b} minus swap-base: wins in 100 ${show(paired("swap-base", b, won), 100, 1)}`);
