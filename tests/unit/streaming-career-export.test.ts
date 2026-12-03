/**
 * Streaming career export and import (owner decision of 3 December 2026; docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md).
 *
 * Export appends one archive at a time to a gzip stream and import validates one archive at a time, keeping only its
 * stored form. These tests hold the format to the in-memory writers and readers that main used (still in the package):
 * the same bytes (SHA-256) for the same career, the same refusals, the ADR 042 ceiling at its boundary, old fixtures, and
 * a cancelled or failed export or import that leaves the loaded career as it was.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const ceiling = vi.hoisted(() => ({ bytes: 128_000_000 }));
vi.mock("@lcxxvi/contracts", async (importOriginal) => {
  const original = await importOriginal<Record<string, unknown>>();
  const mocked: Record<string, unknown> = { ...original };
  Object.defineProperty(mocked, "MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES", {
    enumerable: true,
    get: () => ceiling.bytes,
  });
  return mocked;
});

import {
  canonicalJson,
  PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION,
  PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION,
  PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION,
  PERSISTENT_WORLD_STATE_V7_VERSION,
} from "@lcxxvi/contracts";
import {
  CAREER_MATCH_EVENTS_GZIP_SCOPE,
  CAREER_MATCH_EVENTS_SCOPE,
  compareMatchEventArchiveExportOrder,
  createGzipCollector,
  createIncrementalSha256,
  createPersistentWorldPortableArchiveStreamed,
  createPersistentWorldPortableArchiveV6,
  createPersistentWorldPortableArchiveV7,
  createPersistentWorldPortableArchiveV8,
  gunzipBase64ToText,
  gunzipBytes,
  gzipBytes,
  peekPortableArchiveVersion,
  PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED,
  readPersistentWorldPortableArchivePrepared,
  readPersistentWorldPortableArchiveV6,
  readPersistentWorldPortableArchiveV7,
  readPersistentWorldPortableArchiveV8,
  seasonSha256Text,
  sha256Bytes,
  storedCareerMatchEventArchivePayload,
  streamStoredMatchEventArchiveRows,
  validatePersistentWorldMatchEventArchiveSet,
  type AnyCareerMatchEventArchive,
  type AnyPersistentWorldState,
  type PersistentWorldGzipArchiveVersion,
  type StoredMatchEventArchiveRow,
} from "@lcxxvi/persistence";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

const EXPORTED_AT = "2026-12-03T00:00:00.000Z";
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

function service(owner: string, options: { stream?: boolean; prepared?: boolean } = {}) {
  const seasonRepo = new InMemorySeasonRepo();
  const repo = new InMemoryPersistentWorldRepo(seasonRepo);
  repo.streamExports = options.stream ?? false;
  repo.acceptsPreparedMatchEventArchives = options.prepared ?? false;
  return { svc: new CareerApplicationService(owner, seasonRepo, undefined, repo), repo };
}

async function* yieldAll<T>(items: readonly T[]): AsyncGenerator<T> {
  for (const item of items) yield item;
}

/** The career's export inputs, as the service gathers them. */
async function exportInputs(source: ReturnType<typeof service>) {
  const saveId = source.svc.getSaveId()!;
  const loaded = (await source.repo.load(saveId))!;
  const { archives } = await source.repo.loadMatchEventArchives(saveId);
  const sorted = [...archives].sort(compareMatchEventArchiveExportOrder);
  const packs = [...(await source.repo.loadLifecycleRosterPacks(saveId)).values()];
  return { loaded, archives, sorted, packs };
}

afterEach(() => {
  vi.useRealTimers();
  ceiling.bytes = 128_000_000;
});

