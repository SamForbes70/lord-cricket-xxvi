import { z } from "zod";
import { HashSchema, IDSchema } from "./core.js";
import { MatchMomentSetupSchema } from "./match-moment.js";
import { MatchSetupManifestSchema } from "./configuration.js";

/** Additive Pass 07A contracts. Generic WorldPackSchema remains unchanged. */
export const DefaultWorldManifestSchema = z.strictObject({
  worldPackId: z.literal("fictional-eight-01"),
  schemaVersion: z.literal("1.0.0"),
  worldGeneratorVersion: z.literal("LC_FICTIONAL_WORLD_GENERATOR_V1"),
  worldSeed: z.string().min(1).max(256),
  generatorSourceSha256: HashSchema,
  provenanceSourceSha256: HashSchema,
  worldFileSha256: HashSchema,
  worldCanonicalSha256: HashSchema,
  worldByteLength: z.number().int().min(1).max(25_000_000),
  rulesIds: z.array(IDSchema).length(3),
  modelId: z.literal("synthetic-alpha-01"),
  modelHash: HashSchema,
  stagePackId: z.literal("synthetic-alpha-01-delivery-v1"),
  stagePackHash: HashSchema,
  randomId: z.literal("SHA256_COUNTER_V1"),
  variationIds: z.array(IDSchema).min(1),
  provenance: z.literal("FICTIONAL"),
  modelStatus: z.literal("SYNTHETIC_ALPHA"),
  teamIds: z.array(IDSchema).length(8),
  groundIds: z.array(IDSchema).length(8),
  homeGroundIds: z.record(IDSchema, IDSchema),
});
export const T20TeamSelectionSchema = z.strictObject({
  teamId: IDSchema,
  playerIds: z.array(IDSchema).length(11),
  captainId: IDSchema,
  keeperId: IDSchema,
});
/** Fixed setup-time asset hashes, never accept a mutable or later runtime substitute. */
export const T20MatchSetupRequestSchema = z.strictObject({
  setup: MatchSetupManifestSchema,
  worldFileSha256: HashSchema,
  worldCanonicalSha256: HashSchema,
  rulesHash: HashSchema,
  modelHash: HashSchema,
  stagePackHash: HashSchema,
  setupVersion: z.literal("LC_T20_SETUP_V1"),
  selectedTeams: z.tuple([T20TeamSelectionSchema, T20TeamSelectionSchema]),
});
/**
 * Gameplay model V2 (owner decision, 29 November 2026): a T20 setup request that names a registered gameplay model other
 * than synthetic-alpha-01 in `setup.modelId` and `modelHash`. The shape is V1's; the version identifier is what lets
 * a reader tell that the model is chosen by the request, not fixed by the world manifest. V1 requests keep meaning
 * synthetic-alpha-01 for ever, and every V1 save, archive and corpus fixture is unchanged.
 */
export const T20_SETUP_V2_VERSION = "LC_T20_SETUP_V2" as const;
export const T20MatchSetupRequestV2Schema = T20MatchSetupRequestSchema.extend({
  setupVersion: z.literal(T20_SETUP_V2_VERSION),
});
/**
 * ADR 048 (owner decisions of 3 and 4 December 2026): a T20 set-up request that names the registered T20 exhibition model
 * (`calibrated-t20-04`) in `setup.modelId` and `modelHash`. The shape is V1's; the version identifier says the request
 * names that model. V2 keeps naming only the models it always named (approved for every T20 path), so no V2 request,
 * save or export can name calibrated-t20-04, and V1 keeps meaning synthetic-alpha-01 for ever.
 */
export const T20_SETUP_V3_VERSION = "LC_T20_SETUP_V3" as const;
export const T20MatchSetupRequestV3Schema = T20MatchSetupRequestSchema.extend({
  setupVersion: z.literal(T20_SETUP_V3_VERSION),
});
/**
 * ADR 051: a T20 set-up request that names calibrated-t20-05 (bowling speed, stamina and the bowler's choice of ball). The
 * shape is V1's. V2 and V3 keep naming only the models they always named.
 */
