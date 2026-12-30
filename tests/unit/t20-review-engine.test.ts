import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type DeliveryRecorded, type DeliveryResolution, type ScoringContext, type T20MatchEvent } from "@lcxxvi/contracts";
import { readBallPlaces, T20ReviewEvidenceSchema, verdictOf, type T20AppealEvent, type T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { matchUmpiresFor, T20_REVIEW_POLICY, UMPIRE_NUMBERS } from "@lcxxvi/data/umpires";
import { scoreDelivery } from "@lcxxvi/domain";
import { createStateHasher, createT20Session, executeT20Command, rehydrateT20Session, t20GeneratorRequest } from "@lcxxvi/simulation";
import {
  appealGroupOf, createT20ReviewSession, decidedResolution, drawT20Appeal, executeT20ReviewCommand, givenOutBp, inspectT20ReviewDelivery, placeBall, rehydrateT20ReviewSession, replayT20ReviewEvents, t20AppealsSeen, t20ReviewEventChainManifest,
  t20ReviewMatchAsV5, t20ReviewNoteFor, validateT20ReviewMatchSetup, type AppealInput, type T20SessionV6,
} from "@lcxxvi/simulation/t20-review";
import { playV6, requestV6, reviewCommand, startV5, startV6, worldBytes, worldManifest } from "../../scripts/step13/umpires/t20-review-game.js";

/** LC_T20_MATCH_V6 (ADR 053): umpires who can be wrong, and player reviews. The shapes are tested in t20-review-contracts.test.ts. */
const hash = (v: unknown) => createStateHasher().hash(v), json = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const reviewsOf = (s: T20SessionV6) => s.events.flatMap((e, i) => (e.type === "REVIEW_DECIDED" ? [{ at: i, appeal: s.events[i - 1]!.payload as unknown as T20AppealEvent, review: e.payload as unknown as T20ReviewEvent, ball: (s.events[i + 1]!.payload as unknown as { event: DeliveryRecorded }).event }] : []));
const story = (s: T20SessionV6) => canonicalJson(s.events.map((e) => [e.type, e.payload]));
const waiting = (s: T20SessionV6) => s.core.reviews.pending !== null;
const runsOf = (d: DeliveryRecorded) => d.batRuns + d.extras.byes + d.extras.legByes + d.extras.wides + d.extras.noBalls;

/** Tuning repeats only: the result seeds are never played by a test. */
let matches: T20SessionV6[] = [];
beforeAll(() => { matches = Array.from({ length: 12 }, (_, i) => playV6(startV6(i * 7, 540 + (i % 5)))); }, 120_000);

describe("where the ball was", () => {
  it("places every ball to fit its verdict, its length and the way it moved", () => {
    let n = 0;
    for (const verdict of ["OUT", "NOT_OUT", "UMPIRES_CALL"] as const) for (const length of ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS"] as const) for (const path of ["STRAIGHT", "AWAY", "IN", "LIFT", "SKID", "DIP"] as const)
      for (let k = 0; k < 400; k += 1) {
        const places = placeBall(verdict, length, { path, movesFrom: "PITCH" } as never, (draw) => parseInt(hash([verdict, length, path, k, draw]).slice(0, 8), 16));
        const wrong = `${verdict} ${length} ${path} ${k} ${JSON.stringify(places)}`;
        const { pitch, impact, stumps } = places;
        // The schema works the readings out from the places, and refuses a pitch behind the pad or on a full toss.
        const evidence = T20ReviewEvidenceSchema.safeParse({ kind: "LBW", edge: false, length, places, readings: readBallPlaces(places) });
        expect(evidence.success, wrong).toBe(true);
        expect(verdictOf(evidence.data!), wrong).toBe(verdict);
        if (path === "AWAY") expect(stumps.lineMm, wrong).toBeLessThanOrEqual(impact.lineMm);
        if (path === "IN") expect(stumps.lineMm, wrong).toBeGreaterThanOrEqual(impact.lineMm);
        // One straight line from the pitch: within a millimetre of rounding at the pad.
        if (pitch) expect(Math.abs((impact.lineMm - stumps.lineMm) * (pitch.distanceMm - impact.distanceMm) - (pitch.lineMm - impact.lineMm) * impact.distanceMm), wrong).toBeLessThanOrEqual(impact.distanceMm);
        n += 1;
      }
    expect(n).toBe(3 * 5 * 6 * 400);
  });
  it("every full toss in 200 matches has no pitching place", () => {
    const context = { inningsIndex: 0, freeHitPending: false, keeperId: "k" } as unknown as ScoringContext, umpire = { clearMistakesBp: 1400 };
    let seen = 0;
    for (let m = 0; m < 200; m += 1) for (let ball = 0; ball < 60; ball += 1) {
      const resolution = { legality: "LEGAL", stage: "DELIVERY", dismissal: ball % 2 ? { kind: "LBW" } : null } as unknown as DeliveryResolution;
      const a = drawT20Appeal({ seed: `full-toss-${m}`, matchId: `m-full-toss-${m}`, attemptOrdinal: ball, context, resolution, contact: "PAD", bowled: { length: "FULL_TOSS", moved: false, path: "STRAIGHT", movesFrom: "NOWHERE" } as unknown as AppealInput["bowled"], umpire });
      if (!a || a.evidence.kind !== "LBW") continue;
      expect(a.evidence.places.pitch).toBeNull(); expect(a.evidence.readings.pitching).toBe("FULL_TOSS"); seen += 1;
    }
    expect(seen).toBeGreaterThan(6000);
  });
});

describe("the rates", () => {
  /** What the trial's tuning run counted with the committed figures: repeats 500 to 549, 5,000 matches. Wickets are the V5 arm's. */
  const COUNTED = { LBW: { out: 2759, notOut: 4980, umpiresCall: 2421, wickets: 4009 }, CAUGHT_BEHIND: { out: 5918, notOut: 5583, umpiresCall: 0, wickets: 13105 } };
  const KINDS = ["LBW", "CAUGHT_BEHIND"] as const, t = T20_REVIEW_POLICY.tunable;
  it("wrong decisions cancel, kind by kind", () => {
    for (const { clearMistakesBp } of Object.values(UMPIRE_NUMBERS.umpires)) for (const kind of KINDS) {
      const n = COUNTED[kind], given = givenOutBp(kind, "NOT_OUT", clearMistakesBp) / 10000, missed = 1 - givenOutBp(kind, "OUT", clearMistakesBp) / 10000;
      // Umpire's calls the generator had out, by their share of its leg befores; the rest it had not out.
      const wereOut = kind === "LBW" ? (n.out * t.lbwOutClippingBp) / (10000 - t.lbwOutClippingBp) : 0, half = givenOutBp(kind, "UMPIRES_CALL", clearMistakesBp) / 10000;
      const added = n.notOut * given - n.out * missed + (n.umpiresCall - wereOut) * half - wereOut * (1 - half);
      expect(Math.abs(added) / n.wickets, `${kind} ${clearMistakesBp}`).toBeLessThan(0.01);
    }
  });
  it("adds up to each umpire's own number", () => {
    const appeals = KINDS.reduce((sum, k) => sum + COUNTED[k].out + COUNTED[k].notOut + COUNTED[k].umpiresCall, 0);
    for (const { clearMistakesBp } of Object.values(UMPIRE_NUMBERS.umpires)) {
      const mistakes = KINDS.reduce((sum, k) => sum + (COUNTED[k].notOut * givenOutBp(k, "NOT_OUT", clearMistakesBp) + COUNTED[k].out * (10000 - givenOutBp(k, "OUT", clearMistakesBp))) / 10000, 0);
      expect(Math.abs((mistakes / appeals) * 10000 - clearMistakesBp)).toBeLessThan(50);
    }
  });
});

describe("the ball as it goes in the book", () => {
  // The first ball of a match, with no run in it.
  const { context } = t20GeneratorRequest(t20ReviewMatchAsV5(playV6(startV6(0, 540), { until: (s) => s.core.phase === "READY" })) as never);
  const plain = { stage: "DELIVERY", legality: "LEGAL", batRuns: 0, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, completedRuns: 0, attemptedRuns: 0, boundary: "NONE", dismissal: null, endsAfter: { ...context.endsBefore },
    batContact: false, attemptedStroke: true, shotSector: null, trajectory: null, executedLength: "GOOD", fieldOutcome: "NONE", elapsedSeconds: 30 } as unknown as DeliveryResolution;
  const turned = (over: Partial<DeliveryResolution>, onField: "OUT" | "NOT_OUT", final: "OUT" | "NOT_OUT", kind: "LBW" | "CAUGHT_BEHIND" = "LBW") => scoreDelivery(context, decidedResolution({ ...plain, ...over } as DeliveryResolution, context, kind, onField, final));
  const swapped = { north: context.endsBefore.south, south: context.endsBefore.north }, extras = (e: object) => ({ wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, ...e });
  const ran = [
    ["a leg bye", { extras: extras({ legByes: 1 }), completedRuns: 1, attemptedRuns: 1, endsAfter: swapped }],
    ["a leg-bye four", { extras: extras({ legByes: 4 }), boundary: "FOUR", completedRuns: 0, attemptedRuns: 0 }],
    ["a bye", { extras: extras({ byes: 1 }), completedRuns: 1, attemptedRuns: 1, endsAfter: swapped }],
  ] as const;
  it.each(ran)("an overturned out counts the ball and nothing else: %s", (_name, over) => {
    for (const kind of ["LBW", "CAUGHT_BEHIND"] as const) {
      // Not given, the same ball keeps its runs.
      expect(runsOf(turned(over as never, "NOT_OUT", "NOT_OUT", kind))).toBeGreaterThan(0);
      const ball = turned(over as never, "OUT", "NOT_OUT", kind);
      expect([ball.legalBall, runsOf(ball), ball.dismissal, ball.boundary, ball.endsAfter]).toEqual([true, 0, null, "NONE", context.endsBefore]);
      // Given out in the end, it is the wicket and no run either, whether the umpire or the review said so.
      for (const onField of ["OUT", "NOT_OUT"] as const) {
        const wicket = turned(over as never, onField, "OUT", kind);
        expect([wicket.dismissal?.kind, wicket.dismissal?.playerId, runsOf(wicket)]).toEqual([kind === "LBW" ? "LBW" : "CAUGHT", context.strikerId, 0]);
      }
    }
  });
  it("a run out cannot follow the finger", () => {
    const end = context.strikerEnd, runOut = { fieldOutcome: "RUN_OUT", attemptedRuns: 1, completedRuns: 0, dismissal: { kind: "RUN_OUT", playerId: context.strikerId, fielderId: context.outfieldIds[0]!, wicketEnd: end }, endsAfter: { north: end === "NORTH" ? null : context.endsBefore.north, south: end === "SOUTH" ? null : context.endsBefore.south } };
    expect(turned(runOut as never, "OUT", "NOT_OUT")).toMatchObject({ dismissal: null, legalBall: true, endsAfter: context.endsBefore });
    expect(turned(runOut as never, "NOT_OUT", "NOT_OUT").dismissal?.kind).toBe("RUN_OUT");
  });
  it("leaves alone every ball that could not bring an appeal", () => {
    const c = { freeHitPending: false, keeperId: "k" }, ball = { legality: "LEGAL", stage: "DELIVERY", dismissal: null } as unknown as DeliveryResolution;
    expect(appealGroupOf(c, ball, "PAD")).toBe("PAD_NOT_OUT"); expect(appealGroupOf(c, ball, "MISS")).toBe("MISSED"); expect(appealGroupOf(c, ball, "GROUND")).toBeNull();
    expect(appealGroupOf({ ...c, freeHitPending: true }, ball, "PAD")).toBeNull();
    for (const over of [{ legality: "WIDE" }, { legality: "NO_BALL" }, { dismissal: { kind: "BOWLED" } }]) expect(appealGroupOf(c, { ...ball, ...over } as never, "MISS")).toBeNull();
    expect(appealGroupOf(c, { ...ball, dismissal: { kind: "CAUGHT", fielderId: "slip" } } as never, "EDGE")).toBeNull();
  });
});

describe("a match with umpires who can be wrong", () => {
  it("writes appeal, review and ball together, and the ball as decided", () => {
    const all = matches.flatMap(reviewsOf);
    expect(all.length).toBeGreaterThan(30);
    for (const m of matches) {
      expect(m.core.phase).toBe("COMPLETE");
      for (const { at, appeal, review, ball } of reviewsOf(m)) {
        expect(m.events.slice(at - 1, at + 3).map((e) => e.type)).toEqual(["APPEAL_DECIDED", "REVIEW_DECIDED", "DELIVERY_RECORDED", "BALL_RECORDED"]);
        expect(appeal.umpire).toBe(m.setup.umpires.ends[Math.floor(appeal.legalBallsBefore / 6) % 2]!.id);
        expect([ball.legality, ball.strikerId, ball.bowlerId, ball.deliveryIndex]).toEqual(["LEGAL", appeal.strikerId, appeal.bowlerId, appeal.attemptOrdinal]);
        if (review.final === "OUT") expect([ball.dismissal?.kind, runsOf(ball)]).toEqual([appeal.kind === "LBW" ? "LBW" : "CAUGHT", 0]);
        else expect(["LBW", "CAUGHT"]).not.toContain(ball.dismissal?.kind);
        if (review.onField === "OUT" && review.final === "NOT_OUT") expect([ball.dismissal, runsOf(ball)]).toEqual([null, 0]);
      }
    }
    for (const outcome of ["NOT_REVIEWED", "OVERTURNED", "STRUCK_DOWN"]) expect(all.some((r) => r.review.outcome === outcome), outcome).toBe(true);
    // Both ways round, and both kinds.
    for (const onField of ["OUT", "NOT_OUT"]) for (const kind of ["LBW", "CAUGHT_BEHIND"]) expect(all.some((r) => r.review.onField === onField && r.appeal.kind === kind), `${onField} ${kind}`).toBe(true);
  });
  it("gives each side two reviews an innings, and takes one only for a right decision", () => {
    // Sides that always ask run out, and are then no longer asked: the four events are one command's.
    const always: T20SessionV6[] = [];
    while (!always.some((m) => reviewsOf(m).some((r) => r.review.outcome === "NO_REVIEWS_LEFT"))) {
      if (always.length === 40) throw new Error("no side ran out");
      always.push(playV6(startV6(always.length, 545), { choose: () => true }));
    }
    for (const m of [...matches, ...always]) {
      const left = new Map<string, number>();
      for (const { at, appeal, review } of reviewsOf(m)) {
        const key = `${appeal.inningsIndex} ${appeal.reviewTeamId}`;
        expect(appeal.reviewsLeft).toBe(left.get(key) ?? 2);
        expect(review.outcome === "NO_REVIEWS_LEFT").toBe(appeal.reviewsLeft === 0);
        expect(new Set(m.events.slice(at - 1, at + 3).map((e) => e.commandId)).size).toBe(appeal.reviewsLeft === 0 ? 1 : 2);
        expect(review.reviewsLeft).toBe(appeal.reviewsLeft - Number(review.outcome === "STRUCK_DOWN"));
        left.set(key, review.reviewsLeft);
      }
    }
  });
  it("the same match replays exactly, from its commands and from its events", () => {
    const m = matches[0]!, again = playV6(startV6(0, 540));
    expect(canonicalJson(again.events)).toBe(canonicalJson(m.events));
    for (const s of matches) expect(hash(replayT20ReviewEvents(s.setup, s.events, t20ReviewEventChainManifest(s)).core)).toBe(hash(s.core));
    const opened = rehydrateT20ReviewSession(json(m), worldBytes, worldManifest);
    expect(canonicalJson(opened)).toBe(canonicalJson(m));
    expect(() => rehydrateT20ReviewSession({ ...json(m), revision: m.revision + 1 }, worldBytes, worldManifest)).toThrow("LC_T20_SAVE_REVISION");
  });
  it("closing at the prompt and reopening gives the same answer, and the save does not hold it", () => {
    let stops = 0;
    for (const index of [0, 7, 14]) {
      let s = playV6(startV6(index, 541), { until: waiting });
      while (s.core.phase !== "COMPLETE" && stops < 9) {
        const saved = JSON.stringify(s), last = s.events.at(-1)!, opened = rehydrateT20ReviewSession(JSON.parse(saved), worldBytes, worldManifest);
        expect(last.type).toBe("APPEAL_DECIDED"); expect(canonicalJson(last.payload)).toBe(canonicalJson(s.core.reviews.pending));
        // Everything written since the last ball, and the whole state: no place, reading, edge or final decision.
        const unsaid = JSON.stringify([last, s.core.reviews]);
        for (const word of ["evidence", "places", "readings", "edge", "final", "verdict", "traceHash", "outcome"]) expect(unsaid, word).not.toContain(`"${word}"`);
        for (const review of [true, false]) {
          const straight = executeT20ReviewCommand(s, reviewCommand(s, null, review)).session, after = executeT20ReviewCommand(opened, reviewCommand(opened, null, review)).session;
          expect(canonicalJson(after.events)).toBe(canonicalJson(straight.events));
        }
        s = playV6(executeT20ReviewCommand(s, reviewCommand(s)).session, { until: waiting }); stops += 1;
      }
    }
    expect(stops).toBeGreaterThanOrEqual(6);
  });
  it("only the side the decision went against may answer, and SYSTEM may only say no", () => {
    const s = playV6(startV6(7, 541), { until: waiting }), a = s.core.reviews.pending!, other = s.setup.teams.find((t) => t.teamId !== a.reviewTeamId)!.teamId, yes = reviewCommand(s, null, true);
    const say = (over: object) => () => executeT20ReviewCommand(s, { ...yes, ...over });
    expect(say({ actorId: "SYSTEM" })).toThrow("LC_T20_ACTOR_UNAUTHORISED");
    expect(say({ actorId: `USER:${other}` })).toThrow("LC_T20_ACTOR_UNAUTHORISED");
    expect(say({ actorId: `USER:${other}`, payload: { teamId: other, review: true } })).toThrow("LC_T20_WRONG_TEAM_OR_PHASE");
    expect(say({ expectedRevision: s.revision - 1 })).toThrow("LC_T20_STALE_REVISION");
    expect(say({ actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } })).toThrow("LC_T20_REVIEW_PENDING");
    const no = executeT20ReviewCommand(s, { ...yes, actorId: "SYSTEM", payload: { teamId: a.reviewTeamId, review: false } }).session;
    expect(reviewsOf(no).at(-1)!.review).toMatchObject({ outcome: "NOT_REVIEWED", final: a.onField, reviewsLeft: a.reviewsLeft });
    expect(() => executeT20ReviewCommand(no, { ...yes, commandId: "again", expectedRevision: no.revision })).toThrow("LC_T20_NO_REVIEW_PENDING");
    // Asking twice with the same command is asking once.
    const once = executeT20ReviewCommand(s, yes).session;
    expect(executeT20ReviewCommand(once, yes).session).toBe(once);
  });
  it("an over stops at an appeal and the next ADVANCE finishes it", () => {
    let s = startV6(14, 542);
    for (;;) {
      s = playV6(s, { until: waiting, scope: "OVER" });
      if (s.core.phase === "COMPLETE") throw new Error("no appeal in the middle of an over");
      const balls = s.core.reviews.pending!.legalBallsBefore;
      s = executeT20ReviewCommand(s, reviewCommand(s)).session;
      const i = s.core.innings[s.core.activeInningsIndex]!.innings;
      if (s.core.phase !== "READY" || i.legalBalls % 6 === 0) continue;
      expect(i.legalBalls).toBe(balls + 1);
      const on = playV6(s, { until: (x) => x.core.phase !== "READY" || waiting(x), scope: "OVER" }).core.innings[s.core.activeInningsIndex]!.innings.legalBalls;
      expect(on).toBeGreaterThan(balls + 1); expect(on).toBeLessThanOrEqual(Math.floor(balls / 6) * 6 + 6);
      return;
    }
  });
  it("the umpires cannot be swapped, and an older engine refuses the match", () => {
    const request = requestV6(0, 540), { ends, upstairs, ...versions } = request.umpires;
    expect(() => validateT20ReviewMatchSetup({ ...request, umpires: { ...versions, ends: [ends[1], ends[0]], upstairs } }, worldBytes, worldManifest)).toThrow("LC_T20_UMPIRES_ARE_NOT_THIS_MATCHS");
    expect(() => validateT20ReviewMatchSetup({ ...request, umpires: matchUmpiresFor("another-match") }, worldBytes, worldManifest)).toThrow("LC_T20_UMPIRES_ARE_NOT_THIS_MATCHS");
    const s = startV6(0, 540);
    expect(() => createT20Session(s.setup as never)).toThrow(); expect(() => createT20ReviewSession(json(s.setup))).toThrow("LC_T20_INVALID_FROZEN_SETUP");
    expect(() => rehydrateT20Session(json(matches[0]!) as never, worldBytes, worldManifest)).toThrow();
    const v5 = startV5(0, 540), answer = { commandId: "a", expectedRevision: 0, actorId: "SYSTEM", kind: "REVIEW_DECISION", payload: { teamId: v5.setup.teams[0].teamId, review: false } };
    expect(() => executeT20Command(v5, answer)).toThrow();
  });
  it("a chain that breaks the rules is refused, whichever rule", () => {
    const s = matches.find((m) => reviewsOf(m).some((r) => r.review.outcome === "OVERTURNED" && r.review.onField === "OUT"))!, { at, ball } = reviewsOf(s).find((r) => r.review.outcome === "OVERTURNED" && r.review.onField === "OUT")!;
    /** The same events up to `index`, with that one's payload changed and its own hash made right again. */
    const changed = (index: number, over: object, type?: string): T20MatchEvent[] => {
      const e = s.events[index]!, payload = { ...(e.payload as object), ...over }, kind = type ?? e.type;
      return [...s.events.slice(0, index), { ...e, type: kind, payload, eventHash: hash([e.version, e.sequence, e.commandId, kind, payload, e.previousHash, e.stateHash]) } as T20MatchEvent];
    };
    const refuses = (events: T20MatchEvent[], why: string) => expect(() => replayT20ReviewEvents(s.setup, events)).toThrow(why);
    const appeal = s.events[at - 1]!.payload as unknown as T20AppealEvent;
    refuses(changed(at - 1, { umpire: s.setup.umpires.upstairs.id }), "LC_T20_APPEAL_MISMATCH");
    refuses(changed(at - 1, { reviewsLeft: appeal.reviewsLeft === 2 ? 1 : 2 }), "LC_T20_APPEAL_MISMATCH");
    refuses(changed(at - 1, { reviewTeamId: s.setup.teams.find((t) => t.teamId !== appeal.reviewTeamId)!.teamId }), "LC_T20_APPEAL_MISMATCH");
    refuses(changed(at, { attemptOrdinal: appeal.attemptOrdinal + 1 }), "LC_T20_REVIEW_MISMATCH");
    refuses(changed(at + 1, { event: { ...ball, extras: { ...ball.extras, legByes: 1 } } }), "LC_T20_DELIVERY_IS_NOT_THE_DECISION");
    // The review left out, and an appeal straight after another.
    const { payload } = s.events[at + 1]!;
    refuses(changed(at, payload as object, "DELIVERY_RECORDED"), "LC_T20_REVIEW_ORDER");
    refuses(changed(at, appeal, "APPEAL_DECIDED"), "LC_T20_REVIEW_ORDER");
  });
});

describe("nobody is favoured and nobody is told", () => {
  it("swapping the player's label and the computer's gives the same decisions", () => {
    for (const index of [0, 21]) {
      const [a, b] = startV6(index, 543).setup.teams.map((t) => playV6(startV6(index, 543), { user: t.teamId })) as [T20SessionV6, T20SessionV6];
      expect(a.commands.some((c) => c.actorId.startsWith("USER:"))).toBe(true);
      expect(a.commands.map((c) => c.actorId)).not.toEqual(b.commands.map((c) => c.actorId));
      expect(story(a)).toBe(story(b));
    }
  });
  it("the captain's choice does not change with the hidden answer", () => {
    // The answer comes from the seed, the match's name and the ball, and nothing else holds it. So the note is made from a match
    // that breaks if anything but the umpires is read from its set-up, whatever answer is put in it, and must be the same.
    const evidence = (["OUT", "NOT_OUT", "UMPIRES_CALL"] as const).map((v) => ({ verdict: v, places: placeBall(v, "GOOD", { path: "IN", movesFrom: "PITCH" }, (draw) => draw.length * 977) }));
    let asked = 0;
    for (const index of [0, 7, 14, 21]) for (let s = playV6(startV6(index, 541), { until: waiting }); waiting(s); s = playV6(executeT20ReviewCommand(s, reviewCommand(s)).session, { until: waiting })) {
      const note = t20ReviewNoteFor(s)!, choice = captainReviews(note);
      for (const answer of evidence) {
        const setup = new Proxy({ ...s.setup, answer }, { get: (target, key) => { if (key !== "umpires") throw new Error(`the note read ${String(key)}`); return target.umpires; } });
        const again = t20ReviewNoteFor({ ...s, setup, answer, core: { ...s.core, answer } } as never)!;
        expect(canonicalJson(again)).toBe(canonicalJson(note)); expect(captainReviews(again)).toBe(choice);
      }
      // And the note names nobody.
      for (const name of [s.setup.seed, s.setup.matchId, ...s.setup.teams.flatMap((t) => [t.teamId, ...t.playerIds])]) expect(canonicalJson(note)).not.toContain(`"${name}"`);
      asked += 1;
    }
    expect(asked).toBeGreaterThan(8);
  });
  it("the tactical captain is not shown an appeal", () => {
    const seen = t20ReviewMatchAsV5(matches[0]!);
    expect(seen.setup.setupVersion).toBe("LC_T20_SETUP_V5"); expect(JSON.stringify(seen.events)).not.toContain("REVIEW_DECIDED"); expect(JSON.stringify(seen.events)).not.toContain("APPEAL_DECIDED");
  });
  it("the page is told of an unreviewed decision only when it was wrong", () => {
    let kept = 0, told = 0;
    for (const m of matches) {
      const seen = t20AppealsSeen(m), all = reviewsOf(m);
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
      const first = inspectT20ReviewDelivery(m, sequence);
      expect([first.ball.status, first.umpire]).toEqual(["VERIFIED", null]); plain += 1;
    }
    const all = matches.flatMap((m) => { const seen = t20AppealsSeen(m); return reviewsOf(m).map(({ at, review }, i) => ({ m, at, review, secret: seen[i]!.review.evidence === null })); }).sort((a, b) => a.at - b.at);
    const kinds = new Map<string, (typeof all)[number]>();
    for (const r of all) { const kind = r.secret ? "secret" : `${r.review.outcome} ${r.review.final}`; if (!kinds.has(kind)) kinds.set(kind, r); }
    // The two earliest mistakes a review put right, played again to that ball with nobody reviewing: the mistake stands and changes the ball.
    const stood = all.filter((r) => r.review.outcome === "OVERTURNED").slice(0, 2).map((r) => {
      const i = matches.indexOf(r.m), m = playV6(startV6(i * 7, 540 + (i % 5)), { choose: () => false, until: (s) => s.events.length > r.at + 1 }), { review } = reviewsOf(m).find((x) => x.at === r.at)!;
      expect([review.outcome, review.onField, review.final]).toEqual(["NOT_REVIEWED", r.review.onField, r.review.onField]);
      return { m, at: r.at, review, secret: false };
    });
    expect(stood).toHaveLength(2);
    for (const { m, at, review, secret } of [...kinds.values(), ...stood]) {
      const { ball, umpire } = inspectT20ReviewDelivery(m, at + 2);
      if (secret) { expect([ball.status, umpire]).toEqual(["UNAVAILABLE", null]); hidden += 1; continue; }
      expect(ball.status).toBe("VERIFIED"); expect(umpire).toMatchObject({ onField: review.onField, final: review.final, outcome: review.outcome });
      if (umpire!.changedTheBall) { changed += 1; expect(ball.status === "VERIFIED" && ball.realisedOutcome).toBe(review.final === "OUT" ? "WICKET" : "DOT"); }
      else if (review.outcome !== "NOT_REVIEWED" && review.outcome !== "NO_REVIEWS_LEFT") same += 1;
    }
    expect(changed).toBeGreaterThanOrEqual(2); expect(same).toBeGreaterThan(0); expect(plain).toBeGreaterThanOrEqual(4); expect(hidden).toBeGreaterThan(0);
  });
  it("lists every figure the engine uses in the policy its manifest names", () => {
    expect(matches[0]!.executionManifest.reviewPolicyHash).toBe(hash(T20_REVIEW_POLICY));
  });
});
