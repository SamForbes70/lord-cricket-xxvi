/**
 * Writes the rollout step 5 rain compatibility fixtures (tests/fixtures/rollout-rain/). Run once, on main before the rain
 * rollout (recorded revision in tests/fixtures/rollout-rain/README.md), with:
 *   npx vitest run --config scripts/rollout/rain-fixtures.vitest.config.ts
 *
 * A rain or player-review exhibition is stored only as an IndexedDB row (`projections` store, scope RAIN_MATCHES_V1);
 * there is no file export. This writes:
 * - stored-rows.json: four matches part-way through their second innings, as the rain screen stores them (the record
 *   from the rain runtime, canonical payload and its SHA-256): a T20 with rain (LC_RAIN_MATCH_RECORD_V1), a T20 with
 *   rain and reviews and a T20 with reviews only (LC_EXTRA_RULES_RECORD_V1), and a one-day match with rain;
 * - expected.json: what that build produced when it carried each on to the end with "Simulate to the end" (both sides
 *   on the automatic captain): the final record's state hash, commands, result text and the stored row's SHA-256.
 * tests/unit/rollout-rain-compat.test.ts repeats the continuation on the current build and requires the same.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { RAIN_MATCHES_SCOPE, sha256Text } from "@lcxxvi/persistence";
import { buildRainSetup, executeRainCommand, rainAutopilotCommand, rainMatchRecord, verifyRainMatchRecord, type RainCommand } from "@lcxxvi/simulation";
import { createRainRuntime } from "../../apps/web/src/rain/rain-runtime.js";
import { FIXTURE_RAIN_MATCHES, worldBytes, worldManifest } from "../../tests/helpers/rollout-rain-fixture.js";

const OUT = "tests/fixtures/rollout-rain";

async function row(record: { gameId: string }) {
  const payload = canonicalJson(record);
  return { saveId: "lcxxvi-rain-matches", scope: RAIN_MATCHES_SCOPE, key: record.gameId, payload, sha256: await sha256Text(payload) };
}

it("writes the rollout step 5 rain fixtures", async () => {
  mkdirSync(OUT, { recursive: true });
  const rows = [];
  const expected: Record<string, unknown> = {};
  for (const m of FIXTURE_RAIN_MATCHES) {
    // Started as the rain screen starts it (the runtime picks each club's suggested XI), then both sides on the
    // automatic captain one command at a time, as the screen's AI captain and its play controls do.
    const runtime = createRainRuntime(worldBytes, worldManifest);
    const started = runtime.start({ format: m.format, gameId: m.gameId, matchId: m.matchId, seed: m.seed, groundId: m.groundId, teamIds: m.teamIds, rules: m.rules });
    const setup = buildRainSetup({ format: m.format, ...started.record }, worldBytes, worldManifest);
    let state = verifyRainMatchRecord(setup, started.record);
    const commands: RainCommand[] = [];
    for (let guard = 0; guard < 6000; guard += 1) {
      if (state.phase === "COMPLETE") throw new Error(`${m.name} finished before the stop point`);
      const chase = state.innings[1];
      if (chase && chase.innings.legalBalls >= m.stopAtSecondInningsBalls) break;
      const command = rainAutopilotCommand(setup, state)!;
      state = executeRainCommand(setup, state, command);
      commands.push(command);
    }
    // The runtime replays and checks the record, exactly as the screen does when it opens a stored match.
    const open = runtime.open(rainMatchRecord(setup, state, commands));
    const stored = await row(open.record);
    rows.push(stored);
    const finished = createRainRuntime(worldBytes, worldManifest).simulateToEnd(JSON.parse(stored.payload));
    expected[m.name] = {
      storedSchemaId: open.record.schemaId,
      storedCommands: open.record.commands.length,
      storedStateSha256: open.record.stateSha256,
      storedRowSha256: stored.sha256,
      stoppagesWhenStored: open.view.stoppages,
      final: {
        commands: finished.record.commands.length,
        stateSha256: finished.record.stateSha256,
        resultText: finished.view.resultText,
        stoppages: finished.view.stoppages,
        innings: finished.view.innings.map((i) => ({ battingTeamId: i.battingTeamId, score: i.score, overs: i.overs, target: i.target })),
        reviewLog: finished.view.reviews?.log ?? null,
        rowSha256: (await row(finished.record)).sha256,
      },
    };
  }
  writeFileSync(`${OUT}/stored-rows.json`, `${JSON.stringify(rows, null, 2)}\n`);
  writeFileSync(`${OUT}/expected.json`, `${JSON.stringify(expected, null, 2)}\n`);
}, 600_000);
