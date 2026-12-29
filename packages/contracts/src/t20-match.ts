import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, MatchResultSchema, BattingPlanSchema, BowlingPlanSchema } from "./core.js";
/** Pass 07B additive protocols: older 91 schema names and identifiers are unchanged. */
export const T20_MATCH_VERSION = "LC_T20_MATCH_V1" as const;
export const T20_EVENT_CHAIN_VERSION = "LC_T20_EVENT_CHAIN_V1" as const;
export const T20_CONDITIONS_VERSION = "LC_T20_CONDITIONS_V1" as const;
export const T20MatchExecutionManifestSchema = z.strictObject({
  engine: z.literal(T20_MATCH_VERSION), eventChain: z.literal(T20_EVENT_CHAIN_VERSION),
  conditionPolicy: z.literal(T20_CONDITIONS_VERSION), conditionPolicyHash: HashSchema,
  setupHash: HashSchema, worldHash: HashSchema, rulesHash: HashSchema,
  modelHash: HashSchema, stagePackHash: HashSchema, randomVersion: z.literal("SHA256_COUNTER_V1"),
  scoringVersion: z.literal("LC_SCORING_V1"), probabilityVersion: z.literal("LC_INTEGER_PROBABILITY_V1"),
});
/**
 * ADR 051: the engine of calibrated-t20-05 matches. Beside V1 it charges stamina by each ball's speed and effort (conditions
 * V2), lets the bowler choose the ball, and writes one BALL_RECORDED event after every delivery (ball-record.ts). V2 and V3 are
 * skipped because imported-squad matches already use LC_T20_MATCH_ROSTER_V2 and V3. The commands, the event chain, the
 * receipts and the state's shape are V1's, and every V1 match is read and replayed exactly as before.
 */