describe("the gzip stream", () => {
  it("one archive at a time gives the same bytes as gzip of the joined text, however the input is split", async () => {
    // About 2 MB of varied NDJSON-like text, so the deflate window and block boundaries are crossed many times.
    const lines: string[] = [];
    for (let i = 0; i < 20_000; i += 1) lines.push(JSON.stringify({ i, over: i % 120, text: `ball ${i * 7919 % 104729} ${"x".repeat(i % 97)}` }));
    const joined = new TextEncoder().encode(lines.join("\n") + "\n");
    const whole = await gzipBytes(joined);
    for (const split of [997, 4096, 65_536, 1_000_003]) {
      const gzip = createGzipCollector();
      for (let offset = 0; offset < joined.length; offset += split) await gzip.write(joined.slice(offset, offset + split));
      const { parts, byteLength } = await gzip.close();
      const streamed = new Uint8Array(byteLength);
      let at = 0;
      for (const part of parts) {
        streamed.set(part, at);
        at += part.byteLength;
      }
      expect(sha(streamed), `split ${split}`).toBe(sha(whole));
    }
    const hash = createIncrementalSha256();
    for (let offset = 0; offset < joined.length; offset += 65_521) hash.update(joined.subarray(offset, offset + 65_521));
    expect(hash.hex()).toBe(await sha256Bytes(joined));
  }, 120_000);

  it("the incremental SHA-256 equals WebCrypto's at every padding boundary and for large input", async () => {
    const data = new Uint8Array(300_000);
    for (let i = 0; i < data.length; i += 1) data[i] = (i * 2654435761) >>> 24;
    for (const length of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 1000, 300_000]) {
      const piece = data.subarray(0, length);
      for (const step of [1, 13, 64, 1000, 300_000]) {
        const hash = createIncrementalSha256();
        for (let offset = 0; offset < piece.length; offset += step) hash.update(piece.subarray(offset, offset + step));
        expect(hash.hex(), `length ${length} step ${step}`).toBe(await sha256Bytes(piece));
      }
    }
  });

  it("an abandoned stream rejects nothing unhandled and keeps nothing", async () => {
    const gzip = createGzipCollector();
    await gzip.write(new TextEncoder().encode("partial line"));
    await gzip.abort(new Error("cancelled"));
    await gzip.abort(new Error("twice"));
  });
});

