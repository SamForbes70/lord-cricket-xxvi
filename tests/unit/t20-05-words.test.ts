import { describe, expect, it } from "vitest";
import { standingOrderOf } from "@lcxxvi/contracts";
import { ballOrderFollower, isBallChoiceRecord, orderChangeWords, standingOrderWords } from "../../packages/projections/src/ball-orders.js";
import { projectInMatchTacticalAssistant, projectMatchCommentary, projectPostMatchAnalysisV2, projectSpellAndStintReviews } from "@lcxxvi/projections";
import { projectT20Scorecard, recordedBalls, t20CalledBallFor, type T20Session } from "@lcxxvi/simulation";
import { bowlingPlanFields } from "../../apps/web/src/match/bowling-plan.js";
import { newT2005, playOn } from "../helpers/t20-05.js";

/** ADR 051: no text about a calibrated-t20-05 match reads a length from the plan. Nothing here pins a result. */
const orders = ["plan-swing", "bowlers-choice.no-short", "plan-short.no-yorkers", "bowlers-choice"];
const seenOrders: { order: string; sequence: number }[] = [];
/** A match with every kind of order: leanings, lengths left out, and balls called by hand on the fourth ball. */
const match = playOn(newT2005(3, 2), (s, teamId) => {
  const l = s.core.innings[s.core.activeInningsIndex]?.innings, plan = s.core.bowlingPlan;
  if (s.core.phase !== "READY" || !plan || l?.bowlingTeamId !== teamId) return null;
  seenOrders.push({ order: plan.variationId, sequence: s.events.at(-1)!.sequence });
  const over = Math.floor(l.legalBalls / 6), at = l.legalBalls % 6, last = s.events.at(-1)!.type;
  const set = (change: Record<string, unknown>) => ({ actorId: `USER:${teamId}`, kind: "SET_BOWLING_PLAN", payload: { ...bowlingPlanFields(plan), ...change } });
  if (at === 1 && over % 5 !== 4 && plan.variationId !== orders[over % 4]) return set({ variationId: orders[over % 4] });
  if (at === 3 && last !== "BOWLING_PLAN_CHANGED") return set({ ...t20CalledBallFor(s, plan.bowlerId, over % 2 ? "SHORT" : "FULL"), effort: "MAXIMUM" });
  return null;
}, () => false);
const names = Object.fromEntries(match.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.playerId])));
const bowlingStyles = Object.fromEntries(match.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.bowlingStyle])));

