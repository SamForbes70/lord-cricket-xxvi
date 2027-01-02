import {
  canonicalJson, CareerMatchDigestSchema, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES, StagedRosterPackSchema, type CareerMatchDigest, type StagedRosterPack,
} from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION,
  PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, PERSISTENT_WORLD_STATE_V10_VERSION,
  PersistentWorldPortableV9ManifestSchema, PersistentWorldPortableV10ManifestSchema, PersistentWorldPortableV11ManifestSchema,
  type CompletedTieredSeasonRecord, type PersistentWorldPortableV9Manifest, type PersistentWorldPortableV10Manifest,
  type PersistentWorldPortableV11Manifest, type PersistentWorldStateV8Lifecycle3, type TieredMatchDigestSet, type TieredWorldSaveSummary,
  PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION, PersistentWorldPortableV12ManifestSchema,
  type PersistentWorldPortableV12Manifest,
  PERSISTENT_WORLD_PORTABLE_V13_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V12_VERSION, PersistentWorldPortableV13ManifestSchema,
  type PersistentWorldPortableV13Manifest,
  PERSISTENT_WORLD_PORTABLE_V14_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V13_VERSION, PersistentWorldPortableV14ManifestSchema, type PersistentWorldPortableV14Manifest,
  PERSISTENT_WORLD_PORTABLE_V15_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V14_VERSION, PersistentWorldPortableV15ManifestSchema, type PersistentWorldPortableV15Manifest,
  PERSISTENT_WORLD_PORTABLE_V16_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, PersistentWorldPortableV16ManifestSchema, type PersistentWorldPortableV16Manifest,
  PERSISTENT_WORLD_PORTABLE_V17_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V16_VERSION, PersistentWorldPortableV17ManifestSchema, type PersistentWorldPortableV17Manifest,
  PERSISTENT_WORLD_PORTABLE_V18_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION, PersistentWorldPortableV18ManifestSchema, type PersistentWorldPortableV18Manifest,
  PERSISTENT_WORLD_PORTABLE_V19_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION, PersistentWorldPortableV19ManifestSchema, type PersistentWorldPortableV19Manifest,
  PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V19_VERSION, PersistentWorldPortableV20ManifestSchema, type PersistentWorldPortableV20Manifest,
  PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V24_VERSION, PersistentWorldPortableV25ManifestSchema, type PersistentWorldPortableV25Manifest,
  PERSISTENT_WORLD_PORTABLE_V29_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V28_VERSION, PersistentWorldPortableV29ManifestSchema, type PersistentWorldPortableV29Manifest,
  PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, PersistentWorldPortableV28ManifestSchema, type PersistentWorldPortableV28Manifest,
  PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, PersistentWorldPortableV27ManifestSchema, type PersistentWorldPortableV27Manifest,
  PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V25_VERSION, PersistentWorldPortableV26ManifestSchema, type PersistentWorldPortableV26Manifest,
  PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V22_VERSION, PersistentWorldPortableV23ManifestSchema, type PersistentWorldPortableV23Manifest,
  PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V21_VERSION, PersistentWorldPortableV22ManifestSchema, type PersistentWorldPortableV22Manifest,
  PERSISTENT_WORLD_PORTABLE_V21_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V20_VERSION, PersistentWorldPortableV21ManifestSchema, type PersistentWorldPortableV21Manifest,
  PERSISTENT_WORLD_IDENTITY_V3_VERSION, TIERED_WORLD_EDIT_SET_EXPORT_ENTRY, type WorldEditSetV1,
} from "@lcxxvi/contracts/tiered";
import { indexZip, makeZip, makeZipFromParts, parseZip, zipSourceOf, type ZipSource } from "./zip.js";
import { createGzipCollector, createIncrementalSha256, gunzipStreamChunks, ndjsonLines } from "./streaming.js";
import { PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, assertPersistentWorldArchiveStoredTotal } from "./persistent-world.js";
import { CAREER_MATCH_EVENTS_GZIP_SCOPE, gunzipBase64ToText, gunzipBytes, gzipBytes, gzipToBase64, seasonSha256Text } from "./season.js";
import {
  PREPARED_ARCHIVES, PREPARED_IMPORTS, archiveRow, assertTiered, digestRow, openingShaOfCheckpoint, tieredArchiveFixtureId,
  type CheckpointRow, type PreparedRow, type PreparedTieredArchives, type PreparedTieredImport,
} from "./tiered-internal.js";
import {
  TIERED_EXPORT_REQUIRES_SEASON_OPENING, TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8, TIERED_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9,
  TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10, TIERED_EXPORT_V12_REQUIRES_WORLD_STATE_V11, TIERED_EXPORT_V13_REQUIRES_WORLD_STATE_V12, TIERED_EXPORT_V14_REQUIRES_WORLD_STATE_V13, TIERED_EXPORT_V15_REQUIRES_WORLD_STATE_V14, TIERED_EXPORT_V16_REQUIRES_WORLD_STATE_V15, TIERED_EXPORT_V17_REQUIRES_WORLD_STATE_V16, TIERED_EXPORT_V18_REQUIRES_WORLD_STATE_V17, TIERED_EXPORT_V19_REQUIRES_WORLD_STATE_V18, TIERED_EXPORT_V20_REQUIRES_WORLD_STATE_V19, TIERED_EXPORT_V21_REQUIRES_WORLD_STATE_V20, TIERED_EXPORT_V22_REQUIRES_WORLD_STATE_V21, TIERED_EXPORT_V23_REQUIRES_WORLD_STATE_V22, TIERED_EXPORT_V25_REQUIRES_WORLD_STATE_V24, TIERED_EXPORT_V26_REQUIRES_WORLD_STATE_V25, TIERED_EXPORT_V27_REQUIRES_WORLD_STATE_V26, TIERED_EXPORT_V28_REQUIRES_WORLD_STATE_V27, TIERED_EXPORT_V29_REQUIRES_WORLD_STATE_V28, parseWorldEditSetOf, completionsOfProgress, completionsOfRecord, isTieredMatchDaySave, openingRowsFor, recordFollows, tieredRecordRowOf, tieredSaveOpening,
  validateCompletedTieredSeasonRecord, validateTieredCareerSaveState, validateTieredDigestSet, validateTieredMatchEventArchive, validateTieredWorldState,
  type StoredOpeningRows, type TieredCareerSaveState, type TieredGameRecord, type TieredMatchEventArchive, type TieredProjectionRow, type TieredStreamedOptions, type TieredWorldRepository,
} from "./tiered-world.js";

/** Continuing a damaged career in a new copy: in this entry, and so in its chunk, because it is as rarely needed. */
export { copyRecoveredSave } from "./tiered-recovery.js";

/**
 * Stage 7A.0 (owner decision 62 of 7 December 2026, docs/pavilion/step7/STAGE7A0_SAVE_CHUNK.md): the 24-club career's
 * portable export (V9, V10, V11) and import, moved unchanged out of `TieredWorldRepository` (tiered-world.ts) into their
 * own package entry, `@lcxxvi/persistence/tiered-portable`. Each method became a function of the same name that takes
 * the repository first. The three-tier career's worker loads this entry with `import()` only when the player exports
 * or imports, so its zip and streaming gzip code are not in the worker's first download. The bytes an export writes,
 * the checks an import makes, their refusal codes and the rows an import stores are those of the methods before the move.
 * Stage 7A (owner items 62 and 67) added export V12 (world state V11, scouting) here in the same style.
 * Step 6 (owner items 49 to 55) added export V13 (world state V12, the pre-season auction) in the same style.
 * Stage 7D (owner items 93 to 96) added export V14 (world state V13, targeted scouting) in the same style.
 * Stage 7F (owner items 107 to 114) added export V15 (world state V14, the managed club's own renewals) in the same style.
 * Stage 8A (owner items 127 to 137) added export V16 (world state V15, morale, captains and team-mates) in the same style.
 * The name layer added export V17 (world state V16, V15 with the optional name layer) in the same style.
 * Stage 8B (owner items 154 to 165) added export V18 (world state V17, personality traits) in the same style.
 * Stage 8C (owner items 172, 173 and 177 to 181) added export V19 (world state V18, press conferences) in the same style.
 * Stage E2b added export V20 (world state V19), which also carries a career's world edit set as `world-edit-set.json`.
 * Stage 9B (owner items 171 and 206) added export V21 (world state V20, wash-outs) in the same style.
 * Export V22 (world state V21, the remembered batting order; owner items 235 to 239) follows it, and export V23
 * (world state V22, the default names and the two star players; owner items 242 to 248 and 272) that.
 * Export V25 (world state V24, fixture captain V3 in internationals; owner item 283) follows them. Export V24 belongs to
 * the eight-team career, so this file refuses it. Export V26 (world state V25, players whose abilities match their names)
 * follows V25, export V27 (world state V26, fixture captain V3 in club fixtures) follows V26, and export V28 (world state
 * V27, the bowling model that chooses each ball, moments and umpire reviews) follows V27. Export V29 (world state V28, real nations in internationals) follows V28.
 */
