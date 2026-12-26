/**
 * Writes the fixture captain compatibility fixture (tests/fixtures/captain-careers/). Run once, on the build before
 * LC_FIXTURE_CAPTAIN_V3 reached the eight-team career (recorded revision in that folder's README.md), with:
 *   npx vitest run --config scripts/rollout/captain-fixtures.vitest.config.ts
 * It creates a world state V7 career (the default for new careers on that build) with a fixed seed, exports it after two
 * managed rounds, imports the export into a fresh service, plays two more managed rounds and records what that build
 * produced (expected.json). tests/unit/career-captain-v3-compat.test.ts repeats the continuation on the current build
 * and requires the same results.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { peekPortableArchiveVersion } from "@lcxxvi/persistence";
import { careerWorld } from "../../apps/web/src/career/service.js";
import { continuationRecord, service } from "../../tests/helpers/rollout-careers-fixture.js";

const OUT = "tests/fixtures/captain-careers";

it("writes the fixture captain career fixture", async () => {
  mkdirSync(OUT, { recursive: true });
  const svc = service("captain-v7-owner");
  await svc.boot();
  await svc.createCareer(careerWorld.teams[2]!.teamId, null, { seed: "captain-v7-seed", worldId: "world-captain-v7", careerId: "career-captain-v7", startDate: "2027-04-03", saveId: "pworld:world-captain-v7" });
  for (let i = 0; i < 2; i += 1) await svc.simulateManagedFixture();
  const mid = await svc.exportCareer();
  writeFileSync(`${OUT}/career-v7-mid-season.lcxxvi`, mid);
  const world = svc.getPersistentState()!;
  const fromMid = service("captain-v7-mid-import");
  await fromMid.boot();
  await fromMid.importCareer(mid);
  writeFileSync(`${OUT}/expected.json`, `${JSON.stringify({
    exportVersion: peekPortableArchiveVersion(mid),
    midSeason: { stateSha256: world.stateSha256, revision: world.revision, completedFixtures: world.currentSeason.completedMatches.length },
    afterMidImportTwoRounds: await continuationRecord(fromMid, 2),
  }, null, 2)}\n`);
}, 600_000);
