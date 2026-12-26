/**
 * Ball choice trial: reads ball-measure.ts and ball-probe.ts output and prints the measures of the pass marks. RESEARCH ONLY.
 *
 *   node --import tsx scripts/step13/balls/ball-summary.ts <file.json> [...]
 *
 * Blocks of one arm or mode are joined. Intervals are 95%: by seed where a seed is played both ways round, paired where
 * two arms play the same seeds. B12's arms, and Halen Orinmere's overs and overs at 160 (B14), are read by pace-summary.ts, which takes the same files.
 */
import { readFileSync } from "node:fs";
import { releaseSetupFor } from "../../stage-c/t2004/t2004-release.js";
import { seededCase } from "../../tactical-directives/td-game.js";
import type { BallSummary } from "./ball-measure.js";
import { startOf, type Cell, type ProbeOut } from "./ball-probe.js";

const arms = new Map<string, BallSummary[]>(), probes = new Map<string, Map<string, Cell>>(), limits = new Map<string, number>();
for (const path of process.argv.slice(2)) {
  const file = JSON.parse(readFileSync(path, "utf8")) as { balls?: Record<string, BallSummary[]>; limits?: Record<string, number> } & Partial<ProbeOut>;
  for (const [arm, rows] of Object.entries(file.balls ?? {})) arms.set(arm, [...(arms.get(arm) ?? []), ...rows]);
  for (const [arm, bp] of Object.entries(file.limits ?? {})) limits.set(arm, Math.max(limits.get(arm) ?? 0, bp));
  if (file.mode) { const cells = probes.get(file.mode) ?? new Map<string, Cell>(); probes.set(file.mode, cells); for (const [k, c] of Object.entries(file.cells!)) { const t = cells.get(k) ?? [0, 0, 0]; cells.set(k, [t[0] + c[0], t[1] + c[1], t[2] + c[2]]); } }
}
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const half = (xs: readonly number[]) => { const m = mean(xs); return 1.96 * Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1) / xs.length); };
const show = (xs: readonly number[], scale = 1, digits = 2) => `${(mean(xs) * scale).toFixed(digits)} (${((mean(xs) - half(xs)) * scale).toFixed(digits)} to ${((mean(xs) + half(xs)) * scale).toFixed(digits)})`;
const first = (r: BallSummary) => r.innings[0]!.runs, wickets = (r: BallSummary) => r.innings[0]!.wickets, chase = (r: BallSummary) => (r.winner === null ? 0.5 : r.winner === r.innings[1]!.team ? 1 : 0);

