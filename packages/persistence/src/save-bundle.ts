/**
 * Stage 11A, save safety: "Back up all saves" and "Restore" (`LC_SAVE_BUNDLE_V1`, contract in
 * packages/contracts/src/save-bundle.ts; design in docs/pavilion/step11/STEP11_DESKTOP_WRAPPER_OPTIONS.md section 3
 * way (b); build note docs/pavilion/step11/STAGE11A_SAVE_SAFETY.md).
 *
 * The backup copies the stored rows of the game's IndexedDB database exactly as stored, grouped into units: one per save
 * id (every row of that save in every store), one per stand-alone record (a projections row whose owner has no game
 * record, such as a tournament run), one for the content-addressed packs and one for settings and the game's local
 * storage keys. Rows are never changed on the way in or out, so no save format is widened or migrated.
 *
 * The restore reads one unit at a time from the file (a `Blob`, read from disk in slices) and checks its SHA-256 before
 * anything is written. A save's rows are streamed in small transactions into staging (see `RESTORE_STAGING_PREFIX`),
 * read back and checked against the unit's count and content hash, then swapped into place in one transaction with the
 * game record last; on any failure only the staged rows are removed and a save already here is untouched. A save
 * already here is never overwritten unless the caller says so: an identical one is reported as already here, a
 * different one as a conflict for the player to decide.
 *
 * Nothing here reads the clock or the page: the caller passes the time, the address and the local storage entries.
 */
import {
  SAVE_BUNDLE_DATABASE_NAME,
  SAVE_BUNDLE_DATABASE_VERSION,
  SAVE_BUNDLE_MAGIC,
  SAVE_BUNDLE_MAX_UNITS,
  SAVE_BUNDLE_ROW_ENCODING,
  SAVE_BUNDLE_VERSION,
  SaveBundleManifestV1Schema,
  SaveBundleRowV1Schema,
  type SaveBundleManifestV1,
  type SaveBundleStoreName,
  type SaveBundleUnit,
} from "@lcxxvi/contracts/save-bundle";
import { createGzipCollector, createIncrementalSha256, gunzipStreamChunks, ndjsonLines } from "./streaming.js";

export { SAVE_BUNDLE_FILE_EXTENSION, SAVE_BUNDLE_VERSION, type SaveBundleManifestV1, type SaveBundleUnit } from "@lcxxvi/contracts/save-bundle";

/** Refusal codes; the screen turns each into plain words. */
export type SaveBundleErrorCode =
  | "NOTHING_TO_BACK_UP"
  | "BACKUP_VALUE_UNSUPPORTED"
  | "BACKUP_SAVE_CHANGED"
  | "BUNDLE_NOT_RECOGNISED"
  | "BUNDLE_VERSION_UNSUPPORTED"
  | "BUNDLE_MANIFEST_INVALID"
  | "BUNDLE_SIZE_MISMATCH"
  | "BUNDLE_UNIT_DAMAGED"
  | "BUNDLE_ROW_INVALID"
  | "BUNDLE_ROW_OUTSIDE_UNIT"
  | "BUNDLE_UNIT_UNKNOWN"
  | "RESTORE_STAGING_MISMATCH";

export class SaveBundleError extends Error {
  constructor(readonly code: SaveBundleErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "SaveBundleError";
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Row values: exact tagged JSON (LC_SAVE_BUNDLE_ROW_V1)
// ---------------------------------------------------------------------------------------------------------------------

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const TYPED_ARRAYS = {
  Int8Array,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
  BigInt64Array,
  BigUint64Array,
} as const;
type TypedArrayName = keyof typeof TYPED_ARRAYS;

function base64Encode(bytes: Uint8Array): string {
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(text);
}
function base64Decode(text: string): Uint8Array<ArrayBuffer> {
  if (typeof text !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) throw new SaveBundleError("BUNDLE_ROW_INVALID", "bytes");
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) out[index] = raw.charCodeAt(index);
  return out;
}

/**
 * A stored value as JSON, exactly: `undefined`, bigints, non-finite numbers and -0, maps, sets, byte arrays and
 * `ArrayBuffer`s become `$`-tagged objects, and a plain object with a key starting with `$` is wrapped in `$object`.
 * Anything else that is not plain data (a date, a `Blob`, a class instance) is refused rather than copied wrongly.
 */
export function encodeBundleValue(value: unknown): Json {
  if (value === undefined) return { $undefined: true };
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") {
    if (Number.isNaN(value)) return { $number: "NaN" };
    if (value === Infinity) return { $number: "Infinity" };
    if (value === -Infinity) return { $number: "-Infinity" };
    if (Object.is(value, -0)) return { $number: "-0" };
    return value;
  }
  if (typeof value === "bigint") return { $bigint: value.toString() };
  if (typeof value !== "object") throw new SaveBundleError("BACKUP_VALUE_UNSUPPORTED", typeof value);
  if (Array.isArray(value)) {
    const out: Json[] = [];
    for (let index = 0; index < value.length; index += 1) {
      if (!(index in value)) throw new SaveBundleError("BACKUP_VALUE_UNSUPPORTED", "sparse array");
      out.push(encodeBundleValue(value[index]));
    }
    return out;
  }
  // The game stores no dates (its persistence never constructs one); a date is refused rather than guessed at.
  if (value instanceof Date) throw new SaveBundleError("BACKUP_VALUE_UNSUPPORTED", "Date");
  if (value instanceof ArrayBuffer) return { $bytes: base64Encode(new Uint8Array(value)), $type: "ArrayBuffer" };
  if (ArrayBuffer.isView(value)) {
    const name = value.constructor.name;
    if (!(name in TYPED_ARRAYS) && name !== "DataView") throw new SaveBundleError("BACKUP_VALUE_UNSUPPORTED", name);
    return { $bytes: base64Encode(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)), $type: name };
  }
  if (value instanceof Map) return { $map: [...value.entries()].map(([k, v]) => [encodeBundleValue(k), encodeBundleValue(v)]) };
  if (value instanceof Set) return { $set: [...value].map((item) => encodeBundleValue(item)) };
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new SaveBundleError("BACKUP_VALUE_UNSUPPORTED", "object");
  const out: { [key: string]: Json } = {};
  let tagged = false;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (key.startsWith("$")) tagged = true;
    out[key] = encodeBundleValue(item);
  }
  return tagged ? { $object: out } : out;
}

const invalid = (what: string): never => {
  throw new SaveBundleError("BUNDLE_ROW_INVALID", what);
};

