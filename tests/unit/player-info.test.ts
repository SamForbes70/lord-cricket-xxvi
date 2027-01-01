/** Owner's request 3: the words and numbers on the player card in a match and beside each player in the pickers. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { DeliveryRecorded, Player } from "@lcxxvi/contracts";
import { createT20Session, executeT20Command, fixtureAutopilotStep, sectorCategories, validateT20MatchSetup } from "@lcxxvi/simulation";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import { onFieldStudies } from "../../apps/web/src/match/pick-cards.js";
import { areaShares, battingSuggestion, bowlingSuggestion, likesText, likingOf, paceSpinText, readBatter, typeWithSpeed, weakerAgainst, type PlayerStudy } from "../../apps/web/src/match/player-study.js";
import { averagesOf, battingFigures, bowlingFigures, jobTags, jobsText, sortByNumber, suggestJobs, type SquadMember, type Totals } from "../../apps/web/src/match/squad-numbers.js";
import { scoutMatchReply } from "../../apps/web/src/match/scouted-match-view.js";

const none = () => ({ pace: { runs: 0, balls: 0 }, spin: { runs: 0, balls: 0 }, shots: [0, 0, 0, 0, 0, 0, 0, 0], runs: [0, 0, 0, 0, 0, 0, 0, 0] });
const skills = { timing: 50, power: 50, defence: 50, rotation: 50, vsPace: 60, vsSpin: 45, control: 50, movement: 50, variation: 50, stamina: 50, fielding: 50, keeping: 20 };
const study = (o: Partial<PlayerStudy> = {}): PlayerStudy => ({ role: "BATTER", batHand: "R", bowlHand: "R", bowlingStyle: null, seen: none(), ratings: skills, sectors: [100, 100, 100, 100, 100, 100, 100, 100], ...o });

describe("what a batter likes", () => {
  it("shares the eight sectors between off, leg, straight and behind, and names the most and least", () => {
    const leg = [100, 100, 100, 150, 150, 300, 300, 100];
    expect(Object.values(areaShares(leg)).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(likingOf(leg)).toMatchObject({ most: "leg", even: false });
    expect(likesText(readBatter(study({ sectors: leg }))).likes).toBe("The leg side: 46 shots in 100.");
    expect(likesText(readBatter(study())).likes).toContain("no favourite side");
  });
  it("suggests the line which really sends the fewest shots there, by the engine's own weights", () => {
    const share = (sectors: number[], area: number[], line: string) => {
      const cats = sectorCategories({ batting: { shotSectorWeights: sectors }, bowling: { line } } as unknown as Parameters<typeof sectorCategories>[0]) as unknown as { baseWeight?: number; weight?: number }[];
      const w = cats.map((c) => Number(c.baseWeight ?? c.weight ?? Object.values(c).find((v) => typeof v === "number")));
      return area.reduce((n, i) => n + w[i]!, 0) / w.reduce((a, b) => a + b, 0);
    };
    for (const [area, plan] of [[[5, 6], "Channel"], [[1, 2], "Stumps"], [[3, 4], "Channel"], [[0, 7], "Stumps"]] as const) {
      const sectors = Array.from({ length: 8 }, (_, i) => ((area as readonly number[]).includes(i) ? 900 : 400));
      expect(bowlingSuggestion(study({ sectors }), null)).toContain(`Use the ${plan} plan`);
      const [good, bad] = plan === "Channel" ? ["OFF", "STUMPS"] : ["STUMPS", "OFF"];
      expect(share(sectors, [...area], good!)).toBeLessThan(share(sectors, [...area], bad!));
    }
  });
  it("compares pace with spin, and says so when there is nothing in it", () => {
    expect(weakerAgainst(study())).toBe("spin");
    expect(paceSpinText(study())).toBe("Prefers pace 60 to spin 45.");
    expect(paceSpinText(study({ ratings: { ...skills, vsSpin: 58 } }))).toBe("No real difference: pace 60, spin 58.");
    expect(bowlingSuggestion(study(), "LEG_SPIN")).toContain("Keep spin on");
    expect(bowlingSuggestion(study(), "FAST")).toContain("Bring on spin");
    expect(battingSuggestion("FAST", study(), "Ann")).toContain("Ann is stronger against pace");
    expect(battingSuggestion("LEG_SPIN", study(), "Ann")).toContain("Cautious");
  });
  it("judges another club's batter only from the balls seen, and only once there are enough", () => {
    const hidden = (shots: number[]): PlayerStudy => { const { ratings: _s, sectors: _w, ...rest } = study({ seen: { ...none(), shots, pace: { runs: 9, balls: 11 } } }); void _s; void _w; return rest; };
    expect(likesText(readBatter(hidden([0, 1, 0, 0, 0, 0, 0, 0]))).likes).toBe("Too early to say: 1 shot seen.");
    expect(bowlingSuggestion(hidden([0, 1, 0, 0, 0, 0, 0, 0]), "FAST")).toBe("Start with the Channel plan and watch where this batter hits.");
    const seen = hidden([0, 1, 1, 1, 1, 5, 5, 0]);
    expect(likesText(readBatter(seen)).likes).toBe("The leg side: 71 shots in 100, so far.");
    expect(paceSpinText(seen)).toBe("Seen this match: 9 off 11 balls of pace, none of spin.");
    // No word about hitting power or a weaker type: neither is known.
    expect(bowlingSuggestion(seen, "FAST")).toBe("Use the Channel plan: it draws fewer shots to the leg side.");
  });
  it("leaves a place for a bowling speed and shows none until there is one", () => {
    expect(typeWithSpeed(study({ bowlingStyle: "FAST" }))).toBe("Pace: right-arm fast");
    expect(typeWithSpeed(study({ bowlingStyle: "FAST", speed: "quick" }))).toBe("Pace: right-arm fast, quick");
  });
});

describe("the players in the middle", () => {
  const world = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
  const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
  const raw = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
  it("carry their own ratings and the match's recorded balls, and the session is not changed", () => {
    let s = createT20Session(validateT20MatchSetup(raw, world, manifest));
    for (let n = 0; n < 150 || s.core.phase !== "READY"; n += 1) { const team = s.setup.teams.find((t) => proposeOpponentT20Command(s, t.teamId) !== null); const c = team ? proposeOpponentT20Command(s, team.teamId) : fixtureAutopilotStep(s); const next = executeT20Command(s, c as never) as unknown as { session?: typeof s }; s = next.session ?? (next as unknown as typeof s); }
    const before = JSON.stringify(s);
    const studies = onFieldStudies(s as never, "T20");
    expect(JSON.stringify(s)).toBe(before);
    expect(Object.keys(studies).length).toBe(3);
    const all = new Map(s.setup.teams.flatMap((t) => t.xi as readonly Player[]).map((p) => [p.playerId, p]));
    const balls = s.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as { event: DeliveryRecorded }).event);
    for (const [id, one] of Object.entries(studies)) {
      expect(one.sectors).toEqual(all.get(id)!.shotSectorWeights);
      expect(one.ratings!.vsPace).toBe(all.get(id)!.skills.T20!.vsPace);
      const faced = balls.filter((d) => d.strikerId === id && (d.legality === "LEGAL" || d.legality === "NO_BALL"));
      expect(one.seen.pace.balls + one.seen.spin.balls).toBe(faced.length);
      expect(one.seen.pace.runs + one.seen.spin.runs).toBe(faced.reduce((a, d) => a + d.batRuns, 0));
      expect(one.seen.shots.reduce((a, b) => a + b, 0)).toBe(faced.filter((d) => d.shotSector !== null).length);
    }
  });
  it("lose ratings, style and favourite areas when they are the other club's in a three-tier fixture", () => {
    const fixture = { launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED", managedTeamId: "a", selections: [{ teamId: "a", playerIds: ["own"] }, { teamId: "b", playerIds: ["other"] }] } as never;
    const full = study({ style: "ANCHOR" });
    const { studies } = (scoutMatchReply({ type: "STATE", view: { candidates: [], studies: { own: full, other: full } } } as never, fixture) as unknown as { view: { studies: Record<string, PlayerStudy> } }).view;
    expect(studies.own).toEqual(full);
    expect(studies.other).toEqual({ role: "BATTER", batHand: "R", bowlHand: "R", bowlingStyle: null, seen: none() });
  });
});

describe("the numbers beside each player", () => {
  const base = { timing: 50, power: 50, defence: 50, rotation: 50, vsPace: 50, vsSpin: 50, control: 50, movement: 50, variation: 50, stamina: 50 };
  const p = (playerId: string, o: Partial<typeof base> = {}, bowlingStyle: string | null = null): SquadMember => ({ playerId, role: bowlingStyle ? "BOWLER" : "BATTER", bowlingStyle, skills: { ...base, ...o } });
  const eleven = [
    p("a", { vsPace: 80 }), p("b", { vsPace: 75 }), p("c", { power: 90 }), p("d", { power: 85 }), p("e", { vsSpin: 80 }), p("f"), p("g"),
    p("h", { timing: 20, movement: 80 }, "FAST"), p("i", { timing: 20, movement: 75 }, "MEDIUM"), p("j", { timing: 20 }, "FAST"), p("k", { timing: 20 }, "LEG_SPIN"),
  ];
  it("suggests two openers, two finishers and who bowls when, whatever order the players come in", () => {
    const jobs = suggestJobs(eleven, "T20");
    expect([...jobs].filter(([, j]) => j.bat === "Opener").map(([id]) => id)).toEqual(["a", "b"]);
    expect([...jobs].filter(([, j]) => j.bat === "Finisher").map(([id]) => id)).toEqual(["c", "d"]);
    expect(["h", "i", "j", "k", "e"].map((id) => jobTags(jobs.get(id)).join())).toEqual(["Bowls new ball", "Bowls new ball", "Bowls last overs", "Bowls middle overs", "Middle order"]);
    expect(jobsText({ bat: "Finisher", bowl: "Bowls last overs" })).toBe("Finisher, bowls last overs");
    const turned = suggestJobs([...eleven].reverse(), "T20");
    for (const [id, j] of jobs) expect(turned.get(id)).toEqual(j);
    const red = suggestJobs(eleven, "RED_BALL");
    expect([...red.values()].some((j) => j.bat === "Finisher")).toBe(false);
    expect([red.get("j")!.bowl, red.get("k")!.bowl]).toEqual(["Bowls first change", "Bowls old ball"]);
  });
  it("works out averages, and says none rather than dividing by nothing", () => {
    const t: Totals = { matches: 4, runs: 123, dismissals: 4, ballsFaced: 92, wickets: 0, legalBalls: 0, runsConceded: 0 };
    expect(battingFigures(t)).toBe("123 runs, average 30.8, strike rate 134");
    expect(bowlingFigures(t)).toBeNull();
    expect(battingFigures({ ...t, dismissals: 0 })).toBe("123 runs, no average yet, not out, strike rate 134");
    expect(bowlingFigures({ ...t, wickets: 1, legalBalls: 24, runsConceded: 30 })).toBe("1 wicket, average 30.0, economy 7.5");
    expect(averagesOf({ ...t, ballsFaced: 0, dismissals: 0 })).toEqual({ battingAverage: null, strikeRate: null, bowlingAverage: null, economy: null });
  });
  it("sorts best first, or lowest first for a bowler's averages, with nobody's missing number on top", () => {
    const rows = [{ id: "x", v: 3 }, { id: "y", v: null }, { id: "z", v: 9 }, { id: "w", v: 3 }];
    expect(sortByNumber(rows, (r) => r.v).map((r) => r.id).join("")).toBe("zxwy");
    expect(sortByNumber(rows, (r) => r.v, true).map((r) => r.id).join("")).toBe("xwzy");
  });
});
