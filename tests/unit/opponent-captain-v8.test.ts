/**
 * The opponent captain that chases better (docs/pavilion/step12/OPPONENT_CHASE_V8.md; owner item 283): batting policy V4 is
 * V3 when setting a total and the fixture captain's rule K4 in a chase; captain V8 plays as V7 until a chase; and a match
 * names V8 in LC_DIRECTIVE_JOURNAL_V4, which travels only in LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  appendDirectiveEntry, canonicalJson, directiveJournalNeedsExport, DirectiveJournalSchema, EMPTY_DIRECTIVE_SHEET, emptyDirectiveJournal, emptyDirectiveJournalV4,
  EveryDirectiveJournalSchema, replayDirectiveJournal, upgradeDirectiveJournalToV2, type DirectiveJournal, type DirectiveSheet,
} from "@lcxxvi/contracts";
import { adviseT20BattingV3, adviseT20BattingV4, type BatterSkills } from "@lcxxvi/ai";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { executeT20Command, EXHIBITION_T20_MODEL_ID, fixtureAutopilotStep, GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_T20_MODEL_ID, t20FixtureBattingPlan, type T20Session } from "@lcxxvi/simulation";
import { proposeCaptainCommand } from "../../apps/web/src/match/advance-with-captains.js";
import { proposeOpponentT20Command, type T20OpponentCaptain } from "../../apps/web/src/match/ai-opponent.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { journalWithDirectiveSheet, newMatchJournal, newMatchPlace } from "../../apps/web/src/match/directive-runtime.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, t20ArchivePinsFor, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

const batter = (total: number): BatterSkills => ({ timing: total / 4, power: total / 4, defence: total / 4, rotation: total / 4 });
const PAIRS = [[260, 240], [120, 240], [260, 120], [120, 120], [null, 240], [120, null]] as const;

describe("LC_T20_BATTING_POLICY_V4", () => {
  it("is V3 when setting a total and rule K4 in a chase, in every situation", () => {
    let chases = 0;
    for (let balls = 0; balls < 120; balls += 1) for (let wickets = 0; wickets < 10; wickets += 1) for (const [striker, partner] of PAIRS) {
      const view = {
        inningsLegalBalls: balls, inningsRuns: 40, wicketsLost: wickets, targetToWin: null as number | null,
        striker: striker === null ? null : batter(striker), partner: partner === null ? null : batter(partner),
      };
      expect(adviseT20BattingV4(view)).toEqual({ ...adviseT20BattingV3(view), policyId: "LC_T20_BATTING_POLICY_V4" });
      for (const needed of [1, 5, 10, 25, 45, 70, 100, 140, 180, 230]) {
        const { aggression, intent } = adviseT20BattingV4({ ...view, targetToWin: 40 + needed });
        const k4 = t20FixtureBattingPlan({ inningsLegalBalls: balls, inningsRuns: 40, wicketsLost: wickets, targetToWin: 40 + needed, strikerSkill: striker, partnerSkill: partner }, "K4");
        if (aggression !== k4.aggression || intent !== k4.intent) throw new Error(`${balls} balls, ${wickets} out, ${needed} needed, ${striker}/${partner}: ${aggression} ${intent}, K4 ${k4.aggression} ${k4.intent}`);
        chases += 1;
      }
    }
    expect(chases).toBe(120 * 10 * PAIRS.length * 10);
  });
});

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const AT = "2026-12-26T00:00:00.000Z";
const PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS];
const DELEGATION = { version: "LC_DELEGATION_JOURNAL_V1" as const, changes: [] };
const FLAGS = { matchAware: false, clubStyle: false };
const sheet = (s: Partial<DirectiveSheet>): DirectiveSheet => ({ ...EMPTY_DIRECTIVE_SHEET, ...s });

function started(model: string): T20Session {
  const ctl = createMatchController(worldBytes, manifest, () => "captain-v8-seed", () => ({ gameId: "game-captain-v8", matchId: "human-t20" }));
  const catalog = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog!;
  const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
    selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model });
  if (r.error) throw new Error(r.error);
  return ctl.snapshot() as T20Session;
}
/** Plays a match with a captain on both sides, or with the captain a journal names. */
function play(model: string, propose: (s: T20Session, teamId: string) => ReturnType<typeof proposeOpponentT20Command>): T20Session {
  let s = started(model);
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 3000) throw new Error("no progress");
    const proposed = s.setup.teams.reduce<ReturnType<typeof proposeOpponentT20Command>>((had, t) => had ?? propose(s, t.teamId), null);
    const command = proposed ?? (s.core.phase === "READY" ? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } } as never : fixtureAutopilotStep(s));
    s = executeT20Command(s, { ...command, commandId: `v8-${s.revision + 1}`, expectedRevision: s.revision }).session;
  }
  return s;
}
const by = (captain: T20OpponentCaptain) => (s: T20Session, teamId: string) => proposeOpponentT20Command(s, teamId, undefined, false, false, captain);
const named = (journal: DirectiveJournal | null) => (s: T20Session, teamId: string) => proposeCaptainCommand(s, { teamId, delegated: false }, FLAGS, DELEGATION, journal) as ReturnType<typeof proposeOpponentT20Command>;
const summaryFor = (s: T20Session): SaveSummary => ({
  saveId: "auto:v8", kind: "AUTO", title: "V8", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});

