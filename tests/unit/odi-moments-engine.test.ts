/**
 * ADR 052, LC_ODI_MATCH_V2 with LC_ODI_SETUP_V3: a one-day match with one unusual moment that counts. The draw, the figures and
 * the words are in moment-consequences.test.ts; the measured effect is in docs/pavilion/step13/MOMENT_CONSEQUENCES_ODI.md.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { adviseODICaptain, compileODIBattingDirectives } from "@lcxxvi/ai";
import { LimitedOversMomentEventSchema, ODIMatchSetupRequestV3Schema, type LimitedOversMomentEvent, type MatchMomentId, type MatchMomentSetup, type PlannedMoment, type WorldPack } from "@lcxxvi/contracts";
import { CALIBRATED_ODI_01_MODEL_HASH, MODEL_PACK_SHA256, suggestedEleven } from "@lcxxvi/data";
import { consequenceOf, singleMatchMoment } from "@lcxxvi/data/moments";
import {
  applyODIFixtureResolution, createODISession, executeODICommand, inningsResources, odiBallConditions, odiBallLimit, odiBattingPlanV2, odiEventChainManifest,
  odiFixtureAutopilotStep, odiFixtureAutopilotStepV2, projectODIScorecard, rainBowlerLimitBalls, rehydrateODISession, replayODIEvents, resimulateODICommands,
  revisedTarget, validateODIMatchSetup, validateODIMomentResearchSetup, type ODISession,
} from "@lcxxvi/simulation";
import { matchSituation, projectMatchCommentary } from "@lcxxvi/projections";
import { overContext, wicketContext } from "../../packages/projections/src/commentary-context.js";
import { inspectDelivery } from "@lcxxvi/simulation/inspector";
import { tacticalODIStep } from "../../apps/batch/src/tactical-match.js";
import { BASELINE_CASES, baselineMatch, sessionSha256 } from "../../scripts/moments/odi-baseline.js";

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json"), world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")) as unknown;
const template = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8")) as { setup: object; modelHash: string };
const TEAMS = ["team-01", "team-02"], GROUND = "ground-01";
const momentOf = (matchId: string, exempt: MatchMomentSetup["exempt"] = null) => singleMatchMoment({ matchId, format: "ODI", ground: GROUND, teams: TEAMS.map((id) => ({ id })) }, exempt);
const request = (matchId: string, moment: unknown = momentOf(matchId)) => ({
  ...structuredClone(template), setupVersion: "LC_ODI_SETUP_V3", modelHash: CALIBRATED_ODI_01_MODEL_HASH, moment,
  setup: { ...template.setup, matchId, seed: `seed-${matchId}`, teamIds: TEAMS, groundId: GROUND, modelId: "calibrated-odi-01" },
  selectedTeams: TEAMS.map((teamId) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => world.players.find((p) => p.playerId === id)!), "ODI") })),
});
const setupOf = (matchId: string, moment?: unknown) => validateODIMatchSetup(request(matchId, moment), bytes, manifest);
const plan = (id: MatchMomentId, innings: 0 | 1, over: number): PlannedMoment => ({ id, innings, over, consequence: consequenceOf(id, "ODI") });
const trial = (planned: PlannedMoment | null) => createODISession(validateODIMomentResearchSetup(request("odi-moment-trial"), bytes, manifest, planned));
/** The first match name of the usual kind whose moment is one of these, in this innings. */
function matchWith(ids: readonly MatchMomentId[], innings: 0 | 1): string {
  for (let i = 0; i < 50_000; i += 1) { const id = `match-${i.toString(16).padStart(24, "0")}`, p = momentOf(id).planned; if (p && ids.includes(p.id) && p.innings === innings) return id; }
  throw new Error("NO_MATCH");
}
const inn = (s: ODISession) => s.core.innings[s.core.activeInningsIndex]!.innings;
type Step = (s: ODISession) => Parameters<typeof executeODICommand>[1];
function play(s: ODISession, step: Step = tacticalODIStep, until: (s: ODISession) => boolean = () => false): ODISession {
  for (let n = 0; s.core.phase !== "COMPLETE" && !until(s); n += 1) { if (n > 2000) throw new Error("NO_PROGRESS"); s = executeODICommand(s, step(s)).session; }
  return s;
}
/** One exact ball: these runs off the bat (0, 1, 4 or 6), or bowled. */
function ball(s: ODISession, runs: 0 | 1 | 4 | 6 | "W"): ODISession {
  while (s.core.phase !== "READY") s = executeODICommand(s, odiFixtureAutopilotStep(s)).session;
  const i = inn(s), out = runs === "W", r = out ? 0 : runs, boundary = r === 4 ? "FOUR" : r === 6 ? "SIX" : "NONE", run = r === 1 ? 1 : 0, north = i.northBatterId, south = i.southBatterId;
  return applyODIFixtureResolution(s, {
    stage: "DELIVERY", legality: "LEGAL", batRuns: r, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, completedRuns: run, attemptedRuns: run, boundary,
    dismissal: out ? { kind: "BOWLED", playerId: i.strikerEnd === "NORTH" ? north : south, fielderId: null, wicketEnd: i.strikerEnd } : null,
    endsAfter: out ? { north: i.strikerEnd === "NORTH" ? null : north, south: i.strikerEnd === "SOUTH" ? null : south } : run ? { north: south, south: north } : { north, south },
    batContact: r > 0, attemptedStroke: true, shotSector: r > 0 ? 0 : null, trajectory: r > 0 ? "GROUND" : null, executedLength: "GOOD", fieldOutcome: "NONE", elapsedSeconds: 40,
  });
}
type Runs = Parameters<typeof ball>[1];
const over = (s: ODISession, runs: readonly Runs[]) => runs.reduce(ball, s);
const DOTS: readonly Runs[] = [0, 0, 0, 0, 0, 0], FIVE: readonly Runs[] = [1, 0, 4, 0, 0, 0];
const overs = (s: ODISession, n: number, runs = FIVE) => { for (let k = 0; k < n; k += 1) s = over(s, runs); return s; };
/** Ten wickets in ten balls. */
const allOut = (s: ODISession) => { const innings = s.core.activeInningsIndex; while (s.core.activeInningsIndex === innings && s.core.phase !== "COMPLETE") s = ball(s, "W"); return s; };
const moments = (s: ODISession) => s.events.filter((e) => e.type === "MOMENT_OCCURRED").map((e) => LimitedOversMomentEventSchema.parse(e.payload));

