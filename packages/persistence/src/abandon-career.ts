/**
 * "Abandon career" (owner request 14 of 26 December 2026): deletes one career, and only that career, from this browser.
 *
 * Everything goes in one IndexedDB transaction, so an interruption (a closed tab, a full disk, a crash) leaves the
 * career exactly as it was: there is never a career that half opens. It works on the stored rows without reading the
 * career itself, so a damaged career that will not open can be abandoned too.
 *
 * What belongs to a career: its catalogue row, checkpoints, events, commands and projections; every settings row named
 * after it (`<word>:<saveId>` and `<word>:<saveId>:<number>`, the writer lease included); the "last open" pointers that
 * name it; and the links from its fixtures to their matches. World packs, edit sets and name layers are shared and are
 * left alone, and so are match saves: a match without its link is a plain exhibition.
 *
 * The module has its own entry (`@lcxxvi/persistence/abandon-career`) and imports nothing, so that asking for it loads
 * none of the career code.
 */
const DB_NAME = "lord-cricket-xxvi";
const DB_VERSION = 1;
const ROW_STORES = ["snapshots", "events", "commands", "projections"] as const;
const STORES = ["games", "settings", ...ROW_STORES] as const;
/** The settings rows that name the career to resume, and the one that names the match to resume. */
const CAREER_POINTERS = ["activeSeasonSaveId", "activeRosterSeasonSaveId", "activeTieredWorldSaveId"] as const;
const MATCH_POINTER = "activeSaveId";
const BINDING_PREFIX = "managed-binding:";

export const CAREER_RECORD_TYPES = ["SEASON", "ROSTER_SEASON", "PERSISTENT_WORLD", "PERSISTENT_TIERED_WORLD"] as const;
export type CareerRecordType = (typeof CAREER_RECORD_TYPES)[number];

export type AbandonCareerRefusal = "NOT_A_CAREER" | "OPEN_ELSEWHERE" | "MATCH_OPEN_ELSEWHERE";
export class AbandonCareerError extends Error {
  constructor(readonly code: AbandonCareerRefusal) {
    super(`ABANDON_CAREER_${code}`);
    this.name = "AbandonCareerError";
  }
}

/** The save a settings row belongs to: the same rule as `settingOwner` in save-bundle.ts (held to it by a test). */
export function ownedSetting(key: IDBValidKey, isSave: (saveId: string) => boolean): string | null {
  const rest = typeof key === "string" ? /^[A-Za-z][A-Za-z-]*:(.+)$/.exec(key)?.[1] : undefined;
  if (rest === undefined) return null;
  if (isSave(rest)) return rest;
  const stripped = rest.replace(/:\d+$/, "");
  return stripped !== rest && isSave(stripped) ? stripped : null;
}

const req = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
});

/** Opens the game's database without ever creating it; null when there is none. */
function openExisting(databaseName: string): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, DB_VERSION);
    let missing = false;
    request.onupgradeneeded = () => { missing = true; request.transaction!.abort(); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => (missing ? resolve(null) : reject(request.error ?? new Error("Unable to open IndexedDB")));
  });
}

type Row = Record<string, unknown>;
const field = (row: unknown, name: string): unknown => (row !== null && typeof row === "object" ? (row as Row)[name] : undefined);
const isCareer = (row: unknown): boolean => (CAREER_RECORD_TYPES as readonly unknown[]).includes(field(row, "recordType"));

export type AbandonCareerInput = {
  saveId: string;
  /** The writer names this tab uses. A live lease of anyone else means that the career or its match is open elsewhere. */
  ownerIds: readonly string[];
  now: number;
  databaseName?: string;
  /** Verification only: called just before the transaction commits; throwing undoes everything. */
  testBeforeCommit?: () => void;
};
/** The game ids of the career's matches, for the page's own notes about them. */
export type AbandonedCareer = { matchGameIds: string[] };

