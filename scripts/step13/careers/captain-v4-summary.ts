/** Reads the rows of captain-v4-measure.ts and judges the marks of FIXTURE_CAPTAIN_V4.md. npx vite-node scripts/step13/careers/captain-v4-summary.ts <rows.jsonl>... */
import { readFileSync } from "node:fs";
import type { Arm, CrossRow, SeasonLine, SeasonRow } from "./captain-v4-measure.js";

const all = process.argv.slice(2).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as SeasonRow | CrossRow | SeasonLine));
const rows = all.filter((r): r is SeasonRow => r.mode === "seasons"), cross = all.filter((r): r is CrossRow => r.mode === "cross"), seasons = all.filter((r): r is SeasonLine => r.mode === "season");
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0), mean = (v: readonly number[]) => sum(v) / v.length;
const half = (v: readonly number[]) => { const m = mean(v); return 1.96 * Math.sqrt(sum(v.map((x) => (x - m) ** 2)) / (v.length - 1) / v.length); };
const say = (mark: string, ok: boolean | null, text: string) => console.log(`${ok === null ? "      " : ok ? "PASS  " : "FAIL  "}${mark}: ${text}`);
const total = (a: Arm, at: 0 | 1 | 2) => sum(a.innings.map((i) => i[at]));
const interval = (v: readonly number[], times = 1, digits = 1) => `${(mean(v) * times).toFixed(digits)} (${((mean(v) - half(v)) * times).toFixed(digits)} to ${((mean(v) + half(v)) * times).toFixed(digits)})`;
/** Share of decided matches won by the home club, or by the upper tier. */
const share = (won: readonly number[]) => { const d = won.filter((x) => x !== 0.5); return (sum(d) / d.length) * 100; };

console.log(`${rows.length} season fixtures in ${seasons.length} seasons, ${cross.length} fixtures between tiers`);
say("1 seasons finish", seasons.length === 16 && seasons.every((s) => s.replayed + s.washedOut === s.scheduled) && rows.length === sum(seasons.map((s) => s.replayed)),
  `${sum(seasons.map((s) => s.replayed))} played and ${sum(seasons.map((s) => s.washedOut))} washed out of ${sum(seasons.map((s) => s.scheduled))} scheduled`);
say("2 legal", rows.every((r) => r.broken.length === 0), `${rows.filter((r) => r.broken.length > 0).length} matches with a break ${[...new Set(rows.flatMap((r) => r.broken))].join(" ")}`);
const overs = (a: "v3" | "v4", of: "spent" | "skill" | "flatOut") => sum(rows.map((r) => r[a][of])) / sum(rows.map((r) => r[a].overs));
say("3a overs started nearly spent", overs("v4", "spent") <= 0.05, `V4 ${(overs("v4", "spent") * 100).toFixed(2)}%, V3 ${(overs("v3", "spent") * 100).toFixed(2)}%`);
const skill = rows.map((r) => r.v4.skill / r.v4.overs - r.v3.skill / r.v3.overs);
say("3b skill of the bowler", mean(skill) - half(skill) > 0, `V4 ${overs("v4", "skill").toFixed(2)}, V3 ${overs("v3", "skill").toFixed(2)}, change a match ${interval(skill, 1, 2)}`);
say("3c flat out below the floor", sum(rows.map((r) => r.belowFloor)) === 0, `${sum(rows.map((r) => r.belowFloor))} orders; overs with a flat out order V4 ${(overs("v4", "flatOut") * 100).toFixed(1)}%, V3 ${(overs("v3", "flatOut") * 100).toFixed(1)}%`);
const head = (r: SeasonRow) => (r.homeV4.home + 1 - r.awayV4.home) / 2;
const tiers = [1, 2, 3].map((t) => rows.filter((r) => r.tier === t).map(head)), every = rows.map(head);
say("4 V4 against V3", mean(every) - half(every) > 0.5 && tiers.every((v) => mean(v) + half(v) >= 0.5), `all ${interval(every, 100)}%; tiers ${tiers.map((v) => interval(v, 100)).join("; ")}`);
for (const upper of [1, 2]) {
  const of = cross.filter((r) => r.upper === upper), won = (a: "v3" | "v4") => of.map((r) => (r.upperIsHome ? r[a].home : 1 - r[a].home)), three = share(won("v3")), four = share(won("v4"));
  say(`5a tier ${upper} against ${upper + 1}`, Math.abs(four - three) <= 3, `V3 ${three.toFixed(1)}%, V4 ${four.toFixed(1)}%, change ${(four - three).toFixed(1)}; paired ${interval(won("v4").map((x, i) => x - won("v3")[i]!), 100)}`);
}
const h3 = share(rows.map((r) => r.v3.home)), h4 = share(rows.map((r) => r.v4.home));
say("5b home wins", Math.abs(h4 - h3) <= 3, `today ${share(rows.map((r) => r.today.home)).toFixed(1)}%, V3 ${h3.toFixed(1)}%, V4 ${h4.toFixed(1)}%, change ${(h4 - h3).toFixed(1)}; paired ${interval(rows.map((r) => r.v4.home - r.v3.home), 100)}`);
for (const [name, at] of [["runs", 0], ["wickets", 1]] as const) {
  const [t, three, four] = (["today", "v3", "v4"] as const).map((a) => mean(rows.map((r) => total(r[a], at)))) as [number, number, number];
  say(`6a ${name} a match`, Math.abs(four / three - 1) <= 0.05, `V3 ${three.toFixed(2)}, V4 ${four.toFixed(2)}, ${((four / three - 1) * 100).toFixed(2)}%; paired ${interval(rows.map((r) => total(r.v4, at) - total(r.v3, at)), 1, 2)}`);
  say(`(no mark) ${name} against today`, null, `today ${t.toFixed(2)}, V4 ${((four / t - 1) * 100).toFixed(2)}%, V3 on the new engine ${((three / t - 1) * 100).toFixed(2)}%`);
}
const out = (a: "today" | "v3" | "v4", t: number) => { const of = rows.filter((r) => r.tier === t); return (of.filter((r) => r[a].innings[1]![1] === 10).length / of.length) * 100; };
say("6b all out in second innings", [1, 2, 3].every((t) => out("v4", t) <= 30), (["today", "v3", "v4"] as const).map((a) => `${a} ${[1, 2, 3].map((t) => `${out(a, t).toFixed(1)}%`).join(" / ")}`).join("; "));
const time = (a: "today" | "v3" | "v4") => sum(rows.map((r) => r[a].ms)) / seasons.length / 1000;
say("7 time a season", time("v4") / time("v3") <= 1.25, `V3 ${time("v3").toFixed(0)} s, V4 ${time("v4").toFixed(0)} s, ${((time("v4") / time("v3") - 1) * 100).toFixed(1)}%; today ${time("today").toFixed(0)} s, V4 is ${(time("v4") / time("today")).toFixed(2)} times today`);
say("8a review answers", sum(rows.map((r) => r.wrongAnswers)) === 0, `${sum(rows.map((r) => r.wrongAnswers))} differ; ${sum(rows.map((r) => r.reviews))} reviews`);
const changed = mean(rows.map((r) => r.overturned));
say("8b decisions changed a match", changed >= 0.35 && changed <= 0.65, changed.toFixed(3));
const again = rows.filter((r) => r.sameAgain !== null);
say("9 same again", again.length > 0 && again.every((r) => r.sameAgain), `${again.filter((r) => r.sameAgain).length} of ${again.length}`);