const MAX_PORTABLE_V9_BYTES = 160 * 1024 * 1024;
type PortableFormat = "V9" | "V10" | "V11" | "V12" | "V13" | "V14" | "V15" | "V16" | "V17" | "V18" | "V19" | "V20" | "V21" | "V22" | "V23" | "V25" | "V26" | "V27" | "V28" | "V29";
/** Stage E2b: the formats whose career may come from a world edit set, which the file then carries. */
const carriesEditSet = (format: PortableFormat) => format === "V20" || holdsWashouts(format);
/** Stage 9B: the formats of careers with wash-outs, whose every fixture is drawn again on import. */
const holdsWashouts = (format: PortableFormat) => format === "V21" || format === "V22" || format === "V23" || format === "V25" || format === "V26" || format === "V27" || format === "V28" || format === "V29";
type PortableManifest = PersistentWorldPortableV9Manifest | PersistentWorldPortableV10Manifest | PersistentWorldPortableV11Manifest | PersistentWorldPortableV12Manifest |
  PersistentWorldPortableV13Manifest | PersistentWorldPortableV14Manifest | PersistentWorldPortableV15Manifest | PersistentWorldPortableV16Manifest | PersistentWorldPortableV17Manifest |
  PersistentWorldPortableV18Manifest | PersistentWorldPortableV19Manifest | PersistentWorldPortableV20Manifest | PersistentWorldPortableV21Manifest | PersistentWorldPortableV22Manifest | PersistentWorldPortableV23Manifest | PersistentWorldPortableV25Manifest | PersistentWorldPortableV26Manifest | PersistentWorldPortableV27Manifest | PersistentWorldPortableV28Manifest | PersistentWorldPortableV29Manifest;
const MAX_PORTABLE_V9_EXPANDED_BYTES = 1024 * 1024 * 1024;
/** Each export format's archive version and manifest schema (stage 7D: one table in place of a chain for each use). */
const PORTABLE_FORMATS: Record<PortableFormat, readonly [string, { parse: (raw: unknown) => PortableManifest }]> = {
  V9: [PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, PersistentWorldPortableV9ManifestSchema],
  V10: [PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION, PersistentWorldPortableV10ManifestSchema],
  V11: [PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION, PersistentWorldPortableV11ManifestSchema],
  V12: [PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION, PersistentWorldPortableV12ManifestSchema],
  V13: [PERSISTENT_WORLD_PORTABLE_V13_ARCHIVE_VERSION, PersistentWorldPortableV13ManifestSchema],
  V14: [PERSISTENT_WORLD_PORTABLE_V14_ARCHIVE_VERSION, PersistentWorldPortableV14ManifestSchema],
  V15: [PERSISTENT_WORLD_PORTABLE_V15_ARCHIVE_VERSION, PersistentWorldPortableV15ManifestSchema],
  V16: [PERSISTENT_WORLD_PORTABLE_V16_ARCHIVE_VERSION, PersistentWorldPortableV16ManifestSchema],
  V17: [PERSISTENT_WORLD_PORTABLE_V17_ARCHIVE_VERSION, PersistentWorldPortableV17ManifestSchema],
  V18: [PERSISTENT_WORLD_PORTABLE_V18_ARCHIVE_VERSION, PersistentWorldPortableV18ManifestSchema],
  V19: [PERSISTENT_WORLD_PORTABLE_V19_ARCHIVE_VERSION, PersistentWorldPortableV19ManifestSchema],
  V20: [PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION, PersistentWorldPortableV20ManifestSchema],
  V21: [PERSISTENT_WORLD_PORTABLE_V21_ARCHIVE_VERSION, PersistentWorldPortableV21ManifestSchema],
  V22: [PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION, PersistentWorldPortableV22ManifestSchema],
  V23: [PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION, PersistentWorldPortableV23ManifestSchema],
  V25: [PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION, PersistentWorldPortableV25ManifestSchema],
  V26: [PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION, PersistentWorldPortableV26ManifestSchema],
  V27: [PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION, PersistentWorldPortableV27ManifestSchema],
  V28: [PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION, PersistentWorldPortableV28ManifestSchema],
  V29: [PERSISTENT_WORLD_PORTABLE_V29_ARCHIVE_VERSION, PersistentWorldPortableV29ManifestSchema],
};
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

/**
 * Export V9 of a save: `manifest.json` and gzip entries `game.json.gz` (the state, finished seasons by reference),
 * `completed-seasons.ndjson.gz`, `match-digests.ndjson.gz`, `lifecycle-roster-packs.ndjson.gz` and
 * `match-events.ndjson.gz` (the kept archives). Every row is checked as it is read. With the same `exportedAt` the
 * same save gives the same bytes.
 */
export async function exportPortableV9(repo: TieredWorldRepository, saveId: string, exportedAt: string): Promise<Uint8Array> {
  const loaded = await repo.load(saveId);
  assertTiered(loaded, "EXPORT_SAVE_NOT_FOUND");
  assertTiered(!loaded.recovered, "EXPORT_REQUIRES_CURRENT_CHECKPOINT");
  assertTiered(!isTieredMatchDaySave(loaded.state), TIERED_EXPORT_REQUIRES_SEASON_OPENING);
  assertTiered(loaded.state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8);
  const state = loaded.state;
  const records: CompletedTieredSeasonRecord[] = [];
  for (const ref of state.completedSeasons) records.push(await repo.loadCompletedSeason(saveId, ref.seasonId, ref.recordSha256));
  const digestSets: TieredMatchDigestSet[] = [];
  for (const entry of state.seasonArchiveIndex) digestSets.push(await repo.loadDigestSet(saveId, entry));
  const archiveLines: string[] = [];
  const packShas = new Set<string>();
  for (const [i, entry] of state.seasonArchiveIndex.entries()) {
    const completions = completionsOfRecord(records[i]!);
    for (const fixtureId of entry.keptFixtureIds) {
      const archive = await repo.loadMatchEventArchive(saveId, fixtureId, completions.get(fixtureId)!, state.currentSeason.modelHash);
      assertTiered(archive, `EXPORT_ARCHIVE_MISSING:${fixtureId}`);
      packShas.add(archive.rosterPackSha256);
      archiveLines.push(canonicalJson(archive));
    }
  }
  const packs: { sha256: string; rosterPack: StagedRosterPack }[] = [];
  for (const sha of [...packShas].sort()) {
    const pack = await repo.loadRosterPack(saveId, sha);
    assertTiered(pack, `EXPORT_ROSTER_PACK_MISSING:${sha}`);
    packs.push({ sha256: sha, rosterPack: pack });
  }
  const ndjson = (lines: readonly string[]) => lines.map((l) => `${l}\n`).join("");
  const payloads: { name: string; text: string }[] = [
    { name: "game.json", text: canonicalJson(state) },
    { name: "completed-seasons.ndjson", text: ndjson(records.map((r) => canonicalJson(r))) },
    { name: "match-digests.ndjson", text: ndjson(digestSets.map((d) => canonicalJson(d))) },
    { name: "lifecycle-roster-packs.ndjson", text: ndjson(packs.map((p) => canonicalJson(p))) },
    { name: "match-events.ndjson", text: ndjson(archiveLines) },
  ];
  const files: Record<string, { bytes: number; sha256: string }> = {};
  const entries: { name: string; data: Uint8Array }[] = [];
  for (const p of payloads) {
    const data = encoder.encode(p.text);
    files[p.name] = { bytes: data.byteLength, sha256: await seasonSha256Text(p.text) };
    entries.push({ name: `${p.name}.gz`, data: await gzipBytes(data) });
  }
  const manifest: PersistentWorldPortableV9Manifest = PersistentWorldPortableV9ManifestSchema.parse({
    archiveVersion: PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, compression: "gzip", saveSchema: PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, exportedAt,
    summary: { ...loaded.summary, kind: loaded.summary.kind }, careerProjectionSha256: state.careerProjection.projectionSha256,
    lifecycleSha256: state.lifecycle.lifecycleSha256, economySha256: state.economy.economySha256, rosterPackHashes: packs.map((p) => p.sha256),
    matchEventArchiveCount: archiveLines.length, files, nationPackCanonicalSha256: state.worldIdentity.nationPackCanonicalSha256,
  });
  return makeZip([{ name: "manifest.json", data: encoder.encode(canonicalJson(manifest)) }, ...entries]);
}

