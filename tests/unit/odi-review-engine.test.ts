import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type DeliveryRecorded, type ODIMatchEvent } from "@lcxxvi/contracts";
import { verdictOf } from "@lcxxvi/contracts/t20-review";
import type { ODIAppealEvent, ODIReviewEvent, ODIReviewNote } from "@lcxxvi/contracts/odi-review";
import { captainReviewsODI } from "@lcxxvi/ai/odi-review-captain";
import { ODI_REVIEW_POLICY } from "@lcxxvi/data/odi-umpires";
import { matchUmpiresFor, T20_REVIEW_POLICY, UMPIRE_NUMBERS } from "@lcxxvi/data/umpires";
import { createODISession, createStateHasher, executeODICommand, rehydrateODISession } from "@lcxxvi/simulation";
import { givenOutBp, placeBall } from "@lcxxvi/simulation/t20-review";
import {
  createODIReviewSession, executeODIReviewCommand, inspectODIReviewDelivery, odiAppealsSeen, odiReviewEventChainManifest, odiReviewMatchAsV2, odiReviewNoteFor, rehydrateODIReviewSession, replayODIReviewEvents, validateODIReviewMatchSetup,
  type ODISessionV3,
} from "@lcxxvi/simulation/odi-review";
import { playV3, requestV3, reviewCommand, startV2, startV3, worldBytes, worldManifest } from "../../scripts/step13/umpires/odi-review-game.js";

/** LC_ODI_MATCH_V3 (ADR 053): one-day matches with umpires who can be wrong, and player reviews. What it shares with T20 is tested in t20-review-engine.test.ts. */
const hash = (v: unknown) => createStateHasher().hash(v), json = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const reviewsOf = (s: ODISessionV3) => s.events.flatMap((e, i) => (e.type === "REVIEW_DECIDED" ? [{ at: i, appeal: s.events[i - 1]!.payload as unknown as ODIAppealEvent, review: e.payload as unknown as ODIReviewEvent, ball: (s.events[i + 1]!.payload as unknown as { event: DeliveryRecorded }).event }] : []));
const story = (s: ODISessionV3) => canonicalJson(s.events.map((e) => [e.type, e.payload]));
const waiting = (s: ODISessionV3) => s.core.reviews.pending !== null;
const runsOf = (d: DeliveryRecorded) => d.batRuns + d.extras.byes + d.extras.legByes + d.extras.wides + d.extras.noBalls;

/** Tuning repeats only: the result seeds are never played by a test. */
let matches: ODISessionV3[] = [];
beforeAll(() => { matches = Array.from({ length: 8 }, (_, i) => playV3(startV3(i * 7, 520 + (i % 5)))); }, 120_000);

describe("the ball is still the generator's", () => {
  it("bowls exactly what LC_ODI_MATCH_V2 bowls from the same state, and changes only what an umpire decided", () => {
    let plain = 0, stood = 0, changed = 0;
    playV3(startV3(3, 524), { step: (was, is) => {
      const at = is.events.findIndex((e, i) => i >= was.events.length && e.type === "DELIVERY_RECORDED");
      if (at < 0) return;
      const v2 = odiReviewMatchAsV2(was), mine = is.events[at]!.payload as { traceHash: string };
      const theirs = executeODICommand(v2 as never, { commandId: "compare", expectedRevision: v2.revision, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } }).session.events.slice(v2.events.length).find((e) => e.type === "DELIVERY_RECORDED")!.payload as { traceHash: string };
      const same = canonicalJson(theirs) === canonicalJson(mine);
      expect(mine.traceHash).toBe(theirs.traceHash);
      if (is.events[at - 1]!.type !== "REVIEW_DECIDED") { expect(same).toBe(true); plain += 1; } else if (same) stood += 1; else changed += 1;
    } });
    expect(plain).toBeGreaterThan(300); expect(stood).toBeGreaterThan(0); expect(stood + changed).toBeGreaterThan(3);
  });
  it("a one-day match with no appeal yet writes what V2 writes, event for event", () => {
    const s = playV3(startV3(0, 520), { until: waiting }), events = s.events.slice(0, -1);
    let v2 = startV2(0, 520);
    for (const c of s.commands) v2 = executeODICommand(v2, c).session;
    expect(events.length).toBeGreaterThan(10);
    expect(canonicalJson(v2.events.slice(0, events.length).map((e) => [e.type, e.payload]))).toBe(canonicalJson(events.map((e) => [e.type, e.payload])));
  });
  it("says a ball went nearly straight on, because a one-day match does not record how it moved", () => {
    const places = matches.flatMap(reviewsOf).flatMap(({ review: { evidence: e } }) => (e.kind === "LBW" && verdictOf(e) === "OUT" ? [e.places] : []));
    expect(places.length).toBeGreaterThan(3);
    for (const p of places) expect(Math.abs(p.stumps.lineMm - p.impact.lineMm)).toBeLessThanOrEqual(25);
  });
});

