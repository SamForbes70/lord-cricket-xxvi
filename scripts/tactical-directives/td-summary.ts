/**
 * P1 item 3 research: pair each directive arm with the baseline and summarise.
 *
 *   node --import tsx scripts/tactical-directives/td-summary.ts <raw-dir> <model> <out.json>
 *
 * For each directive match (seed s, directive on side T) the baseline match is the same seed with no directive. Both
 * share every random address until the plans diverge, so paired differences are tight. Reported per arm:
 *  - T's share of decided matches, 95% Wilson interval (50% is "no effect": the baseline is symmetric);
 *  - paired change in T's match points (win 1, tie or no result 0.5, loss 0), and in T's runs for, runs against,
 *    wickets lost and wickets taken, mean and 95% normal interval;
 *  - mechanism rates (ratio of sums, 95% match-bootstrap interval with a fixed-seed resampler) for the arm and baseline.
 * Deterministic. RESEARCH ONLY.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { ArmRecord } from "./td-measure.js";
import type { TeamStats } from "./td-game.js";

type ArmFile = { arm: string; area: string; description: string; model: string; matches: number; records: ArmRecord[] };

export function wilson(k: number, n: number): [number, number] {
  if (n === 0) return [0, 0];
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d, half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [+(100 * (centre - half)).toFixed(1), +(100 * (centre + half)).toFixed(1)];
}
export function meanInterval(xs: readonly number[], digits = 2): { mean: number; ci95: [number, number] } {
  const n = xs.length, mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / Math.max(1, n - 1));
  const half = (1.96 * sd) / Math.sqrt(n);
  const r = (v: number) => +v.toFixed(digits);
  return { mean: r(mean), ci95: [r(mean - half), r(mean + half)] };
}
/** A small deterministic generator (mulberry32) for the bootstrap; never used by the game. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Ratio of sums num/den over matches, scaled, with a 95% percentile bootstrap over matches (1,000 resamples). */
export function ratio(pairs: readonly [number, number][], scale: number, digits = 2): { value: number | null; ci95: [number, number] | null } {
  const sum = (ps: readonly [number, number][]) => ps.reduce((a, [n, d]) => [a[0] + n, a[1] + d] as [number, number], [0, 0] as [number, number]);
  const [n, d] = sum(pairs);
  if (d === 0) return { value: null, ci95: null };
  const rng = mulberry32(20261202), stats: number[] = [];
  for (let b = 0; b < 1000; b += 1) {
    let sn = 0, sd = 0;
    for (let i = 0; i < pairs.length; i += 1) { const [x, y] = pairs[Math.floor(rng() * pairs.length)]!; sn += x; sd += y; }
    if (sd > 0) stats.push((scale * sn) / sd);
  }
  stats.sort((a, b) => a - b);
  const r = (v: number) => +v.toFixed(digits);
  return { value: r((scale * n) / d), ci95: [r(stats[Math.floor(0.025 * stats.length)]!), r(stats[Math.floor(0.975 * stats.length) - 1]!)] };
}

const points = (winner: string | null, team: string) => (winner === null ? 0.5 : winner === team ? 1 : 0);

