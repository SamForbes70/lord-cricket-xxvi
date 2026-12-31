/**
 * Settings, "Reset game data": the last resort (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md).
 *
 * It clears everything this game keeps in the browser for this address: its IndexedDB databases (every match save,
 * career, tournament, scenario record and binding), local and session storage (preferences), and the offline copy of the
 * game (its caches and service worker). Before that, unless the player turns it off, it downloads a backup file of all of
 * it, so nothing is lost by accident.
 *
 * The backup (`LC_BROWSER_DATA_BACKUP_V1`) is a plain copy of the stored rows, exactly as stored, for recovery by hand.
 * The game does not read it back: matches and careers are still exported one at a time from their own screens. It is a
 * new download, not a change to any save, career or export format.
 *
 * Deleting a database waits for every connection to it to close, and this page holds some. So the reset is done in two
 * steps: the request is marked in this tab's session storage, the page reloads, and the deletion runs first thing on the
 * fresh page, before anything opens the database (`runPendingReset`, called by main.tsx before the first render).
 */
export const BROWSER_BACKUP_VERSION = "LC_BROWSER_DATA_BACKUP_V1" as const;
export const GAME_DATABASES = ["lord-cricket-xxvi"] as const;
const RESET_PENDING_KEY = "lcxxvi-reset-pending";
const CACHE_PREFIX = "lcxxvi-offline-";
/** The commentators' recordings kept once heard (match/voice-clips.ts). */
const VOICES_CACHE = "lcxxvi-voices-kept";

/** Typed arrays, buffers and dates are written as tagged objects so the copy stays exact. */
type Encoded = null | boolean | number | string | Encoded[] | { [key: string]: Encoded };

function base64(bytes: Uint8Array): string {
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(text);
}

export async function encodeValue(value: unknown): Promise<Encoded> {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean" || typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "bigint") return { $bigint: value.toString() };
  if (value instanceof Date) return { $date: value.toISOString() };
  if (value instanceof ArrayBuffer) return { $bytes: base64(new Uint8Array(value)), $type: "ArrayBuffer" };
  if (ArrayBuffer.isView(value)) return { $bytes: base64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)), $type: value.constructor.name };
  if (typeof Blob !== "undefined" && value instanceof Blob) return { $bytes: base64(new Uint8Array(await value.arrayBuffer())), $type: "Blob", $mime: value.type };
  if (Array.isArray(value)) return Promise.all(value.map(encodeValue));
  if (value instanceof Map) return { $map: await Promise.all([...value.entries()].map(async ([k, v]) => [await encodeValue(k), await encodeValue(v)] as Encoded)) };
  if (value instanceof Set) return { $set: await Promise.all([...value].map(encodeValue)) };
  const out: { [key: string]: Encoded } = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) out[key] = await encodeValue(item);
  return out;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Storage read failed."));
  });
}

async function databaseNames(): Promise<string[]> {
  const names = new Set<string>(GAME_DATABASES);
  try {
    const listed = typeof indexedDB.databases === "function" ? await indexedDB.databases() : [];
    for (const db of listed) if (db.name) names.add(db.name);
  } catch { /* the known name is enough */ }
  return [...names];
}

/** Reads one database whole, without creating it when it does not exist. */
async function dumpDatabase(name: string): Promise<{ name: string; version: number; stores: Record<string, { key: Encoded; value: Encoded }[]> } | null> {
  const opening = indexedDB.open(name);
  let created = false;
  opening.onupgradeneeded = () => {
    created = true;
    opening.transaction?.abort();
  };
  let db: IDBDatabase;
  try {
    db = await request(opening);
  } catch (error) {
    if (created) return null;
    throw error;
  }
  try {
    const stores: Record<string, { key: Encoded; value: Encoded }[]> = {};
    for (const storeName of Array.from(db.objectStoreNames)) {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
      const rows: { key: Encoded; value: Encoded }[] = [];
      for (let index = 0; index < values.length; index += 1) rows.push({ key: await encodeValue(keys[index]), value: await encodeValue(values[index]) });
      stores[storeName] = rows;
    }
    return { name, version: db.version, stores };
  } finally {
    db.close();
  }
}

function storageCopy(storage: Storage | undefined): Record<string, string> {
  const copy: Record<string, string> = {};
  try {
    if (!storage) return copy;
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null) copy[key] = storage.getItem(key) ?? "";
    }
  } catch { /* storage unavailable */ }
  return copy;
}

