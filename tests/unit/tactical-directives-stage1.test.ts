import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  appendDirectiveEntry, appliedDirectivesByCommand, canonicalJson, directiveJournalAtRevision, directiveJournalNeedsExport, directiveSheetForTeam,
  DirectiveSheetSchema, EMPTY_DIRECTIVE_SHEET, emptyDirectiveJournal, replayDirectiveJournal,
  type DirectiveJournal, type DirectiveSheet,
} from "@lcxxvi/contracts";
import {
  adviseT20Captain, adviseT20CaptainV7, chooseT20CaptainV7Sheet, compileT20BattingDirectives, compileT20BowlingDirectives,
  directiveFifthBowler, rankDirectiveBowlers, T20_TACTICAL_CAPTAIN_ID, T20_TACTICAL_CAPTAIN_V7_ID,
  type T20DirectiveContext, type T20TacticalPublicView,
} from "@lcxxvi/ai";
import type { T20Session } from "@lcxxvi/simulation";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import {
  advanceWithCaptains, captainSeats, proposeCaptainCommand, type AdvancePort, type EngineCommand, type UnplacedCommand,
} from "../../apps/web/src/match/advance-with-captains.js";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import {
  directiveProvenance, directivesForDelivery, handBattingBase, handBowlingBase, shortBallsThisOver, t20DirectiveContext,
} from "../../apps/web/src/match/directive-runtime.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS, UI_VERSION, t20ArchivePinsFor, type Request } from "../../apps/web/src/match/protocol.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

/**
 * P1 item 3, stage 1 (docs/design/TACTICAL_DIRECTIVES.md, owner decisions C1, C5 and C6 of 2 December 2026): the
 * directive journal contract, the pure directive compiler (each directive, the one-short-ball-an-over cap,
 * determinism), captain V7, the live runtime (standing orders compiled into ordinary commands before each ball, a match
 * that still replays from its commands alone) and the V8 match archive with older archives still read.
 */
const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const IMPORT_PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS];
const sheet = (s: Partial<DirectiveSheet>): DirectiveSheet => ({ ...EMPTY_DIRECTIVE_SHEET, ...s });

const skills = (total: number) => ({ timing: total / 4, power: total / 4, defence: total / 4, rotation: total / 4 });
const bowler = (playerId: string, skill: number, style: string | null = "FAST") =>
  ({ playerId, bowlingStyle: style, control: skill, movement: skill, variation: skill, stamina: skill });
const XI = [bowler("o1", 80), bowler("o2", 70), bowler("o3", 60), bowler("o4", 50), bowler("o5", 40), bowler("o6", 30), bowler("ok", 10, null)];
const ctx = (over: Partial<T20DirectiveContext> = {}): T20DirectiveContext => ({
  inningsLegalBalls: 40, inningsRuns: 60, wicketsLost: 2, targetToWin: null,
  strikerId: "s", strikerOrder: 0, partnerId: "p", strikerSkills: skills(260), partnerSkills: skills(240),
  bowlerId: "o2", bowlerStyle: "PACE", oppositionBowlers: XI, oppositionKeeperId: "ok", shortBallsThisOver: 0, ...over,
});
const BASE_BAT = { aggression: 2, intent: "NORMAL" } as const;
const BASE_BOWL = { length: "GOOD", effort: "NORMAL" } as const;

describe("LC_DIRECTIVE_JOURNAL_V1", () => {
  it("appends sheets and applications in order, truncates to a revision and finds each side's orders", () => {
    const orders = sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 } });
    let j = appendDirectiveEntry(emptyDirectiveJournal(), { kind: "SHEET", matchRevision: 3, teamId: "a", sheet: orders });
    j = appendDirectiveEntry(j, { kind: "APPLIED", matchRevision: 5, commandId: "ui-5", teamId: "a", by: "USER", plan: "BATTING",
      sources: [{ directive: "TARGET", field: "aggression", value: 3, base: 2, subjectId: "x", note: "Target their fifth bowler: +1" }] });
    expect(replayDirectiveJournal(JSON.parse(JSON.stringify(j)))).toEqual(j);
    expect(directiveSheetForTeam(j, "a")).toEqual(orders);
    expect(directiveSheetForTeam(j, "b")).toEqual(EMPTY_DIRECTIVE_SHEET);
    expect([...appliedDirectivesByCommand(j).keys()]).toEqual(["ui-5"]);
    expect(directiveJournalAtRevision(j, 4).entries).toHaveLength(1);
    expect(() => appendDirectiveEntry(j, { kind: "SHEET", matchRevision: 4, teamId: "a", sheet: orders })).toThrow("DIRECTIVE_JOURNAL_STALE_MATCH");
    expect(() => appendDirectiveEntry(j, { ...(j.entries[1] as object), seq: undefined } as never)).toThrow();
    expect(() => replayDirectiveJournal({ ...j, entries: [j.entries[1], j.entries[0]] })).toThrow("DIRECTIVE_JOURNAL_INVALID");
    // An unknown version is refused. (LC_DIRECTIVE_JOURNAL_V2, ADR 049, holds every V1 entry, so a V1 journal relabelled
    // V2 is a valid V2 journal; it is covered in directives-bowling-line-yorkers.test.ts.)
    expect(() => replayDirectiveJournal({ ...j, version: "LC_DIRECTIVE_JOURNAL_V3" })).toThrow();
    // A journal names captain V7 (new matches) or V6 (a match imported from an archive without a journal); no other.
    expect(replayDirectiveJournal({ ...j, captain: "LC_T20_TACTICAL_CAPTAIN_V6" }).captain).toBe("LC_T20_TACTICAL_CAPTAIN_V6");
    expect(() => replayDirectiveJournal({ ...j, captain: "LC_T20_TACTICAL_CAPTAIN_V5" })).toThrow();
  });

  it("refuses orders that are not in the stage 1 set or not well formed", () => {
    expect(DirectiveSheetSchema.safeParse(sheet({ batters: { a: { tempo: { role: "FINISHER", levels: [2, 3, 4] } } } })).success).toBe(true);
    expect(DirectiveSheetSchema.safeParse(sheet({ batters: { a: { tempo: { role: "FINISHER", levels: [2, 3, 3] } } } })).success).toBe(false);
    expect(DirectiveSheetSchema.safeParse(sheet({ target: { bowler: "NAMED", boost: 1 } })).success).toBe(false);
    expect(DirectiveSheetSchema.safeParse(sheet({ target: { bowler: "FIFTH_BOWLER", boost: 3 } })).success).toBe(false);
    expect(DirectiveSheetSchema.safeParse(sheet({ bowlers: { a: { shortBalls: { perOver: 3, ball: 4 } } } })).success).toBe(false);
    // No line, yorker or field directive in stage 1 (owner decision C2 unanswered).
    expect(DirectiveSheetSchema.safeParse({ ...EMPTY_DIRECTIVE_SHEET, bowlers: { a: { line: "OFF" } } }).success).toBe(false);
    expect(DirectiveSheetSchema.safeParse({ ...EMPTY_DIRECTIVE_SHEET, bowlers: { a: { deathYorkers: "ALL" } } }).success).toBe(false);
    expect(DirectiveSheetSchema.safeParse({ ...EMPTY_DIRECTIVE_SHEET, field: "DEFEND" }).success).toBe(false);
    const twelve = Object.fromEntries(Array.from({ length: 12 }, (_, n) => [`p${n}`, { strike: "ROTATE" as const }]));
    expect(DirectiveSheetSchema.safeParse(sheet({ batters: twelve })).success).toBe(false);
  });
});

