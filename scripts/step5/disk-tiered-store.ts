/**
 * A tiered save store on disk, one file a row, with the semantics of MemoryTieredWorldStore: a read-write function's
 * writes land together when it returns. Used by the stage 3C persisted run and the stage 4A measurements, so the heap
 * they measure is the game's working set and not the stored rows (as with IndexedDB in a browser).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TieredProjectionRow, TieredStoreName, TieredStoreTransaction, TieredWorldStore } from "@lcxxvi/persistence/tiered";

const KEY_PATHS: Record<TieredStoreName, readonly string[]> = {
  games: ["saveId"], snapshots: ["saveId", "generation"], projections: ["saveId", "scope", "key"], settings: ["key"],
};
export class DiskTieredWorldStore implements TieredWorldStore {
  constructor(private readonly root: string) { for (const s of Object.keys(KEY_PATHS)) mkdirSync(join(root, s), { recursive: true }); }
  private file(store: TieredStoreName, key: IDBValidKey) { return join(this.root, store, `${createHash("sha256").update(JSON.stringify(key)).digest("hex")}.json`); }
  private keyOf(store: TieredStoreName, value: Record<string, unknown>): IDBValidKey {
    const path = KEY_PATHS[store];
    return path.length === 1 ? (value[path[0]!] as IDBValidKey) : path.map((p) => value[p] as IDBValidKey);
  }
  private tx(pending: Map<string, unknown> | null): TieredStoreTransaction {
    const read = (file: string): unknown => {
      if (pending?.has(file)) { const v = pending.get(file); return v === undefined ? undefined : structuredClone(v); }
      return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
    };
    return {
      get: async (store, key) => read(this.file(store, key)),
      put: (store, value) => { if (!pending) throw new Error("READ_ONLY"); pending.set(this.file(store, this.keyOf(store, value as Record<string, unknown>)), structuredClone(value)); },
      delete: (store, key) => { if (!pending) throw new Error("READ_ONLY"); pending.set(this.file(store, key), undefined); },
      projectionRows: async (saveId, scope) => {
        const rows: TieredProjectionRow[] = [];
        const files = new Set(readdirSync(join(this.root, "projections")).map((f) => join(this.root, "projections", f)));
        for (const f of pending?.keys() ?? []) if (f.startsWith(join(this.root, "projections"))) files.add(f);
        for (const f of files) { const row = read(f) as TieredProjectionRow | undefined; if (row && row.saveId === saveId && row.scope === scope) rows.push(row); }
        return rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      },
    };
  }
  async readWrite<T>(_s: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> {
    const pending = new Map<string, unknown>();
    const result = await run(this.tx(pending));
    for (const [file, value] of pending) {
      if (value === undefined) rmSync(file, { force: true });
      else { writeFileSync(`${file}.tmp`, JSON.stringify(value)); renameSync(`${file}.tmp`, file); }
    }
    return result;
  }
  async readOnly<T>(_s: readonly TieredStoreName[], run: (tx: TieredStoreTransaction) => Promise<T>): Promise<T> { return run(this.tx(null)); }
  /** Stored bytes (UTF-8 length of each row's payload) by store and projection scope. */
  sizeReport(): Record<string, { rows: number; bytes: number }> {
    const out: Record<string, { rows: number; bytes: number }> = {};
    const add = (name: string, text: string) => { const e = (out[name] ??= { rows: 0, bytes: 0 }); e.rows += 1; e.bytes += Buffer.byteLength(text, "utf8"); };
    for (const f of readdirSync(join(this.root, "snapshots"))) add("snapshots", (JSON.parse(readFileSync(join(this.root, "snapshots", f), "utf8")) as { payload: string }).payload);
    for (const f of readdirSync(join(this.root, "projections"))) { const r = JSON.parse(readFileSync(join(this.root, "projections", f), "utf8")) as TieredProjectionRow; add(r.scope, r.payload); }
    return out;
  }
  diskBytes(): number { let n = 0; for (const s of Object.keys(KEY_PATHS)) for (const f of readdirSync(join(this.root, s))) n += statSync(join(this.root, s, f)).size; return n; }
}

