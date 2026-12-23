import { MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_IDENTITY_V3_VERSION, TIERED_MATCH_DIGEST_SET_ROW_SCOPE, TIERED_SEASON_HISTORY_ROW_SCOPE, TIERED_STORED_OPENING_ROW_SCOPE, TIERED_WORLD_EDIT_SET_ROW_SCOPE, type T20InternationalMatchCompletion, type T20TierMatchCompletion, type TieredWorldSaveSummary,
} from "@lcxxvi/contracts/tiered";
import { PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE } from "./persistent-world.js";
import { CAREER_MATCH_EVENTS_GZIP_SCOPE, gunzipBase64ToText, seasonSha256Text } from "./season.js";
import { PREPARED_IMPORTS, assertTiered, type PreparedRow, type PreparedTieredImport } from "./tiered-internal.js";
import {
  completionsOfProgress, completionsOfRecord, isTieredMatchDaySave, recordRowNamed, recoveredTitle, tieredRecordRowsOf, tieredSaveOpening, validateCompletedTieredSeasonRecord, validateTieredMatchEventArchive,
  type TieredCareerSaveState, type TieredProjectionRow, type TieredStreamedOptions, type TieredWorldRepository,
} from "./tiered-world.js";

/** As much row text as one storage transaction of the copy holds, but for a single larger row. */
const BATCH_BYTES = 1 << 21;

/**
 * Continues a career whose newest checkpoint is damaged: copies the newest whole checkpoint, and the rows it needs, to
 * a new save. The damaged save is only read. No format is new: the rows are copied as they are stored, and the commit
 * that writes the new save is the one a streamed import uses.
 *
 * Every row is checked first, one at a time: against its stored hash, and against what the state says of it. If one is
 * missing or wrong the copy is refused (`RECOVERY_SOURCE_ROW`) and nothing has been written. The rows are then stored
 * in batches under a save id no save names until the commit writes the game record, and deleted again if that fails.
 */
