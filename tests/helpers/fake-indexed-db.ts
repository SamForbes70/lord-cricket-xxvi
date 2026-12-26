/**
 * A small IndexedDB for unit tests, so that the game's real repositories run against one store (the package
 * `fake-indexeddb` is not a dependency). It keeps the rules that matter for atomic writes: transactions run one at a
 * time in the order they were made, a transaction ends by itself once nothing more is asked of it, a call on an ended
 * transaction throws, and an aborted transaction leaves no trace. No cursors: a test that needs one gets a type error.
 */
type Key = number | string | Key[];
type Store = { keyPath: string | string[]; indexes: Map<string, string>; rows: Map<string, { key: Key; value: unknown }> };
type Data = Map<string, Store>;

const rank = (k: Key) => (typeof k === "number" ? 0 : typeof k === "string" ? 1 : 2);
export function compareKeys(a: Key, b: Key): number {
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const order = compareKeys(a[i]!, b[i]!);
      if (order !== 0) return order;
    }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

class FakeKeyRange {
  constructor(readonly lower: Key | undefined, readonly upper: Key | undefined, readonly lowerOpen = false, readonly upperOpen = false) {}
  static bound(lower: Key, upper: Key, lowerOpen = false, upperOpen = false) { return new FakeKeyRange(lower, upper, lowerOpen, upperOpen); }
  static only(key: Key) { return new FakeKeyRange(key, key); }
  static lowerBound(key: Key, open = false) { return new FakeKeyRange(key, undefined, open); }
  static upperBound(key: Key, open = false) { return new FakeKeyRange(undefined, key, false, open); }
  includes(key: Key): boolean {
    const low = this.lower === undefined ? 1 : compareKeys(key, this.lower);
    const high = this.upper === undefined ? -1 : compareKeys(key, this.upper);
    return (low > 0 || (low === 0 && !this.lowerOpen)) && (high < 0 || (high === 0 && !this.upperOpen));
  }
}

const matches = (query: unknown, key: Key) => query === undefined || query === null || (query instanceof FakeKeyRange ? query.includes(key) : compareKeys(query as Key, key) === 0);
const at = (value: unknown, path: string) => (value as Record<string, Key>)[path];
const later = (run: () => void) => void setImmediate(run);

class FakeRequest {
  result: unknown;
  error: Error | null = null;
  transaction: FakeTransaction | null = null;
  onsuccess: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onblocked: (() => void) | null = null;
  onupgradeneeded: (() => void) | null = null;
}