describe("the words for what a bowler was told", () => {
  it("follow the order in force exactly as the engine does", () => {
    const follow = ballOrderFollower(), after = new Map(match.events.map((e) => [e.sequence, follow(e)]));
    expect(seenOrders.length).toBeGreaterThan(200);
    for (const { order, sequence } of seenOrders) expect(after.get(sequence)).toBe(order);
    expect(new Set(seenOrders.map((x) => standingOrderOf(x.order) === null))).toEqual(new Set([true, false]));
  });
  it("say a leaning by the bowler's trade, and never a length no one asked for", () => {
    expect(standingOrderWords("bowlers-choice", "FAST")).toBe("their own choice");
    expect(standingOrderWords("plan-swing.no-yorkers.no-short", "MEDIUM")).toBe("their own choice, leaning towards swing, with no yorkers or short balls");
    expect(standingOrderWords("plan-swing", "OFF_SPIN")).toBe("their own choice, leaning towards big turn");
    expect(orderChangeWords("bowlers-choice", "bouncer", "SHORT", "FAST")).toBe("called one ball, a short ball");
    expect(orderChangeWords("bowlers-choice", "bowlers-choice", "GOOD", "FAST")).toBeNull();
  });
  it("tell the post-match notes what was ordered, and that nothing was measured for it", () => {
    const analysis = (events: T20Session["events"]) => projectPostMatchAnalysisV2({ events, commands: match.commands, scorecard: projectT20Scorecard(match), names, teamNames: {}, bowlingStyles,
      teams: match.setup.teams.map((t) => ({ teamId: t.teamId, playerIds: [...t.playerIds] })), recordedVersions: { ...match.setup.versions } as never, buildCaptain: { captain: "x", battingPolicy: "y" } });
    const plans = analysis(match.events).decisions.filter((d) => d.kind === "BOWLING_PLAN"), text = plans.map((d) => d.summary).join("\n");
    expect(plans.length).toBeGreaterThan(20);
    expect(text).not.toMatch(/length [a-z ]+ to |variation|plan-|bowlers-choice/);
    expect(text).toContain("called one ball, a short ball, effort normal to maximum");
    expect(text).toContain("the ball is their own choice, with no short balls");
    for (const d of plans) expect(d).toMatchObject({ measured: "NOT_MEASURED", measuredNote: expect.stringContaining("each bowler chose the ball") });
  });
  it("tell the spell reviews what each ball was meant to be, and keep a computer captain's plan quiet", () => {
    const choice = { bowlingStyles, plansHeldBack: match.setup.teams[1].playerIds };
    const { spellReviews } = projectSpellAndStintReviews(match.events, names, [], choice), balls = recordedBalls(match.events);
    expect(isBallChoiceRecord(match.events)).toBe(true);
    expect(spellReviews.reduce((n, r) => n + r.outcomes.intendedLengthMatches, 0)).toBe(balls.filter((b, n) => b.meant.length === b.bowled.length && deliveries[n]!.executedLength !== null).length);
    for (const r of spellReviews) {
      expect(r.factualSummary).not.toContain("The plan was");
      const theirs = match.setup.teams[1].playerIds.includes(r.bowlerId);
      expect(r.acceptedPlan.primaryVariationId === "plan-not-shown").toBe(theirs);
      expect(/effort|stump/.test(r.factualSummary)).toBe(!theirs);
      expect(r.factualSummary).toMatch(theirs ? /Of \d+ balls?, \d+ (was|were) meant to be / : /The bowler chose each ball|Most balls were called/);
    }
  });
  it("offer ready-made plans that lean or leave the choice, never one ball in disguise", () => {
    const s = playOn(newT2005(3, 2), () => null, (x) => x.core.phase === "READY"), c = s.core;
    const assistant = (held: readonly string[]) => projectInMatchTacticalAssistant({ format: "T20", phase: c.phase, innings: c.innings as never, activeIndex: 0, events: s.events, names, hands: {}, pitch: c.pitch,
      fatigueBpByPlayerId: c.fatigueBp, activeBattingPlans: c.battingPlans, activeBowlingPlan: c.bowlingPlan, activeFieldSlots: c.fieldSlots, outfieldIds: [], bowlerVariationsByPlayerId: {}, ballChoice: { bowlingStyles, plansHeldBack: held } });
    const own = assistant([]), setting = (v: typeof own, id: string) => v.controlGuide.find((x) => x.controlId === id)!.currentSetting;
    const patches = own.presets.filter((p) => p.bowlingPatch).map((p) => p.bowlingPatch!);
    expect(patches).toHaveLength(5);
    for (const p of patches) expect(standingOrderOf(p.variationId)).not.toBeNull();
    expect([setting(own, "BOWLING_LENGTH"), setting(own, "BOWLING_VARIATION")]).toEqual(["The bowler chooses", "Their own choice"]);
    const theirs = assistant([c.bowlingPlan!.bowlerId]);
    for (const id of ["BOWLING_LINE", "BOWLING_LENGTH", "BOWLING_EFFORT", "BOWLING_VARIATION"]) expect(setting(theirs, id)).toBe("Their captain keeps this quiet");
  });
  it("tell the commentary the order and never a length, once, with no line for a ball's record", () => {
    const feed = projectMatchCommentary({ format: "T20", events: match.events, playerNames: names, teamNames: {}, teamIds: [match.setup.teams[0].teamId, match.setup.teams[1].teamId], ballChoiceStyles: bowlingStyles }).entries;
    const notes = feed.filter((e) => e.eventType === "BOWLING_PLAN_CHANGED"), changes = match.events.filter((e) => e.type === "BOWLING_PLAN_CHANGED");
    expect(feed.some((e) => e.eventType === "BALL_RECORDED")).toBe(false);
    expect(notes.length).toBeGreaterThan(20);
    expect(notes.length).toBeLessThan(changes.length);
    const last = new Map<string, string>();
    for (const n of notes) {
      const called = / is asked for (a yorker|a full ball|a good-length ball|a short ball) next, /.test(n.text), who = n.factSlots.find((x) => x.slot === "bowlerName")!.value;
      expect(called || / will bowl their own choice(, leaning towards [a-z ,]+?)?(, with no [a-z ]+)?, (outside|at the|on a) /.test(n.text), n.text).toBe(true);
      expect(n.factSlots.some((x) => x.slot === "length")).toBe(called);
      if (!called) { expect(last.get(who)).not.toBe(n.text); last.set(who, n.text); }
    }
    // Every delivery still has its own entry.
    expect(feed.filter((e) => e.eventType === "DELIVERY_RECORDED")).toHaveLength(deliveries.length);
  });
});
const deliveries = match.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as unknown as { event: { executedLength: string | null } }).event);
