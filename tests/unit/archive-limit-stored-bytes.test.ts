/**
 * Owner decision A1 of 2 December 2026 (docs/decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md): the 128 MB match-archive
 * ceiling of a persistent world counts stored (compressed) bytes on every path, as commit always did, and a failed read
 * of a career's archive list is reported as LC_CAREER_ARCHIVE_LIST_UNAVAILABLE instead of an empty list.
 *
 * The export round trip at a ceiling between a career's stored and raw sizes is in
 * archive-limit-stored-bytes-export.test.ts (the ceiling is lowered there so that a short career straddles it).
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  canonicalJson,
  MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES,
  MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES,
  PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION,
  PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION,
  PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION,
  PERSISTENT_WORLD_STATE_V7_VERSION,
} from "@lcxxvi/contracts";
import {
  assertPersistentWorldArchiveStoredTotal,
  assertStoredArchiveRowsWithinLimit,
  careerMatchEventArchiveByteLength,
  describeSeasonPersistenceError,
  gunzipBase64ToText,
  gzipToBase64,
  peekPortableArchiveVersion,
  PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED,
  readPersistentWorldPortableArchiveV6,
  readPersistentWorldPortableArchiveV7,
  readPersistentWorldPortableArchiveV8,
  storedArchivePayloadBytes,
  storedCareerMatchEventArchivePayload,
  validatePersistentWorldMatchEventArchiveSet,
} from "@lcxxvi/persistence";
import {
  CAREER_ARCHIVE_LIST_UNAVAILABLE,
  CareerApplicationService,
  CareerArchiveListError,
  careerWorld,
} from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

const MAX = MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES;

/** A memory repository whose whole-archive read can be made to fail, as the IndexedDB one did from season 9. */
class FailingArchiveRepo extends InMemoryPersistentWorldRepo {
  failWith: string | null = null;
  override async loadMatchEventArchives(saveId: string) {
    if (this.failWith) throw new Error(this.failWith);
    return super.loadMatchEventArchives(saveId);
  }
}