/** The stored value of `encodeBundleValue`'s JSON. */
export function decodeBundleValue(json: unknown): unknown {
  if (json === null || typeof json === "boolean" || typeof json === "string") return json;
  if (typeof json === "number") return Number.isFinite(json) ? json : invalid("number");
  if (Array.isArray(json)) return json.map((item) => decodeBundleValue(item));
  if (typeof json !== "object") return invalid("type");
  const record = json as Record<string, unknown>;
  const keys = Object.keys(record);
  const only = (key: string) => keys.length === 1 && keys[0] === key;
  if (keys.some((key) => key.startsWith("$"))) {
    if (only("$undefined")) return record.$undefined === true ? undefined : invalid("$undefined");
    if (only("$number")) {
      const text = record.$number;
      if (text === "NaN") return NaN;
      if (text === "Infinity") return Infinity;
      if (text === "-Infinity") return -Infinity;
      if (text === "-0") return -0;
      return invalid("$number");
    }
    if (only("$bigint")) {
      const text = record.$bigint;
      return typeof text === "string" && /^-?\d{1,4096}$/.test(text) ? BigInt(text) : invalid("$bigint");
    }
    if (only("$map")) {
      const entries = record.$map;
      if (!Array.isArray(entries)) return invalid("$map");
      return new Map(entries.map((entry) => (Array.isArray(entry) && entry.length === 2 ? [decodeBundleValue(entry[0]), decodeBundleValue(entry[1])] : invalid("$map"))));
    }
    if (only("$set")) {
      const items = record.$set;
      return Array.isArray(items) ? new Set(items.map((item) => decodeBundleValue(item))) : invalid("$set");
    }
    if (only("$object")) {
      const inner = record.$object;
      if (inner === null || typeof inner !== "object" || Array.isArray(inner)) return invalid("$object");
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(inner as Record<string, unknown>)) out[key] = decodeBundleValue(item);
      return out;
    }
    if (keys.length === 2 && "$bytes" in record && "$type" in record) {
      const bytes = base64Decode(record.$bytes as string);
      const type = record.$type;
      if (type === "ArrayBuffer") return bytes.buffer;
      if (type === "DataView") return new DataView(bytes.buffer);
      if (typeof type !== "string" || !(type in TYPED_ARRAYS)) return invalid("$type");
      const Ctor = TYPED_ARRAYS[type as TypedArrayName];
      if (bytes.byteLength % Ctor.BYTES_PER_ELEMENT !== 0) return invalid("$bytes");
      return new Ctor(bytes.buffer);
    }
    return invalid("tag");
  }
  const out: Record<string, unknown> = {};
  for (const key of keys) out[key] = decodeBundleValue(record[key]);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Keys and the database
// ---------------------------------------------------------------------------------------------------------------------

/** Every key of database version 1 is a string, a number or an array of them. */
export type BundleKey = string | number | BundleKey[];

const KEY_PATHS: Record<SaveBundleStoreName, readonly string[]> = {
  games: ["saveId"],
  snapshots: ["saveId", "generation"],
  events: ["saveId", "sequence"],
  commands: ["saveId", "commandId"],
  projections: ["saveId", "scope", "key"],
  worldPacks: ["hash"],
  modelPacks: ["hash"],
  rulePacks: ["hash"],
  settings: ["key"],
};
/** Stores keyed by save id first. */
const OWNED_STORES = ["snapshots", "events", "commands", "projections"] as const;
const SAVE_STORES = ["games", ...OWNED_STORES] as const;
const PACK_STORES = ["worldPacks", "modelPacks", "rulePacks"] as const;
type OwnedStore = (typeof OWNED_STORES)[number];

function isKeyPart(value: unknown): value is string | number {
  return typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
}
/** The key of a stored value, from its store's key path; null when the value does not carry a usable key. */
export function bundleKeyOf(store: SaveBundleStoreName, value: unknown): BundleKey | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const parts = KEY_PATHS[store].map((field) => (value as Record<string, unknown>)[field]);
  if (!parts.every(isKeyPart)) return null;
  return parts.length === 1 ? parts[0]! : (parts as BundleKey[]);
}

/** IndexedDB key order for string, number and array keys (W3C Indexed Database API 3.0, section 2.3). */
export function compareBundleKeys(a: BundleKey, b: BundleKey): number {
  const rank = (key: BundleKey) => (typeof key === "number" ? 1 : typeof key === "string" ? 3 : 5);
  const ra = rank(a),
    rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
      const order = compareBundleKeys(a[index]!, b[index]!);
      if (order !== 0) return order;
    }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

export type BundleWrite = { store: SaveBundleStoreName; put: unknown } | { store: SaveBundleStoreName; delete: BundleKey };

/**
 * What the backup and restore need from the database. `IndexedDbBundleBackend` is the game's; `MemoryBundleBackend`
 * keeps the same key order in memory for the unit tests.
 */
export interface SaveBundleBackend {
  /** Save ids with a game record. */
  gameIds(): Promise<string[]>;
  /** The distinct save ids (first key parts) of a store keyed by save id first. */
  owners(store: OwnedStore): Promise<string[]>;
  /** Up to `count` rows in key order after `after` (exclusive): every row of the store, or one save id's rows. */
  page(store: SaveBundleStoreName, owner: string | null, after: BundleKey | null, count: number): Promise<{ key: BundleKey; value: unknown }[]>;
  get(store: SaveBundleStoreName, key: BundleKey): Promise<unknown>;
  hasOwnerRows(store: OwnedStore, owner: string): Promise<boolean>;
  /** One transaction. */
  write(writes: readonly BundleWrite[]): Promise<void>;
  /** Deletes every row of one save id in a store keyed by save id (or its game record). */
  deleteOwner(store: (typeof SAVE_STORES)[number], owner: string): Promise<void>;
  /**
   * One transaction, all or nothing: deletes every row of `saveId` (its settings rows and writer lease included), moves
   * its staged rows into place and out of staging, and writes the game record last.
   */
  commitStaged(saveId: string, game: unknown): Promise<void>;
  close(): void;
}

/** Local storage, as the restore needs it (the page's `localStorage` fits). */
export type BundleLocalStore = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** Keys that identify this browser's writer or a pending action, not the player's game. */
const LOCAL_KEYS_NOT_COPIED = new Set(["lcxxvi-writer-owner", "lcxxvi-career-writer-owner", "lcxxvi-roster-career-owner", "lcxxvi-reset-pending"]);
/** The game's own local storage keys that a backup carries: every `lcxxvi-` key but the ones above. */
export function isBundledLocalStorageKey(key: string): boolean {
  return key.startsWith("lcxxvi-") && !LOCAL_KEYS_NOT_COPIED.has(key);
}
/** The game's local storage entries, in key order. */
export function bundledLocalStorageEntries(storage: Pick<Storage, "length" | "key" | "getItem"> | undefined): [string, string][] {
  const entries: [string, string][] = [];
  try {
    if (!storage) return entries;
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null && isBundledLocalStorageKey(key)) entries.push([key, storage.getItem(key) ?? ""]);
    }
  } catch {
    /* storage unavailable */
  }
  return entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Writer leases are this browser's, never copied. */
const isLeaseKey = (key: BundleKey) => typeof key === "string" && key.startsWith("lease:");
/**
 * The save a settings row belongs to: `delegation:<saveId>`, `directives:<saveId>`,
 * `delegation-checkpoint:<saveId>:<generation>` and any other `<word>:<saveId>` or `<word>:<saveId>:<number>` row,
 * when that save id passes `isSave`. Null for any other row.
 */
export function settingOwner(key: BundleKey, isSave: (saveId: string) => boolean): string | null {
  if (typeof key !== "string") return null;
  const match = /^[A-Za-z][A-Za-z-]*:(.+)$/.exec(key);
  if (!match) return null;
  const rest = match[1]!;
  if (isSave(rest)) return rest;
  const stripped = rest.replace(/:\d+$/, "");
  return stripped !== rest && isSave(stripped) ? stripped : null;
}