export const T20_MATCH_V4_VERSION = "LC_T20_MATCH_V4" as const;
export const T20_CONDITIONS_V2_VERSION = "LC_T20_CONDITIONS_V2" as const;
export const T20MatchExecutionManifestV4Schema = T20MatchExecutionManifestSchema.extend({
  engine: z.literal(T20_MATCH_V4_VERSION), conditionPolicy: z.literal(T20_CONDITIONS_V2_VERSION),
});
/** ADR 052: V4 with one unusual moment that counts, fixed by the set-up and written as one MOMENT_OCCURRED event (match-moment.ts). Everything else is V4's. */
export const T20_MATCH_V5_VERSION = "LC_T20_MATCH_V5" as const;
export const T20MatchExecutionManifestV5Schema = T20MatchExecutionManifestV4Schema.extend({ engine: z.literal(T20_MATCH_V5_VERSION) });
/** Any engine's manifest: what a session holds. */
export const AnyT20MatchExecutionManifestSchema = z.discriminatedUnion("engine", [T20MatchExecutionManifestSchema, T20MatchExecutionManifestV4Schema, T20MatchExecutionManifestV5Schema]);
export const T20CommandSchema = z.discriminatedUnion("kind", [
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("CONFIRM_TEAMS"),payload:z.strictObject({})}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("CALL_TOSS"),payload:z.strictObject({teamId:IDSchema,call:z.enum(["HEADS","TAILS"])})}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("CHOOSE_INNINGS"),payload:z.strictObject({teamId:IDSchema,choice:z.enum(["BAT","BOWL"])})}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("SET_BATTER"),payload:z.strictObject({teamId:IDSchema,playerId:IDSchema})}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("SET_BOWLER"),payload:z.strictObject({teamId:IDSchema,bowlerId:IDSchema})}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("SET_FIELD"),payload:z.strictObject({teamId:IDSchema,fieldSlots:z.array(z.strictObject({slotId:IDSchema,playerId:IDSchema})).length(9)})}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("SET_BATTING_PLAN"),payload:BattingPlanSchema}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("SET_BOWLING_PLAN"),payload:BowlingPlanSchema}),
  z.strictObject({commandId:IDSchema,expectedRevision:CounterSchema,actorId:IDSchema,kind:z.literal("ADVANCE"),payload:z.strictObject({scope:z.enum(["DELIVERY","OVER"])})}),
]);
export const T20MatchEventSchema = z.strictObject({
  version:z.literal(T20_EVENT_CHAIN_VERSION),sequence:CounterSchema.min(1),commandId:IDSchema,
  type:IDSchema,payload:z.json(),previousHash:HashSchema,stateHash:HashSchema,eventHash:HashSchema,
});
export const T20CommandReceiptSchema = z.strictObject({
  commandId:IDSchema,committedRevision:CounterSchema.min(1),fromSequence:CounterSchema.min(1),toSequence:CounterSchema.min(1),lastEventHash:HashSchema,
});
export const T20EventChainManifestSchema = z.strictObject({
  version:z.literal(T20_EVENT_CHAIN_VERSION),genesisHash:HashSchema,finalEventHash:HashSchema,
  finalStateHash:HashSchema,eventCount:CounterSchema,executionManifestHash:HashSchema,
});
export const T20ScorecardSchema=z.strictObject({
  matchId:IDSchema,innings:z.array(z.strictObject({battingTeamId:IDSchema,bowlingTeamId:IDSchema,runs:CounterSchema,wickets:CounterSchema,legalBalls:CounterSchema,overs:z.string(),extras:z.strictObject({wides:CounterSchema,noBalls:CounterSchema,byes:CounterSchema,legByes:CounterSchema,penalties:CounterSchema}),batting:z.record(IDSchema,z.strictObject({runs:CounterSchema,ballsFaced:CounterSchema,fours:CounterSchema,sixes:CounterSchema,dismissed:z.boolean()})),bowling:z.record(IDSchema,z.strictObject({runsConceded:CounterSchema,legalBalls:CounterSchema,wickets:CounterSchema,maidens:CounterSchema})),fallOfWickets:z.array(z.strictObject({playerId:IDSchema,runs:CounterSchema,legalBalls:CounterSchema,sequence:CounterSchema})),targetToWin:CounterSchema.nullable()})).length(2),result:MatchResultSchema,
});
export type T20Command=z.infer<typeof T20CommandSchema>;
export type T20MatchEvent=z.infer<typeof T20MatchEventSchema>;
export type T20CommandReceipt=z.infer<typeof T20CommandReceiptSchema>;
export type T20MatchExecutionManifest=z.infer<typeof T20MatchExecutionManifestSchema>;
export type T20MatchExecutionManifestV4=z.infer<typeof T20MatchExecutionManifestV4Schema>;
export type T20MatchExecutionManifestV5=z.infer<typeof T20MatchExecutionManifestV5Schema>;
export type AnyT20MatchExecutionManifest=z.infer<typeof AnyT20MatchExecutionManifestSchema>;
export type T20Scorecard=z.infer<typeof T20ScorecardSchema>;
export const T20ReplayCaseSchema=z.strictObject({
  caseId:IDSchema,seed:z.string().min(1).max(256),teamIds:z.tuple([IDSchema,IDSchema]),groundId:IDSchema,
  modelId:z.literal("synthetic-alpha-01"),rulesId:z.literal("LC_T20_01"),
  stagePackId:z.literal("synthetic-alpha-01-delivery-v1"),
  fixtureCaptainPolicyId:z.literal("LC_FIXTURE_CAPTAIN_V1"),
  expectedFinalEventHash:HashSchema.nullable(),expectedScorecardSha256:HashSchema.nullable(),
  oracleStatus:z.enum(["NOT_AUTHORED_UNTIL_PASS_07B","GENERATED_FROM_PRODUCTION_NOT_INDEPENDENT"]),
});
export type T20ReplayCase=z.infer<typeof T20ReplayCaseSchema>;