export function summariseArm(arm: ArmFile, baseline: ArmFile) {
  const base = new Map(baseline.records.map((r) => [r.seed, r.record] as const));
  let wins = 0, losses = 0, other = 0;
  const d = { points: [] as number[], runsFor: [] as number[], runsAgainst: [] as number[], wicketsLost: [] as number[], wicketsTaken: [] as number[], margin: [] as number[] };
  const armT: TeamStats[] = [], baseT: TeamStats[] = [];
  for (const r of arm.records) {
    const t = r.directiveTeamId!, b = base.get(r.seed);
    if (!b) throw new Error(`no baseline for ${r.seed}`);
    const winner = r.record.winner;
    if (winner === null) other += 1; else if (winner === t) wins += 1; else losses += 1;
    const a = r.record.teams[t]!, z = b.teams[t]!;
    d.points.push(points(winner, t) - points(b.winner, t));
    d.runsFor.push(a.runsFor - z.runsFor); d.runsAgainst.push(a.runsAgainst - z.runsAgainst);
    d.wicketsLost.push(a.wicketsLost - z.wicketsLost); d.wicketsTaken.push(a.wicketsTaken - z.wicketsTaken);
    d.margin.push(a.runsFor - a.runsAgainst - (z.runsFor - z.runsAgainst));
    armT.push(a); baseT.push(z);
  }
  const both = (f: (s: TeamStats) => [number, number], scale: number) => ({ arm: ratio(armT.map(f), scale), baseline: ratio(baseT.map(f), scale) });
  const yorkers = (s: TeamStats): [number, number] => [s.executedLengthsDeathPace.YORKER ?? 0, Object.values(s.executedLengthsDeathPace).reduce((a, b) => a + b, 0)];
  const fullTosses = (s: TeamStats): [number, number] => [s.executedLengthsDeathPace.FULL_TOSS ?? 0, Object.values(s.executedLengthsDeathPace).reduce((a, b) => a + b, 0)];
  const kind = (k: string) => (s: TeamStats): [number, number] => [s.dismissalsTaken[k] ?? 0, 1];
  return {
    arm: arm.arm, area: arm.area, description: arm.description, matches: arm.records.length,
    directiveWins: wins, directiveLosses: losses, tiesOrNoResult: other,
    directiveWinPercentOfDecided: +((100 * wins) / (wins + losses)).toFixed(1), directiveWinPercent95: wilson(wins, wins + losses),
    pairedChange: {
      matchPoints: meanInterval(d.points, 3), runsFor: meanInterval(d.runsFor), runsAgainst: meanInterval(d.runsAgainst),
      wicketsLost: meanInterval(d.wicketsLost), wicketsTaken: meanInterval(d.wicketsTaken), runMargin: meanInterval(d.margin),
    },
    mechanism: {
      battingVsFifthBowler: { runsPerOver: both((s) => [s.battingVs.fifth.runs, s.battingVs.fifth.balls], 6), wicketsPer100Balls: both((s) => [s.battingVs.fifth.wickets, s.battingVs.fifth.balls], 100), ballsPerMatch: both((s) => [s.battingVs.fifth.balls, 1], 1) },
      battingVsStrongestBowler: { runsPerOver: both((s) => [s.battingVs.strongest.runs, s.battingVs.strongest.balls], 6), wicketsPer100Balls: both((s) => [s.battingVs.strongest.wickets, s.battingVs.strongest.balls], 100), ballsPerMatch: both((s) => [s.battingVs.strongest.balls, 1], 1) },
      battingVsOthers: { runsPerOver: both((s) => [s.battingVs.other.runs, s.battingVs.other.balls], 6), wicketsPer100Balls: both((s) => [s.battingVs.other.wickets, s.battingVs.other.balls], 100) },
      bowlingOvers1To15: { runsPerOver: both((s) => [s.bowlingEarly.runs, s.bowlingEarly.balls], 6), wicketsPer100Balls: both((s) => [s.bowlingEarly.wickets, s.bowlingEarly.balls], 100) },
      bowlingDeathPace: { runsPerOver: both((s) => [s.bowlingDeathPace.runs, s.bowlingDeathPace.balls], 6), wicketsPer100Balls: both((s) => [s.bowlingDeathPace.wickets, s.bowlingDeathPace.balls], 100),
        yorkerPercentOfExecuted: both(yorkers, 100), fullTossPercentOfExecuted: both(fullTosses, 100) },
      bowlingDeathAll: { runsPerOver: both((s) => [s.bowlingDeath.runs, s.bowlingDeath.balls], 6), wicketsPer100Balls: both((s) => [s.bowlingDeath.wickets, s.bowlingDeath.balls], 100) },
      perMatchTaken: { bowled: both(kind("BOWLED"), 1), lbw: both(kind("LBW"), 1), caught: both(kind("CAUGHT"), 1),
        wides: both((s) => [s.widesConceded, 1], 1), noBalls: both((s) => [s.noBallsConceded, 1], 1) },
    },
  };
}

const isMain = process.argv[1]?.endsWith("td-summary.ts");
if (isMain) {
  const [dir, model, out] = process.argv.slice(2);
  if (!dir || !model || !out) throw new Error("usage: td-summary.ts <raw-dir> <model> <out.json>");
  const read = (arm: string) => JSON.parse(readFileSync(`${dir}/${model}-${arm}.json`, "utf8")) as ArmFile;
  const baseline = read("baseline");
  const arms = ["target-fifth", "target-fifth-see-off-best", "line-off", "line-leg", "death-yorkers-all", "death-yorkers-none"];
  const results = arms.flatMap((a) => { try { return [summariseArm(read(a), baseline)]; } catch (e) { console.error(`${a}: ${(e as Error).message}`); return []; } });
  writeFileSync(out, JSON.stringify({ version: "LC_TACTICAL_DIRECTIVES_RESEARCH_V1", model, captain: "LC_T20_TACTICAL_CAPTAIN_V6",
    baselineMatches: baseline.records.length,
    design: "corpus seeds x repeats; each directive arm plays every seed twice (directive on each side); each directive match is paired with the baseline match of the same seed (captain V6 on both sides)",
    results }, null, 2) + "\n");
  for (const r of results) console.log(`${r.arm}: ${r.directiveWinPercentOfDecided}% ${JSON.stringify(r.directiveWinPercent95)} points ${JSON.stringify(r.pairedChange.matchPoints)} margin ${JSON.stringify(r.pairedChange.runMargin)}`);
}
