/**
 * Works out the tier factors and marks F1 to F4 from tier-factors-measure.ts's rows
 * (docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md sections 2 and 3).
 *
 *   node --import tsx scripts/step13/hall/tier-factors-summary.ts <rows.jsonl>
 */
import { readFileSync } from "node:fs";
import { PAVILION_DISCIPLINES, type PavilionDiscipline } from "@lcxxvi/projections";
import type { Level, WorldRow } from "./tier-factors-measure.js";

const rows = readFileSync(process.argv[2]!, "utf8").trim().split("\n").map((l) => JSON.parse(l) as WorldRow);
const mean = (xs: readonly number[]) => xs.reduce((n, x) => n + x, 0) / xs.length;
const error = (xs: readonly number[]) => Math.sqrt(xs.reduce((n, x) => n + (x - mean(xs)) ** 2, 0) / (xs.length - 1) / xs.length);
const others: readonly Level[] = ["tier-2", "tier-3", "international"], main: readonly PavilionDiscipline[] = ["BATTING", "BOWLING"];
const read = (r: WorldRow, l: Level, d: PavilionDiscipline) => { const a = (1000 * r.a[l][d].points) / r.a[l][d].weight, b = (1000 * r.b[l][d].weight) / r.b[l][d].points; return { a, b, f: Math.sqrt(a * b) }; };
const mark = (name: string, ok: boolean, text: string) => console.log(`${name} ${ok ? "PASS" : "FAIL"} ${text}`);
console.log(`${rows.length} worlds: ${rows.map((r) => `${r.career}:${r.season}`).join(" ")}`);
const got = new Map<string, { mean: number; error: number; frozen: number }>();
for (const l of others) {
  for (const d of PAVILION_DISCIPLINES) {
    const all = rows.map((r) => read(r, l, d)), f = all.map((x) => x.f), m = mean(f), e = error(f);
    got.set(`${l} ${d}`, { mean: m, error: e, frozen: Math.abs(m - 1000) < 2 * e ? 1000 : Math.round(m / 10) * 10 });
    console.log(`${l.padEnd(13)} ${d.padEnd(8)} factor ${m.toFixed(0)} error ${e.toFixed(1)} A ${mean(all.map((x) => x.a)).toFixed(0)} 1/B ${mean(all.map((x) => x.b)).toFixed(0)} worlds ${f.map((x) => x.toFixed(0)).join(" ")}`);
  }
  const four = PAVILION_DISCIPLINES.map((d) => got.get(`${l} ${d}`)!), m = mean(four.map((x) => x.frozen)), one = four.every((x) => Math.abs(x.frozen - m) <= 30);
  console.log(`${l} frozen: ${one ? `one number, ${Math.round(m / 10) * 10}` : PAVILION_DISCIPLINES.map((d, i) => `${d} ${four[i]!.frozen}`).join(", ")}`);
}
const g = (l: Level, d: PavilionDiscipline) => got.get(`${l} ${d}`)!;
const over = others.flatMap((l) => PAVILION_DISCIPLINES.filter((d) => g(l, d).error > (d === "KEEPING" ? 50 : 30)).map((d) => `${l} ${d} ${g(l, d).error.toFixed(0)}`));
mark("F1", over.length === 0, over.join(", ") || `largest error ${Math.max(...[...got.values()].map((x) => x.error)).toFixed(1)}`);
mark("F2", main.every((d) => g("tier-3", d).mean < g("tier-2", d).mean && g("tier-2", d).mean < 1000 && g("international", d).mean > 1000), main.map((d) => `${d} ${others.map((l) => g(l, d).mean.toFixed(0)).join(" ")}`).join("; "));
const at = (n: number, l: Level, d: PavilionDiscipline) => mean(rows.filter((r) => r.season === n).map((r) => read(r, l, d).f));
const drift = others.flatMap((l) => main.map((d) => ({ l, d, by: at(8, l, d) - at(1, l, d) })));
mark("F3", drift.every((x) => Math.abs(x.by) <= 60), drift.map((x) => `${x.l} ${x.d} ${x.by.toFixed(0)}`).join(", "));
// Section 6: for V27 each reading is taken against what the average player of that par's own level scores.
const own = (r: WorldRow, l: Level, d: PavilionDiscipline) => (r.own ? r.own[l][d].points / r.own[l][d].weight : 1);
const gap = others.flatMap((l) => main.map((d) => ({ l, d, by: mean(rows.map((r) => read(r, l, d).a / own(r, "tier-1", d))) - mean(rows.map((r) => read(r, l, d).b * own(r, l, d))) })));
mark("F4", gap.every((x) => Math.abs(x.by) <= 80), gap.map((x) => `${x.l} ${x.d} ${x.by.toFixed(0)}`).join(", "));