export async function copyRecoveredSave(
  repo: TieredWorldRepository, sourceSaveId: string, input: { saveId: string; ownerId: string; now: number; updatedAt: string }, options: TieredStreamedOptions = {},
): Promise<{ summary: TieredWorldSaveSummary; state: TieredCareerSaveState }> {
  const loaded = await repo.load(sourceSaveId);
  assertTiered(loaded, "RECOVERY_SAVE_NOT_FOUND");
  assertTiered(loaded.recovered, "RECOVERY_NOT_NEEDED");
  const saved = loaded.state;
  const state = tieredSaveOpening(saved);
  const read = async (scope: string, key: string) => {
    const row = await repo.store.readOnly(["projections"], (tx) => tx.get("projections", [sourceSaveId, scope, key])) as TieredProjectionRow | undefined;
    assertTiered(row, `RECOVERY_SOURCE_ROW:${key}`);
    return row;
  };
  // What the copy needs, by scope, key and hash; the payloads are not held.
  const needed: PreparedRow[] = [];
  /** Reads a row and checks it; a row that fails its check in any way is damaged. */
  const check = async <T>(scope: string, key: string, valid: (row: TieredProjectionRow) => Promise<T>): Promise<T> => {
    const row = await read(scope, key);
    const value = await valid(row).catch(() => assertTiered(false, `RECOVERY_SOURCE_ROW:${key}`)) as T;
    needed.push({ scope, key, payload: "", sha256: row.sha256 });
    return value;
  };
  // World state V10 and later: the opening's own rows, which `load` has just joined and checked against the state. They
  // are copied as stored, and first: building them again at the commit, with every other row stored, set the peak memory.
  const textRow = async (row: TieredProjectionRow) => assertTiered((await seasonSha256Text(row.payload)) === row.sha256, "ROW_HASH");
  let openingSha256: string | undefined;
  if (await repo.store.readOnly(["projections"], async (tx) => (await tx.get("projections", [sourceSaveId, TIERED_STORED_OPENING_ROW_SCOPE, state.stateSha256])) !== undefined)) {
    await check(TIERED_STORED_OPENING_ROW_SCOPE, state.stateSha256, textRow);
    openingSha256 = needed[0]!.sha256;
    for (const ref of state.completedSeasons) await check(TIERED_SEASON_HISTORY_ROW_SCOPE, ref.seasonId, textRow);
  }
  // Stage E2b: a career made from an edit set keeps the set in its own row, which the state names by hash.
  if (state.worldIdentity.worldIdentityVersion === PERSISTENT_WORLD_IDENTITY_V3_VERSION) {
    await check(TIERED_WORLD_EDIT_SET_ROW_SCOPE, state.worldIdentity.worldEdit.worldEditSetSha256, () => repo.loadWorldEditSet(sourceSaveId, saved));
  }
  const packs = new Set<string>();
  const total = state.seasonArchiveIndex.reduce((n, e) => n + e.keptFixtureIds.length, 0) + (isTieredMatchDaySave(saved) ? saved.progress.keepRecords.filter((r) => r.keepsArchive).length : 0);
  let done = 0;
  const checkArchives = async (fixtureIds: readonly string[], completions: Map<string, T20TierMatchCompletion | T20InternationalMatchCompletion>) => {
    for (const id of fixtureIds) {
      options.signal?.throwIfAborted();
      packs.add(await check(CAREER_MATCH_EVENTS_GZIP_SCOPE, id, async (row) => {
        const text = await gunzipBase64ToText(row.payload, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES);
        assertTiered((await seasonSha256Text(text)) === row.sha256, "ARCHIVE_ROW_HASH");
        return (await validateTieredMatchEventArchive(JSON.parse(text), completions.get(id)!, state.currentSeason.modelHash)).rosterPackSha256;
      }));
      await options.onArchive?.(++done, total);
    }
  };
  // Stage 9B: a world state V20 career may hold V3 and V2 records, so each season's row is the one the state names.
  const kinds = tieredRecordRowsOf(state.worldStateVersion);
  const recordScope = async (seasonId: string, recordSha256: string) => {
    for (const { scope } of kinds) {
      const row = await repo.store.readOnly(["projections"], (tx) => tx.get("projections", [sourceSaveId, scope, seasonId])) as TieredProjectionRow | undefined;
      if (recordRowNamed([row], recordSha256)) return scope;
    }
    return kinds[0]!.scope;
  };
  for (const [i, ref] of state.completedSeasons.entries()) {
    const record = await check(await recordScope(ref.seasonId, ref.recordSha256), ref.seasonId, async (row) => {
      assertTiered((await seasonSha256Text(row.payload)) === row.sha256, "RECORD_ROW_HASH");
      return validateCompletedTieredSeasonRecord(JSON.parse(row.payload), ref.recordSha256);
    });
    const entry = state.seasonArchiveIndex[i]!;
    await check(TIERED_MATCH_DIGEST_SET_ROW_SCOPE, entry.seasonId, () => repo.loadDigestSet(sourceSaveId, entry));
    await checkArchives(entry.keptFixtureIds, completionsOfRecord(record));
  }
  if (isTieredMatchDaySave(saved)) await checkArchives(saved.progress.keepRecords.filter((r) => r.keepsArchive).map((r) => r.fixtureId), completionsOfProgress(saved));
  for (const sha of packs) await check(PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, sha, () => repo.loadRosterPack(sourceSaveId, sha));

  const staged: TieredProjectionRow[] = [];
  try {
    let batch: TieredProjectionRow[] = [];
    let bytes = 0;
    for (const [i, { scope, key, sha256 }] of needed.entries()) {
      options.signal?.throwIfAborted();
      const row = await read(scope, key);
      assertTiered(row.sha256 === sha256, `RECOVERY_SOURCE_ROW:${key}`);
      batch.push({ saveId: input.saveId, scope, key, payload: row.payload, sha256 });
      bytes += row.payload.length;
      if (bytes < BATCH_BYTES && i < needed.length - 1) continue;
      await repo.store.readWrite(["games", "projections"], async (tx) => {
        assertTiered(!(await tx.get("games", input.saveId)), "SAVE_ALREADY_EXISTS");
        for (const r of batch) tx.put("projections", r);
      });
      staged.push(...batch.map((r) => ({ ...r, payload: "" })));
      batch = [];
      bytes = 0;
    }
    const prepared: PreparedTieredImport = { stateSha256: saved.stateSha256, rows: needed, packs: [...packs], openingSha256 };
    PREPARED_IMPORTS.add(prepared);
    assertTiered(await repo.acquireLease(input.saveId, input.ownerId, input.now), "IMPORT_LEASE");
    const { summary } = await repo.commit({
      ...input, kind: loaded.summary.kind, title: recoveredTitle(loaded.summary.title), expectedRevision: null, state: saved, preparedImport: prepared,
    });
    return { summary, state: saved };
  } catch (error) {
    if (staged.length > 0) await repo.store.readWrite(["projections"], async (tx) => { for (const r of staged) tx.delete("projections", [r.saveId, r.scope, r.key]); }).catch(() => undefined);
    throw error;
  }
}
