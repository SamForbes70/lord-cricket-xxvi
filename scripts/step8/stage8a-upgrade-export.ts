/**
 * Plan step 8, stage 8A (owner item 135): upgrades a world state V14 career export (portable V15) at a season opening
 * to world state V15 the way the career page does, replaying the last completed season from its saved record and a
 * kept roster pack, and writes the result as a portable V16 export. Used to make the import memory input for the
 * stage 8A report (docs/pavilion/step8/STAGE8A_MORALE.md). Nothing is written to the repository.
 *
 *   node --import tsx scripts/step8/stage8a-upgrade-export.ts --input <v15-of-v14.lcxxvi> --output <v16.lcxxvi>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V14_VERSION, type PersistentWorldStateV14, type T20TierMatchCompletion } from "@lcxxvi/contracts/tiered";
import { migrateTieredWorldStateV14ToV15, verifyTieredWorldBytes, type TieredMoraleUpgradeSource } from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, isTieredMatchDaySave } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const inputPath = argValue("--input");
const outputPath = argValue("--output");
if (!inputPath || !outputPath) throw new Error("--input and --output are required");
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const OWNER = "owner-upgrade";
const SAVE = "s";
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

const t0 = Date.now();
const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
const bytes = new Uint8Array(readFileSync(inputPath));
const imported = await importPortableStreamed(repo, bytes, { saveId: SAVE, title: "Stage 8A upgrade", ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z" });
const saved = imported.state;
if (isTieredMatchDaySave(saved) || saved.worldStateVersion !== PERSISTENT_WORLD_STATE_V14_VERSION) throw new Error(`not a V14 season opening: ${saved.worldStateVersion}`);
console.log(`imported ${inputPath} (${portableArchiveVersion(bytes)}) season ${saved.currentSeasonNumber} in ${Date.now() - t0} ms`);

const ref = saved.completedSeasons.at(-1)!;
const record = await repo.loadCompletedSeason(SAVE, ref.seasonId, ref.recordSha256);
const entry = saved.seasonArchiveIndex.find((e) => e.seasonId === ref.seasonId)!;
const completions = new Map((record.tiers.flatMap((t) => t.completedMatches) as readonly T20TierMatchCompletion[]).map((c) => [c.fixtureId, c]));
let source: TieredMoraleUpgradeSource | null = null;
for (const fixtureId of entry.keptFixtureIds) {
  const completion = completions.get(fixtureId);
  if (!completion) continue;
  const archive = await repo.loadMatchEventArchive(SAVE, fixtureId, completion, saved.currentSeason.modelHash).catch(() => null);
  const pack = archive && "rosterPackSha256" in archive ? await repo.loadRosterPack(SAVE, archive.rosterPackSha256).catch(() => null) : null;
  if (pack) { source = { record, seasonPack: pack }; break; }
}
if (!source) throw new Error("last season's record or roster pack could not be read");

const t1 = Date.now();
const before = canonicalJson(saved);
const upgraded = migrateTieredWorldStateV14ToV15(saved as PersistentWorldStateV14, nationPack, source);
const again = migrateTieredWorldStateV14ToV15(saved as PersistentWorldStateV14, nationPack, source);
if (canonicalJson(upgraded) !== canonicalJson(again)) throw new Error("upgrade is not deterministic");
if (canonicalJson(saved) !== before) throw new Error("upgrade changed the V14 state");
console.log(`upgraded ${saved.worldStateVersion} ${saved.stateSha256.slice(0, 12)} -> ${upgraded.worldStateVersion} ${upgraded.stateSha256.slice(0, 12)} in ${Date.now() - t1} ms`);

if (!(await repo.acquireLease(SAVE, OWNER, 2_000))) throw new Error("lease");
await repo.commit({ saveId: SAVE, kind: "AUTO", title: "Stage 8A upgrade", expectedRevision: saved.revision, state: upgraded, ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
const out = await exportPortableCurrentStreamed(repo, SAVE, "2027-03-01T00:00:00.000Z");
writeFileSync(outputPath, out);
console.log(`exported ${outputPath}: ${portableArchiveVersion(out)}, ${out.byteLength} bytes, sha256 ${sha(out)}`);

const t2 = Date.now();
const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
const back = await importPortableStreamed(fresh, out, { saveId: SAVE, title: "Stage 8A upgrade", ownerId: OWNER, now: 3_000, updatedAt: "2027-03-01T00:00:00.000Z" });
console.log(`re-imported in ${Date.now() - t2} ms; state equal: ${canonicalJson(back.state) === canonicalJson(upgraded)}`);