/**
 * A save is restored under a staging owner first (Safer replace, owner answer of 18 December 2026): its rows are
 * written with `saveId` set to `lcxxvi-restore-staging:<saveId>`, and its settings rows are wrapped under a staging
 * settings key. No game screen reads those: the game finds saves through the games store, which is never staged, and
 * reads other stores and settings only by a save id it already knows. Only after every staged row has been read back
 * and checked does one transaction swap them into place.
 */
export const RESTORE_STAGING_PREFIX = "lcxxvi-restore-staging:";
export const stagingOwner = (saveId: string) => `${RESTORE_STAGING_PREFIX}${saveId}`;
/** The settings key prefix of one save's staged settings rows (a JSON array prefix, so no save id is a prefix of another's). */
const stagedSettingsPrefix = (saveId: string) => `${RESTORE_STAGING_PREFIX}${JSON.stringify([saveId]).slice(0, -1)},`;
const isStagingKey = (key: BundleKey) => typeof key === "string" && key.startsWith(RESTORE_STAGING_PREFIX);
/** A save's row as it is written to staging. */
function stagedWrite(store: SaveBundleStoreName, value: unknown, saveId: string): BundleWrite {
  if (store === "settings") {
    const key = (value as { key: string }).key;
    return { store, put: { key: `${stagedSettingsPrefix(saveId)}${JSON.stringify(key)}]`, stagedValue: value } };
  }
  // Spreading keeps the property order: saveId stays where it was, so the row comes back byte for byte.
  return { store, put: { ...(value as Record<string, unknown>), saveId: stagingOwner(saveId) } };
}
/** A staged row as the save's own row again. */
function unstaged(store: SaveBundleStoreName, staged: unknown, saveId: string): unknown {
  if (store === "settings") return (staged as { stagedValue: unknown }).stagedValue;
  return { ...(staged as Record<string, unknown>), saveId };
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}
function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}
/** Above every key whose first part is `owner`: arrays sort after strings and numbers. */
const ownerRange = (owner: string) => IDBKeyRange.bound([owner], [owner, []]);

/** The game's database through IndexedDB. */
export class IndexedDbBundleBackend implements SaveBundleBackend {
  private constructor(private readonly db: IDBDatabase) {}

  /**
   * Opens the game's database. With `create` false (a backup) a missing database is not created and null is returned;
   * with `create` true (a restore) it is created with the stores of version 1, exactly as the game creates them.
   */
  static async open(create: boolean, name: string = SAVE_BUNDLE_DATABASE_NAME): Promise<IndexedDbBundleBackend | null> {
    const opening = indexedDB.open(name, SAVE_BUNDLE_DATABASE_VERSION);
    let refused = false;
    opening.onupgradeneeded = () => {
      if (!create) {
        refused = true;
        opening.transaction?.abort();
        return;
      }
      const db = opening.result;
      const games = db.createObjectStore("games", { keyPath: "saveId" });
      games.createIndex("updatedAt", "updatedAt");
      games.createIndex("matchGameId", "matchGameId");
      db.createObjectStore("snapshots", { keyPath: ["saveId", "generation"] }).createIndex("saveId", "saveId");
      db.createObjectStore("events", { keyPath: ["saveId", "sequence"] }).createIndex("saveId", "saveId");
      db.createObjectStore("commands", { keyPath: ["saveId", "commandId"] }).createIndex("saveId", "saveId");
      db.createObjectStore("worldPacks", { keyPath: "hash" });
      db.createObjectStore("modelPacks", { keyPath: "hash" });
      db.createObjectStore("rulePacks", { keyPath: "hash" });
      db.createObjectStore("projections", { keyPath: ["saveId", "scope", "key"] });
      db.createObjectStore("settings", { keyPath: "key" });
    };
    try {
      return new IndexedDbBundleBackend(await request(opening));
    } catch (error) {
      if (refused) return null;
      throw error;
    }
  }

  async gameIds(): Promise<string[]> {
    const tx = this.db.transaction("games", "readonly");
    const keys = await request(tx.objectStore("games").getAllKeys());
    return keys.filter((key): key is string => typeof key === "string");
  }

  owners(store: OwnedStore): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const found: string[] = [];
      const cursor = this.db.transaction(store, "readonly").objectStore(store).openKeyCursor();
      cursor.onerror = () => reject(cursor.error ?? new Error("IndexedDB cursor failed"));
      cursor.onsuccess = () => {
        const current = cursor.result;
        if (!current) return resolve(found);
        const first = Array.isArray(current.key) ? current.key[0] : undefined;
        if (typeof first !== "string") return current.continue();
        found.push(first);
        // Jump past every key of this save id.
        current.continue([first, []]);
      };
    });
  }

  async page(store: SaveBundleStoreName, owner: string | null, after: BundleKey | null, count: number) {
    let range: IDBKeyRange | undefined;
    if (owner === null) range = after === null ? undefined : IDBKeyRange.lowerBound(after, true);
    else if (store === "games") {
      if (after !== null) return [];
      range = IDBKeyRange.only(owner);
    } else range = after === null ? ownerRange(owner) : IDBKeyRange.bound(after, [owner, []], true, false);
    const tx = this.db.transaction(store, "readonly");
    const objects = tx.objectStore(store);
    const [keys, values] = await Promise.all([request(objects.getAllKeys(range, count)), request(objects.getAll(range, count))]);
    return values.map((value, index) => ({ key: keys[index] as BundleKey, value }));
  }

  async get(store: SaveBundleStoreName, key: BundleKey) {
    return request(this.db.transaction(store, "readonly").objectStore(store).get(key));
  }

  async hasOwnerRows(store: OwnedStore, owner: string) {
    return (await request(this.db.transaction(store, "readonly").objectStore(store).count(ownerRange(owner)))) > 0;
  }

  async write(writes: readonly BundleWrite[]) {
    if (writes.length === 0) return;
    const tx = this.db.transaction([...new Set(writes.map((write) => write.store))], "readwrite");
    const done = transactionDone(tx);
    for (const write of writes) {
      const store = tx.objectStore(write.store);
      if ("put" in write) store.put(write.put);
      else store.delete(write.delete);
    }
    await done;
  }

  async deleteOwner(store: (typeof SAVE_STORES)[number], owner: string) {
    const tx = this.db.transaction(store, "readwrite");
    const done = transactionDone(tx);
    tx.objectStore(store).delete(store === "games" ? owner : ownerRange(owner));
    await done;
  }

  async commitStaged(saveId: string, game: unknown) {
    const tx = this.db.transaction(["games", ...OWNED_STORES, "settings"], "readwrite");
    const done = transactionDone(tx);
    // Every await below waits on a request of this transaction, so it stays active until the last write is queued.
    try {
      const settings = tx.objectStore("settings");
      for (const key of await request(settings.getAllKeys())) if (settingOwner(key as BundleKey, (id) => id === saveId) === saveId) settings.delete(key);
      tx.objectStore("games").delete(saveId);
      const staging = stagingOwner(saveId);
      for (const store of OWNED_STORES) {
        const objects = tx.objectStore(store);
        objects.delete(ownerRange(saveId));
        let range = ownerRange(staging);
        for (;;) {
          const [keys, values] = await Promise.all([request(objects.getAllKeys(range, PAGE_ROWS)), request(objects.getAll(range, PAGE_ROWS))]);
          for (const value of values) objects.put(unstaged(store, value, saveId));
          if (values.length < PAGE_ROWS) break;
          range = IDBKeyRange.bound(keys[keys.length - 1]!, [staging, []], true, false);
        }
        objects.delete(ownerRange(staging));
      }
      const prefix = stagedSettingsPrefix(saveId);
      const stagedSettings = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      for (const value of await request(settings.getAll(stagedSettings))) settings.put(unstaged("settings", value, saveId));
      settings.delete(stagedSettings);
      if (game !== undefined) tx.objectStore("games").put(game);
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* already finished */
      }
      await done.catch(() => undefined);
      throw error;
    }
    await done;
  }

  close() {
    this.db.close();
  }
}

