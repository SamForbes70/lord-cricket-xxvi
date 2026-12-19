import { canonicalJson, PlayerEditSetV1Schema, type PlayerEditSetV1 } from "@lcxxvi/contracts";

/** The game's database (index.ts DB_NAME and DB_VERSION); this module never upgrades it. */
const DB_NAME = "lord-cricket-xxvi";
const DB_VERSION = 1;

/**
 * Player Editor stage E2a: where `LC_PLAYER_EDIT_SET_V1` sets live (docs/pavilion/editor/STAGE_E2A_BUILD.md).
 *
 * Each edit set is one row of the existing `settings` store, under `player-edit-set:v1:<editSetId>`, and the last five
 * versions it replaced are kept as backup rows under `player-edit-set-backup:v1:<editSetId>:<editSetSha256>`. Like the
 * managed-match binding (binding.ts), it does not change DB_VERSION or any existing store or row, so an older build
 * opens the database as before and ignores these keys. "Reset game data" clears them with everything else.
 *
 * Every row is checked on the way in and out: the strict schema and the seal (SHA-256 of the canonical JSON of every
 * field but `editSetSha256`). A row that fails is reported as damaged, never repaired or dropped.
 */
export const PLAYER_EDIT_SET_KEY_PREFIX = "player-edit-set:v1:";
export const PLAYER_EDIT_SET_BACKUP_KEY_PREFIX = "player-edit-set-backup:v1:";
export const PLAYER_EDIT_SET_BACKUPS_KEPT = 5;

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Strict schema and seal. Throws `PLAYER_EDIT_SET_SEAL_MISMATCH` on a tampered row. */
export async function validateStoredPlayerEditSet(raw: unknown): Promise<PlayerEditSetV1> {
  const set = PlayerEditSetV1Schema.parse(raw);
  const { editSetSha256, ...core } = set;
  if ((await sha256Hex(canonicalJson(core))) !== editSetSha256) throw new Error("PLAYER_EDIT_SET_SEAL_MISMATCH");
  return set;
}

export type PlayerEditSetListing = { sets: PlayerEditSetV1[]; damaged: { key: string; reason: string }[] };

/** The key-value rows the store needs: the `settings` store in the browser, a map in tests. */
export interface PlayerEditSetKv {
  get(key: string): Promise<unknown | undefined>;
  listPrefix(prefix: string): Promise<{ key: string; value: unknown }[]>;
  /** Writes `puts` and deletes `deletes` in one transaction: all or nothing. */
  write(puts: { key: string; value: unknown }[], deletes: string[]): Promise<void>;
}

export class PlayerEditSetStore {
  constructor(private readonly kv: PlayerEditSetKv = new IndexedDbPlayerEditSetKv()) {}

  async list(): Promise<PlayerEditSetListing> {
    const listing: PlayerEditSetListing = { sets: [], damaged: [] };
    for (const row of await this.kv.listPrefix(PLAYER_EDIT_SET_KEY_PREFIX)) {
      try {
        const set = await validateStoredPlayerEditSet(row.value);
        if (row.key !== PLAYER_EDIT_SET_KEY_PREFIX + set.editSetId) throw new Error("PLAYER_EDIT_SET_KEY_MISMATCH");
        listing.sets.push(set);
      } catch (reason) {
        listing.damaged.push({ key: row.key, reason: reason instanceof Error ? reason.message : String(reason) });
      }
    }
    listing.sets.sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : a.modifiedAt > b.modifiedAt ? -1 : a.editSetId < b.editSetId ? -1 : 1));
    return listing;
  }

  async get(editSetId: string): Promise<PlayerEditSetV1 | null> {
    const raw = await this.kv.get(PLAYER_EDIT_SET_KEY_PREFIX + editSetId);
    if (raw === undefined) return null;
    const set = await validateStoredPlayerEditSet(raw);
    if (set.editSetId !== editSetId) throw new Error("PLAYER_EDIT_SET_KEY_MISMATCH");
    return set;
  }

  /** Saves a set; the version it replaces becomes a backup, and only the newest five backups are kept. */
  async put(raw: PlayerEditSetV1): Promise<void> {
    const set = await validateStoredPlayerEditSet(raw);
    const previousRaw = await this.kv.get(PLAYER_EDIT_SET_KEY_PREFIX + set.editSetId);
    const puts = [{ key: PLAYER_EDIT_SET_KEY_PREFIX + set.editSetId, value: set }];
    const deletes: string[] = [];
    if (previousRaw !== undefined) {
      const previous = await validateStoredPlayerEditSet(previousRaw).catch(() => null);
      if (previous && previous.editSetSha256 !== set.editSetSha256) {
        puts.push({ key: `${PLAYER_EDIT_SET_BACKUP_KEY_PREFIX}${set.editSetId}:${previous.editSetSha256}`, value: previous });
        const existing = (await this.backups(set.editSetId)).filter(backup => backup.editSetSha256 !== previous.editSetSha256);
        for (const stale of existing.slice(PLAYER_EDIT_SET_BACKUPS_KEPT - 1)) deletes.push(`${PLAYER_EDIT_SET_BACKUP_KEY_PREFIX}${set.editSetId}:${stale.editSetSha256}`);
      }
    }
    await this.kv.write(puts, deletes);
  }

  /** Backups of one set, newest first. Damaged backup rows are left out. */
  async backups(editSetId: string): Promise<PlayerEditSetV1[]> {
    const rows = await this.kv.listPrefix(`${PLAYER_EDIT_SET_BACKUP_KEY_PREFIX}${editSetId}:`);
    const sets: PlayerEditSetV1[] = [];
    for (const row of rows) {
      try { sets.push(await validateStoredPlayerEditSet(row.value)); } catch { /* a damaged backup is not offered */ }
    }
    return sets.sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : a.modifiedAt > b.modifiedAt ? -1 : 0));
  }

  async remove(editSetId: string): Promise<void> {
    const backups = await this.kv.listPrefix(`${PLAYER_EDIT_SET_BACKUP_KEY_PREFIX}${editSetId}:`);
    await this.kv.write([], [PLAYER_EDIT_SET_KEY_PREFIX + editSetId, ...backups.map(row => row.key)]);
  }
}

