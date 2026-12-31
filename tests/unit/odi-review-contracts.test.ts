import { describe, expect, it } from "vitest";
import { AnyODIMatchExecutionManifestSchema, AnyODIMatchSetupRequestSchema, ODI_EVENT_CHAIN_VERSION, ODICommandSchema, T20CommandSchema } from "@lcxxvi/contracts";
import { ODIAppealEventSchema, ODICommandV3Schema, ODIMatchExecutionManifestV3Schema, ODIMatchSetupRequestV4Schema, ODIReviewEventSchema, ODIReviewNoteSchema, ODIReviewStateSchema, type ODIAppealEvent } from "@lcxxvi/contracts/odi-review";
import { readBallPlaces, T20_REVIEW_OUTCOMES, T20AppealEventSchema, T20ReviewEventSchema, T20ReviewNoteSchema, verdictOf, type BallPlaces, type T20ReviewEvidence } from "@lcxxvi/contracts/t20-review";
import { createStateHasher, executeODICommand, odiFixtureAutopilotStep, rehydrateODISession, replayODIEvents, validateODIMatchSetup } from "@lcxxvi/simulation";
import { requestV3, startV2, startV3, worldBytes, worldManifest } from "../../scripts/step13/umpires/odi-review-game.js";

/** ADR 053: the one-day shapes, and that nothing older takes them. The umpires, places and evidence are T20's (t20-review-contracts.test.ts). */
const answer = { commandId: "c-1", expectedRevision: 0, actorId: "USER:team-01", kind: "REVIEW_DECISION", payload: { teamId: "team-01", review: true } } as const;
const appeal: ODIAppealEvent = {
  type: "APPEAL_DECIDED", version: "LC_ODI_REVIEW_RECORD_V1", attemptOrdinal: 260, inningsIndex: 0, legalBallsBefore: 251, kind: "LBW", strikerId: "p001", bowlerId: "p021",
  umpire: "perpetua", onField: "OUT", reviewTeamId: "team-01", reviewsLeft: 2, feeling: "SURE",
};
const plumb: BallPlaces = { pitch: { distanceMm: 6000, lineMm: -10 }, impact: { distanceMm: 1200, lineMm: 0, heightMm: 300 }, stumps: { lineMm: 4, heightMm: 350 } };
const lbw = (places: BallPlaces): T20ReviewEvidence => ({ kind: "LBW", edge: false, length: "GOOD", places, readings: readBallPlaces(places) });
const missing = { ...plumb, stumps: { lineMm: 200, heightMm: 350 } }, clipping = { ...plumb, stumps: { lineMm: 130, heightMm: 350 } };
const review = (more: object) => ({ type: "REVIEW_DECIDED", version: "LC_ODI_REVIEW_RECORD_V1", attemptOrdinal: 260, inningsIndex: 0, onField: "OUT", outcome: "OVERTURNED", evidence: lbw(missing), final: "NOT_OUT", reviewsLeft: 2, ...more });
const takes = (more: object) => ODIReviewEventSchema.safeParse(review(more)).success;
const note = { version: "LC_ODI_REVIEW_NOTE_V1", kind: "LBW", onField: "OUT", feeling: "SURE", reviewsLeft: 1, side: "BATTING", battingPlace: 3, inningsIndex: 1, runs: 80, wickets: 2, ballsLeft: 260, target: 261, umpireForm: "BOLD" } as const;

