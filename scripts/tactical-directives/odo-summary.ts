/**
 * One-day standing orders, stage 1 measurement: pair each arm of odo-measure.ts with its baseline and summarise.
 *
 *   node --import tsx scripts/tactical-directives/odo-summary.ts <raw-dir> <out.json>
 *
 * Reads every `<baseline>-*.jsonl` file of the directory (finished parts only). For each arm, the change for the side
 * with the orders against the same seed's baseline match: match points (win 1, tie or no result one half, loss 0), runs
 * and wickets of both sides. The two matches of a seed (orders on each side) are averaged first, so the 95% normal
 * interval is over seeds. Gate (design, section 6): `freeGain` when the match-point interval is wholly above zero;
 * `visible` when an interval for the side's own runs or wickets misses zero. MEASUREMENT ONLY.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { ODO_ARMS, ODO_FIRST_REPEAT, type OdoRecord } from "./odo-measure.js";
import { meanInterval } from "./td-summary.js";

const points = (winner: string | null, side: string) => (winner === null ? 0.5 : winner === side ? 1 : 0);
const METRICS = ["matchPoints", "ownRuns", "ownWicketsLost", "theirRuns", "theirWicketsLost"] as const;

export function summariseOdo(records: readonly OdoRecord[]) {
  const key = (r: OdoRecord) => `${r.baseline}:${r.match}:${r.side}`;
  const base = new Map(records.filter((r) => r.arm === "baseline").map((r) => [key(r), r]));
  if (base.size !== records.filter((r) => r.arm === "baseline").length) throw new Error("LC_ODO_DUPLICATE_BASELINE");
  const groups = new Map<string, OdoRecord[]>();
  for (const r of records) if (r.arm !== "baseline") groups.set(`${r.baseline}:${r.arm}`, [...(groups.get(`${r.baseline}:${r.arm}`) ?? []), r]);
  const arms = [...groups.values()].map((rows) => {
    const { arm, baseline } = rows[0]!;
    const seeds = new Map<number, number[][]>();
    let resultsChanged = 0, never = 0, wins = 0;
    for (const r of rows) {
      const b = base.get(key(r));
      if (!b) throw new Error(`LC_ODO_NO_BASELINE ${key(r)}`);
      const other = Object.keys(b.teams).find((t) => t !== r.side)!;
      const [me, was, them, theyWere] = [r.teams[r.side]!, b.teams[r.side]!, r.teams[other]!, b.teams[other]!];
      if (r.winner !== b.winner) resultsChanged += 1;
      if (r.winner === r.side) wins += 1;
      if (r.branch === null) never += 1;
      const change = [points(r.winner, r.side) - points(b.winner, r.side), me.runs - was.runs, me.wickets - was.wickets, them.runs - theyWere.runs, them.wickets - theyWere.wickets];
      seeds.set(r.match, [...(seeds.get(r.match) ?? []), change]);
    }
    if ([...seeds.values()].some((s) => s.length !== 2)) throw new Error(`LC_ODO_UNPAIRED ${baseline} ${arm}`);
    const change = Object.fromEntries(METRICS.map((name, k) => [name, meanInterval([...seeds.values()].map((s) => (s[0]![k]! + s[1]![k]!) / 2), 4)])) as Record<(typeof METRICS)[number], ReturnType<typeof meanInterval>>;
    const clear = ({ ci95: [low, high] }: { ci95: [number, number] }) => low > 0 || high < 0;
    return { baseline, arm, description: ODO_ARMS[arm]!.description, matches: rows.length, seeds: seeds.size, wins, resultsChanged, ordersNeverChangedAnything: never, change,
      freeGain: change.matchPoints.ci95[0] > 0, visible: clear(change.ownRuns) || clear(change.ownWicketsLost) };
  });
  return arms.sort((a, b) => (a.baseline + a.arm < b.baseline + b.arm ? -1 : 1));
}

if (process.argv[1]?.endsWith("odo-summary.ts")) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw new Error("usage: odo-summary.ts <raw-dir> <out.json>");
  const records = readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort()
    .flatMap((f) => readFileSync(`${dir}/${f}`, "utf8").trim().split("\n").map((line) => JSON.parse(line) as OdoRecord));
  const arms = summariseOdo(records);
  writeFileSync(out, JSON.stringify({ version: "LC_ONE_DAY_DIRECTIVES_STAGE1_SUMMARY_V1", model: "calibrated-odi-01", corpus: "tests/fixtures/t20/seed_corpus.json", firstRepeat: ODO_FIRST_REPEAT, arms }, null, 1) + "\n");
  for (const a of arms) {
    const f = (m: { mean: number; ci95: [number, number] }) => `${m.mean} [${m.ci95.join(", ")}]`;
    console.log(`${a.baseline} ${a.arm} n=${a.matches} pts ${f(a.change.matchPoints)} runs ${f(a.change.ownRuns)} wkts ${f(a.change.ownWicketsLost)}${a.freeGain ? " FREE GAIN" : ""}${a.visible ? "" : " NOT VISIBLE"}`);
  }
}
