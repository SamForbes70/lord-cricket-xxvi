/**
 * ADR 049 (docs/decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md): the bowling-line (off stump only) and
 * death-yorker standing orders. The compiler; LC_DIRECTIVE_JOURNAL_V2, which only a sheet with a new order makes and
 * only on calibrated-t20-04; and LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES, the only archive that carries a V2 journal.
 * V1 journals, V8 and V11 archives stay as they were.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  appendDirectiveEntry, canonicalJson, directiveJournalNeedsExport, directiveSheetForTeam, directiveSheetNeedsV2, DirectiveJournalSchema,
  DirectiveSheetSchema, DirectiveSheetV2Schema, EMPTY_DIRECTIVE_SHEET, emptyDirectiveJournal, isEmptyDirectiveSheet, replayDirectiveJournal,
  upgradeDirectiveJournalToV2, type DirectiveSheet,
} from "@lcxxvi/contracts";
import { compileT20BowlingDirectives, mergeDirectiveSheets, type T20DirectiveContext } from "@lcxxvi/ai";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { EXHIBITION_T20_MODEL_ID, GAMEPLAY_T20_MODEL_ID, executeT20Command, fixtureAutopilotStep, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import {
  BOWLING_ORDERS_MODEL_REFUSAL, journalWithDirectiveSheet, proposeT20DirectiveCommand,
} from "../../apps/web/src/match/directive-runtime.js";
import { directiveSourceText, sheetLines } from "../../apps/web/src/match/standing-orders-text.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS, UI_VERSION, t20ArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const IMPORT_PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS];
const AT = "2026-12-04T00:00:00.000Z";
const sheet = (s: Partial<DirectiveSheet>): DirectiveSheet => ({ ...EMPTY_DIRECTIVE_SHEET, ...s });

const skills = (total: number) => ({ timing: total / 4, power: total / 4, defence: total / 4, rotation: total / 4 });
const bowler = (playerId: string, skill: number, style: string | null = "FAST") =>
  ({ playerId, bowlingStyle: style, control: skill, movement: skill, variation: skill, stamina: skill });
const XI = [bowler("o1", 80), bowler("o2", 70), bowler("o3", 60), bowler("o4", 50), bowler("o5", 40), bowler("o6", 30), bowler("ok", 10, null)];
const ctx = (over: Partial<T20DirectiveContext> = {}): T20DirectiveContext => ({
  inningsLegalBalls: 100, inningsRuns: 150, wicketsLost: 4, targetToWin: null,
  strikerId: "s", strikerOrder: 0, partnerId: "p", strikerSkills: skills(260), partnerSkills: skills(240),
  bowlerId: "o2", bowlerStyle: "PACE", oppositionBowlers: XI, oppositionKeeperId: "ok", shortBallsThisOver: 0, ...over,
});
const GOOD = { length: "GOOD", effort: "NORMAL" } as const;

describe("ADR 049: the directive compiler", () => {
  it("bowls the off-stump line every ball, in every phase, and says so", () => {
    for (const balls of [0, 50, 100]) {
      const out = compileT20BowlingDirectives(ctx({ inningsLegalBalls: balls }), sheet({ line: "OFF" }), GOOD);
      expect(out).toEqual({ ...GOOD, line: "OFF", sources: [{ directive: "LINE", field: "line", value: "OFF", base: "STUMPS", subjectId: "o2", note: "Bowl the off-stump line" }] });
    }
    // Already on the off line: the line is still set, with nothing to explain.
    expect(compileT20BowlingDirectives(ctx(), sheet({ line: "OFF" }), { ...GOOD, line: "OFF" })).toEqual({ ...GOOD, line: "OFF", sources: [] });
    // No line order: no line.
    expect(compileT20BowlingDirectives(ctx(), sheet({ deathYorkers: "NONE" }), GOOD).line).toBeNull();
  });

  it("death yorkers: overs 16 to 20, pace only; ALL bowls every ball a yorker, NONE bowls yorkers at a good length", () => {
    const all = sheet({ deathYorkers: "ALL" }), none = sheet({ deathYorkers: "NONE" });
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 90 }), all, GOOD)).toMatchObject({ length: "YORKER", sources: [{ directive: "DEATH_YORKERS", value: "YORKER", base: "GOOD", note: "Yorkers at the death: every ball a yorker" }] });
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 89 }), all, GOOD)).toEqual({ ...GOOD, line: null, sources: [] });
    expect(compileT20BowlingDirectives(ctx({ bowlerStyle: "SPIN" }), all, GOOD)).toEqual({ ...GOOD, line: null, sources: [] });
    // A bowler with no public style counts as pace, as in the round 4 measurement.
    expect(compileT20BowlingDirectives(ctx({ bowlerStyle: null as never }), all, GOOD).length).toBe("YORKER");
    expect(compileT20BowlingDirectives(ctx(), none, { length: "YORKER", effort: "MAXIMUM" })).toMatchObject({ length: "GOOD", effort: "MAXIMUM", sources: [{ directive: "DEATH_YORKERS", value: "GOOD", base: "YORKER" }] });
    expect(compileT20BowlingDirectives(ctx(), none, { length: "FULL", effort: "NORMAL" })).toEqual({ length: "FULL", effort: "NORMAL", line: null, sources: [] });
    expect(compileT20BowlingDirectives(ctx({ bowlerStyle: "SPIN" }), none, { length: "YORKER", effort: "NORMAL" }).length).toBe("YORKER");
    // ALL stands over a short-ball quota at the death (every ball a yorker).
    const both = sheet({ deathYorkers: "ALL", bowlers: { o2: { shortBalls: { perOver: 1, ball: 4 } } } });
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 99 }), both, GOOD).length).toBe("YORKER");
    // Both orders together.
    expect(compileT20BowlingDirectives(ctx(), sheet({ line: "OFF", deathYorkers: "ALL" }), GOOD)).toMatchObject({ length: "YORKER", line: "OFF" });
  });

  it("a V1 sheet compiles as before, and merges to a V1 sheet", () => {
    const v1 = sheet({ bowlers: { o2: { spell: ["CONSERVE", null, "MAXIMUM"] } } });
    expect(compileT20BowlingDirectives(ctx(), v1, GOOD)).toMatchObject({ effort: "MAXIMUM", line: null });
    expect(Object.keys(mergeDirectiveSheets(v1, EMPTY_DIRECTIVE_SHEET)).sort()).toEqual(["batters", "bowlers", "seeOff", "target"]);
    expect(mergeDirectiveSheets(v1, sheet({ line: "OFF" }))).toMatchObject({ line: "OFF", bowlers: v1.bowlers });
  });
});

describe("ADR 049: LC_DIRECTIVE_JOURNAL_V2", () => {
  it("the sheet schemas: V1 refuses the new orders; V2 takes the off line and ALL or NONE, and never the leg line", () => {
    expect(DirectiveSheetSchema.safeParse(sheet({ line: "OFF" })).success).toBe(false);
    expect(DirectiveSheetSchema.safeParse(sheet({ deathYorkers: "ALL" })).success).toBe(false);
    expect(DirectiveSheetV2Schema.parse(sheet({ line: "OFF", deathYorkers: "NONE" }))).toMatchObject({ line: "OFF", deathYorkers: "NONE" });
    expect(DirectiveSheetV2Schema.safeParse(sheet({ line: "LEG" as never })).success).toBe(false);
    expect(DirectiveSheetV2Schema.safeParse(sheet({ line: "STUMPS" as never })).success).toBe(false);
    expect(directiveSheetNeedsV2(EMPTY_DIRECTIVE_SHEET)).toBe(false);
    expect(directiveSheetNeedsV2(sheet({ deathYorkers: "NONE" }))).toBe(true);
    expect(isEmptyDirectiveSheet(sheet({ line: "OFF" }))).toBe(false);
  });

  it("a journal becomes V2 only with a new order on calibrated-t20-04, keeps its entries, and V1 refuses V2 entries", () => {
    const v1Orders = sheet({ bowlers: { o2: { shortBalls: { perOver: 0, ball: 4 } } } });
    const first = journalWithDirectiveSheet(emptyDirectiveJournal(), EXHIBITION_T20_MODEL_ID, 2, "a", v1Orders);
    if ("error" in first) throw new Error(first.error);
    expect(first.journal.version).toBe("LC_DIRECTIVE_JOURNAL_V1");
    expect(DirectiveJournalSchema.parse(first.journal)).toEqual(first.journal);
    // Elsewhere the new orders are refused and the journal is left alone.
    for (const model of [GAMEPLAY_T20_MODEL_ID, "calibrated-t20-02"]) expect(journalWithDirectiveSheet(first.journal, model, 3, "a", sheet({ line: "OFF" }))).toEqual({ error: BOWLING_ORDERS_MODEL_REFUSAL });
    const v1Before = canonicalJson(first.journal);
    const second = journalWithDirectiveSheet(first.journal, EXHIBITION_T20_MODEL_ID, 3, "a", sheet({ line: "OFF", deathYorkers: "ALL" }));
    if ("error" in second) throw new Error(second.error);
    expect(canonicalJson(first.journal)).toBe(v1Before);
    expect(second.journal.version).toBe("LC_DIRECTIVE_JOURNAL_V2");
    expect(second.journal.entries[0]).toEqual(first.journal.entries[0]);
    expect(directiveSheetForTeam(second.journal, "a")).toEqual(sheet({ line: "OFF", deathYorkers: "ALL" }));
    expect(replayDirectiveJournal(JSON.parse(JSON.stringify(second.journal)))).toEqual(second.journal);
    expect(directiveJournalNeedsExport(second.journal)).toBe(true);
    // Once V2, a V1 sheet keeps it V2.
    const third = journalWithDirectiveSheet(second.journal, EXHIBITION_T20_MODEL_ID, 4, "a", EMPTY_DIRECTIVE_SHEET);
    if ("error" in third) throw new Error(third.error);
    expect(third.journal.version).toBe("LC_DIRECTIVE_JOURNAL_V2");
    // Upgrading twice changes nothing.
    expect(upgradeDirectiveJournalToV2(second.journal)).toEqual(second.journal);
    // A V1 journal refuses a new order and a LINE application.
    expect(() => appendDirectiveEntry(first.journal, { kind: "SHEET", matchRevision: 5, teamId: "a", sheet: sheet({ line: "OFF" }) })).toThrow();
    expect(() => appendDirectiveEntry(first.journal, { kind: "APPLIED", matchRevision: 5, commandId: "ui-5", teamId: "a", by: "USER", plan: "BOWLING",
      sources: [{ directive: "LINE", field: "line", value: "OFF", base: "STUMPS", subjectId: "o2", note: "Bowl the off-stump line" }] })).toThrow();
    expect(() => replayDirectiveJournal({ ...second.journal, version: "LC_DIRECTIVE_JOURNAL_V1" })).toThrow();
  });

  it("words: the orders in force and the inspector's explanation", () => {
    expect(sheetLines(sheet({ line: "OFF", deathYorkers: "ALL" }), (id) => id)).toEqual([
      "Every bowler: bowl the off-stump line", "Pace bowlers, overs 16 to 20: every ball a yorker",
    ]);
    expect(sheetLines(sheet({ deathYorkers: "NONE" }), (id) => id)).toEqual(["Pace bowlers, overs 16 to 20: no yorkers (bowled at a good length)"]);
    const [line] = compileT20BowlingDirectives(ctx(), sheet({ line: "OFF" }), GOOD).sources;
    expect(directiveSourceText(line!, () => "Bowler Two")).toBe("Line off stump (would have been stumps): Bowl the off-stump line (Bowler Two)");
    const [yorker] = compileT20BowlingDirectives(ctx(), sheet({ deathYorkers: "ALL" }), GOOD).sources;
    expect(directiveSourceText(yorker!, () => "Bowler Two")).toBe("Length yorker (would have been good length): Yorkers at the death: every ball a yorker (Bowler Two)");
  });
});

type Ctl = ReturnType<typeof createMatchController>;
function started(model: string): Ctl {
  const ctl = createMatchController(worldBytes, manifest, () => "adr-049-seed", () => ({ gameId: `game-adr-049-${model}`, matchId: "human-t20" }));
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
    selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id, model });
  if (r.error) throw new Error(r.error);
  return ctl;
}
function play(ctl: Ctl, n: number): T20Session {
  let s = ctl.snapshot()!;
  for (let i = 0; i < n && s.core.phase !== "COMPLETE"; i++) s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  ctl.restore(s);
  return ctl.snapshot()!;
}
function summaryFor(s: T20Session): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "ADR 049", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
  };
}
function readyWithPlan(ctl: Ctl, after: number): T20Session {
  let s = play(ctl, after);
  for (let i = 0; i < 200 && !(s.core.phase === "READY" && s.core.bowlingPlan); i++) s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  return s;
}

describe("ADR 049: the live runtime", () => {
  it("proposes SET_BOWLING_PLAN with the off line and the plan's five fields only", () => {
    const s = readyWithPlan(started(EXHIBITION_T20_MODEL_ID), 20);
    const i = s.core.innings[s.core.activeInningsIndex]!.innings;
    const journal = emptyDirectiveJournal();
    const command = proposeT20DirectiveCommand(s, i.bowlingTeamId, sheet({ line: "OFF" }), journal);
    expect(command?.kind).toBe("SET_BOWLING_PLAN");
    expect(Object.keys(command!.payload as object).sort()).toEqual(["bowlerId", "effort", "length", "line", "variationId"]);
    expect(command!.payload).toMatchObject({ line: "OFF", bowlerId: s.core.bowlingPlan!.bowlerId, variationId: s.core.bowlingPlan!.variationId });
    const next = executeT20Command(s, command!).session;
    expect(next.core.bowlingPlan?.line).toBe("OFF");
    // Once on the off line, nothing more to send.
    expect(proposeT20DirectiveCommand(next, i.bowlingTeamId, sheet({ line: "OFF" }), journal)).toBeNull();
  });
});

describe("ADR 049: LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES", () => {
  it("a V2 journal travels in V12 only; a V1 journal still travels in V11; V12 reads back to the same match", async () => {
    const ctl = started(EXHIBITION_T20_MODEL_ID);
    const s = play(ctl, 30);
    const pins = t20ArchivePinsFor(s.setup.versions);
    const teamId = s.setup.teams[0].teamId;
    const v1 = appendDirectiveEntry(emptyDirectiveJournal(), { kind: "SHEET", matchRevision: s.revision, teamId, sheet: sheet({ bowlers: {} , target: { bowler: "FIFTH_BOWLER", boost: 1 } }) });
    const r = journalWithDirectiveSheet(v1, EXHIBITION_T20_MODEL_ID, s.revision, teamId, sheet({ line: "OFF", deathYorkers: "NONE" }));
    if ("error" in r) throw new Error(r.error);
    const v2 = r.journal;
    const v11 = await createPortableArchive(s, summaryFor(s), pins, AT, null, null, null, null, v1);
    expect((await readPortableArchive(v11, IMPORT_PINS)).manifest.archiveVersion).toBe("LC_ARCHIVE_V11_T20_EXHIBITION_MODEL");
    const v12 = await createPortableArchive(s, summaryFor(s), pins, AT, null, null, null, null, v2);
    const read = await readPortableArchive(v12, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES");
    expect(read.manifest.pins).toEqual(pins);
    expect(read.directiveJournal).toEqual(v2);
    expect(canonicalJson(read.session)).toBe(canonicalJson(s));
    // The same archive bytes for the same inputs.
    expect(canonicalJson([...await createPortableArchive(s, summaryFor(s), pins, AT, null, null, null, null, v2)])).toBe(canonicalJson([...v12]));

    // V12 relabelled V11 or V8 (padded with JSON whitespace, as the zip rewrite keeps each entry's length): refused.
    const label = '"LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES"';
    const pad = (to: string) => `${to}${" ".repeat(label.length - to.length)}`;
    await expect(readPortableArchive(rewriteZipEntryText(v12, "manifest.json", label, pad('"LC_ARCHIVE_V11_T20_EXHIBITION_MODEL"')), IMPORT_PINS))
      .rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    await expect(readPortableArchive(rewriteZipEntryText(v12, "manifest.json", label, pad('"LC_ARCHIVE_V8_DIRECTIVES"')), IMPORT_PINS))
      .rejects.toThrow(/ARCHIVE_MODEL_VERSION_MISMATCH|ARCHIVE_DIRECTIVES_VERSION_MISMATCH/);
    // A V12 whose journal claims V1 is refused.
    await expect(readPortableArchive(rewriteZipEntryText(v12, "directive-journal.json", '"LC_DIRECTIVE_JOURNAL_V2"', '"LC_DIRECTIVE_JOURNAL_V1"'), IMPORT_PINS))
      .rejects.toThrow();
    // The reader of the build before this change refuses a V12 file outright.
    await expect(readPortableArchive(v12, IMPORT_PINS.filter((p) => p.model !== "calibrated-t20-04"))).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
  });

  it("a V2 journal on any other match is refused at export", async () => {
    const s = play(started(GAMEPLAY_T20_MODEL_ID), 20);
    const v2 = upgradeDirectiveJournalToV2(appendDirectiveEntry(emptyDirectiveJournal(), { kind: "SHEET", matchRevision: s.revision, teamId: s.setup.teams[0].teamId, sheet: EMPTY_DIRECTIVE_SHEET }));
    await expect(createPortableArchive(s, summaryFor(s), t20ArchivePinsFor(s.setup.versions), AT, null, null, null, null, v2)).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  });
});
