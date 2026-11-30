/**
 * Writes the rollout step 3 compatibility fixtures (tests/fixtures/rollout-careers/). Run once, on main before the
 * careers rollout (recorded revision in tests/fixtures/rollout-careers/README.md), with:
 *   npx vitest run --config scripts/rollout/career-fixtures.vitest.config.ts
 * It creates a world state V6 career (the default for new careers on that main) and a world state V5 career, both with
 * fixed seeds, exports each at season start and after three managed rounds, stores the V6 checkpoint as the
 * IndexedDB repository writes it, then imports the mid-season exports into a fresh service, plays two more managed
 * rounds and records what that build produced (expected.json). tests/unit/rollout-careers-compat.test.ts repeats the
 * continuation on the current build and requires the same results.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { peekPortableArchiveVersion, persistentWorldStateV6StoredForm } from "@lcxxvi/persistence";
import { careerWorld } from "../../apps/web/src/career/service.js";
import { FIXTURE_CAREERS, continuationRecord, service } from "../../tests/helpers/rollout-careers-fixture.js";

const OUT = "tests/fixtures/rollout-careers";

it("writes the rollout step 3 career fixtures", async () => {
  mkdirSync(OUT, { recursive: true });
  const expected: Record<string, unknown> = {};
  for (const career of FIXTURE_CAREERS) {
    const svc = service(`${career.name}-owner`);
    await svc.boot();
    await svc.createCareer(careerWorld.teams[career.team]!.teamId, null, career.options);
    const start = await svc.exportCareer();
    writeFileSync(`${OUT}/${career.name}-season-start.lcxxvi`, start);
    for (let i = 0; i < 3; i += 1) await svc.simulateManagedFixture();
    const mid = await svc.exportCareer();
    writeFileSync(`${OUT}/${career.name}-mid-season.lcxxvi`, mid);
    const midWorld = svc.getPersistentState()!;
    if (midWorld.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V6") {
      writeFileSync(`${OUT}/${career.name}-mid-season.checkpoint.json.gz`, gzipSync(Buffer.from(canonicalJson(persistentWorldStateV6StoredForm(midWorld)))));
    }
    const fromStart = service(`${career.name}-start-import`);
    await fromStart.boot();
    await fromStart.importCareer(start);
    const fromMid = service(`${career.name}-mid-import`);
    await fromMid.boot();
    await fromMid.importCareer(mid);
    expected[career.name] = {
      exportVersions: { seasonStart: peekPortableArchiveVersion(start), midSeason: peekPortableArchiveVersion(mid) },
      midSeason: { stateSha256: midWorld.stateSha256, revision: midWorld.revision, completedFixtures: midWorld.currentSeason.completedMatches.length },
      afterStartImportOneRound: await continuationRecord(fromStart, 1),
      afterMidImportTwoRounds: await continuationRecord(fromMid, 2),
    };
  }
  writeFileSync(`${OUT}/expected.json`, `${JSON.stringify(expected, null, 2)}\n`);
}, 600_000);