describe("directive compiler: batting", () => {
  it("tempo sets the level for the phase, a null phase keeps the base", () => {
    const tempo = sheet({ batters: { s: { tempo: { role: "CUSTOM", levels: [1, null, 4] } } } });
    expect(compileT20BattingDirectives(ctx({ inningsLegalBalls: 10 }), tempo, BASE_BAT)).toMatchObject({ aggression: 1, sources: [{ directive: "TEMPO", value: 1, base: 2 }] });
    expect(compileT20BattingDirectives(ctx({ inningsLegalBalls: 50 }), tempo, BASE_BAT)).toEqual({ ...BASE_BAT, sources: [] });
    expect(compileT20BattingDirectives(ctx({ inningsLegalBalls: 95 }), tempo, BASE_BAT).aggression).toBe(4);
    const anchor = sheet({ batters: { s: { tempo: { role: "ANCHOR", levels: [1, 2, 3] } } } });
    expect([10, 50, 95].map((b) => compileT20BattingDirectives(ctx({ inningsLegalBalls: b }), anchor, { aggression: 3, intent: "NORMAL" }).aggression)).toEqual([1, 2, 3]);
    // Another batter's tempo does nothing for this striker.
    expect(compileT20BattingDirectives(ctx(), sheet({ batters: { p: { tempo: { role: "FINISHER", levels: [2, 3, 4] } } } }), BASE_BAT).sources).toEqual([]);
  });

  it("target and see-off move aggression only against their bowler, clamped, and never in the last over", () => {
    expect(rankDirectiveBowlers(XI, "ok")).toEqual(["o6", "o5", "o4", "o3", "o2", "o1"]);
    expect(directiveFifthBowler(rankDirectiveBowlers(XI, "ok"))).toBe("o5");
    const orders = sheet({ target: { bowler: "FIFTH_BOWLER", boost: 2 }, seeOff: { bowler: "STRONGEST_BOWLER", drop: 1 } });
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o5" }), orders, BASE_BAT)).toMatchObject({ aggression: 4, sources: [{ directive: "TARGET", subjectId: "o5" }] });
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o5" }), orders, { aggression: 3, intent: "NORMAL" }).aggression).toBe(4);
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o1" }), orders, BASE_BAT)).toMatchObject({ aggression: 1, sources: [{ directive: "SEE_OFF", subjectId: "o1" }] });
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o1" }), orders, { aggression: 0, intent: "NORMAL" }).sources).toEqual([]);
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o3" }), orders, BASE_BAT).sources).toEqual([]);
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o5", inningsLegalBalls: 114 }), orders, BASE_BAT)).toEqual({ ...BASE_BAT, sources: [] });
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o4" }), sheet({ target: { bowler: "NAMED", playerId: "o4", boost: 1 } }), BASE_BAT).aggression).toBe(3);
    // Tempo then target: Finisher at the death against the fifth bowler is still capped at 4.
    const both = sheet({ batters: { s: { tempo: { role: "FINISHER", levels: [2, 3, 4] } } }, target: { bowler: "FIFTH_BOWLER", boost: 1 } });
    expect(compileT20BattingDirectives(ctx({ bowlerId: "o5", inningsLegalBalls: 50 }), both, { aggression: 1, intent: "NORMAL" })).toMatchObject({ aggression: 4, sources: [{ directive: "TEMPO" }, { directive: "TARGET" }] });
  });

  it("strike orders: rotate, protect, and farm (a weaker partner rotates, the farmer plays normally)", () => {
    expect(compileT20BattingDirectives(ctx(), sheet({ batters: { s: { strike: "ROTATE" } } }), BASE_BAT)).toMatchObject({ intent: "ROTATE", sources: [{ directive: "STRIKE" }] });
    expect(compileT20BattingDirectives(ctx(), sheet({ batters: { s: { strike: "PROTECT" } } }), BASE_BAT).intent).toBe("PROTECT");
    const farmer = sheet({ batters: { p: { strike: "FARM" } } });
    expect(compileT20BattingDirectives(ctx({ strikerSkills: skills(150), partnerSkills: skills(280) }), farmer, BASE_BAT)).toMatchObject({ intent: "ROTATE", sources: [{ directive: "FARM", subjectId: "p" }] });
    expect(compileT20BattingDirectives(ctx({ strikerSkills: skills(280), partnerSkills: skills(150) }), farmer, BASE_BAT).intent).toBe("NORMAL");
    expect(compileT20BattingDirectives(ctx(), sheet({ batters: { s: { strike: "FARM" } } }), { aggression: 2, intent: "ROTATE" })).toMatchObject({ intent: "NORMAL", sources: [{ directive: "FARM" }] });
  });
});

