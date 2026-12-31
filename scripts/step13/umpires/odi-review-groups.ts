/**
 * How many balls a one-day match has that could bring a close appeal, before any draw of the umpires (odi-review-appeal.ts), on
 * LC_ODI_MATCH_V2: what the one-day review policy's rates are balanced over. Tuning repeats 500 to 529 only.
 *   node --import tsx scripts/step13/umpires/odi-review-groups.ts <first repeat> <repeats> [--cases=N]
 */
import { withoutHashes } from "./odi-review-fast.js";
import type { AppealGroup } from "@lcxxvi/simulation/t20-review";
const { generateDelivery } = await import("@lcxxvi/simulation"), { odiGeneratorRequest } = await import("@lcxxvi/simulation/odi-review"), { appealGroupOf } = await import("@lcxxvi/simulation/t20-review"), { playV2, startV2 } = await import("./odi-review-game.js");

const [first, repeats] = process.argv.slice(2).map(Number) as [number, number], cases = Number(process.argv.find((a) => a.startsWith("--cases="))?.slice(8) ?? 100);
if (!(first >= 500 && first + repeats <= 530)) throw new Error("tuning uses repeats 500 to 529 only");
const n: Record<AppealGroup, number> = { PAD_OUT: 0, PAD_NOT_OUT: 0, EDGE_CAUGHT: 0, MISSED: 0 };
let matches = 0;
for (let repeat = first; repeat < first + repeats; repeat += 1) for (let index = 0; index < cases; index += 1) {
  const s = startV2(index, repeat);
  withoutHashes(() => playV2(s, null, (at) => {
    const req = odiGeneratorRequest(at), { resolution, trace } = generateDelivery(req), group = appealGroupOf(req.context, resolution, trace.find((t) => t.stageName === "contact")?.selectedCategoryId ?? null);
    if (group) n[group] += 1;
  }, true));
  matches += 1;
}
console.log(JSON.stringify({ matches, perMatch: Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / matches])) }));
