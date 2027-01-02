/**
 * Real nations: one career on world state V28 through the career worker's own runtime, as a player has it, all on auto.
 *
 *   npx tsc -b && NODE_OPTIONS=--max-old-space-size=4096 npx vite-node scripts/step13/careers/nations-long.ts <seasons> [<export file to write>]
 *
 * After the last season's auction it saves, closes, reopens from the same store, exports, imports into an empty store, exports
 * again, and plays one more match day on both copies, which must end the same. Exit code 1 on any difference.
 * MEASUREMENT ONLY: nothing in the game imports this file.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson } from "@lcxxvi/contracts";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime } from "../../../apps/web/src/tiered/tiered-runtime.js";

const read = (path: string) => new Uint8Array(readFileSync(new URL(`../../../packages/data/worlds/${path}`, import.meta.url)));
const sha = (v: unknown) => createHash("sha256").update(v instanceof Uint8Array ? v : canonicalJson(v)).digest("hex").slice(0, 16);
const open = (store: MemoryTieredWorldStore, id: string) => createTieredRuntime({
  worldBytes: read("fictional-tiers-24-01.json"), manifest: JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8")),
  nationBytes: read("fictional-nations-08-01.json"), nameLayerBytes: async (layer) => read(`${layer}.json`), realNationBytes: async () => read("real-nations-08-01.json"), abilitiesBytes: async () => read("namesake-abilities-24-01.json"),
  store, ownerId: "nations-long", now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => id, turn: () => new Promise<void>((resolve) => { setImmediate(resolve); }),
});
const quiet = () => undefined;
/** The state's hash alone: an import starts its own count of saves. */
const state = async (r: typeof runtime) => (JSON.parse((await r.fingerprint())!) as [string, number])[0];
let failed = 0;
const check = (name: string, ok: boolean) => { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); if (!ok) failed += 1; };

const seasons = Number(process.argv[2] ?? 5), store = new MemoryTieredWorldStore();
let runtime = open(store, "nationslong01"), view = await runtime.create("team-09", "DEFAULT");
for (let season = 1; season <= seasons; season += 1) {
  const began = Date.now();
  while (view.stage !== "SEASON_FINISHED") view = await runtime.advance(quiet);
  const nations = view.internationals!.ranking!.map((r) => `${r.nation} ${r.points}`).join(", ");
  const { renewals } = await runtime.renewals(null);
  await runtime.renewals({ decisions: renewals.players.map((p) => [p.playerId, p.suggestedKeep ? p.preferredTerm : 0]), confirm: true });
  let auction = await runtime.auction(null);
  while (auction.view === null) auction = await runtime.auction("D");
  view = auction.view;
  console.log(`season ${season}: ${Math.round((Date.now() - began) / 1000)} s; ${nations}`);
}
const before = sha(view), fingerprint = await runtime.fingerprint();
runtime = open(store, "nationslong02");
const reopened = (await runtime.current())!;
check("close and reopen gives the same career", sha(reopened) === before && (await runtime.fingerprint()) === fingerprint);
const file = await runtime.exportCareer(quiet);
const copy = open(new MemoryTieredWorldStore(), "nationslong03");
await copy.importCareer(file.bytes, quiet);
check("export and import gives the same career", (await state(copy)) === (JSON.parse(fingerprint!) as [string, number])[0]);
const again = await open(new MemoryTieredWorldStore(), "nationslong04").importCareer((await copy.exportCareer(quiet)).bytes, quiet);
check("the copy's own export imports too", again.date === reopened.date);
await runtime.advance(quiet); await copy.advance(quiet);
const [a, b] = [await state(runtime), await state(copy)];
check("both play the next match day the same", a === b && !fingerprint!.includes(a));
console.log(`export ${file.bytes.length} bytes`);
if (process.argv[3]) writeFileSync(process.argv[3], file.bytes);
if (failed) process.exitCode = 1;
