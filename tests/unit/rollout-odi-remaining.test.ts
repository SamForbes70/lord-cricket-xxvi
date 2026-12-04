/**
 * One-day rollout, remaining paths (docs/decisions/ADR-047-GAMEPLAY-MODEL-ONE-DAY-REMAINING.md):
 * - a new one-day exhibition with rain, player reviews or both is played on calibrated-odi-01 and stored as
 *   LC_EXTRA_RULES_RECORD_V3, which names it (the T20 pattern of ADR 039);
 * - a new imported-roster one-day exhibition names calibrated-odi-01 in its START and is an LC_ODI_ROSTER_SETUP_V3 match
 *   (the roster set-up of ADR 046), exported as the existing LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL (the T20 pattern
 *   of ADR 040);
 * - the four one-day scenario challenges are LC_SCENARIO_CHALLENGE_V3 on calibrated-odi-01, played to their checkpoint
 *   by the one-day autopilot V2 (tests/unit/scenario-mode-stage12.test.ts checks every checkpoint).
 * Existing matches are unchanged: tests/unit/rollout-rain-compat.test.ts (a one-day rain match stored by main) and
 * tests/unit/rollout-rosters-compat.test.ts (an imported-roster one-day export written by main) still pass unchanged.
 */
import { describe, expect, it } from "vitest";
import {
  AnyExhibitionRulesRecordSchema,
  AnyScenarioChallengeSchema,
  ExhibitionRulesRecordSchema,
  ExtraRulesRecordV2Schema,
  ScenarioChallengeV2Schema,
  exhibitionRulesRecordModel,
} from "@lcxxvi/contracts";
import { RETIRED_SCENARIO_PACK, SCENARIO_PACK, scenarioById, scenarioDefinitions } from "@lcxxvi/data";
import { createPortableArchive, readPortableArchive } from "@lcxxvi/persistence";
import {
  buildRainSetup,
  createRainMatch,
  createT20SuperOver,
  executeSuperOverCommand,
  odiFixtureAutopilotStepV2,
  superOverAutopilotCommand,
  superOverRecord,
  executeODICommand,
  executeRainCommand,
  GAMEPLAY_ODI_MODEL_HASH,
  GAMEPLAY_ODI_MODEL_ID,
  GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID,
  MODEL_REGISTRY,
  odiFixtureAutopilotStep,
  rainAutopilotCommand,
  rainMatchRecord,
  rehydrateRosterODISession,
  replayRosterODISession,
  verifyRainMatchRecord,
  type ODISession,
  type RainCommand,
  type RosterODISession,
} from "@lcxxvi/simulation";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { ODI_ARCHIVE_PINS, ODI_GAMEPLAY_ARCHIVE_PINS, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { createRainRuntime } from "../../apps/web/src/rain/rain-runtime.js";
import { playToScenarioCheckpoint, scenarioPackEleven, startScenarioOnController, type ScenarioController } from "../../apps/web/src/match/scenario-runtime.js";
import { fixtureRosterPack, rosterPins, summaryFor } from "../helpers/rollout-rosters-fixture.js";
import { worldBytes, worldManifest } from "../helpers/rollout-rain-fixture.js";

const MODEL = { modelId: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH };
/** Lets Vitest's RPC run between whole simulated matches (its 60 s limit applies to one synchronous stretch). */
const yieldToVitest = () => new Promise((resolve) => setTimeout(resolve, 0));
const T20_MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };
const base = { gameId: "rain-odi-047", matchId: "rain-m-odi-047", seed: "rain-adr047-odi-seed-3", groundId: "ground-04", teamIds: ["team-03", "team-07"] as [string, string] };