describe("a career exported by the streaming writer", () => {
  let source: ReturnType<typeof service>;
  let inputs: Awaited<ReturnType<typeof exportInputs>>;

  beforeAll(async () => {
    source = service("streaming-export-source");
    await source.svc.boot();
    await source.svc.createCareer(careerWorld.teams[2]!.teamId, null, {
      seed: "streaming-export-seed",
      worldId: "world-streaming-export",
      careerId: "career-streaming-export",
      startDate: "2027-04-03",
      worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION,
    });
    await source.svc.simulateManagedFixture();
    await source.svc.simulateManagedFixture();
    inputs = await exportInputs(source);
  }, 300_000);

  it("has the same SHA-256 as main's in-memory writer for the same career", async () => {
    expect(inputs.archives.length).toBeGreaterThan(4);
    const { loaded, archives, sorted, packs } = inputs;
    const main = await createPersistentWorldPortableArchiveV8(loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, archives, packs.length ? packs : null);
    const streamed = await createPersistentWorldPortableArchiveStreamed(
      PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION,
      loaded.state,
      loaded.summary,
      EXPORTED_AT,
      loaded.worldCopy ?? null,
      yieldAll(sorted),
      packs.length ? packs : null,
    );
    expect(streamed.byteLength).toBe(main.byteLength);
    expect(sha(streamed)).toBe(sha(main));
  }, 120_000);

  it("the service's streaming export is byte-identical to its in-memory export", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(EXPORTED_AT));
    source.repo.streamExports = false;
    const inMemory = await source.svc.exportCareer();
    source.repo.streamExports = true;
    const before = source.repo.streamedExportCount;
    const streamed = await source.svc.exportCareer();
    source.repo.streamExports = false;
    expect(source.repo.streamedExportCount).toBe(before + 1);
    expect(sha(streamed)).toBe(sha(inMemory));
  }, 120_000);

  it("round-trips through the streaming import: same state, archives and re-export bytes", async () => {
    const { loaded, sorted, packs } = inputs;
    const bytes = await createPersistentWorldPortableArchiveStreamed(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, yieldAll(sorted), packs.length ? packs : null);
    const target = service("streaming-import-target", { stream: true, prepared: true });
    await target.svc.boot();
    await target.svc.importCareer(bytes);
    const imported = target.svc.getPersistentState()!;
    expect(imported.stateSha256).toBe(loaded.state.stateSha256);
    expect(canonicalJson(imported)).toBe(canonicalJson(loaded.state));
    const importedArchives = [...(await target.svc.loadCareerEventArchives())].sort(compareMatchEventArchiveExportOrder);
    expect(importedArchives.map((a) => canonicalJson(a))).toEqual(sorted.map((a) => canonicalJson(a)));
    const again = await exportInputs(target);
    const reExport = await createPersistentWorldPortableArchiveStreamed(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, again.loaded.state, { ...again.loaded.summary, saveId: loaded.summary.saveId, kind: loaded.summary.kind, title: loaded.summary.title, updatedAt: loaded.summary.updatedAt }, EXPORTED_AT, again.loaded.worldCopy ?? null, yieldAll(again.sorted), again.packs.length ? again.packs : null);
    expect(sha(reExport)).toBe(sha(bytes));
  }, 180_000);

  it("the streaming reader agrees with main's reader: same state, the same archives in stored form", async () => {
    const { loaded, archives, packs } = inputs;
    const bytes = await createPersistentWorldPortableArchiveV8(loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, archives, packs.length ? packs : null);
    const main = await readPersistentWorldPortableArchiveV8(bytes);
    const prepared = await readPersistentWorldPortableArchivePrepared(bytes, PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION);
    expect(canonicalJson(prepared.state)).toBe(canonicalJson(main.state));
    expect(canonicalJson(prepared.manifest)).toBe(canonicalJson(main.manifest));
    expect(prepared.seasonRosterPacks.map((p) => canonicalJson(p))).toEqual(main.seasonRosterPacks.map((p) => canonicalJson(p)));
    const items = prepared.preparedMatchEventArchives!.archives;
    expect(items.map((a) => a.fixtureId)).toEqual(main.matchEventArchives.map((a) => a.fixtureId));
    for (let i = 0; i < items.length; i += 1) {
      const canonical = canonicalJson(main.matchEventArchives[i]);
      expect(await gunzipBase64ToText(items[i]!.storedPayload, 1_000_000)).toBe(canonical);
      expect(items[i]!.storedPayload).toBe(await storedCareerMatchEventArchivePayload(main.matchEventArchives[i]!));
      expect(items[i]!.sha256).toBe(await seasonSha256Text(canonical));
    }
    const set = await validatePersistentWorldMatchEventArchiveSet(main.matchEventArchives, main.state);
    expect(prepared.preparedMatchEventArchives!.storedBytes).toBe(set.storedBytes);
    expect(prepared.preparedMatchEventArchives!.totalBytes).toBe(set.totalBytes);
  }, 120_000);

  it("refuses a damaged file with the same code as main's reader", async () => {
    const { loaded, archives, packs } = inputs;
    const good = await createPersistentWorldPortableArchiveV8(loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, archives, packs.length ? packs : null);
    const codeOf = (promise: Promise<unknown>) => promise.then(() => "ACCEPTED", (error: unknown) => (error instanceof Error ? error.message : String(error)));
    const ndjson = new TextEncoder().encode(archives.map((a) => canonicalJson(a)).join("\n") + "\n");
    const ndjsonSha = await sha256Bytes(ndjson);
    const otherSha = (ndjsonSha[0] === "0" ? "1" : "0") + ndjsonSha.slice(1);
    const gz = zipEntryData(good, "match-events.ndjson.gz");
    const corruptGz = Uint8Array.from(gz);
    const middle = Math.floor(gz.length / 2);
    corruptGz[middle] = corruptGz[middle]! ^ 0xff;
    const variants: Array<[string, Uint8Array]> = [
      ["manifest count", rewriteZipEntryText(good, "manifest.json", `"matchEventArchiveCount":${archives.length}`, `"matchEventArchiveCount":${archives.length + 1}`)],
      ["match-event hash", rewriteZipEntryText(good, "manifest.json", ndjsonSha, otherSha)],
      ["truncated", good.slice(0, good.length - 1000)],
      ["corrupt gzip", replaceZipEntry(good, "match-events.ndjson.gz", corruptGz)],
      ["gzip too short", replaceZipEntry(good, "match-events.ndjson.gz", gz.slice(0, gz.length - 64))],
    ];
    for (const [label, bytes] of variants) {
      const mainCode = await codeOf(readPersistentWorldPortableArchiveV8(bytes));
      const streamedCode = await codeOf(readPersistentWorldPortableArchivePrepared(bytes, PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION));
      expect(mainCode, label).not.toBe("ACCEPTED");
      expect(streamedCode, label).toBe(mainCode);
    }
  }, 120_000);

  it("refuses an archive stream out of export order instead of writing a different file", async () => {
    const { loaded, sorted, packs } = inputs;
    const reversed = [...sorted].reverse();
    await expect(
      createPersistentWorldPortableArchiveStreamed(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, yieldAll(reversed), packs.length ? packs : null),
    ).rejects.toThrow("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_ORDER_INVALID");
    await expect(
      createPersistentWorldPortableArchiveStreamed(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, yieldAll([sorted[0]!, sorted[0]!]), packs.length ? packs : null),
    ).rejects.toThrow("MATCH_EVENT_ARCHIVE_DUPLICATE_FIXTURE");
  }, 120_000);

  describe("the stored-byte ceiling (ADR 042) on the streaming paths", () => {
    it("at exactly the stored size export and import pass; one byte lower both refuse with the stable code", async () => {
      const { loaded, archives, sorted, packs } = inputs;
      const set = await validatePersistentWorldMatchEventArchiveSet(archives, loaded.state);
      expect(set.storedBytes).toBeLessThan(set.totalBytes);
      const exportAt = () =>
        createPersistentWorldPortableArchiveStreamed(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, yieldAll(sorted), packs.length ? packs : null);
      ceiling.bytes = set.storedBytes;
      const bytes = await exportAt();
      const prepared = await readPersistentWorldPortableArchivePrepared(bytes, PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION);
      expect(prepared.preparedMatchEventArchives!.storedBytes).toBe(set.storedBytes);
      const target = service("streaming-ceiling-import", { prepared: true });
      await target.svc.boot();
      await target.svc.importCareer(bytes);
      expect(target.svc.getPersistentState()!.stateSha256).toBe(loaded.state.stateSha256);

      ceiling.bytes = set.storedBytes - 1;
      await expect(exportAt()).rejects.toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
      await expect(readPersistentWorldPortableArchivePrepared(bytes, PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION)).rejects.toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
      const refused = service("streaming-ceiling-refused", { prepared: true });
      await refused.svc.boot();
      await expect(refused.svc.importCareer(bytes)).rejects.toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
      expect(await refused.repo.list()).toEqual([]);
    }, 240_000);
  });

  describe("stored rows streamed in export order (the IndexedDB export source)", () => {
    async function rowFor(archive: AnyCareerMatchEventArchive, scope: string): Promise<StoredMatchEventArchiveRow> {
      const canonical = canonicalJson(archive);
      return {
        saveId: "save",
        scope,
        key: archive.fixtureId,
        payload: scope === CAREER_MATCH_EVENTS_GZIP_SCOPE ? await storedCareerMatchEventArchivePayload(archive) : canonical,
        sha256: await seasonSha256Text(canonical),
      };
    }

    it("yields what the load would: every good archive once, in export order, damaged rows left out", async () => {
      const { loaded, sorted } = inputs;
      const state = loaded.state as AnyPersistentWorldState;
      const rows: StoredMatchEventArchiveRow[] = [];
      // An uncompressed duplicate of the first archive (read first, so it wins), then every archive compressed, shuffled.
      rows.push(await rowFor(sorted[0]!, CAREER_MATCH_EVENTS_SCOPE));
      for (const archive of [...sorted].reverse()) rows.push(await rowFor(archive, CAREER_MATCH_EVENTS_GZIP_SCOPE));
      // Damaged: a bad hash, a corrupt payload and an unknown fixture.
      const badHash = { ...(await rowFor(sorted[1]!, CAREER_MATCH_EVENTS_SCOPE)), sha256: "0".repeat(64) };
      rows.unshift(badHash);
      rows.push({ ...(await rowFor(sorted[2]!, CAREER_MATCH_EVENTS_GZIP_SCOPE)), payload: "bm90IGd6aXA=" });
      rows.push({ ...(await rowFor(sorted[3]!, CAREER_MATCH_EVENTS_SCOPE)), key: "fixture-that-does-not-exist" });
      const damaged: string[] = [];
      const out: AnyCareerMatchEventArchive[] = [];
      for await (const archive of streamStoredMatchEventArchiveRows(rows, state, (id) => damaged.push(id))) out.push(archive);
      expect(out.map((a) => canonicalJson(a))).toEqual(sorted.map((a) => canonicalJson(a)));
      expect(damaged.sort()).toEqual(
        [sorted[1]!.fixtureId, sorted[2]!.fixtureId, sorted[0]!.fixtureId, "fixture-that-does-not-exist"].sort(),
      );
    }, 120_000);
  });

  describe("a cancelled or failed export or import leaves nothing broken", () => {
    it("a cancelled export rejects, and the next export is byte-identical", async () => {
      const { loaded, sorted, packs } = inputs;
      const write = (source: AsyncIterable<unknown>, signal?: AbortSignal) =>
        createPersistentWorldPortableArchiveStreamed(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, source, packs.length ? packs : null, signal ? { signal } : {});
      const controller = new AbortController();
      let released = false;
      async function* cancelling() {
        try {
          for (const [i, archive] of sorted.entries()) {
            if (i === 2) controller.abort(new Error("EXPORT_CANCELLED_BY_TEST"));
            yield archive;
          }
        } finally {
          released = true;
        }
      }
      await expect(write(cancelling(), controller.signal)).rejects.toThrow("EXPORT_CANCELLED_BY_TEST");
      expect(released).toBe(true);
      async function* failing() {
        yield sorted[0]!;
        throw new Error("ARCHIVE_READ_FAILED_BY_TEST");
      }
      await expect(write(failing())).rejects.toThrow("ARCHIVE_READ_FAILED_BY_TEST");
      const main = await createPersistentWorldPortableArchiveV8(loaded.state, loaded.summary, EXPORTED_AT, loaded.worldCopy ?? null, sorted, packs.length ? packs : null);
      expect(sha(await write(yieldAll(sorted)))).toBe(sha(main));
    }, 180_000);

    it("the service: a cancelled export changes nothing, the career plays on, and a failed import keeps it loaded", async () => {
      const player = service("streaming-cancel-player", { stream: true, prepared: true });
      await player.svc.boot();
      await player.svc.importCareer(
        await createPersistentWorldPortableArchiveStreamed(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, inputs.loaded.state, inputs.loaded.summary, EXPORTED_AT, inputs.loaded.worldCopy ?? null, yieldAll(inputs.sorted), inputs.packs.length ? inputs.packs : null),
      );
      const saveId = player.svc.getSaveId()!;
      const before = player.svc.getPersistentState()!;
      const controller = new AbortController();
      controller.abort(new Error("EXPORT_CANCELLED_BY_PLAYER"));
      await expect(player.svc.exportCareer(controller.signal)).rejects.toThrow("EXPORT_CANCELLED_BY_PLAYER");
      expect(player.svc.getSaveId()).toBe(saveId);
      expect(player.svc.getPersistentState()!.stateSha256).toBe(before.stateSha256);
      expect(player.svc.isReadOnly()).toBe(false);

      // A damaged file (one archive line no longer JSON, hashes made consistent) is refused before anything is written.
      const good = await player.svc.exportCareer();
      const read = await readPersistentWorldPortableArchiveV8(good);
      expect(read.matchEventArchives.length).toBe(inputs.archives.length);
      const slotsBefore = (await player.repo.list()).length;
      const broken = await createBrokenLineExport(read, inputs.loaded.summary);
      await expect(player.svc.importCareer(broken)).rejects.toThrow("PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_JSON_INVALID");
      expect(player.svc.getSaveId()).toBe(saveId);
      expect((await player.repo.list()).length).toBe(slotsBefore);

      // The career still plays and saves, and exports again.
      await player.svc.advanceDay();
      expect(player.svc.getPersistentState()!.revision).toBeGreaterThan(before.revision);
      expect(peekPortableArchiveVersion(await player.svc.exportCareer())).toBe(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION);
    }, 240_000);
  });
});

