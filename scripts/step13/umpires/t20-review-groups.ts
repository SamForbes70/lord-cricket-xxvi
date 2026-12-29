/**
 * How many balls a T20 match has that could bring a close appeal, before any draw of the umpires (t20-review-appeal.ts), on
 * LC_T20_MATCH_V5: what the review policy's rates are balanced over. Tuning repeats 500 to 549 only.
 *   node --import tsx scripts/step13/umpires/t20-review-groups.ts <first repeat> <repeats> [--cases=N]
 */
import { generateDelivery, t20GeneratorRequest } from "@lcxxvi/simulation";
import { appealGroupOf, type AppealGroup } from "@lcxxvi/simulation/t20-review";
import { playV5, startV5 } from "./t20-review-game.js";

const [first, repeats] = process.argv.slice(2).map(Number) as [number, number], cases = Number(process.argv.find((a) => a.startsWith("--cases="))?.slice(8) ?? 100);
if (!(first >= 500 && first + repeats <= 550)) throw new Error("tuning uses repeats 500 to 549 only");
const n: Record<AppealGroup, number> = { PAD_OUT: 0, PAD_NOT_OUT: 0, EDGE_CAUGHT: 0, MISSED: 0 };
let matches = 0;
for (let repeat = first; repeat < first + repeats; repeat += 1) for (let index = 0; index < cases; index += 1) {
  playV5(startV5(index, repeat), null, (s) => {
    const { req, context } = t20GeneratorRequest(s), { resolution, trace } = generateDelivery(req), group = appealGroupOf(context, resolution, trace.find((t) => t.stageName === "contact")?.selectedCategoryId ?? null);
    if (group) n[group] += 1;
  });
  matches += 1;
}
console.log(JSON.stringify({ matches, perMatch: Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / matches])) }));