describe("what is older refuses what is new", () => {
  it("the answer to a review is a command of V3 alone, and V3 takes every older command", () => {
    expect(ODICommandV3Schema.parse(answer)).toEqual(answer);
    for (const older of [ODICommandSchema, T20CommandSchema]) expect(older.safeParse(answer).success).toBe(false);
    const v2 = startV2(3, 520);
    expect(() => executeODICommand(v2, answer)).toThrow();
    expect(ODICommandV3Schema.parse(odiFixtureAutopilotStep(v2))).toEqual(ODICommandSchema.parse(odiFixtureAutopilotStep(v2)));
    expect(ODICommandV3Schema.options).toHaveLength(ODICommandSchema.options.length + 1);
  });
  it("the set-up and the manifest", () => {
    const setup = requestV3(3, 520), manifest = startV3(3, 520).executionManifest;
    expect(ODIMatchSetupRequestV4Schema.safeParse(setup).success).toBe(true); expect(AnyODIMatchSetupRequestSchema.safeParse(setup).success).toBe(false);
    expect(() => validateODIMatchSetup(setup, worldBytes, worldManifest)).toThrow();
    expect(AnyODIMatchSetupRequestSchema.safeParse({ ...setup, setupVersion: "LC_ODI_SETUP_V3" }).success).toBe(false);
    for (const key of ["umpires", "moment"]) expect(ODIMatchSetupRequestV4Schema.safeParse({ ...setup, [key]: undefined }).success).toBe(false);
    expect(ODIMatchExecutionManifestV3Schema.safeParse(manifest).success).toBe(true); expect(AnyODIMatchExecutionManifestSchema.safeParse(manifest).success).toBe(false);
    expect(manifest).toMatchObject({ engine: "LC_ODI_MATCH_V3", reviewPolicy: "LC_ODI_REVIEW_POLICY_V1" });
  });
  it("an older match does not know the two events, and an older save does not take the set-up", () => {
    const s = startV2(3, 520), hasher = createStateHasher(), stateHash = hasher.hash(s.core);
    for (const payload of [appeal, review({})]) {
      const eventHash = hasher.hash([ODI_EVENT_CHAIN_VERSION, 1, "c-1", payload.type, payload, s.genesisHash, stateHash]);
      expect(() => replayODIEvents(s.setup, [{ version: ODI_EVENT_CHAIN_VERSION, sequence: 1, commandId: "c-1", type: payload.type, payload, previousHash: s.genesisHash, stateHash, eventHash } as never])).toThrow("LC_ODI_UNKNOWN_EVENT");
    }
    expect(() => rehydrateODISession({ ...s, setup: { ...s.setup, setupVersion: "LC_ODI_SETUP_V4", umpires: startV3(3, 520).setup.umpires } }, worldBytes, worldManifest)).toThrow("LC_ODI_SAVE_SETUP");
  });
  it("a T20 record is not a one-day one, nor the other way round", () => {
    expect(T20AppealEventSchema.safeParse(appeal).success).toBe(false); expect(T20ReviewEventSchema.safeParse(review({})).success).toBe(false); expect(T20ReviewNoteSchema.safeParse(note).success).toBe(false);
    expect(ODIAppealEventSchema.safeParse({ ...appeal, version: "LC_T20_REVIEW_RECORD_V1" }).success).toBe(false); expect(takes({ version: "LC_T20_REVIEW_RECORD_V1" })).toBe(false);
  });
});

describe("the one-day records", () => {
  it("count to 300 balls", () => {
    expect(ODIAppealEventSchema.parse(appeal)).toEqual(appeal);
    expect([299, 300].map((legalBallsBefore) => ODIAppealEventSchema.safeParse({ ...appeal, legalBallsBefore }).success)).toEqual([true, false]);
    expect([0, 1, 300, 301].map((ballsLeft) => ODIReviewNoteSchema.safeParse({ ...note, ballsLeft }).success)).toEqual([false, true, true, false]);
  });
  it("a match that waits holds the appeal and nothing about the answer", () => {
    const held = { reviewsLeft: { "team-01": 2, "team-02": 1 }, pending: appeal };
    expect(ODIReviewStateSchema.parse(held)).toEqual(held);
    for (const leak of [{ evidence: lbw(missing) }, { readings: readBallPlaces(missing) }, { edge: true }, { final: "NOT_OUT" }, { traceHash: "a".repeat(64) }]) {
      expect(ODIAppealEventSchema.safeParse({ ...appeal, ...leak }).success, JSON.stringify(leak)).toBe(false);
      expect(ODIReviewStateSchema.safeParse({ ...held, ...leak }).success, JSON.stringify(leak)).toBe(false);
    }
  });
  it("a computer captain is told only what everybody can see", () => {
    expect(ODIReviewNoteSchema.parse(note)).toEqual(note);
    for (const wrong of [{ evidence: lbw(missing) }, { verdict: "NOT_OUT" }, { clearMistakesBp: 1800 }, { seed: "s" }, { teamId: "team-01" }, { side: "BOWLING" }, { target: null }, { reviewsLeft: 0 }]) expect(ODIReviewNoteSchema.safeParse({ ...note, ...wrong }).success, JSON.stringify(wrong)).toBe(false);
  });
  it("one outcome fits each decision and piece of evidence, and the final decision follows from it", () => {
    for (const evidence of [lbw(plumb), lbw(missing), lbw(clipping), { kind: "CAUGHT_BEHIND", edge: true } as const, { kind: "CAUGHT_BEHIND", edge: false } as const]) for (const onField of ["OUT", "NOT_OUT"] as const) {
      const verdict = verdictOf(evidence), fits = T20_REVIEW_OUTCOMES.filter((outcome) => ["OUT", "NOT_OUT"].some((final) => [0, 1, 2].some((reviewsLeft) => takes({ evidence, onField, outcome, final, reviewsLeft }))));
      expect(fits).toEqual(["NOT_REVIEWED", "NO_REVIEWS_LEFT", verdict === "UMPIRES_CALL" ? verdict : verdict === onField ? "STRUCK_DOWN" : "OVERTURNED"]);
      expect(takes({ evidence, onField, outcome: "NOT_REVIEWED", reviewsLeft: 1, final: onField === "OUT" ? "NOT_OUT" : "OUT" })).toBe(false);
    }
    const good = lbw(plumb) as Extract<T20ReviewEvidence, { kind: "LBW" }>;
    expect(takes({ evidence: { ...good, readings: { ...good.readings, wickets: "MISSING" } } })).toBe(false);
  });
});
