import { describe, expect, it } from "vitest";
import { canonicalJson, emptyODIDirectiveJournal } from "@lcxxvi/contracts";
import { verdictOf } from "@lcxxvi/contracts/t20-review";
import type { ODIReviewEvent } from "@lcxxvi/contracts/odi-review";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { createMatchAnalyticsAccumulator } from "@lcxxvi/projections";
import type { ODISession } from "@lcxxvi/simulation";
import { rehydrateODIReviewSession, type ODISessionV3 } from "@lcxxvi/simulation/odi-review";
import { advanceWithCaptains, captainSeats, proposeCaptainCommand, type AdvancePort, type EngineCommand } from "../../apps/web/src/match/advance-with-captains.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { createDiagnostic } from "../../apps/web/src/match/diagnostic-export.js";
import { ODI_ARCHIVE_PINS, ODI_GAMEPLAY_ARCHIVE_PINS, ODI_MOMENT_ARCHIVE_PINS, ODI_REVIEW_ARCHIVE_PINS, odiArchivePinsFor, RequestSchema, UI_VERSION, type Request, type View } from "../../apps/web/src/match/protocol.js";
import { isReviewMatch, playedMatch, waitingAppeal } from "../../apps/web/src/match/review-match.js";
import { ODI_REVIEW_ENGINE } from "../../apps/web/src/match/review-runtime.js";
import { superOverEligible } from "../../apps/web/src/match/super-over-runtime.js";
import { RETAINED_SUPPORTED_ENGINES } from "../../apps/web/src/offline-update.js";
import { playV3, startV3, worldBytes, worldManifest } from "../../scripts/step13/umpires/odi-review-game.js";

/** ADR 053: starting, showing, saving and exporting a one-day match whose umpires can be wrong. The engine is in odi-review-engine.test.ts. */
const AT = "2026-12-29T00:00:00.000Z", V20 = "LC_ARCHIVE_V20_ODI_REVIEWS", SLOW = 120_000;
const OLDER = [ODI_ARCHIVE_PINS, ...ODI_GAMEPLAY_ARCHIVE_PINS, ...ODI_MOMENT_ARCHIVE_PINS], PINS = [...OLDER, ...ODI_REVIEW_ARCHIVE_PINS];
const make = (token = "reviews", reviews: (() => typeof ODI_REVIEW_ENGINE | null) | null = () => ODI_REVIEW_ENGINE) =>
  createODIMatchController(worldBytes, worldManifest, () => "reviews-page", () => ({ gameId: `game-${token}`, matchId: `match-${token}` }), reviews ? { reviews, startWithReviews: true } : {});
type Controller = ReturnType<typeof make>;
function start(ctl: Controller, more: Partial<Extract<Request, { type: "START" }>> = {}) {
  const boot = { version: UI_VERSION, requestId: "ui-1", expectedRevision: 0 } as const, catalog = ctl.handle({ ...boot, type: "BOOT" }).catalog!;
  return ctl.handle({ ...boot, requestId: "ui-2", type: "START", format: "ODI", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model: "calibrated-odi-01", ...more });
}
const live = (ctl: Controller) => ctl.peek() as unknown as ODISessionV3;
const viewOf = (ctl: Controller): View => ctl.currentResponse("ui-9").view!;
const opened = (s: ODISessionV3) => { const ctl = make(); ctl.restore(s); return ctl; };
const summary = (s: ODISessionV3): SaveSummary => ({
  saveId: "auto:reviews", kind: "AUTO", title: "Reviews", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});
const archive = (s: ODISessionV3, pins = odiArchivePinsFor(s.setup.versions, s.setup.setupVersion)) => createPortableArchive(s as unknown as ODISession, summary(s), pins, AT, null, null, null, null, emptyODIDirectiveJournal());
/** A match played to its end once, where every second appeal is reviewed, and the same one stopped where it first waits. */
let whole: ODISessionV3 | null = null;
const wholeMatch = () => (whole ??= playV3(startV3(0, 520, "match-odi-page-1"), { choose: (s) => s.commands.filter((c) => c.kind === "REVIEW_DECISION").length % 2 === 1 }));
const waiting = () => playV3(startV3(0, 520, "match-odi-page-1"), { until: (s) => s.core.reviews.pending !== null });
const reviewsOf = (s: ODISessionV3) => s.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => ({ sequence: e.sequence, ...(e.payload as unknown as ODIReviewEvent) }));

