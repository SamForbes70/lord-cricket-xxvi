/**
 * Rollout step 5, slice 2 (docs/decisions/ADR-039-GAMEPLAY-MODEL-RAIN.md): a new T20 exhibition with rain, player reviews
 * or both is played on the gameplay model and stored as LC_EXTRA_RULES_RECORD_V2, which names it; a one-day match stays
 * on synthetic-alpha-01 with the V1 records. tests/unit/rollout-rain-compat.test.ts shows existing matches are unchanged.
 */
import { describe, expect, it } from "vitest";
import { AnyExhibitionRulesRecordSchema, ExhibitionRulesRecordSchema, exhibitionRulesRecordModel } from "@lcxxvi/contracts";
import {
  buildRainSetup,
  createRainMatch,
  executeRainCommand,
  GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID,
  MODEL_REGISTRY,
  rainAutopilotCommand,
  rainMatchRecord,
  verifyRainMatchRecord,
  type RainCommand,
} from "@lcxxvi/simulation";
import { createRainRuntime } from "../../apps/web/src/rain/rain-runtime.js";
import { worldBytes, worldManifest } from "../helpers/rollout-rain-fixture.js";

const MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };
const base = { gameId: "rain-r5-new", matchId: "rain-m-r5-new", seed: "rain-rollout5-t20-seed-9", groundId: "ground-02", teamIds: ["team-01", "team-02"] as [string, string] };

