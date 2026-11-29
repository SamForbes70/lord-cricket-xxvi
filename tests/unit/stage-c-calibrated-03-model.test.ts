/**
 * Stage C C7 (aggression balance, owner decision of 29 November 2026): calibrated-t20-03 is calibrated-t20-01 with one
 * added delivery term, the top-level slog's aerial catch risk by phase (docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md).
 * calibrated-t20-01 and calibrated-t20-02 must be unchanged; calibrated-t20-03 must differ from calibrated-t20-01 only in
 * that term and its manifest, and must play exactly as calibrated-t20-01 at aggression 0 to 3.
 */
import { describe, expect, it } from "vitest";
import baseRequest from "../fixtures/generator/base-request.json" with { type: "json" };
import {
  CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_MODEL_ID, GenerateDeliveryRequestSchema,
  type GenerateDeliveryRequest,
} from "@lcxxvi/contracts";
import {
  CALIBRATED_T20_02_DELIVERY_PACK_SHA256, CALIBRATED_T20_02_MODEL_HASH, CALIBRATED_T20_02_PACK_SHA256,
  CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_03_DELIVERY_PACK_SHA256, CALIBRATED_T20_03_MODEL_HASH,
  CALIBRATED_T20_DELIVERY_PACK, CALIBRATED_T20_DELIVERY_PACK_SHA256, CALIBRATED_T20_MODEL_HASH, CALIBRATED_T20_PACK,
  CALIBRATED_T20_PACK_SHA256, CALIBRATED_T20_TACTICS_PACK, CALIBRATED_T20_TACTICS_PACK_SHA256, DELIVERY_STAGE_PACK_SHA256,
  MODEL_PACK_SHA256,
} from "@lcxxvi/data";
import {
  GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, MODEL_REGISTRY, canonicalStateBytes, generateDelivery, registeredModel, sha256Hex,
} from "@lcxxvi/simulation";

const synthetic = GenerateDeliveryRequestSchema.parse(baseRequest);
const as = (modelId: GenerateDeliveryRequest["modelId"], modelHash: string, patch: Partial<GenerateDeliveryRequest["batting"]>, seed: string,
  phase: GenerateDeliveryRequest["phase"] = "T20_EARLY"): GenerateDeliveryRequest => {
  const legalBalls = phase === "T20_EARLY" ? 10 : phase === "T20_MIDDLE" ? 50 : 100;
  return {
    ...synthetic, modelId, modelHash, seed, phase, attemptOrdinal: legalBalls + 2,
    context: { ...synthetic.context, legalBalls, deliveryIndex: legalBalls + 2, ballAgeLegalBalls: legalBalls },
    bowling: { ...synthetic.bowling, variationRating: 70 },
    batting: { ...synthetic.batting, ...patch },
  };
};
const strip = (pack: object, drop: readonly string[]) => Object.fromEntries(Object.entries(pack).filter(([k]) => !drop.includes(k)));
/** The trace and resolution of a delivery, without the model hash that names the model. */
const outcome = (req: GenerateDeliveryRequest) => {
  const d = generateDelivery(req);
  return JSON.stringify({ trace: d.trace, resolution: d.resolution });
};

describe("C7 leaves the earlier models unchanged", () => {
  it("keeps calibrated-t20-01 and calibrated-t20-02 at their pinned hashes, without the C7 term", () => {
    expect([CALIBRATED_T20_PACK_SHA256, CALIBRATED_T20_DELIVERY_PACK_SHA256, CALIBRATED_T20_TACTICS_PACK_SHA256, CALIBRATED_T20_MODEL_HASH]).toEqual([
      "07949faa30bab7713ae2aa6d3e00e6b443c4812fc3bbfb5e3e4e26d4fb680bfa", "2ea31526811177f0a973e4b4612b457d1ba374f8c64b1af34b94585659b388ad",
      "006d7af87aa76d8c64bec76217c510df68447951ab60f9bf8e217e707d63f0e1", "64e09b4b00d2b3b9565a7e18b86e219933487713cbbd2a2b62e24885e6592802",
    ]);
    expect([CALIBRATED_T20_02_PACK_SHA256, CALIBRATED_T20_02_DELIVERY_PACK_SHA256, CALIBRATED_T20_02_MODEL_HASH]).toEqual([
      "188c50996df1cc25976c7f35fbbf36c2d4c11eba1bcfaaaf0bdce6beccacdb6f", "956f0d640253fc3c83fedf83b890095c65dcfa3c542d1bed508c46f3ffc4dd3b",
      "be97f9a991e9263dc392dc0e91e1a70187fc60a21fd2ab85495de4b8b6965444",
    ]);
    for (const id of [CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_02_MODEL_ID])
      expect(Object.hasOwn(MODEL_REGISTRY[id].deliveryPack!, "catchOpportunityTopAggressionPhaseBp")).toBe(false);
  });
});