describe("a new quick match or exhibition", () => {
  it("is played by the new engine once the worker has it", () => {
    const ctl = make();
    expect(start(ctl).error).toBeNull();
    const s = live(ctl), v = viewOf(ctl);
    expect([s.setup.setupVersion, s.executionManifest.engine]).toEqual(["LC_ODI_SETUP_V4", "LC_ODI_MATCH_V3"]);
    expect(v.reviews).toMatchObject({ pending: null, seen: [], left: Object.fromEntries(s.setup.teams.map((t) => [t.teamId, 2])) });
    expect(Object.keys(v.reviews!.umpires.ends[0])).toEqual(["id", "form"]);
    expect(JSON.stringify(v)).not.toContain("clearMistakesBp");
    expect(RETAINED_SUPPORTED_ENGINES).toContain("LC_ODI_MATCH_V3");
    expect(isReviewMatch(s)).toBe(true);
  });
  it("covers the guided first match, and nothing the older engine did not", () => {
    const guided = make("guided"); start(guided, { guided: true });
    expect(live(guided).setup).toMatchObject({ setupVersion: "LC_ODI_SETUP_V4", moment: { exempt: "GUIDED_FIRST_MATCH" } });
    const scenario = make("scenario"); start(scenario, { scenario: true });
    expect(live(scenario).executionManifest.engine).toBe("LC_ODI_MATCH_V1");
    expect(viewOf(scenario)).not.toHaveProperty("reviews");
    // The engine alone starts nothing new: it is there to open a saved match.
    const plain = createODIMatchController(worldBytes, worldManifest, () => "x", () => ({ gameId: "game-p", matchId: "match-p" }), { reviews: () => ODI_REVIEW_ENGINE }); start(plain);
    expect(live(plain).setup.setupVersion).toBe("LC_ODI_SETUP_V3");
    plain.restore(waiting());
    expect(viewOf(plain).reviews!.pending).not.toBeNull();
  });
  it("says so when its engine has not loaded, and starts nothing", () => {
    const ctl = make("none", () => null);
    expect(start(ctl).error).toContain("has not loaded");
    expect(ctl.peek()).toBeNull();
  });
});

describe("what the page is given", () => {
  it("while the match waits: what the ground can see, and no other control", () => {
    const s = waiting(), ctl = opened(s), v = viewOf(ctl), appeal = s.core.reviews.pending!;
    expect(v.reviews!.pending).toEqual(appeal);
    expect(v.advanceReason).toBe("Answer the review first");
    expect(v.nextDecision).toContain("review or accept");
    expect(JSON.stringify(v)).not.toMatch(/"evidence"|"places"|"readings"/);
    const reject = ctl.handle({ version: UI_VERSION, requestId: "ui-50", type: "COMMAND", origin: "HUMAN", expectedRevision: s.revision,
      command: { kind: "ADVANCE", payload: { scope: "DELIVERY" }, commandId: "ui-50", expectedRevision: s.revision, actorId: "SYSTEM" } });
    expect(reject.error).toBeTruthy();
    expect(live(ctl).revision).toBe(s.revision);
  }, SLOW);
  it("after the match: evidence only for a review or a clear mistake", () => {
    const s = wholeMatch(), v = viewOf(opened(s)), all = reviewsOf(s), hidden = all.filter((r) => r.outcome === "NOT_REVIEWED" || r.outcome === "NO_REVIEWS_LEFT").filter((r) => [r.onField, "UMPIRES_CALL"].includes(verdictOf(r.evidence)));
    expect(hidden.length).toBeGreaterThan(0);
    expect(v.reviews!.seen.map((x) => x.sequence)).toEqual(all.map((r) => r.sequence));
    for (const x of v.reviews!.seen) expect(x.review.evidence === null).toBe(hidden.some((r) => r.sequence === x.sequence));
    // Every ball the page can show is there, and the entries between them are not balls.
    expect(v.commentary.length).toBeGreaterThan(200);
    expect(v.eventCount).toBe(s.events.length);
  }, SLOW);
  it("the same score, analytics and commentary as the match its balls make", () => {
    const s = wholeMatch(), v = viewOf(opened(s)), played = playedMatch(s, ODI_REVIEW_ENGINE) as unknown as ODISession, acc = createMatchAnalyticsAccumulator(2);
    for (const e of s.events) acc.append(e as unknown as ODISession["events"][number]);
    expect(canonicalJson(acc.snapshot(v.scorecard!))).toBe(canonicalJson(v.analytics));
    expect(playedMatch(s, ODI_REVIEW_ENGINE)).toBe(played);
    expect(v.fieldPresentation!.recentHighlights.length).toBeGreaterThan(0);
    expect(v.scorecard!.innings.map((i) => i!.runs)).toEqual(s.core.innings.map((i) => i!.innings.runs));
  }, SLOW);
  it("a diagnostic holds back the same evidence", async () => {
    const s = wholeMatch(), seen = ODI_REVIEW_ENGINE.seen(s), made = JSON.parse(new TextDecoder().decode((await createDiagnostic(s as unknown as ODISession, null, false, seen)).bytes)) as { events: { type: string; payload: { evidence: unknown } }[] };
    expect(made.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => e.payload.evidence === null)).toEqual(seen.map((x) => x.review.evidence === null));
  }, SLOW);
});

