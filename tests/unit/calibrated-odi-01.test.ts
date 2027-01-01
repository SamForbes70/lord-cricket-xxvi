/**
 * The calibrated one-day model release (owner decisions of 1 and 3 December 2026; docs/decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md).
 * calibrated-odi-01 is the D1 stage 4 candidate s4b-3 as a registered, versioned model. New one-day matches name it
 * through an `LC_ODI_SETUP_V2` request; every V1 one-day set-up, save and export keeps synthetic-alpha-01.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  AnyODIMatchSetupRequestSchema, AnySuperOverRecordSchema, CALIBRATED_ODI_01_MODEL_ID, CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_03_MODEL_ID,
  GenerateDeliveryRequestSchema, ODIMatchSetupRequestSchema, PROBABILITY_MODEL_ID, PROBABILITY_MODEL_IDS, canonicalJson, type WorldPack,
} from "@lcxxvi/contracts";
import {
  CALIBRATED_ODI_01_DELIVERY_PACK, CALIBRATED_ODI_01_DELIVERY_PACK_SHA256, CALIBRATED_ODI_01_MODEL_HASH, CALIBRATED_ODI_01_RESEARCH_COMPONENTS_SHA256,
  CALIBRATED_ODI_01_SKILL_PACK, CALIBRATED_ODI_01_SKILL_PACK_SHA256, CALIBRATED_T20_02_MODEL_HASH, CALIBRATED_T20_03_MODEL_HASH, CALIBRATED_T20_PACK,
  CALIBRATED_T20_TACTICS_PACK, CALIBRATED_T20_TACTICS_PACK_SHA256, MODEL_PACK_SHA256, suggestedEleven,
} from "@lcxxvi/data";
import {
  DELIVERY_DRAW_REGISTRY, GAMEPLAY_ODI_MODEL_HASH, GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_T20_MODEL_ID, MODEL_REGISTRY, canonicalStateBytes, createODISession,
  executeODICommand, generateDelivery, isOneDayGameplayModel, odiEventChainManifest, odiFixtureAutopilotStepV2, odiSetupModel,
  projectODIScorecard, registeredModel, rehydrateODISession, replayODIEvents, resimulateODICommands, sha256Hex, superOverRecord, validateODIMatchSetup,
  validateT20MatchSetup, type ODISession,
} from "@lcxxvi/simulation";
import { inspectDelivery } from "@lcxxvi/simulation/inspector";
import { tacticalODIStep } from "../../apps/batch/src/tactical-match.js";
import { modelChoice, odiRequest, playMatch, setupFor } from "../../scripts/stage-d/d1-odi-game.js";
import { generateResearchDelivery, type ResearchComponents } from "../../scripts/stage-d/odi-research-generator.js";

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const template = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8"));
const research = JSON.parse(readFileSync("docs/pavilion/stage-d/fit/s4b-3-pack.json", "utf8")) as { components: ResearchComponents; componentsSha256: string };
const byId = new Map(world.players.map((p) => [p.playerId, p]));
const hash = (v: unknown) => sha256Hex(canonicalStateBytes(v));

type Req = { setupVersion: string; modelHash: string; setup: { modelId: string; seed: string; teamIds: string[]; groundId: string }; selectedTeams: unknown[] };
function v1Request(seed = "odi-v2-test-0001", teamIds = ["team-01", "team-02"], groundId = "ground-01"): Req {
  const r = structuredClone(template) as Req;
  r.setup = { ...r.setup, seed, teamIds, groundId };
  r.selectedTeams = teamIds.map((teamId) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "ODI") }));
  return r;
}
function v2Request(seed?: string, modelId: string = GAMEPLAY_ODI_MODEL_ID, modelHash: string = GAMEPLAY_ODI_MODEL_HASH, teamIds?: string[], groundId?: string): Req {
  const r = v1Request(seed, teamIds, groundId);
  r.setupVersion = "LC_ODI_SETUP_V2";
  r.setup.modelId = modelId;
  r.modelHash = modelHash;
  return r;
}
function play(s: ODISession, step: (s: ODISession) => ReturnType<typeof tacticalODIStep> = tacticalODIStep, until = (x: ODISession) => x.core.phase === "COMPLETE"): ODISession {
  for (let n = 0; !until(s); n += 1) {
    if (n > 9000) throw new Error("NO_PROGRESS");
    s = executeODICommand(s, step(s)).session;
  }
  return s;
}
const deliveriesOf = (s: ODISession) => (s.events as unknown as { type: string; payload: { event?: Record<string, unknown> } }[])
  .filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.payload.event!);

describe("calibrated-odi-01: registry and pinned packs", () => {
  it("registers calibrated-odi-01 as a one-day gameplay model only, with pinned pack and model hashes", () => {
    expect(PROBABILITY_MODEL_IDS).toEqual([PROBABILITY_MODEL_ID, "calibrated-t20-01", CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_ODI_01_MODEL_ID,
      // ADR 048: calibrated-t20-04 is registered after it, for new standalone T20 exhibitions.
      // ADR 051: calibrated-t20-05, for new T20 exhibitions (t20-05-engine.test.ts).
      // ADR 054: calibrated-t20-06, for careers (t20-06-model.test.ts).
      "calibrated-t20-04", "calibrated-t20-05", "calibrated-t20-06"]);
    const entry = MODEL_REGISTRY[CALIBRATED_ODI_01_MODEL_ID];
    expect(entry).toMatchObject({ modelId: CALIBRATED_ODI_01_MODEL_ID, modelHash: CALIBRATED_ODI_01_MODEL_HASH, format: "ODI", gameplay: false, oneDayGameplay: true });
    expect(entry.skillPack).toBe(CALIBRATED_ODI_01_SKILL_PACK);
    expect(entry.deliveryPack).toBe(CALIBRATED_ODI_01_DELIVERY_PACK);
    expect(entry.tacticsPack).toBe(CALIBRATED_T20_TACTICS_PACK);
    expect([GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_ODI_MODEL_HASH]).toEqual([CALIBRATED_ODI_01_MODEL_ID, CALIBRATED_ODI_01_MODEL_HASH]);
    expect(hash(CALIBRATED_ODI_01_SKILL_PACK)).toBe(CALIBRATED_ODI_01_SKILL_PACK_SHA256);
    expect(hash(CALIBRATED_ODI_01_DELIVERY_PACK)).toBe(CALIBRATED_ODI_01_DELIVERY_PACK_SHA256);
    expect(hash({ deliveryPackSha256: CALIBRATED_ODI_01_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_ODI_01_SKILL_PACK_SHA256,
      tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256 })).toBe(CALIBRATED_ODI_01_MODEL_HASH);
    expect([CALIBRATED_ODI_01_SKILL_PACK_SHA256, CALIBRATED_ODI_01_DELIVERY_PACK_SHA256, CALIBRATED_ODI_01_MODEL_HASH]).toEqual([
      "3850495db18e76cea4bb3bd7cca95d992ccdfa66c0354a42b6b46ad287724807",
      "dd576c8cf2d19d94774cafdf7c2213f8c87617f985f0b169c006ed6bf665f33c",
      "f2f9ac1088af1db786e7c641b3f2965ef83f5c8241a2126da04fa27f5d1157b8",
    ]);
  });
  it("is exactly the research candidate s4b-3: the components without manifests hash to its committed SHA-256", () => {
    const values = (pack: object) => Object.fromEntries(Object.entries(pack).filter(([key]) => key !== "manifest"));
    const components = { skill: values(CALIBRATED_ODI_01_SKILL_PACK), delivery: values(CALIBRATED_ODI_01_DELIVERY_PACK), tactics: values(CALIBRATED_T20_TACTICS_PACK) };
    expect(canonicalJson(components)).toBe(canonicalJson(research.components));
    expect(hash(components)).toBe(research.componentsSha256);
    expect(CALIBRATED_ODI_01_RESEARCH_COMPONENTS_SHA256).toBe("cdafa8a6ea5bf75f20d8cd3245448d44eba232e8308bc44e7f527e16539fe08d");
    // Skill V5 terms unchanged, re-centred on the ODI rating means.
    expect({ ...values(CALIBRATED_ODI_01_SKILL_PACK), centres: null }).toEqual({ ...values(CALIBRATED_T20_PACK), centres: null });
  });
  it("leaves every existing model's entry, flags and the T20 gameplay list unchanged", () => {
    expect(Object.values(MODEL_REGISTRY).filter((m) => m.gameplay).map((m) => m.modelId)).toEqual([PROBABILITY_MODEL_ID, "calibrated-t20-01", "calibrated-t20-03"]);
    expect(Object.values(MODEL_REGISTRY).filter((m) => m.oneDayGameplay).map((m) => m.modelId)).toEqual([CALIBRATED_ODI_01_MODEL_ID]);
    expect(MODEL_REGISTRY[PROBABILITY_MODEL_ID]).toMatchObject({ modelHash: MODEL_PACK_SHA256, format: null, gameplay: true, oneDayGameplay: false, skillPack: null });
    for (const id of ["calibrated-t20-01", CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_03_MODEL_ID] as const) {
      expect(MODEL_REGISTRY[id].format).toBe("T20");
      expect(MODEL_REGISTRY[id].oneDayGameplay).toBe(false);
      expect(Object.hasOwn(MODEL_REGISTRY[id].deliveryPack!, "missRunsBp")).toBe(false);
      expect(Object.hasOwn(MODEL_REGISTRY[id].deliveryPack!, "runsPhaseBp")).toBe(false);
      expect(Object.hasOwn(MODEL_REGISTRY[id].deliveryPack!, "legalityBp")).toBe(false);
      expect(Object.keys(MODEL_REGISTRY[id].deliveryPack!.contact.intercept).every((k) => k.startsWith("T20_"))).toBe(true);
    }
    expect(isOneDayGameplayModel(MODEL_REGISTRY[GAMEPLAY_T20_MODEL_ID])).toBe(false);
    expect(isOneDayGameplayModel(MODEL_REGISTRY[PROBABILITY_MODEL_ID])).toBe(false);
    expect(registeredModel(CALIBRATED_ODI_01_MODEL_ID, MODEL_PACK_SHA256)).toBeNull();
  });
  it("keeps the delivery draw registry frozen: no new or reordered draw", () => {
    expect(Object.isFrozen(DELIVERY_DRAW_REGISTRY)).toBe(true);
    expect(Object.entries(DELIVERY_DRAW_REGISTRY).map(([k, v]) => `${k}:${v.stageName}:${v.drawIndex}`)).toEqual([
      "EXECUTED_LENGTH:length:0", "LEGALITY:legality:0", "CONTACT:contact:0", "SECTOR:sector:0", "IMMEDIATE_DISMISSAL:dismissal:0",
      "STUMPING:dismissal:1", "FIELD_CHANCE:fielding:0", "FIELD_CONVERSION:fielding:1", "RUNS:running:0", "RUN_OUT:running:1", "RUN_OUT_END:running:2",
    ]);
  });
});

describe("calibrated-odi-01: generator", () => {
  it("equals the research generator with the s4b-3 components, ball for ball, in the real one-day engine", () => {
    let s = createODISession(validateODIMatchSetup(v2Request("odi-v2-research-equivalence"), bytes, manifest));
    let compared = 0;
    for (let n = 0; s.core.phase !== "COMPLETE" && n < 9000; n += 1) {
      const command = tacticalODIStep(s);
      if (command.kind === "ADVANCE") {
        // The research generator takes the synthetic-alpha-01 request and the components as an argument.
        const input = odiRequest(s);
        const expected = generateResearchDelivery(input, research.components);
        const next = executeODICommand(s, { ...command, payload: { scope: "DELIVERY" } }).session;
        const recorded = deliveriesOf(next).at(-1)!;
        expect(recorded.legality).toBe(expected.resolution.legality);
        expect(recorded.batRuns).toBe(expected.resolution.batRuns);
        expect(recorded.extras).toEqual(expected.resolution.extras);
        expect(recorded.boundary).toBe(expected.resolution.boundary);
        // The scoring kernel adds the credited bowler to a dismissal; the generator's resolution has the rest.
        const dismissal = recorded.dismissal ? Object.fromEntries(Object.entries(recorded.dismissal).filter(([key]) => key !== "creditedBowlerId")) : null;
        expect(dismissal).toEqual(expected.resolution.dismissal);
        compared += 1;
        s = next;
      } else s = executeODICommand(s, command).session;
    }
    expect(s.core.phase).toBe("COMPLETE");
    expect(compared).toBeGreaterThan(400);
  }, 120_000);
  it("the harness plays the registered model in the real engine exactly as the research path played s4b-3", () => {
    const c = { caseId: "eq", seed: "odi-v2-harness-equivalence", teamIds: ["team-03", "team-06"], groundId: "ground-04" };
    const real = playMatch(setupFor(c, 0, modelChoice("calibrated-odi-01").registered), "captain", modelChoice("calibrated-odi-01"));
    const viaResearch = playMatch(setupFor(c, 0), "captain", { id: "s4b-3", components: research.components });
    expect(real.setup.versions.model).toBe(CALIBRATED_ODI_01_MODEL_ID);
    expect(deliveriesOf(real).map((d) => ({ ...d, traceHash: null }))).toEqual(deliveriesOf(viaResearch).map((d) => ({ ...d, traceHash: null })));
    expect(projectODIScorecard(real).innings).toEqual(projectODIScorecard(viaResearch).innings);
  }, 120_000);
  it("refuses the one-day model on a T20 request, and keeps the variation rating rule", () => {
    const s = play(createODISession(validateODIMatchSetup(v2Request("odi-v2-refuse"), bytes, manifest)), tacticalODIStep,
      (x) => x.core.phase === "READY" && x.core.innings[0]!.innings.legalBalls === 0);
    const { request, variationRating } = odiRequest(s) as { request: Record<string, unknown> & { bowling: Record<string, unknown> }; variationRating: number };
    const calibrated = { ...request, modelId: CALIBRATED_ODI_01_MODEL_ID, modelHash: CALIBRATED_ODI_01_MODEL_HASH, bowling: { ...request.bowling, variationRating } };
    expect(GenerateDeliveryRequestSchema.safeParse(calibrated).success).toBe(true);
    expect(() => generateDelivery(calibrated)).not.toThrow();
    expect(() => generateDelivery({ ...calibrated, bowling: request.bowling })).toThrow("UNSUPPORTED_GENERATOR_PACK_OR_VERSION");
    expect(() => generateDelivery({ ...calibrated, format: "T20" })).toThrow("UNSUPPORTED_GENERATOR_PACK_OR_VERSION");
  });
  it("pins the new model's vectors: three calibrated matches end on the same event chain and scorecard", () => {
    const seeds = ["odi-v2-vector-0001", "odi-v2-vector-0002", "odi-v2-vector-0003"];
    const rows = seeds.map((seed, i) => {
      const s = play(createODISession(validateODIMatchSetup(v2Request(seed, undefined, undefined, [["team-01", "team-02"], ["team-05", "team-08"], ["team-07", "team-03"]][i]!, `ground-0${i + 2}`), bytes, manifest)));
      return { seed, events: s.events.length, lastEventHash: s.lastEventHash, scorecard: hash(projectODIScorecard(s)) };
    });
    expect(rows).toEqual(JSON.parse(readFileSync("tests/fixtures/calibrated-odi-01/vectors.json", "utf8")).matches);
  }, 180_000);
});

describe("LC_ODI_SETUP_V2", () => {
  it("accepts both request versions and keeps V1 strictly V1", () => {
    expect(AnyODIMatchSetupRequestSchema.safeParse(v1Request()).success).toBe(true);
    expect(AnyODIMatchSetupRequestSchema.safeParse(v2Request()).success).toBe(true);
    expect(ODIMatchSetupRequestSchema.safeParse(v2Request()).success).toBe(false);
  });
  it("records the one-day model for V2 and leaves a V1 set-up exactly as before", () => {
    const v1 = validateODIMatchSetup(v1Request(), bytes, manifest);
    const v2 = validateODIMatchSetup(v2Request(), bytes, manifest);
    expect([v1.versions.model, v1.versions.modelHash]).toEqual([PROBABILITY_MODEL_ID, MODEL_PACK_SHA256]);
    expect([v2.versions.model, v2.versions.modelHash]).toEqual([CALIBRATED_ODI_01_MODEL_ID, CALIBRATED_ODI_01_MODEL_HASH]);
    // The frozen set-up keeps its V1 shape and literals; only the model differs.
    expect({ ...v2, versions: v1.versions }).toEqual(v1);
    expect(v2.setupVersion).toBe("LC_ODI_SETUP_V1");
    expect(odiSetupModel(v1)!.modelId).toBe(PROBABILITY_MODEL_ID);
    expect(odiSetupModel(v2)!.modelId).toBe(CALIBRATED_ODI_01_MODEL_ID);
    expect(createODISession(v2).executionManifest.modelHash).toBe(CALIBRATED_ODI_01_MODEL_HASH);
    expect(createODISession(v1).executionManifest.modelHash).toBe(MODEL_PACK_SHA256);
  });
  it("refuses synthetic-alpha-01, a T20 model or a wrong hash in V2, and the one-day model in V1 or in a T20 set-up", () => {
    expect(() => validateODIMatchSetup(v2Request(undefined, PROBABILITY_MODEL_ID, MODEL_PACK_SHA256), bytes, manifest)).toThrow(/unsupported gameplay model/);
    expect(() => validateODIMatchSetup(v2Request(undefined, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH), bytes, manifest)).toThrow(/unsupported gameplay model/);
    expect(() => validateODIMatchSetup(v2Request(undefined, CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_02_MODEL_HASH), bytes, manifest)).toThrow(/unsupported gameplay model/);
    expect(() => validateODIMatchSetup(v2Request(undefined, CALIBRATED_ODI_01_MODEL_ID, MODEL_PACK_SHA256), bytes, manifest)).toThrow(/unsupported gameplay model/);
    const v1WithModel = v1Request(); v1WithModel.setup.modelId = CALIBRATED_ODI_01_MODEL_ID; v1WithModel.modelHash = CALIBRATED_ODI_01_MODEL_HASH;
    expect(() => validateODIMatchSetup(v1WithModel, bytes, manifest)).toThrow(/unsupported model ID/);
    const t20 = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8")) as Req;
    t20.setupVersion = "LC_T20_SETUP_V2"; t20.setup.modelId = CALIBRATED_ODI_01_MODEL_ID; t20.modelHash = CALIBRATED_ODI_01_MODEL_HASH;
    expect(() => validateT20MatchSetup(t20, bytes, manifest)).toThrow(/unsupported gameplay model/);
  });
  it("rehydrates, replays and resimulates a calibrated match part-way and complete, on its own model", () => {
    const setup = validateODIMatchSetup(v2Request("odi-v2-rehydrate"), bytes, manifest);
    const partway = play(createODISession(setup), tacticalODIStep, (x) => x.core.innings.length === 2 && x.core.innings[1]!.innings.legalBalls >= 30);
    const resumed = rehydrateODISession(JSON.parse(JSON.stringify(partway)), bytes, manifest);
    expect(resumed.lastEventHash).toBe(partway.lastEventHash);
    expect(resumed.setup.versions.model).toBe(CALIBRATED_ODI_01_MODEL_ID);
    const done = play(resumed);
    const direct = play(partway);
    expect(done.lastEventHash).toBe(direct.lastEventHash);
    const reloaded = rehydrateODISession(JSON.parse(JSON.stringify(done)), bytes, manifest);
    expect(reloaded.lastEventHash).toBe(done.lastEventHash);
    expect(hash(projectODIScorecard(replayODIEvents(done.setup, done.events, odiEventChainManifest(done))))).toBe(hash(projectODIScorecard(done)));
    expect(() => resimulateODICommands(done)).not.toThrow();
    // A save whose recorded model is changed is refused, in either direction.
    const tampered = JSON.parse(JSON.stringify(done));
    tampered.setup.versions.model = PROBABILITY_MODEL_ID; tampered.setup.versions.modelHash = MODEL_PACK_SHA256;
    expect(() => rehydrateODISession(tampered, bytes, manifest)).toThrow();
  }, 120_000);
  it("rehydrates a V1 match on synthetic-alpha-01 as before", () => {
    const v1 = play(createODISession(validateODIMatchSetup(v1Request("odi-v1-rehydrate"), bytes, manifest)), odiFixtureAutopilotStepV2);
    const back = rehydrateODISession(JSON.parse(JSON.stringify(v1)), bytes, manifest);
    expect(back.setup.versions.model).toBe(PROBABILITY_MODEL_ID);
    expect(back.lastEventHash).toBe(v1.lastEventHash);
    const relabelled = JSON.parse(JSON.stringify(v1));
    relabelled.setup.versions.model = CALIBRATED_ODI_01_MODEL_ID; relabelled.setup.versions.modelHash = CALIBRATED_ODI_01_MODEL_HASH;
    expect(() => rehydrateODISession(relabelled, bytes, manifest)).toThrow();
  }, 120_000);
  it("the delivery inspector verifies a calibrated ball against the engine's own trace and names the model", () => {
    const s = play(createODISession(validateODIMatchSetup(v2Request("odi-v2-inspector"), bytes, manifest)), tacticalODIStep,
      (x) => x.core.innings.length === 2 && x.core.innings[1]!.innings.legalBalls >= 6);
    const sequences = s.events.map((e, i) => ({ e, seq: i + 1 })).filter(({ e }) => e.type === "DELIVERY_RECORDED").map(({ seq }) => seq);
    let checked = 0;
    const picks = [0, 0.25, 0.5, 0.75, 1].map((f) => sequences[Math.min(sequences.length - 1, Math.floor(f * (sequences.length - 1)))]!);
    for (const seq of picks) {
      const inspection = inspectDelivery(s, seq);
      expect(inspection.status).toBe("VERIFIED");
      if (inspection.status !== "VERIFIED") continue;
      expect(inspection.factors.modelId).toBe(CALIBRATED_ODI_01_MODEL_ID);
      expect(inspection.factors.components).toEqual({ skill: true, delivery: true, tactics: true });
      expect(inspection.factors.bowler.variation).not.toBeNull();
      expect(inspection.outcomes).not.toBeNull();
      checked += 1;
    }
    expect(checked).toBe(5);
  }, 120_000);
});

describe("calibrated-odi-01: super-over record V2", () => {
  it("writes LC_ODI_SUPER_OVER_RECORD_V2 naming the model for a one-day state on the model, and V1 otherwise", () => {
    const base = { rulesId: "LC_ODI_SUPER_OVER_01", gameId: "g", baseLastEventHash: "a".repeat(64), rounds: [], phase: "COMPLETE", attemptOrdinal: 0,
      firstBattingTeamId: "team-01", excludedBatters: {}, excludedBowlers: {}, aggression: {}, deliveries: [], winnerTeamId: null, completionReason: null } as const;
    const v1 = superOverRecord(base as never, []);
    expect(v1.schemaId).toBe("LC_ODI_SUPER_OVER_RECORD_V1");
    const v2 = superOverRecord({ ...base, gameplayModel: { modelId: CALIBRATED_ODI_01_MODEL_ID, modelHash: CALIBRATED_ODI_01_MODEL_HASH } } as never, []);
    expect(v2).toMatchObject({ schemaId: "LC_ODI_SUPER_OVER_RECORD_V2", rulesId: "LC_ODI_SUPER_OVER_01", modelId: CALIBRATED_ODI_01_MODEL_ID, modelHash: CALIBRATED_ODI_01_MODEL_HASH });
    expect(AnySuperOverRecordSchema.safeParse({ ...v2, modelId: GAMEPLAY_T20_MODEL_ID }).success).toBe(false);
    expect(AnySuperOverRecordSchema.safeParse({ ...v2, rulesId: "LC_T20_SUPER_OVER_01" }).success).toBe(false);
  });
});
