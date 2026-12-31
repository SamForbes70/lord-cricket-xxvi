import { describe, expect, it } from "vitest";
import { appendDirectiveEntry, directiveJournalNeedsExport, DirectiveJournalV1ToV4Schema, EMPTY_DIRECTIVE_SHEET, emptyDirectiveJournalV4, emptyDirectiveJournalV5, replayDirectiveJournal, standingOrderOf, upgradeDirectiveJournalToV2, type DirectiveJournal, type DirectiveSheet } from "@lcxxvi/contracts";
import { v9Aggression, v9BowlerChoice, v9Effort, v9ShownFatigue, type OwnBowlerFacts, type T20BowlingEffort } from "@lcxxvi/ai";
import { PACE_C2, effortInForce, lastingCost, staminaCost, staminaLabel } from "@lcxxvi/data/t20-05";
import { executeT20Command, recordedBalls, replayT20Events, t20BowlerOnNow, t20BowlerSummaries, t20CalledBallFor, type T20Session } from "@lcxxvi/simulation";
import { paceAggression, paceBowlerChoice, paceEffort, shownFatigue, type OwnBowlerView } from "../../scripts/step13/pace/pace-captain.js";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import { captainSeats, proposeCaptainCommand } from "../../apps/web/src/match/advance-with-captains.js";
import { bowlingPlanFields } from "../../apps/web/src/match/bowling-plan.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { directiveProvenance, directivesForDelivery, journalWithDirectiveSheet, newMatchJournal, proposeT20DirectiveCommand } from "../../apps/web/src/match/directive-runtime.js";
import { createDiagnostic } from "../../apps/web/src/match/diagnostic-export.js";
import { computerSideOf, explanationHeldBack, LABEL_FATIGUE_BP, shownDirectiveEntries, shownPlans } from "../../apps/web/src/match/side-view.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { ballsBowled, newT2005, playOn, T2005, worldBytes, worldManifest } from "../helpers/t20-05.js";

/** ADR 051, step 5. Nothing here pins a result: the model is not switched on yet. */
const DELEGATION = { version: "LC_DELEGATION_JOURNAL_V1" as const, changes: [] };
const FLAGS = { matchAware: true, clubStyle: false };
const V9 = (s: T20Session, teamId: string) => proposeOpponentT20Command(s, teamId, undefined, true, false, { version: "V9" }) as Record<string, unknown> | null;
const sheet = (over: Partial<DirectiveSheet>): DirectiveSheet => ({ ...EMPTY_DIRECTIVE_SHEET, ...over });

