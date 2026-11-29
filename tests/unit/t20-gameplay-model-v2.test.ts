/**
 * Gameplay model V2 (owner decision, 29 November 2026): new T20 games use a calibrated model through an
 * `LC_T20_SETUP_V2` request. V1 requests, saves and archives keep meaning synthetic-alpha-01.
 * C7 (aggression balance, docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md): the model for new games is calibrated-t20-03.
 * calibrated-t20-01 stays a registered gameplay model, so a V2 request or save that names it behaves as before.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  AnyT20MatchSetupRequestSchema, CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_MODEL_ID, PROBABILITY_MODEL_ID, T20MatchSetupRequestSchema,
  type WorldPack,
} from "@lcxxvi/contracts";
import { CALIBRATED_T20_02_MODEL_HASH, CALIBRATED_T20_03_MODEL_HASH, CALIBRATED_T20_MODEL_HASH, MODEL_PACK_SHA256, suggestedEleven } from "@lcxxvi/data";
import {
  GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, createT20CorpusRequest, createT20Session, executeT20Command, fixtureAutopilotStep,
  rehydrateT20Session, validateT20MatchSetup, validateT20ResearchMatchSetup, type T20Session,
} from "@lcxxvi/simulation";

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: unknown[] };

type Req = { setupVersion: string; modelHash: string; setup: { modelId: string }; selectedTeams: { teamId: string }[] };
function v1Request(index: number): Req {
  const byId = new Map(world.players.map((p) => [p.playerId, p]));
  const request = createT20CorpusRequest(corpus.cases[index], base, world as never) as Req;
  request.selectedTeams = request.selectedTeams.map((s) => ({
    teamId: s.teamId,
    ...suggestedEleven(world.teams.find((t) => t.teamId === s.teamId)!.squadIds.map((id) => byId.get(id)!), "T20"),
  }));
  return request;
}
function v2Request(index: number, modelId: string = GAMEPLAY_T20_MODEL_ID, modelHash: string = GAMEPLAY_T20_MODEL_HASH): Req {
  const r = structuredClone(v1Request(index));
  r.setupVersion = "LC_T20_SETUP_V2";
  r.setup.modelId = modelId;
  r.modelHash = modelHash;
  return r;
}
function play(session: T20Session, maxCommands = 3000): T20Session {
  for (let n = 0; session.core.phase !== "COMPLETE"; n += 1) {
    if (n > maxCommands) throw new Error("NO_PROGRESS");
    session = executeT20Command(session, fixtureAutopilotStep(session)).session;
  }
  return session;
}

describe("LC_T20_SETUP_V2 gameplay model", () => {
  it("selects calibrated-t20-03 as the gameplay model for new games (C7)", () => {
    expect([GAMEPLAY_T20_MODEL_ID, GAMEPLAY_T20_MODEL_HASH]).toEqual([CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH]);
  });
  it("accepts both request versions and keeps V1 strictly V1", () => {
    expect(AnyT20MatchSetupRequestSchema.safeParse(v1Request(0)).success).toBe(true);
    expect(AnyT20MatchSetupRequestSchema.safeParse(v2Request(0)).success).toBe(true);
    expect(T20MatchSetupRequestSchema.safeParse(v2Request(0)).success).toBe(false);
  });
  it("records the gameplay model for a V2 request and leaves V1 on synthetic-alpha-01", () => {
    const v1 = validateT20MatchSetup(v1Request(0), bytes, manifest);
    const v2 = validateT20MatchSetup(v2Request(0), bytes, manifest);
    expect([v1.versions.model, v1.versions.modelHash]).toEqual([PROBABILITY_MODEL_ID, MODEL_PACK_SHA256]);
    expect([v2.versions.model, v2.versions.modelHash]).toEqual([CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH]);
    expect({ ...v2, versions: v1.versions }).toEqual(v1);
    // calibrated-t20-01 is still a gameplay model: a V2 request that names it records it, unchanged.
    const v201 = validateT20MatchSetup(v2Request(0, CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_MODEL_HASH), bytes, manifest);
    expect([v201.versions.model, v201.versions.modelHash]).toEqual([CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_MODEL_HASH]);
  });
  it("builds exactly the set-up that the research entry point built, so the research evidence still applies", () => {
    const research = validateT20ResearchMatchSetup(v1Request(2), bytes, manifest, CALIBRATED_T20_03_MODEL_ID);
    const v2 = validateT20MatchSetup(v2Request(2), bytes, manifest);
    expect(v2).toEqual(research);
    expect(validateT20MatchSetup(v2Request(2, CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_MODEL_HASH), bytes, manifest))
      .toEqual(validateT20ResearchMatchSetup(v1Request(2), bytes, manifest, CALIBRATED_T20_MODEL_ID));
  });
  it("rejects a V2 request that names synthetic-alpha-01, a research-only model, or a wrong hash", () => {
    expect(() => validateT20MatchSetup(v2Request(0, PROBABILITY_MODEL_ID, MODEL_PACK_SHA256), bytes, manifest)).toThrow(/unsupported gameplay model/);
    expect(() => validateT20MatchSetup(v2Request(0, CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_02_MODEL_HASH), bytes, manifest)).toThrow(/unsupported gameplay model/);
    expect(() => validateT20MatchSetup(v2Request(0, CALIBRATED_T20_MODEL_ID, MODEL_PACK_SHA256), bytes, manifest)).toThrow(/unsupported gameplay model/);
    expect(() => validateT20MatchSetup(v2Request(0, "unknown-model", CALIBRATED_T20_MODEL_HASH), bytes, manifest)).toThrow(/unsupported gameplay model/);
    expect(() => validateT20MatchSetup(v2Request(0, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_MODEL_HASH), bytes, manifest)).toThrow(/unsupported gameplay model/);
  });
  it("rejects a V1 request that names the calibrated model", () => {
    const r = v1Request(0);
    r.setup.modelId = CALIBRATED_T20_MODEL_ID;
    r.modelHash = CALIBRATED_T20_MODEL_HASH;
    expect(() => validateT20MatchSetup(r, bytes, manifest)).toThrow();
  });
  it("plays a deterministic V2 match that differs from V1 on the same seed, and rehydrates it from a save", () => {
    const a = play(createT20Session(validateT20MatchSetup(v2Request(1), bytes, manifest)));
    const b = play(createT20Session(validateT20MatchSetup(v2Request(1), bytes, manifest)));
    const v1 = play(createT20Session(validateT20MatchSetup(v1Request(1), bytes, manifest)));
    expect(a.lastEventHash).toBe(b.lastEventHash);
    expect(a.lastEventHash).not.toBe(v1.lastEventHash);
    expect(a.executionManifest.modelHash).toBe(CALIBRATED_T20_03_MODEL_HASH);
    const saved = JSON.parse(JSON.stringify(a));
    const rebuilt = rehydrateT20Session(saved, bytes, manifest);
    expect(rebuilt.lastEventHash).toBe(a.lastEventHash);
    expect(rebuilt.setup.versions.model).toBe(CALIBRATED_T20_03_MODEL_ID);
  });
  it("still plays and rehydrates a V2 match on calibrated-t20-01", () => {
    const a = play(createT20Session(validateT20MatchSetup(v2Request(1, CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_MODEL_HASH), bytes, manifest)));
    expect(a.executionManifest.modelHash).toBe(CALIBRATED_T20_MODEL_HASH);
    const rebuilt = rehydrateT20Session(JSON.parse(JSON.stringify(a)), bytes, manifest);
    expect(rebuilt.lastEventHash).toBe(a.lastEventHash);
    expect(rebuilt.setup.versions.model).toBe(CALIBRATED_T20_MODEL_ID);
  });
  it("still rehydrates a V1 save on synthetic-alpha-01", () => {
    const a = play(createT20Session(validateT20MatchSetup(v1Request(3), bytes, manifest)));
    const rebuilt = rehydrateT20Session(JSON.parse(JSON.stringify(a)), bytes, manifest);
    expect(rebuilt.lastEventHash).toBe(a.lastEventHash);
    expect(rebuilt.setup.versions.model).toBe(PROBABILITY_MODEL_ID);
  });
});
