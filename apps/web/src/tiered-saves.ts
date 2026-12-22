/**
 * The saved three-tier careers, read from their catalogue rows only (never a career itself), for the list on the
 * three-tier page and the title screen's Continue. This module is in the first page load, so it imports nothing of the
 * three-tier career; tests/unit/tiered-saves.test.ts holds the two names below to the ones the career's store uses.
 */
export const TIERED_SAVE_RECORD_TYPE = "PERSISTENT_TIERED_WORLD";
export const TIERED_ACTIVE_KEY = "activeTieredWorldSaveId";

export type TieredSaveRow = {
  saveId: string; title: string; imported: boolean; teamId: string | null; tierNumber: string | null; seasonNumber: number; calendarYear: number;
  completedSeasons: number; completedFixtures: number; phase: string; currentDate: string; updatedAt: string;
};
/** A stored row whose details cannot be read: named as well as it can be, and never offered to open. */
export type DamagedTieredSave = { saveId: string; title: string | null };
export type TieredSaves = { activeId: string | null; saves: TieredSaveRow[]; damaged: DamagedTieredSave[] };

const text = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const count = (value: unknown): number | null => (Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : null);

/** Sorts the stored rows into readable careers (newest save first) and damaged ones. Each row is judged on its own. */
export function tieredSavesOf(rows: readonly unknown[], active: unknown): TieredSaves {
  const saves: TieredSaveRow[] = [];
  const damaged: DamagedTieredSave[] = [];
  for (const raw of rows) {
    const row = raw as Record<string, unknown> | null;
    if (row?.recordType !== TIERED_SAVE_RECORD_TYPE) continue;
    const saveId = String(row.saveId);
    const title = text(row.title);
    const updatedAt = text(row.updatedAt);
    const currentDate = text(row.currentDate);
    const phase = text(row.phase);
    const [seasonNumber, calendarYear, completedSeasons, completedFixtures] =
      [row.currentSeasonNumber, row.currentCalendarYear, row.completedSeasonCount, row.completedFixtures].map(count) as (number | null)[];
    if (title === null || updatedAt === null || Number.isNaN(Date.parse(updatedAt)) || currentDate === null || !/^\d{4}-\d\d-\d\d$/.test(currentDate)
      || phase === null || seasonNumber == null || calendarYear == null || completedSeasons == null || completedFixtures == null) {
      damaged.push({ saveId, title });
      continue;
    }
    saves.push({
      saveId, title, imported: row.kind === "IMPORTED", teamId: text(row.controlledTeamId), tierNumber: /^tier-(\d)$/.exec(String(row.controlledTeamTierId))?.[1] ?? null,
      seasonNumber, calendarYear, completedSeasons, completedFixtures, phase, currentDate, updatedAt,
    });
  }
  saves.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
  return { activeId: text(active), saves, damaged };
}

/** Reads the rows and the last-open career's id from the game's database, which it never creates or changes. */
export async function readTieredSaves(): Promise<TieredSaves> {
  const db = await new Promise<IDBDatabase | null>((resolve, reject) => {
    const request = indexedDB.open("lord-cricket-xxvi", 1);
    let missing = false;
    // No database yet: leave its creation to the save repositories.
    request.onupgradeneeded = () => { missing = true; request.transaction!.abort(); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => (missing ? resolve(null) : reject(request.error ?? new Error("Unable to open IndexedDB")));
  });
  if (!db) return tieredSavesOf([], null);
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(["games", "settings"], "readonly");
      const games = tx.objectStore("games").getAll();
      const active = tx.objectStore("settings").get(TIERED_ACTIVE_KEY);
      tx.oncomplete = () => resolve(tieredSavesOf(games.result, (active.result as { value?: unknown } | undefined)?.value));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    });
  } finally {
    db.close();
  }
}
