/**
 * One-day standing orders, stage 1 (docs/design/ONE_DAY_STANDING_ORDERS.md): the one-day order journal
 * (LC_DIRECTIVE_JOURNAL_V3), the one-day batting compiler (LC_ODI_DIRECTIVE_COMPILER_V1), the live runtime and the export
 * (LC_ARCHIVE_V13_ODI_DIRECTIVES). The compiler is tested on fixed states; one short recorded match serves the rest.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  AnyDirectiveJournalSchema, appendDirectiveEntry, canonicalJson, directiveJournalAtRevision, directiveJournalNeedsExport, directiveSheetForTeam,
  emptyDirectiveJournal, emptyODIDirectiveJournal, EMPTY_DIRECTIVE_SHEET, replayDirectiveJournal, upgradeDirectiveJournalToV2,
  type DirectiveJournal, type DirectiveSheet, type ODIDirectiveSheet,
} from "@lcxxvi/contracts";
import { compileODIBattingDirectives, odiDirectivePhase, type BattingPlanValues, type ODIDirectiveContext } from "@lcxxvi/ai";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { createSaveBundle, MemoryBundleBackend, SaveBundleReader } from "@lcxxvi/persistence/save-bundle";
import { canonicalStateBytes, executeODICommand, GAMEPLAY_ODI_MODEL_ID, rehydrateODISession, sha256Hex, type ODISession } from "@lcxxvi/simulation";
import { captainSeats, proposeCaptainCommand } from "../../apps/web/src/match/advance-with-captains.js";
import { proposeOpponentODICommand } from "../../apps/web/src/match/ai-opponent.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { directiveProvenance, directivesForDelivery, journalWithDirectiveSheet, ODI_BOWLING_ORDERS_REFUSAL } from "../../apps/web/src/match/directive-runtime.js";
import { ODI_GAMEPLAY_ARCHIVE_PINS, odiArchivePinsFor, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

const NO_DELEGATION = { version: "LC_DELEGATION_JOURNAL_V1" as const, changes: [] };
const BASE: BattingPlanValues = { aggression: 2, intent: "NORMAL" };
const sheet = (s: Partial<ODIDirectiveSheet>): ODIDirectiveSheet => ({ batters: {}, target: null, seeOff: null, ...s });
const bowler = (playerId: string, control: number) => ({ playerId, bowlingStyle: "FAST", control, movement: control, variation: control, stamina: 50 });
/** Six bowlers, b1 the strongest to b6 the weakest: the fifth bowler is b5. */
const ctx = (over: Partial<ODIDirectiveContext> = {}): ODIDirectiveContext => ({
  inningsLegalBalls: 0, strikerId: "s", partnerId: "p",
  strikerSkills: { timing: 40, power: 40, defence: 40, rotation: 40 }, partnerSkills: { timing: 70, power: 70, defence: 70, rotation: 70 },
  bowlerId: "b3", oppositionBowlers: [90, 80, 70, 60, 50, 40].map((c, i) => bowler(`b${i + 1}`, c)) as ODIDirectiveContext["oppositionBowlers"],
  oppositionKeeperId: "k", ...over,
});
const plan = (c: ODIDirectiveContext, s: ODIDirectiveSheet, base = BASE) => {
  const { aggression, intent } = compileODIBattingDirectives(c, s, base);
  return [aggression, intent];
};

