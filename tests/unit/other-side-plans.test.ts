/**
 * The other captain's plan for the ball to come stays off the page (apps/web/src/match/other-side-plans.ts). The computer
 * captain sets it straight after each ball, so before this the Captain's notes, the closed Tactics controls and the
 * Tactics briefing all gave it away. tests/ui/other-side-plans.spec.ts checks the same thing on the page.
 */
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CommentaryEntry } from "@lcxxvi/contracts";
import { observedCaptainChoices } from "../../apps/web/src/match/controller.js";
import { hiddenPlans, withoutComingPlans } from "../../apps/web/src/match/other-side-plans.js";

// Reached by a path the type check does not follow, as in lively-commentary.test.ts.
const panelModule = "../../apps/web/src/match/CommentaryPanel.js";
const { CommentaryPanel } = await import(/* @vite-ignore */ panelModule) as { CommentaryPanel: ComponentType<Record<string, unknown>> };

let next = 0;
const entry = (eventType: string, text: string) => ({ sequence: (next += 1), eventType, category: eventType === "DELIVERY_RECORDED" ? "DELIVERY" : "TACTICAL", text, detailed: text, short: text, milestoneTags: [], factSlots: [] }) as unknown as CommentaryEntry;
const feed = [
  entry("BOWLING_PLAN_CHANGED", "Bowler will bowl short."),
  entry("DELIVERY_RECORDED", "Innings 1, 0.1: No run."),
  entry("BOWLING_PLAN_CHANGED", "Bowler will bowl full."),
  entry("BATTING_PLAN_CHANGED", "Batter will bat freely."),
  entry("FIELD_CHANGED", "Field placement adjusted."),
];
const texts = (entries: readonly CommentaryEntry[]) => entries.map((e) => e.text);
const view = (phase = "READY") => ({ phase, activeIndex: 0, innings: [{ innings: { battingTeamId: "us", bowlingTeamId: "them" } }] }) as unknown as Parameters<typeof hiddenPlans>[0];
const none = () => [];

describe("the other captain's plans", () => {
  it("keeps back only the other side's plan for the ball to come, and shows it once that ball is recorded", () => {
    const batting = hiddenPlans(view(), "them", none);
    expect(batting).toEqual({ batting: false, bowling: true });
    expect(texts(withoutComingPlans(feed, batting))).toEqual(texts(feed.filter((_, i) => i !== 2)));
    expect(withoutComingPlans([...feed, entry("DELIVERY_RECORDED", "Innings 1, 0.2: One run.")], batting)).toHaveLength(6);

    const bowling = hiddenPlans(view(), "us", none);
    expect(bowling).toEqual({ batting: true, bowling: false });
    expect(texts(withoutComingPlans(feed, bowling))).toEqual(texts(feed.filter((_, i) => i !== 3)));
  });

  it("keeps back a plan set before the first ball", () => {
    expect(withoutComingPlans(feed.slice(0, 1), { batting: false, bowling: true })).toEqual([]);
  });

  it("hides nothing when the person runs both sides, only watches, or the match is over", () => {
    const open = { batting: false, bowling: false };
    expect(hiddenPlans(view(), null, none)).toEqual(open);
    expect(hiddenPlans(view(), "somebody-else", none)).toEqual(open);
    expect(hiddenPlans(view(), "them", () => ["BATTING_PLAN", "BOWLING_PLAN"])).toEqual(open);
    expect(hiddenPlans(view(), "them", () => ["BATTING_PLAN"])).toEqual({ batting: false, bowling: true });
    expect(hiddenPlans(view("COMPLETE"), "them", none)).toEqual(open);
    expect(withoutComingPlans(feed, open)).toBe(feed);
  });

  it("the note on the opposing captain counts only plans that have been bowled", () => {
    const yorkers = { actorId: "AI:them", kind: "SET_BOWLING_PLAN", payload: { length: "YORKER" } }, ball = { actorId: "USER:us", kind: "ADVANCE", payload: {} };
    const note = (...commands: object[]) => observedCaptainChoices(commands as never, "them", {});
    expect(note(yorkers, ball, yorkers)).toBe("");
    expect(note(yorkers, ball, yorkers, ball)).toBe("Called for yorkers in 2 of the last 2 bowling plan changes.");
  });

  it("the Commentary tab leaves the plan out of the notes and their count", () => {
    const draw = (hidden?: object) => renderToStaticMarkup(createElement(CommentaryPanel, { entries: feed, mode: "full", style: "classic", format: "T20", matchKey: "m", names: {}, windowSize: 60, showAll: false, onToggleShowAll: () => undefined, ...(hidden ? { hidden } : {}) }));
    expect(draw()).toContain("Bowler will bowl full.");
    const kept = draw({ batting: false, bowling: true });
    expect(kept).not.toContain("Bowler will bowl full.");
    expect(kept).toContain("Bowler will bowl short.");
    expect(kept).toContain("notes (3)");
  });
});