describe("calibrated-t20-03 (C7)", () => {
  it("is registered with its own pinned chain on calibrated-t20-01's skill and tactics packs", () => {
    const entry = MODEL_REGISTRY[CALIBRATED_T20_03_MODEL_ID];
    expect(entry).toMatchObject({ modelId: CALIBRATED_T20_03_MODEL_ID, modelHash: CALIBRATED_T20_03_MODEL_HASH, gameplay: true });
    // The model for new T20 games (C7); calibrated-t20-01 stays a gameplay model for V2 requests and saves that name it.
    expect([GAMEPLAY_T20_MODEL_ID, GAMEPLAY_T20_MODEL_HASH]).toEqual([CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH]);
    expect(MODEL_REGISTRY[CALIBRATED_T20_MODEL_ID].gameplay).toBe(true);
    expect(MODEL_REGISTRY[CALIBRATED_T20_02_MODEL_ID].gameplay).toBe(false);
    expect(entry.skillPack).toBe(CALIBRATED_T20_PACK);
    expect(entry.deliveryPack).toBe(CALIBRATED_T20_03_DELIVERY_PACK);
    expect(entry.tacticsPack).toBe(CALIBRATED_T20_TACTICS_PACK);
    expect(sha256Hex(canonicalStateBytes(CALIBRATED_T20_03_DELIVERY_PACK))).toBe(CALIBRATED_T20_03_DELIVERY_PACK_SHA256);
    expect(sha256Hex(canonicalStateBytes({ deliveryPackSha256: CALIBRATED_T20_03_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_T20_PACK_SHA256,
      tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256 }))).toBe(CALIBRATED_T20_03_MODEL_HASH);
    expect(new Set([CALIBRATED_T20_03_MODEL_HASH, CALIBRATED_T20_MODEL_HASH, CALIBRATED_T20_02_MODEL_HASH]).size).toBe(3);
    expect(CALIBRATED_T20_03_DELIVERY_PACK.manifest).toMatchObject({
      modelId: CALIBRATED_T20_03_MODEL_ID, packVersion: "LC_CALIBRATED_T20_DELIVERY_V4",
      base: { probabilityPackSha256: MODEL_PACK_SHA256, stagePackSha256: DELIVERY_STAGE_PACK_SHA256, skillPackSha256: CALIBRATED_T20_PACK_SHA256 },
    });
    expect(registeredModel(CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_MODEL_HASH)).toBeNull();
    expect(registeredModel(CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH)).toBeNull();
  });
  it("differs from calibrated-t20-01's delivery pack only in the C7 term and the manifest", () => {
    expect(strip(CALIBRATED_T20_03_DELIVERY_PACK, ["manifest", "catchOpportunityTopAggressionPhaseBp"]))
      .toEqual(strip(CALIBRATED_T20_DELIVERY_PACK, ["manifest"]));
    expect(strip(CALIBRATED_T20_03_DELIVERY_PACK.manifest, ["modelId", "packVersion"]))
      .toEqual(strip(CALIBRATED_T20_DELIVERY_PACK.manifest, ["modelId", "packVersion"]));
    const term = CALIBRATED_T20_03_DELIVERY_PACK.catchOpportunityTopAggressionPhaseBp;
    expect(Object.keys(term).sort()).toEqual(["T20_EARLY", "T20_LATE", "T20_MIDDLE"]);
    for (const v of Object.values(term)) expect(Number.isInteger(v) && v >= 0 && v <= 5000).toBe(true);
    expect(term.T20_EARLY).toBeGreaterThan(0);
  });
  it("plays exactly as calibrated-t20-01 at aggression 0 to 3, in every phase", () => {
    for (const phase of ["T20_EARLY", "T20_MIDDLE", "T20_LATE"] as const)
      for (const aggression of [0, 1, 2, 3])
        for (let s = 0; s < 25; s += 1) {
          const seed = `c7-${phase}-${aggression}-${s}`;
          expect(outcome(as(CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH, { aggression }, seed, phase)))
            .toBe(outcome(as(CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_MODEL_HASH, { aggression }, seed, phase)));
        }
  });
  it("raises only the aerial catch chance of a powerplay slog at aggression 4", () => {
    const chanceMass = (req: GenerateDeliveryRequest) => {
      const d = generateDelivery(req);
      const contact = d.trace.find((t) => t.stageName === "contact")?.selectedCategoryId;
      const chance = d.trace.find((t) => t.stageName === "fielding" && t.address.drawIndex === 0);
      return { contact, mass: chance ? BigInt(chance.categories.find((c) => c.id === "CHANCE")!.mass) : null };
    };
    let aerial = 0, edge = 0;
    for (let s = 0; s < 400 && (aerial < 3 || edge < 1); s += 1) {
      const seed = `c7-top-${s}`;
      const a = chanceMass(as(CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH, { aggression: 4 }, seed));
      const b = chanceMass(as(CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_MODEL_HASH, { aggression: 4 }, seed));
      expect(a.contact).toBe(b.contact);
      if (a.mass === null || b.mass === null) continue;
      if (a.contact === "AERIAL") { aerial += 1; expect(a.mass > b.mass).toBe(true); }
      if (a.contact === "EDGE") { edge += 1; expect(a.mass).toBe(b.mass); }
    }
    expect(aerial).toBeGreaterThanOrEqual(3);
    // The death overs carry no C7 term: an aggression-4 delivery there is calibrated-t20-01's.
    for (let s = 0; s < 25; s += 1) {
      const seed = `c7-late-${s}`;
      expect(outcome(as(CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_03_MODEL_HASH, { aggression: 4 }, seed, "T20_LATE")))
        .toBe(outcome(as(CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_MODEL_HASH, { aggression: 4 }, seed, "T20_LATE")));
    }
  });
});
