/**
 * Owner item 336 (docs/pavilion/step13/TIERED_CAPTAIN_TEST.md): judges the rows of tiered-captain-measure.ts by the marks
 * registered in section 1 of that page.
 *
 *   node --import tsx scripts/step13/tiered-captain/tiered-captain-summary.ts <summary.json> <rows.jsonl>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { CaptainRow } from "./tiered-captain-measure.js";

const [out, ...files] = process.argv.slice(2);
if (!out || files.length === 0) throw new Error("usage: tiered-captain-summary.ts <summary.json> <rows.jsonl>...");
const rows = files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as CaptainRow));
if (new Set(rows.map((x) => `${x.mode}|${x.block}|${x.fixture}`)).size !== rows.length) throw new Error("a fixture is repeated");

const r = (x: number) => Math.round(x * 100) / 100;
type Figure = { n: number; mean: number; low: number; high: number };
function mean(xs: readonly number[]): Figure {
  const n = xs.length, m = xs.reduce((a, b) => a + b, 0) / n, half = 1.96 * Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) / n);
  return { n, mean: r(m), low: r(m - half), high: r(m + half) };
}
const TIERS = ["all", 1, 2, 3] as const;
/** A figure for every tier together and for each. */
const byTier = (mode: CaptainRow["mode"], of: (x: CaptainRow) => number, tiers: readonly ("all" | number)[] = TIERS) =>
  Object.fromEntries(tiers.map((t) => [t, mean(rows.filter((x) => x.mode === mode && (t === "all" || x.tier === t)).map(of))])) as Record<string, Figure>;
const won = (arm: string) => (x: CaptainRow) => 100 * x.arms[arm]!.won;
const gain = (a: string, b: string) => (x: CaptainRow) => 100 * (x.arms[a]!.won - x.arms[b]!.won);
const head = (x: CaptainRow) => 50 * (x.arms["head-home"]!.won + x.arms["head-away"]!.won);
const runs = (arm: string, innings: number) => (x: CaptainRow) => x.arms[arm]!.innings[innings]![0];
const allOut = (arm: string) => (x: CaptainRow) => (x.arms[arm]!.innings[1]![1] === 10 ? 100 : 0);

const each = <T>(of: (tier: number) => T) => [1, 2, 3].map(of);
const summary: Record<string, unknown> = {}, marks: Record<string, boolean> = {};
if (rows.some((x) => x.mode === "played")) {
  const chase = byTier("played", gain("new", "now")), defaults = byTier("played", gain("new-d", "now-d")), whole = byTier("played", head);
  summary.played = {
    chasesWon: { V6: byTier("played", won("now")), V8: byTier("played", won("new")) }, chaseGain: chase,
    chasesWonAgainstDefaults: { V6: byTier("played", won("now-d")), V8: byTier("played", won("new-d")) }, chaseGainAgainstDefaults: defaults, V8WinsAgainstV6: whole,
    firstInnings: byTier("played", (x) => x.target! - 1), chaseAllOut: { V6: byTier("played", allOut("now")), V8: byTier("played", allOut("new")) },
  };
  marks["A1 chase gain above zero"] = chase.all!.low > 0;
  marks["A2 no tier's chase gain below zero"] = each((t) => chase[t]!.high >= 0).every(Boolean);
  marks["A3 not worse against defaults"] = defaults.all!.high >= 0;
  marks["A4 whole matches not below half"] = whole.all!.high >= 50;
}
if (rows.some((x) => x.mode === "alone")) {
  const whole = byTier("alone", head), live = byTier("played", (x) => x.target! - 1), first = { V2: byTier("alone", runs("V2", 0)), V3: byTier("alone", runs("V3", 0)) }, out3 = byTier("alone", allOut("V3"));
  summary.alone = {
    V3WinsAgainstV2: whole, firstInnings: first, secondInnings: { V2: byTier("alone", runs("V2", 1)), V3: byTier("alone", runs("V3", 1)) },
    secondInningsAllOut: { V2: byTier("alone", allOut("V2")), V3: out3 },
    homeWins: { V2: byTier("alone", won("V2")), V3: byTier("alone", won("V3")) },
  };
  marks["B1 V3 beats V2"] = whole.all!.low > 50 && each((t) => whole[t]!.high >= 50).every(Boolean);
  marks["B2 first innings nearer the played match"] = each((t) => Math.abs(first.V3[t]!.mean - live[t]!.mean) < Math.abs(first.V2[t]!.mean - live[t]!.mean)).every(Boolean);
  marks["B3 all out in no more than 30% of second innings"] = each((t) => out3[t]!.mean <= 30).every(Boolean);
}
if (rows.some((x) => x.mode === "cross")) {
  const decided = (arm: string, t: number) => { const x = rows.filter((y) => y.mode === "cross" && y.tier === t && y.arms[arm]!.won !== 0.5); return r((100 * x.filter((y) => y.arms[arm]!.won === 1).length) / x.length); };
  const share = Object.fromEntries([1, 2].map((t) => [`tier ${t} beats tier ${t + 1}`, { V2: decided("V2", t), V3: decided("V3", t), pairedChange: byTier("cross", gain("V3", "V2"), [t])[t]! }]));
  summary.cross = share;
  marks["B4 gap between tiers moves 3 points or less"] = Object.values(share).every((x) => Math.abs(x.V3 - x.V2) <= 3);
}
const blocks = Object.fromEntries((["played", "alone", "cross"] as const).map((m) => [m, new Set(rows.filter((x) => x.mode === m).map((x) => x.block)).size]));
writeFileSync(out, `${JSON.stringify({ version: "LC_TIERED_CAPTAIN_SUMMARY_V1", blocks, marks, ...summary }, null, 1)}\n`);
console.log(JSON.stringify({ blocks, marks }, null, 1));
