/**
 * Owner's playability brief, task 3: cricket facts wherever a player is chosen. The words, the reason beside
 * "Recommended" over whole matches of every format, and what a three-tier career may not show. About a minute.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Player } from "@lcxxvi/contracts";
import {
  createODISession, createRed5Session, createT20Session, executeODICommand, executeRed5Command, executeT20Command, fixtureAutopilotStep, odiFixtureAutopilotStep, red5FixtureAutopilotStep, validateODIMatchSetup, validateRed5MatchSetup, validateT20MatchSetup, type T20Session,
} from "@lcxxvi/simulation";
import { proposeOpponentODICommand, proposeOpponentRed5Command, proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import { pickMatchup, withCards } from "../../apps/web/src/match/pick-cards.js";
import { newT2005 } from "../helpers/t20-05.js";
import { recommendedPlayerId } from "../../apps/web/src/match/recommendation.js";
import { batterSuits, battingWords, bowlerDay, bowlerSuits, bowlingKind, bowlingTypeText, recentText } from "../../apps/web/src/match/player-facts.js";
import { scoutMatchReply } from "../../apps/web/src/match/scouted-match-view.js";
import { sortSquad } from "../../apps/web/src/tiered/sort-squad.js";
import type { ClubPlayerView } from "../../apps/web/src/tiered/tiered-views.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const setup = (file: string) => JSON.parse(readFileSync(`tests/fixtures/world/${file}`, "utf8"));

describe("the words on a card", () => {
  it("names pace or spin first, and never uses bowling words for a batter", () => {
    expect(bowlingTypeText("FAST", "L")).toBe("Pace: left-arm fast");
    expect(bowlingTypeText("SLOW_LEFT_ARM", "L")).toBe("Spin: slow left-arm");
    expect(["FAST", "MEDIUM", "OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST"].map(bowlingKind)).toEqual(["pace", "pace", "spin", "spin", "spin", "spin"]);
    expect(battingWords({ style: "SPIN_PLAYER", role: "BATTER" })).toBe("bats well v spin");
    expect(battingWords({ style: null, role: "BOWLER" })).toBe("bowler first");
  });
  it("compares the two ratings the engine reads, against the bowler now on", () => {
    const r = { vsPace: 70, vsSpin: 55 };
    expect(batterSuits(r, "MEDIUM")).toBe("Better v pace 70, spin 55");
    expect(batterSuits(r, "LEG_SPIN")).toBe("Weaker v spin 55, pace 70");
    expect(batterSuits(r, null)).toBe("Better v pace 70, spin 55");
    expect(batterSuits({ vsPace: 60, vsSpin: 58 }, "FAST")).toBe("Even: v pace 60, spin 58");
    expect(bowlerSuits("LEFT_ARM_WRIST", r)).toBe("Batter weaker v spin");
    expect(bowlerSuits("FAST", r)).toBe("Batter stronger v pace");
    expect(bowlerSuits("FAST", undefined)).toBeNull();
  });
  it("gives overs left and today's figures, and says plainly when there is nothing to show", () => {
    expect(bowlerDay({ legalBalls: 12, wickets: 1, runsConceded: 9 }, 24)).toBe("2 overs left · 1/9 today");
    expect(bowlerDay({ legalBalls: 18, wickets: 0, runsConceded: 9 }, 24)).toBe("1 over left · 0/9 today");
    expect(bowlerDay(undefined, 60)).toBe("10 overs left · yet to bowl");
    expect(bowlerDay({ legalBalls: 32, wickets: 2, runsConceded: 9 }, null)).toBe("2/9 from 5.2 · no limit");
    expect(recentText(["41*", "3"], "none")).toBe("Last: 41*, 3");
    expect(recentText([], "No scores this season")).toBe("No scores this season");
  });
});

// The three engines' cores have different shapes; the test reads the few fields they share.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySession = { revision: number; core: any; setup: { teams: readonly { teamId: string; xi: readonly Player[]; playerIds: readonly string[] }[] }; events: readonly { type: string; payload: unknown }[] };
type Command = { kind: string; payload: object } | null;
const FORMATS = [
  { format: "T20", start: () => createT20Session(validateT20MatchSetup(setup("t20-valid-setup.json"), worldBytes, manifest)), propose: proposeOpponentT20Command, execute: executeT20Command, ball: fixtureAutopilotStep, steps: 2000 },
  { format: "T20", name: "T20, the bowler choosing the ball", start: () => newT2005(1, 0), propose: (s: T20Session, teamId: string) => proposeOpponentT20Command(s, teamId, undefined, false, false, { version: "V9" }), execute: executeT20Command, ball: fixtureAutopilotStep, steps: 2000 },
  { format: "ODI", start: () => createODISession(validateODIMatchSetup(setup("odi-valid-setup.json"), worldBytes, manifest)), propose: proposeOpponentODICommand, execute: executeODICommand, ball: odiFixtureAutopilotStep, steps: 4000 },
  { format: "RED_BALL", start: () => createRed5Session(validateRed5MatchSetup(setup("red5-valid-setup.json"), worldBytes, manifest)), propose: proposeOpponentRed5Command, execute: executeRed5Command, ball: red5FixtureAutopilotStep, steps: 1500 },
] as const;

describe("the reason beside Recommended", () => {
  for (const f of FORMATS) {
    const propose = f.propose as unknown as (s: AnySession, teamId: string) => Command;
    const execute = f.execute as unknown as (s: AnySession, c: unknown) => unknown;
    it(`${"name" in f ? f.name : f.format}: true of the captain's own choice at every pick, and changes nothing in the match`, () => {
      const play = (withFacts: boolean) => {
        let s = f.start() as unknown as AnySession;
        const reasons = new Map<string, number>();
        let bowlerPicks = 0;
        for (let n = 0; n < f.steps && s.core.phase !== "COMPLETE"; n += 1) {
          const team = s.setup.teams.find((t) => propose(s, t.teamId) !== null);
          // With nothing to change, the captains leave the ball to be bowled.
          const command = team ? propose(s, team.teamId) : (f.ball as unknown as (s: AnySession) => Command)(s);
          if (withFacts && team && /^AWAITING_B/.test(s.core.phase)) {
            const chosen = recommendedPlayerId(command)!;
            const before = JSON.stringify(s);
            const candidates = team.playerIds.map((id) => ({ id, ...(id === chosen ? { recommended: true as const } : {}) }));
            const cards = withCards(candidates, s, f.format, (position) => propose(position as AnySession, team.teamId));
            const matchup = pickMatchup(s, f.format);
            expect(JSON.stringify(s)).toBe(before);
            expect(cards.filter((c) => c.why).every((c) => c.id === chosen)).toBe(true);
            const why = cards.find((c) => c.id === chosen)!.why;
            const i = s.core.innings[s.core.activeInningsIndex].innings;
            const line = s.core.innings[s.core.activeInningsIndex].bowling;
            if (s.core.phase === "AWAITING_BATTER") expect(why).toBe("next in the batting order");
            else {
              bowlerPicks += 1;
              reasons.set(why ?? "none", (reasons.get(why ?? "none") ?? 0) + 1);
              const striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
              expect(matchup!.playerId).toBe(striker);
              const type = cards.find((c) => c.id === chosen)!.card!.bowlingStyle!;
              const rested = { fatigueBp: Object.fromEntries(Object.keys(s.core.fatigueBp as object).map((id) => [id, 0])) };
              const innings = (change: object, core: object = {}) => ({ ...s, core: { ...s.core, ...core, innings: s.core.innings.map((x: object, k: number) => (k === s.core.activeInningsIndex ? { ...x, ...change } : x)) } });
              const full = { bowling: Object.fromEntries(Object.entries(line as Record<string, object>).map(([id, b]) => [id, { ...b, legalBalls: 0 }])) };
              const other = (position: unknown) => recommendedPlayerId(propose(position as AnySession, team.teamId));
              // Said only of a bowler who still has overs to bowl; once they are all bowled the words must change.
              const quota = f.format === "T20" ? 24 : 60;
              const bowled = (id: string | null) => (line as Record<string, { legalBalls: number }>)[id!]?.legalBalls ?? 0;
              const open = { bowling: Object.fromEntries(Object.entries(line as Record<string, { legalBalls: number }>).map(([id, b]) => [id, b.legalBalls < quota ? { ...b, legalBalls: 0 } : b])) };
              if (why === "better bowlers kept for later") {
                const kept = other(innings(open));
                expect(kept).not.toBe(chosen);
                expect(bowled(kept)).toBeLessThan(quota);
              }
              if (why === "best of those with overs left") expect(bowled(other(innings(full)))).toBe(quota);
              // Nothing is kept for later in the last over.
              if (i.legalBalls >= quota * 5 - 6) expect(why).not.toBe("better bowlers kept for later");
              if (why === "better bowlers need a rest") {
                expect(other(innings(f.format === "RED_BALL" ? {} : full, rested))).not.toBe(chosen);
                expect(Object.values(s.core.fatigueBp as Record<string, number>).some((v) => v > 0)).toBe(true);
              }
              if (why === "your strongest bowler now" && f.format === "T20") expect(other(innings(full, rested))).toBe(chosen);
              if (why === "your fastest bowler opens") { expect(i.legalBalls).toBe(0); expect("name" in f && bowlingKind(type)).toBe("pace"); }
              // The first version of these cards gave this captain's bowlers no reason, because asking it again failed.
              if ("name" in f) expect(why).toBeTruthy();
              if (why === "best for the last five overs") expect(i.legalBalls).toBeGreaterThanOrEqual(90);
              if (why === "pace suits the newer ball") { expect(bowlingKind(type)).toBe("pace"); expect(i.ballAgeLegalBalls).toBeLessThan(120); }
              if (why === "spin suits the worn pitch") { expect(bowlingKind(type)).toBe("spin"); expect(s.core.pitch.wearPoints).toBeGreaterThan(0); }
            }
          }
          const next = execute(s, command) as unknown as AnySession & { session?: AnySession };
          s = next.session ?? next;
        }
        return { s, reasons, bowlerPicks };
      };
      const shown = play(true);
      const plain = play(false);
      expect(JSON.stringify(shown.s.events)).toBe(JSON.stringify(plain.s.events));
      expect(shown.bowlerPicks).toBeGreaterThan(20);
      // A reason is the rule, not the exception.
      expect(shown.reasons.get("none") ?? 0).toBeLessThan(shown.bowlerPicks / 2);
      expect(shown.reasons.size).toBeGreaterThan(1);
      if (f.format !== "RED_BALL") expect(shown.reasons.get("best of those with overs left") ?? 0).toBeGreaterThan(0);
    }, 300_000);
  }
});

describe("a three-tier fixture's replies", () => {
  const fixture = { launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V7_TIERED_PAGE", managedTeamId: "us", selections: [{ teamId: "us", playerIds: ["own"] }, { teamId: "them", playerIds: ["other"] }] } as never;
  const ratings = { power: 1, defence: 2, vsPace: 3, vsSpin: 4, control: 5, movement: 6 };
  const choice = (id: string) => ({ id, recommended: true, why: "your strongest bowler now", batting: { power: 1 }, card: { role: "BATTER", bowlingStyle: "FAST", bowlHand: "R", style: "ANCHOR", ratings } });
  const send = (striker: string) => (scoutMatchReply({ type: "STATE", view: { candidates: [choice("own"), choice("other")], matchup: { playerId: striker, ratings: { vsPace: 3, vsSpin: 4 }, faced: { pace: { runs: 1, balls: 2 }, spin: { runs: 0, balls: 0 } } } } } as never, fixture) as unknown as { view: { candidates: unknown[]; matchup: { ratings?: unknown } } }).view;

  it("lose the other club's card ratings, style and reason, and keep the own side's", () => {
    const view = send("own");
    expect(view.candidates[0]).toEqual(choice("own"));
    expect(view.candidates[1]).toEqual({ id: "other", recommended: true, card: { role: "BATTER", bowlingStyle: "FAST", bowlHand: "R" } });
    expect(view.matchup.ratings).toEqual({ vsPace: 3, vsSpin: 4 });
  });
  it("lose the ratings of the other club's batter on strike, and keep what the scorecard shows", () => {
    expect(send("other").matchup).toEqual({ playerId: "other", faced: { pace: { runs: 1, balls: 2 }, spin: { runs: 0, balls: 0 } } });
  });
});

describe("the selection room's order", () => {
  const player = (playerId: string, role: string, bowlingStyle: string | null, power: number, control: number) =>
    ({ playerId, role, facts: { bowlingStyle, power, control, movement: 50, defence: 0, vsPace: 0, vsSpin: 0 } }) as unknown as ClubPlayerView;
  const squad = [player("a", "Bowler", "LEG_SPIN", 30, 90), player("b", "Batter", null, 80, 99), player("c", "Bowler", "FAST", 20, 60), player("d", "Wicketkeeper", null, 60, 10), player("e", "Bowler", "MEDIUM", 40, 70)];
  const ids = (sort: Parameters<typeof sortSquad>[1], order: string[] = []) => sortSquad(squad, sort, order).map((p) => p.playerId).join("");
  it("sorts by each fact, keeps ties in squad order and puts those who do not bowl last among bowlers", () => {
    expect(ids("squad")).toBe("abcde");
    expect(ids("power")).toBe("bdeac");
    expect(ids("bowling")).toBe("ecabd");
    expect(ids("control")).toBe("aecbd");
    expect(ids("role")).toBe("dbace");
    expect(ids("order", ["e", "b"])).toBe("ebacd");
  });
});
