/**
 * Stage 11A, save safety (docs/pavilion/step11/STAGE11A_SAVE_SAFETY.md): the LC_SAVE_BUNDLE_V1 contract, a back up and
 * restore round trip, refusal of damaged, tampered and wrong-version files, and the restore of one save at a time.
 * The database is the in-memory backend with IndexedDB's key order; the browser spec tests/ui/save-safety.spec.ts runs
 * the same code against the real IndexedDB.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { SaveBundleManifestV1Schema, SaveBundleRowV1Schema, SAVE_BUNDLE_MAGIC } from "@lcxxvi/contracts/save-bundle";
import {
  createSaveBundle,
  decodeBundleValue,
  encodeBundleValue,
  isBundledLocalStorageKey,
  MemoryBundleBackend,
  removeStagedRestores,
  RESTORE_STAGING_PREFIX,
  SaveBundleError,
  SaveBundleReader,
  settingOwner,
  type BundleLocalStore,
} from "@lcxxvi/persistence/save-bundle";

const ajv = new Ajv2020.default({ strict: true, allErrors: true });
addFormats.default(ajv);
const schema = (name: string) => ajv.compile(JSON.parse(readFileSync(`packages/contracts/schemas/${name}.json`, "utf8")));
const CREATED = "2026-12-18T05:00:00.000Z";

class MemoryLocal implements BundleLocalStore {
  constructor(readonly map = new Map<string, string>()) {}
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

/** Two saves, a stand-alone tournament run, packs, settings (one a lease) and an awkward value. */
function seeded(): MemoryBundleBackend {
  const db = new MemoryBundleBackend();
  for (const saveId of ["save-a", "save-b"]) {
    db.seed("games", { saveId, title: `Career ${saveId}`, kind: "MANUAL", recordType: "PERSISTENT_WORLD", updatedAt: "2026-12-17T10:00:00.000Z", revision: 3 });
    for (const generation of [0, 1]) db.seed("snapshots", { saveId, generation, session: { phase: "LIVE", score: [120, 4] } });
    for (let sequence = 1; sequence <= 70; sequence += 1) db.seed("events", { saveId, sequence, type: "BALL", runs: sequence % 7 });
    db.seed("commands", { saveId, commandId: "c1", requestCanonical: "{}", responseJson: "{}", committedRevision: 1 });
    db.seed("projections", { saveId, scope: "CAREER_MATCH_EVENTS_GZIP_V1", key: "fixture-1", payload: "H4sIAAAA" });
    db.seed("settings", { key: `directives:${saveId}`, value: { journal: [1, 2, 3] } });
    db.seed("settings", { key: `delegation-checkpoint:${saveId}:2`, value: { generation: 2 } });
    db.seed("settings", { key: `lease:${saveId}`, value: { ownerId: "this-browser", expiresAt: 1 } });
  }
  db.seed("projections", { saveId: "lcxxvi-tournaments", scope: "TOURNAMENT_RUNS_V1", key: "run-1", value: { name: "Spring Cup" } });
  db.seed("projections", { saveId: "lcxxvi-scenarios", scope: "SCENARIO_RECORDS_V1", key: "ledger", value: { records: [] } });
  db.seed("worldPacks", { hash: "a".repeat(64), bytes: new Uint8Array([1, 2, 3]) });
  db.seed("settings", { key: "activeSeasonSaveId", value: "save-a" });
  db.seed("settings", {
    key: "awkward",
    value: { missing: undefined, negativeZero: -0, notANumber: NaN, big: 12345678901234567890n, map: new Map([["k", 1]]), set: new Set(["x"]), $dollar: { $bytes: "not a tag" }, buffer: new Float64Array([1.5, -2]).buffer },
  });
  return db;
}
const localEntries: [string, string][] = [["lcxxvi-career-scale", "115"], ["lcxxvi-tournament-team:run-1", "team-3"]];

