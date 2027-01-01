import { canonicalJson } from "@lcxxvi/contracts";
import { INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION, INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, type TieredMatchDigestSet } from "@lcxxvi/contracts/tiered";
import { CAREER_MATCH_EVENTS_GZIP_SCOPE, gzipToBase64, seasonSha256Text } from "./season.js";
import type { TieredMatchEventArchive } from "./tiered-world.js";

/**
 * Stage 7A.0 (owner decision 62 of 7 December 2026): what the 24-club career's repository (`tiered-world.ts`) and its
 * portable export and import (`tiered-portable.ts`, loaded only when the player exports or imports) both use. Moved
 * here unchanged so the two can share it without the package entry (`@lcxxvi/persistence/tiered`) exporting the
 * prepared-import marks: only this package's own code can mark a prepared import, so `commit` still refuses one it did
 * not make.
 */
export function assertTiered(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_WORLD_${code}`);
}

export type PreparedRow = { scope: string; key: string; payload: string; sha256: string };

/**
 * Archives an import has already checked (stage 4A, item 30): each one's stored row, prepared once while the file was
 * read, so the commit stores it without checking or compressing it again. Only `readPortableV9Prepared` makes these,
 * and they are bound to the state they were checked against.
 */
export type PreparedTieredArchives = Readonly<{
  stateSha256: string;
  rows: readonly Readonly<{ fixtureId: string; payload: string; sha256: string; rosterPackSha256: string }>[];
}>;
export const PREPARED_ARCHIVES = new WeakSet<object>();
/**
 * Stage 5F: the rows a streamed import has stored as it read and checked its file (finished seasons, digest sets, roster
 * packs and archives, each prepared exactly as `commit` would prepare it), named by scope and key, with the roster
 * packs the archives use. Only the streamed import makes these, bound to the state they were checked against; the
 * commit then writes the save that names them.
 */
export type PreparedTieredImport = Readonly<{ stateSha256: string; rows: readonly PreparedRow[]; packs: readonly string[]; openingSha256?: string | undefined }>;
export const PREPARED_IMPORTS = new WeakSet<object>();

export type CheckpointRow = { saveId: string; generation: number; checkpointSerial: number; revision: number; payload: string; sha256: string; createdAt: string };

export function tieredArchiveFixtureId(archive: { archiveVersion: string; fixtureId?: string; internationalFixtureId?: string }): string {
  return archive.archiveVersion === INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION || archive.archiveVersion === INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION ? archive.internationalFixtureId! : archive.fixtureId!;
}

/** Prepares an archive's stored row: base64 of gzip of its canonical JSON (`CAREER_MATCH_EVENTS_GZIP_V1`). */
export async function archiveRow(archive: TieredMatchEventArchive): Promise<PreparedRow> {
  const text = canonicalJson(archive);
  return { scope: CAREER_MATCH_EVENTS_GZIP_SCOPE, key: tieredArchiveFixtureId(archive), payload: await gzipToBase64(text), sha256: await seasonSha256Text(text) };
}

/** Prepares a digest set's stored row (compressed as the archives are; the hash is of the canonical JSON). */
export async function digestRow(set: TieredMatchDigestSet): Promise<PreparedRow> {
  const text = canonicalJson(set);
  return { scope: TIERED_MATCH_DIGEST_SET_ROW_SCOPE, key: set.seasonId, payload: await gzipToBase64(text), sha256: await seasonSha256Text(text) };
}

/**
 * The opening hash a world state V10 checkpoint names, read from the start of its canonical JSON without parsing it:
 * an opening checkpoint (`checkpointVersion` first) or a match-day checkpoint (`openingStateSha256` first). Null for
 * any other checkpoint.
 */
export function openingShaOfCheckpoint(payload: string): string | null {
  const match = /^\{(?:"checkpointVersion":"LC_TIERED_OPENING_CHECKPOINT_V1",)?"openingStateSha256":"([0-9a-f]{64})"/.exec(payload);
  return match ? match[1]! : null;
}