/** The same database in memory, with IndexedDB's key order and structured cloning (unit tests). */
export class MemoryBundleBackend implements SaveBundleBackend {
  readonly stores = new Map<SaveBundleStoreName, { key: BundleKey; value: unknown }[]>();
  /** Every transaction written, in order (the one-save-at-a-time test reads it). */
  readonly writes: BundleWrite[][] = [];
  /** Every committed swap: the save id and its game record. */
  readonly commits: { saveId: string; game: unknown }[] = [];
  /** Test faults: fail the write transaction after this many more succeed, or fail the next swap (rolled back). */
  failWritesAfter: number | null = null;
  failNextCommit = false;

  private rows(store: SaveBundleStoreName) {
    let rows = this.stores.get(store);
    if (!rows) this.stores.set(store, (rows = []));
    return rows;
  }
  private find(store: SaveBundleStoreName, key: BundleKey) {
    return this.rows(store).findIndex((row) => compareBundleKeys(row.key, key) === 0);
  }
  /** Puts a row directly (test set-up). */
  seed(store: SaveBundleStoreName, value: unknown) {
    const key = bundleKeyOf(store, value);
    if (key === null) throw new Error("MEMORY_KEY_MISSING");
    const rows = this.rows(store);
    const index = this.find(store, key);
    const row = { key, value: structuredClone(value) };
    if (index >= 0) rows[index] = row;
    else rows.push(row);
    rows.sort((a, b) => compareBundleKeys(a.key, b.key));
  }
  async gameIds() {
    return this.rows("games").map((row) => row.key).filter((key): key is string => typeof key === "string");
  }
  async owners(store: OwnedStore) {
    const found: string[] = [];
    for (const row of this.rows(store)) {
      const first = Array.isArray(row.key) ? row.key[0] : undefined;
      if (typeof first === "string" && found[found.length - 1] !== first) found.push(first);
    }
    return found;
  }
  async page(store: SaveBundleStoreName, owner: string | null, after: BundleKey | null, count: number) {
    return this.rows(store)
      .filter((row) => {
        if (owner !== null) {
          if (store === "games" ? row.key !== owner : !Array.isArray(row.key) || row.key[0] !== owner) return false;
        }
        return after === null || compareBundleKeys(row.key, after) > 0;
      })
      .slice(0, count)
      .map((row) => ({ key: structuredClone(row.key), value: structuredClone(row.value) }));
  }
  async get(store: SaveBundleStoreName, key: BundleKey) {
    const index = this.find(store, key);
    return index < 0 ? undefined : structuredClone(this.rows(store)[index]!.value);
  }
  async hasOwnerRows(store: OwnedStore, owner: string) {
    return this.rows(store).some((row) => Array.isArray(row.key) && row.key[0] === owner);
  }
  async write(writes: readonly BundleWrite[]) {
    if (writes.length === 0) return;
    if (this.failWritesAfter !== null) {
      if (this.failWritesAfter <= 0) throw new Error("TEST_WRITE_FAILED");
      this.failWritesAfter -= 1;
    }
    this.writes.push([...writes]);
    for (const write of writes) {
      if ("put" in write) this.seed(write.store, write.put);
      else {
        const index = this.find(write.store, write.delete);
        if (index >= 0) this.rows(write.store).splice(index, 1);
      }
    }
  }
  async deleteOwner(store: (typeof SAVE_STORES)[number], owner: string) {
    const rows = this.rows(store);
    this.stores.set(store, rows.filter((row) => (store === "games" ? row.key !== owner : !Array.isArray(row.key) || row.key[0] !== owner)));
  }
  async commitStaged(saveId: string, game: unknown) {
    // Built on a copy and swapped in only at the end, as an aborted IndexedDB transaction leaves nothing behind.
    const before = new Map([...this.stores.entries()].map(([store, rows]) => [store, [...rows]]));
    try {
      if (this.failNextCommit) {
        this.failNextCommit = false;
        throw new Error("TEST_COMMIT_ABORTED");
      }
      const settings = this.rows("settings");
      this.stores.set("settings", settings.filter((row) => settingOwner(row.key, (id) => id === saveId) !== saveId));
      await this.deleteOwner("games", saveId);
      const staging = stagingOwner(saveId);
      for (const store of OWNED_STORES) {
        await this.deleteOwner(store, saveId);
        const staged = this.rows(store).filter((row) => Array.isArray(row.key) && row.key[0] === staging);
        await this.deleteOwner(store, staging);
        for (const row of staged) this.seed(store, unstaged(store, row.value, saveId));
      }
      const prefix = stagedSettingsPrefix(saveId);
      const stagedSettings = this.rows("settings").filter((row) => typeof row.key === "string" && row.key.startsWith(prefix));
      this.stores.set("settings", this.rows("settings").filter((row) => !stagedSettings.includes(row)));
      for (const row of stagedSettings) this.seed("settings", unstaged("settings", row.value, saveId));
      if (game !== undefined) this.seed("games", game);
      this.commits.push({ saveId, game: structuredClone(game) });
    } catch (error) {
      this.stores.clear();
      for (const [store, rows] of before) this.stores.set(store, rows);
      throw error;
    }
  }
  close() {}
}

// ---------------------------------------------------------------------------------------------------------------------
// Back up all saves
// ---------------------------------------------------------------------------------------------------------------------

const encoder = /* @__PURE__ */ new TextEncoder();
const PAGE_ROWS = 64;
const WRITE_BATCH_ROWS = 256;
const WRITE_BATCH_BYTES = 8 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 32 * 1024 * 1024;

type IdbRow = { store: SaveBundleStoreName; value: unknown };
const rowLine = (row: IdbRow) => JSON.stringify({ store: row.store, value: encodeBundleValue(row.value) }) + "\n";
const localLine = (key: string, value: string) => JSON.stringify({ store: "localStorage", key, value }) + "\n";

async function* storeRows(backend: SaveBundleBackend, store: SaveBundleStoreName, owner: string | null): AsyncGenerator<IdbRow> {
  let after: BundleKey | null = null;
  for (;;) {
    const page = await backend.page(store, owner, after, PAGE_ROWS);
    for (const row of page) yield { store, value: row.value };
    if (page.length < PAGE_ROWS) return;
    after = page[page.length - 1]!.key;
  }
}