const sideWon = (r: BallSummary) => (r.winner === null ? 0.5 : r.winner === r.tested ? 1 : 0);
for (const [arm, rows] of arms) {
  console.log(`${arm}: ${rows.length} matches; first innings ${mean(rows.map(first)).toFixed(1)} for ${mean(rows.map(wickets)).toFixed(2)}; chases won ${(100 * mean(rows.map(chase))).toFixed(1)}%`);
  const largest = rows.map((r) => r.largest).sort((a, b) => Math.abs(b.bp) - Math.abs(a.bp))[0]!;
  if (largest.bp !== 0) console.log(`  B10 largest total ${largest.bp} (${largest.where})`);
  if (arm.startsWith("v-")) {
    const seeds = new Map<string, number[]>(), decided = rows.filter((r) => r.winner !== null);
    for (const r of decided) seeds.set(r.seed, [...(seeds.get(r.seed) ?? []), r.winner === r.tested ? 1 : 0]);
    console.log(`  the tested side wins ${(100 * mean(decided.map((r) => (r.winner === r.tested ? 1 : 0)))).toFixed(1)}% of ${decided.length} decided; by seed ${show([...seeds.values()].map(mean), 100, 1)}`);
  }
  if (arm.startsWith("halen-")) console.log(`  B14 his side wins ${show(rows.map(sideWon), 100, 1)}`);
  if (arm === "new" || arm === "unwatched" || (arm.startsWith("halen-") && arm !== "halen-without")) {
    const total = new Map<string, number[]>(), setUps = [0, 0], surprise = new Map<string, number[]>();
    for (const r of rows) {
      for (const [k, v] of Object.entries(r.balls)) total.set(k, v.map((x, i) => x + (total.get(k)?.[i] ?? 0)));
      setUps[0]! += r.setUps[0]; setUps[1]! += r.setUps[1];
      for (const [k, v] of Object.entries(r.surprise)) surprise.set(k, v.map((x, i) => x + (surprise.get(k)?.[i] ?? 0)));
    }
    const all = [...total.values()].reduce((a, v) => a + v[0]!, 0), taken = [...total.values()].reduce((a, v) => a + v[4]!, 0);
    for (const [k, v] of [...total].sort((a, b) => b[1][0]! - a[1][0]!)) console.log(`    ${k.padEnd(20)} ${((100 * v[0]!) / all).toFixed(1).padStart(5)}% of balls, came out ${((100 * v[1]!) / v[0]!).toFixed(0)}%, fooled ${((100 * v[2]!) / v[0]!).toFixed(0)}, picked ${((100 * v[3]!) / v[0]!).toFixed(0)}, ${((100 * v[4]!) / taken).toFixed(1)}% of wickets, ${((6 * v[5]!) / v[0]!).toFixed(2)} an over`);
    const sum = (i: number) => (100 * [...total.values()].reduce((a, v) => a + v[i]!, 0)) / all;
    console.log(`    all: came out ${sum(1).toFixed(1)}%, fooled ${sum(2).toFixed(1)}, picked ${sum(3).toFixed(1)}; set-up wickets ${((100 * setUps[1]!) / setUps[0]!).toFixed(1)}% of ${setUps[0]}`);
    for (const [k, v] of [...surprise].sort()) console.log(`    ${k}: fooled ${((100 * v[1]!) / v[0]!).toFixed(1)}% of ${v[0]}`);
  }
}
for (const [arm, bp] of limits) console.log(`${arm}: B10 largest total ${bp}`);
const compare = (label: string, a: string, b: string) => {
  if (!arms.has(a) || !arms.has(b)) return;
  const left = new Map(arms.get(a)!.map((r) => [r.seed, r])), pairs = arms.get(b)!.flatMap((r) => { const o = left.get(r.seed); return o ? [[o, r] as const] : []; });
  const d = (f: (r: BallSummary) => number) => pairs.map(([x, y]) => f(y) - f(x));
  console.log(`${label} ${b} minus ${a}: first innings ${show(d(first))}; wickets ${show(d(wickets))}; chases won ${show(d(chase), 100, 1)}`);
};
compare("B1", "old", "new"); compare("B1", "speed", "new"); compare("(speed model)", "old", "speed"); compare("B7b", "new", "unwatched");
if (arms.has("untouched") && arms.has("new")) {
  const ours = new Map(arms.get("new")!.map((r) => [r.seed, r.fingerprint])), rows = arms.get("untouched")!;
  console.log(`B7a: ${rows.filter((r) => r.fingerprint !== undefined && ours.get(r.seed) === r.fingerprint).length} of ${rows.length} matches identical ball for ball`);
}
for (const other of ["halen-ordinary", "halen-present", "halen-without"]) if (arms.has("halen-160") && arms.has(other)) {
  const left = new Map(arms.get(other)!.map((r) => [r.seed, sideWon(r)])), d = arms.get("halen-160")!.flatMap((r) => (left.has(r.seed) ? [sideWon(r) - left.get(r.seed)!] : []));
  console.log(`B14 halen-160 minus ${other}: his side's wins in 100 ${show(d, 100, 1)}, ${d.length} matches`);
}

