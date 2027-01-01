import type { DecisionRecommendation } from "./recommendation.js";
import { z } from "zod";
import type { MatchAnalytics } from "@lcxxvi/projections";
import type {
  AudioCue,
  CommentaryEntry,
  InMatchTacticalAssistantView,
  LiveFieldPresentation,
  MatchAwardRecord,
} from "@lcxxvi/contracts";
import type { SaveSummary } from "@lcxxvi/persistence";
import type { MatchUmpireId, T20AppealEvent, T20ReviewEvent, T20ReviewEvidence, UmpireForm } from "@lcxxvi/contracts/t20-review";
import type { ODIAppealEvent, ODIReviewEvent } from "@lcxxvi/contracts/odi-review";
import {
  T20CommandSchema,
  ODICommandSchema,
  Red5CommandSchema,
  T20TeamSelectionSchema,
  NewGameWorldCopySchema,
  StagedRosterPackSchema,
  DelegationCategorySchema,
  DirectiveSheetV2Schema,
  RedBallTacticalProfileSchema,
  SuperOverCommandSchema,
  TournamentFixtureSchema,
  CareerGameplayModelIdSchema,
  CALIBRATED_ODI_01_MODEL_ID,
  type NewGameWorldCopy,
  type StagedRosterPack,
  type SuperOverRoundSummary,
  type DelegationJournal,
  type DirectiveAppliedEntry,
  type DirectiveSheet,
  type T20Command,
  type ODICommand,
  type T20Scorecard,
  type ODIScorecard,
  type Red5Scorecard,
  type Red5Command,
  type InningsLedger,
  type BowlingPlan,
  type MatchConditionDelta,
  CALIBRATED_T20_05_MODEL_ID,
  CALIBRATED_T20_06_MODEL_ID,
  MatchMomentSetupSchema,
  StartingTirednessSchema,
} from "@lcxxvi/contracts";
import { EXHIBITION_T20_MODEL_ID, GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_T20_MODEL_ID, MODEL_REGISTRY, type DeliveryInspection } from "@lcxxvi/simulation";
import { DELIVERY_INSPECTOR_VERSION } from "@lcxxvi/simulation/inspector";

export const UI_VERSION = "LC_T20_UI_V2" as const;
// Shared build identity. No seed, setup object, random service or private diagnostics cross this boundary.
export const PINS = Object.freeze({
  engine: "LC_T20_MATCH_V1",
  eventChain: "LC_T20_EVENT_CHAIN_V1",
  worldHash: "f4cbe33f4a2ea41385143cc03ab6d64e94a356f8af75e30483a68de87bdca252",
  rulesHash: "7c67aec8e3aef8be7b849775d83bad64847338e03326848ec1f1d0d99c6fa745",
  modelHash: "d47d5caca955b7a374b0052d712b1674bca6d855e222194ce9f0587d8580b7ab",
  stagePackHash:
    "34efa3037702e44a134ea38b414eab3e97c6f79f10b3e5458bc2ab05412e5d7a",
});

export const ODI_PINS = Object.freeze({
  engine: "LC_ODI_MATCH_V1",
  eventChain: "LC_ODI_EVENT_CHAIN_V1",
  worldHash: PINS.worldHash,
  rulesHash: "81f8ec39a793e3761dac2d477a7fc7d4981df2e69b262e88160cb93141c28ee5",
  modelHash: PINS.modelHash,
  stagePackHash: PINS.stagePackHash,
});


export const RED5_PINS = Object.freeze({
  engine: "LC_RED5_MATCH_V1",
  eventChain: "LC_RED5_EVENT_CHAIN_V1",
  worldHash: PINS.worldHash,
  rulesHash: "819b388b1947f71c6228b21680687472760bfcf4a872f0f41cc9508e65928800",
  modelHash: PINS.modelHash,
  stagePackHash: PINS.stagePackHash,
});
export const RED5_ARCHIVE_PINS = Object.freeze({
  engine: RED5_PINS.engine,eventChain:RED5_PINS.eventChain,random:"SHA256_COUNTER_V1",model:"synthetic-alpha-01",modelHash:RED5_PINS.modelHash,rules:"LC_RED5_01",rulesHash:RED5_PINS.rulesHash,worldHash:RED5_PINS.worldHash,
});
/** ADR 052: the pins of a five-day match with an LC_RED5_SETUP_V2 set-up (archive V18). */
export const RED5_MOMENT_ARCHIVE_PINS = Object.freeze({ ...RED5_ARCHIVE_PINS, engine: "LC_RED5_MATCH_V2" });

export const ARCHIVE_PINS = Object.freeze({
  engine: PINS.engine,
  eventChain: PINS.eventChain,
  random: "SHA256_COUNTER_V1",
  model: "synthetic-alpha-01",
  modelHash: PINS.modelHash,
  rules: "LC_T20_01",
  rulesHash: PINS.rulesHash,
  worldHash: PINS.worldHash,
});
/**
 * Rollout step 2 (docs/GAMEPLAY_MODEL_V2_2026-11-29.md): the pins of a standalone T20 match that recorded a registered
 * gameplay model other than synthetic-alpha-01. Only the model and its hash differ from ARCHIVE_PINS. An export of such
 * a match is written as LC_ARCHIVE_V6_GAMEPLAY_MODEL and never under ARCHIVE_PINS (docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md).
 */