describe("every other one-day match", () => {
  const recorded = JSON.parse(readFileSync("tests/fixtures/odi/moments-baseline-6a51149.json", "utf8")) as Record<string, { events: number; sha256: string }>;
  it.each(BASELINE_CASES)("$caseId, $model with $driver, is what it was before this engine, to the last byte", (c) => {
    const s = baselineMatch(c);
    expect({ events: s.events.length, sha256: sessionSha256(s) }).toEqual(recorded[c.caseId]);
    expect(s.executionManifest.engine).toBe("LC_ODI_MATCH_V1");
    expect(Object.hasOwn(s.core, "moment") || Object.hasOwn(s.setup, "moment")).toBe(false);
  });
  it("plays ball for ball the same with a V3 set-up that has no moment", () => {
    const { moment, ...rest } = request("odi-moment-trial"), v2 = play(createODISession(validateODIMatchSetup({ ...rest, setupVersion: "LC_ODI_SETUP_V2" }, bytes, manifest))), v3 = play(trial(null));
    expect(moment).toMatchObject({ planned: null });
    expect([v3.executionManifest.engine, v3.core.moment]).toEqual(["LC_ODI_MATCH_V2", null]);
    expect(v3.events.map((e) => e.payload)).toEqual(v2.events.map((e) => e.payload));
  });
});