async function settingKeys(backend: SaveBundleBackend): Promise<BundleKey[]> {
  const keys: BundleKey[] = [];
  let after: BundleKey | null = null;
  for (;;) {
    const page = await backend.page("settings", null, after, PAGE_ROWS);
    for (const row of page) keys.push(row.key);
    if (page.length < PAGE_ROWS) return keys;
    after = page[page.length - 1]!.key;
  }
}

/** Every row of one save, in the order the backup writes them (and the restore's comparison reads them). */
async function* saveRows(backend: SaveBundleBackend, saveId: string, attachedSettings: readonly BundleKey[]): AsyncGenerator<IdbRow> {
  for (const store of SAVE_STORES) yield* storeRows(backend, store, saveId);
  for (const key of attachedSettings) {
    const value = await backend.get("settings", key);
    if (value !== undefined) yield { store: "settings", value };
  }
}

type PlannedUnit = Omit<SaveBundleUnit, "offset" | "byteLength" | "sha256" | "contentSha256" | "contentBytes" | "rowCount"> & {
  rows: () => AsyncIterable<string>;
  /** For a save: its game record as written, to notice a save that changed while it was read. */
  guard?: () => Promise<string>;
};

const RECORD_KINDS: Record<string, string> = {
  TOURNAMENT_RUNS_V1: "Tournament",
  USER_COMPETITIONS_V1: "Your competition",
  USER_TOURS_V1: "Your tour",
  TOURNAMENT_AUCTIONS_V1: "Tournament auction",
  SUPER_OVER_V1: "Super over record",
  RAIN_MATCHES_V1: "Rain match",
  SCENARIO_RECORDS_V1: "Scenario records",
};
const SAVE_KINDS: Record<string, string> = {
  PERSISTENT_TIERED_WORLD: "Three-tier career",
  PERSISTENT_WORLD: "Career",
  SEASON: "One-season career",
  ROSTER_SEASON: "Imported roster career",
};
const text = (value: unknown, max = 300): string | null => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

async function planUnits(backend: SaveBundleBackend | null, localEntries: readonly [string, string][]): Promise<PlannedUnit[]> {
  const units: PlannedUnit[] = [];
  const settingsUnitKeys: BundleKey[] = [];
  if (backend) {
    const gameIds = await backend.gameIds();
    const games = new Set(gameIds);
    const attached = new Map<string, BundleKey[]>();
    for (const key of await settingKeys(backend)) {
      if (isLeaseKey(key) || isStagingKey(key)) continue;
      const owner = settingOwner(key, (id) => games.has(id));
      if (owner === null) settingsUnitKeys.push(key);
      else attached.set(owner, [...(attached.get(owner) ?? []), key]);
    }
    let packs = false;
    for (const store of PACK_STORES) if ((await backend.page(store, null, null, 1)).length > 0) packs = true;
    if (packs)
      units.push({
        unitId: "PACKS",
        kind: "PACKS",
        label: "World, model and rule packs",
        detail: "Shared by the saves; only missing packs are added.",
        saveId: null,
        recordScope: null,
        recordKey: null,
        updatedAt: null,
        rows: async function* () {
          for (const store of PACK_STORES) for await (const row of storeRows(backend, store, null)) yield rowLine(row);
        },
      });
    for (const saveId of [...gameIds].sort((a, b) => compareBundleKeys(a, b))) {
      const game = (await backend.get("games", saveId)) as Record<string, unknown> | undefined;
      const keys = attached.get(saveId) ?? [];
      units.push({
        unitId: JSON.stringify(["SAVE", saveId]),
        kind: "SAVE",
        label: text(game?.title) ?? saveId.slice(0, 300),
        detail: SAVE_KINDS[String(game?.recordType)] ?? "Match",
        saveId,
        recordScope: null,
        recordKey: null,
        updatedAt: text(game?.updatedAt, 64),
        rows: async function* () {
          for await (const row of saveRows(backend, saveId, keys)) yield rowLine(row);
        },
        guard: async () => JSON.stringify(encodeBundleValue(await backend.get("games", saveId))),
      });
    }
    const others = new Set<string>();
    for (const store of OWNED_STORES) for (const owner of await backend.owners(store)) if (!games.has(owner) && !owner.startsWith(RESTORE_STAGING_PREFIX)) others.add(owner);
    for (const owner of [...others].sort((a, b) => compareBundleKeys(a, b))) {
      for await (const row of storeRows(backend, "projections", owner)) {
        const value = row.value as Record<string, unknown>;
        const key = bundleKeyOf("projections", value) as [string, string, string | number];
        const scope = String(value.scope);
        const name = value.value && typeof value.value === "object" ? text((value.value as Record<string, unknown>).name) ?? text((value.value as Record<string, unknown>).title) : null;
        units.push({
          unitId: JSON.stringify(["RECORD", owner, scope, key[2]]),
          kind: "RECORD",
          label: `${RECORD_KINDS[scope] ?? "Stored record"}${name ? `: ${name}` : ""}`.slice(0, 300),
          detail: `${scope} ${String(key[2])}`.slice(0, 300),
          saveId: owner,
          recordScope: scope,
          recordKey: key[2],
          updatedAt: text(value.updatedAt, 64),
          rows: async function* () {
            const stored = await backend.get("projections", key);
            if (stored !== undefined) yield rowLine({ store: "projections", value: stored });
          },
        });
      }
      const rest = ["snapshots", "events", "commands"] as const;
      let any = false;
      for (const store of rest) if (await backend.hasOwnerRows(store, owner)) any = true;
      if (any)
        units.push({
          unitId: JSON.stringify(["SAVE", owner]),
          kind: "SAVE",
          label: `Other stored data (${owner})`.slice(0, 300),
          detail: "Rows kept under an id with no save record.",
          saveId: owner,
          recordScope: null,
          recordKey: null,
          updatedAt: null,
          rows: async function* () {
            for (const store of rest) for await (const row of storeRows(backend, store, owner)) yield rowLine(row);
          },
        });
    }
  }
  if (settingsUnitKeys.length > 0 || localEntries.length > 0)
    units.push({
      unitId: "SETTINGS",
      kind: "SETTINGS",
      label: "Game settings",
      detail: "Preferences and links between saves.",
      saveId: null,
      recordScope: null,
      recordKey: null,
      updatedAt: null,
      rows: async function* () {
        for (const key of settingsUnitKeys) {
          const value = await backend!.get("settings", key);
          if (value !== undefined) yield rowLine({ store: "settings", value });
        }
        for (const [key, value] of localEntries) yield localLine(key, value);
      },
    });
  return units;
}

export type BackupProgress = { done: number; total: number; label: string };
export type SaveBundleBuild = { blob: Blob; manifest: SaveBundleManifestV1; fileName: string };

/** A file name for a backup made at `createdAt` (an ISO time). */
export function saveBundleFileName(createdAt: string): string {
  return `lord-penwright-kc-cricket-saves-${createdAt.slice(0, 19).replace(/[:T]/g, "-")}.lcxxvi-saves`;
}