export type T20ArchivePinSet = Readonly<{ [K in keyof typeof ARCHIVE_PINS]: string }>;
export const GAMEPLAY_ARCHIVE_PINS: readonly T20ArchivePinSet[] = Object.freeze(
  Object.values(MODEL_REGISTRY)
    // ADR 048: calibrated-t20-04's exhibitions (archive V11) are standalone T20 matches too.
    // ADR 051: and calibrated-t20-05's (archive V15), which another engine plays.
    .filter((entry) => (entry.gameplay || entry.t20ExhibitionGameplay || entry.modelId === CALIBRATED_T20_05_MODEL_ID) && entry.format === "T20" && entry.modelId !== ARCHIVE_PINS.model)
    .map((entry): T20ArchivePinSet => Object.freeze({ ...ARCHIVE_PINS, ...(entry.bowlingPack ? { engine: "LC_T20_MATCH_V4" } : {}), model: entry.modelId, modelHash: entry.modelHash })),
);
/** The same pins for a match that another engine plays. */
const playedBy = <P extends object>(pins: readonly P[], engine: string): readonly P[] => Object.freeze(pins.map((p): P => Object.freeze({ ...p, engine })));
/** ADR 052: the pins of a match with an LC_T20_SETUP_V5 set-up (archive V16): the same model, played by the next engine. */
export const T20_MOMENT_ARCHIVE_PINS: readonly T20ArchivePinSet[] = playedBy(GAMEPLAY_ARCHIVE_PINS.filter((p) => p.engine === "LC_T20_MATCH_V4"), "LC_T20_MATCH_V5");
/** ADR 053: the pins of a match with an LC_T20_SETUP_V6 set-up (archive V19), played by the engine after that. */
export const T20_REVIEW_ARCHIVE_PINS: readonly T20ArchivePinSet[] = playedBy(T20_MOMENT_ARCHIVE_PINS, "LC_T20_MATCH_V6");
/** The archive pins a standalone T20 match's own record names: ARCHIVE_PINS, or its registered gameplay model's. */
export function t20ArchivePinsFor(versions: { model: string; modelHash: string }, setupVersion?: string): T20ArchivePinSet {
  if (versions.model === ARCHIVE_PINS.model && versions.modelHash === ARCHIVE_PINS.modelHash) return ARCHIVE_PINS;
  const pins = (setupVersion === "LC_T20_SETUP_V6" ? T20_REVIEW_ARCHIVE_PINS : setupVersion === "LC_T20_SETUP_V5" ? T20_MOMENT_ARCHIVE_PINS : GAMEPLAY_ARCHIVE_PINS).find((p) => p.model === versions.model && p.modelHash === versions.modelHash);
  if (!pins) throw new Error("ARCHIVE_MODEL_UNSUPPORTED");
  return pins;
}
export const ODI_ARCHIVE_PINS = Object.freeze({
  engine: ODI_PINS.engine,
  eventChain: ODI_PINS.eventChain,
  random: "SHA256_COUNTER_V1",
  model: "synthetic-alpha-01",
  modelHash: ODI_PINS.modelHash,
  rules: "LC_ODI_01",
  rulesHash: ODI_PINS.rulesHash,
  worldHash: ODI_PINS.worldHash,
});
/**
 * ADR 045: the pins of a standalone one-day match on the registered one-day gameplay model (calibrated-odi-01). Only the
 * model and its hash differ from ODI_ARCHIVE_PINS. An export of such a match is written as
 * LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL and never under ODI_ARCHIVE_PINS.
 */
export type ODIArchivePinSet = Readonly<{ [K in keyof typeof ODI_ARCHIVE_PINS]: string }>;
export const ODI_GAMEPLAY_ARCHIVE_PINS: readonly ODIArchivePinSet[] = Object.freeze(
  Object.values(MODEL_REGISTRY)
    .filter((entry) => entry.format === "ODI" && entry.oneDayGameplay)
    .map((entry): ODIArchivePinSet => Object.freeze({ ...ODI_ARCHIVE_PINS, model: entry.modelId, modelHash: entry.modelHash })),
);
/** ADR 052: the pins of a match with an LC_ODI_SETUP_V3 set-up (archive V17): the same model, played by the next engine. */
export const ODI_MOMENT_ARCHIVE_PINS: readonly ODIArchivePinSet[] = playedBy(ODI_GAMEPLAY_ARCHIVE_PINS, "LC_ODI_MATCH_V2");
/** ADR 053: the pins of a match with an LC_ODI_SETUP_V4 set-up (archive V20), played by the engine after that. */
export const ODI_REVIEW_ARCHIVE_PINS: readonly ODIArchivePinSet[] = playedBy(ODI_MOMENT_ARCHIVE_PINS, "LC_ODI_MATCH_V3");
/** The archive pins a standalone one-day match's own record names: ODI_ARCHIVE_PINS, or its one-day gameplay model's. */
export function odiArchivePinsFor(versions: { model: string; modelHash: string }, setupVersion?: string): ODIArchivePinSet {
  if (versions.model === ODI_ARCHIVE_PINS.model && versions.modelHash === ODI_ARCHIVE_PINS.modelHash) return ODI_ARCHIVE_PINS;
  const pins = (setupVersion === "LC_ODI_SETUP_V4" ? ODI_REVIEW_ARCHIVE_PINS : setupVersion === "LC_ODI_SETUP_V3" ? ODI_MOMENT_ARCHIVE_PINS : ODI_GAMEPLAY_ARCHIVE_PINS).find((p) => p.model === versions.model && p.modelHash === versions.modelHash);
  if (!pins) throw new Error("ARCHIVE_MODEL_UNSUPPORTED");
  return pins;
}
const base = {
  version: z.literal(UI_VERSION),
  requestId: z.string().regex(/^ui-[0-9]+$/),
  expectedRevision: z.number().int().nonnegative(),
};
const careerFixtureShape = {
  saveId: z.string().min(1).max(160),
  seasonId: z.string().min(1).max(128),
  scheduleSha256: z.string().regex(/^[a-f0-9]{64}$/),
  fixtureId: z.string().min(1).max(128),
  fixtureOrdinal: z.number().int().min(0).max(55),
  roundNumber: z.number().int().min(1).max(14),
  matchDayDate: z.iso.date(),
  homeTeamId: z.string().min(1).max(128),
  awayTeamId: z.string().min(1).max(128),
  groundId: z.string().min(1).max(128),
  matchId: z.string().min(1).max(128),
  matchGameId: z.string().min(1).max(128),
  matchSeed: z.string().min(1).max(256),
  selections: z.tuple([T20TeamSelectionSchema, T20TeamSelectionSchema]),
  careerStateSha256: z.string().regex(/^[a-f0-9]{64}$/),
  managedTeamId: z.string().min(1).max(128).optional(),
};
export const CAREER_LAUNCH_V5_LIFECYCLE_MODEL = "LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL" as const;
/** Plan step 5, stage 4C: a tier fixture of a three-tier career (world state V9). */
export const CAREER_LAUNCH_V6_TIERED = "LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED" as const;
/** Stage 7B: a three-tier launch as the page holds it (no roster pack; see the V7 entry below). */
export const CAREER_LAUNCH_V7_TIERED_PAGE = "LC_CAREER_USER_MATCH_LAUNCH_V7_TIERED_PAGE" as const;
/**
 * ADR 054: a tier fixture of a world state V27 career, on the ball-choice model with umpires and reviews. V8 is V6 with the
 * moment and the starting tiredness the career gave the match, and V9 is V7 with the player's own side's tiredness and a hash of the rest (tiered-launch.ts). V6 and V7 name no such model and have no place for a moment.
 */