/** An export whose match-event payload has one line that is not JSON, with every hash and size made consistent again. */
async function createBrokenLineExport(
  read: Awaited<ReturnType<typeof readPersistentWorldPortableArchiveV8>>,
  summary: unknown,
): Promise<Uint8Array> {
  const archives = read.matchEventArchives;
  // Rebuild with a writer source whose second line is replaced by text that is not JSON, through the zip helpers: the
  // simplest faithful way is to write a valid file and then swap the NDJSON for one with a broken line.
  const valid = await createPersistentWorldPortableArchiveV8(read.state, summary, EXPORTED_AT, read.worldCopy, archives, read.seasonRosterPacks.length ? read.seasonRosterPacks : null);
  const encoder = new TextEncoder();
  const lines = archives.map((a) => canonicalJson(a));
  lines[1] = "{not json" + " ".repeat(Math.max(0, lines[1]!.length - 9));
  const ndjson = encoder.encode(lines.join("\n") + "\n");
  const original = encoder.encode(archives.map((a) => canonicalJson(a)).join("\n") + "\n");
  expect(ndjson.length).toBe(original.length);
  const gz = await gzipBytes(ndjson);
  const manifest = rewriteManifestHash(valid, await sha256Bytes(original), await sha256Bytes(ndjson));
  return replaceZipEntry(manifest, "match-events.ndjson.gz", gz);
}

