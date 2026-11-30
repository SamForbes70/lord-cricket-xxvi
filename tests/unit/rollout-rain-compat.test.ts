/**
 * Rollout step 5, slice 2 (docs/decisions/ADR-039-GAMEPLAY-MODEL-RAIN.md): an existing rain or player-review exhibition
 * keeps synthetic-alpha-01 for ever. tests/fixtures/rollout-rain holds four matches part-way through their second
 * innings, stored by main at c3371dc, and what that build produced when it carried each on to the end (expected.json,
 * written by scripts/rollout/rain-fixtures-from-main.ts). This build must read the rows, write them back byte for byte,
 * replay them, and finish them to the same commands, state hash, result, stoppages, reviews and stored bytes.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AnyExhibitionRulesRecordSchema, canonicalJson, exhibitionRulesRecordModel } from "@lcxxvi/contracts";
import { sha256Text } from "@lcxxvi/persistence";
import { buildRainSetup, verifyRainMatchRecord, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID } from "@lcxxvi/simulation";
import { createRainRuntime } from "../../apps/web/src/rain/rain-runtime.js";
import { FIXTURE_RAIN_MATCHES, worldBytes, worldManifest } from "../helpers/rollout-rain-fixture.js";

const DIR = "tests/fixtures/rollout-rain";
// JSON files: line endings do not matter to the parser (Windows checkouts may hold CRLF). Payloads are JSON strings.
const rows = JSON.parse(readFileSync(`${DIR}/stored-rows.json`, "utf8")) as { saveId: string; scope: string; key: string; payload: string; sha256: string }[];
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as Record<string, {
  storedSchemaId: string;
  storedCommands: number;
  storedStateSha256: string;
  storedRowSha256: string;
  stoppagesWhenStored: string[];
  final: { commands: number; stateSha256: string; resultText: string; stoppages: string[]; innings: unknown[]; reviewLog: string[] | null; rowSha256: string };
}>;

describe.each(FIXTURE_RAIN_MATCHES.map((m) => [m.name, m] as const))("%s stored by main stays on synthetic-alpha-01", (name, fixture) => {
  const want = expected[name]!;
  const row = rows.find((r) => r.key === fixture.gameId)!;

  it("reads, writes back byte for byte, and replays to the stored state", async () => {
    expect(await sha256Text(row.payload)).toBe(row.sha256);
    expect(row.sha256).toBe(want.storedRowSha256);
    const record = AnyExhibitionRulesRecordSchema.parse(JSON.parse(row.payload));
    expect(record.schemaId).toBe(want.storedSchemaId);
    expect(exhibitionRulesRecordModel(record)).toBeNull();
    expect(canonicalJson(record)).toBe(row.payload);
    const opened = createRainRuntime(worldBytes, worldManifest).open(record);
    expect(opened.view.modelId).toBe("synthetic-alpha-01");
    expect(opened.view.stoppages).toEqual(want.stoppagesWhenStored);
    // Opened and stored again unchanged, the record is the same bytes.
    expect(canonicalJson(opened.record)).toBe(row.payload);
    // The record cannot be replayed on a setup on the gameplay model.
    if (fixture.format === "T20") {
      const calibrated = buildRainSetup({ format: "T20", ...record, model: { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH } }, worldBytes, worldManifest);
      expect(() => verifyRainMatchRecord(calibrated, record)).toThrow("RECORD_MODEL_MISMATCH");
    }
  });

  it("carries on to the end exactly as main did", async () => {
    const finished = createRainRuntime(worldBytes, worldManifest).simulateToEnd(JSON.parse(row.payload));
    expect(finished.record.schemaId).toBe(want.storedSchemaId);
    expect(finished.record.commands.length).toBe(want.final.commands);
    expect(finished.record.stateSha256).toBe(want.final.stateSha256);
    expect(finished.view.resultText).toBe(want.final.resultText);
    expect(finished.view.stoppages).toEqual(want.final.stoppages);
    expect(finished.view.innings.map((i) => ({ battingTeamId: i.battingTeamId, score: i.score, overs: i.overs, target: i.target }))).toEqual(want.final.innings);
    expect(finished.view.reviews?.log ?? null).toEqual(want.final.reviewLog);
    expect(await sha256Text(canonicalJson(finished.record))).toBe(want.final.rowSha256);
  }, 60_000);
});
