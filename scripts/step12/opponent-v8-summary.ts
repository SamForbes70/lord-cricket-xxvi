/**
 * Owner item 283 (docs/pavilion/step12/OPPONENT_CHASE_V8.md): summarises the working files of opponent-v8-measure.ts.
 *
 *   node --import tsx scripts/step12/opponent-v8-summary.ts <summary.json> <working file>...
 *
 * Files of one place and tag are joined. Every chase of a first innings is the same chase, so gains are paired.
 * Intervals are normal 95% intervals over chases.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { V8Row } from "./opponent-v8-measure.js";

const [out, ...files] = process.argv.slice(2);
if (!out || files.length === 0) throw new Error("usage: opponent-v8-summary.ts <summary.json> <working file>...");
const groups = new Map<string, { model: string; rows: V8Row[] }>();
for (const path of files) {
  const file = JSON.parse(readFileSync(path, "utf8")) as { place: string; tag: string; model: string; rows: V8Row[] }, key = `${file.place}:${file.tag}`;
  const had = groups.get(key);
  if (had) had.rows.push(...file.rows); else groups.set(key, { model: file.model, rows: [...file.rows] });
}
const r = (x: number) => Math.round(x * 100) / 100;
function mean(xs: readonly number[], scale = 1) {
  const n = xs.length;
  if (n < 2) return { n, mean: n ? r(xs[0]! * scale) : null, low: null, high: null };
  const m = xs.reduce((a, b) => a + b, 0) / n, half = 1.96 * Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) / n);
  return { n, mean: r(m * scale), low: r((m - half) * scale), high: r((m + half) * scale) };
}
const BANDS: readonly [string, number, number][] = [["under 130", 0, 129], ["130 to 149", 130, 149], ["150 to 169", 150, 169], ["170 to 189", 170, 189], ["190 or more", 190, 999]];
const report: Record<string, unknown> = {};
for (const [key, { model, rows }] of groups) {
  const ids = new Set(rows.map((x) => `${x.block}:${x.fixture}`));
  if (ids.size !== rows.length) throw new Error(`${key} repeats a chase`);
  const names = Object.keys(rows[0]!.arms);
  report[key] = {
    model, chases: rows.length,
    arms: Object.fromEntries(names.map((name) => {
      const at = (row: V8Row) => row.arms[name]!;
      const against = name.endsWith("-d") ? "now-d" : "now";
      return [name, {
        wonPercent: mean(rows.map((x) => at(x).won), 100),
        gainPoints: name !== against && names.includes(against) ? mean(rows.map((x) => at(x).won - x.arms[against]!.won), 100) : null,
        gainOverMatchAwarePoints: !name.endsWith("-d") && !name.startsWith("now") && names.includes("now-aware") ? mean(rows.map((x) => at(x).won - x.arms["now-aware"]!.won), 100) : null,
        allOutPercent: mean(rows.map((x) => (at(x).wickets === 10 ? 1 : 0)), 100), runs: mean(rows.map((x) => at(x).runs)),
        wonPercentByTarget: Object.fromEntries(BANDS.map(([band, low, high]) => [band, mean(rows.filter((x) => x.target >= low && x.target <= high).map((x) => at(x).won), 100)])),
      }];
    })),
  };
}
writeFileSync(out, JSON.stringify({ version: "LC_OPPONENT_CHASE_V8_SUMMARY_V1", report }, null, 1) + "\n");
for (const [key, value] of Object.entries(report)) for (const [name, a] of Object.entries((value as { arms: Record<string, Record<string, unknown>> }).arms))
  console.log(key, name, "won", JSON.stringify(a.wonPercent), "gain", JSON.stringify(a.gainPoints), "all out", JSON.stringify((a.allOutPercent as { mean: number }).mean));