describe("the review captain", () => {
  const note = (over: Partial<ODIReviewNote>): ODIReviewNote => ({ version: "LC_ODI_REVIEW_NOTE_V1", kind: "LBW", onField: "OUT", feeling: "SURE", reviewsLeft: 2, side: "BATTING", battingPlace: 8, inningsIndex: 0, runs: 100, wickets: 5, ballsLeft: 150, target: null, umpireForm: "STEADY", ...over });
  const last = { reviewsLeft: 1 }, unsure = { feeling: "UNSURE" as const, battingPlace: 2 };
  it.each([
    ["sure, with two left", {}, true], ["sure, the last one, for a tail-ender", last, false], ["the same for an opener", { ...last, battingPlace: 1 }, true], ["the same in the last ten overs", { ...last, ballsLeft: 60 }, true],
    ["one ball before them", { ...last, ballsLeft: 61 }, false], ["the same with an umpire who is often wrong", { ...last, umpireForm: "BOLD" as const }, true],
    ["unsure, a steady umpire", unsure, false], ["unsure, a bold umpire", { ...unsure, umpireForm: "BOLD" as const }, true], ["unsure, late", { ...unsure, ballsLeft: 40 }, true], ["unsure, late, the last one", { ...unsure, ...last, ballsLeft: 40 }, false],
  ])("%s", (_name, over, wanted) => { expect(captainReviewsODI(note(over))).toBe(wanted); });
});

describe("the rates", () => {
  /** Balls a match that could bring an appeal, before any umpire: 480 tuning matches of LC_ODI_MATCH_V2 (odi-review-groups.ts, repeats 500 to 504). */
  const GROUPS = { PAD_OUT: 1.0458, PAD_NOT_OUT: 17.3375, EDGE_CAUGHT: 5.3917, MISSED: 42.9604 }, t = ODI_REVIEW_POLICY.tunable, of = (bp: number) => bp / 10000;
  const umpires = Object.values(UMPIRE_NUMBERS.umpires);
  const callsOut = GROUPS.PAD_OUT * of(t.lbwOutClippingBp), callsNotOut = GROUPS.PAD_NOT_OUT * of(t.lbwNotOutClippingBp);
  const KINDS = { LBW: { out: GROUPS.PAD_OUT - callsOut, notOut: (GROUPS.PAD_NOT_OUT - callsNotOut) * of(t.lbwNotOutAppealBp) }, CAUGHT_BEHIND: { out: GROUPS.EDGE_CAUGHT * of(t.thinEdgeBp), notOut: GROUPS.MISSED * of(t.missAppealBp) } } as const;
  const mistakes = (kind: keyof typeof KINDS, bp: number) => { const p = { umpiresCallGivenOutBp: ODI_REVIEW_POLICY.umpiresCallGivenOutBp, tunable: t }; return { missed: KINDS[kind].out * (1 - of(givenOutBp(kind, "OUT", bp, p))), given: KINDS[kind].notOut * of(givenOutBp(kind, "NOT_OUT", bp, p)) }; };
  it("wrong decisions cancel, kind by kind, and so do umpire's calls", () => {
    for (const { clearMistakesBp } of umpires) for (const [kind, wickets] of [["LBW", GROUPS.PAD_OUT], ["CAUGHT_BEHIND", GROUPS.EDGE_CAUGHT]] as const) {
      const { missed, given } = mistakes(kind, clearMistakesBp);
      expect(Math.abs(given - missed) / wickets, `${kind} ${clearMistakesBp}`).toBeLessThan(0.01);
    }
    expect(Math.abs(callsOut - callsNotOut) / GROUPS.PAD_OUT).toBeLessThan(0.01);
  });
  it("adds up to each umpire's own number, and to one clear leg before in six turned down", () => {
    const appeals = callsOut + callsNotOut + Object.values(KINDS).reduce((n, k) => n + k.out + k.notOut, 0);
    for (const { clearMistakesBp } of umpires) {
      const all = (["LBW", "CAUGHT_BEHIND"] as const).reduce((n, k) => { const m = mistakes(k, clearMistakesBp); return n + m.missed + m.given; }, 0);
      expect(Math.abs((all / appeals) * 10000 - clearMistakesBp)).toBeLessThan(50);
    }
    expect((1400 * t.lbwOutMissed) / 1e8).toBeCloseTo(1 / 6, 3);
  });
  it("keeps what the owner settled for T20", () => {
    expect([ODI_REVIEW_POLICY.reviewsAnInnings, ODI_REVIEW_POLICY.geometry, ODI_REVIEW_POLICY.umpiresCallGivenOutBp]).toEqual([2, T20_REVIEW_POLICY.geometry, 5000]);
  });
});