/**
 * Writes every save, record, pack and setting into one `LC_SAVE_BUNDLE_V1` file. Each unit is compressed as it is read
 * and kept as its own `Blob`, so only one page of rows is in memory at a time.
 */
export async function createSaveBundle(
  backend: SaveBundleBackend | null,
  options: { createdAt: string; origin: string | null; localStorageEntries: readonly [string, string][]; onProgress?: (progress: BackupProgress) => void },
): Promise<SaveBundleBuild> {
  const planned = await planUnits(backend, options.localStorageEntries);
  if (planned.length === 0) throw new SaveBundleError("NOTHING_TO_BACK_UP");
  if (planned.length > SAVE_BUNDLE_MAX_UNITS) throw new SaveBundleError("BACKUP_VALUE_UNSUPPORTED", "too many saves");
  const units: SaveBundleUnit[] = [];
  const bodies: Blob[] = [];
  let offset = 0;
  for (const [index, unit] of planned.entries()) {
    options.onProgress?.({ done: index, total: planned.length, label: unit.label });
    let written: { body: Blob; byteLength: number; sha256: string; contentSha256: string; contentBytes: number; rowCount: number } | null = null;
    for (let attempt = 0; attempt < 3 && written === null; attempt += 1) {
      const before = unit.guard ? await unit.guard() : null;
      const gzip = createGzipCollector();
      const content = createIncrementalSha256();
      let contentBytes = 0,
        rowCount = 0;
      try {
        for await (const line of unit.rows()) {
          const bytes = encoder.encode(line);
          content.update(bytes);
          contentBytes += bytes.byteLength;
          rowCount += 1;
          await gzip.write(bytes);
        }
      } catch (error) {
        await gzip.abort(error);
        throw error;
      }
      const { parts, byteLength } = await gzip.close();
      if (unit.guard && (await unit.guard()) !== before) continue;
      const hash = createIncrementalSha256();
      for (const part of parts) hash.update(part);
      written = { body: new Blob(parts as Uint8Array<ArrayBuffer>[]), byteLength, sha256: hash.hex(), contentSha256: content.hex(), contentBytes, rowCount };
    }
    if (written === null) throw new SaveBundleError("BACKUP_SAVE_CHANGED", unit.label);
    // A save or record deleted while the backup ran leaves nothing to keep.
    if (written.rowCount === 0) continue;
    const fields: Omit<PlannedUnit, "rows" | "guard"> = { unitId: unit.unitId, kind: unit.kind, label: unit.label, detail: unit.detail, saveId: unit.saveId, recordScope: unit.recordScope, recordKey: unit.recordKey, updatedAt: unit.updatedAt };
    units.push({ ...fields, rowCount: written.rowCount, offset, byteLength: written.byteLength, sha256: written.sha256, contentSha256: written.contentSha256, contentBytes: written.contentBytes });
    bodies.push(written.body);
    offset += written.byteLength;
  }
  options.onProgress?.({ done: planned.length, total: planned.length, label: "" });
  const manifest = SaveBundleManifestV1Schema.parse({
    bundleVersion: SAVE_BUNDLE_VERSION,
    rowEncoding: SAVE_BUNDLE_ROW_ENCODING,
    createdAt: options.createdAt,
    origin: options.origin,
    database: { name: SAVE_BUNDLE_DATABASE_NAME, version: SAVE_BUNDLE_DATABASE_VERSION },
    units,
  });
  const header = encoder.encode(`${SAVE_BUNDLE_MAGIC}\n${JSON.stringify(manifest)}\n`);
  return { blob: new Blob([header as Uint8Array<ArrayBuffer>, ...bodies], { type: "application/octet-stream" }), manifest, fileName: saveBundleFileName(options.createdAt) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Restore, one save at a time
// ---------------------------------------------------------------------------------------------------------------------

export type SaveBundleUnitStatus = "NEW" | "ALREADY_HERE" | "DIFFERENT";
export type SaveBundleRestoreOutcome =
  | { outcome: "RESTORED"; rows: number }
  | { outcome: "ALREADY_HERE" }
  /** A different save with the same id is here; nothing was written. Restore again with `replace` to overwrite it. */
  | { outcome: "CONFLICT" };

type DecodedRow = { store: SaveBundleStoreName; value: unknown; key: BundleKey } | { store: "localStorage"; key: string; value: string };

async function readSlice(file: Blob, start: number, end: number): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(start, end).arrayBuffer());
}

/** An opened bundle file: its checked manifest, and the restore of any one unit. */
export class SaveBundleReader {
  private packsAdded = false;
  private readonly verified = new Set<string>();

  private constructor(
    private readonly file: Blob,
    private readonly bodyStart: number,
    readonly manifest: SaveBundleManifestV1,
  ) {}