async function backup(db: MemoryBundleBackend | null, entries = localEntries) {
  return createSaveBundle(db, { createdAt: CREATED, origin: "http://127.0.0.1:4180", localStorageEntries: entries });
}
async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof SaveBundleError) return error.code;
    throw error;
  }
  return "NO_ERROR";
}
/** Every row except writer leases, as tagged JSON in key order, for comparing two databases. */
function dump(db: MemoryBundleBackend) {
  const out: Record<string, string[]> = {};
  for (const [store, rows] of [...db.stores.entries()].sort(([a], [b]) => (a < b ? -1 : 1)))
    out[store] = rows.filter((row) => !(typeof row.key === "string" && row.key.startsWith("lease:"))).map((row) => JSON.stringify(encodeBundleValue(row.value)));
  for (const store of Object.keys(out)) if (out[store]!.length === 0) delete out[store];
  return out;
}
async function bytesOf(blob: Blob) {
  return new Uint8Array(await blob.arrayBuffer());
}
function splitHeader(bytes: Uint8Array<ArrayBuffer>) {
  const first = bytes.indexOf(0x0a),
    second = bytes.indexOf(0x0a, first + 1);
  return { manifest: JSON.parse(new TextDecoder().decode(bytes.subarray(first + 1, second))), bodyStart: second + 1 };
}
function withManifest(bytes: Uint8Array<ArrayBuffer>, manifest: unknown, body: Uint8Array<ArrayBuffer> = bytes.subarray(splitHeader(bytes).bodyStart)) {
  return new Blob([new TextEncoder().encode(`${SAVE_BUNDLE_MAGIC}\n${JSON.stringify(manifest)}\n`), body]);
}

describe("LC_SAVE_BUNDLE_V1 contract", () => {
  it("the generated schemas compile with strict AJV 2020-12 and accept what the backup writes", async () => {
    const { manifest, blob } = await backup(seeded());
    expect(SaveBundleManifestV1Schema.parse(manifest)).toEqual(manifest);
    const validate = schema("SaveBundleManifestV1Schema");
    expect(validate(JSON.parse(JSON.stringify(manifest))), JSON.stringify(validate.errors)).toBe(true);
    expect(splitHeader(await bytesOf(blob)).manifest).toEqual(JSON.parse(JSON.stringify(manifest)));
    const row = schema("SaveBundleRowV1Schema");
    for (const sample of [{ store: "games", value: { saveId: "x" } }, { store: "localStorage", key: "lcxxvi-career-scale", value: "100" }]) {
      expect(row(sample)).toBe(true);
      expect(SaveBundleRowV1Schema.safeParse(sample).success).toBe(true);
    }
    for (const bad of [{ store: "cookies", value: 1 }, { store: "localStorage", key: "k", value: 3 }, { store: "games", value: 1, extra: true }]) {
      expect(row(bad)).toBe(false);
      expect(SaveBundleRowV1Schema.safeParse(bad).success).toBe(false);
    }
    const wrong = { ...JSON.parse(JSON.stringify(manifest)), bundleVersion: "LC_SAVE_BUNDLE_V2" };
    expect(validate(wrong)).toBe(false);
    expect(SaveBundleManifestV1Schema.safeParse(wrong).success).toBe(false);
  });

  it("groups rows into saves, records, packs and settings, and never copies a writer lease", async () => {
    const { manifest } = await backup(seeded());
    expect(manifest.units.map((unit) => [unit.kind, unit.label, unit.rowCount])).toEqual([
      ["PACKS", "World, model and rule packs", 1],
      ["SAVE", "Career save-a", 1 + 2 + 70 + 1 + 1 + 2],
      ["SAVE", "Career save-b", 1 + 2 + 70 + 1 + 1 + 2],
      ["RECORD", "Scenario records", 1],
      ["RECORD", "Tournament: Spring Cup", 1],
      ["SETTINGS", "Game settings", 2 + 2],
    ]);
    expect(manifest.origin).toBe("http://127.0.0.1:4180");
    expect(settingOwner("delegation-checkpoint:save-a:2", (id) => id === "save-a")).toBe("save-a");
    expect(settingOwner("managed-binding:game-1", (id) => id === "save-a")).toBeNull();
    expect(isBundledLocalStorageKey("lcxxvi-career-scale")).toBe(true);
    for (const key of ["lcxxvi-writer-owner", "lcxxvi-reset-pending", "other-site-key"]) expect(isBundledLocalStorageKey(key)).toBe(false);
    expect(await code(backup(null, []))).toBe("NOTHING_TO_BACK_UP");
  });
});