const cellLine = (c: Cell, scale = 1, digits = 2) => { const m = c[1] / c[0], h = 1.96 * Math.sqrt(Math.max(0, c[2] / c[0] - m * m) / c[0]); return `${(m * scale).toFixed(digits)} (${((m - h) * scale).toFixed(digits)} to ${((m + h) * scale).toFixed(digits)}), ${c[0]} balls`; };
const join = (cells: readonly Cell[]): Cell => cells.reduce<Cell>((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0]);
/** The three grounds with most and least of something, among the frozen set-ups. */
function ends(what: "turnBp" | "seamBp"): { most: Set<number>; least: Set<number> } {
  const grounds = new Map<string, number>();
  for (let i = 0; i < 100; i += 1) { const pitch = startOf(releaseSetupFor(seededCase(i, 250))); grounds.set(JSON.stringify([pitch.turnBp, pitch.seamBp]), pitch[what]); }
  const sorted = [...grounds.values()].sort((a, b) => b - a);
  return { most: new Set(sorted.slice(0, 3)), least: new Set(sorted.slice(-3)) };
}
for (const [mode, cells] of probes) {
  console.log(`probe ${mode}`);
  if (mode === "places") {
    const turn = ends("turnBp"), seam = ends("seamBp"), rows = new Map<string, Map<string, Cell[]>>();
    for (const [key, c] of cells) {
      const [ball, raw] = key.split("|") as [string, string], ground = raw.match(/^ground (turn|seam) (\d+)$/);
      let place: string | null = raw;
      if (ground) { const e = ground[1] === "turn" ? turn : seam, v = Number(ground[2]); place = e.most.has(v) ? "good" : e.least.has(v) ? "poor" : null; }
      if (place) { const r = rows.get(ball) ?? new Map<string, Cell[]>(); rows.set(ball, r); r.set(place, [...(r.get(place) ?? []), c]); }
    }
    for (const [ball, r] of [...rows].sort()) console.log(`  ${ball.padEnd(16)} good ${r.has("good") ? cellLine(join(r.get("good")!)) : "-"}; poor ${r.has("poor") ? cellLine(join(r.get("poor")!)) : "-"}; anywhere ${cellLine(join(r.get("anywhere") ?? [[0, 0, 0]]))}`);
  } else if (mode === "repeat" || mode === "conditions") {
    const m = (k: string) => cells.get(k)![1] / cells.get(k)![0], logit = (p: number) => Math.log(p / (1 - p));
    if (mode === "repeat") { for (const g of ["all", "full or good", "yorker or short"]) if (cells.has(`${g}|same`)) console.log(`  B4 ${g}: odds third the same against after two others ${Math.exp(logit(m(`${g}|same`)) - logit(m(`${g}|varied`))).toFixed(3)}, ${cells.get(`${g}|same`)![0]} balls (${(100 * m(`${g}|same`)).toFixed(1)}% and ${(100 * m(`${g}|varied`)).toFixed(1)}%)`);
    } else {
      const gain = (on: Cell, off: Cell) => logit(on[1] / on[0]) - logit(off[1] / off[0]);
      const early = gain(cells.get("swing|overs 1 to 3|on")!, cells.get("swing|overs 1 to 3|off")!), late = gain(cells.get("swing|overs 10 to 15|on")!, cells.get("swing|overs 10 to 15|off")!);
      console.log(`  B6 swing: gain ${early.toFixed(3)} in overs 1 to 3 (${cells.get("swing|overs 1 to 3|on")![0]}), ${late.toFixed(3)} in overs 10 to 15 (${cells.get("swing|overs 10 to 15|on")![0]}); ${(early / late).toFixed(2)} times`);
      // The pitch changes a little as it is bowled on, so grounds are grouped by the nearest starting value.
      const e = ends("turnBp"), all = [...new Set([...e.most, ...e.least])], pick = (which: Set<number>, on: string) => join([...cells].filter(([k]) => { const [a, t, b] = k.split("|"); if (a !== "turn" || b !== on) return false; const v = Number(t), near = all.reduce((x, y) => (Math.abs(y - v) < Math.abs(x - v) ? y : x)); return which.has(near) && Math.abs(near - v) <= 60; }).map(([, c]) => c));
      const most = gain(pick(e.most, "on"), pick(e.most, "off")), least = gain(pick(e.least, "on"), pick(e.least, "off"));
      console.log(`  B6 turn: gain ${most.toFixed(3)} on the most turning grounds (${pick(e.most, "on")[0]}), ${least.toFixed(3)} on the least (${pick(e.least, "on")[0]}); ${(most / least).toFixed(2)} times`);
    }
  } else for (const [k, c] of [...cells].sort()) console.log(`  ${k.padEnd(40)} ${cellLine(c, mode === "tables" && k.startsWith("mass") ? 100 : 1)}`);
}