describe("a match with umpires who can be wrong", () => {
  it("writes appeal, review and ball together, and the ball as decided", () => {
    const all = matches.flatMap(reviewsOf);
    expect(all.length).toBeGreaterThan(30);
    for (const m of matches) {
      expect(m.core.phase).toBe("COMPLETE");
      for (const { at, appeal, review, ball } of reviewsOf(m)) {
        expect(m.events.slice(at - 1, at + 2).map((e) => e.type)).toEqual(["APPEAL_DECIDED", "REVIEW_DECIDED", "DELIVERY_RECORDED"]);
        expect(appeal.umpire).toBe(m.setup.umpires.ends[Math.floor(appeal.legalBallsBefore / 6) % 2]!.id);
        expect([ball.legality, ball.strikerId, ball.bowlerId, ball.deliveryIndex]).toEqual(["LEGAL", appeal.strikerId, appeal.bowlerId, appeal.attemptOrdinal]);
        if (review.final === "OUT") expect([ball.dismissal?.kind, runsOf(ball)]).toEqual([appeal.kind === "LBW" ? "LBW" : "CAUGHT", 0]);
        else expect(["LBW", "CAUGHT"]).not.toContain(ball.dismissal?.kind);
        if (review.onField === "OUT" && review.final === "NOT_OUT") expect([ball.dismissal, runsOf(ball)]).toEqual([null, 0]);
      }
    }
    for (const outcome of ["NOT_REVIEWED", "OVERTURNED", "STRUCK_DOWN", "UMPIRES_CALL"]) expect(all.some((r) => r.review.outcome === outcome), outcome).toBe(true);
    // Both ways round, and both kinds.
    for (const onField of ["OUT", "NOT_OUT"]) for (const kind of ["LBW", "CAUGHT_BEHIND"]) expect(all.some((r) => r.review.onField === onField && r.appeal.kind === kind), `${onField} ${kind}`).toBe(true);
  });
  it("gives each side two reviews an innings, and takes one only for a right decision", () => {
    // Sides that always ask run out, and are then no longer asked: the three events are one command's.
    const always: ODISessionV3[] = [];
    while (!always.some((m) => reviewsOf(m).some((r) => r.review.outcome === "NO_REVIEWS_LEFT"))) {
      if (always.length === 40) throw new Error("no side ran out");
      always.push(playV3(startV3(always.length, 525), { choose: () => true }));
    }
    for (const m of [...matches, ...always]) {
      const left = new Map<string, number>();
      for (const { at, appeal, review } of reviewsOf(m)) {
        const key = `${appeal.inningsIndex} ${appeal.reviewTeamId}`;
        expect(appeal.reviewsLeft).toBe(left.get(key) ?? 2);
        expect(review.outcome === "NO_REVIEWS_LEFT").toBe(appeal.reviewsLeft === 0);
        expect(new Set(m.events.slice(at - 1, at + 2).map((e) => e.commandId)).size).toBe(appeal.reviewsLeft === 0 ? 1 : 2);
        expect(review.reviewsLeft).toBe(appeal.reviewsLeft - Number(review.outcome === "STRUCK_DOWN"));
        left.set(key, review.reviewsLeft);
      }
    }
  });
  it("the same match replays exactly, from its commands and from its events", () => {
    const m = matches[0]!, again = playV3(startV3(0, 520));
    expect(canonicalJson(again.events)).toBe(canonicalJson(m.events));
    for (const s of matches) expect(hash(replayODIReviewEvents(s.setup, s.events, odiReviewEventChainManifest(s)).core)).toBe(hash(s.core));
    const opened = rehydrateODIReviewSession(json(m), worldBytes, worldManifest);
    expect(canonicalJson(opened)).toBe(canonicalJson(m));
    expect(() => rehydrateODIReviewSession({ ...json(m), revision: m.revision + 1 }, worldBytes, worldManifest)).toThrow("LC_ODI_SAVE_REVISION");
  });
  it("closing at the prompt and reopening gives the same answer, and the save does not hold it", () => {
    let stops = 0;
    for (const index of [0, 7, 14]) {
      let s = playV3(startV3(index, 521), { until: waiting });
      while (s.core.phase !== "COMPLETE" && stops < 9) {
        const saved = JSON.stringify(s), last = s.events.at(-1)!, opened = rehydrateODIReviewSession(JSON.parse(saved), worldBytes, worldManifest);
        expect(last.type).toBe("APPEAL_DECIDED"); expect(canonicalJson(last.payload)).toBe(canonicalJson(s.core.reviews.pending));
        // Everything written since the last ball, and the whole state: no place, reading, edge or final decision.
        const unsaid = JSON.stringify([last, s.core.reviews]);
        for (const word of ["evidence", "places", "readings", "edge", "final", "verdict", "traceHash", "outcome"]) expect(unsaid, word).not.toContain(`"${word}"`);
        for (const review of [true, false]) {
          const straight = executeODIReviewCommand(s, reviewCommand(s, null, review)).session, after = executeODIReviewCommand(opened, reviewCommand(opened, null, review)).session;
          expect(canonicalJson(after.events)).toBe(canonicalJson(straight.events));
        }
        s = playV3(executeODIReviewCommand(s, reviewCommand(s)).session, { until: waiting }); stops += 1;
      }
    }
    expect(stops).toBeGreaterThanOrEqual(6);
  });
  it("only the side the decision went against may answer, and SYSTEM may only say no", () => {
    const s = playV3(startV3(7, 521), { until: waiting }), a = s.core.reviews.pending!, other = s.setup.teams.find((t) => t.teamId !== a.reviewTeamId)!.teamId, yes = reviewCommand(s, null, true);
    const say = (over: object) => () => executeODIReviewCommand(s, { ...yes, ...over });
    expect(say({ actorId: "SYSTEM" })).toThrow("LC_ODI_ACTOR_UNAUTHORISED");
    expect(say({ actorId: `USER:${other}` })).toThrow("LC_ODI_ACTOR_UNAUTHORISED");
    expect(say({ actorId: `USER:${other}`, payload: { teamId: other, review: true } })).toThrow("LC_ODI_WRONG_TEAM_OR_PHASE");
    expect(say({ expectedRevision: s.revision - 1 })).toThrow("LC_ODI_STALE_REVISION");
    expect(say({ actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } })).toThrow("LC_ODI_REVIEW_PENDING");
    const no = executeODIReviewCommand(s, { ...yes, actorId: "SYSTEM", payload: { teamId: a.reviewTeamId, review: false } }).session;
    expect(reviewsOf(no).at(-1)!.review).toMatchObject({ outcome: "NOT_REVIEWED", final: a.onField, reviewsLeft: a.reviewsLeft });
    expect(() => executeODIReviewCommand(no, { ...yes, commandId: "again", expectedRevision: no.revision })).toThrow("LC_ODI_NO_REVIEW_PENDING");
    // Asking twice with the same command is asking once.
    const once = executeODIReviewCommand(s, yes).session;
    expect(executeODIReviewCommand(once, yes).session).toBe(once);
  });
  it("an over stops at an appeal and the next ADVANCE finishes it", () => {
    let s = startV3(14, 522);
    for (;;) {
      s = playV3(s, { until: waiting, scope: "OVER" });
      if (s.core.phase === "COMPLETE") throw new Error("no appeal in the middle of an over");
      const balls = s.core.reviews.pending!.legalBallsBefore;
      s = executeODIReviewCommand(s, reviewCommand(s)).session;
      const i = s.core.innings[s.core.activeInningsIndex]!.innings;
      if (s.core.phase !== "READY" || i.legalBalls % 6 === 0) continue;
      expect(i.legalBalls).toBe(balls + 1);
      const on = playV3(s, { until: (x) => x.core.phase !== "READY" || waiting(x), scope: "OVER" }).core.innings[s.core.activeInningsIndex]!.innings.legalBalls;
      expect(on).toBeGreaterThan(balls + 1); expect(on).toBeLessThanOrEqual(Math.floor(balls / 6) * 6 + 6);
      return;
    }
  });
  it("the umpires cannot be swapped, and an older engine refuses the match", () => {
    const request = requestV3(0, 520), { ends, upstairs, ...versions } = request.umpires;
    expect(() => validateODIReviewMatchSetup({ ...request, umpires: { ...versions, ends: [ends[1], ends[0]], upstairs } }, worldBytes, worldManifest)).toThrow("LC_ODI_UMPIRES_ARE_NOT_THIS_MATCHS");
    expect(() => validateODIReviewMatchSetup({ ...request, umpires: matchUmpiresFor("another-match") }, worldBytes, worldManifest)).toThrow("LC_ODI_UMPIRES_ARE_NOT_THIS_MATCHS");
    const s = startV3(0, 520);
    expect(() => createODISession(s.setup as never)).toThrow(); expect(() => createODIReviewSession(json(s.setup))).toThrow("LC_ODI_INVALID_FROZEN_SETUP");
    expect(() => rehydrateODISession(json(matches[0]!) as never, worldBytes, worldManifest)).toThrow();
    const v2 = startV2(0, 520), answer = { commandId: "a", expectedRevision: 0, actorId: "SYSTEM", kind: "REVIEW_DECISION", payload: { teamId: v2.setup.teams[0].teamId, review: false } };
    expect(() => executeODICommand(v2, answer)).toThrow();
  });
  it("a chain that breaks the rules is refused, whichever rule", () => {
    const s = matches.find((m) => reviewsOf(m).some((r) => r.review.outcome === "OVERTURNED" && r.review.onField === "OUT"))!, { at, ball } = reviewsOf(s).find((r) => r.review.outcome === "OVERTURNED" && r.review.onField === "OUT")!;
    /** The same events up to `index`, with that one's payload changed and its own hash made right again. */
    const changed = (index: number, over: object, type?: string): ODIMatchEvent[] => {
      const e = s.events[index]!, payload = { ...(e.payload as object), ...over }, kind = type ?? e.type;
      return [...s.events.slice(0, index), { ...e, type: kind, payload, eventHash: hash([e.version, e.sequence, e.commandId, kind, payload, e.previousHash, e.stateHash]) } as ODIMatchEvent];
    };
    const refuses = (events: ODIMatchEvent[], why: string) => expect(() => replayODIReviewEvents(s.setup, events)).toThrow(why);
    const appeal = s.events[at - 1]!.payload as unknown as ODIAppealEvent;
    refuses(changed(at - 1, { umpire: s.setup.umpires.upstairs.id }), "LC_ODI_APPEAL_MISMATCH");
    refuses(changed(at - 1, { reviewsLeft: appeal.reviewsLeft === 2 ? 1 : 2 }), "LC_ODI_APPEAL_MISMATCH");
    refuses(changed(at - 1, { reviewTeamId: s.setup.teams.find((t) => t.teamId !== appeal.reviewTeamId)!.teamId }), "LC_ODI_APPEAL_MISMATCH");
    refuses(changed(at, { attemptOrdinal: appeal.attemptOrdinal + 1 }), "LC_ODI_REVIEW_MISMATCH");
    refuses(changed(at + 1, { event: { ...ball, extras: { ...ball.extras, legByes: 1 } } }), "LC_ODI_DELIVERY_IS_NOT_THE_DECISION");
    // The review left out, and an appeal straight after another.
    const { payload } = s.events[at + 1]!;
    refuses(changed(at, payload as object, "DELIVERY_RECORDED"), "LC_ODI_REVIEW_ORDER");
    refuses(changed(at, appeal, "APPEAL_DECIDED"), "LC_ODI_REVIEW_ORDER");
  });
});

