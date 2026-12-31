import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { careerWorld } from "../../apps/web/src/career/world-state.js";
import { fourRatings, playerScore, scoreBand, scoreOf, scoreOfLine, scoreOrder, scoreText, SCORE_ROLES } from "../../apps/web/src/world/player-score.js";
import { battingDay, bowlingDay, formWord, recentDays } from "../../apps/web/src/world/player-form.js";
import { CAREER_MODEL_ID, ballsLately, oversText, staminaCounts } from "../../apps/web/src/world/freshness.js";
import { comparePlayers, filterRows, isTired, pitchFit, showsFor, sideWarnings, sortRows, sortsFor, type Freshness, type SelectionRow } from "../../apps/web/src/selection/selection-rows.js";
import { clubPlayersView, internationalsView, playerProfileView, scoutingView, type ViewContext } from "../../apps/web/src/tiered/tiered-views.js";
import { PERSISTENT_WORLD_STATE_V26_VERSION } from "@lcxxvi/contracts/tiered";
import { createNewTieredWorldState, trueScoutedRatings, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { summarizeT20SkillAverages } from "@lcxxvi/simulation";

const players = careerWorld.players;

describe("LC_PLAYER_SCORE_V1", () => {
  it("reads the same four ratings the game shows everywhere", () => {
    for (const p of players) {
      const s = summarizeT20SkillAverages(p.skills.T20);
      expect(fourRatings(p.skills.T20)).toEqual({ batting: s.batting, bowling: s.bowling, fielding: s.fielding, keeping: s.keeping });
    }
  });

  it("is a whole number from 1 to 100 that never falls when a rating rises", () => {
    for (const role of SCORE_ROLES) for (const key of ["batting", "bowling", "fielding", "keeping"] as const) for (const base of [20, 45, 55, 65, 80]) {
      let last = 0;
      for (let n = 0; n <= 100; n += 1) {
        const s = scoreOf(role, { batting: base, bowling: base, fielding: base, keeping: base, [key]: n });
        expect(Number.isInteger(s) && s >= 1 && s <= 100).toBe(true);
        expect(s).toBeGreaterThanOrEqual(last);
        last = s;
      }
    }
    expect(scoreOf("BATTER", { batting: 100, bowling: 100, fielding: 100, keeping: 100 })).toBe(100);
    expect(scoreOf("BOWLER", { batting: 0, bowling: 0, fielding: 0, keeping: 0 })).toBe(1);
  });

  it("spreads the eight clubs' players from poor to top class", () => {
    const scores = players.map((p) => playerScore(p));
    expect(Math.min(...scores)).toBeLessThan(20);
    expect(Math.max(...scores)).toBeGreaterThan(85);
    expect(new Set(scores).size).toBeGreaterThan(50);
  });

  it("is given in words, with its band, for a screen reader", () => {
    expect(scoreText(91)).toBe("Score 91 out of 100, gun");
    expect(scoreText(12)).toBe("Score 12 out of 100, raw");
    expect(scoreText({ guess: 60, low: 41, high: 78 })).toBe("Scouted score out of 100, about 60, could be 41 to 78");
    expect(scoreText(null)).toBe("Not scouted");
    expect([85, 84, 69, 49, 29].map(scoreBand)).toEqual(["gun", "very-good", "good", "handy", "raw"]);
  });
});

describe("the score of a player a club has only scouted", () => {
  it("is exact from an exact line, a range from a range, and nothing from any other line", () => {
    expect(scoreOfLine("Batter", "Batting 64, bowling 28, fielding 50, keeping 24")).toBe(scoreOf("BATTER", { batting: 64, bowling: 28, fielding: 50, keeping: 24 }));
    expect(scoreOfLine("Wicketkeeper", "Batting 40 to 60, bowling 20 to 40, fielding 40 to 60, keeping 50 to 70")).toEqual({
      low: scoreOf("KEEPER", { batting: 40, bowling: 20, fielding: 40, keeping: 50 }), guess: 40, high: scoreOf("KEEPER", { batting: 60, bowling: 40, fielding: 60, keeping: 70 }),
    });
    for (const line of ["Not known to your club", "Not scouted", "", null, undefined]) expect(scoreOfLine("Batter", line)).toBeNull();
  });

  it("guesses inside the range, the same every time, and more tightly as the ranges narrow (item 414)", () => {
    const seen = (role: string, half: number) => {
      const r = (mid: number) => `${mid - half} to ${mid + half}`, line = `Batting ${r(60)}, bowling ${r(57)}, fielding ${r(58)}, keeping ${r(55)}`;
      const s = scoreOfLine(role, line);
      expect(scoreOfLine(role, line)).toEqual(s);
      if (s === null || typeof s === "number") throw new Error("not a scouted score");
      expect(s.low <= s.guess && s.guess <= s.high).toBe(true);
      return s;
    };
    for (const role of SCORE_ROLES) {
      const [wide, closer, close] = [10, 4, 1].map((half) => seen(role, half)) as [ReturnType<typeof seen>, ReturnType<typeof seen>, ReturnType<typeof seen>];
      expect(wide.low <= closer.low && closer.low <= close.low && close.high <= closer.high && closer.high <= wide.high).toBe(true);
      expect(wide.high - wide.low).toBeGreaterThan(close.high - close.low);
    }
  });

  it("sorts a scouted player by the best guess, beside exact scores, with unknown players last", () => {
    const scores = [{ guess: 62, low: 28, high: 96 }, 70, null, { guess: 48, low: 5, high: 91 }, 55];
    expect([...scores].sort((a, b) => scoreOrder(b) - scoreOrder(a)).map(scoreOrder)).toEqual([70, 62, 55, 48, -1]);
  });
});

const day = (runs: number, dismissed = true, ballsFaced = runs) => ({ runs, dismissed, ballsFaced });
describe("form", () => {
  it("calls good, fair and poor days by the stated rules", () => {
    expect([day(30), day(20, true, 13), day(20, true, 14), day(9), day(9, false)].map((d) => battingDay(d).mark)).toEqual([1, 1, 0, -1, 0]);
    const spell = (wickets: number, runsConceded: number, legalBalls: number) => bowlingDay({ wickets, runsConceded, legalBalls }).mark;
    expect([spell(2, 31, 24), spell(2, 32, 24), spell(0, 9, 12), spell(0, 4, 6), spell(0, 28, 24), spell(0, 27, 24), spell(1, 40, 24)]).toEqual([1, 0, 1, 0, -1, 0, 0]);
  });
  it("reads the last five, needs three, and judges an all-rounder on the side that has gone better", () => {
    const card = (runs: number, wickets: number) => ({ innings: [{ batting: { p: day(runs) }, bowling: { p: { wickets, runsConceded: 30, legalBalls: 24 } } }] });
    const cards = [card(99, 5), card(5, 0), card(5, 0), card(12, 3), card(5, 2), card(5, 3)];
    const days = recentDays(cards, "p");
    expect(days.batting.map((d) => d.text)).toEqual(["5", "5", "12", "5", "5"]);
    expect(formWord("BATTER", days)).toBe("Out of form");
    expect(formWord("BOWLER", days)).toBe("Steady");
    expect(formWord("ALLROUNDER", days)).toBe("Steady");
    expect(formWord("BATTER", recentDays(cards.slice(0, 2), "p"))).toBe("Too early");
    expect(recentDays(cards, "nobody")).toEqual({ batting: [], bowling: [] });
  });
});

const normal: Freshness = { tiredPercent: 20, level: "NORMAL_WORK", label: "Match fit", text: "A normal amount of bowling." };
const spent: Freshness = { tiredPercent: 64, level: "NEEDS_REST", label: "Needs a rest", text: "A lot of bowling lately." };
const row = (id: string, over: Partial<SelectionRow> = {}): SelectionRow => ({
  id, name: id, role: "BATTER", score: 50, batHand: "R", bowlHand: "R", bowlingStyle: null, batting: 60, bowling: 20, fielding: 50, keeping: 20, rates: null, days: null, lately: null,
  skills: { timing: 60, power: 60, defence: 60, rotation: 60, vsPace: 60, vsSpin: 60, control: 20, movement: 20, variation: 20, stamina: 20 }, ...over,
});
const bowler = (id: string, bowlingStyle: string, over: Partial<SelectionRow> = {}) => row(id, { role: "BOWLER", bowlingStyle, ...over });
describe("the selection list", () => {
  const seam = { seamBp: 7300, turnBp: 3600 };
  it("says a pitch suits only the bowlers it helps, and never a batter", () => {
    expect(pitchFit(bowler("a", "FAST"), seam)).toBe("Suits");
    expect(pitchFit(bowler("b", "LEG_SPIN"), seam)).toBe("Little help");
    expect(pitchFit(row("c"), seam)).toBeNull();
    expect(pitchFit(row("d", { bowlingStyle: "FAST" }), seam)).toBeNull();
    expect(pitchFit(bowler("e", "FAST"), null)).toBeNull();
  });
  it("sorts best first with the missing last, and lowest first for what a bowler gives away", () => {
    const sums = (runsConceded: number) => ({ label: "This season", sums: { matches: 1, runs: 0, dismissals: 0, ballsFaced: 0, wickets: 1, legalBalls: 24, runsConceded } });
    const rows = [row("a", { score: 40 }), bowler("b", "FAST", { score: 70, rates: sums(40) }), bowler("c", "OFF_SPIN", { score: 90, rates: sums(20) })];
    const ids = (sort: Parameters<typeof sortRows>[1]) => sortRows(rows, sort, ["b", "a"], seam).map((r) => r.id);
    expect(ids("score")).toEqual(["c", "b", "a"]);
    expect(ids("economy")).toEqual(["c", "b", "a"]);
    expect(ids("order")).toEqual(["b", "a", "c"]);
    expect(ids("pitch")).toEqual(["b", "c", "a"]);
    expect(filterRows(rows, "BOWLER", "pitch", [], seam).map((r) => r.id)).toEqual(["b"]);
    expect(filterRows(rows, null, "out", ["b"], seam).map((r) => r.id)).toEqual(["a", "c"]);
  });
  it("warns of no keeper, too few bowlers and a tired player, and is quiet about a sound side", () => {
    const attack = ["a", "b", "c", "d", "e"].map((id) => bowler(id, "FAST", { freshness: normal })), keeper = row("k", { role: "KEEPER", freshness: normal });
    expect(sideWarnings([...attack, keeper], ["a", "b", "c", "d", "e", "k"], true)).toEqual([]);
    expect(sideWarnings([...attack, keeper], ["a"], true)).toEqual(["No wicketkeeper is picked.", "Only 1 bowler is picked. You need 5 to get through the overs."]);
    expect(sideWarnings([...attack, { ...keeper, freshness: spent }], ["a", "b", "c", "d", "e", "k"], true)).toEqual(["Needs a rest: k."]);
  });
  it("compares two players fact by fact, and marks the better only where there is one", () => {
    const lines = comparePlayers(row("a", { score: 70 }), bowler("b", "FAST"), seam);
    expect(lines.find((l) => l.label === "Score")).toEqual({ label: "Score", a: "70", b: "50", better: "a" });
    expect(lines.find((l) => l.label === "Pitch")).toEqual({ label: "Pitch", a: "does not bowl", b: "Suits", better: null });
    expect(lines.find((l) => l.label === "Batting")!.better).toBeNull();
    expect(lines.some((l) => l.label === "Economy rate")).toBe(false);
  });
});

describe("tiredness, workload and stamina", () => {
  it("shows no freshness where no figure is given, so nothing warns of a tired player or sorts by it", () => {
    const known = row("a"), tired = row("b", { freshness: spent });
    expect(comparePlayers(known, known, null).some((l) => l.label === "Fresh")).toBe(false);
    expect(sideWarnings([known], ["a"], true).some((w) => w.startsWith("Needs"))).toBe(false);
    expect(sideWarnings([tired], ["b"], true)).toContain("Needs a rest: b.");
    // Ordinary work is not a warning, and the tired player sorts last and is filtered out.
    const busy = row("c", { freshness: normal });
    expect([isTired(normal), isTired(spent), isTired(undefined)]).toEqual([false, true, false]);
    expect(sortRows([tired, busy], "fresh", [], null).map((r) => r.id)).toEqual(["c", "b"]);
    expect(filterRows([tired, busy, known], null, "fresh", [], null).map((r) => r.id)).toEqual(["c"]);
    expect(comparePlayers(tired, busy, null).find((l) => l.label === "Tiredness")).toEqual({ label: "Tiredness", a: "64%", b: "20%", better: "b" });
    expect(sortsFor({ records: true, ground: true })).not.toContain("fresh");
    expect(showsFor({ records: true, ground: true })).not.toContain("fresh");
    // Ready for the day it counts: the same row then sorts, filters and warns.
    expect(sortsFor({ records: true, ground: true, fresh: true })).toContain("fresh");
  });
  it("counts the balls bowled in the seven days before a match, and not the match day itself", () => {
    const on = (matchDayDate: string, legalBalls: number) => ({ matchDayDate, scorecard: { innings: [{ bowling: { p: { legalBalls } } }, { bowling: {} }] } });
    const all = [on("2027-03-01", 24), on("2027-03-04", 24), on("2027-03-07", 18), on("2027-03-10", 6)];
    expect(ballsLately(all, "p", "2027-03-10")).toBe(42);
    expect(ballsLately(all, "q", "2027-03-10")).toBe(0);
    expect(ballsLately(all, "p", null)).toBeNull();
    expect([42, 6, 20, 0].map(oversText)).toEqual(["7 overs", "1 over", "3.2 overs", "0 overs"]);
  });
  it("offers stamina only for a match on the engine that uses it", () => {
    expect([staminaCounts("calibrated-t20-05"), staminaCounts(CAREER_MODEL_ID), staminaCounts(null)]).toEqual([true, false, false]);
    expect(sortsFor({ records: false, ground: true })).not.toContain("stamina");
    const lines = (on: boolean) => comparePlayers(bowler("a", "FAST"), bowler("b", "FAST"), null, on).map((l) => l.label);
    expect([lines(true).includes("Stamina"), lines(false).includes("Stamina")]).toEqual([true, false]);
  });
});

describe("hidden ratings (owner items 54 to 66 and 85)", () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
  const { world, nationPack } = verifyTieredWorldBytes(
    new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
  );
  const { state } = createNewTieredWorldState({ worldId: "world-scores", careerId: "career-scores", baseSeed: "player-scores-leak-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-17", worldStateVersion: PERSISTENT_WORLD_STATE_V26_VERSION });
  const own = new Set(world.teams.find((t) => t.teamId === "team-17")!.squadIds);
  const live = state.lifecycle.activeWorld.players;
  const ctx = (players: typeof live): ViewContext => ({ opening: { ...state, lifecycle: { ...state.lifecycle, activeWorld: { ...state.lifecycle.activeWorld, players } } } as ViewContext["opening"], progress: null, nationPack, finished: false });
  /** Everything these views send to the page. */
  const sent = (c: ViewContext) => ({
    clubs: world.teams.map((t) => clubPlayersView(c, t.teamId, null)), internationals: internationalsView(c, "team-17"), scouting: scoutingView(c),
    profiles: live.filter((_, i) => i % 9 === 0).map((p) => playerProfileView(c, p.playerId, [], null)),
  });
  const before = sent(ctx(live)), others = before.clubs.flat().filter((v) => !own.has(v.playerId));

  it("sends the page the same thing, and so the same score, for two worlds that differ only in hidden skills", () => {
    const ranges = new Map(others.map((v) => [v.playerId, [...v.ratings.matchAll(/(\d+) to (\d+)/g)].map((m) => [Number(m[1]), Number(m[2])])]));
    for (const end of [0, 1]) {
      let changed = 0;
      const players = live.map((p) => {
        const r = ranges.get(p.playerId);
        if (r?.length !== 4) return p;
        const [bat, bowl, field, keep] = r.map((x) => x[end]!) as [number, number, number, number], t = p.skills.T20!;
        const skills = { ...t, timing: bat, power: bat, defence: bat, rotation: bat, vsPace: bat, vsSpin: bat, control: bowl, movement: bowl, variation: bowl, stamina: bowl, catching: field, groundFielding: field, throwing: field, keeping: keep };
        const next = { ...p, skills: { ...p.skills, T20: skills } };
        expect(trueScoutedRatings(next)).toEqual({ batting: bat, bowling: bowl, fielding: field, keeping: keep });
        if (playerScore(next) !== playerScore(p)) changed += 1;
        return next;
      });
      expect(changed).toBeGreaterThan(300);
      expect(sent(ctx(players))).toEqual(before);
    }
  });

  it("shows a range that holds the true score, wide enough to give nothing away, and the own squad exactly", () => {
    const truth = new Map(live.map((p) => [p.playerId, playerScore(p)]));
    let atMiddle = 0;
    for (const v of others) {
      const s = scoreOfLine(v.role, v.ratings);
      if (s === null || typeof s === "number") throw new Error(`${v.name}: a hidden player's score must be a range, not ${String(s)}`);
      const { guess, low, high } = s, t = truth.get(v.playerId)!;
      expect(low <= guess && guess <= high).toBe(true);
      expect(low <= t && t <= high).toBe(true);
      expect(high - low).toBeGreaterThanOrEqual(10);
      if (guess === t) atMiddle += 1;
    }
    expect(atMiddle / others.length).toBeLessThan(0.1);
    for (const v of before.clubs.flat().filter((x) => own.has(x.playerId))) expect(scoreOfLine(v.role, v.ratings)).toBe(truth.get(v.playerId));
  });
});