/**
 * Reads and fully validates an export V9 without writing anything: the file set, each file's size and hash, the
 * state, every finished season against its reference, every digest set against the index, every archive against its
 * completion and the keep rule, and every roster pack an archive names. Any difference refuses the whole file.
 */
export async function readPortableV9(bytes: Uint8Array): Promise<{
  manifest: PersistentWorldPortableV9Manifest; state: PersistentWorldStateV8Lifecycle3; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; archives: TieredMatchEventArchive[]; rosterPacks: StagedRosterPack[];
}> {
  const zip = parseZip(bytes, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
  const manifestBytes = zip.get("manifest.json");
  assertTiered(manifestBytes, "IMPORT_MANIFEST_MISSING");
  const manifestRaw = JSON.parse(decoder.decode(manifestBytes)) as { archiveVersion?: unknown };
  assertTiered(manifestRaw.archiveVersion === PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION, `IMPORT_ARCHIVE_VERSION:${String(manifestRaw.archiveVersion)}`);
  const manifest = PersistentWorldPortableV9ManifestSchema.parse(manifestRaw);
  const names = ["game.json", "completed-seasons.ndjson", "match-digests.ndjson", "lifecycle-roster-packs.ndjson", "match-events.ndjson"];
  assertTiered(canonicalJson(Object.keys(manifest.files).sort()) === canonicalJson([...names].sort()), "IMPORT_FILE_SET");
  assertTiered(canonicalJson([...zip.keys()].sort()) === canonicalJson(["manifest.json", ...names.map((n) => `${n}.gz`)].sort()), "IMPORT_ZIP_ENTRIES");
  const texts = new Map<string, string>();
  let expanded = 0;
  for (const name of names) {
    const data = await gunzipBytes(zip.get(`${name}.gz`)!, MAX_PORTABLE_V9_EXPANDED_BYTES - expanded);
    expanded += data.byteLength;
    const text = decoder.decode(data);
    assertTiered(data.byteLength === manifest.files[name]!.bytes && (await seasonSha256Text(text)) === manifest.files[name]!.sha256, `IMPORT_FILE_HASH:${name}`);
    texts.set(name, text);
  }
  const lines = (name: string): unknown[] => {
    const text = texts.get(name)!;
    if (text.length === 0) return [];
    assertTiered(text.endsWith("\n"), `IMPORT_NDJSON_END:${name}`);
    return text.slice(0, -1).split("\n").map((l) => { assertTiered(l.length > 0, `IMPORT_BLANK_LINE:${name}`); return JSON.parse(l) as unknown; });
  };
  const read = await validateTieredWorldState(JSON.parse(texts.get("game.json")!));
  assertTiered(read.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, `IMPORT_STATE_VERSION:${read.worldStateVersion}`);
  const state = read;
  assertTiered(
    manifest.summary.stateSha256 === state.stateSha256 && manifest.summary.revision === state.revision && manifest.summary.worldId === state.worldIdentity.worldId &&
      manifest.summary.careerId === state.careerId && manifest.summary.currentSeasonNumber === state.currentSeasonNumber &&
      manifest.summary.completedSeasonCount === state.completedSeasons.length && manifest.careerProjectionSha256 === state.careerProjection.projectionSha256 &&
      manifest.lifecycleSha256 === state.lifecycle.lifecycleSha256 && manifest.economySha256 === state.economy.economySha256 &&
      manifest.nationPackCanonicalSha256 === state.worldIdentity.nationPackCanonicalSha256,
    "IMPORT_MANIFEST_STATE_BINDING",
  );
  const recordsRaw = lines("completed-seasons.ndjson");
  assertTiered(recordsRaw.length === state.completedSeasons.length, "IMPORT_RECORD_COUNT");
  const records: CompletedTieredSeasonRecord[] = [];
  for (const [i, raw] of recordsRaw.entries()) records.push(await validateCompletedTieredSeasonRecord(raw, state.completedSeasons[i]!.recordSha256));
  const digestRaw = lines("match-digests.ndjson");
  assertTiered(digestRaw.length === state.seasonArchiveIndex.length, "IMPORT_DIGEST_SET_COUNT");
  const digestSets: TieredMatchDigestSet[] = [];
  for (const [i, raw] of digestRaw.entries()) {
    const set = await validateTieredDigestSet(raw, state.seasonArchiveIndex[i]!, records[i]!);
    for (const d of set.digests) CareerMatchDigestSchema.parse(d satisfies CareerMatchDigest);
    digestSets.push(set);
  }
  const packsRaw = lines("lifecycle-roster-packs.ndjson") as { sha256?: unknown; rosterPack?: unknown }[];
  const rosterPacks: StagedRosterPack[] = [];
  const packShas = new Set<string>();
  for (const item of packsRaw) {
    assertTiered(typeof item === "object" && item !== null && Object.keys(item).sort().join() === "rosterPack,sha256", "IMPORT_ROSTER_PACK_LINE");
    const pack = StagedRosterPackSchema.parse(item.rosterPack);
    const sha = await seasonSha256Text(canonicalJson(pack));
    assertTiered(sha === item.sha256 && !packShas.has(sha), "IMPORT_ROSTER_PACK_HASH");
    packShas.add(sha);
    rosterPacks.push(pack);
  }
  assertTiered(canonicalJson([...packShas].sort()) === canonicalJson(manifest.rosterPackHashes), "IMPORT_ROSTER_PACK_SET");
  const archivesRaw = lines("match-events.ndjson");
  const expected = state.seasonArchiveIndex.flatMap((e, i) => e.keptFixtureIds.map((id) => ({ id, season: i })));
  assertTiered(archivesRaw.length === expected.length && manifest.matchEventArchiveCount === expected.length, "IMPORT_ARCHIVE_COUNT");
  const archives: TieredMatchEventArchive[] = [];
  let storedBytes = 0;
  const usedPacks = new Set<string>();
  for (const [i, raw] of archivesRaw.entries()) {
    const { id, season } = expected[i]!;
    assertTiered(tieredArchiveFixtureId(raw as TieredMatchEventArchive) === id, `IMPORT_ARCHIVE_ORDER:${id}`);
    const archive = await validateTieredMatchEventArchive(raw, completionsOfRecord(records[season]!).get(id)!, state.currentSeason.modelHash);
    assertTiered(packShas.has(archive.rosterPackSha256), `IMPORT_ARCHIVE_ROSTER_PACK:${id}`);
    usedPacks.add(archive.rosterPackSha256);
    storedBytes += encoder.encode(await gzipToBase64(canonicalJson(archive))).byteLength;
    archives.push(archive);
  }
  assertTiered(usedPacks.size === packShas.size, "IMPORT_UNUSED_ROSTER_PACK");
  assertPersistentWorldArchiveStoredTotal(storedBytes);
  return { manifest, state, records, digestSets, archives, rosterPacks };
}

/**
 * Export V9 streamed (stage 4A, item 30; the ADR 044 manner): the same bytes as `exportPortableV9`, but the kept
 * archives are read one at a time, appended to a gzip stream and an incremental SHA-256, and released before the
 * next is read. Each stored row is checked by its hash and its binding to the kept fixture as it is read; its event
 * chain was checked when it was committed and is checked again by every import.
 */
export async function exportPortableV9Streamed(repo: TieredWorldRepository, saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
  return exportStreamed(repo, saveId, exportedAt, options, "V9");
}

/**
 * Export V10 streamed (stage 4C): export V9's layout and manner for any 24-club save, at a season opening or after a
 * match day, world state V8 or V9. A match-day save's kept archives of the season under way follow the finished
 * seasons' archives, in play order. With the same `exportedAt` the same save gives the same bytes.
 */
export async function exportPortableV10Streamed(repo: TieredWorldRepository, saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
  return exportStreamed(repo, saveId, exportedAt, options, "V10");
}

/**
 * Export V11 streamed (stage 5E): export V10's layout and manner for a world state V10 career. `game.json` holds the
 * whole state (a match-day save with its whole opening), so the file does not depend on how the save stores it.
 */
export async function exportPortableV11Streamed(repo: TieredWorldRepository, saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
  return exportStreamed(repo, saveId, exportedAt, options, "V11");
}

/**
 * Export V12 streamed (stage 7A): export V11's layout and manner for a world state V11 career (scouting). The archive
 * version and manifest state version are new; the entries are the same.
 */
export async function exportPortableV12Streamed(repo: TieredWorldRepository, saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
  return exportStreamed(repo, saveId, exportedAt, options, "V12");
}

/**
 * Export V13 streamed (step 6): export V12's layout and manner for a world state V12 career (the pre-season auction).
 * The archive version and manifest state version are new; the entries are the same. An auction under way is not part
 * of the save (its decisions are kept beside it until the auction ends), so it is not exported.
 */
export async function exportPortableV13Streamed(repo: TieredWorldRepository, saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
  return exportStreamed(repo, saveId, exportedAt, options, "V13");
}

/** Stage 5E, 7A, step 6, 7D, 7F, 8A, the name layer, 8B, 8C, E2b and 9B: a save's export in the version its world state takes: V29 for V28, V28 for V27, V27 for V26, V26 for V25, V25 for V24, V23 for V22, V22 for V21, V21 for V20, V20 for V19, V19 for V18, V18 for V17, V17 for V16, V16 for V15, V15 for V14, V14 for V13, V13 for V12, V12 for V11, V11 for V10, V10 otherwise. */
export async function exportPortableCurrentStreamed(repo: TieredWorldRepository, saveId: string, exportedAt: string, options: TieredStreamedOptions = {}): Promise<Uint8Array> {
  const game = await repo.store.readOnly(["games"], (tx) => tx.get("games", saveId)) as TieredGameRecord | undefined;
  assertTiered(game, "EXPORT_SAVE_NOT_FOUND");
  const latest = await repo.store.readOnly(["snapshots"], (tx) => tx.get("snapshots", [saveId, game.checkpointGeneration])) as CheckpointRow | undefined;
  const stored = latest !== undefined && openingShaOfCheckpoint(latest.payload) !== null;
  return exportStreamed(repo, saveId, exportedAt, options, stored ? "STORED" : "V10");
}

async function exportStreamed(repo: TieredWorldRepository, saveId: string, exportedAt: string, options: TieredStreamedOptions, asked: PortableFormat | "STORED"): Promise<Uint8Array> {
  options.signal?.throwIfAborted();
  const loaded = await repo.load(saveId);
  // "STORED": a save kept with an opening checkpoint (world state V10 or V11) takes V11 or V12 by its opening's version.
  const format: PortableFormat = asked === "STORED" && loaded
    ? (tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION ? "V29"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION ? "V28"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION ? "V27"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION ? "V26"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION ? "V25"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION ? "V23"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION ? "V22"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION ? "V21"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION ? "V20"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION ? "V19"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION ? "V18"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION ? "V17"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION ? "V16"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION ? "V15"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION ? "V14"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION ? "V13"
      : tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION ? "V12" : "V11")
    : asked === "STORED" ? "V11" : asked;
  assertTiered(loaded, "EXPORT_SAVE_NOT_FOUND");
  assertTiered(!loaded.recovered, "EXPORT_REQUIRES_CURRENT_CHECKPOINT");
  if (format === "V9") {
    assertTiered(!isTieredMatchDaySave(loaded.state), TIERED_EXPORT_REQUIRES_SEASON_OPENING);
    assertTiered(loaded.state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, TIERED_EXPORT_V9_REQUIRES_WORLD_STATE_V8);
  }
  const isV10State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V10_VERSION;
  const isV11State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION;
  const isV12State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION;
  const isV13State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION;
  const isV14State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION;
  const isV15State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION;
  const isV16State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION;
  const isV17State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION;
  const isV18State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION;
  const isV19State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION;
  const isV20State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION;
  const isV21State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V21_VERSION;
  const isV22State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V22_VERSION;
  const isV24State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION;
  const isV25State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V25_VERSION;
  const isV26State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V26_VERSION;
  const isV28State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V28_VERSION;
  const isV27State = tieredSaveOpening(loaded.state).worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION;
  if (format === "V10") assertTiered(!isV10State && !isV11State && !isV12State && !isV13State && !isV14State && !isV15State && !isV16State && !isV17State && !isV18State && !isV19State && !isV20State && !isV21State && !isV22State && !isV24State && !isV25State && !isV26State && !isV27State && !isV28State, TIERED_EXPORT_V10_REQUIRES_WORLD_STATE_V8_OR_V9);
  if (format === "V11") assertTiered(isV10State, TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10);
  if (format === "V12") assertTiered(isV11State, TIERED_EXPORT_V12_REQUIRES_WORLD_STATE_V11);
  if (format === "V13") assertTiered(isV12State, TIERED_EXPORT_V13_REQUIRES_WORLD_STATE_V12);
  if (format === "V14") assertTiered(isV13State, TIERED_EXPORT_V14_REQUIRES_WORLD_STATE_V13);
  if (format === "V15") assertTiered(isV14State, TIERED_EXPORT_V15_REQUIRES_WORLD_STATE_V14);
  if (format === "V16") assertTiered(isV15State, TIERED_EXPORT_V16_REQUIRES_WORLD_STATE_V15);
  if (format === "V17") assertTiered(isV16State, TIERED_EXPORT_V17_REQUIRES_WORLD_STATE_V16);
  if (format === "V18") assertTiered(isV17State, TIERED_EXPORT_V18_REQUIRES_WORLD_STATE_V17);
  if (format === "V19") assertTiered(isV18State, TIERED_EXPORT_V19_REQUIRES_WORLD_STATE_V18);
  if (format === "V20") assertTiered(isV19State, TIERED_EXPORT_V20_REQUIRES_WORLD_STATE_V19);
  if (format === "V21") assertTiered(isV20State, TIERED_EXPORT_V21_REQUIRES_WORLD_STATE_V20);
  if (format === "V22") assertTiered(isV21State, TIERED_EXPORT_V22_REQUIRES_WORLD_STATE_V21);
  if (format === "V23") assertTiered(isV22State, TIERED_EXPORT_V23_REQUIRES_WORLD_STATE_V22);
  if (format === "V25") assertTiered(isV24State, TIERED_EXPORT_V25_REQUIRES_WORLD_STATE_V24);
  if (format === "V26") assertTiered(isV25State, TIERED_EXPORT_V26_REQUIRES_WORLD_STATE_V25);
  if (format === "V27") assertTiered(isV26State, TIERED_EXPORT_V27_REQUIRES_WORLD_STATE_V26);
  if (format === "V28") assertTiered(isV27State, TIERED_EXPORT_V28_REQUIRES_WORLD_STATE_V27);
  if (format === "V29") assertTiered(isV28State, TIERED_EXPORT_V29_REQUIRES_WORLD_STATE_V28);
  const saved = loaded.state;
  // Stage E2b: export V20 (and V21, stage 9B, V22 and V23) carries the career's world edit set, the stored row checked against the identity's hash.
  const worldEditSet = carriesEditSet(format) ? await repo.loadWorldEditSet(saveId, saved) : null;
  const state = tieredSaveOpening(saved);
  // The kept archives in file order: each finished season's, then (V10) those the season under way has kept so far.
  const kept = [
    ...state.seasonArchiveIndex.flatMap((entry) => entry.keptFixtureIds.map((fixtureId) => ({ seasonId: entry.seasonId, fixtureId }))),
    ...(isTieredMatchDaySave(saved) ? saved.progress.keepRecords.filter((r) => r.keepsArchive).map((r) => ({ seasonId: saved.progress.seasonId, fixtureId: r.fixtureId })) : []),
  ];
  const records: CompletedTieredSeasonRecord[] = [];
  for (const ref of state.completedSeasons) records.push(await repo.loadCompletedSeason(saveId, ref.seasonId, ref.recordSha256));
  const digestSets: TieredMatchDigestSet[] = [];
  for (const entry of state.seasonArchiveIndex) digestSets.push(await repo.loadDigestSet(saveId, entry));
  const hash = createIncrementalSha256();
  const gzip = createGzipCollector();
  const newline = encoder.encode("\n");
  const packShas = new Set<string>();
  let archiveCount = 0;
  let eventBytes = 0;
  let eventParts: Uint8Array[];
  const total = kept.length;
  try {
    for (const entry of kept) {
      {
        const fixtureId = entry.fixtureId;
        options.signal?.throwIfAborted();
        const row = await repo.store.readOnly(["projections"], (tx) => tx.get("projections", [saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE, fixtureId])) as TieredProjectionRow | undefined;
        assertTiered(row, `EXPORT_ARCHIVE_MISSING:${fixtureId}`);
        const text = await gunzipBase64ToText(row.payload, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES);
        assertTiered((await seasonSha256Text(text)) === row.sha256, `ARCHIVE_ROW_HASH:${fixtureId}`);
        const head = JSON.parse(text) as { seasonId?: unknown; rosterPackSha256?: unknown; archiveVersion: string; fixtureId?: string; internationalFixtureId?: string };
        assertTiered(head.seasonId === entry.seasonId && tieredArchiveFixtureId(head) === fixtureId && typeof head.rosterPackSha256 === "string", `EXPORT_ARCHIVE_BINDING:${fixtureId}`);
        packShas.add(head.rosterPackSha256 as string);
        const bytes = encoder.encode(text);
        hash.update(bytes);
        hash.update(newline);
        eventBytes += bytes.byteLength + newline.byteLength;
        await gzip.write(bytes);
        await gzip.write(newline);
        archiveCount += 1;
        await options.onArchive?.(archiveCount, total);
      }
    }
    options.signal?.throwIfAborted();
    eventParts = (await gzip.close()).parts;
  } catch (error) {
    await gzip.abort(error);
    throw error;
  }
  const packs: { sha256: string; rosterPack: StagedRosterPack }[] = [];
  for (const sha of [...packShas].sort()) {
    const pack = await repo.loadRosterPack(saveId, sha);
    assertTiered(pack, `EXPORT_ROSTER_PACK_MISSING:${sha}`);
    packs.push({ sha256: sha, rosterPack: pack });
  }
  const ndjson = (lines: readonly string[]) => lines.map((l) => `${l}\n`).join("");
  const payloads: { name: string; text: string }[] = [
    { name: "game.json", text: canonicalJson(saved) },
    { name: "completed-seasons.ndjson", text: ndjson(records.map((r) => canonicalJson(r))) },
    { name: "match-digests.ndjson", text: ndjson(digestSets.map((d) => canonicalJson(d))) },
    { name: "lifecycle-roster-packs.ndjson", text: ndjson(packs.map((p) => canonicalJson(p))) },
    ...(worldEditSet ? [{ name: TIERED_WORLD_EDIT_SET_EXPORT_ENTRY, text: canonicalJson(worldEditSet) }] : []),
  ];
  const files: Record<string, { bytes: number; sha256: string }> = {};
  const entries: { name: string; parts: Uint8Array[] }[] = [];
  for (const p of payloads) {
    const data = encoder.encode(p.text);
    files[p.name] = { bytes: data.byteLength, sha256: await seasonSha256Text(p.text) };
    entries.push({ name: `${p.name}.gz`, parts: [await gzipBytes(data)] });
  }
  files["match-events.ndjson"] = { bytes: eventBytes, sha256: hash.hex() };
  entries.push({ name: "match-events.ndjson.gz", parts: eventParts });
  const manifestFields = {
    compression: "gzip", saveSchema: PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, exportedAt,
    summary: { ...loaded.summary, kind: loaded.summary.kind }, careerProjectionSha256: state.careerProjection.projectionSha256,
    lifecycleSha256: state.lifecycle.lifecycleSha256, economySha256: state.economy.economySha256, rosterPackHashes: packs.map((p) => p.sha256),
    matchEventArchiveCount: archiveCount, files, nationPackCanonicalSha256: state.worldIdentity.nationPackCanonicalSha256,
  };
  // V9 has no state version; every later format names the save's world state version.
  const [archiveVersion, manifestSchema] = PORTABLE_FORMATS[format];
  const manifest = manifestSchema.parse({
    archiveVersion, ...manifestFields, ...(format === "V9" ? {} : { stateVersion: saved.worldStateVersion }),
    ...(carriesEditSet(format) ? { worldEditSetSha256: worldEditSet?.worldEditSetSha256 ?? null } : {}),
  });
  options.signal?.throwIfAborted();
  return makeZipFromParts([{ name: "manifest.json", parts: [encoder.encode(canonicalJson(manifest))] }, ...entries]);
}

/**
 * Reads and fully validates an export V9 as `readPortableV9` does, with the same checks in the same order and the
 * same refusal codes, but without holding every archive (stage 4A, item 30). The match-event payload is decompressed
 * twice, chunk by chunk: first to check its size, hash and lines, then to check each archive in turn and prepare its
 * stored row. The archives come back prepared for `commit`, bound to the state, not as objects.
 */
export async function readPortableV9Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
  manifest: PersistentWorldPortableV9Manifest; state: PersistentWorldStateV8Lifecycle3; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
}> {
  const read = await readPrepared(bytes, options, "V9");
  assertTiered(read.state.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, `IMPORT_STATE_VERSION:${read.state.worldStateVersion}`);
  return { ...read, manifest: read.manifest as PersistentWorldPortableV9Manifest, state: read.state };
}