describe("captain V9 is the speed trial's captain", () => {
  const RANGES = [{ speedClass: "EXPRESS", normal: 1490, best: 1615 }, { speedClass: "FAST", normal: 1380, best: 1420 }, { speedClass: "SPIN", normal: 850, best: 930 }] as const;
  const bowlers = RANGES.flatMap((range, n) => [0, 1500, 1999, 2000, 3499, 3500, 4600, 6500, 8000, 10000].flatMap((staminaBp) => [35, 60, 85].flatMap((staminaRating) =>
    [0, 1, 2].flatMap((fearsomeOvers) => [false, true].map((fearsomeNow): OwnBowlerView => ({ playerId: `p${n}`, range, staminaBp, staminaRating, oversLeft: fearsomeOvers, fearsomeOvers, fearsomeNow }))))));
  /** What the engine tells V9 about the same bowler (packages/simulation/src/t20-bowling.ts, `ownBowlerSummary`). */
  const own = (b: OwnBowlerView, legalBalls: number): OwnBowlerFacts => {
    const spent = (6 - (legalBalls % 6)) * staminaCost(PACE_C2, { speed: b.range.best - 15, effort: "MAXIMUM", range: b.range }, b.staminaRating), reaches160 = b.range.best >= 1600;
    return { playerId: b.playerId, pace: b.range.speedClass !== "SPIN", best: b.range.best, reaches160, staminaBp: b.staminaBp, oversLeft: b.oversLeft, fearsomeNow: b.fearsomeNow,
      flatOutCostBp: reaches160 ? Math.max(spent, lastingCost(PACE_C2, b.staminaRating, b.fearsomeOvers)) : spent };
  };
  it("sets the same effort in every situation", () => {
    let n = 0, flatOut = 0;
    for (const b of bowlers) for (const legalBalls of [0, 2, 3, 7, 33, 89, 90, 93, 114, 119]) for (const planned of ["CONSERVE", "NORMAL", "MAXIMUM"] as T20BowlingEffort[])
      for (const strikerBallsFaced of [0, 9]) for (const strikerIsTail of [false, true]) for (const wicketsLost of [0, 3]) {
        const trial = effortInForce(PACE_C2, paceEffort(PACE_C2, { bowler: b, legalBalls, wicketsLost, strikerBallsFaced, strikerIsTail, planned }), b.staminaBp);
        const game = v9Effort({ bowler: own(b, legalBalls), flatOutFloorBp: PACE_C2.flatOutFloorBp, legalBalls, wicketsLost, strikerBallsFaced, strikerIsTail, planned });
        if (game !== trial) throw new Error(JSON.stringify({ b, legalBalls, planned, strikerBallsFaced, strikerIsTail, wicketsLost, trial, game }));
        n += 1; flatOut += game === "MAXIMUM" ? 1 : 0;
      }
    expect(n).toBeGreaterThan(100_000);
    expect(flatOut).toBeGreaterThan(10_000);
  });
  it("shows the same tiredness, opens with the same bowler and bats the same way", () => {
    for (const b of bowlers) expect(v9ShownFatigue(own(b, 0))).toBe(shownFatigue(b));
    for (let n = 0; n + 60 < bowlers.length; n += 7) for (const legalBalls of [0, 6]) {
      const candidates = [0, 20, 40, 60].map((k, i) => ({ ...bowlers[(n + k * 3) % bowlers.length]!, playerId: `p${i}`, oversLeft: 4 }));
      const baseChoice = "p2";
      expect(v9BowlerChoice({ legalBalls, candidates: candidates.map((c) => own(c, 0)), baseChoice })).toBe(paceBowlerChoice({ legalBalls, candidates, baseChoice }));
    }
    for (const planned of [0, 1, 2, 3, 4]) for (const staminaBp of [1000, 5000, 9000]) for (const fastest of [null, 1590, 1600]) for (const legalBalls of [0, 89, 90, 107, 108, 119]) for (const requiredRate of [null, 6, 10, 14]) {
      const label = staminaLabel(staminaBp);
      expect(v9Aggression(planned as 2, { label, reached160: (fastest ?? 0) >= 1600 }, { legalBalls, requiredRate })).toBe(paceAggression(planned, { label, fastestRecent: fastest }, { legalBalls, requiredRate }));
    }
  });
});

describe("a match with the computer captaining both sides", () => {
  const whole = playOn(newT2005(3, 2), V9, () => false);
  it("is played to the end, the same every time, with the bowler choosing every ball", () => {
    expect(whole.core.phase).toBe("COMPLETE");
    expect(playOn(newT2005(3, 2), V9, () => false).lastEventHash).toBe(whole.lastEventHash);
    expect(new Set(recordedBalls(whole.events).map((b) => b.chosenBy))).toEqual(new Set(["BOWLER"]));
    // The worker's own path gives the same captain, even when a damaged journal had to be left out.
    for (const journal of [emptyDirectiveJournalV5(), null])
      expect(playOn(newT2005(3, 2), (s, teamId) => proposeCaptainCommand(s, { teamId, delegated: false }, FLAGS, DELEGATION, journal) as never, () => false).lastEventHash).toBe(whole.lastEventHash);
    const plans = whole.commands.filter((c) => c.kind === "SET_BOWLING_PLAN");
    expect(plans.length).toBeGreaterThan(5);
    expect(new Set(plans.map((c) => (c.payload as { variationId: string }).variationId))).toEqual(new Set(["bowlers-choice"]));
  });
  it("bats against what it can see: the bowler's exact stamina makes no difference inside a label", () => {
    const s = playOn(newT2005(3, 2), V9, (x) => ballsBowled(x) === 40 && x.core.phase === "READY"), l = s.core.innings[0]!.innings;
    const at = (fatigueBp: number) => V9({ ...s, core: { ...s.core, fatigueBp: { ...s.core.fatigueBp, [l.bowlerId!]: fatigueBp } } }, l.battingTeamId);
    expect(at(3600)).toEqual(at(6400));
    expect(t20BowlerSummaries(s, l.bowlerId!)!.opposing).not.toHaveProperty("staminaBp");
  });
  it("knows nothing of any other match", () => {
    const ctl = createMatchController(worldBytes, worldManifest, () => "v9-seed", () => ({ gameId: "v9", matchId: "v9" }));
    const catalog = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog!;
    ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model: "calibrated-t20-04" });
    const s = playOn(ctl.snapshot()!, () => null, (x) => x.core.phase === "AWAITING_BOWLER"), teamId = s.core.innings[0]!.innings.bowlingTeamId;
    expect(proposeOpponentT20Command(s, teamId, undefined, true, false, { version: "V8" })).toMatchObject({ kind: "SET_BOWLER" });
    expect(() => V9(s, teamId)).toThrow("LC_T20_AI_V9_NEEDS_BALL_CHOICE_MATCH");
  });
});

