import { beforeAll, describe, expect, it } from "vitest";
import { V9_KEEP_FOR_DEATH_BP, V9_REST_BELOW_BP, v9Effort, v9ShownFatigue, type OwnBowlerFacts } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import type { MatchMomentSetup } from "@lcxxvi/contracts";
import type { T20CommandV6, T20ReviewNote } from "@lcxxvi/contracts/t20-review";
import { canCompleteFixtureBowling, fixtureAutopilotStepV3, t20BowlerSummaries, type T20Session } from "@lcxxvi/simulation";
import {
  createRosterT20ReviewSession, executeRosterT20ReviewCommand, FIXTURE_CAPTAIN_V4_POLICY_ID, fixtureAutopilotStepV4, fixtureCaptainV4BowlerChoice, fixtureEffortV4, fixtureTirednessV4,
  rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4,
} from "@lcxxvi/simulation/roster-t20-review";
import { rosterRequest, worldRoster } from "../helpers/t20-engines.js";

const pack = worldRoster();
const moment: MatchMomentSetup = { version: "LC_MATCH_MOMENT_V1", draw: "LC_UNUSUAL_MOMENT_DRAW_V2", consequences: "LC_MOMENT_CONSEQUENCES_V2", exempt: "COMPUTER_CLUBS", planned: null };
const start = (index: number, repeat: number) => createRosterT20ReviewSession(pack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-05", ...rosterRequest(index, repeat), moment, startingTiredness: {} });
type Seen = Readonly<{ before: RosterT20SessionV4; command: T20CommandV6 }>;
function play(index: number, repeat: number, seen: Seen[] = []): RosterT20SessionV4 {
  let s = start(index, repeat);
  while (s.core.phase !== "COMPLETE") {
    if (s.revision > 1400) throw new Error("COMMAND_LIMIT");
    const command = fixtureAutopilotStepV4(s, captainReviews);
    seen.push({ before: s, command });
    s = executeRosterT20ReviewCommand(s, command).session;
  }
  return s;
}
const GAMES = [[0, 940], [17, 941], [33, 942], [58, 943], [71, 944], [90, 945]] as const;
let games: { end: RosterT20SessionV4; seen: Seen[] }[];
beforeAll(() => { games = GAMES.map(([i, r]) => { const seen: Seen[] = []; return { end: play(i, r, seen), seen }; }); }, 60_000);
const steps = (kind: T20CommandV6["kind"]) => games.flatMap((g) => g.seen.filter((x) => x.command.kind === kind));

describe("career fixture captain V4", () => {
  it("finishes matches within the laws, counted from the events", () => {
    expect(FIXTURE_CAPTAIN_V4_POLICY_ID).toBe("LC_FIXTURE_CAPTAIN_V4");
    for (const { end } of games) {
      expect(end.core.result).not.toBeNull();
      const overs = end.events.filter((e) => e.type === "OVER_COMPLETED").map((e) => (e.payload as unknown as { bowlerId: string }).bowlerId);
      expect(overs.length).toBeGreaterThan(10);
      for (const l of end.core.innings) {
        const field = end.setup.teams.find((t) => t.teamId === l!.innings.bowlingTeamId)!;
        expect(Object.values(l!.bowling).every((b) => b.legalBalls <= 24)).toBe(true);
        expect(l!.bowling[field.keeperId]?.legalBalls ?? 0).toBe(0);
        const target = l!.innings.targetToWin ?? null;
        expect(l!.innings.legalBalls === 120 || l!.innings.wickets === 10 || (target !== null && l!.innings.runs >= target)).toBe(true);
      }
    }
  });

  it("gives the same match for the same seed", () => {
    const again = play(...GAMES[1]);
    expect(again.lastEventHash).toBe(games[1]!.end.lastEventHash);
    expect(again.commands).toEqual(games[1]!.end.commands);
  });

  it("never orders a length or a kind of ball", () => {
    const orders = steps("SET_BOWLING_PLAN");
    expect(orders.length).toBeGreaterThan(20);
    for (const { before, command } of orders) {
      const { bowlerId, line, length, variationId } = before.core.bowlingPlan!;
      expect(command.payload).toMatchObject({ bowlerId, line, length, variationId });
      expect((command.payload as { effort: string }).effort).not.toBe(before.core.bowlingPlan!.effort);
    }
    // V3 does order lengths on the same matches.
    expect(games.flatMap((g) => g.seen).some(({ before }) => {
      const c = before.core.reviews.pending ? null : fixtureAutopilotStepV3(rosterT20ReviewMatchAsV5(before) as T20Session);
      return c?.kind === "SET_BOWLING_PLAN" && c.payload.length === "YORKER";
    })).toBe(true);
  });

  it("keeps V3's batting plans", () => {
    const plans = steps("SET_BATTING_PLAN");
    expect(plans.length).toBeGreaterThan(20);
    for (const { before, command } of plans) expect(command.payload).toEqual(fixtureAutopilotStepV3(rosterT20ReviewMatchAsV5(before) as T20Session).payload);
  });

  it("weighs tiredness and spends effort as captain V9 does", () => {
    expect([V9_REST_BELOW_BP, V9_KEEP_FOR_DEATH_BP]).toEqual([3500, 4500]);
    for (const pace of [true, false]) for (let staminaBp = 0; staminaBp <= 10000; staminaBp += 250) {
      const own = { playerId: "p", pace, best: 1610, reaches160: false, staminaBp, oversLeft: 2, fearsomeNow: false, flatOutCostBp: 0 };
      expect(fixtureTirednessV4(own)).toBe(v9ShownFatigue(own) / 90);
      for (const reaches160 of [true, false]) for (const fearsomeNow of [true, false]) for (const flatOutCostBp of [900, 2500]) for (const oversLeft of [0, 1, 2])
        for (const legalBalls of [0, 3, 6, 40, 90, 93, 114]) for (const strikerIsTail of [true, false]) for (const [wicketsLost, strikerBallsFaced] of [[0, 0], [3, 0], [3, 20]] as const) {
          const bowler: OwnBowlerFacts = { ...own, reaches160, fearsomeNow, flatOutCostBp, oversLeft }, tired = 10000 - staminaBp;
          const view = { flatOutFloorBp: 2000, legalBalls, wicketsLost, strikerBallsFaced, strikerIsTail };
          const planned = tired >= 7000 ? "CONSERVE" : legalBalls >= 90 && tired < 4000 ? "MAXIMUM" : "NORMAL";
          const effort = fixtureEffortV4({ ...view, bowler: { ...bowler, label: "FRESH" } });
          expect(effort).toBe(v9Effort({ ...view, bowler, planned }));
          if (staminaBp < 2000) expect(effort).not.toBe("MAXIMUM");
        }
    }
  });

  it("rests a spent pace bowler while the overs can still be bowled without them", () => {
    const choices = steps("SET_BOWLER");
    let resting = 0;
    // The choice as made, and with the bowler it picked, then every bowler, made nearly spent.
    for (const { before, command } of choices) for (const spend of ["NOBODY", "CHOSEN", "ALL"] as const) {
      const made = rosterT20ReviewMatchAsV5(before) as T20Session, first = (command.payload as { bowlerId: string }).bowlerId;
      const fatigueBp = Object.fromEntries(Object.entries(made.core.fatigueBp).map(([id, bp]) => [id, spend === "ALL" || (spend === "CHOSEN" && id === first) ? 7000 : bp]));
      const s: T20Session = { ...made, core: { ...made.core, fatigueBp } }, l = s.core.innings[s.core.activeInningsIndex]!, chosen = fixtureCaptainV4BowlerChoice(s);
      if (spend === "NOBODY") expect(chosen).toBe(first);
      const field = s.setup.teams.find((t) => t.teamId === l.innings.bowlingTeamId)!, able = field.xi.filter((p) => p.bowlingStyle !== null && p.playerId !== field.keeperId);
      const spent = (id: string) => { const { own } = t20BowlerSummaries(s, id)!; return own.pace && own.staminaBp < V9_REST_BELOW_BP; };
      const left = (id: string) => Math.floor((24 - l.bowling[id]!.legalBalls) / 6);
      const could = (id: string) => id !== l.innings.previousOverBowlerId && left(id) > 0 &&
        canCompleteFixtureBowling(Math.ceil((120 - l.innings.legalBalls) / 6) - 1, able.map((b) => ({ playerId: b.playerId, oversLeft: left(b.playerId) - (b.playerId === id ? 1 : 0) })), id);
      if (able.some((p) => spent(p.playerId))) resting += 1;
      if (spent(chosen)) expect(able.filter((p) => could(p.playerId) && !spent(p.playerId))).toEqual([]);
    }
    expect(resting).toBeGreaterThan(0);
  });

  it("answers a review from the public note alone", () => {
    const answers = steps("REVIEW_DECISION");
    expect(answers.length).toBeGreaterThan(5);
    for (const { before, command } of answers) {
      const note = JSON.parse(JSON.stringify(rosterT20ReviewNoteFor(before))) as T20ReviewNote, notes: T20ReviewNote[] = [];
      expect((command.payload as { review: boolean }).review).toBe(captainReviews(note));
      for (const say of [true, false]) expect(fixtureAutopilotStepV4(before, (n) => { notes.push(n); return say; }).payload).toEqual({ teamId: before.core.reviews.pending!.reviewTeamId, review: say });
      expect(notes).toEqual([note, note]);
    }
  });

  it("chooses the bowler without reading the seed", () => {
    for (const { before, command } of games.flatMap((g) => g.seen).filter((x, n) => n % 7 === 0 && !x.before.core.reviews.pending)) {
      const s = rosterT20ReviewMatchAsV5(before) as T20Session, other = { ...s, setup: { ...s.setup, seed: "another-seed" } } as T20Session;
      if (command.kind === "SET_BOWLER") expect(fixtureCaptainV4BowlerChoice(other)).toBe(command.payload.bowlerId);
    }
  });
});