  /** Reads and checks the manifest only; no unit is read until it is restored. */
  static async open(file: Blob): Promise<SaveBundleReader> {
    const magic = encoder.encode(`${SAVE_BUNDLE_MAGIC}\n`);
    const head = await readSlice(file, 0, magic.byteLength);
    if (head.byteLength !== magic.byteLength || head.some((byte, index) => byte !== magic[index])) throw new SaveBundleError("BUNDLE_NOT_RECOGNISED");
    let end = -1;
    const pieces: Uint8Array[] = [];
    for (let at = magic.byteLength; end < 0; ) {
      if (at - magic.byteLength >= MAX_MANIFEST_BYTES || at >= file.size) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "no manifest line");
      const chunk = await readSlice(file, at, Math.min(file.size, at + (1 << 16)));
      const newline = chunk.indexOf(0x0a);
      if (newline >= 0) {
        pieces.push(chunk.subarray(0, newline));
        end = at + newline;
      } else pieces.push(chunk);
      at += chunk.byteLength;
    }
    let raw: unknown;
    try {
      const bytes = new Uint8Array(pieces.reduce((n, piece) => n + piece.byteLength, 0));
      let offset = 0;
      for (const piece of pieces) {
        bytes.set(piece, offset);
        offset += piece.byteLength;
      }
      raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "not JSON");
    }
    const version = raw && typeof raw === "object" ? (raw as Record<string, unknown>).bundleVersion : undefined;
    if (version !== SAVE_BUNDLE_VERSION) {
      if (typeof version === "string" && version.startsWith("LC_SAVE_BUNDLE_")) throw new SaveBundleError("BUNDLE_VERSION_UNSUPPORTED", version.slice(0, 64));
      throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "bundleVersion");
    }
    const parsed = SaveBundleManifestV1Schema.safeParse(raw);
    if (!parsed.success) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", parsed.error.issues[0]?.path.join("."));
    const manifest = parsed.data;
    const bodyStart = end + 1;
    const ids = new Set<string>();
    let offset = 0,
      packs = 0,
      settings = 0;
    for (const unit of manifest.units) {
      if (ids.has(unit.unitId)) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "duplicate unit");
      ids.add(unit.unitId);
      if (unit.offset !== offset) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "offsets");
      offset += unit.byteLength;
      const record = unit.recordScope !== null || unit.recordKey !== null;
      const expectedId =
        unit.kind === "SAVE" ? JSON.stringify(["SAVE", unit.saveId]) : unit.kind === "RECORD" ? JSON.stringify(["RECORD", unit.saveId, unit.recordScope, unit.recordKey]) : unit.kind;
      if (unit.unitId !== expectedId) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "unit id");
      if (unit.kind === "SAVE" && (unit.saveId === null || record)) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "save unit");
      if (unit.kind === "RECORD" && (unit.saveId === null || unit.recordScope === null || unit.recordKey === null || unit.rowCount !== 1))
        throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "record unit");
      if ((unit.kind === "PACKS" || unit.kind === "SETTINGS") && (unit.saveId !== null || record)) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "shared unit");
      if (unit.kind === "PACKS") packs += 1;
      if (unit.kind === "SETTINGS") settings += 1;
    }
    if (packs > 1 || settings > 1) throw new SaveBundleError("BUNDLE_MANIFEST_INVALID", "shared units");
    if (bodyStart + offset !== file.size) throw new SaveBundleError("BUNDLE_SIZE_MISMATCH");
    return new SaveBundleReader(file, bodyStart, manifest);
  }

  private unit(unitId: string): SaveBundleUnit {
    const unit = this.manifest.units.find((item) => item.unitId === unitId);
    if (!unit) throw new SaveBundleError("BUNDLE_UNIT_UNKNOWN");
    return unit;
  }
  private slice(unit: SaveBundleUnit): Blob {
    const start = this.bodyStart + unit.offset;
    return this.file.slice(start, start + unit.byteLength);
  }

  /** Checks a unit's stored bytes against its SHA-256 before anything of it is used. */
  private async verify(unit: SaveBundleUnit): Promise<void> {
    if (this.verified.has(unit.unitId)) return;
    const hash = createIncrementalSha256();
    const reader = this.slice(unit).stream().getReader();
    for (let read = await reader.read(); !read.done; read = await reader.read()) hash.update(read.value);
    if (hash.hex() !== unit.sha256) throw new SaveBundleError("BUNDLE_UNIT_DAMAGED", unit.label);
    this.verified.add(unit.unitId);
  }

  /** A unit's rows, checked against the unit as they are read; the counts and content hash are checked at the end. */
  private async *rows(unit: SaveBundleUnit): AsyncGenerator<DecodedRow> {
    await this.verify(unit);
    const content = createIncrementalSha256();
    let contentBytes = 0;
    const tapped = async function* (chunks: AsyncIterable<Uint8Array>) {
      for await (const chunk of chunks) {
        content.update(chunk);
        contentBytes += chunk.byteLength;
        yield chunk;
      }
    };
    let gunzipped: AsyncGenerator<Uint8Array>;
    try {
      gunzipped = gunzipStreamChunks(this.slice(unit).stream(), unit.contentBytes);
    } catch {
      throw new SaveBundleError("BUNDLE_UNIT_DAMAGED", unit.label);
    }
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let count = 0;
    try {
      for await (const line of ndjsonLines(tapped(gunzipped))) {
        count += 1;
        if (count > unit.rowCount) throw new SaveBundleError("BUNDLE_UNIT_DAMAGED", "row count");
        let parsed: unknown;
        try {
          parsed = JSON.parse(decoder.decode(line));
        } catch {
          throw new SaveBundleError("BUNDLE_ROW_INVALID", "not JSON");
        }
        const row = SaveBundleRowV1Schema.safeParse(parsed);
        if (!row.success) throw new SaveBundleError("BUNDLE_ROW_INVALID", "row shape");
        if (row.data.store === "localStorage") {
          const local = row.data as { store: "localStorage"; key: string; value: string };
          yield { store: "localStorage", key: local.key, value: local.value };
          continue;
        }
        const store = row.data.store as SaveBundleStoreName;
        const value = decodeBundleValue((row.data as { value: unknown }).value);
        const key = bundleKeyOf(store, value);
        if (key === null) throw new SaveBundleError("BUNDLE_ROW_INVALID", "key");
        yield { store, value, key };
      }
    } catch (error) {
      if (error instanceof SaveBundleError) throw error;
      throw new SaveBundleError("BUNDLE_UNIT_DAMAGED", unit.label);
    }
    if (count !== unit.rowCount || contentBytes !== unit.contentBytes || content.hex() !== unit.contentSha256) throw new SaveBundleError("BUNDLE_UNIT_DAMAGED", unit.label);
  }

  /** Refuses a row that is not part of the unit it was found in. */
  private check(unit: SaveBundleUnit, row: DecodedRow): void {
    const outside = () => {
      throw new SaveBundleError("BUNDLE_ROW_OUTSIDE_UNIT", unit.label);
    };
    if (row.store === "localStorage") {
      if (unit.kind !== "SETTINGS" || !isBundledLocalStorageKey(row.key)) outside();
      return;
    }
    if (row.store === "settings" && isLeaseKey(row.key)) outside();
    switch (unit.kind) {
      case "PACKS":
        if (!(PACK_STORES as readonly string[]).includes(row.store)) outside();
        return;
      case "SETTINGS":
        if (row.store !== "settings") outside();
        return;
      case "RECORD":
        if (row.store !== "projections" || compareBundleKeys(row.key, [unit.saveId!, unit.recordScope!, unit.recordKey!]) !== 0) outside();
        return;
      case "SAVE":
        if (row.store === "settings") {
          if (settingOwner(row.key, (id) => id === unit.saveId) !== unit.saveId) outside();
        } else if (!(SAVE_STORES as readonly string[]).includes(row.store) || (row.value as { saveId?: unknown }).saveId !== unit.saveId) outside();
        return;
    }
  }

  /** Settings rows of one save id already in the database (leases included). */
  private async attachedLocal(backend: SaveBundleBackend, saveId: string, withLeases: boolean): Promise<BundleKey[]> {
    return (await settingKeys(backend)).filter((key) => (withLeases || !isLeaseKey(key)) && settingOwner(key, (id) => id === saveId) === saveId);
  }

  /** Whether a unit is new here, already here unchanged, or here in a different form. */
  async status(backend: SaveBundleBackend, local: BundleLocalStore | null, unitId: string): Promise<SaveBundleUnitStatus> {
    const unit = this.unit(unitId);
    if (unit.kind === "SAVE") {
      const saveId = unit.saveId!;
      const settings = await this.attachedLocal(backend, saveId, false);
      let present = settings.length > 0 || (await backend.get("games", saveId)) !== undefined;
      for (const store of OWNED_STORES) if (!present && (await backend.hasOwnerRows(store, saveId))) present = true;
      if (!present) return "NEW";
      const hash = createIncrementalSha256();
      let bytes = 0;
      for await (const row of saveRows(backend, saveId, settings)) {
        const line = encoder.encode(rowLine(row));
        hash.update(line);
        bytes += line.byteLength;
      }
      return bytes === unit.contentBytes && hash.hex() === unit.contentSha256 ? "ALREADY_HERE" : "DIFFERENT";
    }
    if (unit.kind === "RECORD") {
      const stored = await backend.get("projections", [unit.saveId!, unit.recordScope!, unit.recordKey!]);
      if (stored === undefined) return "NEW";
      const hash = createIncrementalSha256();
      hash.update(encoder.encode(rowLine({ store: "projections", value: stored })));
      return hash.hex() === unit.contentSha256 ? "ALREADY_HERE" : "DIFFERENT";
    }
    let missing = 0,
      differing = 0;
    for await (const row of this.rows(unit)) {
      this.check(unit, row);
      if (row.store === "localStorage") {
        const here = local?.getItem(row.key) ?? null;
        if (here === null) missing += 1;
        else if (here !== row.value) differing += 1;
        continue;
      }
      const here = await backend.get(row.store, row.key);
      if (here === undefined) missing += 1;
      else if (unit.kind === "SETTINGS" && JSON.stringify(encodeBundleValue(here)) !== JSON.stringify(encodeBundleValue(row.value))) differing += 1;
    }
    return differing > 0 ? "DIFFERENT" : missing > 0 ? "NEW" : "ALREADY_HERE";
  }

  /** Adds the packs that are not here yet; a pack is keyed by its own hash, so one already here is never replaced. */
  private async addPacks(backend: SaveBundleBackend): Promise<number> {
    const unit = this.manifest.units.find((item) => item.kind === "PACKS");
    if (!unit || this.packsAdded) return 0;
    let added = 0;
    for await (const row of this.rows(unit)) {
      this.check(unit, row);
      if (row.store === "localStorage") continue;
      if ((await backend.get(row.store, row.key)) === undefined) {
        await backend.write([{ store: row.store, put: row.value }]);
        added += 1;
      }
    }
    this.packsAdded = true;
    return added;
  }

  /** The staged rows of one save, as the save's own rows, in the order the backup wrote them. */
  private async *stagedRows(backend: SaveBundleBackend, saveId: string, game: unknown): AsyncGenerator<IdbRow> {
    if (game !== undefined) yield { store: "games", value: game };
    for (const store of OWNED_STORES) for await (const row of storeRows(backend, store, stagingOwner(saveId))) yield { store, value: unstaged(store, row.value, saveId) };
    const prefix = stagedSettingsPrefix(saveId);
    for (const key of await settingKeys(backend))
      if (typeof key === "string" && key.startsWith(prefix)) {
        const value = await backend.get("settings", key);
        if (value !== undefined) yield { store: "settings", value: unstaged("settings", value, saveId) };
      }
  }

  /**
   * Restores one unit. A unit already here unchanged is left alone. A different one with the same id is a conflict and
   * nothing is written, unless `replace` is set (the player chose to replace it). A save's rows are staged, checked
   * against the unit and the file's hashes, then swapped in with one transaction; a failure removes only the staged rows.
   */
  async restore(
    backend: SaveBundleBackend,
    local: BundleLocalStore | null,
    unitId: string,
    options: { replace: boolean } = { replace: false },
  ): Promise<SaveBundleRestoreOutcome> {
    const unit = this.unit(unitId);
    await this.verify(unit);
    const status = await this.status(backend, local, unitId);
    if (status === "ALREADY_HERE") return { outcome: "ALREADY_HERE" };
    if (status === "DIFFERENT" && !options.replace) return { outcome: "CONFLICT" };
    if (unit.kind === "PACKS") return { outcome: "RESTORED", rows: await this.addPacks(backend) };
    if (unit.kind === "SETTINGS") {
      let rows = 0;
      for await (const row of this.rows(unit)) {
        this.check(unit, row);
        if (row.store === "localStorage") {
          if (local && (options.replace || local.getItem(row.key) === null)) {
            local.setItem(row.key, row.value);
            rows += 1;
          }
        } else if (options.replace || (await backend.get(row.store, row.key)) === undefined) {
          await backend.write([{ store: row.store, put: row.value }]);
          rows += 1;
        }
      }
      return { outcome: "RESTORED", rows };
    }
    await this.addPacks(backend);
    if (unit.kind === "RECORD") {
      let only: DecodedRow | null = null;
      for await (const row of this.rows(unit)) {
        this.check(unit, row);
        only = row;
      }
      if (!only || only.store === "localStorage") throw new SaveBundleError("BUNDLE_UNIT_DAMAGED", unit.label);
      await backend.write([{ store: only.store, put: only.value }]);
      return { outcome: "RESTORED", rows: 1 };
    }
    const saveId = unit.saveId!;
    // Leftovers of a restore of this save that was interrupted (a closed tab) go first.
    await removeStagedRestores(backend, saveId);
    let game: unknown;
    let batch: BundleWrite[] = [];
    let batchBytes = 0;
    let rows = 0;
    try {
      for await (const row of this.rows(unit)) {
        this.check(unit, row);
        if (row.store === "localStorage") throw new SaveBundleError("BUNDLE_ROW_OUTSIDE_UNIT", unit.label);
        rows += 1;
        if (row.store === "games") {
          if (game !== undefined) throw new SaveBundleError("BUNDLE_ROW_INVALID", "two game records");
          game = row.value;
          continue;
        }
        batch.push(stagedWrite(row.store, row.value, saveId));
        // Lines are at most a few times their stored size; the rough count keeps each transaction small.
        batchBytes += JSON.stringify(encodeBundleValue(row.value)).length;
        if (batch.length >= WRITE_BATCH_ROWS || batchBytes >= WRITE_BATCH_BYTES) {
          await backend.write(batch);
          batch = [];
          batchBytes = 0;
        }
      }
      await backend.write(batch);
      // Read every staged row back and check it, as it will stand, against the unit's count and content hash.
      const hash = createIncrementalSha256();
      let bytes = 0,
        count = 0;
      for await (const row of this.stagedRows(backend, saveId, game)) {
        const line = encoder.encode(rowLine(row));
        hash.update(line);
        bytes += line.byteLength;
        count += 1;
      }
      if (count !== unit.rowCount || bytes !== unit.contentBytes || hash.hex() !== unit.contentSha256) throw new SaveBundleError("RESTORE_STAGING_MISMATCH", unit.label);
      // One transaction: the save here (if any) out, the staged rows in, the game record last. All or nothing.
      await backend.commitStaged(saveId, game);
    } catch (error) {
      // Only the staged rows are removed; the save already here is untouched.
      await removeStagedRestores(backend, saveId).catch(() => undefined);
      throw error;
    }
    return { outcome: "RESTORED", rows };
  }
}

/**
 * Removes staged rows left by a restore that never finished (one save id, or every one). The game ignores them; the
 * Settings screen removes them when a backup file is opened, and each restore of a save removes its own first.
 */
export async function removeStagedRestores(backend: SaveBundleBackend, saveId: string | null = null): Promise<void> {
  const owner = saveId === null ? null : stagingOwner(saveId);
  for (const store of OWNED_STORES)
    for (const found of await backend.owners(store))
      if (owner === null ? found.startsWith(RESTORE_STAGING_PREFIX) : found === owner) await backend.deleteOwner(store, found);
  const prefix = saveId === null ? RESTORE_STAGING_PREFIX : stagedSettingsPrefix(saveId);
  const keys = (await settingKeys(backend)).filter((key) => typeof key === "string" && key.startsWith(prefix));
  for (let index = 0; index < keys.length; index += WRITE_BATCH_ROWS)
    await backend.write(keys.slice(index, index + WRITE_BATCH_ROWS).map((key) => ({ store: "settings" as const, delete: key })));
}