describe("rollout step 5, slice 2: rain and player-review exhibitions on the gameplay model", () => {
  it("a new T20 rain match is on calibrated-t20-03, stored as V2, and replays from its record", () => {
    const runtime = createRainRuntime(worldBytes, worldManifest);
    const calibrated = runtime.simulateToEnd(runtime.start({ format: "T20", ...base, rules: { rain: true, reviews: false }, model: MODEL }).record);
    expect(calibrated.record).toMatchObject({ schemaId: "LC_EXTRA_RULES_RECORD_V2", rain: true, reviewRulesId: null, modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
    expect(exhibitionRulesRecordModel(calibrated.record)).toEqual(MODEL);
    expect(calibrated.view.modelId).toBe(GAMEPLAY_T20_MODEL_ID);
    expect(calibrated.view.phase).toBe("COMPLETE");
    // The same seed's weather, on the other model: the same stoppage plan, other deliveries.
    const synthetic = createRainRuntime(worldBytes, worldManifest);
    const v1 = synthetic.simulateToEnd(synthetic.start({ format: "T20", ...base, rules: { rain: true, reviews: false } }).record);
    expect(v1.record.schemaId).toBe("LC_RAIN_MATCH_RECORD_V1");
    expect(v1.view.modelId).toBe("synthetic-alpha-01");
    expect(calibrated.record.stateSha256).not.toBe(v1.record.stateSha256);
    // The weather is drawn from the seed and match id only, so both models meet the same first stoppage.
    const where = (text: string) => text.replace(/^Rain with [^0-9]+[0-9]+\/[0-9]+ /, "");
    expect(calibrated.view.stoppages.length).toBeGreaterThan(0);
    expect(where(calibrated.view.stoppages[0]!).split(":")[0]).toBe(where(v1.view.stoppages[0]!).split(":")[0]);
    // A fresh runtime replays the stored V2 record on its model, to the same state.
    const reopened = createRainRuntime(worldBytes, worldManifest).open(JSON.parse(JSON.stringify(calibrated.record)));
    expect(reopened.record.stateSha256).toBe(calibrated.record.stateSha256);
    expect(reopened.view.resultText).toBe(calibrated.view.resultText);
    // V1 readers refuse a V2 record; the every-version union reads both.
    expect(ExhibitionRulesRecordSchema.safeParse(calibrated.record).success).toBe(false);
    expect(AnyExhibitionRulesRecordSchema.parse(calibrated.record)).toEqual(calibrated.record);
  }, 60_000);

  it("player reviews, with or without rain, are V2 on the model too", () => {
    for (const rules of [{ rain: true, reviews: true }, { rain: false, reviews: true }]) {
      const runtime = createRainRuntime(worldBytes, worldManifest);
      const done = runtime.simulateToEnd(runtime.start({ format: "T20", ...base, gameId: `rain-r5-${rules.rain}`, rules, model: MODEL }).record);
      expect(done.record).toMatchObject({ schemaId: "LC_EXTRA_RULES_RECORD_V2", rain: rules.rain, reviewRulesId: "LC_T20_DRS_01", modelId: GAMEPLAY_T20_MODEL_ID });
      expect(done.view.reviews).not.toBeNull();
      expect(createRainRuntime(worldBytes, worldManifest).open(done.record).record.stateSha256).toBe(done.record.stateSha256);
    }
  }, 60_000);

  it("a record and its setup must be on the same model; one-day and unregistered models are refused", () => {
    const choices = { format: "T20" as const, ...base, selectedTeams: [] as never };
    const runtime = createRainRuntime(worldBytes, worldManifest);
    const started = runtime.start({ format: "T20", ...base, rules: { rain: true, reviews: false }, model: MODEL });
    const v2 = started.record;
    if (v2.schemaId !== "LC_EXTRA_RULES_RECORD_V2") throw new Error("expected V2");
    const syntheticSetup = buildRainSetup({ ...choices, selectedTeams: v2.selectedTeams }, worldBytes, worldManifest);
    const calibratedSetup = buildRainSetup({ ...choices, selectedTeams: v2.selectedTeams, model: MODEL }, worldBytes, worldManifest);
    expect(calibratedSetup.versions.model).toBe(GAMEPLAY_T20_MODEL_ID);
    expect(syntheticSetup.versions.model).toBe("synthetic-alpha-01");
    expect(() => verifyRainMatchRecord(syntheticSetup, v2)).toThrow("RECORD_MODEL_MISMATCH");
    // A V2 record that names another gameplay model than its setup is refused.
    const other = { ...v2, modelId: "calibrated-t20-01", modelHash: MODEL_REGISTRY["calibrated-t20-01"].modelHash };
    expect(() => verifyRainMatchRecord(calibratedSetup, other)).toThrow("RECORD_MODEL_MISMATCH");
    // A synthetic-alpha-01 match on the same choices keeps the V1 record.
    let state = createRainMatch(syntheticSetup);
    const commands: RainCommand[] = [];
    for (let i = 0; i < 5; i += 1) {
      const command = rainAutopilotCommand(syntheticSetup, state)!;
      state = executeRainCommand(syntheticSetup, state, command);
      commands.push(command);
    }
    expect(rainMatchRecord(syntheticSetup, state, commands).schemaId).toBe("LC_RAIN_MATCH_RECORD_V1");
    // No calibrated one-day model; synthetic-alpha-01 and research models are not gameplay models here.
    expect(() => runtime.start({ format: "ODI", ...base, rules: { rain: true, reviews: false }, model: MODEL })).toThrow("UNSUPPORTED_MODEL");
    expect(() => runtime.start({ format: "T20", ...base, rules: { rain: true, reviews: false }, model: { modelId: "synthetic-alpha-01", modelHash: MODEL_REGISTRY["synthetic-alpha-01"].modelHash } })).toThrow("UNSUPPORTED_MODEL");
    expect(() => runtime.start({ format: "T20", ...base, rules: { rain: true, reviews: false }, model: { modelId: "calibrated-t20-02", modelHash: MODEL_REGISTRY["calibrated-t20-02"].modelHash } })).toThrow("UNSUPPORTED_MODEL");
    expect(runtime.start({ format: "ODI", ...base, rules: { rain: true, reviews: false } }).record.schemaId).toBe("LC_RAIN_MATCH_RECORD_V1");
    // The V2 contract allows T20 rule sets only.
    expect(AnyExhibitionRulesRecordSchema.safeParse({ ...v2, rulesId: "LC_ODI_RAIN_01" }).success).toBe(false);
    expect(AnyExhibitionRulesRecordSchema.safeParse({ ...v2, modelId: "synthetic-alpha-01" }).success).toBe(false);
  }, 60_000);
});