describe("LC_DIRECTIVE_JOURNAL_V5", () => {
  const journal = emptyDirectiveJournalV5();
  const entry = (s: DirectiveSheet) => ({ kind: "SHEET" as const, matchRevision: 1, teamId: "team-01", sheet: s });
  it("is every calibrated-t20-05 match's journal, names V9 alone and always travels", () => {
    for (const place of ["EXHIBITION", "EDITED_EXHIBITION"] as const) expect(newMatchJournal("T20", T2005.modelId, place)).toEqual(journal);
    expect(replayDirectiveJournal(journal)).toEqual(journal);
    expect(directiveJournalNeedsExport(journal)).toBe(true);
    expect(() => replayDirectiveJournal({ ...journal, captain: "LC_T20_TACTICAL_CAPTAIN_V8" })).toThrow();
    expect(() => replayDirectiveJournal({ ...emptyDirectiveJournalV4(true), captain: "LC_T20_TACTICAL_CAPTAIN_V9" })).toThrow();
    expect(DirectiveJournalV1ToV4Schema.safeParse(journal).success).toBe(false);
    expect(() => upgradeDirectiveJournalToV2(journal)).toThrow("DIRECTIVE_JOURNAL_FORMAT_MISMATCH");
  });
  it("takes every bowling order, those that forbid a length too", () => {
    for (const s of [sheet({ deathYorkers: "NONE" }), sheet({ line: "OFF" }), sheet({ bowlers: { p001: { shortBalls: { ball: 1, perOver: 0 } } } } as never)]) {
      const taken = journalWithDirectiveSheet(journal, T2005.modelId, 1, "team-01", s);
      expect(taken).toMatchObject({ journal: { version: "LC_DIRECTIVE_JOURNAL_V5", entries: [{ sheet: s }] } });
      expect(replayDirectiveJournal(appendDirectiveEntry(journal, entry(s)))).toEqual((taken as { journal: DirectiveJournal }).journal);
    }
  });
  it("turns an order for yorkers at the death into called balls, one at a time", () => {
    const start = newT2005(3, 2), mine = start.setup.teams[0].teamId, theirs = start.setup.teams[1].teamId;
    let orders: DirectiveJournal = journal;
    const r = journalWithDirectiveSheet(orders, T2005.modelId, 0, mine, sheet({ deathYorkers: "ALL" } as never));
    if ("error" in r) throw new Error(r.error);
    orders = r.journal!;
    const s = playOn(start, (x, teamId) => (teamId === theirs ? proposeCaptainCommand(x, { teamId, delegated: false }, FLAGS, DELEGATION, orders)
      : proposeCaptainCommand(x, { teamId, delegated: false, directive: true } as never, FLAGS, DELEGATION, orders)) as Record<string, unknown> | null, () => false);
    const innings = s.core.innings.findIndex((l) => l!.innings.bowlingTeamId === mine), style = new Map(s.setup.teams.flatMap((t) => t.xi).map((p) => [p.playerId, p.bowlingStyle]));
    const balls = recordedBalls(s.events).filter((b) => b.inningsIndex === innings), death = balls.filter((b) => b.legalBallsBefore >= 96);
    const pace = death.filter((b) => ["FAST", "MEDIUM"].includes(style.get(b.bowlerId)!));
    expect(death.length).toBeGreaterThan(0);
    for (const b of pace) expect(b).toMatchObject({ chosenBy: "CALLED", meant: { length: "YORKER" } });
    expect(new Set(balls.filter((b) => b.legalBallsBefore < 90).map((b) => b.chosenBy))).toEqual(new Set(["BOWLER"]));
  });
});