export class MemoryPlayerEditSetKv implements PlayerEditSetKv {
  readonly rows = new Map<string, unknown>();
  async get(key: string) { return this.rows.has(key) ? structuredClone(this.rows.get(key)) : undefined; }
  async listPrefix(prefix: string) {
    return [...this.rows.entries()].filter(([key]) => key.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, value]) => ({ key, value: structuredClone(value) }));
  }
  async write(puts: { key: string; value: unknown }[], deletes: string[]) {
    for (const key of deletes) this.rows.delete(key);
    for (const { key, value } of puts) this.rows.set(key, structuredClone(value));
  }
}

type SettingRow = { key: string; value: unknown };

/** Over the existing `settings` store of the game's database. Opening it never upgrades it. */
export class IndexedDbPlayerEditSetKv implements PlayerEditSetKv {
  private dbPromise: Promise<IDBDatabase> | null = null;
  constructor(private readonly databaseName = DB_NAME) {}

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, DB_VERSION);
      // The same first-open layout as every other opener of this database (index.ts, binding.ts).
      request.onupgradeneeded = () => {
        const db = request.result;
        const games = db.createObjectStore("games", { keyPath: "saveId" });
        games.createIndex("updatedAt", "updatedAt");
        games.createIndex("matchGameId", "matchGameId");
        const snapshots = db.createObjectStore("snapshots", { keyPath: ["saveId", "generation"] });
        snapshots.createIndex("saveId", "saveId");
        const events = db.createObjectStore("events", { keyPath: ["saveId", "sequence"] });
        events.createIndex("saveId", "saveId");
        const commands = db.createObjectStore("commands", { keyPath: ["saveId", "commandId"] });
        commands.createIndex("saveId", "saveId");
        db.createObjectStore("worldPacks", { keyPath: "hash" });
        db.createObjectStore("modelPacks", { keyPath: "hash" });
        db.createObjectStore("rulePacks", { keyPath: "hash" });
        db.createObjectStore("projections", { keyPath: ["saveId", "scope", "key"] });
        db.createObjectStore("settings", { keyPath: "key" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Unable to open IndexedDB"));
      request.onblocked = () => reject(new Error("IndexedDB upgrade blocked by another tab"));
    });
    return this.dbPromise;
  }
  private static req<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
    });
  }
  private static done(tx: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
    });
  }
  async get(key: string) {
    const db = await this.open();
    const tx = db.transaction("settings", "readonly");
    const row = (await IndexedDbPlayerEditSetKv.req(tx.objectStore("settings").get(key))) as SettingRow | undefined;
    await IndexedDbPlayerEditSetKv.done(tx);
    return row?.value;
  }
  async listPrefix(prefix: string) {
    const db = await this.open();
    const tx = db.transaction("settings", "readonly");
    const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
    const rows = (await IndexedDbPlayerEditSetKv.req(tx.objectStore("settings").getAll(range))) as SettingRow[];
    await IndexedDbPlayerEditSetKv.done(tx);
    return rows.map(row => ({ key: row.key, value: row.value }));
  }
  async write(puts: { key: string; value: unknown }[], deletes: string[]) {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    for (const key of deletes) store.delete(key);
    for (const { key, value } of puts) store.put({ key, value } satisfies SettingRow);
    await IndexedDbPlayerEditSetKv.done(tx);
  }
}
