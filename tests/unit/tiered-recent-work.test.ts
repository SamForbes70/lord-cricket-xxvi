/** Owner item 407: tiredness between matches in world state V27 careers, and item 422: no computer-picked eleven rests anybody (docs/pavilion/step13/REST_TIRED_PLAYERS.md, U1 to U8). */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import { RosterT20MatchRequestV4Schema } from "@lcxxvi/contracts/roster-t20-review";
import { PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, type T20TierMatchCompletion } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { isBowlingCapable } from "@lcxxvi/data";
import { buildLifecycleRosterPack } from "@lcxxvi/simulation";
import { createRosterT20ReviewSession, executeRosterT20ReviewCommand, rehydrateRosterT20ReviewSession, replayRosterT20ReviewEvents, rosterT20ReviewEventChainManifest, type RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import * as sim from "@lcxxvi/simulation/tiered";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { CareerFixtureLaunchSchema, UI_VERSION, type Request } from "../../apps/web/src/match/protocol.js";
import { REVIEW_ENGINE } from "../../apps/web/src/match/review-runtime.js";
import { ROSTER_REVIEW_ENGINE } from "../../apps/web/src/match/roster-review-runtime.js";
import { fullLaunch, pageLaunch } from "../../apps/web/src/match/tiered-launch.js";
import { NATIONS, tieredCareer } from "../helpers/tiered-t20-06.js";

const json = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const PACE: Player["bowlingStyle"] = "FAST", SPIN: Player["bowlingStyle"] = "OFF_SPIN";
const bowled = (date: string, balls: Record<string, number>): sim.RecentWorkMatch => ({ date, bowled: new Map(Object.entries(balls)) });
const both = [{ playerId: "quick", bowlingStyle: PACE }, { playerId: "slow", bowlingStyle: SPIN }, { playerId: "none", bowlingStyle: null }];
const four = (...days: string[]) => days.map((d) => bowled(`2027-03-${d}`, { quick: 24, slow: 24 }));

describe("how work builds and fades", () => {
  const on = (day: string, matches: readonly sim.RecentWorkMatch[]) => Object.fromEntries(sim.startingTirednessOn(`2027-03-${day}`, matches, both));
  it("gives the figures the design promises", () => {
    expect(on("10", four("01", "04", "07"))).toEqual({ quick: 3000 });
    expect(on("10", [...four("01", "04", "07"), bowled("2027-03-08", { quick: 24 })])).toEqual({ quick: 8000 });
    expect(on("10", ["01", "04", "07"].map((d) => bowled(`2027-03-${d}`, { quick: 18 })))).toEqual({ quick: 750 });
  });
  it("starts everyone fresh with no results, after twelve days, and for a match of the same day", () => {
    expect(on("10", [])).toEqual({});
    expect(on("19", [...four("07"), bowled("2027-03-07", { quick: 200 })])).toEqual({});
    expect(on("07", [bowled("2027-03-07", { quick: 200 })])).toEqual({});
    expect(sim.recentWorkOf(null, "2027-03-10")).toEqual([]);
  });
  it("never goes over 80%, never lists a player at nothing, and leaves out one who cannot bowl", () => {
    const much = on("10", [bowled("2027-03-09", { quick: 500, slow: 27, none: 500 })]);
    expect(much).toEqual({ quick: 8000 });
  });
  it("counts internationals with club matches, and skips a washed-out match", () => {
    const card = (balls: number) => ({ innings: [{ bowling: { quick: { legalBalls: balls } } }, { bowling: {} }] }) as never;
    const played = { tierCompletions: [[{ matchDayDate: "2027-03-07", scorecard: card(24) }, { matchDayDate: "2027-03-08" }], []], internationalCompletions: [{ matchDate: "2027-03-09", scorecard: card(24) }] };
    expect(on("10", sim.recentWorkOf(played, "2027-03-10"))).toEqual({ quick: (18 + 22 - 24) * 250 });
  });
  it("says it in plain words, and does not warn about a front-line bowler's ordinary work", () => {
    expect([0, 3000, 3949, 4500, 8000].map((bp) => sim.tieredFreshnessWords(bp).level)).toEqual(["FRESH", "NORMAL_WORK", "NORMAL_WORK", "HEAVY_WORK", "NEEDS_REST"]);
    // Item 422: it says how tired, and does not advise a rest that was not shown to help.
    expect(sim.tieredFreshnessWords(6000)).toEqual({ tiredPercent: 60, level: "NEEDS_REST", label: "Very tired", text: "Too much bowling lately. Starts the next match with 40% stamina. Less accurate than when fresh, and slower late in a spell. Days off bring it back." });
    expect(sim.tieredFreshnessWords(3000)).toEqual({ tiredPercent: 30, level: "NORMAL_WORK", label: "Match fit", text: "Match fit, with a normal amount of bowling lately. Starts the next match with 70% stamina." });
  });
});

type State = sim.TieredCareerSaveState;
const V27 = tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names: true, seed: "lcxxvi-recent-work-unit", controlledTeamId: "team-17" }) as unknown as State;
const world = (V27 as unknown as { lifecycle: { activeWorld: { players: Player[]; teams: { teamId: string; squadIds: string[] }[]; grounds: { groundId: string }[] } } }).lifecycle.activeWorld;
const byId = new Map(world.players.map((p) => [p.playerId, p])), at = sim.tieredSavePositions(V27)!;
const squadOf = (teamId: string) => world.teams.find((t) => t.teamId === teamId)!.squadIds;
const fit = (teamId: string) => squadOf(teamId).map((id) => ({ player: byId.get(id)!, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } }));

