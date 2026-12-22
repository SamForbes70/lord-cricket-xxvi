/**
 * Plan step 9, stage 9B (owner item 206, Q9; docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md section 8.4): upgrades a world
 * state V18 or V19 career export (portable V19 or V20) at a season opening to world state V20 the way the career page
 * does (the weather rules added, nothing else changed), checks the upgrade is the same twice and leaves the old state
 * unchanged, and writes the result as a portable V21 export, which it re-imports. Makes the import memory input for
 * `scripts/step5/tiered-proof-browser-import.ts`. Nothing is written to the repository.
 *
 *   node --import tsx scripts/step9/stage9b-upgrade-export.ts --input <v19-or-v20 export> --output <v21 export>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V18_VERSION, PERSISTENT_WORLD_STATE_V19_VERSION, type PersistentWorldStateV18, type PersistentWorldStateV19 } from "@lcxxvi/contracts/tiered";
import { assertTieredRecordWashouts, assertTieredSaveWashouts, migrateTieredWorldStateV18ToV19, migrateTieredWorldStateV19ToV20 } from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, isTieredMatchDaySave } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const inputPath = argValue("--input");
const outputPath = argValue("--output");
if (!inputPath || !outputPath) throw new Error("--input and --output are required");
const OWNER = "owner-upgrade";
const SAVE = "s";
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

const t0 = Date.now();
const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
const bytes = new Uint8Array(readFileSync(inputPath));
const imported = await importPortableStreamed(repo, bytes, { saveId: SAVE, title: "Stage 9B upgrade", ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", checkWorldEdit: () => undefined });
const saved = imported.state;
if (isTieredMatchDaySave(saved) || (saved.worldStateVersion !== PERSISTENT_WORLD_STATE_V18_VERSION && saved.worldStateVersion !== PERSISTENT_WORLD_STATE_V19_VERSION)) {
  throw new Error(`not a V18 or V19 season opening: ${saved.worldStateVersion}`);
}
console.log(`imported ${inputPath} (${portableArchiveVersion(bytes)}) season ${saved.currentSeasonNumber} in ${Date.now() - t0} ms`);

const t1 = Date.now();
const old = saved as PersistentWorldStateV18 | PersistentWorldStateV19;
const upgrade = () => migrateTieredWorldStateV19ToV20(old.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION ? migrateTieredWorldStateV18ToV19(old as PersistentWorldStateV18) : old as PersistentWorldStateV19);
const before = canonicalJson(old);
const upgraded = upgrade();
const again = upgrade();
if (canonicalJson(again) !== canonicalJson(upgraded)) throw new Error("the upgrade is not the same twice");
if (canonicalJson(old) !== before) throw new Error("the upgrade changed the old state");
console.log(`upgraded ${old.worldStateVersion} ${old.stateSha256.slice(0, 12)} -> ${upgraded.worldStateVersion} ${upgraded.stateSha256.slice(0, 12)} in ${Date.now() - t1} ms`);

if (!(await repo.acquireLease(SAVE, OWNER, 2_000))) throw new Error("lease");
await repo.commit({ saveId: SAVE, kind: "AUTO", title: "Stage 9B upgrade", expectedRevision: saved.revision, state: upgraded, ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
const out = await exportPortableCurrentStreamed(repo, SAVE, "2027-03-01T00:00:00.000Z");
writeFileSync(outputPath, out);
console.log(`exported ${outputPath}: ${portableArchiveVersion(out)}, ${out.byteLength} bytes, sha256 ${sha(out)}`);

const t2 = Date.now();
const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
const back = await importPortableStreamed(fresh, out, { saveId: SAVE, title: "Stage 9B upgrade", ownerId: OWNER, now: 3_000, updatedAt: "2027-03-01T00:00:00.000Z", checkWorldEdit: () => undefined, checkWashouts: { record: assertTieredRecordWashouts, state: assertTieredSaveWashouts } });
const equal = canonicalJson(back.state) === canonicalJson(upgraded);
console.log(`re-imported in ${Date.now() - t2} ms; state equal: ${equal}`);
if (!equal) process.exitCode = 1;