describe("orders that forbid a length", () => {
  const start = newT2005(3, 2), mine = start.setup.teams[0].teamId, theirs = start.setup.teams[1].teamId;
  const xi = start.setup.teams[0].xi, pace = new Set(xi.filter((p) => ["FAST", "MEDIUM"].includes(p.bowlingStyle!)).map((p) => p.playerId));
  const noShort = (perOver: number, ball = 4) => sheet({ bowlers: Object.fromEntries(xi.map((p) => [p.playerId, { shortBalls: { perOver, ball } }])) } as never);
  const innings = (s: T20Session) => s.core.innings.findIndex((l) => l?.innings.bowlingTeamId === mine);
  const mineOf = (s: T20Session) => recordedBalls(s.events).filter((b) => b.inningsIndex === innings(s));
  const legal = (s: T20Session) => (s.core.innings[s.core.activeInningsIndex]?.innings.bowlingTeamId === mine ? s.core.innings[s.core.activeInningsIndex]!.innings.legalBalls : -1);
  /** The match with the orders `sheetNow` gives before each ball, and the orders behind each of the bowling side's plans. */
  function play(sheetNow: (s: T20Session) => DirectiveSheet, hand: (s: T20Session) => Record<string, unknown> | null = () => null) {
    let orders: DirectiveJournal = journalWith(EMPTY_DIRECTIVE_SHEET), given = EMPTY_DIRECTIVE_SHEET;
    const s = playOn(start, (x, teamId) => {
      const now = sheetNow(x);
      if (now !== given) { given = now; orders = (journalWithDirectiveSheet(orders, T2005.modelId, x.revision, mine, now) as { journal: DirectiveJournal }).journal; }
      if (teamId === theirs) return proposeCaptainCommand(x, { teamId, delegated: false }, FLAGS, DELEGATION, orders) as Record<string, unknown> | null;
      const byHand = x.core.phase === "READY" ? hand(x) : null;
      if (byHand) return byHand;
      if (!captainSeats(x, theirs, DELEGATION, orders).some((seat) => seat.directive && seat.teamId === mine)) return null;
      const command = proposeCaptainCommand(x, { teamId: mine, delegated: false, directive: true }, FLAGS, DELEGATION, orders);
      const why = command && directiveProvenance.get(command);
      if (why) orders = appendDirectiveEntry(orders, { kind: "APPLIED", matchRevision: x.revision, commandId: `t-${x.revision + 1}`, teamId: why.teamId, by: why.by, plan: why.plan, sources: [...why.sources] } as never);
      return command as Record<string, unknown> | null;
    }, () => false);
    return { s, orders };
  }
  const journalWith = (s: DirectiveSheet) => (journalWithDirectiveSheet(emptyDirectiveJournalV5(), T2005.modelId, 0, mine, s) as { journal: DirectiveJournal }).journal;
  const none = play(() => EMPTY_DIRECTIVE_SHEET).s;
  const FORBID = sheet({ deathYorkers: "NONE" }), NO_SHORT = noShort(0), ONE_SHORT = noShort(1);

  it("without them, these bowlers do bowl yorkers at the death and short balls", () => {
    expect(mineOf(none).some((b) => b.legalBallsBefore >= 90 && pace.has(b.bowlerId) && b.meant.length === "YORKER")).toBe(true);
    expect(mineOf(none).some((b) => b.meant.length === "SHORT")).toBe(true);
  });
  it("no yorkers at the death: none is chosen from over 16, the balls before are as they were, and the ball says why", () => {
    const { s, orders } = play(() => FORBID), death = mineOf(s).filter((b) => b.legalBallsBefore >= 90 && pace.has(b.bowlerId));
    expect(death.length).toBeGreaterThan(5);
    expect(new Set(death.map((b) => b.chosenBy))).toEqual(new Set(["BOWLER"]));
    expect(death.filter((b) => b.meant.length === "YORKER")).toEqual([]);
    const early = (x: T20Session) => mineOf(x).filter((b) => b.legalBallsBefore < 90);
    if (innings(s) === 0) expect(early(s)).toEqual(early(none));
    for (const b of death) {
      const e = s.events.find((x) => x.type === "DELIVERY_RECORDED" && (x.payload as unknown as { attemptOrdinal: number }).attemptOrdinal === b.attemptOrdinal)!;
      expect(directivesForDelivery(s, orders, e.sequence)!.bowling!.sources).toMatchObject([{ directive: "DEATH_YORKERS", field: "length", value: "NO_YORKERS" }]);
    }
    expect(replayT20Events(s.setup, s.events).lastEventHash).toBe(s.lastEventHash);
  });
  it("no short balls: none is chosen; one an over: only on the ball named", () => {
    expect(mineOf(play(() => NO_SHORT).s).filter((b) => b.meant.length === "SHORT")).toEqual([]);
    const { s, orders } = play(() => ONE_SHORT), short = mineOf(s).filter((b) => b.meant.length === "SHORT");
    expect(short.length).toBeGreaterThan(10);
    for (const b of short) expect(b).toMatchObject({ chosenBy: "CALLED" });
    expect(new Set(short.map((b) => b.legalBallsBefore % 6))).toEqual(new Set([3]));
    // A called ball is for one ball: the next is explained by the limit, not by the call.
    const after = mineOf(s).find((b) => b.legalBallsBefore % 6 === 4 && b.chosenBy === "BOWLER")!;
    const e = s.events.find((x) => x.type === "DELIVERY_RECORDED" && (x.payload as unknown as { attemptOrdinal: number }).attemptOrdinal === after.attemptOrdinal)!;
    expect(directivesForDelivery(s, orders, e.sequence)!.bowling!.sources).toMatchObject([{ directive: "SHORT_BALL_QUOTA", value: "NO_SHORT_BALLS" }]);
  });
  it("a ball called by hand is bowled over the order, for that ball only, and a spell plan keeps the limit", () => {
    let called = 0;
    const by = (x: T20Session, change: Record<string, unknown>) => ({ actorId: `USER:${mine}`, kind: "SET_BOWLING_PLAN", payload: { ...bowlingPlanFields(x.core.bowlingPlan!), ...change } });
    const { s } = play(() => NO_SHORT, (x) => {
      const at = legal(x), over = Math.floor(at / 6), plan = x.core.bowlingPlan!;
      if (at < 0) return null;
      if (over % 4 === 0 && at % 6 === 0 && !plan.variationId.startsWith("plan-short")) return by(x, { variationId: "plan-short" });
      const short = t20CalledBallFor(x, plan.bowlerId, "SHORT");
      if (at % 6 === 2 && short && plan.variationId !== short.variationId && recordedBalls(x.events).at(-1)!.chosenBy !== "CALLED") { called += 1; return by(x, short); }
      return null;
    });
    const short = mineOf(s).filter((b) => b.meant.length === "SHORT");
    expect(called).toBeGreaterThan(10);
    expect(short.length).toBe(called);
    expect(new Set(short.map((b) => b.chosenBy))).toEqual(new Set(["CALLED"]));
    expect(mineOf(s).some((b) => b.chosenBy === "SPELL_PLAN")).toBe(true);
  });
  it("is lifted as soon as the order is taken back or the bowling is left to a computer captain", () => {
    let lifted = 0;
    play((x) => (legal(x) >= 0 && legal(x) < 9 ? NO_SHORT : EMPTY_DIRECTIVE_SHEET), (x) => {
      if (legal(x) > 9 && standingOrderOf(x.core.bowlingPlan!.variationId)?.leftOut.length === 0) lifted += 1;
      return null;
    });
    expect(lifted).toBeGreaterThan(50);
    const limited = playOn(start, (x, teamId) => (teamId === mine ? proposeT20DirectiveCommand(x, mine, NO_SHORT, journalWith(NO_SHORT)) as Record<string, unknown> | null : null),
      (x) => x.core.phase === "READY" && standingOrderOf(x.core.bowlingPlan!.variationId)?.leftOut[0] === "SHORT");
    expect(proposeT20DirectiveCommand(limited, mine, NO_SHORT, journalWith(NO_SHORT))).toBeNull();
    expect(proposeT20DirectiveCommand(limited, mine, NO_SHORT, journalWith(NO_SHORT), { batting: true, bowling: true })).toMatchObject({ payload: { variationId: "bowlers-choice" } });
  });
});