const pack = buildLifecycleRosterPack(world as never, "world-t20-06", 1, 0), teams = ["team-01", "team-02"].map((id) => sim.selectSeasonXIV4(id, fit(id), at));
const quick = teams[0]!.playerIds.find((id) => byId.get(id)!.bowlingStyle === "FAST")!, NONE = sim.computerMatchMoment("unit", "recent-work");
const ask = (startingTiredness: unknown) => ({ setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-06", gameId: "unit", matchId: "recent-work", seed: "recent-work", format: "T20", selection: { groundId: world.grounds[0]!.groundId, teams }, moment: NONE, startingTiredness });
const finish = (from: RosterT20SessionV4, each: (s: RosterT20SessionV4) => void = () => undefined) => { let s = from; while (s.core.phase !== "COMPLETE") { s = executeRosterT20ReviewCommand(s, sim.tieredReviewsAutopilotStep(s, reviewCaptain)).session; each(s); } return s; };
const story = (s: RosterT20SessionV4) => canonicalJson(s.events.map((e) => [e.type, e.payload]));

describe("a match that starts with a tired bowler", () => {
  it("is never given more back than they came in with, and is saved, reopened and replayed the same", () => {
    let least = 10_000;
    const s = finish(createRosterT20ReviewSession(pack, ask({ [quick]: 6000 })), (now) => { least = Math.min(least, now.core.fatigueBp[quick]!); });
    expect(least).toBe(6000);
    expect(s.setup.startingTiredness).toEqual({ [quick]: 6000 });
    const fresh = finish(createRosterT20ReviewSession(pack, ask({})));
    expect(s.core.setupHash).not.toBe(fresh.core.setupHash);
    // Recorded at 1a9f5db, before the field existed: with nobody tired, every event and the end of the match are as they were.
    // Recorded again when the thirteen named cricketers joined these squads (item 423): without them the match still gave 7c03bcb3 and c6988505.
    const { setup: _s, setupHash: _h, ...core } = fresh.core as unknown as Record<string, unknown>, sha = (v: unknown) => createHash("sha256").update(canonicalJson(v)).digest("hex"); void _s; void _h;
    expect([sha(fresh.events.slice(1).map((e) => [e.type, e.payload])), sha(core)]).toEqual(["ca4194ab9ac8d76d76d6c27fed916a2ec55953a98cf9b83f61bc3e640f31ec8c", "7fc9a50ec52e33dc248a83e49f8b3595b26cf69749bca8b73f5ec6e90c68a0d2"]);
    expect(story(s)).not.toBe(story(fresh));
    expect(canonicalJson(rehydrateRosterT20ReviewSession(json(s), pack))).toBe(canonicalJson(s));
    expect(canonicalJson(replayRosterT20ReviewEvents(s.setup, pack, json(s.events), rosterT20ReviewEventChainManifest(s)).core)).toBe(canonicalJson(s.core));
    const changed = json(s); (changed.setup as { startingTiredness: unknown }).startingTiredness = { [quick]: 5999 };
    expect(() => rehydrateRosterT20ReviewSession(changed, pack)).toThrow("SAVE_");
    const emptied = json(s); (emptied.setup as { startingTiredness: unknown }).startingTiredness = {};
    expect(() => rehydrateRosterT20ReviewSession(emptied, pack)).toThrow("SAVE_");
  }, 60_000);
  it("is refused with a player who is not playing, a number out of range, or no field", () => {
    const out = squadOf("team-01").find((id) => !teams[0]!.playerIds.includes(id))!;
    expect(() => createRosterT20ReviewSession(pack, ask({ [out]: 100 }))).toThrow("TIRED_PLAYER_NOT_PLAYING");
    for (const bp of [0, -1, 8001, 100.5, "100", null]) expect(RosterT20MatchRequestV4Schema.safeParse(ask({ [quick]: bp })).success, String(bp)).toBe(false);
    expect(RosterT20MatchRequestV4Schema.safeParse(ask(undefined)).success).toBe(false);
    expect(RosterT20MatchRequestV4Schema.safeParse(ask({ [quick]: 8000 })).success).toBe(true);
  });
});

describe("morale after a rest", () => {
  const morale = (V27 as unknown as { morale: never }).morale, calendarYear = 2027;
  const tracker = (restingClubId: string | null) => sim.createTieredMoraleTracker(morale, { teams: world.teams as never, players: world.players, calendarYear, positions: at, restingClubId });
  const usual = sim.selectSeasonXIV4("team-01", fit("team-01"), at), other = sim.selectSeasonXIV4("team-02", fit("team-02"), at);
  const card = (balls: Record<string, number>) => ({ result: { kind: "TIE" }, innings: [{ bowling: Object.fromEntries(Object.entries(balls).map(([id, legalBalls]) => [id, { legalBalls }])) }] }) as never;
  const without = { ...usual, playerIds: usual.playerIds.map((id) => (id === quick ? squadOf("team-01").find((x) => !usual.playerIds.includes(x))! : id)) };
  /** Morale the bowler loses for being left out on the 10th. */
  const loss = (restingClubId: string | null, before: Record<string, number>, international = false) => {
    const t = tracker(restingClubId), nobody = new Set<string>();
    if (international) t.international({ matchDate: "2027-03-09", selectedTeams: [], scorecard: card(before) });
    else t.club({ matchDayDate: "2027-03-07", selectedTeams: [usual, other], scorecard: card(before) }, nobody);
    const was = t.moraleOf(quick);
    t.club({ matchDayDate: "2027-03-10", selectedTeams: [without, other], scorecard: card({}) }, nobody);
    return was - t.moraleOf(quick);
  };
  it("a tired regular the player's club leaves out was rested; a fresh one, or one at any other club, was dropped", () => {
    expect(tracker("team-01").regulars.has(quick)).toBe(true);
    const dropped = loss("team-01", { [quick]: 24 }), rested = loss("team-01", { [quick]: 60 });
    expect(dropped - rested).toBeGreaterThan(0);
    expect(loss("team-01", { [quick]: 60 }, true)).toBeLessThanOrEqual(rested);
    // A computer club, and every career before world state V27.
    expect(loss("team-02", { [quick]: 60 })).toBe(dropped);
    expect(loss(null, { [quick]: 60 })).toBe(dropped);
  });
});

describe("a V27 career", () => {
  let state: State, setup: sim.TieredUserMatchSetup;
  const completions = (s: State) => (s as unknown as { progress: { tierCompletions: T20TierMatchCompletion[][] } }).progress.tierCompletions.flat();
  const next = (s: State, more: object = {}) => { const steps = sim.playTieredWorldToNextMatchDaySteps({ state: s, nationPack: NATIONS, pressOfficer, reviewCaptain, ...more } as never); for (let x = steps.next(); ; x = steps.next()) if (x.done) return x.value; };
  const prepare = (s: State, playerIds?: readonly string[]) => sim.prepareTieredUserMatch({ state: s, nationPack: NATIONS, pressOfficer, ...(playerIds ? { playerIds } : {}) });
  beforeAll(() => {
    state = V27;
    expect(prepare(state)!.startingTiredness).toEqual({});
    expect(sim.tieredSaveFreshness(state, squadOf("team-17"))!.every((f) => f.level === "FRESH" && f.recentBalls === 0)).toBe(true);
    // The first of the club's matches in which one of its own bowlers starts at least a tenth tired.
    for (let n = 0; n < 12; n += 1) {
      state = next(state).state as State;
      const made = prepare(state);
      if (made && !sim.tieredUserMatchWashedOut(state) && squadOf("team-17").some((id) => (sim.tieredSaveFreshness(state, [id])![0]!.tiredPercent >= 10))) { setup = made; break; }
    }
    expect(setup).toBeDefined();
  }, 600_000);

  /** The club's most tired available bowler, picked by the player whatever the computer suggests. */
  const mine = () => {
    const tired = sim.tieredSaveFreshness(state, squadOf("team-17"))!.filter((f) => !setup.unavailableIds.includes(f.playerId)).sort((a, b) => b.tiredPercent - a.tiredPercent)[0]!.playerId;
    if (setup.suggested.playerIds.includes(tired)) return { tired, eleven: [...setup.suggested.playerIds] };
    const gives = setup.suggested.playerIds.filter((id) => id !== setup.suggested.keeperId && isBowlingCapable(byId.get(id)!)).at(-1)!;
    return { tired, eleven: setup.suggested.playerIds.map((id) => (id === gives ? tired : id)) };
  };
  const launchOf = (made: sim.TieredUserMatchSetup) => {
    const { suggested: _s, unavailableIds: _u, gameId, ...rest } = made; void _s; void _u;
    return CareerFixtureLaunchSchema.parse({ launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V8_TIERED_REVIEWS", ...rest, saveId: "s", matchGameId: gameId, managedTeamId: "team-17" });
  };
  const begin = (made: sim.TieredUserMatchSetup, startingTiredness: unknown = made.startingTiredness) => createRosterT20ReviewSession(made.rosterPack, {
    setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: made.modelId, gameId: made.gameId, matchId: made.matchId, seed: made.matchSeed, format: "T20", selection: { groundId: made.groundId, teams: made.selections }, moment: made.moment, startingTiredness,
  });

  it("starts the player's own match with the season's tiredness, in the eleven they set, through both launches", async () => {
    const { tired, eleven } = mine(), made = prepare(state, eleven)!, launch = launchOf(made);
    expect([...made.selections.find((t) => t.teamId === "team-17")!.playerIds].sort()).toEqual([...eleven].sort());
    const freshness = sim.tieredSaveFreshness(state, [tired])![0]!;
    expect(Math.round(made.startingTiredness![tired]! / 100)).toBe(freshness.tiredPercent);
    expect(freshness.recentBalls).toBeGreaterThan(24);
    const page = await pageLaunch(launch as never) as never;
    // The page is told of the player's own side only; the match itself has everybody's.
    const own = new Set(made.selections.find((t) => t.teamId === "team-17")!.playerIds);
    expect((page as { startingTiredness: unknown }).startingTiredness).toEqual(Object.fromEntries(Object.entries(made.startingTiredness!).filter(([id]) => own.has(id))));
    expect(canonicalJson(await fullLaunch(page, made.rosterPack, launch))).toBe(canonicalJson(launch));
    const c = createMatchController(new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")), () => "never-used", undefined, { reviews: () => REVIEW_ENGINE, rosterReviews: () => ROSTER_REVIEW_ENGINE });
    const base = { version: UI_VERSION, expectedRevision: 0 } as const;
    c.handle({ ...base, requestId: "ui-1", type: "BOOT", careerFixture: launch } as never);
    expect(c.handle({ ...base, requestId: "ui-2", type: "START", format: "T20", selections: made.selections, groundId: made.groundId, careerFixture: launch, rosterPack: made.rosterPack } as unknown as Request).error).toBeNull();
    const live = c.peek() as unknown as RosterT20SessionV4;
    expect([live.setup.startingTiredness, live.core.fatigueBp[tired]]).toEqual([made.startingTiredness, made.startingTiredness![tired]]);
  }, 120_000);

  it("takes the match back with the career's numbers, reopened part-way, and refuses any other", () => {
    const { tired, eleven } = mine(), made = prepare(state, eleven)!;
    let half = begin(made);
    while ((half.core.innings[0]?.innings.legalBalls ?? 0) < 60) half = executeRosterT20ReviewCommand(half, sim.tieredReviewsAutopilotStep(half, reviewCaptain)).session;
    const session = json(finish(rehydrateRosterT20ReviewSession(json(half), made.rosterPack)));
    const applied = next(state, { userMatch: { fixtureId: made.fixtureId, session } }).state as State, mineOf = completions(applied).find((c) => c.fixtureId === made.fixtureId)!;
    expect(mineOf.source).toBe("USER_MATCH");
    expect(mineOf.selectedTeams.flatMap((t) => t.playerIds)).toContain(tired);
    const { [tired]: _gone, ...lighter } = made.startingTiredness!; void _gone;
    expect(() => next(state, { userMatch: { fixtureId: made.fixtureId, session: json(finish(begin(made, lighter))) } })).toThrow(/USER_MATCH_TIREDNESS/);
  }, 300_000);

  it("is the same when the day is played again, and its kept matches hold their own numbers", () => {
    const a = next(state), b = next(json(state));
    expect(canonicalJson([a.state, a.archives])).toBe(canonicalJson([b.state, b.archives]));
    const held = a.archives.map((x) => (x.preparation as unknown as { startingTiredness: Record<string, number> }).startingTiredness);
    expect(held.length).toBeGreaterThan(0);
    expect(held.some((h) => Object.keys(h).length > 0)).toBe(true);
    // The eleven worked out from the save alone, tiredness and morale both read back from the stored results, is the one the season picked.
    const suggested = prepare(state)!, auto = completions(a.state as State).find((c) => c.fixtureId === suggested.fixtureId)!;
    expect(auto.selectedTeams.find((t) => t.teamId === "team-17")).toEqual(suggested.suggested);
  }, 300_000);

  it("suggests the eleven the club would pick if nobody were tired (item 422)", () => {
    // Worked out here with V4 alone, which is never told who is tired, from a day on which a bowler of the club is.
    const ready = new Map((state as unknown as { progress: { careerState: { playerReadiness: { playerId: string; batting: number; bowling: number }[] } } }).progress.careerState.playerReadiness.map((r) => [r.playerId, r]));
    const squad = squadOf("team-17").map((id) => ({ player: byId.get(id)!, condition: { fatigueBp: 0, availability: setup.unavailableIds.includes(id) ? "UNAVAILABLE" as const : "AVAILABLE" as const, battingReadiness: ready.get(id)!.batting, bowlingReadiness: ready.get(id)!.bowling } }));
    expect(setup.suggested).toEqual(sim.selectSeasonXIV4("team-17", squad as never, at, sim.tieredSaveMorale(state, pressOfficer)!.selection));
    expect(squadOf("team-17").some((id) => sim.tieredSaveFreshness(state, [id])![0]!.tiredPercent >= 10)).toBe(true);
  });

  it("leaves a V26 career without any of it", () => {
    const old = tieredCareer({ version: PERSISTENT_WORLD_STATE_V26_VERSION, names: true, seed: "lcxxvi-recent-work-unit", controlledTeamId: "team-17" }) as unknown as State;
    expect(prepare(old)!.startingTiredness).toBeUndefined();
    expect(sim.tieredSaveFreshness(old, ["p001"])).toBeNull();
  });
});
