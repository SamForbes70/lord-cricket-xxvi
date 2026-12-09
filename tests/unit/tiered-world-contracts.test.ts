/**
 * Plan step 5, stage 2 (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, section 7.2; ADR 050): every new tiered-world
 * schema accepts a valid record and refuses a broken one, in Zod and in its generated JSON Schema (strict AJV). Nothing
 * here touches a game path.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import type { z } from "zod";
import * as base from "@lcxxvi/contracts";
import * as tiered from "@lcxxvi/contracts/tiered";
import * as s from "../helpers/tiered-samples.js";

const ajv = new Ajv2020.default({ strict: true, allErrors: true });
addFormats.default(ajv);
const compiled = new Map<string, ReturnType<typeof ajv.compile>>();
const jsonSchema = (name: string) => {
  if (!compiled.has(name)) compiled.set(name, ajv.compile(JSON.parse(readFileSync(`packages/contracts/schemas/${name}.json`, "utf8"))));
  return compiled.get(name)!;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Breaker = [string, (value: Any) => unknown];
const set = (path: string, value: unknown) => (record: Any) => {
  const copy = structuredClone(record);
  const keys = path.split(".");
  let at = copy;
  for (const key of keys.slice(0, -1)) at = at[key];
  at[keys.at(-1)!] = value;
  return copy;
};
const drop = (key: string) => (record: Any) => s.omit(record, key);
const extra = (record: Any) => ({ ...record, unexpected: true });
const repeat = <T>(value: T, n: number) => Array.from({ length: n }, () => value);

const c = { ...base, ...tiered };
const TEAM_IDS = Array.from({ length: 24 }, (_, i) => `team-${String(i + 1).padStart(2, "0")}`);

const cases: Array<[keyof typeof c & string, unknown, Breaker[]]> = [
  ["TierIdSchema", "tier-2", [["tier 4", () => "tier-4"]]],
  ["NationIdSchema", "nation-08", [["nation 9", () => "nation-09"]]],
  ["InternationalWindowIndexSchema", 2, [["window 3", () => 3]]],
  ["NationSchema", s.nationPack.nations[0], [["bad colour", set("colours", ["#12345", "#000000"])], ["extra key", extra]]],
  ["NationPackSchema", s.nationPack, [["seven nations", (p) => ({ ...p, nations: p.nations.slice(0, 7) })], ["wrong world", set("worldPackId", "fictional-eight-01")]]],
  ["TieredWorldInitialTierSchema", s.worldManifest.initialTiers[1], [["seven clubs", (t) => ({ ...t, teamIds: t.teamIds.slice(0, 7) })], ["tier 4", set("tierNumber", 4)]]],
  ["TieredWorldManifestSchema", s.worldManifest, [["generator V1", set("worldGeneratorVersion", "LC_FICTIONAL_WORLD_GENERATOR_V1")], ["tier 1 offset", set("tierSkillOffsets.0.skillOffset", 1)], ["missing nation pack hash", drop("nationPackCanonicalSha256")]]],
  ["InternationalWindowRuleSchema", s.competition.internationals.windows[0], [["round 15", set("returnRound", 15)], ["two match days", set("matchDayOffsets", [13, 14])]]],
  ["T20TieredLeagueCompetitionManifestSchema", s.competition, [["play-offs", set("tierLeague.playoffs", true)], ["three up", set("movement.promotedPerTier", 3)], ["user plays internationals", set("internationals.playedByUser", true)], ["eight-team competition id", set("competitionId", "LC_T20_LEAGUE_01")]]],
  ["TierSeasonScheduleCoreSchema", s.tierScheduleCore, [["eight-team version", set("scheduleVersion", "LC_T20_SEASON_SCHEDULE_V1")], ["sealed field", (v) => ({ ...v, scheduleSha256: s.H(1) })]]],
  ["TierSeasonScheduleSchema", s.tierSchedule(2), [["no tier", drop("tierId")], ["55 fixtures", (v) => ({ ...v, fixtures: v.fixtures.slice(1) })]]],
  ["InternationalFixtureSchema", s.internationalFixture, [["ordinal 24", set("ordinal", 24)], ["match 4", set("matchNumber", 4)]]],
  ["InternationalSeriesSchema", s.internationalSeries, [["two matches", (v) => ({ ...v, fixtureIds: v.fixtureIds.slice(1) })]]],
  ["InternationalWindowSchema", s.internationalWindow, [["three series", (v) => ({ ...v, series: v.series.slice(1) })], ["pairing step 7", set("pairingStep", 7)]]],
  ["InternationalT20CalendarCoreSchema", s.calendarCore, [["23 fixtures", (v) => ({ ...v, fixtures: v.fixtures.slice(1) })]]],
  ["InternationalT20CalendarSchema", s.calendar, [["no seal", drop("calendarSha256")], ["one window", (v) => ({ ...v, windows: [v.windows[0]] })]]],
  ["InternationalCallUpEntrySchema", s.callUpEntry, [["manual source", set("source", "MANUAL_FIXTURE_PACK")], ["no nation", drop("nationId")]]],
  ["InternationalCallUpsCoreSchema", s.callUpsCore, [["too many call-ups", (v) => ({ ...v, entries: repeat(s.callUpEntry, 209) })]]],
  ["InternationalCallUpsSchema", s.callUps, [["window 3", set("windowsNamed", [3])]]],
  ["T20TierMatchCompletionSchema", s.tierMatchCompletion, [["eight-team version", set("completionVersion", "LC_T20_SEASON_MATCH_COMPLETION_V1")], ["no tier", drop("tierId")]]],
  ["T20InternationalMatchCompletionSchema", s.internationalCompletion, [["user match", set("source", "USER")], ["one team", (v) => ({ ...v, selectedTeams: [v.selectedTeams[0]] })]]],
  ["TierSeasonProjectionSchema", s.tierProjection, [["eight-team competition", set("competitionId", "LC_T20_LEAGUE_01")], ["roster version", set("projectionVersion", "LC_T20_ROSTER_SEASON_PROJECTION_V2")]]],
  ["TieredCareerDayStateSchema", s.tieredDayState, [["roster day version", set("version", "LC_T20_ROSTER_CAREER_DAY_V3")], ["two schedules", set("tierScheduleSha256s", [s.H(1), s.H(2)])], ["eight-team schedule field", (v) => ({ ...v, scheduleSha256: s.H(1) })]]],
  ["TierSeasonBlockSchema", s.tierBlock(1), [["57 completions", (v) => ({ ...v, completedMatches: repeat(s.tierMatchCompletion, 57) })]]],
  ["TieredSeasonStateCoreSchema", s.seasonStateCore, [["two tiers", (v) => ({ ...v, tiers: v.tiers.slice(0, 2) })], ["synthetic model", set("modelId", "synthetic-alpha-01")]]],
  ["TieredSeasonStateSchema", s.seasonState, [["25 internationals", (v) => ({ ...v, internationalCompletions: repeat(s.internationalCompletion, 25) })], ["no seal", drop("stateSha256")]]],
  ["CompletedInternationalMatchEventArchiveCoreSchema", s.internationalArchiveCore, [["lifecycle version", set("archiveVersion", "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V3_LIFECYCLE_MODEL")]]],
  ["CompletedInternationalMatchEventArchiveSchema", s.internationalArchive, [["no events", set("events", [])], ["no seal", drop("archiveSha256")]]],
  ["TieredSquadEconomyModelSchema", s.economyModel, [["two tiers", set("tierBudgetsK", [2500, 2100])], ["two cushion seasons", set("relegationCushionSeasons", 2)], ["pool 200", set("maxFreeAgentPoolSize", 200)]]],
  ["ClubBudgetBasisSchema", "TIER_WITH_CUSHION", [["unknown basis", () => "LOAN"]]],
  ["ClubBudgetStateV2Schema", s.budgetV2("team-09", 2), [["V1 version", set("budgetStateVersion", "LC_CLUB_BUDGET_STATE_V1")], ["no tier", drop("tierId")]]],
  ["PlayerContractV2Schema", s.contractV2, [["25 clubs", set("careerTeamIds", [...TEAM_IDS, "team-25"])]]],
  ["FreeAgentRecordV2Schema", s.freeAgentV2, [["25 clubs", set("careerTeamIds", [...TEAM_IDS, "team-25"])], ["no player", drop("player")]]],
  ["ClubCashTransactionTypeSchema", "ASSISTING_FEE", [["unknown type", () => "TRANSFER_FEE"]]],
  ["ClubCashLedgerEntryCoreSchema", s.cashLedgerEntryCore, [["negative credit", set("creditK", -1)], ["fractional balance", set("balanceAfterK", 1.5)]]],
  ["ClubCashLedgerEntrySchema", s.cashLedgerEntry, [["no seal", drop("entrySha256")]]],
  ["ClubCashBalanceSchema", s.cashState.balances[0], [["below 0", set("balanceK", -1)]]],
  ["CashTopUpSettingSchema", { mode: "FIXED_AMOUNT", amountK: 200 }, [["fixed 0", () => ({ mode: "FIXED_AMOUNT", amountK: 0 })], ["amount on NONE", () => ({ mode: "NONE", amountK: 5 })]]],
  ["ClubCashStateSchema", s.cashState, [["eight clubs", (v) => ({ ...v, balances: v.balances.slice(0, 8) })]]],
  ["SquadEconomyStateV2CoreSchema", s.economyCore, [["V1 model", set("model", { ...s.economyModel, modelVersion: "LC_SQUAD_ECONOMY_MODEL_FICTIONAL_V1" })], ["eight budgets", (v) => ({ ...v, clubBudgets: v.clubBudgets.slice(0, 8) })]]],
  ["SquadEconomyStateV2Schema", s.economy, [["V1 version", set("economyVersion", "LC_SQUAD_ECONOMY_STATE_V1")], ["no cash", drop("cash")]]],
  ["CompletedTierRecordSchema", s.completedTier(2), [["55 completions", (v) => ({ ...v, completedMatches: v.completedMatches.slice(1) })], ["three promoted", set("promotedTeamIds", ["team-09", "team-10", "team-11"])]]],
  ["NationsTableRowSchema", s.nationsTableRow, [["rank 9", set("rank", 9)]]],
  ["InternationalPlayerSeasonStatsSchema", s.internationalPlayerStats, [["25 matches", set("matches", 25)]]],
  ["ClubSeasonFinanceSchema", s.clubFinance("team-17", 3), [["no basis", drop("basis")]]],
  ["CompletedTieredSeasonRecordCoreSchema", s.completedSeasonCore, [["23 internationals", (v) => ({ ...v, internationalCompletions: v.internationalCompletions.slice(1) })], ["eight finances", (v) => ({ ...v, clubFinances: v.clubFinances.slice(0, 8) })]]],
  ["CompletedTieredSeasonRecordSchema", s.completedSeason, [["seven nations", (v) => ({ ...v, nationsTable: v.nationsTable.slice(1) })], ["no seal", drop("recordSha256")]]],
  ["PersistentWorldIdentityV2Schema", s.worldIdentityV2, [["eight-team world", set("worldPackId", "fictional-eight-01")], ["no nation pack", drop("nationPackCanonicalSha256")]]],
  ["TieredRollOfHonourEntrySchema", s.rollOfHonourEntry, [["two tier champions", set("tierChampionTeamIds", ["team-01", "team-09"])]]],
  ["TieredTeamHistoryRowSchema", s.teamHistoryRow("team-24"), [["no tier titles", drop("tierTitles")]]],
  ["TieredCareerProjectionCoreSchema", s.careerProjectionCore, [["eight history rows", (v) => ({ ...v, teamHistory: v.teamHistory.slice(0, 8) })], ["169 applied", set("activeSeasonMatchesApplied", 169)]]],
  ["TieredCareerProjectionSchema", s.careerProjection, [["V1 version", set("careerProjectionVersion", "LC_PERSISTENT_CAREER_PROJECTION_V1")]]],
  ["TieredRolloverReceiptSchema", s.rolloverReceipt, [["two promoted", set("promotedTeamIds", ["team-09", "team-10"])]]],
  ["NationalityLedgerEntrySchema", s.nationalityEntry, [["unknown reason", set("reason", "TRANSFER")], ["nation 9", set("nationId", "nation-09")]]],
  ["PersistentWorldStateV8CoreSchema", s.worldStateCore, [["V7 version", set("worldStateVersion", "LC_PERSISTENT_WORLD_STATE_V7")], ["V1 identity", set("worldIdentity.worldIdentityVersion", "LC_PERSISTENT_WORLD_IDENTITY_V1")]]],
  ["PersistentWorldStateV8Schema", s.worldState, [["no seal", drop("stateSha256")], ["V1 economy", set("economy.economyVersion", "LC_SQUAD_ECONOMY_STATE_V1")]]],
  ["PersistentWorldStateV8StoredSchema", s.worldStateStored, [["full record stored", (v) => ({ ...v, completedSeasons: [s.completedSeason] })]]],
  ["TieredWorldSaveSummarySchema", s.saveSummary, [["169 fixtures", set("completedFixtures", 169)], ["no internationals", drop("completedInternationals")]]],
  ["PersistentWorldPortableV9ManifestSchema", s.portableV9Manifest, [["V7 save", set("saveSchema", "LC_PERSISTENT_WORLD_SAVE_V7")], ["V8 archive", set("archiveVersion", "LC_PERSISTENT_WORLD_PORTABLE_V8_WORLD_V7")]]],
];

describe("tiered world contracts (plan step 5, stage 2)", () => {
  it("keeps the tiered schemas off the package entry the web app imports", () => {
    for (const [name] of cases) expect(name in base, name).toBe(false);
  });
  it("covers every new schema exactly once, each with a generated JSON Schema", () => {
    const names = cases.map(([name]) => name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toHaveLength(59);
    for (const name of names) expect(readFileSync(`packages/contracts/schemas/${name}.json`, "utf8")).toContain(`urn:lcxxvi:${name.replace(/Schema$/, "")}:1`);
  });

  describe.each(cases)("%s", (name, sample, breakers) => {
    const zod = c[name] as unknown as z.ZodType;
    it("accepts a valid record in Zod and the generated JSON Schema", () => {
      const parsed = zod.safeParse(sample);
      expect(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues.slice(0, 3))).toBe(true);
      const validate = jsonSchema(name);
      expect(validate(sample), JSON.stringify(validate.errors?.slice(0, 3))).toBe(true);
    });
    it.each(breakers)("refuses: %s", (_label, breaker) => {
      const broken = breaker(sample);
      expect(zod.safeParse(broken).success).toBe(false);
      expect(jsonSchema(name)(broken)).toBe(false);
    });
    if (sample !== null && typeof sample === "object" && !Array.isArray(sample) && !("mode" in sample)) {
      it("refuses an unknown key", () => {
        expect(zod.safeParse(extra(sample)).success).toBe(false);
        expect(jsonSchema(name)(extra(sample))).toBe(false);
      });
    }
  });

  it("leaves the eight-team records closed to tiered values", () => {
    expect(c.SeasonFixtureSchema.safeParse({ ...s.tierSchedule(1).fixtures[0], ordinal: 56 }).success).toBe(false);
    expect(c.T20LeagueCompetitionManifestSchema.safeParse({ ...s.competition }).success).toBe(false);
    expect(c.PersistentWorldIdentitySchema.safeParse({ ...s.worldIdentityV2, worldIdentityVersion: "LC_PERSISTENT_WORLD_IDENTITY_V1" }).success).toBe(false);
  });
});
