/**
 * Layer 4 of ADR 054: the player's own match of a world state V27 career on the match worker's controller. It is played, saved,
 * exported while it waits for a review, finished, added to its career, and read back by every page that reads career matches.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, emptyDirectiveJournalV5 } from "@lcxxvi/contracts";
import { verdictOf, type T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { readPortableArchive } from "@lcxxvi/persistence";
import type { T20Session } from "@lcxxvi/simulation";
import type { RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { advanceWithCaptains, captainSeats, proposeCaptainCommand, type AdvancePort, type EngineCommand } from "../../apps/web/src/match/advance-with-captains.js";
import { buildMatchReport } from "@lcxxvi/projections/report";
import { shortenedText, tierResultText } from "../../apps/web/src/tiered/tiered-views.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { newMatchJournal, newMatchPlace } from "../../apps/web/src/match/directive-runtime.js";
import { regenerateManagedResult } from "../../apps/web/src/match/managed-result.js";
import { RequestSchema, UI_VERSION, type Request, type View } from "../../apps/web/src/match/protocol.js";
import { isReviewMatch, isRosterReviewMatch, playedMatch, waitingAppeal } from "../../apps/web/src/match/review-match.js";
import { REVIEW_ENGINE } from "../../apps/web/src/match/review-runtime.js";
import { ROSTER_REVIEW_ENGINE } from "../../apps/web/src/match/roster-review-runtime.js";
import { nextLaunch, playLaunch, runtimeOn, startLaunch, v22Of, v27CareerFile, type LaunchV8 } from "../helpers/tiered-v27-career.js";

const SLOW = 300_000, none = () => undefined;
const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")) as unknown;
const make = (engine: typeof ROSTER_REVIEW_ENGINE | null = ROSTER_REVIEW_ENGINE) =>
  createMatchController(worldBytes, manifest, () => "never-used", undefined, { reviews: () => REVIEW_ENGINE, rosterReviews: () => engine });
type Controller = ReturnType<typeof make>;
const live = (c: Controller) => c.peek() as unknown as RosterT20SessionV4;
const viewOf = (c: Controller): View => { const r = c.currentResponse("ui-9"); if (r.error) throw new Error(r.error); return r.view!; };
const opened = (s: RosterT20SessionV4) => { const c = make(); c.restore(s, launch.rosterPack); return c; };
const start = (c: Controller) => {
  const base = { version: UI_VERSION, expectedRevision: 0 } as const;
  c.handle({ ...base, requestId: "ui-1", type: "BOOT", careerFixture: launch });
  return c.handle({ ...base, requestId: "ui-2", type: "START", format: "T20", selections: launch.selections, groundId: launch.groundId, careerFixture: launch, rosterPack: launch.rosterPack } as unknown as Request);
};

let file: Uint8Array, launch: LaunchV8, mine: string, whole: RosterT20SessionV4, waiting: RosterT20SessionV4;
beforeAll(async () => {
  // The first career whose own match asks the player when they are sure and when they are not, and asks the other club. The seed is
  // looked for, not written down: a change to how V27 careers are played may move it.
  for (let n = 14; n < 60; n += 1) {
    file = await v27CareerFile({ seed: `lcxxvi-v27-play-${n}` });
    const { runtime } = runtimeOn(), view = await runtime.importCareer(file, none), prepared = await runtime.prepareMatch(view.userMatch!.suggested);
    if (!("launch" in prepared)) continue;
    launch = await nextLaunch(runtime, view.userMatch!.suggested);
    mine = launch.managedTeamId!;
    const asked: string[] = [];
    playLaunch(startLaunch(launch), { user: mine, until: (s) => { const a = s.core.reviews.pending; if (a) asked.push(a.reviewTeamId === mine ? a.feeling : "THEIRS"); return false; } });
    if (["SURE", "UNSURE", "THEIRS"].every((x) => asked.includes(x))) break;
    launch = null as never;
  }
  waiting = playLaunch(startLaunch(launch), { user: mine, until: (s) => s.core.reviews.pending?.reviewTeamId === mine });
  let n = 0;
  whole = playLaunch(startLaunch(launch), { user: mine, choose: () => (n += 1) % 2 === 1 });
}, SLOW);
const decided = (s: RosterT20SessionV4) => s.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => ({ sequence: e.sequence, ...(e.payload as unknown as T20ReviewEvent) }));

describe("a V27 career's own match on the match screen", () => {
  it("starts from launch V8 with its umpires, its career's moment and captain V9", () => {
    const c = make(), r = start(c);
    expect(r.error).toBeNull();
    const s = live(c), v = r.view!;
    expect([s.setup.setupVersion, s.executionManifest.engine, s.setup.versions.model]).toEqual(["LC_T20_ROSTER_SETUP_V4", "LC_T20_MATCH_ROSTER_V4", "calibrated-t20-06"]);
    expect(s.setup.moment).toEqual(launch.moment);
    expect([isReviewMatch(s), isRosterReviewMatch(s), isRosterReviewMatch({ setup: { setupVersion: "LC_T20_SETUP_V6" } })]).toEqual([true, true, false]);
    expect(v.reviews).toMatchObject({ pending: null, seen: [], left: Object.fromEntries(s.setup.teams.map((t) => [t.teamId, 2])) });
    expect(v.moment).toBeNull();
    expect(JSON.stringify(v)).not.toContain("clearMistakesBp");
    // The page's word for the match, and the journal that names its captain.
    expect(newMatchPlace({ careerFixture: launch })).toBe("CAREER");
    expect(newMatchJournal("T20", v.modelId!, "CAREER")).toEqual(emptyDirectiveJournalV5());
    expect(newMatchJournal("T20", "calibrated-t20-03", "CAREER")).toMatchObject({ version: "LC_DIRECTIVE_JOURNAL_V4", playerOrders: false });
  }, SLOW);

  it("says so when its engine has not loaded, and starts nothing", () => {
    const c = make(null);
    expect(start(c).error).toContain("has not loaded");
    expect(c.peek()).toBeNull();
  }, SLOW);

  it("waits for the player's answer, showing only what the ground can see", () => {
    const c = opened(waiting), v = viewOf(c);
    expect(v.reviews!.pending).toEqual(waiting.core.reviews.pending);
    expect(v.advanceReason).toBe("Answer the review first");
    expect(JSON.stringify(v)).not.toMatch(/"evidence"|"places"|"readings"/);
  }, SLOW);

  it("the computer answers for the other club, and the player is asked for their own", async () => {
    const other = launch.selections.find((x) => x.teamId !== mine)!.teamId;
    const before = (team: string, feeling?: string) => {
      let last = startLaunch(launch);
      const end = playLaunch(last, { user: mine, until: (s) => { const a = s.core.reviews.pending; if (a && a.reviewTeamId === team && (!feeling || a.feeling === feeling)) return true; if (!a) last = s; return false; } });
      return end.core.reviews.pending ? { from: last, appeal: end.core.reviews.pending } : null;
    };
    const advance = async (from: RosterT20SessionV4, several: boolean) => {
      const c = opened(from), sent: EngineCommand[] = [];
      const port: AdvancePort = {
        session: () => c.peek()! as T20Session,
        review: (s) => (waitingAppeal(s) ? ROSTER_REVIEW_ENGINE.answer(s as never, other, several) ?? "ASK" : null),
        propose: (s, seat) => proposeCaptainCommand(playedMatch(s, ROSTER_REVIEW_ENGINE), seat, {}, { version: "LC_DELEGATION_JOURNAL_V1", changes: [] }),
        async commit(origin, unplaced) {
          const revision = c.peek()!.revision, commandId = `ui-${9000 + revision}`, command = { ...unplaced, commandId, expectedRevision: revision } as EngineCommand;
          const r = c.handle(RequestSchema.parse({ version: UI_VERSION, type: "COMMAND", origin, requestId: commandId, expectedRevision: revision, command }));
          if (r.error) return { error: r.error, blocked: false, refused: true };
          sent.push(command);
          return { error: null, blocked: Boolean(r.view!.phase === "READY" && r.view!.advanceReason) };
        },
        stopRequested: () => false,
      };
      const seats = captainSeats(playedMatch(from, ROSTER_REVIEW_ENGINE as never) as unknown as T20Session, other, { version: "LC_DELEGATION_JOURNAL_V1", changes: [] });
      const report = await advanceWithCaptains(port, "DELIVERY", seats, false);
      return { report, answers: sent.filter((x) => x.kind === "REVIEW_DECISION"), s: live(c) };
    };
    const theirs = before(other)!, a = await advance(theirs.from, false);
    expect(a.report).toMatchObject({ stop: "BALL", balls: 1 });
    expect(a.answers).toMatchObject([{ actorId: `AI:${other}` }]);
    const ours = before(mine)!, b = await advance(ours.from, false);
    expect(b.report).toMatchObject({ stop: "DECISION", balls: 0 });
    expect(b.answers).toEqual([]);
    // Several overs at once: a side that is not sure is not asked (item 377).
    const unsure = before(mine, "UNSURE"), sure = before(mine, "SURE");
    expect(unsure ?? sure).not.toBeNull();
    if (unsure) expect((await advance(unsure.from, true)).answers).toMatchObject([{ actorId: "SYSTEM", payload: { review: false } }]);
    if (sure) expect((await advance(sure.from, true)).report.stop).toBe("DECISION");
  }, SLOW);

  it("after the match: evidence only for a review or a clear mistake, and the notes, award and analysis of any match", () => {
    const c = opened(whole), v = viewOf(c), all = decided(whole);
    const hidden = all.filter((r) => (r.outcome === "NOT_REVIEWED" || r.outcome === "NO_REVIEWS_LEFT") && [r.onField, "UMPIRES_CALL"].includes(verdictOf(r.evidence)));
    expect(v.reviews!.seen.map((x) => x.review.evidence === null)).toEqual(all.map((r) => hidden.some((h) => h.sequence === r.sequence)));
    expect(v.scorecard!.innings.map((i) => i!.runs)).toEqual(whole.core.innings.map((i) => i!.innings.runs));
    expect([v.postMatchAnalysis, v.matchAward, v.analytics].every((x) => x !== null)).toBe(true);
    expect(c.handle({ version: UI_VERSION, requestId: "ui-8", type: "VERIFY", expectedRevision: whole.revision } as never).verification).toMatchObject({ replay: true, resimulation: true });
  }, SLOW);

  it("a saved match is refused without its players, and with a changed answer", () => {
    expect(() => make().restore(waiting)).toThrow("do not belong together");
    const s = structuredClone(whole) as unknown as { events: { type: string; payload: { reviewsLeft: number } }[] };
    s.events.find((e) => e.type === "REVIEW_DECIDED")!.payload.reviewsLeft = 0;
    expect(() => make().restore(s, launch.rosterPack)).toThrow();
  }, SLOW);

  it("explains its balls, and not a close appeal that nobody reviewed", () => {
    const s = whole as unknown as T20SessionV6, balls = whole.events.filter((e) => e.type === "DELIVERY_RECORDED"), ordinary = balls.find((e) => whole.events[e.sequence - 2]!.type !== "REVIEW_DECIDED")!;
    expect(ROSTER_REVIEW_ENGINE.inspect(s, launch.rosterPack, ordinary.sequence)).toMatchObject({ ball: { status: "VERIFIED" }, umpire: null });
    for (const r of decided(whole)) {
      const x = ROSTER_REVIEW_ENGINE.inspect(s, launch.rosterPack, r.sequence + 1), close = (r.outcome === "NOT_REVIEWED" || r.outcome === "NO_REVIEWS_LEFT") && [r.onField, "UMPIRES_CALL"].includes(verdictOf(r.evidence));
      expect(x.ball.status, `${r.sequence} ${r.outcome}`).toBe(close ? "UNAVAILABLE" : "VERIFIED");
    }
  }, SLOW);

  it("travels while it waits for a review, and reopens on the same question", async () => {
    for (const s of [waiting, whole]) {
      const { pins, file } = v22Of(s), back = await readPortableArchive(await file(launch.rosterPack), pins as never), c = make();
      c.restore(back.session, back.rosterPack);
      expect(canonicalJson(live(c))).toBe(canonicalJson(s));
      expect(viewOf(c).reviews).toEqual(viewOf(opened(s)).reviews);
    }
  }, SLOW);
});

describe("the finished match in its career", () => {
  it("is rebuilt from its save, added to the career, replayed, explained and reported", async () => {
    const saved = { session: structuredClone(whole), rosterPack: launch.rosterPack };
    expect(() => regenerateManagedResult(saved, launch, worldBytes, manifest)).toThrow("has not loaded");
    const rebuilt = regenerateManagedResult(saved, launch, worldBytes, manifest, ROSTER_REVIEW_ENGINE);
    if (!rebuilt.complete) throw new Error("not complete");
    expect(canonicalJson(rebuilt.careerResult!.completedSession)).toBe(canonicalJson(whole));
    expect(regenerateManagedResult({ ...saved, session: structuredClone(waiting) }, launch, worldBytes, manifest, ROSTER_REVIEW_ENGINE)).toEqual({ complete: false });

    const { runtime } = runtimeOn();
    const view = await runtime.importCareer(file, none), again = await nextLaunch(runtime, view.userMatch!.suggested);
    const done = await runtime.applyMatch(again, structuredClone(rebuilt.careerResult!.completedSession), none);
    expect(done.applied).toBe(true);
    const replay = await runtime.replay(launch.fixtureId), all = decided(whole), taken = all.filter((r) => ["OVERTURNED", "STRUCK_DOWN", "UMPIRES_CALL"].includes(r.outcome)), changed = all.filter((r) => r.outcome === "OVERTURNED");
    expect(replay.lines).toContain("You played this match.");
    expect(replay.lines.at(-1)).toMatch(new RegExp(`^${taken.length || "No"} reviews? taken\\. ${changed.length || "No"} decisions? changed\\.$`));
    const text = new Map(replay.innings.flatMap((i) => i.balls.map((b) => [b[0], b[5]] as const)));
    expect(text.size).toBe(whole.events.filter((e) => e.type === "DELIVERY_RECORDED").length);
    for (const r of changed) expect(text.get(r.sequence + 1)).toContain("on review");
    for (const r of all) {
      const why = await runtime.why(launch.fixtureId, r.sequence + 1), close = r.outcome.startsWith("NO") && [r.onField, "UMPIRES_CALL"].includes(verdictOf(r.evidence));
      expect(why.status).toBe(close ? "UNAVAILABLE" : "VERIFIED");
    }
    expect(done.view.dayReport).toMatchObject({ kind: "MATCH", playedBy: "You played this match." });
    // Nobody played these: the computer did, on the same engine.
    const computer = done.view.results.flat().filter((r) => r.kept && r.fixtureId !== launch.fixtureId);
    if (computer.length) expect((await runtime.replay(computer[0]!.fixtureId)).lines).toContain("The computer played this match.");
  }, SLOW);

  it("a match a moment cut short says so beside its result, and its last over is judged by the new length", () => {
    const [first, second] = launch.selections.map((x) => x.teamId) as [string, string];
    const innings = (battingTeamId: string, runs: number, legalBalls: number) => ({ battingTeamId, runs, wickets: 4, overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`, legalBalls, batting: {}, bowling: {}, fallOfWickets: [] });
    const cut = { completionVersion: "LC_T20_TIER_MATCH_COMPLETION_V4", homeTeamId: first, awayTeamId: second, ballLimits: [120, 108], reworkedTarget: 150,
      scorecard: { innings: [innings(first, 160, 120), innings(second, 151, 106)], result: { kind: "WIN", winnerTeamId: second, marginType: "WICKETS", marginRuns: null, marginWickets: 6 } } } as never;
    expect(shortenedText(cut)).toBe("The chase was cut to 18 overs, with a target of 150.");
    expect(tierResultText(cut, (id) => (id === first ? "A" : "B"))).toBe("B 151/4 (17.4) beat A 160/4 (20.0) by 6 wickets. The chase was cut to 18 overs, with a target of 150");
    expect(shortenedText({ ...(cut as object), ballLimits: [114, 114], reworkedTarget: null } as never)).toBe("The match was cut to 19 overs a side.");
    expect(shortenedText({ ...(cut as object), ballLimits: [120, 120], reworkedTarget: null } as never)).toBeNull();
    expect(shortenedText({ ...(cut as object), completionVersion: "LC_T20_TIER_MATCH_COMPLETION_V3" } as never)).toBeNull();
    // Two balls to spare is a close finish; by the old length it looked like fourteen.
    const report = (chase: object) => buildMatchReport({ completion: { fixtureId: "f", ...(cut as object) } as never, focusTeamId: second, appliedMatches: [], teamIds: [], teamName: (id) => id, playerName: (id) => id, chase }).headlineKind;
    expect([report({ balls: 108, target: 150 }), report({})]).toEqual(["THRILLER", "PLAIN"]);
  });
});