describe("LC_DIRECTIVE_JOURNAL_V3", () => {
  const orders = sheet({ batters: { "p-1": { tempo: { role: "ANCHOR", levels: [1, 2, 3] }, strike: "ROTATE" } }, target: { bowler: "FIFTH_BOWLER", boost: 1 } });
  const journal = appendDirectiveEntry(emptyODIDirectiveJournal(), { kind: "SHEET", matchRevision: 3, teamId: "team-01", sheet: orders });

  it("is one-day only, names a one-day captain, and holds batting orders only", () => {
    expect(emptyODIDirectiveJournal()).toEqual({ version: "LC_DIRECTIVE_JOURNAL_V3", format: "ODI", captain: "LC_ODI_TACTICAL_CAPTAIN_V2", entries: [] });
    expect(replayDirectiveJournal({ ...journal, captain: "LC_ODI_TACTICAL_CAPTAIN_V3" }).captain).toBe("LC_ODI_TACTICAL_CAPTAIN_V3");
    for (const bad of [{ format: "T20" }, { format: undefined }, { captain: "LC_T20_TACTICAL_CAPTAIN_V7" }, { version: "LC_DIRECTIVE_JOURNAL_V1" }, { version: "LC_DIRECTIVE_JOURNAL_V2" }])
      expect(() => replayDirectiveJournal(JSON.parse(JSON.stringify({ ...journal, ...bad }))), JSON.stringify(bad)).toThrow();
    for (const extra of [{ bowlers: {} }, { line: "OFF" }, { deathYorkers: "ALL" }])
      expect(() => appendDirectiveEntry(journal, { kind: "SHEET", matchRevision: 4, teamId: "team-01", sheet: { ...orders, ...extra } as ODIDirectiveSheet })).toThrow();
    expect(() => appendDirectiveEntry(journal, { kind: "APPLIED", matchRevision: 4, commandId: "c", teamId: "team-01", by: "USER", plan: "BOWLING",
      sources: [{ directive: "SPELL", field: "effort", value: "MAXIMUM", base: "NORMAL", subjectId: null, note: "x" }] })).toThrow();
  });
  it("appends, truncates and reads like the T20 journals, which it never becomes", () => {
    expect(directiveJournalNeedsExport(emptyODIDirectiveJournal())).toBe(false);
    expect(directiveJournalNeedsExport(journal)).toBe(true);
    expect(directiveSheetForTeam(journal, "team-01")).toEqual({ ...orders, bowlers: {} });
    expect(directiveSheetForTeam(journal, "team-02")).toEqual(EMPTY_DIRECTIVE_SHEET);
    expect(directiveJournalAtRevision(journal, 2).entries).toEqual([]);
    expect(() => upgradeDirectiveJournalToV2(journal)).toThrow("DIRECTIVE_JOURNAL_FORMAT_MISMATCH");
    expect(AnyDirectiveJournalSchema.safeParse(journal).success).toBe(false);
  });
  it("takes the page's sheet without its empty bowling part, and refuses a bowling order", () => {
    const page: DirectiveSheet = { ...orders, bowlers: {} };
    expect(journalWithDirectiveSheet(emptyODIDirectiveJournal(), GAMEPLAY_ODI_MODEL_ID, 3, "team-01", page)).toEqual({
      journal: appendDirectiveEntry(emptyODIDirectiveJournal(), { kind: "SHEET", matchRevision: 3, teamId: "team-01", sheet: orders }) });
    // The full approved set is offered (owner decision 262): every order goes into the journal as the page sends it.
    const approved: Partial<DirectiveSheet>[] = [{ target: orders.target }, { target: { bowler: "NAMED", playerId: "x", boost: 1 } }, { seeOff: { bowler: "STRONGEST_BOWLER", drop: 1 } },
      { batters: { x: { strike: "PROTECT" } } }, { batters: { x: { strike: "FARM" } } },
      { batters: { x: { tempo: { role: "FINISHER", levels: [2, 3, 4] } } } }, { batters: { x: { tempo: { role: "FLOATER", levels: [2, 2, 4] } } } }, { batters: { x: { tempo: { role: "CUSTOM", levels: [2, 3, 4] } } } }];
    for (const order of approved) {
      const next = journalWithDirectiveSheet(emptyODIDirectiveJournal(), GAMEPLAY_ODI_MODEL_ID, 3, "team-01", { ...page, ...order });
      expect("journal" in next && directiveSheetForTeam(next.journal, "team-01")).toEqual({ ...page, ...order });
    }
    for (const bad of [{ bowlers: { x: { spell: ["MAXIMUM", null, null] } } }, { line: "OFF" }, { deathYorkers: "NONE" }])
      expect(journalWithDirectiveSheet(emptyODIDirectiveJournal(), GAMEPLAY_ODI_MODEL_ID, 3, "team-01", { ...page, ...bad } as DirectiveSheet)).toEqual({ error: ODI_BOWLING_ORDERS_REFUSAL });
  });
});

