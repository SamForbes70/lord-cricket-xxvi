/**
 * calibrated-odi-01 release: compares two D1 game record files match for match (by matchId). Used to show that the
 * registered model in the real engine (`d1-odi-game.ts --model=calibrated-odi-01`) plays exactly the matches the
 * research path played for s4b-3, so the research measurements are the released model's.
 *
 *   node --import tsx scripts/stage-d/d1-compare-records.ts <released.json> <research.json>
 */
import { readFileSync } from "node:fs";
import { canonicalJson } from "@lcxxvi/contracts";

type RecordFile = { records: { matchId: string }[] };
const [a, b] = process.argv.slice(2);
if (!a || !b) throw new Error("usage: d1-compare-records.ts <released.json> <research.json>");
const released = (JSON.parse(readFileSync(a, "utf8")) as RecordFile).records;
const research = new Map((JSON.parse(readFileSync(b, "utf8")) as RecordFile).records.map((r) => [r.matchId, canonicalJson(r)]));
let identical = 0, different = 0, missing = 0;
for (const r of released) {
  const other = research.get(r.matchId);
  if (other === undefined) missing += 1;
  else if (other === canonicalJson(r)) identical += 1;
  else different += 1;
}
console.log(JSON.stringify({ released: released.length, research: research.size, identical, different, missing }));
if (different > 0 || missing > 0 || released.length !== research.size) process.exitCode = 1;
