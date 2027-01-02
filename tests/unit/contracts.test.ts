import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import * as c from "@lcxxvi/contracts";
import { RULE_MANIFESTS } from "@lcxxvi/data";
import {
  player,
  command,
  tactics,
  delivery,
  versions,
  hash,
} from "../fixtures/contracts.js";
// AJV runs the emitted, independent JSON Schema boundary.
const ajv = new Ajv2020.default({ strict: true, allErrors: true });
addFormats.default(ajv);
const schema = (name: string) =>
  ajv.getSchema(`urn:lcxxvi:${name}:1`) ??
  ajv.compile(
    JSON.parse(
      readFileSync(`packages/contracts/schemas/${name}Schema.json`, "utf8"),
    ),
  );
describe("normative Appendix A/B/G boundary", () => {
  it("accepts Appendix B command unchanged in both validators", () => {
    expect(c.CommandSchema.parse(command)).toEqual(command);
    expect(schema("Command")(command)).toBe(true);
  });
  it.each([0, 1, 2, 3, 4])("accepts aggression %i", (aggression) => {
    expect(
      c.BattingPlanSchema.safeParse({ ...command.payload, aggression }).success,
    ).toBe(true);
  });
  it.each([-1, 5, 1.5, "3", null, Infinity, NaN])(
    "rejects malformed aggression %s",
    (aggression) => {
      const input = { ...command.payload, aggression };
      expect(c.BattingPlanSchema.safeParse(input).success).toBe(false);
      expect(schema("BattingPlan")(input)).toBe(false);
    },
  );
  it("rejects unknown root and nested fields", () => {
    expect(
      c.CommandSchema.safeParse({ ...command, execute: "evil" }).success,
    ).toBe(false);
    const bad = { ...command, payload: { ...command.payload, script: "evil" } };
    expect(c.CommandSchema.safeParse(bad).success).toBe(false);
    expect(schema("Command")(bad)).toBe(false);
  });
  it("rejects missing and unsafe counters", () => {
    const { expectedRevision: _, ...missing } = command;
    expect(_).toBe(82);
    expect(c.CommandSchema.safeParse(missing).success).toBe(false);
    expect(c.CounterSchema.safeParse(Number.MAX_SAFE_INTEGER + 1).success).toBe(
      false,
    );
  });
  it("preserves Unicode names through 80 code points", () => {
    expect(
      c.PlayerSchema.safeParse({ ...player, name: "🏏".repeat(80) }).success,
    ).toBe(true);
    expect(
      c.PlayerSchema.safeParse({ ...player, name: "🏏".repeat(81) }).success,
    ).toBe(false);
  });
  it("requires all three format profiles and all skill fields", () => {
    expect(
      c.PlayerSchema.safeParse({
        ...player,
        skills: { T20: player.skills.T20 },
      }).success,
    ).toBe(false);
    expect(
      c.PlayerSchema.safeParse({
        ...player,
        skills: { ...player.skills, T20: { ...player.skills.T20, power: 101 } },
      }).success,
    ).toBe(false);
  });
  it("checks true calendar dates and positive sector total", () => {
    expect(
      c.PlayerSchema.safeParse({ ...player, birthDate: "2001-02-29" }).success,
    ).toBe(false);
    expect(c.validatePlayer(player, ["stock"])).toEqual(player);
    expect(() =>
      c.validatePlayer(
        { ...player, shotSectorWeights: [0, 0, 0, 0, 0, 0, 0, 0] },
        ["stock"],
      ),
    ).toThrow("positive");
    expect(() => c.validatePlayer(player, [])).toThrow("variation");
  });
  it("checks nine unique field players and slots", () => {
    expect(c.validateTeamTactics(tactics)).toEqual(tactics);
    const bad = structuredClone(tactics);
    bad.fieldSlots[1] = bad.fieldSlots[0]!;
    expect(() => c.validateTeamTactics(bad)).toThrow("unique");
    expect(
      c.TeamTacticsSchema.safeParse({ ...tactics, fieldSlots: [] }).success,
    ).toBe(false);
  });
  it("checks keyed batting plans", () => {
    expect(() =>
      c.validateTeamTactics({
        ...tactics,
        battingPlans: {
          p1: { playerId: "other", aggression: 2, intent: "NORMAL" },
          p2: tactics.battingPlans.p2,
        },
      }),
    ).toThrow("key");
  });
  it("accepts nullable delivery fields and rejects invalid sectors", () => {
    expect(c.DeliveryRecordedSchema.parse(delivery)).toEqual(delivery);
    expect(schema("DeliveryRecorded")(delivery)).toBe(true);
    expect(
      c.DeliveryRecordedSchema.safeParse({ ...delivery, shotSector: 8 })
        .success,
    ).toBe(false);
  });
  it("requires one-based event sequences and full SHA256 hashes", () => {
    const e = {
      gameId: "g1",
      matchId: "m1",
      sequence: 1,
      commandId: "cmd-0091",
      previousHash: hash,
      stateHash: hash,
      payload: delivery,
    };
    expect(c.EventEnvelopeSchema.parse(e)).toEqual(e);
    expect(c.EventEnvelopeSchema.safeParse({ ...e, sequence: 0 }).success).toBe(
      false,
    );
    expect(
      c.EventEnvelopeSchema.safeParse({ ...e, previousHash: "abc" }).success,
    ).toBe(false);
  });
  it("rejects arbitrary administrative payloads and unknown discriminators", () => {
    expect(
      c.AdministrativeEventSchema.safeParse({
        type: "BALL_REPLACED",
        inningsIndex: 0,
        ballId: "ball-2",
        ballAgeLegalBalls: 0,
      }).success,
    ).toBe(true);
    expect(
      c.AdministrativeEventSchema.safeParse({
        type: "BALL_REPLACED",
        payload: {},
      }).success,
    ).toBe(false);
    expect(
      c.CommandSchema.safeParse({ ...command, kind: "EXECUTE_CODE" }).success,
    ).toBe(false);
  });
  it("requires unused result margins to be null", () => {
    expect(
      c.MatchResultSchema.safeParse({
        kind: "TIE",
        winnerTeamId: null,
        marginType: null,
        marginRuns: null,
        marginWickets: null,
        completionReason: "Fixture",
      }).success,
    ).toBe(true);
    expect(
      c.MatchResultSchema.safeParse({
        kind: "WIN",
        winnerTeamId: "t1",
        marginType: "RUNS",
        marginRuns: 4,
        marginWickets: 2,
        completionReason: "Fixture",
      }).success,
    ).toBe(false);
  });
  it("pins all three custom rule manifests with rain disabled", () => {
    expect(RULE_MANIFESTS.map((r) => r.rulesId)).toEqual([
      "LC_T20_01",
      "LC_ODI_01",
      "LC_RED5_01",
    ]);
    for (const rule of RULE_MANIFESTS) {
      expect(schema("RuleManifest")(rule)).toBe(true);
      expect(rule.limitedOversRain).toBe(false);
      expect(rule.validationStatus).toBe("CONTRACT_ONLY");
    }
  });
  it("rejects portable archive traversal and excess size", () => {
    for (const path of ["../evil", "/evil", "packs/../evil", "packs\\evil"])
      expect(
        c.ArchiveEntrySchema.safeParse({ path, bytes: 1, sha256: hash })
          .success,
      ).toBe(false);
    expect(
      c.ArchiveEntrySchema.safeParse({
        path: "game.json",
        bytes: 100_000_001,
        sha256: hash,
      }).success,
    ).toBe(false);
  });
  it("rejects unsupported versions or mismatched content hashes", () => {
    const support = {
      schema: ["1.0.0"],
      engine: ["contract-foundation-01"],
      random: ["SHA256_COUNTER_V1"],
      rules: { LC_T20_01: hash },
      model: { "test-model": hash },
      worldHashes: [hash],
    };
    expect(c.assertSupportedVersions(versions, support)).toEqual(versions);
    expect(() =>
      c.assertSupportedVersions(
        { ...versions, rulesHash: "b".repeat(64) },
        support,
      ),
    ).toThrow("UNSUPPORTED_VERSION");
    expect(() =>
      c.assertSupportedVersions({ ...versions, engine: "future" }, support),
    ).toThrow("UNSUPPORTED_VERSION");
  });
});