describe("LC_ODI_SETUP_V3", () => {
  const matchId = matchWith(["toast"], 0);
  it("takes the match's own moment and refuses any other", () => {
    const own = momentOf(matchId), planned = own.planned!, frozen = setupOf(matchId);
    expect(frozen).toMatchObject({ setupVersion: "LC_ODI_SETUP_V3", moment: own });
    expect(Object.isFrozen((frozen as { moment: MatchMomentSetup }).moment.planned!.consequence)).toBe(true);
    const other = [
      { ...own, planned: null }, { ...own, exempt: "COMPUTER_CLUBS" }, momentOf(matchWith(["dog"], 0)),
      { ...own, planned: { ...planned, over: planned.over + 1 } }, { ...own, planned: { ...planned, innings: 1 } }, { ...own, planned: { ...planned, id: "lights" } },
      { ...own, planned: { ...planned, consequence: { ...planned.consequence, oversLost: 2 } } }, { ...own, planned: { ...planned, consequence: { ...planned.consequence, restBp: 1 } } },
    ];
    for (const moment of other) expect(() => setupOf(matchId, moment)).toThrow("the moment is not this match's");
    expect(() => setupOf("odi-no-moment", own)).toThrow("the moment is not this match's");
    expect(setupOf(matchId, momentOf(matchId, "COMPUTER_CLUBS"))).toMatchObject({ moment: { exempt: "COMPUTER_CLUBS", planned: null } });
  });
  it("needs the entry, belongs to calibrated-odi-01, and is the only version with a moment", () => {
    const { moment, ...without } = request(matchId);
    expect(() => validateODIMatchSetup(without, bytes, manifest)).toThrow();
    for (const setupVersion of ["LC_ODI_SETUP_V1", "LC_ODI_SETUP_V2"]) expect(() => validateODIMatchSetup({ ...without, setupVersion, moment }, bytes, manifest)).toThrow();
    expect(() => validateODIMatchSetup({ ...request(matchId), modelHash: MODEL_PACK_SHA256, setup: { ...request(matchId).setup, modelId: "synthetic-alpha-01" } }, bytes, manifest)).toThrow("unsupported gameplay model");
    expect(ODIMatchSetupRequestV3Schema.safeParse({ ...request(matchId), extra: 1 }).success).toBe(false);
  });
});