export const T20_SETUP_V4_VERSION = "LC_T20_SETUP_V4" as const;
export const T20MatchSetupRequestV4Schema = T20MatchSetupRequestSchema.extend({
  setupVersion: z.literal(T20_SETUP_V4_VERSION),
});
/** ADR 052: V4 with the match's unusual moment and its consequence, or word that it has none. calibrated-t20-05 only, played by LC_T20_MATCH_V5. */
export const T20_SETUP_V5_VERSION = "LC_T20_SETUP_V5" as const;
export const T20MatchSetupRequestV5Schema = T20MatchSetupRequestSchema.extend({
  setupVersion: z.literal(T20_SETUP_V5_VERSION),
  moment: MatchMomentSetupSchema,
});
export const AnyT20MatchSetupRequestSchema = z.discriminatedUnion("setupVersion", [
  T20MatchSetupRequestSchema,
  T20MatchSetupRequestV2Schema,
  T20MatchSetupRequestV3Schema,
  T20MatchSetupRequestV4Schema,
  T20MatchSetupRequestV5Schema,
]);
export type T20MatchSetupRequestV2 = z.infer<typeof T20MatchSetupRequestV2Schema>;
export type T20MatchSetupRequestV3 = z.infer<typeof T20MatchSetupRequestV3Schema>;
export type T20MatchSetupRequestV4 = z.infer<typeof T20MatchSetupRequestV4Schema>;
export type T20MatchSetupRequestV5 = z.infer<typeof T20MatchSetupRequestV5Schema>;
export type AnyT20MatchSetupRequest = z.infer<typeof AnyT20MatchSetupRequestSchema>;
export type DefaultWorldManifest = z.infer<typeof DefaultWorldManifestSchema>;
export type T20TeamSelection = z.infer<typeof T20TeamSelectionSchema>;
export type T20MatchSetupRequest = z.infer<typeof T20MatchSetupRequestSchema>;
/** Pass 10 / M5A ODI setup uses the same XI selection shape with a distinct version boundary. */
export const ODIMatchSetupRequestSchema = z.strictObject({
  setup: MatchSetupManifestSchema,
  worldFileSha256: HashSchema,
  worldCanonicalSha256: HashSchema,
  rulesHash: HashSchema,
  modelHash: HashSchema,
  stagePackHash: HashSchema,
  setupVersion: z.literal("LC_ODI_SETUP_V1"),
  selectedTeams: z.tuple([T20TeamSelectionSchema, T20TeamSelectionSchema]),
});
export type ODIMatchSetupRequest = z.infer<typeof ODIMatchSetupRequestSchema>;
/**
 * Calibrated one-day model release (owner decisions of 1 and 3 December 2026; ADR 045): a one-day set-up request that
 * names the registered one-day gameplay model (`calibrated-odi-01`) in `setup.modelId` and `modelHash`. The shape is
 * V1's; the version identifier says the model is chosen by the request, not fixed by the world manifest. V1 requests
 * keep meaning synthetic-alpha-01 for ever, and every V1 save, archive and fixture is unchanged.
 */
export const ODI_SETUP_V2_VERSION = "LC_ODI_SETUP_V2" as const;
export const ODIMatchSetupRequestV2Schema = ODIMatchSetupRequestSchema.extend({
  setupVersion: z.literal(ODI_SETUP_V2_VERSION),
});
/** ADR 052: V2 with the match's unusual moment and its consequence, or word that it has none. calibrated-odi-01 only, played by LC_ODI_MATCH_V2. */
export const ODI_SETUP_V3_VERSION = "LC_ODI_SETUP_V3" as const;
export const ODIMatchSetupRequestV3Schema = ODIMatchSetupRequestSchema.extend({
  setupVersion: z.literal(ODI_SETUP_V3_VERSION),
  moment: MatchMomentSetupSchema,
});
export const AnyODIMatchSetupRequestSchema = z.discriminatedUnion("setupVersion", [
  ODIMatchSetupRequestSchema,
  ODIMatchSetupRequestV2Schema,
  ODIMatchSetupRequestV3Schema,
]);
export type ODIMatchSetupRequestV2 = z.infer<typeof ODIMatchSetupRequestV2Schema>;
export type ODIMatchSetupRequestV3 = z.infer<typeof ODIMatchSetupRequestV3Schema>;
export type AnyODIMatchSetupRequest = z.infer<typeof AnyODIMatchSetupRequestSchema>;


/** Pass 11 / M5B red-ball setup boundary. */
export const Red5MatchSetupRequestSchema = z.strictObject({
  setup: MatchSetupManifestSchema,
  worldFileSha256: HashSchema, worldCanonicalSha256: HashSchema, rulesHash: HashSchema, modelHash: HashSchema, stagePackHash: HashSchema,
  setupVersion: z.literal("LC_RED5_SETUP_V1"),
  selectedTeams: z.tuple([T20TeamSelectionSchema, T20TeamSelectionSchema]),
});
export type Red5MatchSetupRequest = z.infer<typeof Red5MatchSetupRequestSchema>;
/** ADR 052: V1 with the match's unusual moment and its consequence, or word that it has none. Played by LC_RED5_MATCH_V2. */
export const RED5_SETUP_V2_VERSION = "LC_RED5_SETUP_V2" as const;
export const Red5MatchSetupRequestV2Schema = Red5MatchSetupRequestSchema.extend({
  setupVersion: z.literal(RED5_SETUP_V2_VERSION),
  moment: MatchMomentSetupSchema,
});
export const AnyRed5MatchSetupRequestSchema = z.discriminatedUnion("setupVersion", [Red5MatchSetupRequestSchema, Red5MatchSetupRequestV2Schema]);
export type Red5MatchSetupRequestV2 = z.infer<typeof Red5MatchSetupRequestV2Schema>;
export type AnyRed5MatchSetupRequest = z.infer<typeof AnyRed5MatchSetupRequestSchema>;