describe("stored-byte accounting at the 128 MB ceiling", () => {
  it("allows exactly the ceiling and refuses one byte more, with the stable code", () => {
    expect(MAX).toBe(128_000_000);
    expect(() => assertPersistentWorldArchiveStoredTotal(MAX)).not.toThrow();
    expect(() => assertPersistentWorldArchiveStoredTotal(MAX + 1)).toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
    expect(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED).toBe("LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED");
  });

  it("counts stored rows of both scopes by their UTF-8 payload bytes, just under and just over", () => {
    expect(storedArchivePayloadBytes("abc")).toBe(3);
    expect(storedArchivePayloadBytes("é")).toBe(2);
    // A legacy uncompressed row (canonical JSON, here with one two-byte character) and compressed (base64) rows.
    const legacy = { payload: `{"n":"é${"x".repeat(9_999_990)}"}` };
    const legacyBytes = storedArchivePayloadBytes(legacy.payload);
    expect(legacyBytes).toBe(legacy.payload.length + 1);
    const filler = "A".repeat(MAX - legacyBytes - 1);
    expect(assertStoredArchiveRowsWithinLimit([legacy, { payload: filler }])).toBe(MAX - 1);
    expect(assertStoredArchiveRowsWithinLimit([legacy, { payload: `${filler}A` }])).toBe(MAX);
    expect(() => assertStoredArchiveRowsWithinLimit([legacy, { payload: `${filler}AA` }])).toThrow(
      PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED,
    );
  });

  it("accepts synthetic archives of more than 128 MB raw that store in less than 128 MB, which the old raw rule refused", async () => {
    // 130 synthetic archive documents of 1,000,000 raw bytes each (the per-archive raw cap): 130 MB raw.
    const rawRows: { payload: string }[] = [];
    const storedRows: { payload: string }[] = [];
    for (let i = 0; i < 130; i += 1) {
      const head = `{"fixtureId":"synthetic-${String(i).padStart(3, "0")}","events":"`;
      const raw = `${head}${"ball,".repeat((MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES - head.length - 2) / 5)}"}`.padEnd(
        MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES,
        " ",
      );
      expect(storedArchivePayloadBytes(raw)).toBe(MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES);
      rawRows.push({ payload: raw });
      storedRows.push({ payload: await gzipToBase64(raw) });
    }
    const rawTotal = rawRows.reduce((sum, row) => sum + storedArchivePayloadBytes(row.payload), 0);
    expect(rawTotal).toBe(130_000_000);
    expect(rawTotal).toBeGreaterThan(MAX);
    const storedTotal = assertStoredArchiveRowsWithinLimit(storedRows);
    expect(storedTotal).toBeLessThan(MAX);
    // Counting raw bytes (the defect) refuses the same career.
    expect(() => assertStoredArchiveRowsWithinLimit(rawRows)).toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
  }, 120_000);

  it("describes both codes for the screens", () => {
    const size = describeSeasonPersistenceError(new Error(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED));
    expect(size.code).toBe(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
    expect(size.summary).toMatch(/128 MB/);
    const list = describeSeasonPersistenceError(new CareerArchiveListError(new Error("LC_SOMETHING_FAILED")));
    expect(list.code).toBe(CAREER_ARCHIVE_LIST_UNAVAILABLE);
    expect(list.summary).toMatch(/could not be read/);
    expect(list.guidance).toContain("LC_SOMETHING_FAILED");
  });
});

describe("a career's real archives: stored and raw sizes differ", () => {
  let svc: CareerApplicationService;
  let repo: FailingArchiveRepo;

  beforeAll(async () => {
    const seasonRepo = new InMemorySeasonRepo();
    repo = new FailingArchiveRepo(seasonRepo);
    svc = new CareerApplicationService("archive-limit-stored", seasonRepo, undefined, repo);
    await svc.boot();
    await svc.createCareer(careerWorld.teams[2]!.teamId, null, {
      seed: "archive-limit-stored-seed",
      worldId: "world-archive-limit-stored",
      careerId: "career-archive-limit-stored",
      startDate: "2027-04-03",
      worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION,
    });
    await svc.simulateManagedFixture();
  }, 240_000);

  it("validates the set and reports its stored size as the payloads commit stores", async () => {
    const { archives } = await repo.loadMatchEventArchives(svc.getSaveId()!);
    expect(archives.length).toBeGreaterThan(0);
    const result = await validatePersistentWorldMatchEventArchiveSet(archives, svc.getPersistentState()!);
    let stored = 0;
    let raw = 0;
    for (const archive of result.archives) {
      const payload = await storedCareerMatchEventArchivePayload(archive);
      expect(payload).toBe(await gzipToBase64(canonicalJson(archive)));
      expect(await gunzipBase64ToText(payload, MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES)).toBe(canonicalJson(archive));
      stored += storedArchivePayloadBytes(payload);
      raw += careerMatchEventArchiveByteLength(archive);
    }
    expect(result.storedBytes).toBe(stored);
    expect(result.totalBytes).toBe(raw);
    // Compressed storage is several times smaller than the raw JSON.
    expect(result.storedBytes * 2).toBeLessThan(result.totalBytes);
  });

  it("reports a failed archive-list read as LC_CAREER_ARCHIVE_LIST_UNAVAILABLE, not an empty list, and clears it after a good read", async () => {
    repo.failWith = PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED;
    const failure = await svc.loadCareerEventArchives().then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(CareerArchiveListError);
    expect((failure as CareerArchiveListError).code).toBe(CAREER_ARCHIVE_LIST_UNAVAILABLE);
    expect((failure as CareerArchiveListError).causeCode).toBe(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
    expect(svc.getArchiveListError()).toBe(`${CAREER_ARCHIVE_LIST_UNAVAILABLE}: ${PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED}`);
    // The digests that statistics and awards read fail the same way rather than reading as an empty career.
    await expect(svc.loadCareerMatchDigests()).rejects.toBeInstanceOf(CareerArchiveListError);
    // Awards keep their existing "not available" answer, and the error stays visible to the screens.
    await expect(svc.syncAwardsLedger()).resolves.toBeNull();
    expect(svc.getArchiveListError()).toMatch(/^LC_CAREER_ARCHIVE_LIST_UNAVAILABLE: /);

    repo.failWith = null;
    const archives = await svc.loadCareerEventArchives();
    expect(archives.length).toBe(svc.getState()!.completedMatches.length);
    expect(svc.getArchiveListError()).toBe("");
    const digests = await svc.loadCareerMatchDigests();
    expect(digests.size).toBe(archives.length);
  });
});

describe("old career exports still load under the stored-byte rule", () => {
  const DIR = "tests/fixtures/rollout-careers";
  const readers = {
    [PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION]: readPersistentWorldPortableArchiveV6,
    [PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION]: readPersistentWorldPortableArchiveV7,
    [PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION]: readPersistentWorldPortableArchiveV8,
  } as Record<string, (bytes: Uint8Array) => Promise<{ state: unknown; matchEventArchives: unknown[] }>>;

  it.each(["career-v5-mid-season", "career-v6-mid-season"])("%s reads, and its archives count fewer stored than raw bytes", async (name) => {
    const bytes = new Uint8Array(readFileSync(`${DIR}/${name}.lcxxvi`));
    const version = peekPortableArchiveVersion(bytes)!;
    const read = readers[version];
    expect(read, version).toBeTypeOf("function");
    const loaded = await read!(bytes);
    expect(loaded.matchEventArchives.length).toBeGreaterThan(0);
    const result = await validatePersistentWorldMatchEventArchiveSet(loaded.matchEventArchives, loaded.state);
    expect(result.archives.length).toBe(loaded.matchEventArchives.length);
    expect(result.storedBytes).toBeGreaterThan(0);
    expect(result.storedBytes).toBeLessThan(result.totalBytes);
  }, 120_000);
});
