import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { z } from "zod";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import * as contracts from "@lcxxvi/contracts";
import * as tieredContracts from "@lcxxvi/contracts/tiered";
import * as saveBundleContracts from "@lcxxvi/contracts/save-bundle";
import * as t20ReviewContracts from "@lcxxvi/contracts/t20-review";
import * as rosterT20ReviewContracts from "@lcxxvi/contracts/roster-t20-review";
import * as odiReviewContracts from "@lcxxvi/contracts/odi-review";
import * as matchSavedReplyContracts from "@lcxxvi/contracts/match-saved-reply";
import {
  validateDeliveryResolution,
  ResolutionValidationError,
} from "@lcxxvi/domain";
import {
  loadCorpus,
  auditCorpus,
  auditDeliveryFixture,
  assertScoringObservation,
} from "../support/scoring-fixtures.js";
const corpus = loadCorpus();
describe("hand-authored valid resolution cases", () => {
  for (const f of corpus.deliveries)
    it(`${f.id}: ${f.description}`, () => {
      auditDeliveryFixture(f);
    });
});
describe("invalid input rejects without mutation", () => {
  for (const f of corpus.invalid)
    it(`${f.id}: ${f.description}`, () => {
      const before = JSON.stringify(f);
      try {
        validateDeliveryResolution(f.context, f.resolution);
        throw new Error("Invalid input accepted");
      } catch (error) {
        expect(error).toBeInstanceOf(ResolutionValidationError);
        expect((error as ResolutionValidationError).code).toBe(f.expectedError);
      }
      expect(JSON.stringify(f)).toBe(before);
    });
});
it("locks all Appendix D cases and fixture IDs to a reviewed digest", () => {
  auditCorpus(corpus);
  expect(corpus.scorerImplemented).toBe(false);
});
it("validates the entire corpus against independent emitted JSON Schema", () => {
  const ajv = new Ajv2020.default({ strict: true, allErrors: true });
  addFormats.default(ajv);
  const validate = ajv.compile(
    JSON.parse(
      readFileSync(
        "packages/contracts/schemas/ScoringFixtureCorpusSchema.json",
        "utf8",
      ),
    ),
  );
  expect(validate(corpus), JSON.stringify(validate.errors)).toBe(true);
  const invalid = structuredClone(corpus);
  Object.assign(invalid.deliveries[0]!.resolution, { legalBall: true });
  expect(validate(invalid)).toBe(false);
});
it("never allows derived event fields at the resolution input boundary", () => {
  const f = corpus.deliveries[0]!;
  for (const property of [
    "legalBall",
    "countsAsBallFaced",
    "freeHitNext",
    "creditedBowlerId",
  ])
    expect(
      contracts.DeliveryResolutionSchema.safeParse({
        ...f.resolution,
        [property]: true,
      }).success,
    ).toBe(false);
});
it("runs a real scorer comparison gate against the retained corpus", () => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/audit-fixtures.ts", "--require-scorer"],
    { encoding: "utf8" },
  );
  expect(r.status).toBe(0);
  expect(r.stdout).toContain('"scorerComparison": "PASS"');
  expect(r.stdout).toContain('"matchedDeliveryCases": 45');
});
it("future observation harness rejects corrupted score, strike and bowler credit", () => {
  const f = corpus.deliveries.find((f) => f.id === "RO1")!;
  assertScoringObservation(f, f.expected); // Harness control only, not scorer execution.
  for (const change of [
    (v: contracts.DeliveryExpectation) => {
      v.totals.runs += 1;
    },
    (v: contracts.DeliveryExpectation) => {
      v.nextStrikerId = "p2";
    },
    (v: contracts.DeliveryExpectation) => {
      v.delta.bowlerWickets = 1;
    },
  ]) {
    const bad = structuredClone(f.expected);
    change(bad);
    expect(() => assertScoringObservation(f, bad)).toThrow();
  }
});
it("covers both run-out batters and ends at ordinary and sixth-ball boundaries", () => {
  for (const suffix of ["", "-SIXTH"]) {
    const f = corpus.deliveries.filter(
      (f) =>
        f.id.startsWith("RO") &&
        (suffix ? f.id.endsWith(suffix) : !f.id.endsWith("-SIXTH")),
    );
    expect(f).toHaveLength(4);
    expect(
      new Set(
        f.map(
          (v) =>
            `${v.resolution.dismissal!.playerId}:${v.resolution.dismissal!.wicketEnd}`,
        ),
      ).size,
    ).toBe(4);
    for (const v of f) {
      expect(v.resolution.completedRuns).toBe(1);
      expect(v.resolution.attemptedRuns).toBe(2);
      expect(v.expected.delta.bowlerWickets).toBe(0);
      expect(v.expected.event.dismissal!.creditedBowlerId).toBeNull();
    }
  }
});
it("independently pins red-ball expected margins, targets and completion distinctions", () => {
  expect(
    corpus.terminal.find((f) => f.id === "F10")!.expected.result,
  ).toMatchObject({ kind: "WIN", marginType: "INNINGS", marginRuns: 50 });
  expect(
    corpus.terminal.find((f) => f.id === "F11")!.expected.targetToWin,
  ).toBe(251);
  expect(
    corpus.terminal.find((f) => f.id === "F12")!.expected.result!.kind,
  ).toBe("DRAW");
  expect(
    corpus.terminal.find((f) => f.id === "T01")!.expected.result!.kind,
  ).toBe("TIE");
});
it("pins the five independently authored clock expectations", () => {
  expect(
    corpus.clock.map((f) => [
      f.id,
      f.expected.clock.localSeconds,
      f.expected.phase,
      f.expected.nextAction,
    ]),
  ).toEqual([
    ["C01", 64890, "AWAITING_BATTER", "SELECT_BATTER"],
    ["C02", 47550, "AWAITING_INNINGS", "START_NEXT_INNINGS"],
    ["C03", 63000, "READY", "ADVANCE"],
    ["C04", 43320, "READY", "ADVANCE"],
    ["C05", 64800, "COMPLETE", "NONE"],
  ]);
  expect(
    corpus.clock.find((f) => f.id === "C03")!.expected.clock
      .finalHourBallsRequired,
  ).toBe(60);
  expect(
    corpus.clock.find((f) => f.id === "C04")!.expected.ballAgeLegalBalls,
  ).toBe(0);
  expect(
    corpus.clock.find((f) => f.id === "C04")!.expected.inningsLegalBalls,
  ).toBe(480);
});
it("distinguishes reserved persistence/NRR expectations from executed subsystems", () => {
  expect(corpus.deferred.map((f) => f.id)).toEqual([
    "F13",
    "F14",
    "F15",
    "F16",
  ]);
  const nrr = corpus.deferred.filter((f) => f.category === "NRR");
  expect(nrr.map((f) => f.expected.battingDenominatorBalls)).toEqual([120, 57]);
});
it("accounts for all exported schema definitions", () => {
  const names = Object.entries(contracts)
    .filter(
      ([name, value]) => name.endsWith("Schema") && value instanceof z.ZodType,
    )
    .map(([name]) => name);
  // Rollout step 2: ScenarioChallengeV2Schema and AnyScenarioChallengeSchema (LC_SCENARIO_CHALLENGE_V2), and
  // T20SuperOverRecordV2Schema and AnySuperOverRecordSchema (LC_T20_SUPER_OVER_RECORD_V2). Rollout step 3 (ADR 037):
  // 14 more for gameplay-model careers (world state V7, export V8, season state V3, archive V3, outcome V4 and others).
  // Rollout step 5 (ADR 038): TournamentRunV2Schema and AnyTournamentRunSchema (LC_TOURNAMENT_RUN_V2); slice 2
  // (ADR 039): ExtraRulesRecordV2Schema and AnyExhibitionRulesRecordSchema (LC_EXTRA_RULES_RECORD_V2).
  // P1 item 3, stage 1 (ADR 043): 20 more for LC_DIRECTIVE_JOURNAL_V1, its captain and its directive sheet.
  // calibrated-odi-01 (ADR 045): ODIMatchSetupRequestV2Schema and AnyODIMatchSetupRequestSchema (LC_ODI_SETUP_V2),
  // and ODISuperOverRecordV2Schema (LC_ODI_SUPER_OVER_RECORD_V2).
  // One-day tournaments (ADR 046): TournamentRunV3Schema (LC_TOURNAMENT_RUN_V3) and RosterODIExecutionManifestV3Schema.
  // Remaining one-day rollout (ADR 047): ExtraRulesRecordV3Schema (LC_EXTRA_RULES_RECORD_V3) and ScenarioChallengeV3Schema
  // (LC_SCENARIO_CHALLENGE_V3).
  // calibrated-t20-04 (ADR 048): T20MatchSetupRequestV3Schema (LC_T20_SETUP_V3) and T20SuperOverRecordV3Schema
  // (LC_T20_SUPER_OVER_RECORD_V3).
  // ADR 049: the LC_DIRECTIVE_JOURNAL_V2 schemas (journal, entry, sheet entry, applied entry, sheet, source, kind), the
  // two new order enums and AnyDirectiveJournalSchema.
  // Player Editor stage E2a: PlayerEditModeSchema and LC_PLAYER_EDIT_SET_V1 (PlayerEditSetV1CoreSchema, PlayerEditSetV1Schema).
  // One-day standing orders, stage 1: the LC_DIRECTIVE_JOURNAL_V3 schemas (journal, entry, sheet entry, applied entry,
  // sheet, source, kind, captain) and EveryDirectiveJournalSchema.
  // Fixture captain V3 in the eight-team career (owner item 283): 10 more (season state V4, the V1 to V4 season unions,
  // world state V23, export V24 and the roster off-screen outcome V5).
  // Tactical captain V8 (owner item 283): 2 more (directive journal V4 and the V1 to V4 journal union).
  // calibrated-t20-05, step 1, adds T20BallRecordSchema. 492 + 1 = 493.
  // calibrated-t20-05, steps 2 and 3, add the same 5 as in contracts.test.ts. 493 + 5 = 498, and the two for the V5 journal make 500.
  // ADR 052 (unusual moments that count) adds the same 7 as in contracts.test.ts, its one-day matches 3 more and its five-day
  // matches 5 more. 500 + 7 + 3 + 5 = 515.
  // How tired a player starts a match (items 407 and 422) adds StartingTirednessSchema. 515 + 1 = 516.
  expect(names).toHaveLength(516);
  // Plan step 5, stage 2 (ADR 050, no game path): 59 more on their own entry, @lcxxvi/contracts/tiered, for the tiered
  // world, nations, internationals, tiered economy and cash, and tiered world state V8 with its portable V9 manifest.
  // They are kept off the package entry so the web app's first-load bundle does not carry them.
  const tieredNames = Object.entries(tieredContracts)
    .filter(([name, value]) => name.endsWith("Schema") && value instanceof z.ZodType)
    .map(([name]) => name);
  // Stage 3 part B adds 3 there: RetiredPlayerRecordV2Schema and the player lifecycle state V3 core and sealed schemas.
  // Stage 3 part C adds 4: world state V8 with lifecycle V3 (core and sealed), its season archive index entry and the
  // tiered match digest set.
  // Stage 4A adds 6: the match-day save (core and sealed), the season progress it holds and its parts (national squad,
  // protection hit, match keep record).
  // Stage 4C adds 13: the user-played tier completion V2, season state V2 (block, core, sealed), the finished-season record
  // V2 (tier, core, sealed), world state V9 (core, sealed), season progress V2, the V9 match-day save (core, sealed) and
  // the export V10 manifest.
  // Stage 5E adds 10: world state V10 (core, sealed), the V10 match-day save (core, stored, in memory), the stored opening,
  // the finished-season history and its index entry, the opening checkpoint and the export V11 manifest.
  // Plan step 7, stage 7A adds 21: the scouting level, basis, rule, config, knowledge entry, club scouting and state V1
  // (core, sealed), the cash ledger entry V2 (core, sealed) and its types, cash state V2, economy state V3 (core, sealed),
  // world state V11 (core, sealed), the V11 match-day save (core, stored, in memory), the stored opening V2 and the export
  // V12 manifest.
  // Plan step 6 adds 19: the auction config, decision, lot result, record V1 (core, sealed) and progress V1, the cash
  // ledger entry V3 (core, sealed) and its types, cash state V3, economy state V4 (core, sealed), world state V12 (core,
  // sealed), the V12 match-day save (core, stored, in memory), the stored opening V3 and the export V13 manifest.
  // Stage 7D adds 13: the scouting target rule and target, scouting config V2, club scouting V2, scouting state V2
  // (core, sealed), world state V13 (core, sealed), the V13 match-day save (core, stored, in memory), the stored
  // opening V4 and the export V14 manifest.
  // Stage 7F adds 13: the renewal decision, outcome and entry, renewal record V1 (core, sealed) and progress V1, world
  // state V14 (core, sealed), the V14 match-day save (core, stored, in memory), the stored opening V5 and the export V15
  // manifest.
  // Stage 8A adds 17: the morale reason, player, captain, bond kind and bond, morale state V1 (core, sealed), the renewal
  // entry V2 and record V2 (core, sealed), world state V15 (core, sealed), the V15 match-day save (core, stored, in
  // memory), the stored opening V6 and the export V16 manifest.
  // The optional name layer adds 11: the name layer club, player and layer V1, the layer reference, world state V16
  // (core, sealed), the V16 match-day save (core, stored, in memory), the stored opening V7 and the export V17 manifest.
  // Stage 8B adds 17: the traits, the morale reason V2 and player V2, the trait change code and change, morale state V2
  // (core, sealed), the renewal entry V3 and record V3 (core, sealed), world state V17 (core, sealed), the V17 match-day
  // save (core, stored, in memory), the stored opening V8 and the export V18 manifest.
  // Stage 8C adds 16: the morale reason V3 and player V3, morale state V3 (core, sealed), the press topic, answer and
  // conference, the press record V1 (core, sealed), world state V18 (core, sealed), the V18 match-day save (core, stored,
  // in memory), the stored opening V9 and the export V19 manifest.
  // Player Editor stage E2b adds 24: LC_WORLD_EDIT_SET_V1 (set id, origin, club, pitch, ground, tier swap, created
  // nationality, history entry, core, sealed), the world edit reference, identity V3, lifecycle model V2, lifecycle
  // state V4 (core, sealed), the identity and lifecycle unions, world state V19 (core, sealed), the V19 match-day save
  // (core, stored, in memory), the stored opening V10 and the export V20 manifest.
  // Stage 9B adds 20: the forecast band, its rule, the weather config and reference, tier match completion V3 (core,
  // sealed), season progress V3, the season block V3, season state V3 (core, sealed), the finished-season record V3 (tier,
  // core, sealed), world state V20 (core, sealed), the V20 match-day save (core, stored, in memory), the stored opening
  // V11 and the export V21 manifest.
  // The remembered batting order adds 8: the user order V1, world state V21 (core, sealed), the V21 match-day save (core,
  // stored, in memory), the stored opening V12 and the export V22 manifest.
  // The default names add 13: the name layer club, player and layer V2, its reference and the reference to either layer,
  // the star players' reference, world state V22 (core, sealed), the V22 match-day save (core, stored, in memory), the
  // stored opening V13 and the export V23 manifest.
  // Fixture captain V3 in three-tier internationals (owner item 283): 7 more (world state V24, its match-day save, stored
  // opening V14 and export V25).
  // Players' abilities to match their names add 10: the abilities file and its reference, the wider star reference, world
  // state V25 (core, sealed), the V25 match-day save (core, stored, in memory), the stored opening V15 and the export V26
  // manifest.
  // Fixture captain V3 in three-tier club fixtures (owner item 351): 7 more (world state V26, its match-day save, stored
  // opening V16 and export V27).
  // World state V27 (ADR 054): 19 more (completion, progress, season state, record and tier block V4, archives V5 and V6, the
  // world state, its match-day save, stored opening V17 and export V28).
  // The third star pack's reference, for world state V27 only (owner request 20): 1 more.
  // Name layer V3 with the Brighton club, for world state V27 only (owner request 22): 5 more (club, player, layer, its reference
  // and the reference a V27 save may hold).
  // World state V28, internationals between real nations (owner decision 274): 21 more, listed in contracts.test.ts.
  expect(tieredNames).toHaveLength(357);
  expect(tieredNames.filter((name) => names.includes(name))).toEqual([]);
  // ADR 053: the 14 schemas of LC_T20_MATCH_V6 sit on their own entry, @lcxxvi/contracts/t20-review, off every page until a match uses them.
  expect(Object.entries(t20ReviewContracts).filter(([name, value]) => name.endsWith("Schema") && value instanceof z.ZodType)).toHaveLength(14);
  // ADR 054: the roster match request V4 and manifest V4 sit on @lcxxvi/contracts/roster-t20-review, for the same reason.
  expect(Object.entries(rosterT20ReviewContracts).filter(([name, value]) => name.endsWith("Schema") && value instanceof z.ZodType)).toHaveLength(2);
  // And the 7 of LC_ODI_MATCH_V3 on theirs, @lcxxvi/contracts/odi-review.
  expect(Object.entries(odiReviewContracts).filter(([name, value]) => name.endsWith("Schema") && value instanceof z.ZodType)).toHaveLength(7);
  // Stage 11A: the save bundle's 5 schemas sit on their own entry, @lcxxvi/contracts/save-bundle, off the first-load bundle.
  const saveBundleNames = Object.entries(saveBundleContracts)
    .filter(([name, value]) => name.endsWith("Schema") && value instanceof z.ZodType)
    .map(([name]) => name);
  expect(saveBundleNames).toHaveLength(5);
  expect(saveBundleNames.filter((name) => names.includes(name) || tieredNames.includes(name))).toEqual([]);
  // Owner decision 198: 1 more on its own entry, @lcxxvi/contracts/match-saved-reply, for the slim reply a new match
  // command record keeps (LC_MATCH_SAVED_REPLY_SLIM_V1). It is kept off the package entry so only the match worker
  // carries it.
  const savedReplyNames = Object.entries(matchSavedReplyContracts)
    .filter(([name, value]) => name.endsWith("Schema") && value instanceof z.ZodType)
    .map(([name]) => name);
  expect(savedReplyNames).toEqual(["MatchSavedReplySlimV1Schema"]);
  expect(savedReplyNames.filter((name) => names.includes(name) || tieredNames.includes(name))).toEqual([]);
  expect(names).toContain("T20MatchSetupRequestV3Schema");
  expect(names).toContain("T20SuperOverRecordV3Schema");
  expect(names).toContain("ExtraRulesRecordV3Schema");
  expect(names).toContain("ScenarioChallengeV3Schema");
  expect(names).toContain("TournamentRunV3Schema");
  expect(names).toContain("RosterODIExecutionManifestV3Schema");
  expect(names).toContain("DirectiveJournalSchema");
  expect(names).toContain("TournamentRunV2Schema");
  expect(names).toContain("AnyTournamentRunSchema");
  expect(names).toContain("ExtraRulesRecordV2Schema");
  expect(names).toContain("AnyExhibitionRulesRecordSchema");
  expect(names).toContain("T20SuperOverRecordV2Schema");
  expect(names).toContain("AnySuperOverRecordSchema");
  expect(names).toContain("ScenarioChallengeV2Schema");
  expect(names).toContain("AnyScenarioChallengeSchema");
  expect(names).toContain("T20MatchSetupRequestV2Schema");
  expect(names).toContain("AnyT20MatchSetupRequestSchema");
  expect(names).toContain("CareerMatchDigestSchema");
  expect(names).toContain("PersistentWorldPortableV4ManifestSchema");
  expect(names).toContain("PersistentWorldPortableV5ManifestSchema");
  expect(names).toContain("PersistentWorldStateV4Schema");
  expect(names).toContain("PersistentWorldStateV5Schema");
  expect(names).toContain("PersistentWorldPortableV6ManifestSchema");
  expect(names).toContain("PersistentWorldStateV6Schema");
  expect(names).toContain("PersistentWorldPortableV7ManifestSchema");
  expect(names).toContain("LifecycleSeasonStateV2Schema");
  expect(names).toContain("T20SeasonStateV2Schema");
  expect(names).toContain("HistoricalStatisticsProjectionSchema");
  expect(names).toContain("MatchAwardRecordSchema");
  expect(names).toContain("SeasonAwardsSummarySchema");
  expect(names).toContain("CareerAwardsLedgerSchema");
  expect(names).toContain("HistoricalLeaderboardTableSchema");
  expect(names).toContain("HistoricalContributingMatchSchema");
  expect(names).toContain("HistoricalPlayerRecordSchema");
  expect(names).toContain("HistoricalFilterSupportSchema");
  expect(names).toContain("AudioPreferencesSchema");
  expect(names).toContain("AudioProvenanceManifestSchema");
  expect(names).toContain("AudioCueSchema");
  expect(names).toContain("AudioCueQueueSchema");
  expect(names).toContain("CommentaryEntrySchema");
  expect(names).toContain("MatchCommentaryFeedSchema");
  expect(names).toContain("DelegationJournalSchema");
  expect(names).toContain("PreMatchBriefingSchema");
  expect(names).toContain("InMatchTacticalAssistantViewSchema");
  expect(names).toContain("BowlingSpellReviewSchema");
  expect(names).toContain("PersistentWorldStateV3Schema");
  expect(names).toContain("SquadEconomyStateSchema");
  expect(names).toContain("EconomyTransactionLedgerEntrySchema");
  expect(names).toContain("PersistentWorldStateSchema");
  expect(names).toContain("RedBallTacticalProfileSchema");
  expect(names).toContain("CompletedCareerMatchEventArchiveCoreSchema");
  expect(names).toContain("CompletedCareerMatchEventArchiveSchema");
  expect(names).toContain("SeasonPortableManifestV3Schema");
  expect(names).toContain("SeasonCheckpointGenerationOptionSchema");
  expect(names).toContain("SeasonCheckpointInspectionSchema");
  expect(names).toContain("RosterSeasonStateSchema");
  expect(names).toContain("RosterSeasonMatchCompletionSchema");
  expect(names).toContain("RosterSeasonProjectionSchema");
  expect(names).toContain("RosterOffscreenFixtureOutcomeSchema");
  expect(names).toContain("RosterCareerDayStateSchema");
  expect(names).toContain("RosterSeasonStateSchema");
  expect(names).toContain("RosterSeasonMatchCompletionSchema");
  expect(names).toContain("RosterSeasonProjectionSchema");
  expect(names).toContain("RosterOffscreenFixtureOutcomeSchema");
  expect(names).toContain("RosterCareerDayStateSchema");
  expect(names).toContain("RosterSeasonScheduleRequestSchema");
  expect(names).toContain("RosterSeasonScheduleSchema");
  expect(names).toContain("RosterRed5ExecutionManifestSchema");
  expect(names).toContain("RosterODIExecutionManifestSchema");
  expect(names).toContain("RosterT20ExecutionManifestSchema");
  expect(names).toContain("RosterMatchPreparationSchema");
  expect(names).toContain("RosterImportSourceSchema");
  expect(names).toContain("StagedRosterPackSchema");
  expect(names).toContain("RosterMatchSelectionSchema");
  expect(names).toContain("NewGameWorldCopySchema");
  expect(names).toContain("SeasonPortableManifestV2Schema");
  expect(names.filter((n) => n.startsWith("M7J"))).toHaveLength(0);
});