/** Everything the game keeps in this browser, as one JSON file. */
export async function buildBrowserBackup(now = new Date()): Promise<Blob> {
  const databases = [];
  for (const name of await databaseNames()) {
    const dumped = await dumpDatabase(name);
    if (dumped) databases.push(dumped);
  }
  const backup = {
    version: BROWSER_BACKUP_VERSION,
    createdAt: now.toISOString(),
    origin: typeof location === "undefined" ? null : location.origin,
    note: "A plain copy of everything Lord Penwright Cricket 2027 stored in this browser, made before Reset game data. The game does not import this file.",
    databases,
    localStorage: storageCopy(typeof localStorage === "undefined" ? undefined : localStorage),
  };
  return new Blob([JSON.stringify(backup)], { type: "application/json" });
}

/** Starts the download of a backup and resolves once the browser has been handed the file. */
export async function downloadBrowserBackup(): Promise<string> {
  const blob = await buildBrowserBackup();
  const name = `lord-penwright-cricket-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // The page reloads for the reset; give the download time to start from the object URL first.
  await new Promise((resolve) => setTimeout(resolve, 1_500));
  return name;
}

/** Marks the reset and reloads; the deletion runs on the fresh page before anything opens the database. */
export function scheduleReset(): void {
  sessionStorage.setItem(RESET_PENDING_KEY, "1");
  window.location.hash = "#title";
  window.location.reload();
}

function deleteDatabase(name: string, blockedMs: number): Promise<"DELETED" | "BLOCKED" | "FAILED"> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (outcome: "DELETED" | "BLOCKED" | "FAILED") => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => finish("DELETED");
    req.onerror = () => finish("FAILED");
    // Another window of the game still has it open. The deletion completes once that window closes.
    req.onblocked = () => setTimeout(() => finish("BLOCKED"), blockedMs);
  });
}

/**
 * Runs a reset marked by `scheduleReset`. Returns what happened, in plain words, or null when none was pending.
 *
 * Nothing is drawn until this answers, and a browser may leave a storage request unanswered (seen once, Windows
 * Firefox: a blank page). So it waits `silentMs`, tries once more on a fresh page, and then lets the game open.
 */
export async function runPendingReset(blockedMs = 4_000, silentMs = 12_000): Promise<string | null> {
  let tries: string | null = null;
  try { tries = sessionStorage.getItem(RESET_PENDING_KEY); } catch { return null; }
  if (!tries) return null;
  const wait = { over: false };
  const silent = new Promise<"SILENT">((resolve) => setTimeout(() => { wait.over = true; resolve("SILENT"); }, silentMs));
  const answer = await Promise.race([clearGameData(blockedMs, wait), silent]);
  if (answer !== "SILENT") return answer;
  if (tries === "1") {
    sessionStorage.setItem(RESET_PENDING_KEY, "2");
    window.location.reload();
    return new Promise(() => { /* the page is going */ });
  }
  sessionStorage.removeItem(RESET_PENDING_KEY);
  return "The browser did not finish clearing the game data. Close every window of the game, open it again and try Reset game data again.";
}

/** Clears everything. Once the wait is over it changes nothing more: the game may be open by then. */
async function clearGameData(blockedMs: number, wait: { over: boolean }): Promise<string> {
  const outcomes = await Promise.all((await databaseNames()).map((name) => deleteDatabase(name, blockedMs)));
  if (wait.over) return "";
  try { localStorage.clear(); } catch { /* nothing kept */ }
  try { sessionStorage.clear(); } catch { /* nothing kept */ }
  try {
    if (typeof caches !== "undefined") for (const key of await caches.keys()) if (key.startsWith(CACHE_PREFIX) || key === VOICES_CACHE) await caches.delete(key);
  } catch { /* no offline copy */ }
  try {
    const registrations = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
    await Promise.all(registrations.map((registration) => registration.unregister()));
  } catch { /* no service worker */ }
  if (outcomes.includes("BLOCKED"))
    return "Game data is being reset, but another window of the game is still open. Close every other window of Lord Penwright Cricket 2027 and the reset finishes on its own.";
  if (outcomes.includes("FAILED")) return "Some game data could not be cleared. Close every window of the game and try Reset game data again.";
  return "Game data has been reset. Your saves, careers and settings in this browser are cleared.";
}