describe("round trip", () => {
  it("tagged values come back exactly", () => {
    const value = { a: undefined, b: -0, c: NaN, d: Infinity, e: 2n ** 70n, g: new Map([[1, new Set([2])]]), h: new Uint16Array([1, 65535]), $i: { $undefined: true }, j: [null, "s", 1.25] };
    const back = decodeBundleValue(JSON.parse(JSON.stringify(encodeBundleValue(value)))) as typeof value;
    expect(back).toStrictEqual(value);
    expect(Object.is(back.b, -0)).toBe(true);
    expect("a" in back).toBe(true);
    expect(() => encodeBundleValue(new Blob([]))).toThrow(SaveBundleError);
    expect(() => encodeBundleValue({ when: new Date(0) })).toThrow(SaveBundleError);
    expect(() => decodeBundleValue({ $date: "2026-01-01T00:00:00.000Z" })).toThrow(SaveBundleError);
    expect(() => decodeBundleValue({ $bigint: "12", extra: 1 })).toThrow(SaveBundleError);
  });

  it("restoring every unit into an empty browser gives back every row but the leases", async () => {
    const source = seeded();
    const { blob, manifest } = await backup(source);
    const reader = await SaveBundleReader.open(blob);
    const target = new MemoryBundleBackend();
    const local = new MemoryLocal();
    for (const unit of manifest.units) {
      expect(await reader.status(target, local, unit.unitId)).toBe("NEW");
      expect((await reader.restore(target, local, unit.unitId)).outcome).toBe("RESTORED");
    }
    expect(dump(target)).toEqual(dump(source));
    expect([...local.map.entries()]).toEqual(localEntries);
    const awkward = (await target.get("settings", "awkward")) as { value: Record<string, unknown> };
    expect(awkward.value).toStrictEqual(((await source.get("settings", "awkward")) as { value: Record<string, unknown> }).value);
    // A second restore finds everything already here, and a backup of the restored browser is the same file.
    for (const unit of manifest.units) expect(await reader.status(target, local, unit.unitId)).toBe("ALREADY_HERE");
    const again = await createSaveBundle(target, { createdAt: CREATED, origin: "http://127.0.0.1:4180", localStorageEntries: [...local.map.entries()] });
    expect(await bytesOf(again.blob)).toEqual(await bytesOf(blob));
  });
});

