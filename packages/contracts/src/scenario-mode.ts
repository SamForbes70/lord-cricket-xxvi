import { z } from "zod";
import { CounterSchema, FormatSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { CALIBRATED_ODI_01_MODEL_ID, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_MODEL_ID } from "./probability.js";

/**
 * Stage 12: fictional scenario challenges (docs/ROADMAP_AND_AI_GUIDE.md).
 *
 * A challenge is a match on the frozen fictional world with a fixed seed. The worker plays the match forward with the
 * engines' own deterministic fixture autopilot until `checkpoint` is reached, checks that the reached state matches the
 * declared checkpoint exactly, and only then hands the match to the player. Nothing is staged by hand: every ball before
 * the checkpoint was produced by the authoritative engine. Scenario matches are ordinary exhibition saves; no career
 * state, fixture or statistic ever reads them.
 */
export const SCENARIO_CHALLENGE_SCHEMA_ID = "LC_SCENARIO_CHALLENGE_V1" as const;
export const SCENARIO_RECORD_LEDGER_SCHEMA_ID = "LC_SCENARIO_RECORD_LEDGER_V1" as const;

export const ScenarioDifficultySchema = z.enum(["STANDARD", "HARD", "ELITE"]);

/** WIN: the player's team must win. AVOID_DEFEAT: a win, tie or draw completes the challenge. */
export const ScenarioObjectiveSchema = z.enum(["WIN", "AVOID_DEFEAT"]);

/** The state the fast-forward must reach: the first moment the given innings has at least `legalBalls` legal balls. */
export const ScenarioCheckpointSchema = z.strictObject({
  inningsIndex: CounterSchema.max(3),
  legalBalls: CounterSchema.max(3000),
  /** Pinned engine output at the checkpoint. A mismatch means the engine or pack changed, so the start is refused. */
  revision: PositiveCounterSchema,
  battingTeamId: IDSchema,
  runs: CounterSchema.max(2000),
  wickets: CounterSchema.max(10),
  targetToWin: PositiveCounterSchema.max(2000).nullable(),
});

export const ScenarioChallengeSchema = z.strictObject({
  schemaId: z.literal(SCENARIO_CHALLENGE_SCHEMA_ID),
  scenarioId: IDSchema,
  title: z.string().min(1).max(80),
  format: FormatSchema,
  difficulty: ScenarioDifficultySchema,
  sourceType: z.literal("FICTIONAL_CURATED"),
  /** Fixed match seed. The player's own decisions after the checkpoint decide the rest. */
  seed: z.string().min(1).max(256),
  /** Fixed match id. The engines' random stream is keyed by seed and match id, so both are part of the recipe. */
  matchId: IDSchema,
  /** Home then away. Each side plays the world's suggested XI. */
  teamIds: z.tuple([IDSchema, IDSchema]),
  groundId: IDSchema,
  playerTeamId: IDSchema,
  objective: ScenarioObjectiveSchema,
  objectiveSummary: z.string().min(1).max(160),
  briefing: z.string().min(1).max(480),
  checkpoint: ScenarioCheckpointSchema,
});

/**
 * Rollout step 2 (docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md): a T20 challenge played on a registered
 * gameplay model other than synthetic-alpha-01. V1's fields, plus `modelId`: the model its checkpoint was produced on and
 * the match is played on. A V1 challenge means synthetic-alpha-01, as before. Because the challenge hash covers the whole
 * definition, a V2 challenge never shares personal bests with a V1 challenge of the same id.
 */
export const SCENARIO_CHALLENGE_V2_SCHEMA_ID = "LC_SCENARIO_CHALLENGE_V2" as const;
export const ScenarioChallengeV2Schema = z.strictObject({
  ...ScenarioChallengeSchema.shape,
  schemaId: z.literal(SCENARIO_CHALLENGE_V2_SCHEMA_ID),
  format: z.literal("T20"),
  modelId: z.enum([CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_03_MODEL_ID]),
});

/**
 * One-day rollout, remaining paths (docs/decisions/ADR-047-GAMEPLAY-MODEL-ONE-DAY-REMAINING.md): a one-day challenge
 * played on the one-day gameplay model. V1's fields, plus `modelId: "calibrated-odi-01"` (the model its checkpoint was
 * produced on and the match is played on) and `odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2"`: the one-day autopilot
 * that plays both sides to the checkpoint, because the model and the one-day autopilot V2 go together (owner decision of
 * 3 December 2026, section 4; ADR 046). A new version, because V2 is T20 only and names only T20 models; widening it would
 * change what an existing V2 definition may mean. Its hash differs from the V1 definition of the same id, so it starts
 * its personal bests afresh.
 */
export const SCENARIO_CHALLENGE_V3_SCHEMA_ID = "LC_SCENARIO_CHALLENGE_V3" as const;
export const ScenarioChallengeV3Schema = z.strictObject({
  ...ScenarioChallengeSchema.shape,
  schemaId: z.literal(SCENARIO_CHALLENGE_V3_SCHEMA_ID),
  format: z.literal("ODI"),
  modelId: z.literal(CALIBRATED_ODI_01_MODEL_ID),
  odiAutopilotPolicyId: z.literal("LC_ODI_FIXTURE_CAPTAIN_V2"),
});
export const AnyScenarioChallengeSchema = z.discriminatedUnion("schemaId", [ScenarioChallengeSchema, ScenarioChallengeV2Schema, ScenarioChallengeV3Schema]);

export const ScenarioOutcomeSchema = z.enum(["COMPLETED", "FAILED"]);

/** Personal bests for one challenge, keyed by the exact challenge definition it was played against. */
export const ScenarioPersonalBestSchema = z.strictObject({
  scenarioId: IDSchema,
  challengeSha256: HashSchema,
  attempts: PositiveCounterSchema,
  completions: CounterSchema,
  failures: CounterSchema,
  /** Best completing margin: wickets in hand for a chase, runs for a defence. Null until a completion has a margin. */
  bestMarginType: z.enum(["RUNS", "WICKETS", "INNINGS"]).nullable(),
  bestMarginValue: PositiveCounterSchema.nullable(),
  lastOutcome: ScenarioOutcomeSchema.nullable(),
});

/**
 * One scenario match. Counted when it starts and scored once, when its managed lineage (the auto save or its recovered
 * copy) completes; manual copies and imports are never scored. The objective is copied here so a later pack change
 * cannot change how an earlier attempt is judged.
 */
export const ScenarioAttemptSchema = z.strictObject({
  gameId: IDSchema,
  scenarioId: IDSchema,
  challengeSha256: HashSchema,
  playerTeamId: IDSchema,
  objective: ScenarioObjectiveSchema,
  outcome: ScenarioOutcomeSchema.nullable(),
  resultText: z.string().min(1).max(160).nullable(),
});

export const ScenarioRecordLedgerSchema = z
  .strictObject({
    schemaId: z.literal(SCENARIO_RECORD_LEDGER_SCHEMA_ID),
    records: z.array(ScenarioPersonalBestSchema).max(256),
    /** The most recent attempts, oldest first. Older ones drop off; their counts stay in `records`. */
    attempts: z.array(ScenarioAttemptSchema).max(64),
  })
  .superRefine((ledger, ctx) => {
    const records = new Set(ledger.records.map((r) => `${r.scenarioId}:${r.challengeSha256}`));
    if (records.size !== ledger.records.length) ctx.addIssue({ code: "custom", message: "SCENARIO_RECORD_DUPLICATE" });
    if (new Set(ledger.attempts.map((a) => a.gameId)).size !== ledger.attempts.length)
      ctx.addIssue({ code: "custom", message: "SCENARIO_ATTEMPT_DUPLICATE" });
    for (const r of ledger.records)
      if (r.completions + r.failures > r.attempts) ctx.addIssue({ code: "custom", message: "SCENARIO_RECORD_COUNTS" });
    for (const a of ledger.attempts)
      if ((a.outcome === null) !== (a.resultText === null)) ctx.addIssue({ code: "custom", message: "SCENARIO_ATTEMPT_RESULT" });
  });

export type ScenarioDifficulty = z.infer<typeof ScenarioDifficultySchema>;
export type ScenarioObjective = z.infer<typeof ScenarioObjectiveSchema>;
export type ScenarioCheckpoint = z.infer<typeof ScenarioCheckpointSchema>;
export type ScenarioChallengeV1 = z.infer<typeof ScenarioChallengeSchema>;
export type ScenarioChallengeV2 = z.infer<typeof ScenarioChallengeV2Schema>;
export type ScenarioChallengeV3 = z.infer<typeof ScenarioChallengeV3Schema>;
/** Any version. Code that needs the model reads `modelId` on V2 and V3; V1 is synthetic-alpha-01. */
export type ScenarioChallenge = ScenarioChallengeV1 | ScenarioChallengeV2 | ScenarioChallengeV3;
export type ScenarioOutcome = z.infer<typeof ScenarioOutcomeSchema>;
export type ScenarioPersonalBest = z.infer<typeof ScenarioPersonalBestSchema>;
export type ScenarioAttempt = z.infer<typeof ScenarioAttemptSchema>;
export type ScenarioRecordLedger = z.infer<typeof ScenarioRecordLedgerSchema>;
