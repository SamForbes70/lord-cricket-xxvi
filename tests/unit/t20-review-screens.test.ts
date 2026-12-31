import { beforeAll, describe, expect, it } from "vitest";
import { verdictOf, type T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { projectLivelyCommentary } from "@lcxxvi/projections/colour";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import type { SeenAppeal, View } from "../../apps/web/src/match/protocol.js";
import { appealOf, decidedOf, panelOf, resultWords, toldOf } from "../../apps/web/src/match/review-film.js";
import { REVIEW_ENGINE } from "../../apps/web/src/match/review-runtime.js";
import { lastBallAppeal } from "../../apps/web/src/match/umpire-choice.js";
import { missedWords, pitchWord } from "../../apps/web/src/scenes/review-words.js";
import { playV6, startV6, worldBytes, worldManifest } from "../../scripts/step13/umpires/t20-review-game.js";

/** ADR 053: what the screens of an ordinary match say of its appeals. The worker and the saves are in t20-reviews-page.test.ts. */
const viewOf = (s: T20SessionV6): View => {
  const ctl = createMatchController(worldBytes, worldManifest, () => "review-screens", () => ({ gameId: "game-screens", matchId: "match-screens" }), { reviews: () => REVIEW_ENGINE });
  ctl.restore(s as never);
  return ctl.currentResponse("ui-1").view!;
};
/** The same match twice: every appeal reviewed, and none. */
let all: T20SessionV6, none: T20SessionV6, allView: View, noneView: View;
beforeAll(() => {
  const s = (choose: boolean) => playV6(startV6(4, 0, "match-reviews-4"), { choose: () => choose });
  all = s(true); none = s(false); allView = viewOf(all); noneView = viewOf(none);
}, 120_000);
const reviewsOf = (s: T20SessionV6) => s.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => ({ sequence: e.sequence, ...(e.payload as unknown as T20ReviewEvent) }));
const lineOf = (v: View, x: SeenAppeal) => v.commentary.find((c) => c.sequence === x.sequence)!.text;

describe("what the television tells of an appeal", () => {
  it("tells every review, and an unreviewed decision only when it was wrong", () => {
    expect(allView.reviews!.seen.length).toBeGreaterThan(3);
    for (const x of allView.reviews!.seen) expect(toldOf(x)).toBe(x.review.outcome === "NO_REVIEWS_LEFT" ? (x.review.evidence ? "MISSED" : null) : "REVIEW");
    const truth = reviewsOf(none), told = noneView.reviews!.seen.map((x) => toldOf(x));
    expect(told).toEqual(truth.map((r) => (["UMPIRES_CALL", r.onField].includes(verdictOf(r.evidence)) ? null : "MISSED")));
    expect(told).toContain("MISSED"); expect(told).toContain(null);
  });
  it("says of an unreviewed mistake what it should have been, and of a review what it became", () => {
    for (const x of noneView.reviews!.seen.filter((s) => toldOf(s) === "MISSED")) expect(decidedOf(x).out).toBe(x.appeal.onField === "NOT_OUT");
    for (const x of allView.reviews!.seen.filter((s) => toldOf(s) === "REVIEW")) expect(decidedOf(x).out).toBe(x.review.final === "OUT");
  });
  it("draws a leg before through the places the match recorded, and needs none for a catch", () => {
    const lbw = allView.reviews!.seen.filter((x) => x.appeal.kind === "LBW" && x.review.evidence), caught = allView.reviews!.seen.filter((x) => x.appeal.kind === "CAUGHT_BEHIND" && x.review.evidence);
    expect(lbw.length).toBeGreaterThan(0); expect(caught.length).toBeGreaterThan(0);
    for (const x of lbw) { const e = x.review.evidence!; expect(decidedOf(x)).toMatchObject({ places: e.kind === "LBW" ? e.places : null }); expect(decidedOf(x).tracking).not.toBeNull(); }
    for (const x of caught) expect(decidedOf(x)).toMatchObject({ tracking: null, length: null });
  });
  it("names the players, the umpire at the bowler's end and the reviews left", () => {
    for (const x of allView.reviews!.seen) {
      const a = appealOf(x.appeal, allView);
      expect(a.striker.name).toBe(allView.names[x.appeal.strikerId]); expect(a.left).toBe(x.appeal.reviewsLeft); expect(a.batting).toBe(x.appeal.onField === "OUT");
      expect(a.text).toMatch(/^Over \d+\.[1-6]: .+ to .+\. The umpire is .+\.$/);
      expect(panelOf(allView).ends).toContain(x.appeal.umpire);
    }
  });
});