describe("LC_T20_TACTICAL_CAPTAIN_V8", () => {
  const v8 = play(EXHIBITION_T20_MODEL_ID, by({ version: "V8" }));
  const v7 = play(EXHIBITION_T20_MODEL_ID, by({ version: "V7" }));

  it("plays the first innings as V7 does and the chase its own way, the same every time", () => {
    const first = (s: T20Session) => canonicalJson(s.core.innings[0]);
    const second = (s: T20Session) => canonicalJson(s.core.innings[1]);
    expect(first(v8)).toBe(first(v7));
    expect(second(v8)).not.toBe(second(v7));
    expect(play(EXHIBITION_T20_MODEL_ID, by({ version: "V8" })).lastEventHash).toBe(v8.lastEventHash);
  });

  it("captains the match whose journal names it; a V7 journal, a V6 journal and no journal keep theirs", () => {
    expect(play(EXHIBITION_T20_MODEL_ID, named(emptyDirectiveJournalV4(true))).lastEventHash).toBe(v8.lastEventHash);
    expect(play(EXHIBITION_T20_MODEL_ID, named(emptyDirectiveJournal())).lastEventHash).toBe(v7.lastEventHash);
    const v6 = play(EXHIBITION_T20_MODEL_ID, by({ version: "V6" })).lastEventHash;
    expect(play(EXHIBITION_T20_MODEL_ID, named(emptyDirectiveJournal("LC_T20_TACTICAL_CAPTAIN_V6"))).lastEventHash).toBe(v6);
    expect(play(EXHIBITION_T20_MODEL_ID, named(null)).lastEventHash).toBe(v6);
  });

  it("is given only to the new matches it was measured for", () => {
    expect(newMatchJournal("T20", EXHIBITION_T20_MODEL_ID, "EXHIBITION")).toEqual(emptyDirectiveJournalV4(true));
    expect(newMatchJournal("T20", GAMEPLAY_T20_MODEL_ID, "CAREER")).toEqual(emptyDirectiveJournalV4(false));
    expect(newMatchJournal("T20", GAMEPLAY_T20_MODEL_ID, "EXHIBITION")).toEqual(emptyDirectiveJournal());
    for (const model of ["synthetic-alpha-01", EXHIBITION_T20_MODEL_ID]) expect(newMatchJournal("T20", model, "CAREER")).toBeNull();
    expect(newMatchJournal("ODI", GAMEPLAY_ODI_MODEL_ID, "EXHIBITION")).toMatchObject({ version: "LC_DIRECTIVE_JOURNAL_V3" });
    // Edited players were not measured: they keep today's captains.
    expect(newMatchJournal("T20", EXHIBITION_T20_MODEL_ID, "EDITED_EXHIBITION")).toEqual(emptyDirectiveJournal());
    expect(newMatchPlace({})).toBe("EXHIBITION");
    expect(newMatchPlace({ worldCopy: {} as never })).toBe("EDITED_EXHIBITION");
    expect(newMatchPlace({ rosterPack: {} as never })).toBe("OTHER");
    const launch = (launchVersion: string, over = {}) => ({ careerFixture: { launchVersion, ...over } as never, rosterPack: {} as never });
    expect(newMatchPlace(launch("LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL"))).toBe("CAREER");
    expect(newMatchPlace(launch("LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL", { worldCopy: {} }))).toBe("OTHER");
    expect(newMatchPlace(launch("LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED"))).toBe("CAREER");
    for (const other of ["V3_ROSTER", "V4_LIFECYCLE", "V7_TIERED_PAGE"]) expect(newMatchPlace(launch(`LC_CAREER_USER_MATCH_LAUNCH_${other}`))).toBe("OTHER");
    for (const format of ["T20", "ODI", "RED_BALL"]) expect(newMatchJournal(format, GAMEPLAY_T20_MODEL_ID, "OTHER")).toBeNull();
  });
});

