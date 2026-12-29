/**
 * ADR 052: the marks of docs/pavilion/step13/MOMENT_CONSEQUENCES_ODI.md, read from the rows odi-measure.ts wrote. Written and
 * committed before any measured row existed.
 *
 *   node --import tsx scripts/moments/odi-measure-summary.ts <rows.json> [more rows.json ...]
 */
import { readFileSync } from "node:fs";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import type { MatchMomentId } from "@lcxxvi/contracts";

type Line = { winner: number; runs: [number, number]; balls: [number, number]; moment: { over: number } | null };
type Row = { n: number; firstNamedBatsFirst: boolean; without: Line; with: { kind: string; size?: number; innings: 0 | 1; line: Line }[] };
const rows = process.argv.slice(2).flatMap((path) => JSON.parse(readFileSync(path, "utf8")) as Row[]);
/** A kind, or a kind with the size on trial: "OVERS_LOST", "OVERS_LOST 2". */
const label = (w: Row["with"][number]) => (w.size === undefined ? w.kind : `${w.kind} ${w.size}`);
if (new Set(rows.map((r) => r.n)).size !== rows.length) throw new Error("A_SEED_TWICE");

const KIND_OF: Partial<Record<MatchMomentId, string>> = { bees: "REST", balloon: "REST", tent: "REST", dog: "DAMP_BALL", sprinklers: "DAMP_BALL", toast: "OVERS_LOST", lights: "OVERS_LOST", car: "SCUFFED_PITCH" };
/** How often the game deals each kind in each innings, from 400,000 match names of the usual kind. */
const dealt = new Map<string, number>();
let withMoment = 0;
const names = 400_000;
for (let i = 0; i < names; i += 1) {
  const p = singleMatchMoment({ matchId: `match-${i.toString(16).padStart(24, "0")}`, format: "ODI", ground: "ground-01", teams: [{ id: "team-01" }, { id: "team-02" }] }).planned;
  if (!p) continue;
  withMoment += 1;
  const kind = KIND_OF[p.id];
  if (kind) dealt.set(`${kind}|${p.innings}`, (dealt.get(`${kind}|${p.innings}`) ?? 0) + 1);
}
const real = [...dealt.values()].reduce((a, b) => a + b, 0);

/** Mean and 95% interval, in points of winning chance for the side batting first. */
function shift(values: readonly number[]) {
  const n = values.length, mean = values.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)), half = (1.96 * sd) / Math.sqrt(n);
  return { mean: mean * 100, low: (mean - half) * 100, high: (mean + half) * 100 };
}
const text = (s: ReturnType<typeof shift>) => `${s.mean.toFixed(2)} (${s.low.toFixed(2)} to ${s.high.toFixed(2)})`;
const verdict = (s: ReturnType<typeof shift>, mark: number) => `${Math.abs(s.mean) <= mark ? "PASS" : "FAIL"}, ${s.low >= -mark && s.high <= mark ? "whole interval inside" : s.low > mark || s.high < -mark ? "whole interval outside" : "interval crosses the mark"}`;
const kinds = [...new Set(rows[0]!.with.map(label))], of = (r: Row, kind: string, innings: number) => r.with.find((w) => label(w) === kind && w.innings === innings)!.line;

console.log(`${rows.length} seeds, ${Math.min(...rows.map((r) => r.n))} to ${Math.max(...rows.map((r) => r.n))}. Without a moment the side batting first wins ${((rows.reduce((a, r) => a + r.without.winner, 0) / rows.length) * 100).toFixed(1)}%.`);
console.log(`The game: a moment in ${((withMoment / names) * 100).toFixed(2)}% of matches, one that counts in ${((real / names) * 100).toFixed(2)}%.`);
for (const kind of kinds) {
  for (const innings of [0, 1]) {
    const lines = rows.map((r) => of(r, kind, innings)), s = shift(rows.map((r, i) => lines[i]!.winner - r.without.winner));
    const mean = (f: (l: Line) => number) => lines.reduce((a, l, i) => a + f(l) - f(rows[i]!.without), 0) / rows.length;
    console.log(`B ${kind} innings ${innings + 1}: ${text(s)}; happened ${((lines.filter((l) => l.moment).length / rows.length) * 100).toFixed(1)}%, result changed ${((lines.filter((l, i) => l.winner !== rows[i]!.without.winner).length / rows.length) * 100).toFixed(1)}%, runs ${mean((l) => l.runs[0]).toFixed(1)} and ${mean((l) => l.runs[1]).toFixed(1)}, dealt ${(((dealt.get(`${kind.split(" ")[0]}|${innings}`) ?? 0) / real) * 100).toFixed(1)}%`);
  }
  const share = [0, 1].map((i) => dealt.get(`${kind.split(" ")[0]}|${i}`) ?? 0), all = share[0]! + share[1]!;
  const s = shift(rows.map((r) => [0, 1].reduce((a, i) => a + (share[i]! / all) * (of(r, kind, i).winner - r.without.winner), 0)));
  console.log(`MARK 1 ${kind}: ${text(s)} ${verdict(s, 2)}`);
}
// Marks 2 and 3 are about all kinds together, so a run of some kinds has none.
if (kinds.length < 4 || rows[0]!.with.some((w) => w.size !== undefined)) process.exit(0);
const every = rows.map((r) => kinds.reduce((a, kind) => a + [0, 1].reduce((b, i) => b + ((dealt.get(`${kind.split(" ")[0]}|${i}`) ?? 0) / real) * (of(r, kind, i).winner - r.without.winner), 0), 0));
const side = shift(every);
console.log(`MARK 2 side batting first: ${text(side)} ${verdict(side, 1)}`);
const club = shift(every.map((v, i) => (rows[i]!.firstNamedBatsFirst ? v : -v)));
console.log(`MARK 3 club named first: ${text(club)} ${verdict(club, 1)}`);
