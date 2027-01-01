/**
 * Opens the three-tier Hall of Fame as the game's worker does, and records its time, memory and ratings
 * (docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md section 4).
 *
 *   node --expose-gc --import tsx scripts/step13/hall/hall-open.ts <out dir> <work dir> <source>...
 *
 * A source is a career folder play-careers.ts made, or an exported career (.lcxxvi-world), which is read into a store
 * in the work folder first and removed after (kept, for the other scripts, with KEEP_STORE=1). Writes `<out dir>/<name>.json`. The source is never changed: the save's
 * fingerprint is compared before and after.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { createTieredRuntime } from "../../../apps/web/src/tiered/tiered-runtime.js";
import { DiskTieredWorldStore } from "../../step5/disk-tiered-store.js";

const [out, work, ...sources] = process.argv.slice(2);
if (!out || !work || sources.length === 0 || !globalThis.gc) throw new Error("usage: node --expose-gc --import tsx hall-open.ts <out dir> <work dir> <source>...");
const file = (name: string) => new Uint8Array(readFileSync(new URL(`../../../packages/data/worlds/${name}`, import.meta.url)));
const heap = () => { globalThis.gc!(); return process.memoryUsage().heapUsed / 1e6; };
mkdirSync(out, { recursive: true });

for (const source of sources) {
  const folder = existsSync(source) && statSync(source).isDirectory(), name = basename(source).replace(/\.lcxxvi-world$/, "");
  const root = folder ? `${source}/store` : `${work}/${name}`;
  let clock = Date.now() + 1e9;
  const runtime = createTieredRuntime({
    worldBytes: file("fictional-tiers-24-01.json"), manifest: JSON.parse(Buffer.from(file("fictional-tiers-24-01.manifest.json")).toString("utf8")), nationBytes: file("fictional-nations-08-01.json"),
    store: new DiskTieredWorldStore(root), ownerId: "hall-open", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "hall-open",
    turn: () => new Promise<void>((resolve) => setImmediate(resolve)),
    nameLayerBytes: async (id) => file(id === "australian-indian-names-24-02" ? "australian-indian-names-24-02.json" : "australian-domestic-names-24-01.json"),
    abilitiesBytes: async () => file("namesake-abilities-24-01.json"),
  });
  if (folder) await runtime.openCareer(`tiered-${name}`);
  else await runtime.importCareer(new Uint8Array(readFileSync(source)), () => undefined);
  const before = await runtime.fingerprint();
  await runtime.current();
  const start = heap();
  let peak = start, steps = 0, total = 0;
  const watch = setInterval(() => { peak = Math.max(peak, process.memoryUsage().heapUsed / 1e6); }, 20);
  const timed = async <T>(run: () => Promise<T>) => { const t = performance.now(); return [await run(), Math.round(performance.now() - t)] as const; };
  const [, load] = await timed(() => runtime.current());
  const [first, firstMs] = await timed(() => runtime.hall((n, of) => { steps += 1; total = Math.max(total, of); peak = Math.max(peak, process.memoryUsage().heapUsed / 1e6); void n; }));
  clearInterval(watch);
  const held = heap() - start;
  let again = 0;
  const [second, secondMs] = await timed(() => runtime.hall(() => { again += 1; }));
  const same = JSON.stringify(first) === JSON.stringify(second), unchanged = before === await runtime.fingerprint();
  const row = { name, loadMs: load, firstMs, secondMs, matchesOpened: total, progressMessages: steps, readAgain: again, heldMb: Math.round(held * 10) / 10, peakMb: Math.round(peak - start), viewKb: Math.round(JSON.stringify(first).length / 1024), same, unchanged };
  console.log(JSON.stringify(row));
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ ...row, view: first }));
  if (!folder && !process.env.KEEP_STORE) rmSync(root, { recursive: true, force: true });
}
