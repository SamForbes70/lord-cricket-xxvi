/** Reads the rows of own-matches-measure.ts and judges marks C1, C2 and C4 of ADR 054. npx vite-node scripts/step13/careers/own-matches-summary.ts <rows.jsonl>... */
import { readFileSync } from "node:fs";
import type { OwnMatchRow } from "./own-matches-measure.js";

const rows = process.argv.slice(2).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as OwnMatchRow));
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const total = (at: 0 | 1 | 2, arm: "today" | "next") => (r: OwnMatchRow) => r[arm].reduce((a, i) => a + i[at], 0);
const careers = [...new Set(rows.map((r) => r.career))].sort();
/** The share by which the new engine differs, and its 95% interval over whole careers (t with one fewer than the careers). */
const T95 = [NaN, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365];
function change(at: 0 | 1 | 2) {
  const of = (list: OwnMatchRow[]) => (mean(list.map(total(at, "next"))) / mean(list.map(total(at, "today"))) - 1) * 100;
  const each = careers.map((c) => of(rows.filter((r) => r.career === c))), m = mean(each), half = (T95[each.length - 1] ?? 2.365) * Math.sqrt(mean(each.map((x) => (x - m) ** 2)) / (each.length - 1));
  return { today: mean(rows.map(total(at, "today"))), next: mean(rows.map(total(at, "next"))), percent: of(rows), low: of(rows) - half, high: of(rows) + half, each: each.map((x) => x.toFixed(1)) };
}
const seasons = new Set(rows.map((r) => `${r.career}|${r.season}`)).size, overturned = mean(rows.map((r) => r.overturned));
console.log(`${rows.length} matches, ${careers.length} careers, ${seasons} seasons, ${rows.filter((r) => r.moment).length} moments`);
for (const [name, at, limit] of [["C1 runs a match", 0, 5], ["C2 wickets a match", 1, 5], ["(no mark) legal balls a match", 2, null]] as const) {
  const c = change(at);
  console.log(`${name}: today ${c.today.toFixed(2)}, new ${c.next.toFixed(2)}, ${c.percent.toFixed(2)}% (95% ${c.low.toFixed(1)} to ${c.high.toFixed(1)}) ${limit === null ? "" : Math.abs(c.percent) <= limit ? "PASS" : "FAIL"}  by career ${c.each.join(" ")}`);
}
console.log(`C4 decisions changed a match: ${overturned.toFixed(3)} ${overturned >= 0.35 && overturned <= 0.65 ? "PASS" : "FAIL"}`);
for (const i of [0, 1] as const) console.log(`innings ${i + 1}: runs today ${mean(rows.map((r) => r.today[i]![0])).toFixed(1)} new ${mean(rows.map((r) => r.next[i]![0])).toFixed(1)}; wickets today ${mean(rows.map((r) => r.today[i]![1])).toFixed(2)} new ${mean(rows.map((r) => r.next[i]![1])).toFixed(2)}`);