describe("directive compiler: bowling and the one-short-ball-an-over cap (owner decision C5)", () => {
  const quota = (perOver: number, ball = 4) => sheet({ bowlers: { o2: { shortBalls: { perOver, ball } } } });
  it("spell plan sets the effort for the phase", () => {
    const spell = sheet({ bowlers: { o2: { spell: ["CONSERVE", null, "MAXIMUM"] } } });
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 6 }), spell, BASE_BOWL)).toMatchObject({ effort: "CONSERVE", sources: [{ directive: "SPELL" }] });
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 50 }), spell, BASE_BOWL)).toEqual({ ...BASE_BOWL, line: null, sources: [] });
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 100 }), spell, BASE_BOWL).effort).toBe("MAXIMUM");
    expect(compileT20BowlingDirectives(ctx({ bowlerId: "o3", inningsLegalBalls: 6 }), spell, BASE_BOWL).effort).toBe("NORMAL");
  });

  it("bowls the quota's short ball on its ball, no other, and never two in an over", () => {
    // Ball 4 of the over is legal ball index 3.
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 39 }), quota(1), BASE_BOWL)).toMatchObject({ length: "SHORT", sources: [{ directive: "SHORT_BALL_QUOTA" }] });
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 38 }), quota(1), { length: "SHORT", effort: "NORMAL" })).toMatchObject({ length: "GOOD", sources: [{ directive: "SHORT_BALL_QUOTA" }] });
    // A wide on ball 4 is bowled again: the short ball has been bowled, so the re-bowled ball is not short.
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 39, shortBallsThisOver: 1 }), quota(1), BASE_BOWL).length).toBe("GOOD");
    // Quota 2 is capped at one in T20.
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 39 }), quota(2), BASE_BOWL).length).toBe("SHORT");
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 39, shortBallsThisOver: 1 }), quota(2), BASE_BOWL).length).toBe("GOOD");
    // Quota 0: no short balls at all.
    expect(compileT20BowlingDirectives(ctx({ inningsLegalBalls: 39 }), quota(0), { length: "SHORT", effort: "NORMAL" }).length).toBe("GOOD");
    // Without a quota, the cap still applies to a base short ball once one has been bowled this over.
    const other = sheet({ batters: { s: { strike: "ROTATE" } } });
    expect(compileT20BowlingDirectives(ctx({ shortBallsThisOver: 0 }), other, { length: "SHORT", effort: "NORMAL" }).length).toBe("SHORT");
    expect(compileT20BowlingDirectives(ctx({ shortBallsThisOver: 1 }), other, { length: "SHORT", effort: "NORMAL" })).toMatchObject({ length: "GOOD", sources: [{ directive: "SHORT_BALL_LIMIT" }] });
    // Over every ball of an over (wides included) at most one short ball is planned.
    for (const perOver of [0, 1, 2]) for (const ball of [1, 2, 3, 4, 5, 6]) {
      let bowled = 0;
      for (const attempt of [0, 1, 2, 3, 3, 4, 5, 5]) {
        const out = compileT20BowlingDirectives(ctx({ inningsLegalBalls: 42 + attempt, shortBallsThisOver: bowled }), quota(perOver, ball), { length: "SHORT", effort: "NORMAL" });
        if (out.length === "SHORT") bowled += 1;
      }
      expect(bowled).toBe(perOver === 0 ? 0 : 1);
    }
  });

  it("is pure and deterministic: same inputs, same output, inputs untouched", () => {
    const orders = Object.freeze(sheet({ batters: { s: { tempo: { role: "FINISHER", levels: [2, 3, 4] }, strike: "ROTATE" } }, target: { bowler: "FIFTH_BOWLER", boost: 1 },
      bowlers: { o2: { spell: ["CONSERVE", "NORMAL", "MAXIMUM"], shortBalls: { perOver: 1, ball: 4 } } } }));
    const c = Object.freeze(ctx({ bowlerId: "o5", inningsLegalBalls: 39 }));
    const before = canonicalJson([orders, c]);
    const runs = Array.from({ length: 3 }, () => [compileT20BattingDirectives(c, orders, BASE_BAT), compileT20BowlingDirectives(c, orders, BASE_BOWL)]);
    expect(runs[1]).toEqual(runs[0]);
    expect(runs[2]).toEqual(runs[0]);
    expect(canonicalJson([orders, c])).toBe(before);
  });
});

