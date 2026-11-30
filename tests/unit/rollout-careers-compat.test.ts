/**
 * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): an existing career keeps synthetic-alpha-01 for
 * ever. tests/fixtures/rollout-careers holds a world state V6 career and a world state V5 career exported by main at
 * 193ec53 (season start and after three managed rounds), the V6 career's stored checkpoint, and what that build
 * produced when it imported the exports and carried on (expected.json, written by
 * scripts/rollout/career-fixtures-from-main.ts). This build must import them, carry on fixture by fixture to the same
 * hashes, replay their archives and export them again as the same version.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  peekPortableArchiveVersion,
  persistentWorldStateV6StoredForm,
  readPersistentWorldPortableArchiveV6,
  readPersistentWorldPortableArchiveV7,
  readPersistentWorldPortableArchiveV8,
  recoverPersistentWorldCheckpoint,
  seasonSha256Text,
} from "@lcxxvi/persistence";
import { FIXTURE_CAREERS, continuationRecord, service } from "../helpers/rollout-careers-fixture.js";

const DIR = "tests/fixtures/rollout-careers";
// expected.json is JSON, so line endings do not matter to the parser (Windows checkouts may hold CRLF).
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as Record<string, {
  exportVersions: { seasonStart: string; midSeason: string };
  midSeason: { stateSha256: string; revision: number; completedFixtures: number };
  afterStartImportOneRound: unknown;
  afterMidImportTwoRounds: unknown;
}>;
const bytes = (name: string) => new Uint8Array(readFileSync(`${DIR}/${name}`));

describe.each(FIXTURE_CAREERS.map((career) => [career.name] as const))("%s from main stays on synthetic-alpha-01", (name) => {
  const want = expected[name]!;
  const start = bytes(`${name}-season-start.lcxxvi`);
  const mid = bytes(`${name}-mid-season.lcxxvi`);
  let fromMid: Awaited<ReturnType<typeof continuationRecord>>;
  let fromStart: Awaited<ReturnType<typeof continuationRecord>>;
  let reExport: Uint8Array;
  let importedStateSha256: string;

  beforeAll(async () => {
    const midService = service(`${name}-compat-mid`);
    await midService.boot();
    await midService.importCareer(mid);
    importedStateSha256 = midService.getPersistentState()!.stateSha256;
    reExport = await midService.exportCareer();
    fromMid = await continuationRecord(midService, 2);
    const startService = service(`${name}-compat-start`);
    await startService.boot();
    await startService.importCareer(start);
    fromStart = await continuationRecord(startService, 1);
  }, 240_000);

  it("reads the files as the versions main wrote", () => {
    expect(peekPortableArchiveVersion(start)).toBe(want.exportVersions.seasonStart);
    expect(peekPortableArchiveVersion(mid)).toBe(want.exportVersions.midSeason);
    expect(importedStateSha256).toBe(want.midSeason.stateSha256);
  });

  it("carries on from mid-season exactly as main did, fixture by fixture", () => {
    expect(fromMid).toEqual(want.afterMidImportTwoRounds);
  });

  it("carries on from season start exactly as main did", () => {
    expect(fromStart).toEqual(want.afterStartImportOneRound);
  });

  it("exports again as the same version with the same state, and the new reader refuses it", async () => {
    expect(peekPortableArchiveVersion(reExport)).toBe(want.exportVersions.midSeason);
    const read = want.exportVersions.midSeason === "LC_PERSISTENT_WORLD_PORTABLE_V7_WORLD_V6"
      ? await readPersistentWorldPortableArchiveV7(reExport)
      : await readPersistentWorldPortableArchiveV6(reExport);
    expect(read.state.stateSha256).toBe(want.midSeason.stateSha256);
    const original = want.exportVersions.midSeason === "LC_PERSISTENT_WORLD_PORTABLE_V7_WORLD_V6"
      ? await readPersistentWorldPortableArchiveV7(mid)
      : await readPersistentWorldPortableArchiveV6(mid);
    expect(canonicalJson(read.matchEventArchives)).toBe(canonicalJson(original.matchEventArchives));
    await expect(readPersistentWorldPortableArchiveV8(reExport)).rejects.toThrow();
  });
});

describe("the V6 career checkpoint stored by main", () => {
  it("recovers to the same state and stores back to the same bytes", async () => {
    const payload = gunzipSync(readFileSync(`${DIR}/career-v6-mid-season.checkpoint.json.gz`)).toString("utf8");
    const row = { saveId: "pworld:world-rollout3-v6", generation: 0, checkpointSerial: 0, revision: expected["career-v6"]!.midSeason.revision,
      payload, sha256: await seasonSha256Text(payload), createdAt: "2026-11-30T00:00:00.000Z" };
    const recovered = await recoverPersistentWorldCheckpoint([row], 0, []);
    expect(recovered.state.worldStateVersion).toBe("LC_PERSISTENT_WORLD_STATE_V6");
    expect(recovered.state.stateSha256).toBe(expected["career-v6"]!.midSeason.stateSha256);
    if (recovered.state.worldStateVersion !== "LC_PERSISTENT_WORLD_STATE_V6") throw new Error("expected V6");
    expect(canonicalJson(persistentWorldStateV6StoredForm(recovered.state))).toBe(payload);
  });
});
