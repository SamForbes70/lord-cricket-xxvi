/**
 * Stage D research slice D1: merge game record files written by d1-odi-game.ts (same model and driver) into one.
 *
 *   node --import tsx scripts/stage-d/d1-merge.ts <out.json> <in.json>...
 */
import { readFileSync, writeFileSync } from "node:fs";

type GameFile = { version: string; model: string; driver: string; corpus: string; repeats: [number, number]; matches: number; records: unknown[] };
const [out, ...inputs] = process.argv.slice(2);
if (!out || inputs.length === 0) throw new Error("usage: d1-merge.ts <out.json> <in.json>...");
const files = inputs.map((f) => JSON.parse(readFileSync(f, "utf8")) as GameFile).sort((a, b) => a.repeats[0] - b.repeats[0]);
const head = files[0]!;
for (const f of files) {
  if (f.version !== head.version || f.model !== head.model || f.driver !== head.driver) throw new Error("MIXED_MODEL_OR_DRIVER");
}
for (let i = 1; i < files.length; i += 1) if (files[i]!.repeats[0] !== files[i - 1]!.repeats[1] + 1) throw new Error("REPEATS_NOT_CONTIGUOUS");
const records = files.flatMap((f) => f.records);
writeFileSync(out, JSON.stringify({ ...head, repeats: [head.repeats[0], files.at(-1)!.repeats[1]], matches: records.length, records }) + "\n");
console.log(`${out}: ${records.length} matches, model ${head.model}`);