function rewriteManifestHash(bytes: Uint8Array, before: string, after: string): Uint8Array {
  return rewriteZipEntryText(bytes, "manifest.json", before, after);
}

/** Every stored entry of a zip, in file order. */
function zipEntries(bytes: Uint8Array): Array<{ name: string; data: Uint8Array }> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries: Array<{ name: string; data: Uint8Array }> = [];
  let offset = 0;
  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const size = view.getUint32(offset + 22, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const start = offset + 30 + nameLength + extraLength;
    entries.push({ name: new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLength)), data: bytes.slice(start, start + size) });
    offset = start + size;
  }
  return entries;
}

/** One stored entry's data. */
function zipEntryData(bytes: Uint8Array, name: string): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const size = view.getUint32(offset + 22, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const start = offset + 30 + nameLength + extraLength;
    if (new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLength)) === name) return bytes.slice(start, start + size);
    offset = start + size;
  }
  throw new Error("ZIP_ENTRY_NOT_FOUND");
}

/** Rebuilds a stored zip with one entry's data replaced (sizes and CRC recomputed). */
function replaceZipEntry(bytes: Uint8Array, name: string, data: Uint8Array): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const entries: Array<{ name: string; data: Uint8Array }> = [];
  let offset = 0;
  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const size = view.getUint32(offset + 22, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const entryName = decoder.decode(bytes.slice(offset + 30, offset + 30 + nameLength));
    const start = offset + 30 + nameLength + extraLength;
    entries.push({ name: entryName, data: entryName === name ? data : bytes.slice(start, start + size) });
    offset = start + size;
  }
  const crc = (d: Uint8Array) => {
    let c = 0xffffffff;
    for (const byte of d) {
      c ^= byte;
      for (let bit = 0; bit < 8; bit += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const out: number[] = [];
  const central: number[] = [];
  const u16 = (n: number) => [n & 255, (n >>> 8) & 255];
  const u32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  for (const entry of entries) {
    const nameBytes = [...new TextEncoder().encode(entry.name)];
    const c = crc(entry.data);
    const at = out.length;
    out.push(...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(c), ...u32(entry.data.length), ...u32(entry.data.length), ...u16(nameBytes.length), ...u16(0), ...nameBytes);
    for (const byte of entry.data) out.push(byte);
    central.push(...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(c), ...u32(entry.data.length), ...u32(entry.data.length), ...u16(nameBytes.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(at), ...nameBytes);
  }
  const centralAt = out.length;
  out.push(...central, ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(entries.length), ...u16(entries.length), ...u32(central.length), ...u32(centralAt), ...u16(0));
  return Uint8Array.from(out);
}

describe("old career exports (rollout fixtures) on the streaming paths", () => {
  const DIR = "tests/fixtures/rollout-careers";
  const versions: Record<string, { read: (bytes: Uint8Array) => Promise<{ state: unknown; summary: unknown; worldCopy: unknown; matchEventArchives: AnyCareerMatchEventArchive[]; seasonRosterPacks: unknown[]; manifest: { exportedAt: string } }>; write: typeof createPersistentWorldPortableArchiveV6 }> = {
    [PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION]: { read: readPersistentWorldPortableArchiveV6, write: createPersistentWorldPortableArchiveV6 },
    [PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION]: { read: readPersistentWorldPortableArchiveV7, write: createPersistentWorldPortableArchiveV7 },
  };

  it.each(["career-v5-season-start", "career-v5-mid-season", "career-v6-season-start", "career-v6-mid-season"])(
    "%s: read the same by both readers, imported the same by both paths, rewritten as main's writer writes it and with the fixture's content",
    async (name) => {
      const bytes = new Uint8Array(readFileSync(`${DIR}/${name}.lcxxvi`));
      const version = peekPortableArchiveVersion(bytes)! as PersistentWorldGzipArchiveVersion;
      const pair = versions[version]!;
      expect(pair, version).toBeDefined();
      const main = await pair.read(bytes);
      const prepared = await readPersistentWorldPortableArchivePrepared(bytes, version);
      expect(canonicalJson(prepared.state)).toBe(canonicalJson(main.state));
      expect(prepared.matchEventArchiveCount).toBe(main.matchEventArchives.length);
      expect((prepared.preparedMatchEventArchives?.archives ?? []).map((a) => a.fixtureId)).toEqual(main.matchEventArchives.map((a) => a.fixtureId));

      // On this platform the streaming writer gives exactly main's writer's bytes for what the file holds.
      const packs = main.seasonRosterPacks.length ? main.seasonRosterPacks : null;
      const rewritten = await createPersistentWorldPortableArchiveStreamed(version, main.state, main.summary, main.manifest.exportedAt, main.worldCopy, yieldAll(main.matchEventArchives), packs);
      expect(sha(rewritten)).toBe(sha(await pair.write(main.state, main.summary, main.manifest.exportedAt, main.worldCopy, main.matchEventArchives.length ? main.matchEventArchives : null, packs)));

      // The fixture was written on Linux. Node's bundled zlib does not give the same deflate bytes on every platform
      // (hosted Windows CI compresses these payloads differently, with main's writer as with this one), so the file
      // itself is compared entry by entry: the same entries in the same order, the same manifest, and every payload
      // decompressing to the same bytes. Where this platform's gzip reproduces the fixture's compressed bytes, the whole
      // file must be identical too.
      const fixtureEntries = zipEntries(bytes);
      const rewrittenEntries = zipEntries(rewritten);
      expect(rewrittenEntries.map((e) => e.name)).toEqual(fixtureEntries.map((e) => e.name));
      let sameCompressor = true;
      for (const [i, entry] of fixtureEntries.entries()) {
        const other = rewrittenEntries[i]!.data;
        if (!entry.name.endsWith(".gz")) {
          expect(sha(other), entry.name).toBe(sha(entry.data));
          continue;
        }
        const plain = await gunzipBytes(entry.data, 1 << 30);
        expect(sha(await gunzipBytes(other, 1 << 30)), entry.name).toBe(sha(plain));
        if (sha(await gzipBytes(plain)) !== sha(entry.data)) sameCompressor = false;
      }
      if (sameCompressor) expect(sha(rewritten)).toBe(sha(bytes));

      const results = [];
      for (const prepare of [false, true]) {
        const target = service(`fixture-${name}-${prepare}`, { prepared: prepare });
        await target.svc.boot();
        await target.svc.importCareer(bytes);
        results.push({
          state: canonicalJson(target.svc.getPersistentState()),
          archives: [...(await target.svc.loadCareerEventArchives())].map((a) => canonicalJson(a)).sort(),
        });
      }
      expect(results[1]).toEqual(results[0]);
    },
    180_000,
  );
});