describe("LC_ODI_MATCH_V2", () => {
  it.each([[["toast"], 0], [["toast", "lights"], 1], [["dog", "sprinklers"], 1]] as const)("plays, replays, resimulates and opens again a match with %s in innings %i", (ids, innings) => {
    const matchId = matchWith(ids, innings), planned = momentOf(matchId).planned!, s = play(createODISession(setupOf(matchId)));
    expect(sessionSha256(play(createODISession(setupOf(matchId))))).toBe(sessionSha256(s));
    const [m] = moments(s);
    expect(moments(s)).toHaveLength(1);
    expect(m).toMatchObject({ id: planned.id, innings, consequence: planned.consequence });
    expect(m!.over).toBeGreaterThanOrEqual(planned.over);
    expect(replayODIEvents(s.setup, s.events, odiEventChainManifest(s)).core).toEqual(s.core);
    resimulateODICommands(s);
    const saved = JSON.parse(JSON.stringify(s)) as ODISession;
    expect(rehydrateODISession(saved, bytes, manifest).lastEventHash).toBe(s.lastEventHash);
    const changed = structuredClone(saved) as unknown as { setup: { moment: { planned: { over: number } | null } } };
    changed.setup.moment.planned = null;
    expect(() => rehydrateODISession(changed, bytes, manifest)).toThrow("the moment is not this match's");
    // The moment can be neither left out nor given twice.
    const at = s.events.findIndex((e) => e.type === "MOMENT_OCCURRED");
    expect(s.events[at - 1]!.type).toBe("OVER_COMPLETED");
    expect(() => replayODIEvents(s.setup, s.events.filter((_, k) => k !== at))).toThrow("LC_ODI_REPLAY");
    // The inspector builds the same ball as the engine did, wet or dry.
    const next = s.events.findIndex((e, k) => k > at && e.type === "DELIVERY_RECORDED");
    expect(inspectDelivery(s, s.events[next]!.sequence).status).toBe("VERIFIED");
  });
  it("does not let a trial's moment be saved and opened again", () => {
    const s = play(trial(plan("bees", 0, 8)), odiFixtureAutopilotStep, (x) => x.core.moment != null);
    expect(() => rehydrateODISession(JSON.parse(JSON.stringify(s)), bytes, manifest)).toThrow("the moment is not this match's");
  });

  it("rest: gives every player the stamina back, and nothing else changes", () => {
    const before = overs(trial(null), 8), after = overs(trial(plan("bees", 0, 8)), 8), rest = consequenceOf("bees", "ODI").restBp;
    expect(rest).toBeGreaterThan(0);
    expect(Object.values(before.core.fatigueBp).some((bp) => bp > 0)).toBe(true);
    expect(after.core.fatigueBp).toEqual(Object.fromEntries(Object.entries(before.core.fatigueBp).map(([id, bp]) => [id, Math.max(0, bp - rest)])));
    expect(after.core.innings).toEqual(before.core.innings);
    expect(after.core.pitch).toEqual(before.core.pitch);
    expect(after.core.moment).toMatchObject({ over: 8, ballLimits: [300, 300], target: null });
  });
  it("damp: less help for seam and spin for three overs of this innings, from the pitch as it was", () => {
    const { dampBp, dampOvers } = consequenceOf("dog", "ODI");
    let s = overs(trial(plan("dog", 0, 8)), 7), plain = overs(trial(null), 7);
    const less = (x: ODISession) => ({ seamBp: Math.max(0, x.core.pitch.seamBp - dampBp), turnBp: Math.max(0, x.core.pitch.turnBp - dampBp) }), dry = (x: ODISession) => ({ seamBp: x.core.pitch.seamBp, turnBp: x.core.pitch.turnBp });
    expect(dampOvers).toBe(3);
    expect(odiBallConditions(s)).toEqual(dry(s));
    // Balls 48 to 65, overs 9 to 11, are wet; ball 66 is dry again.
    s = over(s, FIVE); plain = over(plain, FIVE);
    for (let n = 48; n < 66; n += 1) {
      expect([inn(s).legalBalls, odiBallConditions(s)]).toEqual([n, less(plain)]);
      s = ball(s, 0); plain = ball(plain, 0);
      expect(s.core.pitch).toEqual(plain.core.pitch);
    }
    expect([inn(s).legalBalls, odiBallConditions(s)]).toEqual([66, dry(plain)]);
    // A wet ball does not carry over to the other side's innings.
    const wet = allOut(overs(trial(plan("dog", 0, 8)), 8));
    expect(wet.core.activeInningsIndex).toBe(1);
    expect(odiBallConditions(wet)).toEqual(dry(wet));
  });
  it("scuffed pitch: more help for spin for the rest of the match", () => {
    const before = overs(trial(null), 8), after = overs(trial(plan("car", 0, 8)), 8), { scuffBp } = consequenceOf("car", "ODI");
    expect(after.core.pitch).toEqual({ ...before.core.pitch, turnBp: Math.min(10000, before.core.pitch.turnBp + scuffBp) });
    const next = allOut(after);
    expect(next.core.activeInningsIndex).toBe(1);
    expect(odiBallConditions(next).turnBp).toBeGreaterThanOrEqual(after.core.pitch.turnBp);
  });
  it("the gentle ones: an event, and no change at all", () => {
    const before = overs(trial(null), 8), after = overs(trial(plan("wombat", 0, 8)), 8);
    expect(moments(after)).toHaveLength(1);
    expect({ ...after.core, moment: null, setupHash: "" }).toEqual({ ...before.core, moment: null, setupHash: "" });
  });

  it("overs lost in the first innings: 47 overs a side, the plain target, and no bowler over his ten", () => {
    let s = overs(trial(plan("toast", 0, 8)), 8);
    expect(s.core.moment).toMatchObject({ over: 8, ballLimits: [282, 282], target: null });
    s = overs(s, 38);
    expect([s.core.activeInningsIndex, inn(s).legalBalls]).toEqual([0, 276]);
    s = over(s, [1, 0, 4, 0, 0, "W"]);
    // The last ball took a wicket, and no new batter is asked for.
    expect(s.core.innings[0]!.innings).toMatchObject({ legalBalls: 282, complete: true, runs: 235 });
    expect([s.core.activeInningsIndex, inn(s).targetToWin, odiBallLimit(s, 1)]).toEqual([1, 236, 282]);
    s = overs(s, 47, [1, 0, 0, 0, 0, 0]);
    expect(s.core.phase).toBe("COMPLETE");
    expect(s.core.innings[1]!.innings).toMatchObject({ legalBalls: 282, complete: true });
    expect(s.core.result).toMatchObject({ kind: "WIN", winnerTeamId: s.core.battingFirstId, marginType: "RUNS", marginRuns: 188, completionReason: "CHASE_COMPLETE_SHORT" });
    // Ten overs is a fifth of 47, rounded up, by the rain engine's rule: the ledger's own limit.
    expect([300, 282].map(rainBowlerLimitBalls)).toEqual([60, 60]);
    for (const l of s.core.innings) expect(Math.max(...Object.values(l.bowling).map((b) => b.legalBalls))).toBeLessThanOrEqual(60);
  });
  it("overs lost in a chase: the chasing side only, with the rain table's target, to a win, a tie or a defeat", () => {
    const start = overs(allOut(overs(trial(plan("toast", 1, 10)), 40)), 10), runs = start.core.innings[0]!.innings.runs;
    const expected = revisedTarget("ODI", runs, inningsResources("ODI", 300, []), inningsResources("ODI", 300, [{ ballsBowled: 60, wicketsLost: 0, ballsLost: 18 }]));
    expect(runs).toBe(200);
    expect(start.core.moment).toMatchObject({ over: 10, ballLimits: [300, 282], target: { before: 201, after: expected } });
    expect(expected).toBeLessThan(201);
    expect(inn(start)).toMatchObject({ targetToWin: expected, complete: false });
    // Both sides know the target, and the side that lost no overs keeps its fifty.
    expect([0, 1].map((n) => odiBallLimit(start, n))).toEqual([300, 282]);
    let s = start;
    while (inn(s).legalBalls < 276) s = over(s, inn(s).runs + 5 < expected - 6 ? FIVE : DOTS);
    const need = expected - inn(s).runs;
    while (inn(s).runs < expected - 6) s = ball(s, 1);
    expect(need).toBeGreaterThan(6);
    const won = ball(s, 6);
    expect(won.core.result).toMatchObject({ kind: "WIN", winnerTeamId: inn(start).battingTeamId, marginType: "WICKETS" });
    const finish = (last: readonly Runs[]) => { let x = s; for (const r of last) if (x.core.phase !== "COMPLETE") x = ball(x, r); while (x.core.phase !== "COMPLETE") x = ball(x, 0); return x; };
    const tied = finish([1, 4]), lost = finish([1]);
    expect([tied.core.result, inn(tied).legalBalls]).toEqual([expect.objectContaining({ kind: "TIE", completionReason: "CHASE_COMPLETE_LEVEL" }), 282]);
    expect(lost.core.result).toMatchObject({ kind: "WIN", winnerTeamId: s.core.battingFirstId, marginType: "RUNS", marginRuns: 4 });
    for (const x of [won, tied, lost]) { expect(projectODIScorecard(x).innings[1]!.targetToWin).toBe(expected); expect(replayODIEvents(x.setup, x.events, odiEventChainManifest(x)).core).toEqual(x.core); }
  });

  it("waits for the new batter, and then has its over late rather than never", () => {
    let s = overs(trial(plan("bees", 0, 8)), 7);
    s = over(s, [0, 0, 0, 0, 0, "W"]);
    expect(s.core.moment).toBeNull();
    expect(overs(s, 1).core.moment).toMatchObject({ over: 9 });
  });
  it("keeps out of the closing overs of a chase: twelve or fewer to win, the last two overs, or either once the overs are gone", () => {
    const chase = (id: MatchMomentId, at: number, first: number) => overs(allOut(overs(trial(plan(id, 1, at)), first)), at - 1);
    // 51 to win, 35 of them made in seven overs: the eighth leaves 12, or 13.
    const near = overs(allOut(overs(trial(plan("bees", 1, 8)), 10)), 7);
    expect(inn(near).targetToWin).toBe(51);
    const twelve = over(near, [4, 0, 0, 0, 0, 0]);
    expect(51 - inn(twelve).runs).toBe(12);
    expect(twelve.core.moment).toBeNull();
    expect(over(near, [1, 1, 1, 0, 0, 0]).core.moment).toMatchObject({ over: 8 });
    expect(over(twelve, DOTS).core.moment).toBeNull();
    // The rain table would leave twelve or fewer, so the toast does not burn.
    const table = chase("toast", 20, 24), left = (x: ODISession) => inn(x).targetToWin! - inn(x).runs;
    const close = over(table, [4, 4, 4, 0, 0, 0]);
    expect(left(close)).toBeGreaterThan(12);
    expect(close.core.moment).toBeNull();
    // Two overs left, or three with three of them to be lost.
    const slow = (id: MatchMomentId, o: number) => overs(allOut(overs(trial(plan(id, 1, o)), 30, [6, 6, 0, 0, 0, 0])), o, [1, 0, 0, 0, 0, 0]);
    expect([47, 48].map((o) => slow("bees", o).core.moment?.over ?? null)).toEqual([47, null]);
    expect([44, 45].map((o) => slow("toast", o).core.moment?.over ?? null)).toEqual([44, null]);
  }, 60_000);
  it("does not end a first innings either", () => {
    expect([46, 47].map((o) => overs(trial(plan("toast", 0, o)), o, DOTS).core.moment?.ballLimits ?? null)).toEqual([[282, 282], null]);
  });
});

