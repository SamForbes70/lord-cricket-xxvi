/**
 * Owner item 343 (docs/pavilion/step13/TIERED_CAPTAIN_SEASONS.md): judges the rows of tiered-seasons-measure.ts by the
 * marks registered in section 1 of that page.
 *
 *   node --import tsx scripts/step13/tiered-captain/tiered-seasons-summary.ts <summary.json> <rows.jsonl>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { SeasonRow } from "./tiered-seasons-measure.js";

const [out, ...files] = process.argv.slice(2);
if (!out || files.length === 0) throw new Error("usage: tiered-seasons-summary.ts <summary.json> <rows.jsonl>...");
const rows = files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as SeasonRow));
const seeds = [...new Set(rows.map((x) => x.seed))].sort(), seasons = Math.max(...rows.map((x) => x.season));
const ARMS = ["V2", "V3"] as const;
type Arm = (typeof ARMS)[number];
const career = (arm: Arm, seed: string) => {
  const found = rows.filter((x) => x.arm === arm && x.seed === seed).sort((a, b) => a.season - b.season);
  if (found.length !== seasons || found.some((x, i) => x.season !== i + 1)) throw new Error(`${arm} ${seed} is not complete`);
  return found;
};
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const r = (x: number) => Math.round(x * 100) / 100;
/** One figure for each career, V2 then V3, and the paired change with a 95% interval over careers (Student's t). */
const T: Record<number, number> = { 2: 12.71, 3: 4.3, 4: 3.18, 5: 2.78, 6: 2.57, 7: 2.45, 8: 2.36, 9: 2.31, 10: 2.26, 11: 2.23, 12: 2.2 };
function compare(of: (c: SeasonRow[]) => number) {
  const [a, b] = ARMS.map((arm) => seeds.map((s) => of(career(arm, s)))) as [number[], number[]];
  const d = b.map((x, i) => x - a[i]!), m = mean(d), half = (T[d.length] ?? 1.96) * Math.sqrt(d.reduce((x, y) => x + (y - m) ** 2, 0) / (d.length - 1) / d.length);
  return { V2: r(mean(a)), V3: r(mean(b)), change: r(m), low: r(m - half), high: r(m + half) };
}
/** Clubs promoted into `tier` (1 or 2) that go straight back down, as a share of those promoted with a season after. */
const straightBack = (tier: number) => (c: SeasonRow[]) => {
  let promoted = 0, back = 0;
  for (let n = 0; n + 1 < c.length; n += 1) for (const club of c[n]!.next[tier - 1]!) {
    if (!c[n]!.finish[tier]!.includes(club)) continue;
    promoted += 1;
    if (c[n + 1]!.next[tier]!.includes(club)) back += 1;
  }
  return (100 * back) / promoted;
};
const last = (c: SeasonRow[]) => c.at(-1)!;
const figures = {
  tier1Champions: compare((c) => new Set(c.map((x) => x.finish[0]![0])).size),
  tier1MostTitles: compare((c) => Math.max(...[...new Set(c.map((x) => x.finish[0]![0]))].map((club) => c.filter((x) => x.finish[0]![0] === club).length))),
  championStrengthRank: [0, 1, 2].map((t) => compare((c) => mean(c.map((x) => x.championStrengthRank[t]!)))),
  straightBackDown: [1, 2].map((t) => compare(straightBack(t))),
  firstInnings: [0, 1, 2].map((t) => compare((c) => mean(c.map((x) => x.tiers[t]!.firstRuns)))),
  /** The last three seasons' first innings less the first three's. */
  firstInningsDrift: [0, 1, 2].map((t) => compare((c) => mean(c.slice(-3).map((x) => x.tiers[t]!.firstRuns)) - mean(c.slice(0, 3).map((x) => x.tiers[t]!.firstRuns)))),
  secondInningsAllOutPercent: [0, 1, 2].map((t) => compare((c) => (100 * c.reduce((a, x) => a + x.tiers[t]!.secondAllOut, 0)) / c.reduce((a, x) => a + x.tiers[t]!.played, 0))),
  lastSeasonBatting: [0, 1, 2].map((t) => compare((c) => last(c).level[t]!.batting)),
  lastSeasonBowling: [0, 1, 2].map((t) => compare((c) => last(c).level[t]!.bowling)),
  playSeconds: compare((c) => mean(c.map((x) => x.playSeconds))),
};
const v3 = rows.filter((x) => x.arm === "V3");
const marks = {
  "1 no negative balance, no ordinary player above 90": v3.every((x) => x.lowestBalanceK >= 0 && x.highestOrdinary <= 90),
  "2 tier levels within 1 rating point": [...figures.lastSeasonBatting, ...figures.lastSeasonBowling].every((x) => Math.abs(x.change) <= 1),
  "3 promoted clubs going straight back: within 10 points": figures.straightBackDown.every((x) => Math.abs(x.change) <= 10),
  "4 tier 1 titles: no club wins more than half on average, champions within 1.5": figures.tier1MostTitles.V3 <= seasons / 2 && Math.abs(figures.tier1Champions.change) <= 1.5,
  "5 the strong still win: champion's strength rank within 1 place": figures.championStrengthRank.every((x) => x.change <= 1),
  "6 scoring drift within 5 runs of today's": figures.firstInningsDrift.every((x) => Math.abs(x.change) <= 5),
  "7 time to play a season up by 25% or less": figures.playSeconds.V3 <= 1.25 * figures.playSeconds.V2,
};
writeFileSync(out, `${JSON.stringify({ version: "LC_TIERED_CAPTAIN_SEASONS_SUMMARY_V1", careers: seeds.length, seasons, marks, figures }, null, 1)}\n`);
console.log(JSON.stringify({ careers: seeds.length, seasons, marks, figures }, null, 1));