/**
 * Reads and fully validates an export V10 (stage 4C) as `readPortableV9Prepared` reads a V9: the same checks and
 * refusal codes, for any 24-club save state, with the kept archives of a match-day save's season under way checked
 * against the save's own completions.
 */
export async function readPortableV10Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
  manifest: PersistentWorldPortableV10Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
}> {
  const read = await readPrepared(bytes, options, "V10");
  return { ...read, manifest: read.manifest as PersistentWorldPortableV10Manifest };
}

/** Reads and fully validates an export V11 (stage 5E) as `readPortableV10Prepared` reads a V10, for a world state V10 save. */
export async function readPortableV11Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
  manifest: PersistentWorldPortableV11Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
}> {
  const read = await readPrepared(bytes, options, "V11");
  return { ...read, manifest: read.manifest as PersistentWorldPortableV11Manifest };
}

/** Reads and fully validates an export V12 (stage 7A) as `readPortableV11Prepared` reads a V11, for a world state V11 save. */
export async function readPortableV12Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
  manifest: PersistentWorldPortableV12Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
}> {
  const read = await readPrepared(bytes, options, "V12");
  return { ...read, manifest: read.manifest as PersistentWorldPortableV12Manifest };
}

/** Reads and fully validates an export V13 (step 6) as `readPortableV12Prepared` reads a V12, for a world state V12 save. */
export async function readPortableV13Prepared(bytes: Uint8Array, options: TieredStreamedOptions = {}): Promise<{
  manifest: PersistentWorldPortableV13Manifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
}> {
  const read = await readPrepared(bytes, options, "V13");
  return { ...read, manifest: read.manifest as PersistentWorldPortableV13Manifest };
}

