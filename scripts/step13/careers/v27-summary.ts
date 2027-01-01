/** Reads the rows of v27-measure.ts and judges the marks for V27 as a whole in ADR-054. npx vite-node scripts/step13/careers/v27-summary.ts <rows.jsonl>... */
import { readFileSync } from "node:fs";
import type { AgainLine, Innings, MomentLine, RunLine, TransferLine, Version } from "./v27-measure.js";

const all = process.argv.slice(2).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as RunLine | AgainLine | TransferLine));
const runs = all.filter((r): r is RunLine => r.mode === "run"), again = all.filter((r): r is AgainLine => r.mode === "again"), transfer = all.filter((r): r is TransferLine => r.mode === "transfer");
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0), mean = (v: readonly number[]) => sum(v) / v.length;
const say = (mark: string, ok: boolean | null, text: string) => console.log(`${ok === null ? "NOT RUN" : ok ? "PASS   " : "FAIL   "} ${mark}: ${text}`);
const main = (v: Version) => runs.filter((r) => r.version === v && r.season <= 4), v26 = main("V26"), v27 = main("V27"), mine = runs.filter((r) => r.version === "V27"), long = mine.filter((r) => r.career === 1 || r.career === 2);
const total = (m: readonly Innings[], at: 0 | 1) => sum(m.map((i) => i[at])), change = (a: number, b: number) => `${((b / a - 1) * 100).toFixed(2)}%`;
const wrong = (r: RunLine) => r.scheduled !== 192 || r.international.length !== 24 || r.club.length + r.washedOut !== 168;

// C3: a block is 23 of the managed club's own matches in a row, wash-outs left out, from the first of the career.
const blocks = [1, 2].map((career) => {
  const own = long.filter((r) => r.career === career).sort((a, b) => a.season - b.season).flatMap((r) => r.own);
  return Array.from({ length: Math.floor(own.length / 23) }, (_, b) => own.slice(b * 23, b * 23 + 23).filter((m) => m !== null).length);
});
const elsewhere = sum(mine.map((r) => r.elsewhere.length));
say("C3 one moment a block", long.length === 20 ? blocks.flat().every((n) => n === 1) && elsewhere === 0 : null, `moments in each full block: ${blocks.map((b) => b.join(" ")).join(" | ")}; ${elsewhere} in other matches`);
const kept = (rows: readonly RunLine[]) => mean(rows.map((r) => r.keptOut));
const unread = sum([...v26, ...v27].map((r) => r.elevensNotRepicked));
say("C5 kept out by tiredness", v26.length === 16 && v27.length === 16 && unread === 0 ? Math.abs(kept(v27) - kept(v26)) <= 0.1 * kept(v26) : null,
  `V26 ${kept(v26).toFixed(1)} a season, V27 ${kept(v27).toFixed(1)}, ${kept(v26) === 0 ? "so tiredness decides no place and the mark shows nothing" : change(kept(v26), kept(v27))}; ${unread} of ${sum([...v26, ...v27].map((r) => r.elevens))} elevens not picked again as they were`);
say("C5b the rule on V26 matches", sum(v26.map((r) => r.tirednessDiffers)) === 0 && sum(v26.map((r) => r.tirednessChecked)) > 0, `${sum(v26.map((r) => r.tirednessDiffers))} of ${sum(v26.map((r) => r.tirednessChecked))} differ`);
const moments = mine.flatMap((r) => r.own.filter((m): m is MomentLine => m !== null)), shortened = moments.filter((m) => m.ballLimits.some((b) => b < 120)), differs = mine.flatMap((r) => r.tableDiffers);
say("C6 net run rate", differs.length > 0 ? false : moments.length >= 5 && shortened.length >= 1 ? true : null, `${differs.length} of ${sum(mine.map((r) => r.tableRows))} table rows differ; ${moments.length} matches with a moment, ${shortened.length} with a shortened innings, ${shortened.filter((m) => m.target !== null).length} with a reworked target`);
say("C7 export, import, play on", transfer.length ? transfer.every((t) => t.points > 0 && t.same === t.points) : null, transfer.map((t) => `career ${t.career}: ${t.same} of ${t.points} the same`).join("; "));
const whole = [...v27, ...long.filter((r) => r.season > 4)].filter((r) => !wrong(r)).length;
say("W1 seasons finish", v27.length === 16 && long.length === 20 && v26.length === 16 ? !runs.some(wrong) : null, `main run ${v27.filter((r) => !wrong(r)).length} of 16, long run ${long.filter((r) => !wrong(r)).length} of 20 (${whole} different seasons)`);
const breaks = mine.flatMap((r) => r.broken);
say("W2 legal", breaks.length === 0 && mine.length > 0, `${breaks.length} breaks in ${sum(mine.map((r) => r.eventsRead))} matches ${[...new Set(breaks.map((b) => b.split(":").at(-1)))].join(" ")}`);
const runsOf = (rows: readonly RunLine[], of: "club" | "international") => mean(rows.flatMap((r) => r[of].map((m) => total(m, 0)))), wicketsOf = (rows: readonly RunLine[], of: "club" | "international") => mean(rows.flatMap((r) => r[of].map((m) => total(m, 1))));
const i26 = runsOf(v26, "international"), i27 = runsOf(v27, "international"), changed = sum(v27.map((r) => r.overturned)) / sum(v27.map((r) => r.international.length));
say("W3 internationals", v27.every((r) => r.international.length === 24) && i27 / i26 >= 0.9 && i27 / i26 <= 1.02 && changed >= 0.35 && changed <= 0.65,
  `${v27.map((r) => r.international.length).join(" ")}; runs V26 ${i26.toFixed(1)}, V27 ${i27.toFixed(1)}, ${change(i26, i27)}; wickets ${change(wicketsOf(v26, "international"), wicketsOf(v27, "international"))}; decisions changed ${changed.toFixed(3)} a match`);
const c26 = runsOf(v26, "club"), c27 = runsOf(v27, "club"), out = (rows: readonly RunLine[]) => { const m = rows.flatMap((r) => r.club); return m.filter((x) => x[1]![1] === 10).length / m.length; };
say("W4 league", c27 / c26 >= 0.91 && c27 / c26 <= 0.96 && out(v27) >= 0.25 && out(v27) <= 0.31,
  `runs V26 ${c26.toFixed(1)}, V27 ${c27.toFixed(1)}, ${change(c26, c27)}; wickets ${change(wicketsOf(v26, "club"), wicketsOf(v27, "club"))}; all out batting second V26 ${(out(v26) * 100).toFixed(1)}%, V27 ${(out(v27) * 100).toFixed(1)}%`);
const time = (rows: readonly RunLine[]) => mean(rows.map((r) => r.seasonMs)) / 1000;
say("W5 time", time(v27) / time(v26) <= 1.8, `V26 ${time(v26).toFixed(0)} s, V27 ${time(v27).toFixed(0)} s, ${(time(v27) / time(v26)).toFixed(2)} times`);
const file = (rows: readonly RunLine[]) => mean(rows.filter((r) => r.season === 4).map((r) => r.exportBytes)), largest = Math.max(...mine.map((r) => r.largestKept));
say("W6 size", file(v27) / file(v26) <= 1.25 && largest <= 1_000_000, `export after season 4: V26 ${(file(v26) / 1e6).toFixed(1)} MB, V27 ${(file(v27) / 1e6).toFixed(1)} MB, ${(file(v27) / file(v26)).toFixed(2)} times; largest kept match ${largest} bytes`);
say("W7 same again", again.length ? again.every((a) => a.same) : null, again.map((a) => `career ${a.career}, ${a.days} match days: ${a.same}`).join("; "));