describe("ADR 047: one-day rain and player-review exhibitions on calibrated-odi-01", () => {
  it("a new one-day rain match is on calibrated-odi-01, stored as V3, and replays from its record", async () => {
    const runtime = createRainRuntime(worldBytes, worldManifest);
    const calibrated = runtime.simulateToEnd(runtime.start({ format: "ODI", ...base, rules: { rain: true, reviews: false }, model: MODEL }).record);
    expect(calibrated.record).toMatchObject({ schemaId: "LC_EXTRA_RULES_RECORD_V3", rulesId: "LC_ODI_RAIN_01", rain: true, reviewRulesId: null, modelId: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH });
    expect(exhibitionRulesRecordModel(calibrated.record)).toEqual(MODEL);
    expect(calibrated.view.modelId).toBe(GAMEPLAY_ODI_MODEL_ID);
    expect(calibrated.view.phase).toBe("COMPLETE");
    await yieldToVitest();
    // The same seed's weather on synthetic-alpha-01: the V1 record, other deliveries.
    const synthetic = createRainRuntime(worldBytes, worldManifest);
    const v1 = synthetic.simulateToEnd(synthetic.start({ format: "ODI", ...base, rules: { rain: true, reviews: false } }).record);
    expect(v1.record.schemaId).toBe("LC_RAIN_MATCH_RECORD_V1");
    expect(v1.view.modelId).toBe("synthetic-alpha-01");
    expect(calibrated.record.stateSha256).not.toBe(v1.record.stateSha256);
    // The weather is drawn from the seed and match id only, so both models meet the same first stoppage.
    const where = (text: string) => text.replace(/^Rain with [^0-9]+[0-9]+\/[0-9]+ /, "");
    expect(calibrated.view.stoppages.length).toBeGreaterThan(0);
    expect(where(calibrated.view.stoppages[0]!).split(":")[0]).toBe(where(v1.view.stoppages[0]!).split(":")[0]);
    // A fresh runtime replays the stored V3 record on its model, to the same state.
    const reopened = createRainRuntime(worldBytes, worldManifest).open(JSON.parse(JSON.stringify(calibrated.record)));
    expect(reopened.record.stateSha256).toBe(calibrated.record.stateSha256);
    expect(reopened.view.resultText).toBe(calibrated.view.resultText);
    // V1 readers and the T20 V2 schema refuse a V3 record; the every-version union reads it.
    expect(ExhibitionRulesRecordSchema.safeParse(calibrated.record).success).toBe(false);
    expect(ExtraRulesRecordV2Schema.safeParse({ ...calibrated.record, schemaId: "LC_EXTRA_RULES_RECORD_V2" }).success).toBe(false);
    expect(AnyExhibitionRulesRecordSchema.parse(calibrated.record)).toEqual(calibrated.record);
  }, 120_000);

  it("player reviews, with or without rain, are V3 on the model too", async () => {
    for (const rules of [{ rain: true, reviews: true }, { rain: false, reviews: true }]) {
      await yieldToVitest();
      const runtime = createRainRuntime(worldBytes, worldManifest);
      const done = runtime.simulateToEnd(runtime.start({ format: "ODI", ...base, gameId: `rain-odi-047-${rules.rain}`, rules, model: MODEL }).record);
      expect(done.record).toMatchObject({ schemaId: "LC_EXTRA_RULES_RECORD_V3", rain: rules.rain, reviewRulesId: "LC_ODI_DRS_01", modelId: GAMEPLAY_ODI_MODEL_ID });
      expect(done.view.reviews).not.toBeNull();
      expect(createRainRuntime(worldBytes, worldManifest).open(done.record).record.stateSha256).toBe(done.record.stateSha256);
    }
  }, 120_000);

  it("a record and its setup must be on the same model; a model of the other format is refused", () => {
    const runtime = createRainRuntime(worldBytes, worldManifest);
    const v3 = runtime.start({ format: "ODI", ...base, rules: { rain: true, reviews: false }, model: MODEL }).record;
    if (v3.schemaId !== "LC_EXTRA_RULES_RECORD_V3") throw new Error("expected V3");
    const choices = { format: "ODI" as const, ...base, selectedTeams: v3.selectedTeams };
    const syntheticSetup = buildRainSetup(choices, worldBytes, worldManifest);
    const calibratedSetup = buildRainSetup({ ...choices, model: MODEL }, worldBytes, worldManifest);
    expect([calibratedSetup.versions.model, calibratedSetup.versions.modelHash]).toEqual([GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_ODI_MODEL_HASH]);
    expect(syntheticSetup.versions.model).toBe("synthetic-alpha-01");
    // A V3 record never replays on a synthetic-alpha-01 setup, and a V1 record never on the calibrated one.
    expect(() => verifyRainMatchRecord(syntheticSetup, v3)).toThrow("RECORD_MODEL_MISMATCH");
    let state = createRainMatch(syntheticSetup);
    const commands: RainCommand[] = [];
    for (let i = 0; i < 5; i += 1) {
      const command = rainAutopilotCommand(syntheticSetup, state)!;
      state = executeRainCommand(syntheticSetup, state, command);
      commands.push(command);
    }
    const v1 = rainMatchRecord(syntheticSetup, state, commands);
    expect(v1.schemaId).toBe("LC_RAIN_MATCH_RECORD_V1");
    expect(() => verifyRainMatchRecord(calibratedSetup, v1)).toThrow("RECORD_MODEL_MISMATCH");
    // A V3 record with another hash is refused by its setup.
    expect(() => verifyRainMatchRecord(calibratedSetup, { ...v3, modelHash: "0".repeat(64) })).toThrow("RECORD_MODEL_MISMATCH");
    // The T20 model on a one-day match, the one-day model on a T20 match, synthetic-alpha-01 and research models are refused.
    expect(() => runtime.start({ format: "ODI", ...base, rules: { rain: true, reviews: false }, model: T20_MODEL })).toThrow("UNSUPPORTED_MODEL");
    expect(() => runtime.start({ format: "T20", ...base, rules: { rain: true, reviews: false }, model: MODEL })).toThrow("UNSUPPORTED_MODEL");
    expect(() => runtime.start({ format: "ODI", ...base, rules: { rain: true, reviews: false }, model: { modelId: "synthetic-alpha-01", modelHash: MODEL_REGISTRY["synthetic-alpha-01"].modelHash } })).toThrow("UNSUPPORTED_MODEL");
    expect(() => runtime.start({ format: "ODI", ...base, rules: { rain: true, reviews: false }, model: { modelId: "calibrated-t20-02", modelHash: MODEL_REGISTRY["calibrated-t20-02"].modelHash } })).toThrow("UNSUPPORTED_MODEL");
    // The V3 contract allows one-day rule sets and calibrated-odi-01 only.
    expect(AnyExhibitionRulesRecordSchema.safeParse({ ...v3, rulesId: "LC_T20_RAIN_01" }).success).toBe(false);
    expect(AnyExhibitionRulesRecordSchema.safeParse({ ...v3, reviewRulesId: "LC_T20_DRS_01" }).success).toBe(false);
    expect(AnyExhibitionRulesRecordSchema.safeParse({ ...v3, modelId: GAMEPLAY_T20_MODEL_ID }).success).toBe(false);
    // The T20 V2 contract still refuses a one-day rule set or the one-day model: V2 is not widened.
    expect(AnyExhibitionRulesRecordSchema.safeParse({ ...v3, schemaId: "LC_EXTRA_RULES_RECORD_V2" }).success).toBe(false);
    expect(AnyExhibitionRulesRecordSchema.safeParse({ ...v3, schemaId: "LC_EXTRA_RULES_RECORD_V2", rulesId: "LC_T20_RAIN_01" }).success).toBe(false);
  }, 60_000);
});

