/**
 * A five-day match's record has an "innings started" event for the first innings only. The feed must still name the side
 * that is batting, the fourth innings' target, the openers and the opening bowlers of every later innings. The truth here
 * comes from the setup's teams and the recorded balls, not from the feed.
 */
import { describe, expect, it } from "vitest";
import { projectMatchCommentary, type CommittedCommentarySourceEvent } from "@lcxxvi/projections";
import type { DeliveryRecorded } from "@lcxxvi/contracts";
import { feedFor, playMatch, type PlayedMatch } from "../helpers/lively-matches.js";

const ballOf = (e: CommittedCommentarySourceEvent) => (e.payload as { event: DeliveryRecorded }).event;
const runsOf = (d: DeliveryRecorded) => d.batRuns + d.extras.wides + d.extras.noBalls + d.extras.byes + d.extras.legByes + d.extras.penalties;

/** Reads a whole feed against the record and returns the sides in batting order. */
function check(match: PlayedMatch): string[] {
  const feed = feedFor(match);
  expect(feed).toHaveLength(match.events.length);
  const sides: string[] = [], totals: number[] = [];
  let wickets = 0, over = false, picked = 0, bowled = new Set<string>(), balls = 0;
  const other = (id: string) => match.teamIds.find((t) => t !== id)!;
  match.events.forEach((event, at) => {
    const entry = feed[at]!;
    if (event.type === "BATTER_SELECTED" || event.type === "INNINGS_STARTED") {
      const id = event.type === "INNINGS_STARTED" ? (event.payload as { battingTeamId: string }).battingTeamId : match.sideOf[(event.payload as { playerId: string }).playerId]!;
      if (sides.length === 0 || over) {
        sides.push(id); totals.push(0); wickets = 0; over = false; picked = 0; bowled = new Set(); balls = 0;
      }
    }
    const team = match.teamNames[sides.at(-1)!]!, score = `${totals.at(-1)}/${wickets}`;
    if (event.type === "BATTER_SELECTED") {
      picked += 1;
      expect(entry.detailed).toContain(`(${team} ${score}).`);
      expect(/open/.test(entry.text), entry.text).toBe(picked <= 2);
      const position = /number (\d+)/.exec(entry.text)?.[1];
      if (position) expect(Number(position)).toBe(picked);
    }
    if (event.type === "BOWLER_SELECTED") {
      const id = (event.payload as { playerId: string }).playerId;
      if (!bowled.has(id)) expect(entry.detailed).toContain("Current figures: 0-0-0-0.");
      bowled.add(id);
      const next = /over (\d+)/.exec(entry.text)?.[1];
      if (next) expect(Number(next)).toBe(Math.floor(balls / 6) + 1);
    }
    if (event.type === "DECLARED") {
      expect(entry.text).toBe(`${team} declared the innings at ${score}.`);
      over = true;
    }
    if (event.type !== "DELIVERY_RECORDED") return;
    const d = ballOf(event);
    expect(match.sideOf[d.strikerId]).toBe(sides.at(-1));
    expect(d.inningsIndex).toBe(sides.length - 1);
    totals[totals.length - 1]! += runsOf(d);
    if (d.legalBall) balls += 1;
    if (d.dismissal) wickets += 1;
    over = wickets >= 10;
    const allOut = /([A-Z][\w' ]+) are all out for (\d+)/.exec(entry.text);
    expect(Boolean(allOut), entry.text).toBe(over);
    if (allOut) expect([allOut[1]!.trim(), Number(allOut[2])]).toEqual([team, totals.at(-1)]);
    // The fourth innings' target, from the first three.
    const lead = totals.slice(0, 3).reduce((n, runs, i) => n + (sides[i] === other(sides.at(-1)!) ? runs : -runs), 0);
    const won = sides.length === 4 && totals[3]! > lead;
    expect(entry.text.includes("Winning runs!"), entry.text).toBe(won);
    if (won) expect(entry.text).toContain(`${team} reach ${totals[3]}/${wickets} to pass the target of ${lead + 1}.`);
    const need = /Need (\d+) more to win/.exec(entry.detailed)?.[1] ?? /Need (\d+) more to win/.exec(entry.short)?.[1];
    if (need) expect([sides.length, Number(need)]).toEqual([4, lead + 1 - totals[3]!]);
  });
  return sides;
}

describe("the five-day feed names the right side in every innings", () => {
  const matches = Array.from({ length: 8 }, (_, i) => i);
  const firsts = new Set<boolean>();
  it.each(matches)("whole match %i", (index) => {
    const match = playMatch("RED_BALL", index);
    const sides = check(match);
    expect(sides.length).toBeGreaterThanOrEqual(3);
    firsts.add(sides[0] === match.teamIds[0]);
  }, 60_000);
  it("covers both teams batting first", () => expect(firsts.size).toBe(2));

  it("a side that follows on bats twice running, and the other side chases", () => {
    const ids: [string, string] = ["a", "b"];
    const ball = (inningsIndex: number, striker: string, runs: number) => ({
      type: "DELIVERY_RECORDED", inningsIndex, deliveryIndex: 0, strikerId: striker, nonStrikerId: "x", bowlerId: "y", legality: "LEGAL", legalBall: true, countsAsBallFaced: true, completedRuns: runs, shotSector: 2,
      trajectory: "GROUND", executedLength: "GOOD", fieldOutcome: "STOP", elapsedSeconds: 30,
      batRuns: runs, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, boundary: "NONE", freeHitNext: false,
      dismissal: null,
    });
    const events: CommittedCommentarySourceEvent[] = [];
    const add = (type: string, payload: unknown) => events.push({ sequence: events.length + 1, type, payload, eventHash: `h${events.length}` });
    const innings = (index: number, side: string, runs: number) => {
      add("BATTER_SELECTED", { playerId: `${side}1` });
      add("BATTER_SELECTED", { playerId: `${side}2` });
      add("BOWLER_SELECTED", { playerId: "y" });
      add("DELIVERY_RECORDED", { event: ball(index, `${side}1`, runs) });
      add("DECLARED", { teamId: side });
    };
    add("INNINGS_STARTED", { battingTeamId: "b" });
    innings(0, "b", 6);
    innings(1, "a", 1);
    add("FOLLOW_ON_CHOSEN", { enforce: true });
    innings(2, "a", 6);
    innings(3, "b", 2);
    const feed = projectMatchCommentary({ format: "RED_BALL", events, playerNames: {}, teamNames: { a: "Ayton", b: "Beeford" }, teamIds: ids }).entries;
    const openers = feed.filter((e) => e.eventType === "BATTER_SELECTED").map((e) => /\((\w+) 0\/0\)/.exec(e.detailed)?.[1]);
    expect(openers).toEqual(["Beeford", "Beeford", "Ayton", "Ayton", "Ayton", "Ayton", "Beeford", "Beeford"]);
    const last = feed.filter((e) => e.eventType === "DELIVERY_RECORDED").at(-1)!;
    // Beeford 6, Ayton 1 and 6: two to win, and the ball brought two.
    expect(last.text).toContain("Winning runs! Beeford reach 2/0 to pass the target of 2.");
  });
});