describe("LC_T20_TACTICAL_CAPTAIN_V7", () => {
  const view = (over: Partial<T20TacticalPublicView> = {}): T20TacticalPublicView => ({
    inningsLegalBalls: 40, inningsRuns: 60, wicketsLost: 2, targetToWin: null, availableBatters: 8,
    bowlingCandidates: XI.filter((p) => p.bowlingStyle).map((b) => ({ playerId: b.playerId, control: b.control, movement: b.movement, variation: b.variation, stamina: b.stamina, fatigueBp: 0, legalBallsBowled: 0, quotaRemaining: 24, style: "PACE" as const })),
    previousOverBowler: null, striker: skills(260), partner: skills(240), bowlerStyle: "PACE", ...over,
  });
  it("is V6 with a new id when its own orders change nothing, and V6 itself is unchanged", () => {
    const v = view();
    const c = ctx({ strikerSkills: skills(200) });
    expect(chooseT20CaptainV7Sheet(v, c)).toEqual(EMPTY_DIRECTIVE_SHEET);
    const v7 = adviseT20CaptainV7(v, c);
    expect(adviseT20Captain(v).policyId).toBe(T20_TACTICAL_CAPTAIN_ID);
    expect(T20_TACTICAL_CAPTAIN_ID).toBe("LC_T20_TACTICAL_CAPTAIN_V6");
    expect(v7.advice).toEqual({ ...adviseT20Captain(v), policyId: T20_TACTICAL_CAPTAIN_V7_ID });
    expect([...v7.batting, ...v7.bowling]).toEqual([]);
  });
  it("targets the fifth bowler only in a chase at the required rate, and bowls one short ball an over at the death", () => {
    // 95 needed from 60 balls: 9.5 an over, so V6 plays 3 and V7 attacks the fifth bowler at 4.
    const chasing = view({ targetToWin: 155, inningsRuns: 60, inningsLegalBalls: 60 });
    const c = ctx({ targetToWin: 155, inningsRuns: 60, inningsLegalBalls: 60, bowlerId: "o5" });
    expect(adviseT20Captain(chasing).aggression).toBe(3);
    expect(adviseT20CaptainV7(chasing, c).advice.aggression).toBe(4);
    expect(chooseT20CaptainV7Sheet(chasing, c).target).toEqual({ bowler: "FIFTH_BOWLER", boost: 1 });
    expect(adviseT20CaptainV7(chasing, c).batting.map((s) => s.directive)).toContain("TARGET");
    expect(chooseT20CaptainV7Sheet(view({ targetToWin: 120, inningsRuns: 60, inningsLegalBalls: 60 }), c).target).toBeNull();
    const death = view({ inningsLegalBalls: 96 });
    const sheetAtDeath = chooseT20CaptainV7Sheet(death, ctx({ inningsLegalBalls: 96 }));
    expect(sheetAtDeath.bowlers.o2).toEqual({ shortBalls: { perOver: 1, ball: 4 } });
    expect(DirectiveSheetSchema.parse(sheetAtDeath)).toEqual(sheetAtDeath);
    // The V5 death plan's bouncer on ball 4, bowled again after a wide, is capped by the compiler.
    const rebowled = adviseT20CaptainV7(view({ inningsLegalBalls: 99 }), ctx({ inningsLegalBalls: 99, shortBallsThisOver: 1 }));
    expect(adviseT20Captain(view({ inningsLegalBalls: 99 })).bowlingLength).toBe("SHORT");
    expect(rebowled.advice.bowlingLength).toBe("GOOD");
    // Batters 5 to 7 of the named eleven are Finishers (2, 3, 4) in every phase.
    expect(chooseT20CaptainV7Sheet(view(), ctx({ strikerOrder: 5 })).batters.s).toEqual({ tempo: { role: "FINISHER", levels: [2, 3, 4] } });
    expect(adviseT20CaptainV7(view(), ctx({ strikerOrder: 5 })).advice.aggression).toBe(3);
    expect(chooseT20CaptainV7Sheet(view(), ctx({ strikerOrder: 3 })).batters.s).toBeUndefined();
    // A power hitter on strike at the death, setting a total with wickets in hand, plays 4.
    expect(chooseT20CaptainV7Sheet(death, ctx({ inningsLegalBalls: 96, strikerSkills: { timing: 80, power: 80, defence: 60, rotation: 60 } })).batters.s).toEqual({ tempo: { role: "CUSTOM", levels: [null, null, 4] } });
  });
});

// ---------- The live runtime, on the real engine through the match controller and the worker's advance loop ----------

type Ctl = ReturnType<typeof createMatchController>;
function startedController(seed: string, model: boolean): { c: Ctl; teams: [string, string]; serial: () => number } {
  const c = createMatchController(worldBytes, manifest, () => seed, () => ({ gameId: `game-${seed}`, matchId: `match-${seed}` }));
  let serial = 0;
  const boot = c.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: 0, type: "BOOT" });
  const t = boot.catalog!.teams;
  const started = c.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: 0, type: "START", format: "T20",
    selections: [t[0]!.suggested, t[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id, ...(model ? { model: "calibrated-t20-03" } : {}) });
  expect(started.error).toBeNull();
  return { c, teams: [t[0]!.id, t[1]!.id], serial: () => ++serial };
}