const ROSTER_V2_POLICY = { engine: "LC_ODI_MATCH_ROSTER_V2", eventChain: ODI_ARCHIVE_PINS.eventChain, random: ODI_ARCHIVE_PINS.random, model: ODI_ARCHIVE_PINS.model, modelHash: ODI_ARCHIVE_PINS.modelHash, rules: ODI_ARCHIVE_PINS.rules, rulesHash: ODI_ARCHIVE_PINS.rulesHash };
/** What match.worker.ts accepts on import for one-day matches between clubs and on rosters. */
const IMPORT_PINS = [ODI_ARCHIVE_PINS, ...ODI_GAMEPLAY_ARCHIVE_PINS, ROSTER_V2_POLICY, ...ODI_GAMEPLAY_ARCHIVE_PINS.map((p) => ({ ...ROSTER_V2_POLICY, engine: "LC_ODI_MATCH_ROSTER_V3", model: p.model, modelHash: p.modelHash }))];

function startRoster(model: boolean, seed = "adr047-roster-odi") {
  const ctl = createODIMatchController(worldBytes, worldManifest, () => seed, () => ({ gameId: "game-adr047-roster-odi", matchId: "human-odi" }));
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "ODI", selections: [teams[0]!.suggested, teams[1]!.suggested],
    groundId: boot.catalog!.grounds[0]!.id, rosterPack: fixtureRosterPack(), ...(model ? { model: GAMEPLAY_ODI_MODEL_ID } : {}) });
  return { ctl, started };
}
const playTo = (s: ODISession, limit = Number.POSITIVE_INFINITY) => {
  let n = 0;
  while (s.core.phase !== "COMPLETE" && n < limit) {
    s = executeODICommand(s, odiFixtureAutopilotStep(s)).session;
    n += 1;
  }
  return s;
};