export const CAREER_LAUNCH_V8_TIERED_REVIEWS = "LC_CAREER_USER_MATCH_LAUNCH_V8_TIERED_REVIEWS" as const;
export const CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE = "LC_CAREER_USER_MATCH_LAUNCH_V9_TIERED_REVIEWS_PAGE" as const;
const tieredReviewsShape = {
  modelId: z.literal(CALIBRATED_T20_06_MODEL_ID), modelHash: z.string().regex(/^[a-f0-9]{64}$/), tierId: z.enum(["tier-1", "tier-2", "tier-3"]), moment: MatchMomentSetupSchema,
  /** Owner item 407: who starts it tired, and how tired, from the season's own results. */
  startingTiredness: StartingTirednessSchema,
};
const { moment: _kept, ...tieredReviewsPageShape } = tieredReviewsShape;
void _kept;
export const CareerFixtureLaunchSchema = z.discriminatedUnion("launchVersion", [
  z.strictObject({ ...careerFixtureShape, launchVersion: z.literal("LC_CAREER_USER_MATCH_LAUNCH_V1") }),
  z.strictObject({ ...careerFixtureShape, launchVersion: z.literal("LC_CAREER_USER_MATCH_LAUNCH_V2"), worldCopy: NewGameWorldCopySchema }),
  z.strictObject({ ...careerFixtureShape, launchVersion: z.literal("LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER"), rosterPack: StagedRosterPackSchema }),
  z.strictObject({
    ...careerFixtureShape,
    launchVersion: z.literal("LC_CAREER_USER_MATCH_LAUNCH_V4_LIFECYCLE"),
    rosterPack: StagedRosterPackSchema,
    worldCopy: NewGameWorldCopySchema.optional(),
  }),
  /**
   * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): a fixture of a lifecycle season state V3. V4's
   * fields plus the season's gameplay model and hash; the match is an LC_T20_ROSTER_SETUP_V3 match on that model.
   */
  z.strictObject({
    ...careerFixtureShape,
    launchVersion: z.literal(CAREER_LAUNCH_V5_LIFECYCLE_MODEL),
    rosterPack: StagedRosterPackSchema,
    worldCopy: NewGameWorldCopySchema.optional(),
    modelId: CareerGameplayModelIdSchema,
    modelHash: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  /** Stage 4C: V5's fields (no world copy) plus the tier; the three-tier career checks the finished match itself. */
  z.strictObject({
    ...careerFixtureShape,
    launchVersion: z.literal(CAREER_LAUNCH_V6_TIERED),
    rosterPack: StagedRosterPackSchema,
    modelId: CareerGameplayModelIdSchema,
    modelHash: z.string().regex(/^[a-f0-9]{64}$/),
    tierId: z.enum(["tier-1", "tier-2", "tier-3"]),
  }),
  /**
   * Plan step 7, stage 7B (owner items 61, 65, 85 and 86): the page's copy of a V6 launch. V6's fields without the
   * roster pack (every player's true skills), with the SHA-256 of the pack's canonical JSON in its place. The page,
   * session storage and the durable binding hold only this; the match worker gets the pack itself (from the career
   * worker through a message port, or from the match's own save) and checks it against the hash. Nothing in it is
   * wider than V6; V6 still parses and is still read.
   */
  z.strictObject({
    ...careerFixtureShape,
    launchVersion: z.literal(CAREER_LAUNCH_V7_TIERED_PAGE),
    rosterPackSha256: z.string().regex(/^[a-f0-9]{64}$/),
    modelId: CareerGameplayModelIdSchema,
    modelHash: z.string().regex(/^[a-f0-9]{64}$/),
    tierId: z.enum(["tier-1", "tier-2", "tier-3"]),
  }),
  z.strictObject({ ...careerFixtureShape, ...tieredReviewsShape, launchVersion: z.literal(CAREER_LAUNCH_V8_TIERED_REVIEWS), rosterPack: StagedRosterPackSchema }),
  z.strictObject({ ...careerFixtureShape, ...tieredReviewsPageShape, launchVersion: z.literal(CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE), rosterPackSha256: z.string().regex(/^[a-f0-9]{64}$/), keptSha256: z.string().regex(/^[a-f0-9]{64}$/) }),
]);
/** A launch whose match is a roster match (an imported-roster career V3, a lifecycle career V4 or V5). */
export function careerLaunchRosterPack(launch: CareerFixtureLaunch | null | undefined): StagedRosterPack | null {
  return launch && (launch.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER" || launch.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V4_LIFECYCLE" ||
    launch.launchVersion === CAREER_LAUNCH_V5_LIFECYCLE_MODEL || launch.launchVersion === CAREER_LAUNCH_V6_TIERED || launch.launchVersion === CAREER_LAUNCH_V8_TIERED_REVIEWS) ? launch.rosterPack : null;
}
/** The world copy whose names a launch shows: V2's, or a lifecycle launch's optional one. */
export function careerLaunchWorldCopy(launch: CareerFixtureLaunch | null | undefined): NewGameWorldCopy | null {
  if (!launch) return null;
  if (launch.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V2") return launch.worldCopy;
  if (launch.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V4_LIFECYCLE" || launch.launchVersion === CAREER_LAUNCH_V5_LIFECYCLE_MODEL) return launch.worldCopy ?? null;
  return null;
}
/** The gameplay model a launch names (V5 to V9); null means synthetic-alpha-01. */
export function careerLaunchGameplayModel(launch: CareerFixtureLaunch | null | undefined): { modelId: string; modelHash: string } | null {
  return launch?.launchVersion === CAREER_LAUNCH_V5_LIFECYCLE_MODEL || launch?.launchVersion === CAREER_LAUNCH_V6_TIERED || launch?.launchVersion === CAREER_LAUNCH_V7_TIERED_PAGE ||
    launch?.launchVersion === CAREER_LAUNCH_V8_TIERED_REVIEWS || launch?.launchVersion === CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE
    ? { modelId: launch.modelId, modelHash: launch.modelHash } : null;
}
/** The career screen a launch returns to (stage 4C adds the three-tier career). */
export function careerLaunchRoute(launch: CareerFixtureLaunch | null | undefined): "#career" | "#roster-career" | "#tiered-career" {
  return launch?.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER" ? "#roster-career" : launch?.launchVersion === CAREER_LAUNCH_V6_TIERED || launch?.launchVersion === CAREER_LAUNCH_V7_TIERED_PAGE ||
    launch?.launchVersion === CAREER_LAUNCH_V8_TIERED_REVIEWS || launch?.launchVersion === CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE ? "#tiered-career" : "#career";
}

/**
 * ADR 053: the answer to a review, as the page sends it. The same shape as in T20CommandV6Schema, which the engine checks it with;
 * written here so that the page need not carry that file.
 */
const ReviewAnswerSchema = z.strictObject({
  kind: z.literal("REVIEW_DECISION"), payload: z.strictObject({ teamId: z.string().min(1).max(128), review: z.boolean() }),
  commandId: z.string().min(1).max(128), expectedRevision: z.number().int().nonnegative(), actorId: z.string().min(1).max(160),
});
export const ADVANCE_WITH_CAPTAINS_VERSION = "LC_ADVANCE_WITH_CAPTAINS_V1" as const;
export const RequestSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...base, type: z.literal("BOOT"), fresh: z.boolean().optional(), careerFixture: CareerFixtureLaunchSchema.nullable().optional() }),
  z.strictObject({
    ...base,
    type: z.literal("START"),
    format: z.enum(["T20", "ODI", "RED_BALL"]).default("T20"),
    selections: z.tuple([T20TeamSelectionSchema, T20TeamSelectionSchema]),
    groundId: z.string().min(1),
    careerFixture: CareerFixtureLaunchSchema.nullable().optional(),
    worldCopy: NewGameWorldCopySchema.nullable().optional(),
    rosterPack: StagedRosterPackSchema.nullable().optional(),
    /**
     * Rollout step 2: a standalone T20 exhibition (quick, guided or custom match, or a T20 scenario challenge) names
     * the gameplay model here and is set up through an LC_T20_SETUP_V2 request. Absent means synthetic-alpha-01
     * (LC_T20_SETUP_V1), as before. Refused with a career fixture, an imported roster or another format.
     * ADR 045: a standalone one-day exhibition with the world's clubs names the one-day gameplay model
     * (calibrated-odi-01) and is set up through an LC_ODI_SETUP_V2 request. Each controller accepts only its own
     * format's model. Not persisted: this is a page-to-worker message.
     * ADR 048: a new standalone T20 exhibition with the world's clubs names calibrated-t20-04 (EXHIBITION_T20_MODEL_ID)
     * and is set up through an LC_T20_SETUP_V3 request; a T20 scenario challenge or an imported-roster exhibition keeps
     * calibrated-t20-03.
     * ADR 051: and from then on calibrated-t20-05, through an LC_T20_SETUP_V4 request. The page no longer names calibrated-t20-04.
     * ADR 052: a new match on calibrated-t20-05 is set up through an LC_T20_SETUP_V5 request, which fixes its unusual moment.
     * ADR 053: and from then on through an LC_T20_SETUP_V6 request, which fixes its umpires too.
     * So is a new one-day match between the world's clubs on calibrated-odi-01, through LC_ODI_SETUP_V3.
     * ADR 053: with umpires who can be wrong it is an LC_ODI_SETUP_V4 request (controller-odi.ts, `startWithReviews`).
     */
    model: z.enum([GAMEPLAY_T20_MODEL_ID, EXHIBITION_T20_MODEL_ID, CALIBRATED_T20_05_MODEL_ID, GAMEPLAY_ODI_MODEL_ID]).optional(),
    /** ADR 052: the guided first match, which has no unusual moment. */
    guided: z.literal(true).optional(),
    /** ADR 052: a one-day scenario challenge, which stays on LC_ODI_SETUP_V2, the engine its checkpoint was made with. */
    scenario: z.literal(true).optional(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("COMMAND"),
    origin: z.enum(["HUMAN", "AI"]),
    command: z.union([T20CommandSchema, ODICommandSchema, Red5CommandSchema, ReviewAnswerSchema]),
  }),
  z.strictObject({ ...base, type: z.literal("AI_STEP"), clubStyle: z.boolean().optional(), matchAware: z.boolean().optional(), teamId: z.string().min(1).max(128), delegated: z.boolean().optional(), redBallProfile: RedBallTacticalProfileSchema.optional() }),
  /**
   * Directive 03 (docs/pavilion/UNIFIED_ADVANCE.md): every advancement mode. The worker asks the computer seats for
   * their commands before every ball and after the last, then bowls one delivery, until the scope ends or a decision
   * is the player's. Each engine command is committed on its own, as a COMMAND would be.
   */
  z.strictObject({
    ...base,
    type: z.literal("ADVANCE_WITH_CAPTAINS"),
    advanceVersion: z.literal(ADVANCE_WITH_CAPTAINS_VERSION),
    scope: z.enum(["DELIVERY", "OVER"]),
    aiTeamId: z.string().min(1).max(128).nullable(),
    matchAware: z.boolean(),
    clubStyle: z.boolean(),
    /** ADR 053: this is part of playing several overs at once, which stops for a review only when the player's side is sure (decision 377). */
    several: z.literal(true).optional(),
  }),
  /** Asks a running ADVANCE_WITH_CAPTAINS to stop before its next ball. Handled at once, outside the request queue. */
  z.strictObject({ ...base, type: z.literal("STOP_ADVANCE"), targetRequestId: z.string().regex(/^ui-[0-9]+$/) }),
  /**
   * ADR 051: which side the computer captains from now on (null: neither). The worker keeps that side's plans and advice from
   * the page of a calibrated-t20-05 match, so it is told at the change, not at the next ball. Nothing is saved.
   */
  z.strictObject({ ...base, type: z.literal("COMPUTER_SIDE"), aiTeamId: z.string().min(1).max(128).nullable() }),
  z.strictObject({ ...base, type: z.literal("SET_DELEGATION"), teamId: z.string().min(1).max(128), expectedDelegationRevision: z.number().int().nonnegative(), categories: z.array(DelegationCategorySchema).max(10).refine(values => new Set(values).size === values.length), redBallProfile: RedBallTacticalProfileSchema.optional() }),
  /**
   * P1 item 3, stage 1 (docs/design/TACTICAL_DIRECTIVES.md): a side's standing orders, the whole sheet. Only for a T20
   * match whose save has a directive journal (a standalone T20 exhibition started by this build). Appended to the
   * journal at the current match revision; the orders are applied before each following ball. ADR 049: the sheet may
   * carry the bowling-line and death-yorker orders, accepted only in a calibrated-t20-04 match (the worker checks).
   */
  z.strictObject({ ...base, type: z.literal("SET_DIRECTIVES"), teamId: z.string().min(1).max(128), sheet: DirectiveSheetV2Schema }),
  z.strictObject({ ...base, type: z.literal("VERIFY") }),
  z.strictObject({ ...base, type: z.literal("CHECK_SEEDED_WEATHER") }),
  z.strictObject({ ...base, type: z.literal("REBUILD_ANALYTICS") }),
  /**
   * P1 item 2 (docs/design/DELIVERY_INSPECTOR.md): explain one recorded delivery of the open T20 or one-day match. Read
   * only: the worker replays the recorded events before the ball and answers with a DeliveryInspection. It commits
   * nothing, changes no state, revision or save, and is never sent by a computer captain. Not persisted.
   */
  z.strictObject({ ...base, type: z.literal("INSPECT_DELIVERY"), inspectorVersion: z.literal(DELIVERY_INSPECTOR_VERSION), sequence: z.number().int().positive() }),
  z.strictObject({ ...base, type: z.literal("CANCEL_ANALYTICS"), targetRequestId: z.string().regex(/^ui-[0-9]+$/) }),
  z.strictObject({ ...base, type: z.literal("PREVIEW_DIAGNOSTIC"), includeSeed: z.boolean().optional() }),
  z.strictObject({ ...base, type: z.literal("EXPORT_DIAGNOSTIC"), sha256: z.string().regex(/^[a-f0-9]{64}$/) }),
  z.strictObject({ ...base, type: z.literal("LIST_SAVES") }),
  z.strictObject({
    ...base,
    type: z.literal("MANUAL_SAVE"),
    title: z.string().trim().min(1).max(80),
  }),
  z.strictObject({
    ...base,
    type: z.literal("LOAD_SAVE"),
    saveId: z.string().min(1).max(160),
  }),
  z.strictObject({
    ...base,
    type: z.literal("DELETE_SAVE"),
    saveId: z.string().min(1).max(160),
  }),
  z.strictObject({
    ...base,
    type: z.literal("EXPORT_SAVE"),
    saveId: z.string().min(1).max(160).nullable(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("IMPORT_SAVE"),
    archive: z.instanceof(Uint8Array),
  }),
  /** Stage 14: super overs for a tied T20 or one-day exhibition. START opens them; AI lets the tactical captain decide for its side. */
  z.strictObject({
    ...base,
    type: z.literal("SUPER_OVER"),
    action: z.discriminatedUnion("kind", [
      z.strictObject({ kind: z.literal("START") }),
      z.strictObject({ kind: z.literal("COMMAND"), command: SuperOverCommandSchema }),
      z.strictObject({ kind: z.literal("AI"), teamId: z.string().min(1).max(128) }),
    ]),
  }),
  /**
   * Stage 15 (owner decision 10a): starts, or resumes, the player's tournament fixture as an exhibition match with the
   * fixture's fixed seed and ids. The Tournaments screen reads the finished match back from its save.
   */
  z.strictObject({
    ...base,
    type: z.literal("TOURNAMENT_START"),
    format: z.enum(["T20", "ODI"]),
    runId: z.string().min(1).max(128),
    runSeed: z.string().min(1).max(128),
    fixture: TournamentFixtureSchema,
    /**
     * Owner direction, 18 November 2026: a tour or auctioned run's fixture is played on its generated roster, with
     * the two XIs the tournament fields. Both are present or both absent.
     */
    rosterPack: StagedRosterPackSchema.optional(),
    selections: z.tuple([T20TeamSelectionSchema, T20TeamSelectionSchema]).optional(),
    /**
     * Rollout step 5 (ADR 038): the gameplay model the stored run records (a V2 run's T20 model, or, from ADR 046, a V3
     * run's one-day model). Absent for a synthetic-alpha-01 run. The worker checks it against the registry and the
     * format, and starts the match on it.
     */
    model: z.strictObject({ modelId: z.union([CareerGameplayModelIdSchema, z.literal(CALIBRATED_ODI_01_MODEL_ID)]), modelHash: z.string().regex(/^[a-f0-9]{64}$/) }).optional(),
  }),
  /** Stage 12: starts a curated scenario challenge from its checkpoint. Replaces a non-career active match. */
  z.strictObject({ ...base, type: z.literal("SCENARIO_START"), scenarioId: z.string().min(1).max(128) }),
  /** Re-associates a restored match with its career fixture from the durable binding. Never resets state. */
  z.strictObject({ ...base, type: z.literal("RECOVER_MANAGED") }),
  /**
   * Stage 7B: asked of a match worker the three-tier career starts for the purpose (no match open in it). Rebuilds the
   * finished match of a pending three-tier binding from its durable save and sends the completed session (true skills)
   * through the message port sent with the request, to the career worker, never to the page. The reply says only
   * whether the match is complete.
   */
  z.strictObject({ ...base, type: z.literal("TIERED_SETTLE"), matchGameId: z.string().min(1).max(128), careerSaveId: z.string().min(1).max(160) }),
  /** Releases a pending career binding so the match is kept as a plain exhibition. */
  z.strictObject({ ...base, type: z.literal("ABANDON_MANAGED") }),
  /** Tries to take the writer lease again after it expired, then reloads the durable save. */
  z.strictObject({ ...base, type: z.literal("RETRY_WRITER") }),
  /** Best-effort release of the writer lease when the page is hidden for good. Not required for correctness. */
  z.strictObject({ ...base, type: z.literal("RELEASE_WRITER") }),
]);
export type Request = z.infer<typeof RequestSchema>;
export type Selection = z.infer<typeof T20TeamSelectionSchema>;
export type Action = (T20Command | ODICommand | Red5Command) extends infer C
  ? C extends T20Command | ODICommand | Red5Command
    ? Pick<C, "kind" | "payload">
    : never
  : never;
export type PublicPlayer = {
  id: string;
  name: string;
  role: string;
  style: string | null;
  canBowl: boolean;
  batHand?: "L" | "R";
};
export type Catalog = {
  teams: {
    id: string;
    name: string;
    players: PublicPlayer[];
    suggested: Selection;
    /** The eleven offered for a calibrated-t20-05 match, where it differs. */
    suggestedT2005?: Selection;
  }[];
  grounds: { id: string; name: string; seamBp?: number; turnBp?: number }[];
};
export type Candidate = { id: string; name: string; reason: string; batting?: { power:number; rotation:number; defence:number }; recommended?: true;
  /** The facts for the choice's card, and why the computer captain chose the recommended one (pick-cards.ts). Display only. */
  card?: import("./player-facts.js").PlayerCard; why?: string };
/**
 * ADR 053: what the page knows of a match's umpires and reviews. A finished appeal has its evidence only when somebody reviewed
 * it or when the decision was a clear mistake; an umpire has a grade and never a number.
 */
/** An appeal of a T20 match or of a one-day match: the two records differ only in their version. */
export type PendingAppeal = T20AppealEvent | ODIAppealEvent;
export type SeenAppeal = Readonly<{ /** The place of the review in the match's events. The ball is the next one. */ sequence: number; appeal: PendingAppeal; review: Omit<T20ReviewEvent | ODIReviewEvent, "evidence"> & Readonly<{ evidence: T20ReviewEvidence | null }> }>;
export type UmpireCard = Readonly<{ id: MatchUmpireId; form: UmpireForm }>;
export type MatchReviewsView = Readonly<{
  umpires: Readonly<{ ends: readonly [UmpireCard, UmpireCard]; upstairs: UmpireCard }>;
  /** Unsuccessful reviews each side has left in this innings. */
  left: Readonly<Record<string, number>>;
  /** The appeal the match waits for an answer to: only what everybody at the ground can see. */
  pending: PendingAppeal | null;
  seen: readonly SeenAppeal[];
}>;
export type View = {
  /** The model the match's own setup records (`versions.model`). Display only. */
  modelId?: string;
  captainNotes?: Record<string, string>;
  fatigueBp?: Record<string,number>;
  format: "T20" | "ODI" | "RED_BALL";
  revision: number;
  phase: string;
  nextDecision: string;
  decisionTeamId: string | null;
  teams: {
    id: string;
    name: string;
    captainId: string;
    keeperId: string;
    playerIds: string[];
    colours?: [string, string];
  }[];
  names: Record<string, string>;
  hands: Record<string, "L" | "R">;
  /** LC_PLAYER_IDENTITY_V1, T20 only: each player's style as a batter and as a bowler, from the match's ratings. Derived for display. */
  playingStyles?: Record<string, { batting: import("@lcxxvi/projections").PlayingStyle; bowling: import("@lcxxvi/projections").PlayingStyle }>;
  ground: string;
  /** Stage 9A (A3): the live pitch the engine holds and the ground's starting numbers. Derived for display, never saved. */
  livePitch?: { seamBp: number; turnBp: number; wearPoints: number; startSeamBp: number; startTurnBp: number; /** The pitch's own seam help, when a damp ball gets less of it (ADR 052). */ groundSeamBp?: number };
  innings: InningsLedger[];
  activeIndex: number;
  candidates: Candidate[];
  /** On a batter or bowler question: the bowler now on, or the batter on strike. Display only, never saved. */
  matchup?: import("./player-facts.js").Matchup | null;
  /** The two batters and the bowler, for their cards. Display only, never saved. */
  studies?: Record<string, import("./player-study.js").PlayerStudy>;
  /** The computer captain's choice on each other open decision (shown as "Recommended"; the player decides). */
  recommendation?: DecisionRecommendation;
  bowlingPlan: BowlingPlan | null;
  battingPlans: Record<
    string,
    { aggression: number; intent: "NORMAL" | "ROTATE" | "PROTECT" }
  >;
  fieldSlots: { slotId: string; playerId: string }[];
  positions: string[];
  matchId?: string;
  /** ADR 052: the unusual moment the match's own events record, or null until there is one. Absent when the match's engine has none. */
  moment?: import("./moment-words.js").ToldMoment | null;
  /** ADR 053: absent when the match's umpires are never wrong. */
  reviews?: MatchReviewsView;
  advanceReason: string;
  commentary: CommentaryEntry[];
  audioCues?: AudioCue[];
  scorecard: T20Scorecard | ODIScorecard | Red5Scorecard | null;
  analytics?: MatchAnalytics | null;
  tacticalAssistant?: InMatchTacticalAssistantView | null;
  fieldPresentation?: LiveFieldPresentation | null;
  matchAward?: MatchAwardRecord | null;
  /** LC_POST_MATCH_ANALYSIS_V2, completed T20 matches only: derived from the event chain, commands, scorecard and the
   * setup's recorded versions. Never saved. */
  postMatchAnalysis?: import("@lcxxvi/projections").PostMatchAnalysisV2 | null;
  /** The contest between bat and ball (duel-view.ts), only in a match that records its balls: calibrated-t20-05. */
  duel?: import("./duel-view.js").DuelView;
  resultText: string | null;
  eventCount: number;
  lastEventHash: string;
  redBall?: {
    day: number;
    localSeconds: number;
    clockPhase?: string;
    /** Lost to rain. */
    delaySecondsToday?: number;
    /** Lost to the match's unusual moment, when it was today (ADR 052). */
    momentSecondsToday?: number;
    finalHourActive: boolean;
    finalHourBallsRemaining: number;
    followOnEnforced: boolean;
    newBallAvailable: boolean;
    declared: boolean[];
    pitchWearPoints?: number;
    seamBp?: number;
    turnBp?: number;
    atSafeWeatherBoundary?: boolean;
    forecast?: {
      outlook: "CLEAR" | "UNSETTLED" | "WET";
      rainRiskBand: "LOW" | "MODERATE" | "HIGH";
      estimatedRainChanceRangePct: readonly [number, number];
      summaryText: string;
    } | null;
  } | null;
};
export type Verification = {
  revision: number;
  eventsSha256: string;
  scorecardSha256: string;
  eventCount: number;
  replay: true;
  resimulation: true;
  humanRequests: number;
  systemAutopilotRequests: number;
};
export type PersistenceView = {
  saveId: string | null;
  durableRevision: number | null;
  savedAt: string | null;
  readOnly: boolean;
  /** The open match was recovered from an older checkpoint into a new slot; stays true while it is played on. */
  recovered: boolean;
  recoveredFromGeneration: number | null;
  saves: SaveSummary[];
};
export type CareerMatchResult = {
  resultVersion: "LC_CAREER_USER_MATCH_RESULT_V1";
  seasonId: string;
  scheduleSha256: string;
  fixtureId: string;
  matchId: string;
  fixtureOrdinal: number;
  roundNumber: number;
  matchDayDate: string;
  homeTeamId: string;
  awayTeamId: string;
  selectedTeams: [Selection, Selection];
  scorecard: T20Scorecard;
  scorecardSha256: string;
  finalEventHash: string;
  sourceCompletionSha256: string;
  conditionDelta: MatchConditionDelta;
  completedSession?: unknown;
};

export type CareerFixtureLaunch = z.infer<typeof CareerFixtureLaunchSchema>;
export type ManagedStatus = "PENDING" | "APPLIED" | "ABANDONED";
/** Stage 14: super-over status for a tied T20 exhibition. */
export type SuperOverView = {
  rulesId: "LC_T20_SUPER_OVER_01" | "LC_ODI_SUPER_OVER_01";
  started: boolean;
  phase: "AWAITING_LINEUP" | "READY" | "COMPLETE" | "NOT_STARTED";
  rounds: SuperOverRoundSummary[];
  pending: { teamId: string; decision: "BATTERS" | "BOWLER" } | null;
  /** For the pending decision: the players that may be chosen, and how many batters to name. */
  choices: { id: string; name: string; facts: string }[];
  battersToName: number;
  current: {
    battingTeamId: string;
    bowlingTeamId: string;
    strikerId: string | null;
    nonStrikerId: string | null;
    bowlerId: string | null;
    runs: number;
    wickets: number;
    legalBalls: number;
    targetToWin: number | null;
    balls: string[];
  } | null;
  winnerTeamId: string | null;
  completionReason: "WON" | "NO_ELIGIBLE_PLAYERS" | null;
  names: Record<string, string>;
};
/** Stage 12: the scenario challenge the active match belongs to, if any. */
export type ScenarioStatus = {
  scenarioId: string;
  title: string;
  format: "T20" | "ODI" | "RED_BALL";
  difficulty: "STANDARD" | "HARD" | "ELITE";
  objectiveSummary: string;
  briefing: string;
  playerTeamId: string;
  opponentTeamId: string;
  outcome: "COMPLETED" | "FAILED" | null;
  resultText: string | null;
};
/**
 * The stored tournament run and fixture the active match belongs to, found by the worker from stored data (the run, its
 * competition and its auction), so it survives a reload. Page-worker protocol only; never persisted.
 */
export type TournamentBinding = {
  runId: string;
  competitionId: string;
  fixtureId: string;
  /** The fixture's teams, home first. */
  teamIds: [string, string];
  /** The team the player bid for in the run's stored auction, when it is one of the fixture's teams; otherwise null. */
  auctionPlayerTeamId: string | null;
};
export type Response = {
  version: typeof UI_VERSION;
  requestId: string;
  revision: number;
  pins: typeof PINS;
  catalog: Catalog | null;
  view: View | null;
  error: string | null;
  verification: Verification | null;
  persistence?: PersistenceView;
  archive?: Uint8Array | null;
  careerResult?: CareerMatchResult | null;
  rosterCareerSession?: unknown;
  /** Set by RECOVER_MANAGED: the validated launch restored from the durable binding, or null when none applies. */
  careerFixture?: CareerFixtureLaunch | null;
  /** Set when the active match is a tied T20 exhibition that may go to super overs. */
  superOver?: SuperOverView | null;
  /** Set when the active match is a scenario challenge. */
  scenario?: ScenarioStatus | null;
  /** Set when the active match is a fixture of a stored tournament run. */
  tournament?: TournamentBinding | null;
  /** Status of the durable binding for the active match, when one exists. */
  managedStatus?: ManagedStatus | null;
  /** On BOOT and restores: the highest committed ui-N id, so the page can start its ids above it. */
  commandIdFloor?: number;
  acknowledgement?: { commandId: string; committedRevision: number; fromSequence: number; toSequence: number; lastEventHash: string };
  /** Set on the reply to ADVANCE_WITH_CAPTAINS: what the advance did and why it stopped. */
  advance?: import("./advance-with-captains.js").AdvanceReport;
  analyticsRebuild?: { state: "COMPLETE" | "CANCELLED"; applied: number; total: number };
  /** Set on the reply to INSPECT_DELIVERY. Holds no seed, draw or draw address. */
  deliveryInspection?: DeliveryInspection;
  delegation?: DelegationJournal;
  /** The open match's standing orders, when its save has a directive journal; null otherwise. */
  directives?: DirectivesView | null;
  /** Set on the reply to INSPECT_DELIVERY when the match has a directive journal: the orders behind the ball's plans. */
  deliveryDirectives?: import("./directive-runtime.js").BallDirectives | null;
  diagnosticPreview?: import("./diagnostic-export.js").DiagnosticPreview;
  diagnosticBytes?: Uint8Array;
  /** Stage 7B: the reply to TIERED_SETTLE. The session itself went through the port. */
  tieredSettle?: { complete: boolean };
};
/** Page view of the directive journal: the captain it names, each side's orders in force and the latest applications. */
export type DirectivesView = {
  /** The format the orders' phases and controls are for: a one-day match has batting orders only. */
  format: "T20" | "ODI";
  captain: string;
  sheets: Record<string, DirectiveSheet>;
  /** The most recent APPLIED entries, newest last (at most eight). */
  recent: DirectiveAppliedEntry[];
  entries: number;
  /** Each side's bowling-capable players (not the keeper), and its fifth and strongest bowler by public skill. */
  bowlers: Record<string, { ids: string[]; fifthId: string | null; strongestId: string | null }>;
  /** ADR 049: whether the bowling-line and death-yorker orders are offered (a calibrated-t20-04 match only). */
  bowlingOrders: boolean;
};
export type AnalyticsProgress = { type: "ANALYTICS_PROGRESS"; version: typeof UI_VERSION; pins: typeof PINS; requestId: string; applied: number; total: number };