/** Plays a whole match the way the match worker does: the advance loop, the journal kept in step with every commit. */
async function playWithOrders(seed: string, orders: (s: T20Session, own: string) => DirectiveSheet, journalOn = true) {
  const { c, teams, serial } = startedController(seed, true);
  const [own, ai] = teams;
  let journal: DirectiveJournal | null = journalOn ? emptyDirectiveJournal() : null;
  const delegation = { version: "LC_DELEGATION_JOURNAL_V1" as const, changes: [] };
  let refused = 0;
  const playerStep = () => {
    // The player's own decisions (toss, batters, bowlers): the first legal candidate, as a click would send.
    const view = c.currentResponse("probe").view!;
    if (view.decisionTeamId !== own) return false;
    const kind = view.phase === "TOSS" ? { kind: "CALL_TOSS", payload: { teamId: own, call: "HEADS" } }
      : view.phase === "AWAITING_INNINGS" ? { kind: "CHOOSE_INNINGS", payload: { teamId: own, choice: "BAT" } }
        : view.phase === "AWAITING_BATTER" ? { kind: "SET_BATTER", payload: { teamId: own, playerId: view.candidates.find((p) => !p.reason)!.id } }
          : { kind: "SET_BOWLER", payload: { teamId: own, bowlerId: view.candidates.find((p) => p.recommended)?.id ?? view.candidates.find((p) => !p.reason)!.id } };
    const id = `ui-${serial()}`;
    const r = c.handle({ version: UI_VERSION, type: "COMMAND", origin: "HUMAN", requestId: id, expectedRevision: c.snapshot()!.revision,
      command: { ...kind, actorId: `USER:${own}`, commandId: id, expectedRevision: c.snapshot()!.revision } } as Request);
    expect(r.error).toBeNull();
    return true;
  };
  let ordersSet = false;
  for (let guard = 0; guard < 2000 && c.snapshot()!.core.phase !== "COMPLETE"; guard += 1) {
    const s = c.snapshot()!;
    if (journal && !ordersSet && s.core.phase === "READY") {
      journal = appendDirectiveEntry(journal, { kind: "SHEET", matchRevision: s.revision, teamId: own, sheet: orders(s, own) });
      ordersSet = true;
    }
    const port: AdvancePort = {
      session: () => c.peek()! as T20Session,
      propose: (session, seat) => proposeCaptainCommand(session, seat, { matchAware: false, clubStyle: false }, delegation, journal),
      stopRequested: () => false,
      async commit(origin, unplaced: UnplacedCommand, proposed?: EngineCommand) {
        const id = `ui-${serial()}`;
        const revision = c.peek()!.revision;
        const r = c.handle({ version: UI_VERSION, type: "COMMAND", origin, requestId: id, expectedRevision: revision,
          command: { ...unplaced, commandId: id, expectedRevision: revision } } as Request);
        if (r.error) { refused += 1; return { error: r.error, blocked: false, refused: true }; }
        const provenance = proposed ? directiveProvenance.get(proposed) : undefined;
        if (journal && provenance) journal = appendDirectiveEntry(journal, { kind: "APPLIED", matchRevision: c.peek()!.revision, commandId: id,
          teamId: provenance.teamId, by: provenance.by, plan: provenance.plan, sources: [...provenance.sources] });
        return { error: null, blocked: Boolean(r.view?.phase === "READY" && r.view.advanceReason) };
      },
    };
    const seats = captainSeats(s, ai, delegation, journal);
    const report = await advanceWithCaptains(port, "OVER", seats, false);
    expect(report.stop).not.toBe("LIMIT");
    if (report.stop === "DECISION") playerStep();
  }
  return { session: c.snapshot()!, journal, refused, own, ai };
}

/** Replays a match's recorded commands, one by one, on a fresh controller (no journal, no captain): the final event hash. */
function replayCommands(seed: string, session: T20Session): string {
  const replay = startedController(seed, true).c;
  for (const cmd of session.commands.slice(replay.snapshot()!.commands.length)) {
    const before = replay.snapshot()!;
    const r = replay.handle({ version: UI_VERSION, type: "COMMAND", origin: cmd.actorId.startsWith("AI:") ? "AI" : "HUMAN", requestId: cmd.commandId, expectedRevision: before.revision, command: cmd } as Request);
    expect(r.error).toBeNull();
  }
  return replay.snapshot()!.lastEventHash;
}

const fullOrders = (s: T20Session, own: string): DirectiveSheet => {
  const team = s.setup.teams.find((t) => t.teamId === own)!;
  const bowlers = team.xi.filter((p) => p.bowlingStyle && p.playerId !== team.keeperId).map((p) => p.playerId);
  return sheet({
    batters: { [team.playerIds[0]!]: { tempo: { role: "ANCHOR", levels: [1, 2, 3] } }, [team.playerIds[5]!]: { tempo: { role: "FINISHER", levels: [2, 3, 4] }, strike: "FARM" } },
    target: { bowler: "FIFTH_BOWLER", boost: 1 },
    seeOff: { bowler: "STRONGEST_BOWLER", drop: 1 },
    bowlers: Object.fromEntries(bowlers.map((id, n) => [id, { shortBalls: { perOver: 1, ball: 2 + (n % 4) }, ...(n === 0 ? { spell: ["CONSERVE", "NORMAL", "MAXIMUM"] as ["CONSERVE", "NORMAL", "MAXIMUM"] } : {}) }])),
  });
};