describe("LC_ODI_DIRECTIVE_COMPILER_V1", () => {
  it("sets the tempo by the one-day phases, overs 1 to 10, 11 to 40 and 41 to 50; a null phase keeps the base", () => {
    expect([0, 59, 60, 239, 240, 299].map(odiDirectivePhase)).toEqual([0, 0, 1, 1, 2, 2]);
    const finisher = sheet({ batters: { s: { tempo: { role: "FINISHER", levels: [2, 3, 4] } } } });
    expect([0, 59, 60, 239, 240, 293].map((n) => plan(ctx({ inningsLegalBalls: n }), finisher)[0])).toEqual([2, 2, 3, 3, 4, 4]);
    const custom = sheet({ batters: { s: { tempo: { role: "CUSTOM", levels: [null, 0, null] } } } });
    expect([0, 60, 240].map((n) => plan(ctx({ inningsLegalBalls: n }), custom, { aggression: 3, intent: "ROTATE" }))).toEqual([[3, "ROTATE"], [0, "ROTATE"], [3, "ROTATE"]]);
    expect(compileODIBattingDirectives(ctx({ inningsLegalBalls: 100 }), finisher, BASE).sources).toEqual([
      { directive: "TEMPO", field: "aggression", value: 3, base: 2, subjectId: "s", note: "Finisher: aggression 3 in overs 11 to 40" }]);
  });
  it("targets the fifth or a named bowler and sees off the strongest or a named one, clamped", () => {
    const both = sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 }, seeOff: { bowler: "STRONGEST_BOWLER", drop: 2 } });
    expect(["b1", "b2", "b5", "b6", null].map((bowlerId) => plan(ctx({ bowlerId }), both)[0])).toEqual([0, 2, 3, 2, 2]);
    expect(plan(ctx({ bowlerId: "b5" }), both, { aggression: 4, intent: "NORMAL" })[0]).toBe(4);
    expect(plan(ctx({ bowlerId: "b1" }), both, { aggression: 1, intent: "NORMAL" })[0]).toBe(0);
    const named = sheet({ target: { bowler: "NAMED", playerId: "b2", boost: 2 }, seeOff: { bowler: "NAMED", playerId: "b4", drop: 1 } });
    expect(["b1", "b2", "b4", "b5"].map((bowlerId) => plan(ctx({ bowlerId }), named)[0])).toEqual([2, 4, 1, 2]);
  });
  it("rotates, protects and farms the strike", () => {
    expect(plan(ctx(), sheet({ batters: { s: { strike: "ROTATE" } } }))).toEqual([2, "ROTATE"]);
    expect(plan(ctx(), sheet({ batters: { s: { strike: "PROTECT" } } }))).toEqual([2, "PROTECT"]);
    expect(plan(ctx(), sheet({ batters: { s: { strike: "FARM" } } }), { aggression: 2, intent: "ROTATE" })).toEqual([2, "NORMAL"]);
    const farmed = sheet({ batters: { p: { strike: "FARM" } } });
    expect(plan(ctx(), farmed)).toEqual([2, "ROTATE"]);
    expect(plan(ctx({ strikerSkills: ctx().partnerSkills, partnerSkills: ctx().strikerSkills }), farmed)).toEqual([2, "NORMAL"]);
  });
  it("steps aside only in the last over, and is pure", () => {
    const all = sheet({ batters: { s: { tempo: { role: "ANCHOR", levels: [1, 2, 3] }, strike: "ROTATE" } }, target: { bowler: "NAMED", playerId: "b3", boost: 1 } });
    const before = structuredClone(all);
    expect(plan(ctx({ inningsLegalBalls: 293 }), all)).toEqual([4, "ROTATE"]);
    expect(compileODIBattingDirectives(ctx({ inningsLegalBalls: 294 }), all, BASE)).toEqual({ ...BASE, sources: [] });
    expect(compileODIBattingDirectives(ctx(), all, BASE)).toEqual(compileODIBattingDirectives(ctx(), all, BASE));
    expect(all).toEqual(before);
  });
});

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const sha = (v: unknown) => sha256Hex(canonicalStateBytes(v));

