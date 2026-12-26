/**
 * Owner item 283 (docs/pavilion/step12/T20_CAREER_TEMPO.md section 4): a season that began under fixture captain V2
 * finishes under it. tests/fixtures/captain-careers holds a world state V7 career exported part-way through its season by
 * the build before the new captain, and what that build produced when it carried on (expected.json, written by
 * scripts/rollout/captain-fixtures-from-main.ts). This build must import it, carry on to the same hashes and export it
 * again as the same version.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { peekPortableArchiveVersion, readPersistentWorldPortableArchiveV24, readPersistentWorldPortableArchiveV8 } from "@lcxxvi/persistence";
import { continuationRecord, service } from "../helpers/rollout-careers-fixture.js";

const DIR = "tests/fixtures/captain-careers";

it("a world state V7 career from the build before the new captain carries on exactly as that build did", async () => {
  const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as { exportVersion: string; midSeason: { stateSha256: string }; afterMidImportTwoRounds: unknown };
  const bytes = new Uint8Array(readFileSync(`${DIR}/career-v7-mid-season.lcxxvi`));
  expect(peekPortableArchiveVersion(bytes)).toBe(expected.exportVersion);
  const svc = service("captain-v7-compat");
  await svc.boot();
  await svc.importCareer(bytes);
  expect(svc.getPersistentState()!.stateSha256).toBe(expected.midSeason.stateSha256);
  const again = await svc.exportCareer();
  expect(peekPortableArchiveVersion(again)).toBe(expected.exportVersion);
  await expect(readPersistentWorldPortableArchiveV24(again)).rejects.toThrow();
  const [first, second] = [await readPersistentWorldPortableArchiveV8(bytes), await readPersistentWorldPortableArchiveV8(again)];
  expect(second.state.stateSha256).toBe(first.state.stateSha256);
  expect(canonicalJson(second.matchEventArchives)).toBe(canonicalJson(first.matchEventArchives));
  expect(await continuationRecord(svc, 2)).toEqual(expected.afterMidImportTwoRounds);
}, 240_000);