describe("LC_DIRECTIVE_JOURNAL_V4", () => {
  const entry = (s: DirectiveSheet) => ({ kind: "SHEET" as const, matchRevision: 1, teamId: "team-01", sheet: s });

  it("names only V8, holds every T20 order without an upgrade, and is refused by the older schemas", () => {
    const journal = emptyDirectiveJournalV4(true);
    expect(replayDirectiveJournal(journal)).toEqual(journal);
    expect(() => replayDirectiveJournal({ ...journal, captain: "LC_T20_TACTICAL_CAPTAIN_V7" })).toThrow();
    expect(() => replayDirectiveJournal({ ...emptyDirectiveJournal(), captain: "LC_T20_TACTICAL_CAPTAIN_V8" })).toThrow();
    expect(DirectiveJournalSchema.safeParse(journal).success).toBe(false);
    expect(EveryDirectiveJournalSchema.safeParse(journal).success).toBe(false);
    expect(() => upgradeDirectiveJournalToV2(journal)).toThrow("DIRECTIVE_JOURNAL_FORMAT_MISMATCH");
    const r = journalWithDirectiveSheet(journal, EXHIBITION_T20_MODEL_ID, 1, "team-01", sheet({ line: "OFF" }));
    expect(r).toMatchObject({ journal: { version: "LC_DIRECTIVE_JOURNAL_V4", captain: "LC_T20_TACTICAL_CAPTAIN_V8", entries: [{ sheet: { line: "OFF" } }] } });
  });

  it("takes no orders in a career match, so it never travels in an export", () => {
    const journal = emptyDirectiveJournalV4(false);
    expect(() => appendDirectiveEntry(journal, entry(EMPTY_DIRECTIVE_SHEET))).toThrow("DIRECTIVE_JOURNAL_TAKES_NO_ORDERS");
    const forged = { ...appendDirectiveEntry(emptyDirectiveJournalV4(true), entry(EMPTY_DIRECTIVE_SHEET)), playerOrders: false };
    expect(() => replayDirectiveJournal(forged)).toThrow("DIRECTIVE_JOURNAL_TAKES_NO_ORDERS");
    expect(directiveJournalNeedsExport(journal)).toBe(false);
  });
});

describe("LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8", () => {
  it("holds a V8 match's orders and nothing else does; a match without orders is a V11 archive as before", async () => {
    const s = started(EXHIBITION_T20_MODEL_ID), pins = t20ArchivePinsFor(s.setup.versions), teamId = s.setup.teams[0].teamId;
    const make = (journal: DirectiveJournal | null) => createPortableArchive(s, summaryFor(s), pins, AT, null, null, null, null, journal);
    const order = { kind: "SHEET" as const, matchRevision: s.revision, teamId, sheet: sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 } }) };
    const journal = appendDirectiveEntry(emptyDirectiveJournalV4(true), order);
    const bytes = await make(journal);
    const read = await readPortableArchive(bytes, PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8");
    expect(read.directiveJournal).toEqual(journal);
    expect(canonicalJson(read.session)).toBe(canonicalJson(s));
    expect([...await make(emptyDirectiveJournalV4(true))]).toEqual([...await make(null)]);
    const label = '"LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8"';
    const relabel = (to: string) => rewriteZipEntryText(bytes, "manifest.json", label, `"${to}"`.padEnd(label.length));
    for (const other of ["LC_ARCHIVE_V11_T20_EXHIBITION_MODEL", "LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES"])
      await expect(readPortableArchive(relabel(other), PINS)).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    expect((await readPortableArchive(await make(appendDirectiveEntry(emptyDirectiveJournal(), order)), PINS)).manifest.archiveVersion).toBe("LC_ARCHIVE_V11_T20_EXHIBITION_MODEL");
    // Off calibrated-t20-04 there is no archive for it.
    const other = started(GAMEPLAY_T20_MODEL_ID);
    await expect(createPortableArchive(other, summaryFor(other), t20ArchivePinsFor(other.setup.versions), AT, null, null, null, null, journal)).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  });
});