describe("standing orders in a live match", { timeout: 120_000 }, () => {
  it("compiles the player's orders into their own plan commands before each ball, and the match replays from its commands alone", async () => {
    const { session, journal, refused, own } = await playWithOrders("directives-live-1", fullOrders);
    expect(session.core.phase).toBe("COMPLETE");
    expect(refused).toBe(0);
    const applied = journal!.entries.filter((e) => e.kind === "APPLIED");
    const mine = applied.filter((e) => e.by === "USER");
    expect(mine.length).toBeGreaterThan(5);
    expect(new Set(mine.flatMap((e) => e.sources.map((s) => s.directive)))).toEqual(expect.objectContaining(new Set()));
    for (const kind of ["TEMPO", "TARGET", "SHORT_BALL_QUOTA"]) expect(mine.some((e) => e.sources.some((s) => s.directive === kind))).toBe(true);
    // Every applied command is the player's own, recorded in the event chain like any other.
    for (const e of mine) {
      const cmd = session.commands.find((c) => c.commandId === e.commandId)!;
      expect(cmd.actorId).toBe(`USER:${own}`);
      expect(["SET_BATTING_PLAN", "SET_BOWLING_PLAN"]).toContain(cmd.kind);
    }
    // At most one short ball an over from the player's bowlers once the orders were set.
    const perOver = new Map<string, number>();
    let length = "GOOD", key = "";
    for (const e of session.events) {
      if (e.type === "BOWLER_SELECTED") { length = "GOOD"; key = `${e.sequence}`; }
      if (e.type === "BOWLING_PLAN_CHANGED") length = (e.payload as { length: string }).length;
      const p = e.payload as { event?: { bowlerId: string } };
      if (e.type === "DELIVERY_RECORDED" && length === "SHORT" && session.setup.teams.find((t) => t.teamId === own)!.playerIds.includes(p.event!.bowlerId))
        perOver.set(key, (perOver.get(key) ?? 0) + 1);
    }
    expect(Math.max(0, ...perOver.values())).toBeLessThanOrEqual(1);
    // The journal is not needed to replay: the commands alone reproduce every event.
    expect(replayCommands("directives-live-1", session)).toBe(session.lastEventHash);
    // The inspector finds the order behind a ball's plan.
    const ballAfter = (commandId: string) => session.events.find((e) => e.type === "DELIVERY_RECORDED" && e.sequence > session.events.find((x) => x.commandId === commandId)!.sequence)!;
    const sample = mine.find((e) => e.plan === "BATTING")!;
    const explained = directivesForDelivery(session, journal, ballAfter(sample.commandId).sequence)!;
    expect(explained.batting?.sources).toEqual(sample.sources);
    expect(directivesForDelivery(session, null, ballAfter(sample.commandId).sequence)).toBeNull();
  });

  it("is deterministic: the same seed and orders give the same match and journal", async () => {
    const a = await playWithOrders("directives-live-2", fullOrders);
    const b = await playWithOrders("directives-live-2", fullOrders);
    expect(a.session.lastEventHash).toBe(b.session.lastEventHash);
    expect(canonicalJson(a.journal)).toBe(canonicalJson(b.journal));
  });

  it("a match without a journal keeps its old seats and captain V6, command for command", async () => {
    const { c, teams } = startedController("directives-v6", true);
    const s = c.snapshot()!;
    const delegation = { version: "LC_DELEGATION_JOURNAL_V1" as const, changes: [] };
    expect(captainSeats(s, teams[1], delegation)).toEqual([{ teamId: teams[1], delegated: false }]);
    expect(captainSeats(s, teams[1], delegation, null)).toEqual([{ teamId: teams[1], delegated: false }]);
    const played = await playWithOrders("directives-v6", fullOrders, false);
    // Every computer command of the match is exactly V6's proposal in the state it was sent from.
    let replay = startedController("directives-v6", true).c;
    for (const cmd of played.session.commands.slice(replay.snapshot()!.commands.length)) {
      const before = replay.snapshot()!;
      if (cmd.actorId === `AI:${played.ai}`) {
        const v6 = proposeOpponentT20Command(before, played.ai, undefined, false, false);
        expect({ ...v6, commandId: cmd.commandId, expectedRevision: cmd.expectedRevision }).toEqual(cmd);
      }
      const r = replay.handle({ version: UI_VERSION, type: "COMMAND", origin: cmd.actorId.startsWith("AI:") ? "AI" : "HUMAN", requestId: cmd.commandId, expectedRevision: before.revision, command: cmd } as Request);
      expect(r.error).toBeNull();
    }
    expect(replay.snapshot()!.lastEventHash).toBe(played.session.lastEventHash);
    replay = null as never;
  });

  it("reads hand plans and the over's short balls from the recorded events", () => {
    const { c, teams, serial } = startedController("directives-bases", false);
    const send = (kind: string, payload: object, actor = "SYSTEM") => {
      const id = `ui-${serial()}`;
      const r = c.handle({ version: UI_VERSION, type: "COMMAND", origin: "HUMAN", requestId: id, expectedRevision: c.snapshot()!.revision,
        command: { kind, payload, actorId: actor, commandId: id, expectedRevision: c.snapshot()!.revision } } as Request);
      expect(r.error).toBeNull();
      return r;
    };
    send("CALL_TOSS", { teamId: teams[0], call: "HEADS" }, `USER:${teams[0]}`);
    const winner = c.snapshot()!.core.tossWinnerId!;
    send("CHOOSE_INNINGS", { teamId: winner, choice: "BAT" }, `USER:${winner}`);
    for (let n = 0; n < 3; n += 1) {
      const v = c.currentResponse("x").view!;
      if (v.phase === "AWAITING_BATTER") send("SET_BATTER", { teamId: v.decisionTeamId, playerId: v.candidates.find((p) => !p.reason)!.id }, `USER:${v.decisionTeamId}`);
      else if (v.phase === "AWAITING_BOWLER") send("SET_BOWLER", { teamId: v.decisionTeamId, bowlerId: v.candidates.find((p) => !p.reason)!.id }, `USER:${v.decisionTeamId}`);
    }
    const s0 = c.snapshot()!;
    const ctx0 = t20DirectiveContext(s0)!;
    const bat = s0.core.innings[0]!.innings.battingTeamId, field = s0.core.innings[0]!.innings.bowlingTeamId;
    expect(handBattingBase(s0, new Set(), ctx0.strikerId!)).toEqual({ aggression: 2, intent: "NORMAL" });
    expect(handBowlingBase(s0, new Set())).toEqual({ length: "GOOD", effort: "NORMAL", line: "STUMPS" });
    send("SET_BATTING_PLAN", { playerId: ctx0.strikerId, aggression: 3, intent: "ROTATE" }, `USER:${bat}`);
    send("SET_BOWLING_PLAN", { ...s0.core.bowlingPlan, length: "SHORT", effort: "MAXIMUM" }, `USER:${field}`);
    send("ADVANCE", { scope: "DELIVERY" });
    const s1 = c.snapshot()!;
    expect(shortBallsThisOver(s1)).toBe(1);
    expect(handBowlingBase(s1, new Set())).toEqual({ length: "SHORT", effort: "MAXIMUM", line: "STUMPS" });
    const planCommand = s1.events.find((e) => e.type === "BATTING_PLAN_CHANGED")!.commandId;
    expect(handBattingBase(s1, new Set(), ctx0.strikerId!)).toEqual({ aggression: 3, intent: "ROTATE" });
    // A command the compiler produced is not a hand plan.
    expect(handBattingBase(s1, new Set([planCommand]), ctx0.strikerId!)).toEqual({ aggression: 2, intent: "NORMAL" });
  });
});

