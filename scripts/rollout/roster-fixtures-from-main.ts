/**
 * Writes the rollout step 5 imported-roster compatibility fixtures (tests/fixtures/rollout-rosters/). Run once, on main
 * before the imported-roster rollout (recorded revision in tests/fixtures/rollout-rosters/README.md), with:
 *   npx vitest run --config scripts/rollout/roster-fixtures.vitest.config.ts
 * It starts an imported-roster T20 and one-day exhibition as the match screen does (START with the staged roster), plays
 * them part-way with the fixture autopilot, exports each (`LC_ARCHIVE_V3_ROSTER`), finishes them and records what that
 * build produced (expected.json). tests/unit/rollout-rosters-compat.test.ts repeats this on the current build.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { createPortableArchive } from "@lcxxvi/persistence";
import { executeODICommand, executeT20Command, fixtureAutopilotStep, odiFixtureAutopilotStep, type ODISession, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { FIXTURE_EXPORTED_AT, FIXTURE_ROSTER_MATCHES, fixtureRosterPack, rosterPins, summaryFor, worldBytes, worldManifest } from "../../tests/helpers/rollout-rosters-fixture.js";

const OUT = "tests/fixtures/rollout-rosters";
type Session = T20Session | ODISession;
const step = (s: Session): Session =>
  s.setup.format === "T20" ? executeT20Command(s as T20Session, fixtureAutopilotStep(s as T20Session)).session : executeODICommand(s as ODISession, odiFixtureAutopilotStep(s as ODISession)).session;

it("writes the rollout step 5 imported-roster fixtures", async () => {
  mkdirSync(OUT, { recursive: true });
  const pack = fixtureRosterPack();
  const expected: Record<string, unknown> = {};
  for (const m of FIXTURE_ROSTER_MATCHES) {
    const ctl = m.format === "T20"
      ? createMatchController(worldBytes, worldManifest, () => m.seed, () => ({ gameId: m.gameId, matchId: m.matchId }))
      : createODIMatchController(worldBytes, worldManifest, () => m.seed, () => ({ gameId: m.gameId, matchId: m.matchId }));
    const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
    const teams = boot.catalog!.teams;
    const started = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: m.format, selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id, rosterPack: pack });
    if (started.error) throw new Error(started.error);
    let s = ctl.snapshot() as Session;
    for (let i = 0; i < m.commandsBeforeExport && s.core.phase !== "COMPLETE"; i += 1) s = step(s);
    const mid = JSON.parse(JSON.stringify(s)) as Session;
    const archive = await createPortableArchive(mid, summaryFor(mid as never), rosterPins(mid as never), FIXTURE_EXPORTED_AT, null, pack, null, null);
    writeFileSync(`${OUT}/${m.name}.lcxxvi`, archive);
    while (s.core.phase !== "COMPLETE") s = step(s);
    expected[m.name] = {
      archiveSha256: createHash("sha256").update(archive).digest("hex"),
      mid: { revision: mid.revision, lastEventHash: mid.lastEventHash, model: mid.setup.versions.model, engine: mid.executionManifest.engine },
      final: { revision: s.revision, lastEventHash: s.lastEventHash, result: s.core.result, innings: s.core.innings.map((l) => ({ battingTeamId: l.innings.battingTeamId, runs: l.innings.runs, wickets: l.innings.wickets, legalBalls: l.innings.legalBalls })) },
    };
  }
  writeFileSync(`${OUT}/expected.json`, `${JSON.stringify(expected, null, 2)}\n`);
}, 600_000);