describe("refusals", () => {
  it("refuses a file that is not a bundle, a newer version and a damaged manifest", async () => {
    const { blob, manifest } = await backup(seeded());
    const bytes = await bytesOf(blob);
    expect(await code(SaveBundleReader.open(new Blob(["PK\u0003\u0004 not a bundle"])))).toBe("BUNDLE_NOT_RECOGNISED");
    expect(await code(SaveBundleReader.open(withManifest(bytes, { ...manifest, bundleVersion: "LC_SAVE_BUNDLE_V2" })))).toBe("BUNDLE_VERSION_UNSUPPORTED");
    expect(await code(SaveBundleReader.open(withManifest(bytes, { ...manifest, rowEncoding: "LC_SAVE_BUNDLE_ROW_V9" })))).toBe("BUNDLE_MANIFEST_INVALID");
    expect(await code(SaveBundleReader.open(withManifest(bytes, { ...manifest, database: { name: "another-game", version: 1 } })))).toBe("BUNDLE_MANIFEST_INVALID");
    const swapped = [...manifest.units];
    [swapped[1], swapped[2]] = [swapped[2]!, swapped[1]!];
    expect(await code(SaveBundleReader.open(withManifest(bytes, { ...manifest, units: swapped })))).toBe("BUNDLE_MANIFEST_INVALID");
    expect(await code(SaveBundleReader.open(new Blob([bytes, new Uint8Array([0])])))).toBe("BUNDLE_SIZE_MISMATCH");
    expect(await code(SaveBundleReader.open(new Blob([bytes.subarray(0, bytes.length - 1)])))).toBe("BUNDLE_SIZE_MISMATCH");
  });

  it("refuses a unit whose bytes were changed, before writing anything", async () => {
    const { blob, manifest } = await backup(seeded());
    const bytes = (await bytesOf(blob)).slice();
    const { bodyStart } = splitHeader(bytes);
    const save = manifest.units.find((unit) => unit.label === "Career save-b")!;
    const at = bodyStart + save.offset + Math.floor(save.byteLength / 2);
    bytes[at] = bytes[at]! ^ 0xff;
    const reader = await SaveBundleReader.open(new Blob([bytes]));
    const target = new MemoryBundleBackend();
    expect(await code(reader.restore(target, null, save.unitId))).toBe("BUNDLE_UNIT_DAMAGED");
    expect(target.writes).toEqual([]);
    // The other saves in the file are still restored.
    const other = manifest.units.find((unit) => unit.label === "Career save-a")!;
    expect((await reader.restore(target, null, other.unitId)).outcome).toBe("RESTORED");
  });

  it("refuses rows that belong to another save even when every hash was recomputed", async () => {
    // A hand-made file: the unit for save-a carries a row of save-b, with matching hashes and counts.
    const evil = new MemoryBundleBackend();
    evil.seed("games", { saveId: "save-a", title: "A" });
    evil.seed("snapshots", { saveId: "save-a", generation: 0, session: {} });
    const { blob, manifest } = await backup(evil, []);
    const unit = manifest.units[0]!;
    const lines = [
      JSON.stringify({ store: "games", value: { saveId: "save-a", title: "A" } }),
      JSON.stringify({ store: "snapshots", value: { saveId: "save-b", generation: 0, session: {} } }),
    ].join("\n") + "\n";
    const content = new TextEncoder().encode(lines);
    const gzip = new Uint8Array(await new Response(new Blob([content]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    const hex = async (data: Uint8Array<ArrayBuffer>) => Buffer.from(await crypto.subtle.digest("SHA-256", data)).toString("hex");
    const forged = { ...manifest, units: [{ ...unit, rowCount: 2, byteLength: gzip.byteLength, sha256: await hex(gzip), contentSha256: await hex(content), contentBytes: content.byteLength }] };
    const reader = await SaveBundleReader.open(withManifest(await bytesOf(blob), forged, gzip));
    const target = new MemoryBundleBackend();
    target.seed("snapshots", { saveId: "save-b", generation: 0, session: { mine: true } });
    expect(await code(reader.restore(target, null, unit.unitId))).toBe("BUNDLE_ROW_OUTSIDE_UNIT");
    expect(await target.get("games", "save-a")).toBeUndefined();
    expect(await target.get("snapshots", ["save-b", 0])).toEqual({ saveId: "save-b", generation: 0, session: { mine: true } });
    expect(await target.hasOwnerRows("snapshots", "save-a")).toBe(false);
  });
});

describe("restore one save at a time", () => {
  it("writes only the chosen save, in small transactions, with its game record last", async () => {
    const { blob, manifest } = await backup(seeded());
    const reader = await SaveBundleReader.open(blob);
    const target = new MemoryBundleBackend();
    const save = manifest.units.find((unit) => unit.label === "Career save-b")!;
    expect(await reader.restore(target, null, save.unitId)).toEqual({ outcome: "RESTORED", rows: save.rowCount });
    const written = target.writes.flat();
    const packs = written.filter((write) => write.store === "worldPacks");
    expect(packs).toHaveLength(1);
    // Everything else went to staging (never the games store), then one swap wrote the game record.
    const saveWrites = written.filter((write) => write.store !== "worldPacks");
    expect(saveWrites.every((write) => "put" in write && write.store !== "games" && JSON.stringify(write.put).includes(`${RESTORE_STAGING_PREFIX}`) && JSON.stringify(write.put).includes("save-b"))).toBe(true);
    expect(target.commits).toEqual([{ saveId: "save-b", game: expect.objectContaining({ saveId: "save-b" }) }]);
    expect(JSON.stringify([...target.stores.values()])).not.toContain(RESTORE_STAGING_PREFIX);
    expect(Math.max(...target.writes.map((batch) => batch.length))).toBeLessThanOrEqual(256);
    expect(await target.get("games", "save-a")).toBeUndefined();
    expect(await target.get("settings", "lease:save-b")).toBeUndefined();
  });

  it("reads only the manifest and the chosen unit's bytes from the file", async () => {
    const { blob, manifest } = await backup(seeded());
    const reads: [number, number][] = [];
    const watch = (inner: Blob, base = 0): Blob =>
      new Proxy(inner, {
        get(target, property) {
          if (property === "slice")
            return (start = 0, end = target.size) => {
              reads.push([base + start, base + end]);
              return watch(target.slice(start, end), base + start);
            };
          const value = Reflect.get(target, property, target);
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
    const { bodyStart } = splitHeader(await bytesOf(blob));
    const reader = await SaveBundleReader.open(watch(blob));
    reads.length = 0;
    const save = manifest.units.find((unit) => unit.label === "Career save-a")!;
    const packs = manifest.units.find((unit) => unit.kind === "PACKS")!;
    await reader.restore(new MemoryBundleBackend(), null, save.unitId);
    const allowed = [save, packs].map((unit) => [bodyStart + unit.offset, bodyStart + unit.offset + unit.byteLength]);
    expect(reads.length).toBeGreaterThan(0);
    for (const [start, end] of reads) expect(allowed.some(([a, b]) => start >= a! && end <= b!), `${start}-${end}`).toBe(true);
  });

  it("never overwrites a different save silently: a conflict writes nothing until the player chooses Replace", async () => {
    const { blob, manifest } = await backup(seeded());
    const reader = await SaveBundleReader.open(blob);
    const target = new MemoryBundleBackend();
    target.seed("games", { saveId: "save-a", title: "My newer save-a", updatedAt: "2026-12-18T00:00:00.000Z" });
    target.seed("events", { saveId: "save-a", sequence: 999, type: "MINE" });
    target.seed("settings", { key: "lease:save-a", value: { ownerId: "here" } });
    const save = manifest.units.find((unit) => unit.label === "Career save-a")!;
    expect(await reader.status(target, null, save.unitId)).toBe("DIFFERENT");
    expect(await reader.restore(target, null, save.unitId)).toEqual({ outcome: "CONFLICT" });
    expect(target.writes).toEqual([]);
    expect(await target.get("games", "save-a")).toMatchObject({ title: "My newer save-a" });
    expect((await reader.restore(target, null, save.unitId, { replace: true })).outcome).toBe("RESTORED");
    expect(await target.get("games", "save-a")).toMatchObject({ title: "Career save-a" });
    expect(await target.get("events", ["save-a", 999])).toBeUndefined();
    expect(await target.get("settings", "lease:save-a")).toBeUndefined();
    expect(await reader.status(target, null, save.unitId)).toBe("ALREADY_HERE");
    // Settings: a different value here is a conflict too; missing ones are simply added.
    const settings = manifest.units.find((unit) => unit.kind === "SETTINGS")!;
    const local = new MemoryLocal(new Map([["lcxxvi-career-scale", "90"]]));
    expect(await reader.restore(target, local, settings.unitId)).toEqual({ outcome: "CONFLICT" });
    expect(local.getItem("lcxxvi-career-scale")).toBe("90");
    expect((await reader.restore(target, local, settings.unitId, { replace: true })).outcome).toBe("RESTORED");
    expect(local.getItem("lcxxvi-career-scale")).toBe("115");
  });

  it("leaves nothing behind when a new save's rows turn out to be damaged", async () => {
    const source = new MemoryBundleBackend();
    source.seed("games", { saveId: "s", title: "S" });
    for (let sequence = 0; sequence < 600; sequence += 1) source.seed("events", { saveId: "s", sequence });
    const { blob, manifest } = await backup(source, []);
    const unit = manifest.units[0]!;
    // Recompute the stored-bytes hash only, so the damage shows at the content check after rows were written.
    const lines: string[] = [];
    for await (const row of (await source.page("games", "s", null, 1)).concat(await source.page("events", "s", null, 1000))) lines.push(JSON.stringify({ store: "saveId" in (row.value as object) && "sequence" in (row.value as object) ? "events" : "games", value: row.value }));
    lines.push(JSON.stringify({ store: "events", value: { saveId: "s", sequence: 9999 } }));
    const content = new TextEncoder().encode(lines.join("\n") + "\n");
    const gzip = new Uint8Array(await new Response(new Blob([content]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    const hex = async (data: Uint8Array<ArrayBuffer>) => Buffer.from(await crypto.subtle.digest("SHA-256", data)).toString("hex");
    const forged = { ...manifest, units: [{ ...unit, rowCount: lines.length, byteLength: gzip.byteLength, sha256: await hex(gzip), contentBytes: content.byteLength }] };
    const reader = await SaveBundleReader.open(withManifest(await bytesOf(blob), forged, gzip));
    const target = new MemoryBundleBackend();
    expect(await code(reader.restore(target, null, unit.unitId))).toBe("BUNDLE_UNIT_DAMAGED");
    expect(target.writes.length).toBeGreaterThan(1);
    expect(await target.get("games", "s")).toBeUndefined();
    expect(await target.hasOwnerRows("events", "s")).toBe(false);
    expect(JSON.stringify([...target.stores.values()])).not.toContain(RESTORE_STAGING_PREFIX);
  });
});

describe("safer replace (owner answer of 18 December 2026)", () => {
  /** A long save-a: 600 events, so staging takes three write transactions. */
  function longSource() {
    const db = new MemoryBundleBackend();
    db.seed("games", { saveId: "save-a", title: "From the backup", updatedAt: "2026-12-17T10:00:00.000Z" });
    for (let sequence = 0; sequence < 600; sequence += 1) db.seed("events", { saveId: "save-a", sequence, runs: sequence % 6 });
    db.seed("settings", { key: "directives:save-a", value: { journal: ["backup"] } });
    return db;
  }
  /** This browser's own, different save-a, with a lease. */
  function olderHere() {
    const db = new MemoryBundleBackend();
    db.seed("games", { saveId: "save-a", title: "Mine", updatedAt: "2026-12-18T09:00:00.000Z" });
    for (let sequence = 0; sequence < 300; sequence += 1) db.seed("events", { saveId: "save-a", sequence, runs: 4 });
    db.seed("settings", { key: "directives:save-a", value: { journal: ["mine"] } });
    db.seed("settings", { key: "lease:save-a", value: { ownerId: "here" } });
    db.seed("games", { saveId: "save-z", title: "Untouched" });
    return db;
  }
  const exact = (db: MemoryBundleBackend) => JSON.stringify([...db.stores.entries()].filter(([, rows]) => rows.length > 0).sort(([a], [b]) => (a < b ? -1 : 1)).map(([store, rows]) => [store, rows.map((row) => encodeBundleValue(row.value))]));
  const saveRows = (db: MemoryBundleBackend, saveId: string) =>
    [...db.stores.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).flatMap(([store, rows]) =>
      rows.filter((row) => (Array.isArray(row.key) ? row.key[0] === saveId : row.key === saveId || (typeof row.key === "string" && row.key.endsWith(`:${saveId}`)))).map((row) => `${store} ${JSON.stringify(encodeBundleValue(row.value))}`));

  async function failure(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      return error instanceof SaveBundleError ? error.code : String((error as Error).message);
    }
    return "NO_ERROR";
  }

  it("a failure while staging leaves the save here byte-identical", async () => {
    const { blob, manifest } = await backup(longSource(), []);
    const unit = manifest.units.find((item) => item.kind === "SAVE")!;
    const target = olderHere();
    const before = exact(target);
    target.failWritesAfter = 1;
    expect(await failure((await SaveBundleReader.open(blob)).restore(target, null, unit.unitId, { replace: true }))).toBe("TEST_WRITE_FAILED");
    target.failWritesAfter = null;
    expect(target.writes).toHaveLength(1);
    expect(target.commits).toEqual([]);
    expect(exact(target)).toBe(before);
  });

  it("a failed swap is rolled back whole, and staged rows left by a closed tab are removed on the next open", async () => {
    const { blob, manifest } = await backup(longSource(), []);
    const unit = manifest.units.find((item) => item.kind === "SAVE")!;
    // A tab closed during the swap: IndexedDB aborts the transaction, and nothing removes the staged rows.
    class ClosedTab extends MemoryBundleBackend {
      closed = false;
      override async deleteOwner(store: Parameters<MemoryBundleBackend["deleteOwner"]>[0], owner: string) {
        if (this.closed && owner.startsWith(RESTORE_STAGING_PREFIX)) throw new Error("TAB_CLOSED");
        return super.deleteOwner(store, owner);
      }
    }
    const target = new ClosedTab();
    for (const [store, rows] of olderHere().stores) for (const row of rows) target.seed(store, row.value);
    const before = exact(target);
    target.failNextCommit = true;
    target.closed = true;
    expect(await failure((await SaveBundleReader.open(blob)).restore(target, null, unit.unitId, { replace: true }))).toBe("TEST_COMMIT_ABORTED");
    target.closed = false;
    // The save here is as it was; only staged rows are extra, and the game and the backup never see them.
    expect(JSON.stringify([...target.stores.values()])).toContain(RESTORE_STAGING_PREFIX);
    expect(saveRows(target, "save-a")).toEqual(saveRows(olderHere(), "save-a"));
    expect((await backup(target, [])).manifest.units.map((item) => item.label)).toEqual(["Mine", "Untouched"]);
    // Opening a backup file in Settings removes them (removeStagedRestores), leaving the database exactly as before.
    await removeStagedRestores(target);
    expect(exact(target)).toBe(before);
    // And the replace can simply be tried again.
    expect((await (await SaveBundleReader.open(blob)).restore(target, null, unit.unitId, { replace: true })).outcome).toBe("RESTORED");
    expect(await target.get("games", "save-a")).toMatchObject({ title: "From the backup" });
  });

  it("a successful replace gives exactly what a fresh restore gives, and touches no other save", async () => {
    const { blob, manifest } = await backup(longSource(), []);
    const unit = manifest.units.find((item) => item.kind === "SAVE")!;
    const replaced = olderHere();
    expect((await (await SaveBundleReader.open(blob)).restore(replaced, null, unit.unitId, { replace: true })).outcome).toBe("RESTORED");
    const fresh = new MemoryBundleBackend();
    expect((await (await SaveBundleReader.open(blob)).restore(fresh, null, unit.unitId)).outcome).toBe("RESTORED");
    expect(saveRows(replaced, "save-a")).toEqual(saveRows(fresh, "save-a"));
    expect(saveRows(replaced, "save-a")).toEqual(saveRows(longSource(), "save-a"));
    expect(await replaced.get("settings", "lease:save-a")).toBeUndefined();
    expect(await replaced.get("games", "save-z")).toEqual({ saveId: "save-z", title: "Untouched" });
    expect(JSON.stringify([...replaced.stores.values()])).not.toContain(RESTORE_STAGING_PREFIX);
  });
});