describe("LC_ARCHIVE_V8_DIRECTIVES", { timeout: 120_000 }, () => {
  const summaryFor = (s: T20Session): SaveSummary => ({
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "t", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-12-02T00:00:00.000Z", completed: s.core.phase === "COMPLETE",
  });
  it("round-trips the directive journal for calibrated-t20-03 and synthetic-alpha-01 matches; refuses a damaged or foreign journal", async () => {
    const { session, journal } = await playWithOrders("directives-archive", fullOrders);
    const pins = t20ArchivePinsFor(session.setup.versions);
    const bytes = await createPortableArchive(session, summaryFor(session), pins, "2026-12-02T00:00:00.000Z", null, null, null, null, journal);
    const read = await readPortableArchive(bytes, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V8_DIRECTIVES");
    expect(read.directiveJournal).toEqual(journal);
    expect(canonicalJson(read.session)).toBe(canonicalJson(session));
    // Without a journal the same match is still a V6 archive, and V6 has no journal.
    const v6 = await readPortableArchive(await createPortableArchive(session, summaryFor(session), pins, "2026-12-02T00:00:00.000Z"), IMPORT_PINS);
    expect(v6.manifest.archiveVersion).toBe("LC_ARCHIVE_V6_GAMEPLAY_MODEL");
    expect(v6.directiveJournal).toBeNull();
    // Damaged or not this match's.
    await expect(readPortableArchive(rewriteZipEntryText(bytes, "directive-journal.json", '"LC_T20_TACTICAL_CAPTAIN_V7"', '"LC_T20_TACTICAL_CAPTAIN_V8"'), IMPORT_PINS)).rejects.toThrow(/HASH|CRC/);
    const foreign = appendDirectiveEntry(journal!, { kind: "SHEET", matchRevision: session.revision, teamId: "team-nowhere", sheet: EMPTY_DIRECTIVE_SHEET });
    await expect(createPortableArchive(session, summaryFor(session), pins, "2026-12-02T00:00:00.000Z", null, null, null, null, foreign)).rejects.toThrow("ARCHIVE_DIRECTIVES_SESSION_MISMATCH");
    // A synthetic-alpha-01 match with a journal: V8 with synthetic-alpha-01 pins.
    const { c, teams } = startedController("directives-sa01", false);
    const sa = c.snapshot()!;
    const saJournal = appendDirectiveEntry(emptyDirectiveJournal(), { kind: "SHEET", matchRevision: sa.revision, teamId: teams[0], sheet: sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 } }) });
    const saRead = await readPortableArchive(await createPortableArchive(sa, summaryFor(sa), ARCHIVE_PINS, "2026-12-02T00:00:00.000Z", null, null, null, null, saJournal), IMPORT_PINS);
    expect(saRead.manifest.archiveVersion).toBe("LC_ARCHIVE_V8_DIRECTIVES");
    expect(saRead.manifest.pins).toEqual(ARCHIVE_PINS);
    expect(saRead.directiveJournal).toEqual(saJournal);
  });

  it("still reads every older match archive fixture, with no journal", async () => {
    for (const file of ["tests/fixtures/rollout-step2/t20-v1.lcxxvi", "tests/fixtures/rollout-step2/t20-v2-presentation.lcxxvi",
      "tests/fixtures/rollout-step2/t20-v5-super-over.lcxxvi", "tests/fixtures/stuck-match/alpha-2026-11-19-frozen-t20.lcxxvi"]) {
      const read = await readPortableArchive(new Uint8Array(readFileSync(file)), IMPORT_PINS);
      expect(read.directiveJournal).toBeNull();
      expect(read.manifest.archiveVersion).not.toBe("LC_ARCHIVE_V8_DIRECTIVES");
    }
  });
});