describe("nobody is favoured and nobody is told", () => {
  it("swapping the player's label and the computer's gives the same decisions", () => {
    for (const index of [0, 21]) {
      const [a, b] = startV3(index, 523).setup.teams.map((t) => playV3(startV3(index, 523), { user: t.teamId })) as [ODISessionV3, ODISessionV3];
      expect(a.commands.some((c) => c.actorId.startsWith("USER:"))).toBe(true);
      expect(a.commands.map((c) => c.actorId)).not.toEqual(b.commands.map((c) => c.actorId));
      expect(story(a)).toBe(story(b));
    }
  });
  it("the captain's choice does not change with the hidden answer", () => {
    // The answer comes from the seed, the match's name and the ball, and nothing else holds it. So the note is made from a match
    // that breaks if anything but the umpires is read from its set-up, whatever answer is put in it, and must be the same.
    const evidence = (["OUT", "NOT_OUT", "UMPIRES_CALL"] as const).map((v) => ({ verdict: v, places: placeBall(v, "GOOD", { path: "STRAIGHT", movesFrom: "NONE" }, (draw) => draw.length * 977) }));
    let asked = 0;
    for (const index of [0, 7, 14, 21]) for (let s = playV3(startV3(index, 521), { until: waiting }); waiting(s); s = playV3(executeODIReviewCommand(s, reviewCommand(s)).session, { until: waiting })) {
      const note = odiReviewNoteFor(s)!, choice = captainReviewsODI(note);
      for (const answer of evidence) {
        const setup = new Proxy({ ...s.setup, answer }, { get: (target, key) => { if (key !== "umpires") throw new Error(`the note read ${String(key)}`); return target.umpires; } });
        const again = odiReviewNoteFor({ ...s, setup, answer, core: { ...s.core, answer } } as never)!;
        expect(canonicalJson(again)).toBe(canonicalJson(note)); expect(captainReviewsODI(again)).toBe(choice);
      }
      // And the note names nobody.
      for (const name of [s.setup.seed, s.setup.matchId, ...s.setup.teams.flatMap((t) => [t.teamId, ...t.playerIds])]) expect(canonicalJson(note)).not.toContain(`"${name}"`);
      asked += 1;
    }
    expect(asked).toBeGreaterThan(8);
  });
  it("the tactical captain is not shown an appeal", () => {
    const seen = odiReviewMatchAsV2(matches[0]!);
    expect(seen.setup.setupVersion).toBe("LC_ODI_SETUP_V3"); expect(JSON.stringify(seen.events)).not.toContain("REVIEW_DECIDED"); expect(JSON.stringify(seen.events)).not.toContain("APPEAL_DECIDED");
  });
  it("the page is told of an unreviewed decision only when it was wrong", () => {
    let kept = 0, told = 0;
    for (const m of matches) {
      const seen = odiAppealsSeen(m), all = reviewsOf(m);
      expect(seen).toHaveLength(all.length);
      seen.forEach(({ review }, i) => {
        const truth = all[i]!.review, verdict = verdictOf(truth.evidence), reviewed = !["NOT_REVIEWED", "NO_REVIEWS_LEFT"].includes(truth.outcome), wrong = verdict !== "UMPIRES_CALL" && verdict !== truth.onField;
        expect(review.evidence !== null).toBe(reviewed || wrong);
        if (review.evidence === null) kept += 1; else { expect(review.evidence).toEqual(truth.evidence); told += 1; }
      });
    }
    expect(kept).toBeGreaterThan(5); expect(told).toBeGreaterThan(5);
  });
  it("the delivery inspector understands an umpire's change", () => {
    // Each inspection replays its match up to the ball, so only the earliest ball of each kind is inspected.
    let changed = 0, same = 0, plain = 0, hidden = 0;
    const free = matches.map((m) => ({ m, sequence: m.events.find((e) => e.type === "DELIVERY_RECORDED" && m.events[e.sequence - 2]!.type !== "REVIEW_DECIDED")!.sequence }));
    for (const { m, sequence } of free.sort((a, b) => a.sequence - b.sequence).slice(0, 4)) {
      const first = inspectODIReviewDelivery(m, sequence);
      expect([first.ball.status, first.umpire]).toEqual(["VERIFIED", null]); plain += 1;
    }
    const all = matches.flatMap((m) => { const seen = odiAppealsSeen(m); return reviewsOf(m).map(({ at, review }, i) => ({ m, at, review, secret: seen[i]!.review.evidence === null })); }).sort((a, b) => a.at - b.at);
    const kinds = new Map<string, (typeof all)[number]>();
    for (const r of all) { const kind = r.secret ? "secret" : `${r.review.outcome} ${r.review.final}`; if (!kinds.has(kind)) kinds.set(kind, r); }
    // The two earliest mistakes a review put right, played again to that ball with nobody reviewing: the mistake stands and changes the ball.
    const stood = all.filter((r) => r.review.outcome === "OVERTURNED").slice(0, 2).map((r) => {
      const i = matches.indexOf(r.m), m = playV3(startV3(i * 7, 520 + (i % 5)), { choose: () => false, until: (s) => s.events.length > r.at + 1 }), { review } = reviewsOf(m).find((x) => x.at === r.at)!;
      expect([review.outcome, review.onField, review.final]).toEqual(["NOT_REVIEWED", r.review.onField, r.review.onField]);
      return { m, at: r.at, review, secret: false };
    });
    expect(stood).toHaveLength(2);
    for (const { m, at, review, secret } of [...kinds.values(), ...stood]) {
      const { ball, umpire } = inspectODIReviewDelivery(m, at + 2);
      if (secret) { expect([ball.status, umpire]).toEqual(["UNAVAILABLE", null]); hidden += 1; continue; }
      expect(ball.status).toBe("VERIFIED"); expect(umpire).toMatchObject({ onField: review.onField, final: review.final, outcome: review.outcome });
      if (umpire!.changedTheBall) { changed += 1; expect(ball.status === "VERIFIED" && ball.realisedOutcome).toBe(review.final === "OUT" ? "WICKET" : "DOT"); }
      else if (review.outcome !== "NOT_REVIEWED" && review.outcome !== "NO_REVIEWS_LEFT") same += 1;
    }
    expect(changed).toBeGreaterThanOrEqual(2); expect(same).toBeGreaterThan(0); expect(plain).toBeGreaterThanOrEqual(4); expect(hidden).toBeGreaterThan(0);
  });
  it("lists every figure the engine uses in the policy its manifest names", () => {
    expect(matches[0]!.executionManifest.reviewPolicyHash).toBe(hash(ODI_REVIEW_POLICY));
  });
});