class FakeTransaction {
  error: Error | null = null;
  oncomplete: (() => void) | null = null;
  onabort: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private readonly waiting: { request: FakeRequest; run: () => unknown }[] = [];
  private readonly before = new Map<string, Store["rows"]>();
  private started = false;
  private over = false;
  constructor(private readonly db: FakeDatabase, private readonly names: readonly string[], readonly mode: string) {
    for (const name of names) if (!db.data.has(name)) throw new Error(`No object store ${name}`);
  }
  start(): void {
    this.started = true;
    for (const name of this.names) this.before.set(name, new Map(this.db.data.get(name)!.rows));
    later(() => this.step());
  }
  ask(run: () => unknown): FakeRequest {
    if (this.over) throw new Error("TransactionInactiveError");
    const request = new FakeRequest();
    request.transaction = this;
    this.waiting.push({ request, run });
    return request;
  }
  private step(): void {
    if (this.over) return;
    const next = this.waiting.shift();
    if (!next) {
      this.over = true;
      this.oncomplete?.();
      this.db.next();
      return;
    }
    try {
      next.request.result = next.run();
    } catch (error) {
      next.request.error = error as Error;
      this.error = error as Error;
      next.request.onerror?.();
      this.abort();
      return;
    }
    next.request.onsuccess?.();
    // The next step comes after every promise that was waiting on this request.
    later(() => this.step());
  }
  abort(): void {
    if (this.over) throw new Error("InvalidStateError");
    this.over = true;
    if (this.started) for (const [name, rows] of this.before) this.db.data.get(name)!.rows = rows;
    later(() => { this.onabort?.(); this.db.next(); });
  }
  objectStore(name: string) {
    if (!this.names.includes(name)) throw new Error(`${name} is not in this transaction`);
    const store = () => this.db.data.get(name)!;
    const write = () => { if (this.mode !== "readwrite") throw new Error("ReadOnlyError"); };
    const rows = (query?: unknown) => [...store().rows.values()].filter((row) => matches(query, row.key)).sort((a, b) => compareKeys(a.key, b.key));
    const keyOf = (value: unknown): Key => { const path = store().keyPath; return Array.isArray(path) ? path.map((p) => at(value, p)!) : at(value, path)!; };
    const put = (value: unknown, fresh: boolean) => {
      write();
      const copy = structuredClone(value), key = keyOf(copy);
      return this.ask(() => {
        if (fresh && store().rows.has(JSON.stringify(key))) throw new Error("ConstraintError");
        store().rows.set(JSON.stringify(key), { key, value: copy });
        return key;
      });
    };
    return {
      get: (query: unknown) => this.ask(() => structuredClone(rows(query)[0]?.value)),
      getKey: (query: unknown) => this.ask(() => rows(query)[0]?.key),
      getAll: (query?: unknown) => this.ask(() => rows(query).map((row) => structuredClone(row.value))),
      getAllKeys: (query?: unknown) => this.ask(() => rows(query).map((row) => row.key)),
      put: (value: unknown) => put(value, false),
      add: (value: unknown) => put(value, true),
      delete: (query: unknown) => { write(); return this.ask(() => { for (const row of rows(query)) store().rows.delete(JSON.stringify(row.key)); }); },
      index: (indexName: string) => {
        const path = store().indexes.get(indexName);
        if (!path) throw new Error(`No index ${indexName}`);
        const found = (query: unknown) => rows().filter((row) => at(row.value, path) !== undefined && matches(query, at(row.value, path)!));
        return {
          getAll: (query: unknown) => this.ask(() => found(query).map((row) => structuredClone(row.value))),
          getAllKeys: (query: unknown) => this.ask(() => found(query).map((row) => row.key)),
        };
      },
    };
  }
}

class FakeDatabase {
  readonly data: Data = new Map();
  private readonly queue: FakeTransaction[] = [];
  private running: FakeTransaction | null = null;
  transaction(names: string | string[], mode = "readonly"): FakeTransaction {
    const tx = new FakeTransaction(this, typeof names === "string" ? [names] : [...names], mode);
    this.queue.push(tx);
    later(() => { if (!this.running) this.next(); });
    return tx;
  }
  next(): void {
    this.running = this.queue.shift() ?? null;
    this.running?.start();
  }
  createObjectStore(name: string, options: { keyPath: string | string[] }) {
    const store: Store = { keyPath: options.keyPath, indexes: new Map(), rows: new Map() };
    this.data.set(name, store);
    return { createIndex: (index: string, path: string) => { store.indexes.set(index, path); } };
  }
  close(): void { /* one database object serves every connection */ }
}

/** Puts a new, empty IndexedDB in place of the browser's. `dump` is every stored row as text, by store and key. */
export function installFakeIndexedDb(): { dump(): Record<string, string>; exists(name: string): boolean } {
  const databases = new Map<string, FakeDatabase>();
  Object.assign(globalThis, {
    IDBKeyRange: FakeKeyRange,
    indexedDB: {
      open(name: string) {
        const request = new FakeRequest();
        later(() => {
          let db = databases.get(name);
          if (!db) {
            db = new FakeDatabase();
            let aborted = false;
            request.result = db;
            request.transaction = { abort: () => { aborted = true; } } as unknown as FakeTransaction;
            request.onupgradeneeded?.();
            if (aborted) {
              request.error = new Error("AbortError");
              request.onerror?.();
              return;
            }
            databases.set(name, db);
          }
          request.result = db;
          request.onsuccess?.();
        });
        return request;
      },
    },
  });
  return {
    exists: (name) => databases.has(name),
    dump: () => Object.fromEntries([...databases].flatMap(([name, db]) => [...db.data].flatMap(([store, { rows }]) =>
      [...rows].map(([key, row]) => [`${name}/${store}/${key}`, JSON.stringify(row.value)])))),
  };
}