describe("the result in words", () => {
  it("is the same line in the commentary and on the match screen", () => {
    for (const v of [allView, noneView]) for (const x of v.reviews!.seen) {
      const words = resultWords(x, v);
      if (toldOf(x)) { expect(words!.said).toBe(lineOf(v, x)); expect(words!.checks).not.toBe(""); } else expect(words).toBeNull();
    }
  });
  it("gives nothing away when the page may not be told", () => {
    const quiet = noneView.reviews!.seen.filter((x) => toldOf(x) === null);
    expect(quiet.length).toBeGreaterThan(0);
    for (const x of quiet) { expect(lineOf(noneView, x)).toMatch(/ No review\.$/); expect(lineOf(noneView, x)).not.toMatch(/wrong|right|call|camera|track/i); }
    for (const x of noneView.reviews!.seen.filter((s) => toldOf(s) === "MISSED")) expect(lineOf(noneView, x)).toMatch(/got it wrong\. It was (NOT )?OUT\. Nobody reviewed it\.$/);
  });
  it("has the commentators say, and with the voices on say in words that can be recorded, only what the review came to", () => {
    const kindFor = { OVERTURNED: "review.won", STRUCK_DOWN: "review.lost", UMPIRES_CALL: "review.call", NOT_REVIEWED: "review.missed", NO_REVIEWS_LEFT: "review.none" };
    let said = 0;
    for (const v of [allView, noneView]) for (const spoken of [true, false]) {
      const talk = projectLivelyCommentary(v.commentary, { format: "T20", matchKey: "review-screens", playerNames: Object.values(v.names), spoken });
      for (const x of v.reviews!.seen) {
        const about = talk.get(x.sequence);
        if (toldOf(x) === null) expect(about).toBeUndefined();
        if (!about) continue;
        said += 1;
        expect(about.kind).toBe(kindFor[x.review.outcome]);
        if (spoken) expect(about.facts).toEqual({});
      }
    }
    expect(said).toBeGreaterThan(6);
  });
  it("tells a side without reviews from one that did not ask", () => {
    expect(missedWords("Osric", true, "NOT_REVIEWED")).toBe("Osric got it wrong. It was OUT. Nobody reviewed it.");
    expect(missedWords("Osric", false, "NO_REVIEWS_LEFT")).not.toContain("Nobody reviewed it");
  });
  it("calls a ball outside off what it is, though the check passes", () => {
    const track = (pitching: "IN" | "OUT") => ({ pitching, impact: "IN", wickets: "IN" }) as const;
    const at = (lineMm: number) => ({ pitch: { lineMm, distanceMm: 4000 }, impact: { lineMm: 0, distanceMm: 1200 }, stumps: { lineMm: 0, heightMm: 400 } }) as never;
    expect([pitchWord(track("IN"), at(-300)), pitchWord(track("IN"), at(0)), pitchWord(track("OUT"), at(300)), pitchWord(track("IN"))]).toEqual(["Outside off", "In line", "Outside leg", "In line"]);
  });
  it("uses no en or em dash, and holds no number of an umpire", () => {
    const said = [...allView.commentary, ...noneView.commentary].filter((c) => c.eventType === "REVIEW_DECIDED").map((c) => c.text);
    expect(said.length).toBeGreaterThan(5); for (const t of said) expect(t).not.toMatch(/[\u2013\u2014]|\d\s?%/);
  });
});

describe("the ball an appeal belongs to", () => {
  it("is the last ball only, and never an older one", () => {
    const at = reviewsOf(none)[0]!.sequence, upTo = (n: number) => viewOf(playV6(startV6(4, 0, "match-reviews-4"), { choose: () => false, until: (s) => s.events.length >= n }));
    expect(none.events[at]!.type).toBe("DELIVERY_RECORDED");
    expect(lastBallAppeal(upTo(at + 1))?.sequence).toBe(at);
    const next = none.events.findIndex((e, i) => i > at && e.type === "DELIVERY_RECORDED");
    expect(next).toBeGreaterThan(at); expect(lastBallAppeal(upTo(next + 1))).toBeNull();
  });
});