describe("the computer's captains with fewer overs", () => {
  it.each([["the fixture captain", odiFixtureAutopilotStep], ["the fixture captain V2", odiFixtureAutopilotStepV2], ["the tactical captain", tacticalODIStep]] as const)("%s bowls out both short innings by the rules", (_, step) => {
    for (const planned of [plan("toast", 0, 12), plan("toast", 1, 12)]) {
      const s = play(trial(planned), step), [m] = moments(s) as [LimitedOversMomentEvent];
      expect(s.core.phase).toBe("COMPLETE");
      s.core.innings.forEach((l, n) => {
        expect(l.innings.legalBalls).toBeLessThanOrEqual(m.ballLimits[n]!);
        if (l.innings.wickets < 10 && l.innings.targetToWin === null) expect(l.innings.legalBalls).toBe(m.ballLimits[n]);
        expect(Math.max(...Object.values(l.bowling).map((b) => b.legalBalls))).toBeLessThanOrEqual(60);
      });
    }
  });
  it("read the number of balls left, and are what they were with a full innings", () => {
    const params = { powerplayAggression: 1, middleAggression: 2, bowling: "BEST" } as const, bat = { inningsLegalBalls: 228, inningsRuns: 180, wicketsLost: 3, targetToWin: null };
    expect(odiBattingPlanV2({ ...bat, ballLimit: 300 }, params)).toEqual(odiBattingPlanV2(bat, params));
    expect([300, 282].map((ballLimit) => odiBattingPlanV2({ ...bat, ballLimit }, params).aggression)).toEqual([2, 4]);
    const view = { ...bat, availableBatters: 7, strikerHand: "R" as const, outfieldIds: Array.from({ length: 9 }, (_, i) => `p${i}`), bowlingCandidates: [] };
    expect(adviseODICaptain({ ...view, ballLimit: 300 })).toEqual(adviseODICaptain(view));
    expect([300, 282].map((ballLimit) => adviseODICaptain({ ...view, ballLimit }).aggression)).toEqual([2, 4]);
    // Fewer balls for the same runs is a higher rate: 85 from 72 balls is 7.1 an over, and from 54 it is 9.4.
    expect([300, 282].map((ballLimit) => adviseODICaptain({ ...view, targetToWin: 265, ballLimit }).aggression)).toEqual([2, 3]);
    const orders = (inningsLegalBalls: number, ballLimit?: number) => compileODIBattingDirectives({ strikerId: "a", partnerId: "b", strikerSkills: null, partnerSkills: null, bowlerId: "c", oppositionBowlers: [], oppositionKeeperId: null, inningsLegalBalls, ...(ballLimit ? { ballLimit } : {}) },
      { batters: { a: { tempo: { preset: null, levels: [0, 0, 0] }, strike: null } }, target: null, seeOff: null } as unknown as Parameters<typeof compileODIBattingDirectives>[1], { aggression: 3, intent: "NORMAL" }).aggression;
    expect([orders(276), orders(276, 282), orders(294)]).toEqual([0, 3, 3]);
  });
});