it("every generated schema file is there: the count and the names each stage added", () => {
  const files = readdirSync("packages/contracts/schemas").filter((f) =>
    f.endsWith("Schema.json"),
  );
  // Rollout step 2 adds ScenarioChallengeV2Schema.json, AnyScenarioChallengeSchema.json, T20SuperOverRecordV2Schema.json
  // and AnySuperOverRecordSchema.json. Rollout step 3 (ADR 037) adds 14: world state V7 (core, full, stored), export V8,
  // lifecycle season state V3 (core, full), the every-version season unions (3), lifecycle archive V3 (core, full), the
  // roster off-screen outcome V4, the roster manifest V3 and the career gameplay model id. Rollout step 5 (ADR 038) adds
  // TournamentRunV2Schema.json and AnyTournamentRunSchema.json (LC_TOURNAMENT_RUN_V2), and slice 2 (ADR 039)
  // ExtraRulesRecordV2Schema.json and AnyExhibitionRulesRecordSchema.json (LC_EXTRA_RULES_RECORD_V2).
  // P1 item 3, stage 1 (ADR 043) adds 20 for LC_DIRECTIVE_JOURNAL_V1: the journal, its captain, its two entry kinds and their union,
  // the directive sheet and its parts (batter, bowler, target, see-off, tempo, spell, quota, levels and enums), and the source.
  // The calibrated one-day model release (ADR 045) adds 3: ODIMatchSetupRequestV2Schema.json and AnyODIMatchSetupRequestSchema.json
  // (LC_ODI_SETUP_V2) and ODISuperOverRecordV2Schema.json (LC_ODI_SUPER_OVER_RECORD_V2).
  // The one-day tournament rollout (ADR 046) adds 2: TournamentRunV3Schema.json (LC_TOURNAMENT_RUN_V3) and
  // RosterODIExecutionManifestV3Schema.json (the LC_ODI_ROSTER_SETUP_V3 match's manifest); AnyTournamentRunSchema.json gains V3.
  // The remaining one-day rollout (ADR 047) adds 2: ExtraRulesRecordV3Schema.json (LC_EXTRA_RULES_RECORD_V3) and
  // ScenarioChallengeV3Schema.json (LC_SCENARIO_CHALLENGE_V3); AnyExhibitionRulesRecordSchema.json and
  // AnyScenarioChallengeSchema.json gain the V3 branch.
  // The calibrated-t20-04 release (ADR 048) adds 2: T20MatchSetupRequestV3Schema.json (LC_T20_SETUP_V3) and
  // T20SuperOverRecordV3Schema.json (LC_T20_SUPER_OVER_RECORD_V3); the T20 set-up and super-over unions gain them.
  // The bowling-line and death-yorker orders (ADR 049) add 10: LC_DIRECTIVE_JOURNAL_V2 (DirectiveJournalV2Schema.json, its
  // entry, sheet-entry and applied-entry schemas, DirectiveSheetV2Schema.json, DirectiveSourceV2Schema.json and
  // DirectiveKindV2Schema.json), the two new order enums (DirectiveBowlingLineSchema.json, DirectiveDeathYorkersSchema.json)
  // and AnyDirectiveJournalSchema.json (V1 or V2). The V1 schemas are unchanged.
  // Plan step 5, stage 2 (ADR 050, no game path) adds 59: the tiered world, nation pack, tiered competition, tier schedule,
  // international calendar, call-ups, match completions, tier season projection, tiered day and season state, the
  // international match archive, the tiered economy model, budget V2, cash state and ledger, economy state V2, the tiered
  // season record, world identity V2, tiered career projection, rollover receipt, nationality ledger, world state V8 and the
  // portable V9 manifest, with their parts. Every earlier schema file is byte-identical.
  // Plan step 5, stage 3 part B adds 3: RetiredPlayerRecordV2Schema (up to 24 career clubs) and player lifecycle state V3
  // (PlayerLifecycleStateV3CoreSchema, PlayerLifecycleStateV3Schema), which carries it.
  // Plan step 5, stage 3 part C adds 4: world state V8 with lifecycle V3 (PersistentWorldStateV8Lifecycle3CoreSchema,
  // PersistentWorldStateV8Lifecycle3Schema), its season archive index entry and the tiered match digest set.
  // Plan step 5, stage 4A adds 6: the match-day save (LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_MATCH_DAY:
  // PersistentWorldStateV8MatchDayCoreSchema, PersistentWorldStateV8MatchDaySchema), the season progress it holds
  // (LC_TIERED_SEASON_PROGRESS_V1: TieredSeasonProgressSchema) and its parts (NationalSquadSchema, ProtectionHitSchema,
  // MatchKeepRecordSchema). World state V8 with lifecycle V3 is unchanged.
  // Plan step 5, stage 4C adds 13 for playing the club's own tier fixtures (owner decisions 34 and 35): the user-played
  // tier completion (T20TierMatchCompletionV2Schema), the season state V2 that may hold it (TierSeasonBlockV2Schema,
  // TieredSeasonStateV2CoreSchema, TieredSeasonStateV2Schema), the finished-season record V2 (CompletedTierRecordV2Schema,
  // CompletedTieredSeasonRecordV2CoreSchema, CompletedTieredSeasonRecordV2Schema), world state V9 at an opening
  // (PersistentWorldStateV9CoreSchema, PersistentWorldStateV9Schema) and after a match day (TieredSeasonProgressV2Schema,
  // PersistentWorldStateV9MatchDayCoreSchema, PersistentWorldStateV9MatchDaySchema), and the export V10 manifest
  // (PersistentWorldPortableV10ManifestSchema). Every earlier schema file is byte-identical.
  // Plan step 5, stage 5E adds 10 for the smaller save (owner decision 43): world state V10 at an opening
  // (PersistentWorldStateV10CoreSchema, PersistentWorldStateV10Schema) and after a match day
  // (PersistentWorldStateV10MatchDayCoreSchema, PersistentWorldStateV10MatchDayStoredSchema, PersistentWorldStateV10MatchDaySchema),
  // its stored rows (TieredStoredOpeningSchema, TieredSeasonHistorySchema, TieredSeasonHistoryIndexEntrySchema,
  // TieredOpeningCheckpointSchema) and the export V11 manifest (PersistentWorldPortableV11ManifestSchema). Every earlier
  // schema file is byte-identical.
  // Plan step 7, stage 7A adds 21 for scouted estimates (owner items 58 to 65): the level, its basis and rule, the config,
  // the knowledge entry, a club's scouting and the scouting state V1 (core, sealed); the cash ledger entry V2 (core,
  // sealed) with its transaction types, cash state V2 and economy state V3 (core, sealed); world state V11 at an opening
  // (core, sealed) and after a match day (core, stored, in memory); the stored opening V2 and the export V12 manifest.
  // Every earlier schema file is byte-identical.
  // Plan step 6 adds 19 for the pre-season auction (owner items 49 to 55, 72 and 73): its config, decision, lot result,
  // record V1 (core, sealed) and progress V1; the cash ledger entry V3 (core, sealed) with its transaction types, cash
  // state V3 and economy state V4 (core, sealed); world state V12 at an opening (core, sealed) and after a match day
  // (core, stored, in memory); the stored opening V3 and the export V13 manifest. Every earlier schema file is
  // byte-identical.
  // Stage 7D adds 13: the scouting target rule and target, scouting config V2, club scouting V2, scouting state V2
  // (core, sealed), world state V13 (core, sealed) and its match-day save (core, stored, in memory), the stored
  // opening V4 and the export V14 manifest. Every earlier schema file is byte-identical.
  // Stage 7F adds 13: the renewal decision, outcome and entry, renewal record V1 (core, sealed) and progress V1, world
  // state V14 (core, sealed) and its match-day save (core, stored, in memory), the stored opening V5 and the export V15
  // manifest. Every earlier schema file is byte-identical.
  // Stage 8A adds 17: the morale reason, player, captain, bond kind and bond, morale state V1 (core, sealed), the renewal
  // entry V2 and record V2 (core, sealed), world state V15 (core, sealed) and its match-day save (core, stored, in
  // memory), the stored opening V6 and the export V16 manifest. Every earlier schema file is byte-identical.
  // The optional name layer adds 11: the name layer club, player and layer V1, the layer reference, world state V16
  // (core, sealed) and its match-day save (core, stored, in memory), the stored opening V7 and the export V17 manifest.
  // Every earlier schema file is byte-identical.
  // Owner decision 198 adds 1: MatchSavedReplySlimV1Schema (LC_MATCH_SAVED_REPLY_SLIM_V1), the reply a new match command
  // record keeps. Every earlier schema file is byte-identical.
  expect(files).toContain("MatchSavedReplySlimV1Schema.json");
  // Stage 8B adds 17: the traits, the morale reason V2 and player V2, the trait change code and change, morale state V2
  // (core, sealed), the renewal entry V3 and record V3 (core, sealed), world state V17 (core, sealed), the V17 match-day
  // save (core, stored, in memory), the stored opening V8 and the export V18 manifest. Every earlier schema file is byte-identical.
  // Stage 8C adds 16: the morale reason V3 and player V3, morale state V3 (core, sealed), the press topic, answer and
  // conference, the press record V1 (core, sealed), world state V18 (core, sealed), the V18 match-day save (core, stored,
  // in memory), the stored opening V9 and the export V19 manifest. Every earlier schema file is byte-identical.
  for (const name of ["TieredMoraleStateV3Schema.json", "TieredPressRecordV1Schema.json", "PersistentWorldStateV18Schema.json", "PersistentWorldStateV18MatchDayStoredSchema.json", "TieredStoredOpeningV9Schema.json", "PersistentWorldPortableV19ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["TieredTraitsSchema.json", "TieredMoraleStateV2Schema.json", "TieredRenewalRecordV3Schema.json", "PersistentWorldStateV17Schema.json", "PersistentWorldStateV17MatchDayStoredSchema.json", "TieredStoredOpeningV8Schema.json", "PersistentWorldPortableV18ManifestSchema.json"]) expect(files).toContain(name);
  // Stage 11A adds 5 on their own entry, @lcxxvi/contracts/save-bundle: the LC_SAVE_BUNDLE_V1 manifest, its unit and unit
  // kind, the row and the store name. Every earlier schema file is byte-identical. With owner decision 198's 1 and stage
  // 8C's 16 above: 678 + 1 + 16 + 5 = 700.
  // Player Editor stage E2a adds 3: the edit mode, and LC_PLAYER_EDIT_SET_V1 (core, sealed). Every earlier schema file is
  // byte-identical. 700 + 3 = 703.
  // Player Editor stage E2b adds 24 on @lcxxvi/contracts/tiered: LC_WORLD_EDIT_SET_V1 and its parts (10), identity V3 and
  // its world edit reference, lifecycle model V2, lifecycle state V4 (core, sealed), the identity and lifecycle unions,
  // world state V19 (core, sealed), the V19 match-day save (core, stored, in memory), the stored opening V10 and the
  // export V20 manifest. Every earlier schema file is byte-identical. 703 + 24 = 727.
  // Plan step 9, stage 9B adds 20 on @lcxxvi/contracts/tiered: the weather config, its forecast rule and band, and the
  // weather reference (4), the tier match completion V3 (core, sealed), season progress V3, the season block, season state
  // V3 (core, sealed), the tier record V3 and season record V3 (core, sealed), world state V20 (core, sealed), the V20
  // match-day save (core, stored, in memory), the stored opening V11 and the export V21 manifest. Every earlier schema
  // file is byte-identical. 727 + 20 = 747.
  // The remembered batting order adds 8 on @lcxxvi/contracts/tiered: LC_TIERED_USER_ORDER_V1, world state V21 (core, sealed),
  // the V21 match-day save (core, stored, in memory), the stored opening V12 and the export V22 manifest. Every earlier
  // schema file is byte-identical. 747 + 8 = 755.
  // The default names add 13 on @lcxxvi/contracts/tiered: the name layer club, player and layer V2, its reference and the
  // reference to either layer, the star players' reference, world state V22 (core, sealed), the V22 match-day save (core,
  // stored, in memory), the stored opening V13 and the export V23 manifest. Every earlier schema file is byte-identical.
  // 764 + 13 = 777.
  // Fixture captain V3 in the eight-team career (owner item 283) adds 10: lifecycle season state V4 (core, sealed), the
  // V1 to V4 season unions (3), world state V23 (core, sealed, stored), the export V24 manifest and the roster off-screen
  // outcome V5. Every earlier schema file is byte-identical. 777 + 10 = 787.
  for (const name of ["LifecycleSeasonStateV4Schema.json", "PersistentWorldStateV23Schema.json", "PersistentWorldStateV23StoredSchema.json", "PersistentWorldPortableV24ManifestSchema.json", "RosterOffscreenFixtureOutcomeV5Schema.json"]) expect(files).toContain(name);
  // Tactical captain V8 (owner item 283) adds 2: DirectiveJournalV4Schema and the V1 to V4 union. 794 + 2 = 796.
  for (const name of ["DirectiveJournalV4Schema.json", "DirectiveJournalV1ToV4Schema.json"]) expect(files).toContain(name);
  // Fixture captain V3 in three-tier internationals (owner item 283) adds 7: world state V24 (core, sealed), the V24
  // match-day save (core, stored, in memory), the stored opening V14 and the export V25 manifest. Every earlier schema
  // file is byte-identical. 787 + 7 = 794.
  for (const name of ["PersistentWorldStateV24Schema.json", "PersistentWorldStateV24MatchDayStoredSchema.json", "TieredStoredOpeningV14Schema.json", "PersistentWorldPortableV25ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["TieredNameLayerV2Schema.json", "TieredFeaturedPlayersRefSchema.json", "PersistentWorldStateV22Schema.json", "PersistentWorldStateV22MatchDayStoredSchema.json", "TieredStoredOpeningV13Schema.json", "PersistentWorldPortableV23ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["TieredUserOrderV1Schema.json", "PersistentWorldStateV21Schema.json", "PersistentWorldStateV21MatchDayStoredSchema.json", "TieredStoredOpeningV12Schema.json", "PersistentWorldPortableV22ManifestSchema.json"]) expect(files).toContain(name);
  // One-day standing orders, stage 1 (docs/design/ONE_DAY_STANDING_ORDERS.md), adds 9: LC_DIRECTIVE_JOURNAL_V3 (journal,
  // entry, sheet entry, applied entry, sheet, source, kind, captain) and EveryDirectiveJournalSchema. Every earlier schema
  // file is byte-identical. 755 + 9 = 764.
  // calibrated-t20-05, step 1 (docs/pavilion/step13/T20_05_BUILD.md): T20BallRecordSchema, the extra event of a -05 ball.
  // Every earlier schema file is byte-identical. 796 + 1 = 797.
  expect(files).toContain("T20BallRecordSchema.json");
  // calibrated-t20-05, steps 2 and 3, add 5: the ball's generator terms, set-up V4, the V4 match manifest, its union and the
  // super-over record V4. As at ADR 048, the files that list the model ids gain one id, and the two unions one member; every
  // other earlier schema file is byte-identical. 797 + 5 = 802. The V5 journal, and the union that reads it, make 804.
  for (const name of ["GeneratorBallTermsSchema.json", "T20MatchSetupRequestV4Schema.json", "T20MatchExecutionManifestV4Schema.json", "AnyT20MatchExecutionManifestSchema.json", "T20SuperOverRecordV4Schema.json"]) expect(files).toContain(name);
  // Players' abilities to match their names (owner items 310 and 311) adds 10: the abilities file and its reference, the
  // wider star reference, world state V25 (core, sealed), its match-day save (core, stored, in memory), the stored opening
  // V15 and the export V26 manifest. Every earlier schema file is byte-identical. 804 + 10 = 814.
  for (const name of ["TieredAbilitiesFileV1Schema.json", "TieredAbilitiesRefSchema.json", "TieredFeaturedPlayersRefV2Schema.json", "PersistentWorldStateV25Schema.json", "PersistentWorldStateV25MatchDayStoredSchema.json", "TieredStoredOpeningV15Schema.json", "PersistentWorldPortableV26ManifestSchema.json"]) expect(files).toContain(name);
  // Fixture captain V3 in three-tier club fixtures (owner item 351) adds 7: world state V26 (core, sealed), its match-day
  // save (core, stored, in memory), the stored opening V16 and the export V27 manifest. Every earlier schema file is
  // byte-identical. 814 + 7 = 821.
  for (const name of ["PersistentWorldStateV26Schema.json", "PersistentWorldStateV26MatchDayStoredSchema.json", "TieredStoredOpeningV16Schema.json", "PersistentWorldPortableV27ManifestSchema.json"]) expect(files).toContain(name);
  // ADR 052 (unusual moments that count) adds 7: the moment's id, consequence, plan, set-up entry and limited-overs event, set-up
  // V5 and the V5 match manifest. The two unions gain one member each; every other file is byte-identical. 821 + 7 = 828.
  for (const name of ["MatchMomentIdSchema.json", "MomentConsequenceSchema.json", "PlannedMomentSchema.json", "MatchMomentSetupSchema.json", "LimitedOversMomentEventSchema.json", "T20MatchSetupRequestV5Schema.json", "T20MatchExecutionManifestV5Schema.json"]) expect(files).toContain(name);
  // ADR 052, one-day matches, adds 3: set-up V3, the V2 match manifest and the union of the two manifests. The one-day set-up
  // union gains one member; every other file is byte-identical. 828 + 3 = 831.
  for (const name of ["ODIMatchSetupRequestV3Schema.json", "ODIMatchExecutionManifestV2Schema.json", "AnyODIMatchExecutionManifestSchema.json"]) expect(files).toContain(name);
  // Its five-day part adds 5: set-up V2 and its union, the V2 match manifest and its union, and the five-day event. Every other
  // file is byte-identical. 831 + 5 = 836.
  for (const name of ["Red5MatchSetupRequestV2Schema.json", "AnyRed5MatchSetupRequestSchema.json", "Red5MatchExecutionManifestV2Schema.json", "AnyRed5MatchExecutionManifestSchema.json", "Red5MomentEventSchema.json"]) expect(files).toContain(name);
  // ADR 053 (umpires who can be wrong) adds 14 on its own entry, @lcxxvi/contracts/t20-review: the umpire, its id and form, the set-up entry, set-up V6, the V6 manifest and
  // command list, the places, readings and evidence, the two events, the waiting state and the computer captain's note. No
  // union gains a member: every earlier file is byte-identical. 836 + 14 = 850.
  for (const name of ["T20MatchSetupRequestV6Schema.json", "T20MatchExecutionManifestV6Schema.json", "T20CommandV6Schema.json", "MatchUmpiresSetupSchema.json", "T20AppealEventSchema.json", "T20ReviewEventSchema.json", "T20ReviewStateSchema.json", "T20ReviewNoteSchema.json"]) expect(files).toContain(name);
  // And 7 for one-day matches on their own entry, @lcxxvi/contracts/odi-review: set-up V4, the V3 manifest and command list, the
  // two events, the waiting state and the note. No union gains a member: every earlier file is byte-identical. 850 + 7 = 857.
  for (const name of ["ODIMatchSetupRequestV4Schema.json", "ODIMatchExecutionManifestV3Schema.json", "ODICommandV3Schema.json", "ODIAppealEventSchema.json", "ODIReviewEventSchema.json", "ODIReviewStateSchema.json", "ODIReviewNoteSchema.json"]) expect(files).toContain(name);
  // ADR 054 (careers on calibrated-t20-05) adds 2 on its own entry, @lcxxvi/contracts/roster-t20-review: the roster match request
  // V4 and the roster manifest V4. Every earlier file is byte-identical. 857 + 2 = 859.
  for (const name of ["RosterT20MatchRequestV4Schema.json", "RosterT20ExecutionManifestV4Schema.json"]) expect(files).toContain(name);
  // World state V27 (ADR 054, a career on calibrated-t20-06 with moments and reviews) adds 19: the completion, season progress, season
  // state (core, sealed), record (core, sealed, tier) and tier block V4, the kept matches' archives V5 and V6 (core, sealed each),
  // world state V27 (core, sealed), its match-day save (core, stored, in memory), the stored opening V17 and the export V28
  // manifest. Every earlier file is byte-identical. 859 + 19 = 878.
  for (const name of ["T20TierMatchCompletionV4Schema.json", "TieredSeasonProgressV4Schema.json", "TieredSeasonStateV4Schema.json", "CompletedTieredSeasonRecordV4Schema.json", "CompletedTieredReviewsMatchEventArchiveSchema.json", "CompletedInternationalReviewsMatchEventArchiveSchema.json", "PersistentWorldStateV27Schema.json", "PersistentWorldStateV27MatchDayStoredSchema.json", "TieredStoredOpeningV17Schema.json", "PersistentWorldPortableV28ManifestSchema.json"]) expect(files).toContain(name);
  // The third star pack's reference (owner request 20), held only by world state V27. 878 + 1 = 879.
  expect(files).toContain("TieredFeaturedPlayersRefV3Schema.json");
  // How tired a player starts a match (items 407 and 422), held only by the roster match request V4. 879 + 1 = 880.
  expect(files).toContain("StartingTirednessSchema.json");
  // The third name layer (owner request 22) adds 5: the layer, its club and player rows, its reference and the union of the three
  // references. Only world state V27's files change, and it has not been released. 880 + 5 = 885.
  for (const name of ["TieredNameLayerV3Schema.json", "TieredNameLayerRefV3Schema.json", "TieredV27NameLayerRefSchema.json"]) expect(files).toContain(name);
  // World state V28 (owner decision 274, internationals between real nations) adds 21: the nation pack V2, its nation and its reference, the
  // ranking, the career's nations, the fixture, calendar (core, sealed), squad and call-ups (core, sealed) V2, season state V5 (core,
  // sealed), season progress V5, world state V28 (core, sealed), its match-day save (core, stored, in memory), the stored opening V18
  // and the export V29 manifest. Every earlier file is byte-identical. 885 + 21 = 906.
  for (const name of ["NationPackV2Schema.json", "NationRankingSchema.json", "InternationalT20CalendarV2Schema.json", "InternationalCallUpsV2Schema.json", "TieredSeasonStateV5Schema.json", "TieredSeasonProgressV5Schema.json", "PersistentWorldStateV28Schema.json", "TieredStoredOpeningV18Schema.json", "PersistentWorldPortableV29ManifestSchema.json"]) expect(files).toContain(name);
  expect(files.length).toBe(906);
  for (const name of ["DirectiveJournalV3Schema.json", "ODIDirectiveSheetSchema.json", "EveryDirectiveJournalSchema.json"]) expect(files).toContain(name);
  for (const name of ["TieredWeatherConfigSchema.json", "T20TierMatchCompletionV3Schema.json", "TieredSeasonProgressV3Schema.json", "TieredSeasonStateV3Schema.json", "CompletedTieredSeasonRecordV3Schema.json", "PersistentWorldStateV20Schema.json", "PersistentWorldStateV20MatchDayStoredSchema.json", "TieredStoredOpeningV11Schema.json", "PersistentWorldPortableV21ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["WorldEditSetV1Schema.json", "PersistentWorldIdentityV3Schema.json", "FictionalPlayerLifecycleModelV2Schema.json", "PlayerLifecycleStateV4Schema.json", "PersistentWorldStateV19Schema.json", "PersistentWorldStateV19MatchDayStoredSchema.json", "TieredStoredOpeningV10Schema.json", "PersistentWorldPortableV20ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["SaveBundleManifestV1Schema.json", "SaveBundleUnitSchema.json", "SaveBundleUnitKindSchema.json", "SaveBundleRowV1Schema.json", "SaveBundleStoreNameSchema.json"]) expect(files).toContain(name);
  for (const name of ["PlayerEditModeSchema.json", "PlayerEditSetV1CoreSchema.json", "PlayerEditSetV1Schema.json"]) expect(files).toContain(name);
  for (const name of ["TieredAuctionRecordV1Schema.json", "TieredAuctionProgressV1Schema.json", "ClubCashLedgerEntryV3Schema.json", "SquadEconomyStateV4Schema.json", "PersistentWorldStateV12Schema.json", "PersistentWorldStateV12MatchDayStoredSchema.json", "TieredStoredOpeningV3Schema.json", "PersistentWorldPortableV13ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["TieredScoutingStateV1Schema.json", "ScoutingKnowledgeEntrySchema.json", "ClubCashLedgerEntryV2Schema.json", "SquadEconomyStateV3Schema.json", "PersistentWorldStateV11Schema.json", "PersistentWorldStateV11MatchDayStoredSchema.json", "TieredStoredOpeningV2Schema.json", "PersistentWorldPortableV12ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["PersistentWorldStateV10Schema.json", "PersistentWorldStateV10MatchDayStoredSchema.json", "TieredStoredOpeningSchema.json", "TieredSeasonHistorySchema.json", "PersistentWorldPortableV11ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["T20TierMatchCompletionV2Schema.json", "TieredSeasonStateV2Schema.json", "CompletedTieredSeasonRecordV2Schema.json", "PersistentWorldStateV9Schema.json", "PersistentWorldStateV9MatchDaySchema.json", "PersistentWorldPortableV10ManifestSchema.json"]) expect(files).toContain(name);
  for (const name of ["PersistentWorldStateV8MatchDayCoreSchema.json", "PersistentWorldStateV8MatchDaySchema.json", "TieredSeasonProgressSchema.json", "NationalSquadSchema.json", "ProtectionHitSchema.json", "MatchKeepRecordSchema.json"]) expect(files).toContain(name);
  for (const name of ["RetiredPlayerRecordV2Schema.json", "PlayerLifecycleStateV3CoreSchema.json", "PlayerLifecycleStateV3Schema.json"]) expect(files).toContain(name);
  for (const name of ["PersistentWorldStateV8Lifecycle3CoreSchema.json", "PersistentWorldStateV8Lifecycle3Schema.json", "TieredSeasonArchiveIndexEntrySchema.json", "TieredMatchDigestSetSchema.json"]) expect(files).toContain(name);
  for (const name of ["TieredWorldManifestSchema.json", "NationPackSchema.json", "T20TieredLeagueCompetitionManifestSchema.json", "TieredSquadEconomyModelSchema.json", "PersistentWorldStateV8Schema.json"]) expect(files).toContain(name);
  for (const name of ["DirectiveJournalV2Schema.json", "DirectiveSheetV2Schema.json", "AnyDirectiveJournalSchema.json", "DirectiveJournalSchema.json"]) expect(files).toContain(name);
  for (const name of ["T20MatchSetupRequestV3Schema.json", "T20SuperOverRecordV3Schema.json"]) expect(files).toContain(name);
  for (const name of ["ExtraRulesRecordV3Schema.json", "ScenarioChallengeV3Schema.json", "ExtraRulesRecordV2Schema.json", "ScenarioChallengeV2Schema.json"]) expect(files).toContain(name);
  for (const name of ["TournamentRunV3Schema.json", "RosterODIExecutionManifestV3Schema.json", "TournamentRunV2Schema.json", "AnyTournamentRunSchema.json"]) expect(files).toContain(name);
  for (const name of ["ODIMatchSetupRequestV2Schema.json", "AnyODIMatchSetupRequestSchema.json", "ODISuperOverRecordV2Schema.json", "ODIMatchSetupRequestSchema.json"]) expect(files).toContain(name);
  for (const name of ["DirectiveJournalSchema.json", "DirectiveSheetSchema.json", "DirectiveSourceSchema.json"]) expect(files).toContain(name);
  for (const name of ["TournamentRunV2Schema.json", "AnyTournamentRunSchema.json", "TournamentRunSchema.json"]) expect(files).toContain(name);
  for (const name of ["ExtraRulesRecordV2Schema.json", "AnyExhibitionRulesRecordSchema.json", "ExhibitionRulesRecordSchema.json"]) expect(files).toContain(name);
  for (const name of ["ScenarioChallengeV2Schema.json", "AnyScenarioChallengeSchema.json", "T20SuperOverRecordV2Schema.json", "AnySuperOverRecordSchema.json"]) expect(files).toContain(name);
  for (const name of ["DelegationCategorySchema.json", "DelegationChangeSchema.json", "DelegationJournalSchema.json", "PersistentWorldStateSchema.json", "PersistentCareerProjectionSchema.json", "CompletedSeasonRecordSchema.json"]) expect(files).toContain(name);
  for (const added of [
    "M7JAdjudicationRequest",
    "M7JAdjudicationResult",
    "M7JAdminEvent",
    "M7JExceptionalCommand",
    "NewGameWorldCopy",
    "SeasonPortableManifestV2",
    "SeasonPortableManifestV3",
    "CompletedCareerMatchEventArchiveCore",
    "CompletedCareerMatchEventArchive",
    "SeasonCheckpointGenerationOption",
    "SeasonCheckpointInspection",
    "FictionalSquadEconomyModel",
    "PlayerContract",
    "FreeAgentRecord",
    "ClubBudgetState",
    "ContractOffer",
    "EconomyTransactionLedgerEntry",
    "SquadEconomyState",
    "PersistentWorldStateV3",
    "PersistentWorldPortableV3Manifest",
    "PreMatchBriefing",
    "InMatchTacticalAssistantView",
    "BowlingSpellReview",
    "BattingStintReview",
    "TacticalPresetOption",
    "LiveFieldPresentation",
    "DeliveryHighlightCue",
    "FieldPlacementLegalityReport",
    "FieldPositionView",
    "HighlightPacingMode",
    "HistoricalFilterSupport",
    "HistoricalLeaderboardTable",
    "HistoricalContributingMatch",
    "HistoricalPlayerRecord",
    "HistoricalStatisticsProjection",
    "MatchAwardRecord",
    "SeasonAwardsSummary",
    "CareerAwardsLedger",
    "T20MatchSetupRequestV2",
    "AnyT20MatchSetupRequest",
  ]) {
    expect(files).toContain(`${added}Schema.json`);
  }
  // The compile itself runs in the groups below, one test each.
}, 60_000);

/**
 * Every generated schema compiles under strict AJV 2020-12 (strict and allErrors, the shared instance of `schema()`).
 * Compiling all of them in one test passed its 60 s limit on a hosted Windows runner (stage E2b took the count from 703
 * to 727), so they compile in eight tests, grouped by file size: largest first, each into the group with the fewest
 * bytes so far. Each group stays well under the limit, and the first test below proves the groups hold every schema
 * file exactly once, so a new schema cannot be left out.
 */
const SCHEMA_DIR = "packages/contracts/schemas";
const COMPILE_GROUP_COUNT = 8;
const schemaFilesNow = () => readdirSync(SCHEMA_DIR).filter((f) => f.endsWith("Schema.json")).sort();
const compileGroups: string[][] = (() => {
  const groups = Array.from({ length: COMPILE_GROUP_COUNT }, () => ({ bytes: 0, files: [] as string[] }));
  const sized = schemaFilesNow().map((f) => ({ f, bytes: statSync(`${SCHEMA_DIR}/${f}`).size })).sort((a, b) => b.bytes - a.bytes || (a.f < b.f ? -1 : 1));
  for (const { f, bytes } of sized) {
    const smallest = groups.reduce((min, g) => (g.bytes < min.bytes ? g : min));
    smallest.bytes += bytes;
    smallest.files.push(f);
  }
  return groups.map((g) => g.files);
})();

it("the schema compile groups hold every generated schema file exactly once", () => {
  const grouped = compileGroups.flat();
  expect(new Set(grouped).size).toBe(grouped.length);
  expect([...grouped].sort()).toEqual(schemaFilesNow());
  expect(compileGroups.every((g) => g.length > 0)).toBe(true);
});

it.each(compileGroups.map((files, index) => [index + 1, files] as const))(
  "every generated schema compiles with strict AJV 2020-12, group %i of 8",
  (_group, files) => {
    for (const f of files) expect(schema(f.replace("Schema.json", ""))).toBeTypeOf("function");
  },
  60_000,
);

it("the delegation change schema rejects duplicate categories", () => {
  const validate = schema("DelegationChange");
  expect(validate({ commandId: "one", expectedRevision: 0, matchRevision: 0, teamId: "team", categories: ["BOWLER", "BOWLER"] })).toBe(false);
  expect(validate({ commandId: "one", expectedRevision: 0, matchRevision: 0, teamId: "team", categories: ["BOWLER"] })).toBe(true);
});

it("generated tuples reject missing and excess entries just like runtime", () => {
  const valid = {
    schemaVersion: "1.0.0",
    gameId: "g1",
    matchId: "m1",
    format: "T20",
    worldPackId: "w1",
    rulesId: "r1",
    modelId: "model1",
    randomId: "SHA256_COUNTER_V1",
    seed: "s1",
    teamIds: ["t1", "t2"],
    groundId: "ground1",
    capabilities: {
      limitedOversRain: false,
      superOver: false,
      injuries: false,
      prediction: false,
    },
  };
  expect(schema("MatchSetupManifest")(valid)).toBe(true);
  for (const teamIds of [[], ["t1"], ["t1", "t2", "t3"]]) {
    const bad = { ...valid, teamIds };
    expect(schema("MatchSetupManifest")(bad)).toBe(false);
    expect(c.MatchSetupManifestSchema.safeParse(bad).success).toBe(false);
  }
});