describe("what the page is sent about the computer's side", () => {
  const start = newT2005(3, 2), computer = start.setup.teams[1].teamId, player = start.setup.teams[0].teamId;
  /** Part way through the innings in which the computer bats or bowls, with its next plans settled and the ball not yet bowled. */
  const settled = (batting: boolean): T20Session => {
    let found: T20Session | null = null;
    playOn(start, (x, teamId) => {
      if (teamId !== computer) return null;
      const command = V9(x, teamId), l = x.core.innings[x.core.activeInningsIndex]?.innings;
      if (!found && x.core.phase === "READY" && l && (l.battingTeamId === computer) === batting && l.legalBalls > 12 && command && ["SET_BATTING_PLAN", "SET_BOWLING_PLAN"].includes(String(command.kind)))
        found = executeT20Command(x, { ...command, commandId: `ui-${x.revision + 1}`, expectedRevision: x.revision } as never).session;
      return command;
    }, () => found !== null);
    if (!found) throw new Error("no plan was set");
    return found;
  };
  const viewOf = (s: T20Session, hidden: string | null) => {
    const ctl = createMatchController(worldBytes, worldManifest, () => "unused", () => ({ gameId: "g", matchId: "m" }), { computerTeamId: () => hidden });
    ctl.restore(s);
    return ctl.currentResponse("ui-1").view!;
  };
  it("is not its bowling plan, its bowlers' stamina, or anything that describes them", () => {
    const s = settled(false), id = s.core.bowlingPlan!.bowlerId, view = viewOf(s, computer), open = viewOf(s, null);
    expect(open.bowlingPlan).toMatchObject({ effort: s.core.bowlingPlan!.effort });
    expect(view.bowlingPlan).toEqual({ bowlerId: id, line: "STUMPS", length: "GOOD", variationId: "bowlers-choice", effort: "NORMAL" });
    for (const p of s.setup.teams[1].playerIds) expect(Object.values(LABEL_FATIGUE_BP)).toContain(view.fatigueBp![p]);
    for (const p of s.setup.teams[0].playerIds) expect(view.fatigueBp![p]).toBe(s.core.fatigueBp[p]);
    const plans = (v: typeof view) => v.commentary!.filter((e) => e.eventType === "BOWLING_PLAN_CHANGED").length;
    expect(plans(open)).toBeGreaterThan(plans(view));
    expect(view.recommendation!.bowling).toBeUndefined();
    const l = s.core.innings[s.core.activeInningsIndex]!.innings;
    expect(l.battingTeamId).toBe(player);
  });
  it("tells the page of the duel, with the computer side's bowler, order and choices left out", () => {
    const s = settled(false), id = s.core.bowlingPlan!.bowlerId, view = viewOf(s, computer).duel!, open = viewOf(s, null).duel!;
    expect(open.bowler).toMatchObject({ playerId: id, own: true });
    expect(open.choice).not.toBeNull();
    expect(view.bowler).toMatchObject({ playerId: id, own: false });
    expect(["FRESH", "TIRING", "SPENT"]).toContain(view.bowler!.stamina);
    expect(view.choice).toBeNull();
  });
  it("is not the batting plan it has just set, only the one everybody saw", () => {
    const s = settled(true), changed = (s.events.at(-1)!.payload as unknown as { playerId: string; aggression: number; intent: string });
    expect(s.events.at(-1)!.type).toBe("BATTING_PLAN_CHANGED");
    const plan = { aggression: changed.aggression, intent: changed.intent };
    expect(viewOf(s, null).battingPlans[changed.playerId]).toMatchObject(plan);
    const view = viewOf(s, computer), { aggression, intent } = view.battingPlans[changed.playerId] ?? {};
    expect({ aggression, intent }).not.toEqual(plan);
    expect(view.commentary!.some((e) => e.sequence === s.events.at(-1)!.sequence)).toBe(false);
    expect(view.recommendation!.aggression).toBeUndefined();
  });
  it("is not in a diagnostic of the unfinished match either, unless the player opts in to the seed", async () => {
    type Event = { type: string; eventHash: string; payload: Record<string, unknown> };
    const read = async (s: T20Session, side: string | null, seed = false, command: unknown = null) => {
      const { bytes, preview } = await createDiagnostic(s, command ? { requestType: "COMMAND", sequence: 1, invariantCode: null, command: command as never } : null, seed, null, side);
      return { data: JSON.parse(new TextDecoder().decode(bytes)) as { events: Event[]; failure: { command: Record<string, unknown> } | null }, preview };
    };
    const all = (s: T20Session) => JSON.parse(JSON.stringify(s.events)) as Event[];
    for (const batting of [false, true]) {
      const s = settled(batting), theirs = new Set(s.setup.teams.find((t) => t.teamId === computer)!.playerIds), was = all(s);
      const { data, preview } = await read(s, computer), lastBall = was.map((e) => e.type).lastIndexOf("DELIVERY_RECORDED");
      expect([data.events.length, preview.eventCount]).toEqual([was.length, was.length]);
      let kept = 0;
      data.events.forEach((e, n) => {
        const p = was[n]!.payload, type = was[n]!.type;
        if (type === "BOWLING_PLAN_CHANGED" && theirs.has(String(p.bowlerId))) expect(e.payload).toEqual({ type, bowlerId: p.bowlerId, withheld: true });
        else if (type === "BATTING_PLAN_CHANGED" && n > lastBall && theirs.has(String(p.playerId))) expect(e.payload).toEqual({ type, playerId: p.playerId, withheld: true });
        else if (type === "BALL_RECORDED" && theirs.has(String(p.bowlerId))) expect(e.payload).toEqual({ ...p, effort: null, chosenBy: null });
        else { expect(e).toEqual(was[n]); return; }
        expect({ ...e, payload: p }).toEqual(was[n]);
        kept += 1;
      });
      expect(kept).toBeGreaterThan(0);
      // No computer side, or the seed asked for: everything, as always.
      expect((await read(s, null)).data.events).toEqual(was);
      expect((await read(s, computer, true)).data.events).toEqual(was);
      const plan = { actorId: `AI:${computer}`, kind: "SET_BOWLING_PLAN", payload: { effort: "MAXIMUM" } }, mine = { ...plan, actorId: "HUMAN" };
      expect((await read(s, computer, false, plan)).data.failure!.command).toEqual({ actorId: plan.actorId, kind: plan.kind, withheld: true });
      expect((await read(s, computer, false, mine)).data.failure!.command).toEqual(mine);
      expect((await read({ ...s, core: { ...s.core, phase: "COMPLETE" } } as T20Session, computer)).data.events).toEqual(was);
    }
  });
  it("holds back its orders and the explanation of its bowlers' balls until the match is over", () => {
    const s = settled(false), sequence = s.events.filter((e) => e.type === "DELIVERY_RECORDED").at(-1)!.sequence;
    expect(explanationHeldBack(s, sequence, computer)).toBe(true);
    expect(explanationHeldBack(s, sequence, player)).toBe(false);
    expect(explanationHeldBack({ ...s, core: { ...s.core, phase: "COMPLETE" } }, sequence, computer)).toBe(false);
    const applied = (teamId: string, plan: string, matchRevision: number, seq: number) => ({ kind: "APPLIED", plan, teamId, matchRevision, seq });
    const journal = { ...emptyDirectiveJournalV5(), entries: [applied(computer, "BATTING", 5, 0), applied(computer, "BOWLING", 6, 1), applied(player, "BOWLING", 7, 2), applied(computer, "BATTING", s.revision, 3)] } as never;
    expect(shownDirectiveEntries(s, journal, computer).map((e) => e.seq)).toEqual([0, 2]);
    expect(shownDirectiveEntries(s, journal, null)).toHaveLength(4);
  });
  it("is everything, as always, when there is no computer side; and the side is worked out for a reopened match", () => {
    const s = settled(false);
    expect(shownPlans(s, null)).toMatchObject({ fatigueBp: s.core.fatigueBp, bowlingPlan: s.core.bowlingPlan });
    expect(shownPlans(s, null).events).toBe(s.events);
    // The test's autopilot signs for the player's side too, so its commands are left out here.
    const commands = s.commands.filter((c) => c.actorId !== `AI:${player}`);
    expect(computerSideOf({ ...s, commands }, DELEGATION, undefined)).toBe(computer);
    expect(computerSideOf(s, { version: "LC_DELEGATION_JOURNAL_V1", changes: [{ teamId: player } as never] }, undefined)).toBe(computer);
    expect(computerSideOf(s, DELEGATION, null)).toBeNull();
    expect(computerSideOf(s, DELEGATION, player)).toBe(player);
  });
});

it("tells the screen's worker about the bowler on now", () => {
  const s = playOn(newT2005(3, 2), V9, (x) => ballsBowled(x) === 20 && x.core.phase === "READY"), now = t20BowlerOnNow(s)!;
  expect(now).toMatchObject({ playerId: s.core.bowlingPlan!.bowlerId, order: "bowlers-choice", then: "bowlers-choice", staminaBp: 10000 - s.core.fatigueBp[s.core.bowlingPlan!.bowlerId]! });
  expect(now.set).toContain(now.signature);
  expect(now.topTenths).toBeGreaterThanOrEqual(now.usualTenths);
  expect(now.calls.length).toBeGreaterThan(now.set.length);
});