/** An LC_ODI_SETUP_V2 match, as every one was before ADR 052 and a scenario still is. The newer ones are in odi-moments-archive.test.ts. */
function newMatch(): ODISession {
  const ctl = createODIMatchController(worldBytes, manifest, () => "one-day-orders", () => ({ gameId: "game-odo", matchId: "human-odo" }));
  const { catalog } = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "ODI", model: GAMEPLAY_ODI_MODEL_ID, scenario: true,
    selections: [catalog!.teams[0]!.suggested, catalog!.teams[1]!.suggested], groundId: catalog!.grounds[0]!.id });
  expect(started.error).toBeNull();
  return ctl.snapshot()!;
}
/** Plays the first innings to `balls` as the worker does: every seat asked before every ball; the player's picks made for them. */
function playTo(balls: number, start: DirectiveJournal | null): { session: ODISession; journal: DirectiveJournal | null } {
  let session = newMatch(), journal = start;
  const [mine, theirs] = session.setup.teams.map((t) => t.teamId) as [string, string];
  const seats = captainSeats(session, theirs, NO_DELEGATION, journal);
  const next = () => {
    for (const seat of seats) {
      const command = proposeCaptainCommand(session, seat, {}, NO_DELEGATION, journal);
      if (command) return command;
    }
    return proposeOpponentODICommand(session, mine, ["TOSS", "INNINGS", "BATTER", "BOWLER"]);
  };
  for (let n = 0; n < 2000 && (session.core.innings[0]?.innings.legalBalls ?? 0) < balls; n += 1) {
    const command = (session.core.phase === "SETUP" ? { actorId: "SYSTEM", kind: "CONFIRM_TEAMS", payload: {} } : next()) ?? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } };
    const commandId = `odo-${session.revision + 1}`;
    session = executeODICommand(session, { ...command, commandId, expectedRevision: session.revision }).session;
    const why = directiveProvenance.get(command);
    if (journal && why) journal = appendDirectiveEntry(journal, { kind: "APPLIED", matchRevision: session.revision, commandId, teamId: why.teamId, by: why.by, plan: why.plan, sources: [...why.sources] });
  }
  return { session, journal };
}
function summaryFor(s: ODISession): SaveSummary {
  return { saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "One-day standing orders", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-12-24T00:00:00.000Z", completed: false };
}
const exportMatch = (s: ODISession, journal: DirectiveJournal | null) =>
  createPortableArchive(s, summaryFor(s), odiArchivePinsFor(s.setup.versions), "2026-12-24T00:00:00.000Z", null, null, null, null, journal);

describe("a live one-day match with standing orders", { timeout: 60_000 }, () => {
  let withOrders: ReturnType<typeof playTo>;
  let plain: ReturnType<typeof playTo>;
  let mine: string;
  beforeAll(() => {
    const teams = newMatch().setup.teams;
    mine = teams[0].teamId;
    const orders = Object.fromEntries(teams[0].playerIds.map((id) => [id, { tempo: { role: "FINISHER" as const, levels: [2, 3, 4] as [number, number, number] }, strike: "ROTATE" as const }]));
    const theirs = Object.fromEntries(teams[1].playerIds.map((id) => [id, { strike: "PROTECT" as const }]));
    let journal: DirectiveJournal = appendDirectiveEntry(emptyODIDirectiveJournal(), { kind: "SHEET", matchRevision: 1, teamId: mine, sheet: sheet({ batters: orders }) });
    // Orders for the computer's side are never used: it plays its own captain.
    journal = appendDirectiveEntry(journal, { kind: "SHEET", matchRevision: 1, teamId: teams[1].teamId, sheet: sheet({ batters: theirs }) });
    withOrders = playTo(66, journal);
    plain = playTo(66, null);
  });

  it("sends the orders as the player's own batting plans, and the match replays from its commands alone", () => {
    const { session, journal } = withOrders;
    expect(session.core.innings[0]!.innings.battingTeamId).toBe(mine);
    const sent = session.commands.filter((c) => c.kind === "SET_BATTING_PLAN");
    expect(sent.length).toBeGreaterThan(2);
    expect(new Set(sent.map((c) => c.actorId))).toEqual(new Set([`USER:${mine}`]));
    expect(sent.at(-1)!.payload).toMatchObject({ aggression: 3, intent: "ROTATE" });
    expect(journal!.entries.filter((e) => e.kind === "APPLIED")).toHaveLength(sent.length);
    let replay = newMatch();
    for (const command of session.commands.slice(replay.commands.length)) replay = executeODICommand(replay, command).session;
    expect(sha(replay)).toBe(sha(session));
    expect(canonicalJson(rehydrateODISession(structuredClone(session), worldBytes, manifest))).toBe(canonicalJson(session));
  });
  it("explains a ball by its orders and rule version", () => {
    const ball = withOrders.session.events.filter((e) => e.type === "DELIVERY_RECORDED").at(-1)!;
    const why = directivesForDelivery(withOrders.session, withOrders.journal, ball.sequence)!;
    expect(why.compiler).toBe("LC_ODI_DIRECTIVE_COMPILER_V1");
    expect(why.batting!.sources.map((s) => s.directive)).toEqual(["TEMPO", "STRIKE"]);
    expect(why.bowling).toBeNull();
    expect(directivesForDelivery(plain.session, null, ball.sequence)).toBeNull();
  });
  it("without orders a match with a one-day journal is the match without one, seat for seat and byte for byte (V9)", async () => {
    const empty = playTo(66, emptyODIDirectiveJournal());
    expect(sha(empty.session)).toBe(sha(plain.session));
    // Recorded on main at cf3dae8, before one-day standing orders.
    expect(sha(plain.session)).toBe("2471c5ac416e48e3c080ad991fae98e1839d885a2d43c6bd67d817429353a1ba");
    const v9 = await exportMatch(plain.session, null);
    expect(sha256Hex(v9)).toBe("9faecef6ae0763921f36328b1883f7bfedbaeaa59104fa7b7d7f8db3b1dadcaf");
    expect(Buffer.from(await exportMatch(empty.session, empty.journal)).equals(Buffer.from(v9))).toBe(true);
    // A T20 journal gives a one-day match no seat, and a one-day journal gives a delegated batting plan none of its own.
    const t20 = appendDirectiveEntry(emptyDirectiveJournal(), { kind: "SHEET", matchRevision: 1, teamId: mine, sheet: { ...EMPTY_DIRECTIVE_SHEET, target: { bowler: "FIFTH_BOWLER", boost: 1 } } });
    expect(captainSeats(plain.session, null, NO_DELEGATION, t20)).toEqual([]);
    const delegated = { ...NO_DELEGATION, changes: [{ expectedRevision: 0, matchRevision: 0, commandId: "d", teamId: mine, categories: ["BATTING_PLAN" as const] }] };
    expect(proposeCaptainCommand(plain.session, { teamId: mine, delegated: false, directive: true }, {}, delegated, withOrders.journal)).toBeNull();
  });
  it("is backed up and restored with its save", async () => {
    const db = new MemoryBundleBackend(), target = new MemoryBundleBackend();
    db.seed("games", { saveId: "auto:game-odo", title: "One-day orders", kind: "AUTO", updatedAt: "2026-12-24T00:00:00.000Z", revision: 1 });
    db.seed("settings", { key: "directives:auto:game-odo", value: withOrders.journal });
    const { blob } = await createSaveBundle(db, { createdAt: "2026-12-24T00:00:00.000Z", origin: "http://127.0.0.1:4180", localStorageEntries: [] });
    const reader = await SaveBundleReader.open(blob);
    for (const unit of reader.manifest.units) expect((await reader.restore(target, null, unit.unitId)).outcome).toBe("RESTORED");
    const row = target.stores.get("settings")!.find((r) => r.key === "directives:auto:game-odo")!.value as { value: unknown };
    expect(replayDirectiveJournal(row.value)).toEqual(withOrders.journal);
  });
  it("a file saved without orders imports, replays and is exported again without them (owner decision 263)", async () => {
    const v9 = await exportMatch(plain.session, null);
    const back = await readPortableArchive(v9, ODI_GAMEPLAY_ARCHIVE_PINS);
    const session = back.session as ODISession;
    expect(back.manifest.archiveVersion).toBe("LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL");
    expect(back.directiveJournal).toBeNull();
    let replay = newMatch();
    for (const command of session.commands.slice(replay.commands.length)) replay = executeODICommand(replay, command).session;
    expect(sha(replay)).toBe(sha(plain.session));
    // No order acts for the player's side, and the next export is the same file.
    expect(captainSeats(session, null, NO_DELEGATION, back.directiveJournal)).toEqual([]);
    expect(Buffer.from(await exportMatch(session, back.directiveJournal)).equals(Buffer.from(v9))).toBe(true);
  });
  it("travels in LC_ARCHIVE_V13_ODI_DIRECTIVES and nowhere else", async () => {
    const { session, journal } = withOrders;
    const v13 = await exportMatch(session, journal);
    const back = await readPortableArchive(v13, ODI_GAMEPLAY_ARCHIVE_PINS);
    expect(back.manifest.archiveVersion).toBe("LC_ARCHIVE_V13_ODI_DIRECTIVES");
    expect(back.directiveJournal).toEqual(journal);
    expect(canonicalJson(back.session)).toBe(canonicalJson(session));
    expect(sha256Hex(await exportMatch(back.session as ODISession, back.directiveJournal))).toBe(sha256Hex(v13));

    const v9 = await exportMatch(plain.session, null);
    expect((await readPortableArchive(v9, ODI_GAMEPLAY_ARCHIVE_PINS)).directiveJournal).toBeNull();
    /** The same file under another version, the title cut or padded so that the manifest keeps its length. */
    const relabel = async (bytes: Uint8Array, to: string) => {
      const { manifest: m } = await readPortableArchive(bytes, ODI_GAMEPLAY_ARCHIVE_PINS);
      const longer = to.length - m.archiveVersion.length;
      const title = longer > 0 ? m.summary.title.slice(0, -longer) : m.summary.title + "x".repeat(-longer);
      return rewriteZipEntryText(bytes, "manifest.json", canonicalJson(m), canonicalJson({ ...m, archiveVersion: to, summary: { ...m.summary, title } }));
    };
    const V9 = "LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL", V13 = "LC_ARCHIVE_V13_ODI_DIRECTIVES";
    await expect(readPortableArchive(await relabel(v13, V9), ODI_GAMEPLAY_ARCHIVE_PINS)).rejects.toThrow("ARCHIVE_DIRECTIVES_FILE_MISMATCH");
    await expect(readPortableArchive(await relabel(v9, V13), ODI_GAMEPLAY_ARCHIVE_PINS)).rejects.toThrow("ARCHIVE_DIRECTIVES_FILE_MISMATCH");
    for (const other of ["LC_ARCHIVE_V8_DIRECTIVES", "LC_ARCHIVE_V11_T20_EXHIBITION_MODEL", "LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES"])
      await expect(readPortableArchive(await relabel(v13, other), ODI_GAMEPLAY_ARCHIVE_PINS), other).rejects.toThrow("ARCHIVE_");
    // A T20 journal on a one-day match, and a one-day journal on a match V9 does not hold.
    const t20 = appendDirectiveEntry(emptyDirectiveJournal(), { kind: "SHEET", matchRevision: 1, teamId: mine, sheet: EMPTY_DIRECTIVE_SHEET });
    await expect(exportMatch(session, t20)).rejects.toThrow("ARCHIVE_DIRECTIVES_SESSION_MISMATCH");
    const asT20 = { ...session, setup: { ...session.setup, format: "T20" } } as unknown as ODISession;
    await expect(exportMatch(asT20, journal)).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
  });
});