/** The worker's loop on a match in memory, as the worker runs it. */
async function advance(from: ODISessionV3, computer: string | null, scope: "DELIVERY" | "OVER", several: boolean) {
  const ctl = opened(from), sent: EngineCommand[] = [];
  const port: AdvancePort = {
    session: () => ctl.peek()! as ODISession,
    review(s) {
      return waitingAppeal(s) ? ODI_REVIEW_ENGINE.answer(s as never, computer, several) ?? "ASK" : null;
    },
    propose: (s, seat) => proposeCaptainCommand(playedMatch(s, ODI_REVIEW_ENGINE), seat, {}, { version: "LC_DELEGATION_JOURNAL_V1", changes: [] }),
    async commit(origin, unplaced) {
      const revision = ctl.peek()!.revision, commandId = `ui-${1000 + revision}`, command = { ...unplaced, commandId, expectedRevision: revision } as EngineCommand;
      const request = RequestSchema.parse({ version: UI_VERSION, type: "COMMAND", origin, requestId: commandId, expectedRevision: revision, command }), r = ctl.handle(request);
      if (r.error) return { error: r.error, blocked: false, refused: true };
      sent.push(command);
      return { error: null, blocked: Boolean(r.view!.phase === "READY" && r.view!.advanceReason) };
    },
    stopRequested: () => false,
  };
  const seats = captainSeats(playedMatch(from, ODI_REVIEW_ENGINE) as unknown as ODISession, computer, { version: "LC_DELEGATION_JOURNAL_V1", changes: [] });
  const report = await advanceWithCaptains(port, scope, seats, false);
  return { report, sent, s: live(ctl), answers: sent.filter((c) => c.kind === "REVIEW_DECISION") };
}
/** The match just before the ball of the first appeal that `fits`, and that appeal. */
function before(fits: (s: ODISessionV3) => boolean) {
  for (let i = 0; i < 12; i += 1) {
    let last = startV3(i, 520, `match-odi-page-${i}`), found = false;
    const end = playV3(last, { until: (s) => { if (s.core.reviews.pending) { found = fits(s); return found; } last = s; return false; } });
    if (found) return { from: last, appeal: end.core.reviews.pending! };
  }
  throw new Error("none found");
}