describe("ADR 047: imported-roster one-day exhibitions on calibrated-odi-01", () => {
  it("a new imported-roster one-day match is a roster set-up V3 match on calibrated-odi-01, and its view says so", () => {
    const { ctl, started } = startRoster(true);
    expect(started.error).toBeNull();
    expect(started.view?.teams[0]?.name).toBe("Imported Harbour");
    expect(started.view?.modelId).toBe(GAMEPLAY_ODI_MODEL_ID);
    const s = ctl.snapshot() as unknown as RosterODISession;
    expect(s.setup.setupVersion).toBe("LC_ODI_ROSTER_SETUP_V3");
    expect([s.setup.versions.model, s.setup.versions.modelHash, s.executionManifest.engine]).toEqual([GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_ODI_MODEL_HASH, "LC_ODI_MATCH_ROSTER_V3"]);
    // Without the model the START is exactly as before: roster set-up V2 on synthetic-alpha-01.
    const o = startRoster(false).ctl.snapshot() as unknown as RosterODISession;
    expect(o.setup.setupVersion).toBe("LC_ODI_ROSTER_SETUP_V2");
    expect([o.setup.versions.model, o.executionManifest.engine]).toEqual(["synthetic-alpha-01", "LC_ODI_MATCH_ROSTER_V2"]);
  });

  it("plays on its model, survives a save round trip on it, and exports as V10", async () => {
    const pack = fixtureRosterPack();
    const s = playTo(startRoster(true).ctl.snapshot() as ODISession);
    await yieldToVitest();
    const o = playTo(startRoster(false).ctl.snapshot() as ODISession);
    await yieldToVitest();
    expect(s.lastEventHash).not.toBe(o.lastEventHash);
    expect(replayRosterODISession(s as unknown as RosterODISession, pack).lastEventHash).toBe(s.lastEventHash);
    // A save is rebuilt on the model it records.
    const saved = JSON.parse(JSON.stringify(s));
    expect(rehydrateRosterODISession(saved, pack).setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);
    await yieldToVitest();
    // A part-way export is V10, reads back, re-exports to the same bytes and finishes as the uninterrupted match did.
    const mid = playTo(startRoster(true).ctl.snapshot() as ODISession, 80);
    const archive = await createPortableArchive(mid, summaryFor(mid as never), rosterPins(mid as never), "2026-12-03T00:00:00.000Z", null, pack, null, null);
    const read = await readPortableArchive(archive, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL");
    expect(read.manifest.pins).toMatchObject({ engine: "LC_ODI_MATCH_ROSTER_V3", model: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH });
    const again = await createPortableArchive(read.session, read.summary, read.manifest.pins, read.manifest.exportedAt, null, read.rosterPack, null, null);
    expect(Buffer.from(again).equals(Buffer.from(archive))).toBe(true);
    const ctl = createODIMatchController(worldBytes, worldManifest, () => "unused");
    ctl.restore(read.session, read.rosterPack);
    expect(playTo(ctl.snapshot() as ODISession).lastEventHash).toBe(s.lastEventHash);
    // The synthetic roster match still exports as LC_ARCHIVE_V3_ROSTER.
    const oldArchive = await createPortableArchive(o, summaryFor(o as never), rosterPins(o as never), "2026-12-03T00:00:00.000Z", null, pack, null, null);
    expect((await readPortableArchive(oldArchive, IMPORT_PINS)).manifest.archiveVersion).toBe("LC_ARCHIVE_V3_ROSTER");
  }, 180_000);

  it("refuses the T20 model with a one-day roster, and an edited world with a roster", () => {
    const ctl = createODIMatchController(worldBytes, worldManifest, () => "seed", () => ({ gameId: "g", matchId: "m" }));
    const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
    const teams = boot.catalog!.teams;
    const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "ODI", selections: [teams[0]!.suggested, teams[1]!.suggested],
      groundId: boot.catalog!.grounds[0]!.id, rosterPack: fixtureRosterPack(), model: GAMEPLAY_T20_MODEL_ID });
    expect(r.error).toMatch(/cannot use the T20 match engine/);
    expect(ctl.snapshot()).toBeNull();
  });
});