/** The archive version a portable file's manifest names, read without validating anything else. */
export function portableArchiveVersion(bytes: Uint8Array): string {
  const zip = parseZip(bytes, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
  const manifestBytes = zip.get("manifest.json");
  assertTiered(manifestBytes, "IMPORT_MANIFEST_MISSING");
  return String((JSON.parse(decoder.decode(manifestBytes)) as { archiveVersion?: unknown }).archiveVersion);
}

/** Stage 5F: a portable file's entry index and manifest, read from bytes or from the file itself, copying no entry. */
async function openPortable(input: Uint8Array | Blob) {
  const source = zipSourceOf(input);
  const zip = await indexZip(source, MAX_PORTABLE_V9_BYTES, MAX_PORTABLE_V9_BYTES);
  const at = zip.get("manifest.json");
  assertTiered(at, "IMPORT_MANIFEST_MISSING");
  const manifestRaw = JSON.parse(decoder.decode(await source.read(at.start, at.start + at.size))) as { archiveVersion?: unknown };
  return { source, zip, manifestRaw };
}

async function readPrepared(bytes: Uint8Array, options: TieredStreamedOptions, format: PortableFormat): Promise<{
  manifest: PortableManifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; preparedArchives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
}> {
  options.signal?.throwIfAborted();
  const { prepared: _prepared, archives, worldEditSet: _set, ...read } = await readPortable(await openPortable(bytes), options, format);
  void _prepared; void _set;
  return { ...read, preparedArchives: archives };
}

/**
 * Reads and checks a portable file. Without `stage` it hands back the finished seasons, digest sets, roster packs and
 * archives as checked objects and prepared archive rows. With `stage` (stage 5F, the streamed import) each item's
 * stored row is prepared as `commit` would prepare it and handed to `stage` about 8 MiB at a time, and every
 * decompressed text, parsed object and row is let go once it is checked and stored, so the import holds little more
 * than the state.
 */
async function readPortable(opened: { source: ZipSource; zip: Map<string, { start: number; size: number }>; manifestRaw: { archiveVersion?: unknown } }, options: TieredStreamedOptions, format: PortableFormat, stage?: (rows: PreparedRow[]) => Promise<void>, washouts?: TieredWashoutCheck): Promise<{
  manifest: PortableManifest; state: TieredCareerSaveState; records: CompletedTieredSeasonRecord[];
  digestSets: TieredMatchDigestSet[]; prepared: PreparedTieredImport; archives: PreparedTieredArchives; rosterPacks: StagedRosterPack[];
  /** Stage E2b: the world edit set an export V20 carries, checked against the state's identity; null otherwise. */
  worldEditSet: WorldEditSetV1 | null;
}> {
  const { source, zip, manifestRaw } = opened;
  const keep = !stage;
  const [expectedVersion, manifestSchema] = PORTABLE_FORMATS[format];
  assertTiered(manifestRaw.archiveVersion === expectedVersion, `IMPORT_ARCHIVE_VERSION:${String(manifestRaw.archiveVersion)}`);
  const manifest = manifestSchema.parse(manifestRaw);
  // Stage E2b: an export V20 of a career from a world edit set holds the set too (the match events stay last).
  const editSetSha = carriesEditSet(format) ? (manifest as PersistentWorldPortableV20Manifest | PersistentWorldPortableV21Manifest | PersistentWorldPortableV22Manifest | PersistentWorldPortableV23Manifest | PersistentWorldPortableV25Manifest | PersistentWorldPortableV26Manifest | PersistentWorldPortableV27Manifest | PersistentWorldPortableV28Manifest | PersistentWorldPortableV29Manifest).worldEditSetSha256 : null;
  const names = ["game.json", "completed-seasons.ndjson", "match-digests.ndjson", "lifecycle-roster-packs.ndjson", ...(editSetSha ? [TIERED_WORLD_EDIT_SET_EXPORT_ENTRY] : []), "match-events.ndjson"];
  assertTiered(canonicalJson(Object.keys(manifest.files).sort()) === canonicalJson([...names].sort()), "IMPORT_FILE_SET");
  assertTiered(canonicalJson([...zip.keys()].sort()) === canonicalJson(["manifest.json", ...names.map((n) => `${n}.gz`)].sort()), "IMPORT_ZIP_ENTRIES");
  const entry = (name: string) => { const e = zip.get(`${name}.gz`)!; return [e.start, e.start + e.size] as const; };
  // Each payload is checked first, then decompressed again when it is read (stage 5F), so no two are held at once.
  const limits = new Map<string, number>();
  const bytesOf = async (name: string) => gunzipBytes(await source.read(...entry(name)), limits.get(name)!);
  let expanded = 0;
  for (const name of names.slice(0, -1)) {
    limits.set(name, MAX_PORTABLE_V9_EXPANDED_BYTES - expanded);
    // Stage 7C (item 68): hashed as it is decompressed, holding neither the entry, its text nor a copy. For valid UTF-8
    // without a byte order mark these bytes are what the text's hash covers; any other entry is checked as before.
    const hash = createIncrementalSha256();
    const check = new TextDecoder("utf-8", { fatal: true });
    const head: number[] = [];
    let size = 0;
    let plain = true;
    for await (const chunk of gunzipStreamChunks(source.stream(...entry(name)), limits.get(name)!)) {
      hash.update(chunk);
      size += chunk.byteLength;
      if (head.length < 3) head.push(...chunk.subarray(0, 3 - head.length));
      if (plain) try { check.decode(chunk, { stream: true }); } catch { plain = false; }
    }
    if (plain) try { check.decode(); } catch { plain = false; }
    expanded += size;
    const file = manifest.files[name]!;
    if (size === file.bytes && (!plain || head.join() === "239,187,191")) assertTiered((await seasonSha256Text(decoder.decode(await bytesOf(name)))) === file.sha256, `IMPORT_FILE_HASH:${name}`);
    else assertTiered(size === file.bytes && hash.hex() === file.sha256, `IMPORT_FILE_HASH:${name}`);
  }
  // Pass 1 over the match events: size, hash, and the line rules of `readPortableV9` (ends with a newline, no blank line).
  const eventsName = "match-events.ndjson";
  const events = () => source.stream(...entry(eventsName));
  const eventLimit = MAX_PORTABLE_V9_EXPANDED_BYTES - expanded;
  const eventHash = createIncrementalSha256();
  let eventBytes = 0;
  let lineCount = 0;
  let previousByte = 0x0a;
  let blankLine = false;
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  for await (const chunk of gunzipStreamChunks(events(), eventLimit)) {
    eventHash.update(chunk);
    utf8.decode(chunk, { stream: true });
    for (let i = 0; i < chunk.byteLength; i += 1) {
      const b = chunk[i]!;
      if (b === 0x0a) {
        if (previousByte === 0x0a) blankLine = true;
        lineCount += 1;
      }
      previousByte = b;
    }
    eventBytes += chunk.byteLength;
  }
  utf8.decode();
  assertTiered(eventBytes === manifest.files[eventsName]!.bytes && eventHash.hex() === manifest.files[eventsName]!.sha256, `IMPORT_FILE_HASH:${eventsName}`);
  // Stage 7C (item 68): each NDJSON entry is read from the file as a stream, twice. `checkLines` makes the checks the
  // whole text had, with the same results in the same order (an empty text has no lines; otherwise it ends with a
  // newline, then no line is blank and every line is JSON); `parsedLines` then hands on one parsed line at a time.
  // Neither the entry's bytes, its text nor all its parsed lines are held at once. Each line is decoded on its own, so
  // only the first may lose a byte order mark, as only the start of the whole text did.
  const keepBom = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const text = (bytes: Uint8Array, first: boolean) => (first ? decoder : keepBom).decode(bytes);
  async function* entryLines(name: string): AsyncGenerator<[Uint8Array, boolean]> {
    let pending: Uint8Array[] = [];
    const take = (tail: Uint8Array) => { const out = new Uint8Array(pending.reduce((n, p) => n + p.byteLength, tail.byteLength)); let at = 0; for (const p of [...pending, tail]) { out.set(p, at); at += p.byteLength; } pending = []; return out; };
    for await (const chunk of gunzipStreamChunks(source.stream(...entry(name)), limits.get(name)!)) {
      let start = 0;
      for (let end = chunk.indexOf(10); end >= 0; end = chunk.indexOf(10, start)) { yield [take(chunk.subarray(start, end)), true]; start = end + 1; }
      // Copied: the platform may reuse a chunk's buffer once it has been read.
      pending.push(chunk.slice(start));
    }
    yield [take(new Uint8Array(0)), false];
  }
  const checkLines = async (name: string): Promise<number> => {
    let count = 0;
    let failure: unknown;
    let rest = 0;
    for await (const [bytes, ended] of entryLines(name)) {
      if (!ended) { rest = count === 0 && text(bytes, true).length === 0 ? -1 : bytes.byteLength; break; }
      if (failure === undefined) try { const l = text(bytes, count === 0); assertTiered(l.length > 0, `IMPORT_BLANK_LINE:${name}`); JSON.parse(l); } catch (e) { failure = e; }
      count += 1;
    }
    if (rest < 0) return 0;
    assertTiered(rest === 0, `IMPORT_NDJSON_END:${name}`);
    if (failure !== undefined) throw failure;
    return count;
  };
  async function* parsedLines(name: string): AsyncGenerator<unknown> {
    let first = true;
    for await (const [bytes, ended] of entryLines(name)) if (ended) { yield JSON.parse(text(bytes, first)) as unknown; first = false; }
  }
  const saved: TieredCareerSaveState = format === "V9"
    ? await validateTieredWorldState(JSON.parse(decoder.decode(await bytesOf("game.json"))))
    : await validateTieredCareerSaveState(JSON.parse(decoder.decode(await bytesOf("game.json"))));
  if (format === "V9") assertTiered(saved.worldStateVersion === PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, `IMPORT_STATE_VERSION:${saved.worldStateVersion}`);
  else assertTiered((manifest as Exclude<PortableManifest, PersistentWorldPortableV9Manifest>).stateVersion === saved.worldStateVersion, "IMPORT_MANIFEST_STATE_BINDING");
  const state = tieredSaveOpening(saved);
  assertTiered(
    manifest.summary.stateSha256 === saved.stateSha256 && manifest.summary.revision === saved.revision && manifest.summary.worldId === state.worldIdentity.worldId &&
      manifest.summary.careerId === state.careerId && manifest.summary.currentSeasonNumber === state.currentSeasonNumber &&
      manifest.summary.completedSeasonCount === state.completedSeasons.length && manifest.careerProjectionSha256 === state.careerProjection.projectionSha256 &&
      manifest.lifecycleSha256 === state.lifecycle.lifecycleSha256 && manifest.economySha256 === state.economy.economySha256 &&
      manifest.nationPackCanonicalSha256 === state.worldIdentity.nationPackCanonicalSha256,
    "IMPORT_MANIFEST_STATE_BINDING",
  );
  // Stage 9B: the wash-outs of the season under way are its fixtures' draws (the caller draws them; this package cannot).
  washouts?.state(saved);
  // Stage E2b: the set the export carries is the one the career's identity V3 names, whole and sealed.
  const identity = state.worldIdentity;
  assertTiered((identity.worldIdentityVersion === PERSISTENT_WORLD_IDENTITY_V3_VERSION ? identity.worldEdit.worldEditSetSha256 : null) === editSetSha, "IMPORT_WORLD_EDIT_SET_BINDING");
  const worldEditSet = editSetSha ? await parseWorldEditSetOf(JSON.parse(decoder.decode(await bytesOf(TIERED_WORLD_EDIT_SET_EXPORT_ENTRY))), editSetSha) : null;
  // With `stage`, each item's stored row is prepared here, as `commit` would prepare it, and stored in batches.
  const stored: PreparedRow[] = [];
  let batch: PreparedRow[] = [];
  let batchBytes = 0;
  const store = async (row: PreparedRow | null) => {
    if (row) { stored.push(row); batch.push(row); batchBytes += row.payload.length; }
    if (batch.length === 0 || (row && batchBytes < 1 << 23)) return;
    await stage!(batch);
    for (const r of batch) r.payload = "";
    batch = [];
    batchBytes = 0;
  };
  assertTiered((await checkLines("completed-seasons.ndjson")) === state.completedSeasons.length, "IMPORT_RECORD_COUNT");
  let records: CompletedTieredSeasonRecord[] = [];
  for await (const raw of parsedLines("completed-seasons.ndjson")) {
    const record = await validateCompletedTieredSeasonRecord(raw, state.completedSeasons[records.length]!.recordSha256);
    const kind = tieredRecordRowOf(state, record);
    assertTiered(kind && recordFollows(records.at(-1)?.completedSeasonVersion ?? null, record.completedSeasonVersion), `IMPORT_RECORD_VERSION:${record.seasonId}`);
    washouts?.record(record);
    records.push(record);
    if (!keep) { const text = canonicalJson(record); await store({ scope: kind.scope, key: record.seasonId, payload: text, sha256: await seasonSha256Text(text) }); }
  }
  assertTiered((await checkLines("match-digests.ndjson")) === state.seasonArchiveIndex.length, "IMPORT_DIGEST_SET_COUNT");
  // Stage 7C (item 68): after its digest set, a finished season is needed only for the completions its kept archives
  // are bound to, so without `keep` each season's record is let go once its digest set is checked.
  const seasonCount = records.length;
  const keptCompletions = records.map((r, k) => { const all = completionsOfRecord(r); return new Map((state.seasonArchiveIndex[k]?.keptFixtureIds ?? []).map((id) => [id, all.get(id)!])); });
  const digestSets: TieredMatchDigestSet[] = [];
  let k = 0;
  for await (const raw of parsedLines("match-digests.ndjson")) {
    const set = await validateTieredDigestSet(raw, state.seasonArchiveIndex[k]!, records[k]!);
    if (!keep) (records as unknown[])[k] = null;
    k += 1;
    for (const d of set.digests) CareerMatchDigestSchema.parse(d satisfies CareerMatchDigest);
    if (keep) digestSets.push(set); else await store(await digestRow(set));
  }
  if (!keep) records = [];
  await checkLines("lifecycle-roster-packs.ndjson");
  const rosterPacks: StagedRosterPack[] = [];
  const packShas = new Set<string>();
  for await (const line of parsedLines("lifecycle-roster-packs.ndjson")) {
    const item = line as { sha256?: unknown; rosterPack?: unknown } | null;
    assertTiered(typeof item === "object" && item !== null && Object.keys(item).sort().join() === "rosterPack,sha256", "IMPORT_ROSTER_PACK_LINE");
    const pack = StagedRosterPackSchema.parse(item.rosterPack);
    const text = canonicalJson(pack);
    const sha = await seasonSha256Text(text);
    assertTiered(sha === item.sha256 && !packShas.has(sha), "IMPORT_ROSTER_PACK_HASH");
    packShas.add(sha);
    if (keep) rosterPacks.push(pack); else await store({ scope: PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, key: sha, payload: text, sha256: sha });
  }
  assertTiered(canonicalJson([...packShas].sort()) === canonicalJson(manifest.rosterPackHashes), "IMPORT_ROSTER_PACK_SET");
  if (eventBytes > 0) {
    assertTiered(previousByte === 0x0a, `IMPORT_NDJSON_END:${eventsName}`);
    assertTiered(!blankLine, `IMPORT_BLANK_LINE:${eventsName}`);
  }
  // The kept archives: each finished season's, then (V10, a match-day save) those of the season under way, in play order.
  const progressKept = isTieredMatchDaySave(saved) ? saved.progress.keepRecords.filter((r) => r.keepsArchive).map((r) => ({ id: r.fixtureId, season: seasonCount })) : [];
  const expected = [...state.seasonArchiveIndex.flatMap((e, i) => e.keptFixtureIds.map((id) => ({ id, season: i }))), ...progressKept];
  assertTiered(lineCount === expected.length && manifest.matchEventArchiveCount === expected.length, "IMPORT_ARCHIVE_COUNT");
  // Each kept archive's completion.
  const completions = [...keptCompletions, ...(isTieredMatchDaySave(saved) ? [completionsOfProgress(saved)] : [])];
  const completionOf = expected.map(({ id, season }) => completions[season]!.get(id)!);
  completions.length = 0;
  keptCompletions.length = 0;
  // Stage 7C (item 68): without `keep`, the opening's rows are made and stored here, before the archives, when the
  // least is held, rather than by the commit at the end. If making them fails, the commit makes them again and fails
  // as it always did.
  let opening: StoredOpeningRows | null = null;
  if (!keep) try { opening = await openingRowsFor(state); } catch { /* left to the commit */ }
  if (opening) for (const row of [...opening.history, opening.opening]) await store(row);
  // Pass 2: each archive in turn, checked as `readPortableV9` checks it, then its stored row prepared and the archive released.
  const rows: PreparedRow[] = [];
  const packs: string[] = [];
  let storedBytes = 0;
  const usedPacks = new Set<string>();
  let i = 0;
  for await (const line of ndjsonLines(gunzipStreamChunks(events(), eventLimit))) {
    options.signal?.throwIfAborted();
    const { id } = expected[i]!;
    const raw = JSON.parse(decoder.decode(line)) as unknown;
    assertTiered(tieredArchiveFixtureId(raw as TieredMatchEventArchive) === id, `IMPORT_ARCHIVE_ORDER:${id}`);
    const archive = await validateTieredMatchEventArchive(raw, completionOf[i]!, state.currentSeason.modelHash);
    assertTiered(packShas.has(archive.rosterPackSha256), `IMPORT_ARCHIVE_ROSTER_PACK:${id}`);
    usedPacks.add(archive.rosterPackSha256);
    const row = await archiveRow(archive);
    storedBytes += row.payload.length; // base64: one byte a character
    if (keep) rows.push(row); else await store(row);
    packs.push(archive.rosterPackSha256);
    i += 1;
    await options.onArchive?.(i, expected.length);
  }
  assertTiered(i === expected.length, "IMPORT_ARCHIVE_COUNT");
  assertTiered(usedPacks.size === packShas.size, "IMPORT_UNUSED_ROSTER_PACK");
  assertPersistentWorldArchiveStoredTotal(storedBytes);
  if (!keep) await store(null);
  const archives: PreparedTieredArchives = { stateSha256: saved.stateSha256, rows: rows.map((r, k) => ({ fixtureId: r.key, payload: r.payload, sha256: r.sha256, rosterPackSha256: packs[k]! })) };
  PREPARED_ARCHIVES.add(archives);
  const prepared: PreparedTieredImport = { stateSha256: saved.stateSha256, rows: stored, packs, openingSha256: opening?.opening.sha256 };
  PREPARED_IMPORTS.add(prepared);
  return { manifest, state: saved, records, digestSets, prepared, archives, rosterPacks, worldEditSet };
}

/**
 * Stage 9B: what an import asks its caller about wash-outs: each finished season's record in turn, and the save's own season
 * under way. Either throws (`IMPORT_WASHOUT_MISMATCH`) when a fixture is a wash-out and its draw is not, or the other way.
 */
export type TieredWashoutCheck = Readonly<{ record: (record: CompletedTieredSeasonRecord) => void; state: (state: TieredCareerSaveState) => void }>;

/**
 * Imports an export V9, V10 (stage 4C), V11 (stage 5E), V12 (stage 7A), V13 (step 6), V14 (stage 7D), V15 (stage 7F), V16 (stage 8A), V17 (name layer), V18 (stage 8B), V19 (stage 8C), V20 (stage E2b), V21 (stage 9B) V22 (the remembered order) V23 (the default names) or V25 (fixture captain V3 in internationals) as a new save, read with `readPortableV9Prepared` or `readPortableV10Prepared`
 * by the archive version its manifest names. No save exists unless the whole file validates. Stage 5F: the file may be
 * a `Blob` (the browser's `File`), read in pieces; its rows are stored as it is read and checked, under a save id no
 * save names until the commit writes the game record, and deleted again if any check or the commit fails.
 */
export async function importPortableStreamed(
  repo: TieredWorldRepository, bytes: Uint8Array | Blob,
  input: {
    saveId: string; title: string; ownerId: string; now: number; updatedAt: string;
    /**
     * Stage E2b (stage 10A section 3.7): called before the commit with the state read and its world edit set (null for a
     * career not from one), so the caller can re-apply the set to its pinned base world, which this package cannot do.
     * A throw refuses the import and deletes the rows staged so far.
     */
    checkWorldEdit?: (state: TieredCareerSaveState, worldEditSet: WorldEditSetV1 | null) => void | Promise<void>;
    /** Stage 9B: draws every fixture's weather again as an export V21, V22, V23 or V25 is read. Required for them, so none is imported unchecked. */
    checkWashouts?: TieredWashoutCheck;
  },
  options: TieredStreamedOptions = {},
): Promise<{ summary: TieredWorldSaveSummary; state: TieredCareerSaveState }> {
  const opened = await openPortable(bytes);
  const archiveVersion = String(opened.manifestRaw.archiveVersion);
  // An archive version no format names is read as V9, whose check then refuses it.
  const format = ((Object.keys(PORTABLE_FORMATS) as PortableFormat[]).find((f) => f !== "V9" && PORTABLE_FORMATS[f][0] === archiveVersion) ?? "V9");
  assertTiered(!holdsWashouts(format) || input.checkWashouts, "IMPORT_WASHOUT_CHECK_MISSING");
  options.signal?.throwIfAborted();
  // Stage 5F: the rows are stored as the file is read and checked, under a save id no save names until the commit
  // writes its game record. If anything fails they are deleted again; a save already at this id is never touched.
  const staged: PreparedRow[] = [];
  try {
    const read = await readPortable(opened, options, format, async (rows) => {
      await repo.store.readWrite(["games", "projections"], async (tx) => {
        assertTiered(!(await tx.get("games", input.saveId)), "SAVE_ALREADY_EXISTS");
        for (const row of rows) tx.put("projections", { saveId: input.saveId, ...row } satisfies TieredProjectionRow);
      });
      staged.push(...rows);
    }, holdsWashouts(format) ? input.checkWashouts : undefined);
    options.signal?.throwIfAborted();
    await input.checkWorldEdit?.(read.state, read.worldEditSet ?? null);
    assertTiered(await repo.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
    const { summary } = await repo.commit({
      saveId: input.saveId, kind: "IMPORTED", title: input.title, expectedRevision: null, state: read.state, ownerId: input.ownerId, now: input.now,
      updatedAt: input.updatedAt, preparedImport: read.prepared, ...(read.worldEditSet ? { worldEditSet: read.worldEditSet } : {}),
    });
    // The state the import checked and stored, so a caller need not load it straight back.
    return { summary, state: read.state };
  } catch (error) {
    if (staged.length > 0) await repo.store.readWrite(["projections"], async (tx) => { for (const r of staged) tx.delete("projections", [input.saveId, r.scope, r.key]); }).catch(() => undefined);
    throw error;
  }
}

/** Imports an export V9 as `importPortableV9` does, reading it with `readPortableV9Prepared` (stage 4A, item 30). */
export async function importPortableV9Streamed(
  repo: TieredWorldRepository, bytes: Uint8Array, input: { saveId: string; title: string; ownerId: string; now: number; updatedAt: string }, options: TieredStreamedOptions = {},
): Promise<{ summary: TieredWorldSaveSummary }> {
  const read = await readPortableV9Prepared(bytes, options);
  options.signal?.throwIfAborted();
  assertTiered(await repo.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
  return repo.commit({
    saveId: input.saveId, kind: "IMPORTED", title: input.title, expectedRevision: null, state: read.state, ownerId: input.ownerId, now: input.now,
    updatedAt: input.updatedAt, completedRecords: read.records, digestSets: read.digestSets, preparedArchives: read.preparedArchives, rosterPacks: read.rosterPacks,
  });
}

/** Imports an export V9 as a new save (kind IMPORTED). Nothing is written unless the whole file validates. */
export async function importPortableV9(repo: TieredWorldRepository, bytes: Uint8Array, input: { saveId: string; title: string; ownerId: string; now: number; updatedAt: string }): Promise<{ summary: TieredWorldSaveSummary }> {
  const read = await readPortableV9(bytes);
  assertTiered(await repo.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
  return repo.commit({
    saveId: input.saveId, kind: "IMPORTED", title: input.title, expectedRevision: null, state: read.state, ownerId: input.ownerId, now: input.now,
    updatedAt: input.updatedAt, completedRecords: read.records, digestSets: read.digestSets, archives: read.archives, rosterPacks: read.rosterPacks,
  });
}