describe("ADR 043: an export carries the journal only once the player has set standing orders", { timeout: 120_000 }, () => {
  /** The quick match of tests/fixtures/directives (generated by main 790cded's own code): no orders, 24 commands. */
  function noOrdersMatch(): T20Session {
    const c = createMatchController(worldBytes, manifest, () => "directives-no-orders-export", () => ({ gameId: "game-no-orders", matchId: "match-no-orders" }));
    let n = 0;
    let r = c.handle({ version: UI_VERSION, requestId: `ui-${++n}`, expectedRevision: 0, type: "BOOT" });
    const t = r.catalog!.teams;
    r = c.handle({ version: UI_VERSION, requestId: `ui-${++n}`, expectedRevision: 0, type: "START", format: "T20", selections: [t[0]!.suggested, t[1]!.suggested], groundId: r.catalog!.grounds[0]!.id, model: "calibrated-t20-03" });
    for (let k = 0; k < 24; k++) {
      const v = r.view!;
      const i = v.innings[v.activeIndex]?.innings;
      const a = v.phase === "TOSS" ? { kind: "CALL_TOSS", payload: { teamId: v.decisionTeamId, call: "HEADS" } }
        : v.phase === "AWAITING_INNINGS" ? { kind: "CHOOSE_INNINGS", payload: { teamId: v.decisionTeamId, choice: "BAT" } }
          : v.phase === "AWAITING_BATTER" ? { kind: "SET_BATTER", payload: { teamId: v.decisionTeamId, playerId: v.candidates.find((p) => !p.reason)!.id } }
            : v.phase === "AWAITING_BOWLER" ? { kind: "SET_BOWLER", payload: { teamId: v.decisionTeamId, bowlerId: v.candidates.find((p) => !p.reason)!.id } }
              : { kind: "ADVANCE", payload: { scope: "DELIVERY" } };
      const team = "teamId" in a.payload ? a.payload.teamId : i?.bowlingTeamId;
      const id = `ui-${++n}`;
      r = c.handle({ version: UI_VERSION, requestId: id, expectedRevision: r.revision, type: "COMMAND", origin: "HUMAN",
        command: { ...a, commandId: id, expectedRevision: r.revision, actorId: a.kind === "ADVANCE" ? "SYSTEM" : `USER:${team}` } } as Request);
      expect(r.error).toBeNull();
    }
    return c.snapshot()!;
  }
  const summaryOf = (s: T20Session): SaveSummary => ({ saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "No orders", matchGameId: s.setup.gameId,
    matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase,
    revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-12-02T00:00:00.000Z", completed: false });

  it("a match with no standing orders exports byte for byte as main 790cded exported it (V6), journal or not", async () => {
    const fixture = new Uint8Array(readFileSync("tests/fixtures/directives/quick-match-no-orders-main-790cded.lcxxvi"));
    const s = noOrdersMatch();
    const pins = t20ArchivePinsFor(s.setup.versions);
    const captainOnly = appendDirectiveEntry(emptyDirectiveJournal(), { kind: "APPLIED", matchRevision: s.revision, commandId: "ui-captain", teamId: s.setup.teams[1].teamId,
      by: "CAPTAIN", plan: "BATTING", sources: [{ directive: "TEMPO", field: "aggression", value: 3, base: 2, subjectId: null, note: "Finisher: aggression 3 in overs 7 to 15" }] });
    for (const journal of [null, emptyDirectiveJournal(), emptyDirectiveJournal("LC_T20_TACTICAL_CAPTAIN_V6"), captainOnly]) {
      expect(directiveJournalNeedsExport(journal)).toBe(false);
      const bytes = await createPortableArchive(s, summaryOf(s), pins, "2026-12-02T00:00:00.000Z", null, null, null, null, journal);
      expect(Buffer.from(bytes).equals(Buffer.from(fixture))).toBe(true);
    }
    const read = await readPortableArchive(fixture, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V6_GAMEPLAY_MODEL");
    expect(read.directiveJournal).toBeNull();
  });

  it("a match with standing orders exports as V8, round-trips, and the import plays on with its orders and captain V7", async () => {
    const { session, journal, own, ai } = await playWithOrders("directives-v8-import", fullOrders);
    expect(directiveJournalNeedsExport(journal)).toBe(true);
    const bytes = await createPortableArchive(session, summaryOf(session), t20ArchivePinsFor(session.setup.versions), "2026-12-02T00:00:00.000Z", null, null, null, null, journal);
    const read = await readPortableArchive(bytes, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V8_DIRECTIVES");
    expect(read.directiveJournal).toEqual(journal);
    // The imported match: the session restores exactly, and the journal gives back the orders and captain V7.
    const imported = createMatchController(worldBytes, manifest, () => "unused", () => ({ gameId: "game-imported", matchId: "m" }));
    imported.restore(read.session);
    expect(canonicalJson(imported.snapshot())).toBe(canonicalJson(session));
    expect(directiveSheetForTeam(read.directiveJournal!, own)).toEqual(directiveSheetForTeam(journal!, own));
    expect(read.directiveJournal!.captain).toBe("LC_T20_TACTICAL_CAPTAIN_V7");
    expect(captainSeats(imported.snapshot()!, ai, { version: "LC_DELEGATION_JOURNAL_V1", changes: [] }, read.directiveJournal).map((seat) => seat.directive ?? false)).toEqual([false, true]);
  });

  it("a pre-V8 import starts an empty journal naming captain V6: the computer keeps V6, and the player may give orders", () => {
    const s = noOrdersMatch();
    const [own, ai] = [s.setup.teams[0].teamId, s.setup.teams[1].teamId];
    const delegation = { version: "LC_DELEGATION_JOURNAL_V1" as const, changes: [] };
    const empty = emptyDirectiveJournal("LC_T20_TACTICAL_CAPTAIN_V6");
    expect(captainSeats(s, ai, delegation, empty)).toEqual([{ teamId: ai, delegated: false }]);
    const flags = { matchAware: false, clubStyle: false };
    expect(proposeCaptainCommand(s, { teamId: ai, delegated: false }, flags, delegation, empty)).toEqual(proposeOpponentT20Command(s, ai, undefined, false, false));
    // With orders set after the import, the player's side gets its directive seat; the computer stays V6.
    const team = s.setup.teams[0];
    const withOrders = appendDirectiveEntry(empty, { kind: "SHEET", matchRevision: s.revision, teamId: own,
      sheet: sheet({ batters: Object.fromEntries(team.playerIds.map((id) => [id, { tempo: { role: "CUSTOM" as const, levels: [0, 0, 0] as [number, number, number] } }])),
        bowlers: Object.fromEntries(team.playerIds.map((id) => [id, { spell: ["MAXIMUM", "MAXIMUM", "MAXIMUM"] as ["MAXIMUM", "MAXIMUM", "MAXIMUM"] }])) }) });
    const seats = captainSeats(s, ai, delegation, withOrders);
    expect(seats.map((seat) => seat.directive ?? false)).toEqual([false, true]);
    expect(proposeCaptainCommand(s, seats[0]!, flags, delegation, withOrders)).toEqual(proposeOpponentT20Command(s, ai, undefined, false, false));
    const mine = proposeCaptainCommand(s, seats[1]!, flags, delegation, withOrders);
    expect(s.core.phase).toBe("READY");
    expect(mine?.actorId).toBe(`USER:${own}`);
    expect(directiveJournalNeedsExport(withOrders)).toBe(true);
  });
});