describe("ADR 047: one-day scenario challenges on calibrated-odi-01", () => {
  const ONE_DAY = ["odi-tail-rescue", "odi-last-ten", "odi-cup-final-defence", "odi-cup-final-chase"];

  it("every one-day challenge is V3 on calibrated-odi-01 with the one-day autopilot V2; its V1 definition stays resolvable", () => {
    const oneDay = SCENARIO_PACK.filter((c) => c.format === "ODI");
    expect(oneDay.map((c) => c.scenarioId)).toEqual(ONE_DAY);
    for (const challenge of oneDay) {
      expect(challenge).toMatchObject({ schemaId: "LC_SCENARIO_CHALLENGE_V3", modelId: GAMEPLAY_ODI_MODEL_ID, odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2" });
      const [offered, retired] = scenarioDefinitions(challenge.scenarioId);
      expect(offered).toBe(challenge);
      expect(retired?.schemaId).toBe("LC_SCENARIO_CHALLENGE_V1");
      expect(RETIRED_SCENARIO_PACK).toContain(retired);
    }
    // V3 is one-day and calibrated-odi-01 only; V2 still refuses a one-day challenge.
    const v3 = oneDay[0]!;
    expect(AnyScenarioChallengeSchema.safeParse({ ...v3, format: "T20" }).success).toBe(false);
    expect(AnyScenarioChallengeSchema.safeParse({ ...v3, modelId: GAMEPLAY_T20_MODEL_ID }).success).toBe(false);
    expect(AnyScenarioChallengeSchema.safeParse({ ...v3, odiAutopilotPolicyId: "LC_FIXTURE_CAPTAIN_V1" }).success).toBe(false);
    const asV2: Record<string, unknown> = { ...v3, schemaId: "LC_SCENARIO_CHALLENGE_V2" };
    delete asV2.odiAutopilotPolicyId;
    expect(ScenarioChallengeV2Schema.safeParse(asV2).success).toBe(false);
  });

  const controllerFor = (challenge: { seed: string; matchId: string }) =>
    createODIMatchController(worldBytes, worldManifest, () => challenge.seed, () => ({ gameId: "game-adr047-scenario", matchId: challenge.matchId })) as unknown as ScenarioController;

  // One test per challenge (and per definition), so no single synchronous call runs near Vitest's 60 s RPC limit.
  for (const id of ONE_DAY) {
    it(`starts ${id} (V3) on calibrated-odi-01 at its checkpoint`, () => {
      const challenge = scenarioDefinitions(id)[0]!;
      const ctl = controllerFor(challenge);
      const response = startScenarioOnController(ctl, challenge, "ui-1");
      expect(response.error).toBeNull();
      expect(response.revision).toBe(challenge.checkpoint.revision);
      expect(ctl.snapshot()!.setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);
    }, 120_000);
    it(`the retired V1 ${id} still starts where it always did, on synthetic-alpha-01`, () => {
      const retired = scenarioDefinitions(id)[1]!;
      const old = controllerFor(retired);
      expect(startScenarioOnController(old, retired, "ui-1").revision).toBe(retired.checkpoint.revision);
      expect(old.snapshot()!.setup.versions.model).toBe("synthetic-alpha-01");
    }, 120_000);
  }

  it("the autopilot is part of the recipe: the one-day autopilot V1 does not reach a V3 checkpoint's state", () => {
    const challenge = scenarioById("odi-cup-final-chase")!;
    const ctl = controllerFor(challenge);
    startScenarioOnController(ctl, challenge, "ui-1");
    const v2 = ctl.snapshot() as unknown as ODISession;
    // The same START on the same seed, played to the same ball count with the one-day autopilot V1, is another match.
    const fresh = controllerFor(challenge);
    const catalog = fresh.currentResponse("ui-0").catalog!;
    const pick = (teamId: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === teamId)!);
    expect(fresh.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "ODI", selections: [pick(challenge.teamIds[0]), pick(challenge.teamIds[1])], groundId: challenge.groundId, model: GAMEPLAY_ODI_MODEL_ID }).error).toBeNull();
    expect(fresh.snapshot()!.setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);
    let v1Hash: string;
    try {
      v1Hash = (playToScenarioCheckpoint(fresh.snapshot()!, challenge.checkpoint) as ODISession).lastEventHash;
    } catch (error) {
      // Under autopilot V1 the match may even end before the checkpoint's ball.
      v1Hash = String(error);
      expect(v1Hash).toMatch(/SCENARIO_CHECKPOINT_UNREACHED/);
    }
    expect(v1Hash).not.toBe(v2.lastEventHash);
  }, 120_000);

  for (const id of ["odi-cup-final-defence", "odi-cup-final-chase"])
    it(`${id} still finishes level under the one-day autopilot V2 and goes to calibrated super overs`, () => {
      const challenge = scenarioById(id)!;
      const ctl = controllerFor(challenge);
      startScenarioOnController(ctl, challenge, "ui-1");
      let finished = ctl.snapshot() as unknown as ODISession;
      while (finished.core.phase !== "COMPLETE") finished = executeODICommand(finished, odiFixtureAutopilotStepV2(finished)).session;
      expect(finished.core.result?.kind, id).toBe("TIE");
      let state = createT20SuperOver(finished);
      const commands = [];
      for (let c = superOverAutopilotCommand(finished, state); c; c = superOverAutopilotCommand(finished, state)) {
        commands.push(c);
        state = executeSuperOverCommand(finished, state, c);
      }
      expect(superOverRecord(state, commands), id).toMatchObject({ schemaId: "LC_ODI_SUPER_OVER_RECORD_V2", modelId: GAMEPLAY_ODI_MODEL_ID });
    }, 120_000);
});