describe("moving the match on", () => {
  it("the computer's side answers in the same request, and the ball is bowled", async () => {
    const { from, appeal } = before(() => true), r = await advance(from, appeal.reviewTeamId, "DELIVERY", false);
    expect(r.report).toMatchObject({ stop: "BALL", balls: 1, captainRefusals: [] });
    expect(r.answers).toMatchObject([{ actorId: `AI:${appeal.reviewTeamId}` }]);
    expect(r.report.consultedBeforeBall).toHaveLength(1);
    expect(r.s.core.reviews.pending).toBeNull();
  }, SLOW);
  it("the player's side is asked, with and without a computer opponent", async () => {
    const { from, appeal } = before(() => true), other = from.setup.teams.find((t) => t.teamId !== appeal.reviewTeamId)!.teamId;
    for (const computer of [other, null]) for (const scope of ["DELIVERY", "OVER"] as const) {
      const r = await advance(from, computer, scope, false);
      expect(r.report).toMatchObject({ stop: "DECISION", balls: 0, consultedBeforeBall: [], settledRevision: r.s.revision });
      expect(r.answers).toEqual([]);
      expect(r.s.core.reviews.pending).toEqual(appeal);
      // Asked again, for example after the page was reopened, it still waits.
      expect((await advance(r.s, computer, "OVER", false)).report).toMatchObject({ stop: "DECISION", commands: 0 });
    }
  }, SLOW);
  it("several overs at once: a side that is not sure is not asked, and a side that is sure is (decision 377)", async () => {
    for (const feeling of ["UNSURE", "SURE"] as const) {
      const { from, appeal } = before((s) => s.core.reviews.pending!.feeling === feeling), other = from.setup.teams.find((t) => t.teamId !== appeal.reviewTeamId)!.teamId;
      for (const computer of [other, null]) {
        const r = await advance(from, computer, "OVER", true);
        if (feeling === "SURE") expect([r.report.stop, r.answers]).toEqual(["DECISION", []]);
        else {
          expect(r.answers[0]).toMatchObject({ actorId: "SYSTEM", payload: { teamId: appeal.reviewTeamId, review: false } });
          expect(r.report.stop === "OVER" || r.report.stop === "DECISION" || r.report.stop === "INNINGS").toBe(true);
          if (r.report.stop === "OVER") expect(r.s.core.innings[r.s.core.activeInningsIndex]!.innings.legalBalls % 6).toBe(0);
        }
      }
    }
  }, SLOW);
  it("the program can say no and nothing else, and nobody answers for the other side", () => {
    const s = waiting(), team = s.core.reviews.pending!.reviewTeamId, other = s.setup.teams.find((t) => t.teamId !== team)!.teamId;
    const send = (origin: "AI" | "HUMAN", actorId: string, teamId: string, review: boolean) => opened(s).handle({ version: UI_VERSION, requestId: "ui-70", type: "COMMAND", origin, expectedRevision: s.revision,
      command: { kind: "REVIEW_DECISION", payload: { teamId, review }, commandId: "ui-70", expectedRevision: s.revision, actorId } }).error;
    expect(send("HUMAN", "SYSTEM", team, true)).toBeTruthy();
    expect(send("AI", "SYSTEM", team, false)).toBeTruthy();
    expect(send("HUMAN", `AI:${team}`, team, true)).toBeTruthy();
    expect(send("HUMAN", `USER:${other}`, other, true)).toBeTruthy();
    expect(send("HUMAN", "SYSTEM", team, false)).toBeNull();
    expect(send("HUMAN", `USER:${team}`, team, true)).toBeNull();
  }, SLOW);
});

describe("LC_ARCHIVE_V20_ODI_REVIEWS on the page", () => {
  it("holds a match at the start, while it waits and at the end, and it reopens from it", async () => {
    for (const s of [playV3(startV3(0, 520, "match-odi-page-1"), { until: (x) => x.revision > 8 }), waiting(), wholeMatch()]) {
      const read = await readPortableArchive(await archive(s), PINS);
      expect(read.manifest).toMatchObject({ archiveVersion: V20, pins: { engine: "LC_ODI_MATCH_V3" } });
      expect(canonicalJson(rehydrateODIReviewSession(read.session, worldBytes, worldManifest))).toBe(canonicalJson(s));
      expect(viewOf(opened(read.session as unknown as ODISessionV3)).reviews).toEqual(viewOf(opened(s)).reviews);
    }
  }, SLOW);
  it("an older build refuses it, and its label, engine and set-up must agree", async () => {
    const s = waiting();
    await expect(readPortableArchive(await archive(s), OLDER)).rejects.toThrow();
    await expect(archive(s, odiArchivePinsFor(s.setup.versions, "LC_ODI_SETUP_V3")).then((b) => readPortableArchive(b, PINS))).rejects.toThrow();
  }, SLOW);
  it("a changed answer is refused when the match is opened", async () => {
    const s = structuredClone(wholeMatch()) as unknown as { events: { type: string; payload: { reviewsLeft: number } }[] };
    s.events.find((e) => e.type === "REVIEW_DECIDED")!.payload.reviewsLeft = 0;
    expect(() => opened(s as unknown as ODISessionV3)).toThrow();
  }, SLOW);
  it("the finished match can be checked", () => {
    const ctl = opened(wholeMatch()), r = ctl.handle({ version: UI_VERSION, requestId: "ui-80", type: "VERIFY", expectedRevision: live(ctl).revision });
    expect(r.error).toBeNull();
    expect(r.verification).toMatchObject({ replay: true, resimulation: true, eventCount: wholeMatch().events.length });
  }, SLOW);
  it("a tie may go to a super over", () => {
    const s = wholeMatch(), tied = { ...playedMatch(s, ODI_REVIEW_ENGINE), core: { ...s.core, result: { ...s.core.result!, kind: "TIE" } } };
    expect(superOverEligible(tied, false)).toBe(true);
  }, SLOW);
});