describe("what the page reads", () => {
  const feed = (s: ODISession) => projectMatchCommentary({ format: "ODI", events: s.events, teamIds: TEAMS as [string, string], playerNames: {}, teamNames: {} }).entries;
  it("the commentary says how many overs are left and what is needed after overs are lost", () => {
    const first = allOut(overs(trial(plan("toast", 0, 8)), 9)), entry = feed(first).find((e) => e.eventType === "MOMENT_OCCURRED")!;
    expect(entry.text).toBe("3 overs lost: 47 overs a side.");
    expect(feed(first).filter((e) => e.eventType === "INNINGS_STARTED").at(-1)!.text).toContain("47 overs");
    const chase = overs(allOut(overs(trial(plan("toast", 1, 10)), 40)), 11), m = moments(chase)[0]!;
    expect(feed(chase).find((e) => e.eventType === "MOMENT_OCCURRED")!.text).toContain(`now need ${m.target!.after} to win from 47 overs.`);
    expect(feed(chase).filter((e) => e.eventType === "OVER_COMPLETED").at(-1)!.text).toContain(`${m.target!.after - inn(chase).runs}`);
    // A moment that takes no overs is told by the page alone.
    expect(feed(overs(trial(plan("bees", 0, 8)), 9)).some((e) => e.eventType === "MOMENT_OCCURRED")).toBe(false);
  });
  it("the situation and the context lines count from the balls the innings has, and are as they were without it", () => {
    const at = { format: "ODI" as const, runs: 200, wickets: 4, legalBalls: 222, targetToWin: 260, lastWicket: null, partnershipKnown: false, matchComplete: false };
    expect([undefined, 300, 282].map((ballLimit) => matchSituation({ ...at, ...(ballLimit ? { ballLimit } : {}) })!.ballsLeft)).toEqual([78, 78, 60]);
    const line = { format: "ODI" as const, overs: [{ runs: 5, wickets: 0 }], runs: 180, legalBalls: 222, targetToWin: null, bowlerName: "B", bowlerFigures: "", bowlerLegalBalls: 30, ballsSinceBoundary: 1 };
    expect([overContext(line), overContext({ ...line, ballLimit: 282 })?.slot]).toEqual([null, "deathOvers"]);
    const wicket = { format: "ODI" as const, standRuns: 2, standBalls: 5, runs: 200, wickets: 4, legalBalls: 222, targetToWin: 260 };
    expect([wicketContext(wicket), wicketContext({ ...wicket, ballLimit: 282 })?.text]).toEqual([null, "The new batter comes in with 60 needed from 60 balls."]);
  });
});