/**
 * Deletes the career in one transaction, or refuses and changes nothing. A career already gone is not an error: whatever
 * is still stored under its name is cleared. The writer rules are the game's own: a lease that has not run out belongs to
 * its tab and is never taken over, and every career write checks its lease and its catalogue row in the transaction that
 * writes, so a write that comes after this one finds neither and is refused.
 */
export async function abandonCareer(input: AbandonCareerInput): Promise<AbandonedCareer> {
  const { saveId, ownerIds, now } = input;
  const db = await openExisting(input.databaseName ?? DB_NAME);
  if (!db) return { matchGameIds: [] };
  try {
    const tx = db.transaction([...STORES], "readwrite");
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    });
    finished.catch(() => undefined);
    const matchGameIds: string[] = [];
    const games = tx.objectStore("games"), settings = tx.objectStore("settings");
    try {
      const row = await req(games.get(saveId)) as unknown;
      if (row !== undefined && !isCareer(row)) throw new AbandonCareerError("NOT_A_CAREER");
      const heldElsewhere = async (id: string) => {
        const lease = await req(settings.get(`lease:${id}`)) as unknown;
        const expiresAt = field(lease, "expiresAt");
        return typeof expiresAt === "number" && expiresAt > now && !ownerIds.includes(String(field(lease, "ownerId")));
      };
      if (await heldElsewhere(saveId)) throw new AbandonCareerError("OPEN_ELSEWHERE");

      const saveIds = new Set((await req(games.getAllKeys())).map(String));
      const openMatches = new Set<string>();
      const bindings = await req(settings.getAll(IDBKeyRange.bound(BINDING_PREFIX, `${BINDING_PREFIX}\uffff`))) as unknown[];
      for (const binding of bindings) {
        const value = field(binding, "value");
        if (field(value, "careerSaveId") !== saveId) continue;
        const key = String(field(binding, "key"));
        const gameId = key.slice(BINDING_PREFIX.length);
        matchGameIds.push(gameId);
        const status = field(value, "status");
        // A link that is neither settled nor set aside may have a match under way, whose tab would still be playing it.
        if (status !== "APPLIED" && status !== "ABANDONED") {
          for (const match of await req(games.index("matchGameId").getAllKeys(gameId))) {
            if (await heldElsewhere(String(match))) throw new AbandonCareerError("MATCH_OPEN_ELSEWHERE");
            openMatches.add(String(match));
          }
        }
        settings.delete(key);
      }

      games.delete(saveId);
      const owned = IDBKeyRange.bound([saveId], [saveId, []]);
      for (const store of ROW_STORES) tx.objectStore(store).delete(owned);
      const isSave = (id: string) => id === saveId || saveIds.has(id);
      for (const key of await req(settings.getAllKeys())) if (ownedSetting(key, isSave) === saveId) settings.delete(key);
      for (const key of CAREER_POINTERS) if (field(await req(settings.get(key)), "value") === saveId) settings.delete(key);
      // The match under way stays in Saved games, but Continue no longer goes back to it.
      if (openMatches.has(String(field(await req(settings.get(MATCH_POINTER)), "value")))) settings.delete(MATCH_POINTER);
      input.testBeforeCommit?.();
    } catch (error) {
      try { tx.abort(); } catch { /* already over */ }
      await finished.catch(() => undefined);
      throw error;
    }
    await finished;
    return { matchGameIds };
  } finally {
    db.close();
  }
}

export type SavedCareerRow = { saveId: string; title: string | null };

/** The stored careers of these kinds by name only, read row by row, so that one with unreadable details is still listed. */
export async function savedCareerRows(kinds: readonly CareerRecordType[], databaseName = DB_NAME): Promise<SavedCareerRow[]> {
  const db = await openExisting(databaseName);
  if (!db) return [];
  try {
    const rows = await req(db.transaction("games", "readonly").objectStore("games").getAll()) as unknown[];
    return rows.filter((row) => (kinds as readonly unknown[]).includes(field(row, "recordType"))).map((row) => {
      const title = field(row, "title");
      return { saveId: String(field(row, "saveId")), title: typeof title === "string" && title !== "" ? title : null };
    });
  } finally {
    db.close();
  }
}
