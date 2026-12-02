/**
 * Owner decision A1 of 2 December 2026 (docs/decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md): a career whose match
 * archives are over the ceiling raw but under it stored exports and imports, in both directions of the boundary.
 *
 * A real career passes 128 MB of raw archives only in its ninth season (about 40 minutes of play; the long-career soak,
 * docs/verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-02.md, runs that). Here the ceiling is lowered for this
 * file only, to the stored size of a one-round career, so the same code paths (export validation, the import reader,
 * the import commit) straddle it in seconds. The 128 MB value itself is tested in archive-limit-stored-bytes.test.ts.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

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

import { canonicalJson, PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V7_VERSION } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED,
  peekPortableArchiveVersion,
  readPersistentWorldPortableArchiveV8,
  validatePersistentWorldMatchEventArchiveSet,
} from "@lcxxvi/persistence";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

function service(owner: string) {
  const seasonRepo = new InMemorySeasonRepo();
  const repo = new InMemoryPersistentWorldRepo(seasonRepo);
  return { svc: new CareerApplicationService(owner, seasonRepo, undefined, repo), repo };
}

describe("export and import with raw archives over the ceiling and stored archives under it", () => {
  let source: ReturnType<typeof service>;
  let rawBytes: number;
  let storedBytes: number;
  let archiveCount: number;

  beforeAll(async () => {
    source = service("archive-limit-export");
    await source.svc.boot();
    await source.svc.createCareer(careerWorld.teams[5]!.teamId, null, {
      seed: "archive-limit-export-seed",
      worldId: "world-archive-limit-export",
      careerId: "career-archive-limit-export",
      startDate: "2027-04-03",
      worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION,
    });
    await source.svc.simulateManagedFixture();
    const { archives } = await source.repo.loadMatchEventArchives(source.svc.getSaveId()!);
    const measured = await validatePersistentWorldMatchEventArchiveSet(archives, source.svc.getPersistentState()!);
    rawBytes = measured.totalBytes;
    storedBytes = measured.storedBytes;
    archiveCount = archives.length;
  }, 240_000);

  it("the lowered ceiling reaches this file's limit constant", () => {
    expect(archiveCount).toBeGreaterThan(0);
    expect(storedBytes).toBeLessThan(rawBytes);
    ceiling.bytes = storedBytes - 1;
    return expect(
      source.repo.loadMatchEventArchives(source.svc.getSaveId()!).then(({ archives }) =>
        validatePersistentWorldMatchEventArchiveSet(archives, source.svc.getPersistentState()!),
      ),
    ).rejects.toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
  });

  it("at a ceiling of exactly the stored size (below the raw size) the career exports, imports and is identical", async () => {
    ceiling.bytes = storedBytes;
    // The raw rule (the defect) would refuse this career.
    expect(rawBytes).toBeGreaterThan(ceiling.bytes);
    const bytes = await source.svc.exportCareer();
    expect(peekPortableArchiveVersion(bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION);
    const read = await readPersistentWorldPortableArchiveV8(bytes);
    expect(read.matchEventArchives.length).toBe(archiveCount);

    const target = service("archive-limit-import");
    await target.svc.boot();
    await target.svc.importCareer(bytes);
    const imported = target.svc.getPersistentState()!;
    const original = source.svc.getPersistentState()!;
    expect(imported.stateSha256).toBe(original.stateSha256);
    expect(canonicalJson(imported)).toBe(canonicalJson(original));
    const importedArchives = await target.svc.loadCareerEventArchives();
    expect(importedArchives.length).toBe(archiveCount);
    expect(target.svc.getArchiveListError()).toBe("");
    // The imported career exports again under the same ceiling.
    const again = await readPersistentWorldPortableArchiveV8(await target.svc.exportCareer());
    expect(again.matchEventArchives.map((a) => canonicalJson(a))).toEqual(read.matchEventArchives.map((a) => canonicalJson(a)));
  }, 240_000);

  it("one stored byte over the ceiling, export and import both refuse with the stable code", async () => {
    ceiling.bytes = storedBytes;
    const bytes = await source.svc.exportCareer();
    ceiling.bytes = storedBytes - 1;
    await expect(source.svc.exportCareer()).rejects.toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
    await expect(readPersistentWorldPortableArchiveV8(bytes)).rejects.toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
    const target = service("archive-limit-import-refused");
    await target.svc.boot();
    await expect(target.svc.importCareer(bytes)).rejects.toThrow(PERSISTENT_WORLD_ARCHIVE_TOTAL_SIZE_EXCEEDED);
    ceiling.bytes = 128_000_000;
  }, 240_000);
});
