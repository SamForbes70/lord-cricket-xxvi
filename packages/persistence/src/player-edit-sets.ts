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
/** Stage 10A section 1.11: world edit sets sit beside them (world-edit-sets.ts). Here so a screen can look for one without loading their format. */
export const WORLD_EDIT_SET_KEY_PREFIX = "world-edit-set:v1:";

export async function editSetSha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Strict schema and seal. Throws `PLAYER_EDIT_SET_SEAL_MISMATCH` on a tampered row. */
export async function validateStoredPlayerEditSet(raw: unknown): Promise<PlayerEditSetV1> {
  const set = PlayerEditSetV1Schema.parse(raw);
  const { editSetSha256, ...core } = set;
  if ((await editSetSha256Hex(canonicalJson(core))) !== editSetSha256) throw new Error("PLAYER_EDIT_SET_SEAL_MISMATCH");
  return set;
}

export type EditSetListing<T> = { sets: T[]; damaged: { key: string; reason: string }[] };
export type PlayerEditSetListing = EditSetListing<PlayerEditSetV1>;

/** The key-value rows the store needs: the `settings` store in the browser, a map in tests. */
export interface PlayerEditSetKv {
  get(key: string): Promise<unknown | undefined>;
  listPrefix(prefix: string): Promise<{ key: string; value: unknown }[]>;
  /** Writes `puts` and deletes `deletes` in one transaction: all or nothing. */
  write(puts: { key: string; value: unknown }[], deletes: string[]): Promise<void>;
}

/** What one kind of sealed edit set needs to live in the `settings` rows. */
export type EditSetKind<T> = Readonly<{
  prefix: string;
  backupPrefix: string;
  keyMismatch: string;
  id: (set: T) => string;
  seal: (set: T) => string;
  /** Strict schema and seal; throws on a damaged or tampered row. */
  validate: (raw: unknown) => Promise<T>;
}>;

/** One row a set, five backups, damaged rows reported: shared by player edit sets and world edit sets (stage 10C). */
export class EditSetStore<T extends { modifiedAt: string }> {
  constructor(private readonly kv: PlayerEditSetKv, private readonly kind: EditSetKind<T>) {}

  async list(): Promise<EditSetListing<T>> {
    const { prefix, keyMismatch, id, validate } = this.kind;
    const listing: EditSetListing<T> = { sets: [], damaged: [] };
    for (const row of await this.kv.listPrefix(prefix)) {
      try {
        const set = await validate(row.value);
        if (row.key !== prefix + id(set)) throw new Error(keyMismatch);
        listing.sets.push(set);
      } catch (reason) {
        listing.damaged.push({ key: row.key, reason: reason instanceof Error ? reason.message : String(reason) });
      }
    }
    listing.sets.sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : a.modifiedAt > b.modifiedAt ? -1 : id(a) < id(b) ? -1 : 1));
    return listing;
  }

  async get(setId: string): Promise<T | null> {
    const raw = await this.kv.get(this.kind.prefix + setId);
    if (raw === undefined) return null;
    const set = await this.kind.validate(raw);
    if (this.kind.id(set) !== setId) throw new Error(this.kind.keyMismatch);
    return set;
  }

  /** Saves a set; the version it replaces becomes a backup, and only the newest five backups are kept. */
  async put(raw: T): Promise<void> {
    const { prefix, backupPrefix, id, seal, validate } = this.kind;
    const set = await validate(raw);
    const previousRaw = await this.kv.get(prefix + id(set));
    const puts = [{ key: prefix + id(set), value: set }];
    const deletes: string[] = [];
    if (previousRaw !== undefined) {
      const previous = await validate(previousRaw).catch(() => null);
      if (previous && seal(previous) !== seal(set)) {
        puts.push({ key: `${backupPrefix}${id(set)}:${seal(previous)}`, value: previous });
        const existing = (await this.backups(id(set))).filter(backup => seal(backup) !== seal(previous));
        for (const stale of existing.slice(PLAYER_EDIT_SET_BACKUPS_KEPT - 1)) deletes.push(`${backupPrefix}${id(set)}:${seal(stale)}`);
      }
    }
    await this.kv.write(puts, deletes);
  }

  /** Backups of one set, newest first. Damaged backup rows are left out. */
  async backups(setId: string): Promise<T[]> {
    const rows = await this.kv.listPrefix(`${this.kind.backupPrefix}${setId}:`);
    const sets: T[] = [];
    for (const row of rows) {
      try { sets.push(await this.kind.validate(row.value)); } catch { /* a damaged backup is not offered */ }
    }
    return sets.sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : a.modifiedAt > b.modifiedAt ? -1 : 0));
  }

  async remove(setId: string): Promise<void> {
    const backups = await this.kv.listPrefix(`${this.kind.backupPrefix}${setId}:`);
    await this.kv.write([], [this.kind.prefix + setId, ...backups.map(row => row.key)]);
  }
}

export class PlayerEditSetStore extends EditSetStore<PlayerEditSetV1> {
  constructor(kv: PlayerEditSetKv = new IndexedDbPlayerEditSetKv()) {
    super(kv, {
      prefix: PLAYER_EDIT_SET_KEY_PREFIX, backupPrefix: PLAYER_EDIT_SET_BACKUP_KEY_PREFIX, keyMismatch: "PLAYER_EDIT_SET_KEY_MISMATCH",
      id: set => set.editSetId, seal: set => set.editSetSha256, validate: validateStoredPlayerEditSet,
    });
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
