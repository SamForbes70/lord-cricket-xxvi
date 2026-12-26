import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BOWLERS_CHOICE, standingOrderId, standingOrderOf, T20BallRecordSchema, type DeliveryRecorded, type T20BallRecord, type T20Command, type WorldPack,
} from "@lcxxvi/contracts";
import { suggestedEleven } from "@lcxxvi/data";
import { bowlerChoice, inPlan, ratedCalls, type ChoiceView } from "../../packages/data/src/balls/index.js";
import { speedHash } from "../../packages/data/src/bowling-speed.js";
import { callsFor, recordedKind, T20_05_BOWLING_PACK, t20SpeedRange } from "@lcxxvi/data/t20-05";
import {
  applyT20FixtureResolution, createT20CorpusRequest, createT20Session, createT20SuperOver, eventChainManifest, executeSuperOverCommand, executeT20Command, fixtureAutopilotStep, generateDelivery,
  isT20ExhibitionModel, MODEL_REGISTRY, projectT20Scorecard, recordedBalls, replayT20Events, resimulateT20Commands, superOverAutopilotCommand, superOverRecord, t20GeneratorRequest,
  validateT20MatchSetup, validateUnreleasedT20MatchSetup, verifySuperOverRecord, type FrozenT20Setup, type T20Session, type T20SuperOverState,
} from "@lcxxvi/simulation";
import { inspectT20Delivery } from "@lcxxvi/simulation/inspector";
import { bowlingPlanFields } from "../../apps/batch/src/tactical-match.js";
import { seededCase, setupFor } from "../../scripts/tactical-directives/td-game.js";
import { ballHook, type Caller } from "../../scripts/step13/balls/ball-game.js";
import { packFrom, SPEED_MODEL } from "../../scripts/step13/balls/ball-values.js";
import { playPaceMatch, type Captain } from "../../scripts/step13/pace/pace-game.js";

/**
 * ADR 051: LC_T20_MATCH_V4 and calibrated-t20-05. The values are not final (packages/data/src/t20-05/pack.ts), so nothing here
 * pins a result: it holds the game to the trial, and the engine to its own rules, whatever the values are.
 */
const MODEL = MODEL_REGISTRY["calibrated-t20-05"], PACK = T20_05_BOWLING_PACK;
const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const byId = new Map(world.players.map((p) => [p.playerId, p]));

function requestFor(raw: unknown) {
  const request = createT20CorpusRequest(raw, base, world as never) as unknown as { setupVersion: string; modelHash: string; setup: Record<string, unknown>; selectedTeams: { teamId: string }[] };
  request.selectedTeams = request.selectedTeams.map(({ teamId }) => ({
    teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "T20"),
  }));
  request.setupVersion = "LC_T20_SETUP_V4";
  request.setup = { ...request.setup, modelId: MODEL.modelId };
  request.modelHash = MODEL.modelHash;
  return request;
}
const setupV4 = (index: number, repeat: number): FrozenT20Setup => validateUnreleasedT20MatchSetup(requestFor(seededCase(index, repeat)), bytes, manifest);
const deliveries = (s: T20Session) => s.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as unknown as { event: DeliveryRecorded }).event);
const run = (s: T20Session, command: Record<string, unknown>): T20Session =>
  executeT20Command(s, { commandId: `t-${s.revision + 1}`, expectedRevision: s.revision, ...command } as T20Command).session;
const ball = (s: T20Session) => run(s, { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } });
/** To the first ball of the match. */
function ready(index = 0, repeat = 0): T20Session {
  let s = createT20Session(setupV4(index, repeat));
  while (s.core.phase !== "READY") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  return s;
}
function whole(index: number, repeat: number): T20Session {
  let s = createT20Session(setupV4(index, repeat));
  while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  return s;
}
const planOf = (s: T20Session, change: Record<string, unknown>) => {
  const team = s.core.innings[s.core.activeInningsIndex]!.innings.bowlingTeamId;
  return { actorId: `USER:${team}`, kind: "SET_BOWLING_PLAN", payload: { ...bowlingPlanFields(s.core.bowlingPlan!), ...change } };
};

describe("calibrated-t20-05 is registered but not released", () => {
  it("is calibrated-t20-04's four components and the bowling pack, marked unreleased and not final", () => {
    const four = MODEL_REGISTRY["calibrated-t20-04"];
    expect([MODEL.skillPack, MODEL.deliveryPack, MODEL.tacticsPack, MODEL.termsPack]).toEqual([four.skillPack, four.deliveryPack, four.tacticsPack, four.termsPack]);
    expect(MODEL).toMatchObject({ unreleased: true, gameplay: false, t20ExhibitionGameplay: false, oneDayGameplay: false });
    expect(PACK.manifest.status).toBe("NOT_FINAL");
    expect(isT20ExhibitionModel(MODEL)).toBe(false);
    expect(Object.values(MODEL_REGISTRY).filter((m) => m.bowlingPack !== null || m.unreleased).map((m) => m.modelId)).toEqual(["calibrated-t20-05"]);
  });
  it("is refused by a normal start, and by every older set-up version", () => {
    const request = requestFor(seededCase(0, 0));
    expect(() => validateT20MatchSetup(request, bytes, manifest)).toThrow("not released");
    for (const setupVersion of ["LC_T20_SETUP_V2", "LC_T20_SETUP_V3"]) expect(() => validateUnreleasedT20MatchSetup({ ...request, setupVersion }, bytes, manifest)).toThrow("unsupported gameplay model");
    const four = MODEL_REGISTRY["calibrated-t20-04"];
    expect(() => validateUnreleasedT20MatchSetup({ ...request, setup: { ...request.setup, modelId: four.modelId }, modelHash: four.modelHash }, bytes, manifest)).toThrow("unsupported gameplay model");
  });
  it("lets Halen Orinmere pass 160 in this version only", () => {
    const player = byId.get("p143")!;
    expect(player.name).toBe("Halen Orinmere");
    expect(t20SpeedRange(PACK, player).best).toBeGreaterThan(1600);
    expect(PACK.speeds.named).toHaveLength(1);
  });
});

describe("the game plays the trial's matches ball for ball", () => {
  const ranges = Object.fromEntries(PACK.speeds.named.map((n) => [n.playerId, n.range]));
  /** The trial's match, played again by the game's engine from the same decisions. */
  function both(index: number, repeat: number, captain: Captain, caller: Caller) {
    const raw = seededCase(index, repeat), research = setupFor(raw, "calibrated-t20-03"), teams = research.teams.map((t) => t.teamId);
    const { hook, log } = ballHook({ pack: packFrom(), callers: Object.fromEntries(teams.map((t) => [t, caller])) });
    const trial = playPaceMatch({ setup: research, model: SPEED_MODEL, captains: Object.fromEntries(teams.map((t) => [t, captain])), ranges, commit: "engine", balls: hook });
    const byCommand = new Map(trial.session.commands.map((c) => [c.commandId, c]));
    let game = createT20Session(setupV4(index, repeat)), n = 0;
    const plan = caller.kind === "USER" && caller.plan ? `plan-${caller.plan.toLowerCase()}` : BOWLERS_CHOICE;
    const done = new Set<string>();
    for (const e of trial.session.events) {
      if (e.type === "DELIVERY_RECORDED") {
        const facts = log.rows[n]!;
        n += 1;
        if (caller.kind === "USER" && caller.call) game = run(game, planOf(game, { variationId: recordedKind(facts.kind), length: facts.aimed }));
        else if (game.core.bowlingPlan!.variationId !== plan) game = run(game, planOf(game, { variationId: plan }));
        game = ball(game);
        continue;
      }
      const command = byCommand.get(e.commandId);
      if (!command || done.has(e.commandId)) continue;
      done.add(e.commandId);
      const payload = command.kind === "SET_BOWLING_PLAN" ? { ...command.payload, variationId: game.core.bowlingPlan!.variationId } : command.payload;
      game = run(game, { actorId: command.actorId, kind: command.kind, payload });
    }
    return { trial, log, game };
  }
  const CASES: readonly (readonly [string, number, number, Captain, Caller])[] = [
    ["bowler's choice, today's captain", 0, 0, { kind: "V6" }, { kind: "BOWLER" }],
    ["bowler's choice, the speed captain", 7, 3, { kind: "PACE" }, { kind: "BOWLER" }],
    ["flat out all day", 19, 1, { kind: "PACE", effort: "MAXIMUM" }, { kind: "BOWLER" }],
    ["a spell plan", 42, 2, { kind: "PACE" }, { kind: "USER", plan: "YORKERS" }],
    ["every ball called", 11, 0, { kind: "PACE" }, { kind: "USER", call: (options, n) => options[n % options.length]! }],
  ];
  it.each(CASES)("%s", (_name, index, repeat, captain, caller) => {
    const { trial, log, game } = both(index, repeat, captain, caller);
    expect(deliveries(game)).toEqual(deliveries(trial.session));
    expect(game.core.result).toEqual(trial.session.core.result);
    expect(recordedBalls(game.events).map((b) => ({ kind: b.meant.kind, aimed: b.meant.length, executed: b.bowled.length, speed: b.speedTenths, effort: b.effort, moved: b.bowled.moved, read: b.read })))
      .toEqual(log.rows.map((r, i) => ({ kind: recordedKind(r.kind), aimed: r.aimed, executed: r.executed, speed: trial.rows[i]!.speed, effort: trial.rows[i]!.effort,
        moved: r.facing === r.kind, read: trial.rows[i]!.contact === "" && trial.rows[i]!.wides > 0 ? null : r.read })));
    expect(Object.fromEntries(Object.entries(game.core.fatigueBp).map(([id, tired]) => [id, 10000 - tired]))).toEqual(trial.stamina.bp);
  }, 240_000);
});

describe("lengths a bowler is told to leave out", () => {
  const p = PACK.balls, ratings = { playerId: "x", control: 70, movement: 60, variation: 60 };
  const views = (["FAST", "MEDIUM", "OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM"] as const).flatMap((style) => [10, 50, 95, 112].map((legalBalls): ChoiceView => ({
    situation: { bowler: { ...ratings, style }, batHand: "R", batter: null, ballsFaced: 5, aggression: legalBalls > 90 ? 3 : 2, at: { legalBalls, seamBp: 0, turnBp: 0 }, seen: [] },
    repeatedBp: { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0 } })));
  const facts = (n: number) => ({ matchId: "m", attemptOrdinal: n, bowlerId: "x" }), plans = [null, "SWING", "YORKERS", "SHORT", "CHANGE"] as const;
  /** The chooser as the trials ran it, before it could be told to leave a length out. */
  const asInTheTrials = (v: ChoiceView, n: number, plan: (typeof plans)[number]) => {
    const pace = ["FAST", "MEDIUM"].includes(v.situation.bowler.style), rated = ratedCalls(p, v).map((r) => ({ ...r, worth: r.worth + (plan !== null && inPlan(plan, pace, r.call) ? p.choice.planLean : 0) }));
    const best = Math.max(...rated.map((r) => r.worth)), weights = rated.map((r) => Math.max(0, p.choice.spread - (best - r.worth)) ** 2);
    let at = speedHash(`LC_BOWLER_CHOICE|m|${n}|x`) % weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < rated.length; i += 1) { at -= weights[i]!; if (at < 0) return rated[i]!; }
    return rated[0]!;
  };
  it("changes nothing when it is not said, which is always in the trials", () => {
    for (const v of views) for (const plan of plans) for (let n = 0; n < 12; n += 1) {
      const was = asInTheTrials(v, n, plan);
      expect(bowlerChoice(p, v, facts(n), plan)).toEqual(was);
      expect(bowlerChoice(p, { ...v, leftOut: [] }, facts(n), plan)).toEqual(was);
    }
  });
  it("is never chosen when it is, whatever the leaning, and every bowler still has a ball", () => {
    for (const v of views) for (const plan of plans) for (const leftOut of [["YORKER"], ["SHORT"], ["YORKER", "SHORT"]] as const) for (let n = 0; n < 12; n += 1)
      expect(leftOut).not.toContain(bowlerChoice(p, { ...v, leftOut }, facts(n), plan).call.length);
  });
  it("has one spelling in a plan, and the engine takes no other", () => {
    expect(standingOrderId({ order: "plan-swing", leftOut: ["SHORT", "YORKER"] })).toBe("plan-swing.no-yorkers.no-short");
    for (const order of ["bowlers-choice", "plan-swing"] as const) for (const leftOut of [[], ["YORKER"], ["SHORT"], ["YORKER", "SHORT"]] as const)
      expect(standingOrderOf(standingOrderId({ order, leftOut }))).toEqual({ order, leftOut });
    const s = ready();
    expect(run(s, planOf(s, { variationId: "bowlers-choice.no-short" })).core.bowlingPlan!.variationId).toBe("bowlers-choice.no-short");
    for (const variationId of ["bowlers-choice.no-short.no-yorkers", "bowlers-choice.no-good", "stock.no-short", "bowlers-choice."])
      expect(() => run(s, planOf(s, { variationId }))).toThrow("UNSUPPORTED_VARIATION");
  });
});

describe("LC_T20_MATCH_V4", () => {
  it("records every ball straight after its delivery, replays to the same hashes and explains each ball", () => {
    const s = whole(3, 0);
    expect(s.executionManifest).toMatchObject({ engine: "LC_T20_MATCH_V4", conditionPolicy: "LC_T20_CONDITIONS_V2" });
    s.events.forEach((e, i) => {
      if (e.type === "DELIVERY_RECORDED") expect(T20BallRecordSchema.parse(s.events[i + 1]!.payload).attemptOrdinal).toBe((e.payload as { attemptOrdinal: number }).attemptOrdinal);
    });
    const again = replayT20Events(s.setup, s.events, eventChainManifest(s));
    expect(again.core).toEqual(s.core);
    resimulateT20Commands(s);
    expect(projectT20Scorecard(s).result).toEqual(s.core.result);
    for (const e of s.events.filter((x) => x.type === "DELIVERY_RECORDED").filter((_, i) => i % 40 === 0)) {
      const why = inspectT20Delivery(s, e.sequence);
      expect(why).toMatchObject({ status: "VERIFIED", outcomesUnavailableReason: null });
    }
  }, 240_000);
  it("refuses a chain with a ball record missing, changed or added", () => {
    let s = ready();
    s = ball(ball(s));
    const without = s.events.filter((e) => e.type !== "BALL_RECORDED");
    expect(() => replayT20Events(s.setup, without)).toThrow();
    const changed = s.events.map((e) => (e.type === "BALL_RECORDED" ? { ...e, payload: { ...(e.payload as unknown as T20BallRecord), speedTenths: 1000 } } : e));
    expect(() => replayT20Events(s.setup, changed as never)).toThrow();
  });
  it("records a ball for a fixture delivery too", () => {
    const s = ready(), ends = s.core.innings[0]!.innings;
    const resolution = { stage: "DELIVERY", legality: "LEGAL", batRuns: 0, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, completedRuns: 0, attemptedRuns: 0,
      boundary: "NONE", dismissal: null, endsAfter: { north: ends.northBatterId, south: ends.southBatterId }, batContact: false, attemptedStroke: true, shotSector: null, trajectory: null, executedLength: "GOOD", fieldOutcome: "NONE", elapsedSeconds: 30 };
    const after = applyT20FixtureResolution(s, resolution);
    expect(recordedBalls(after.events)[0]).toMatchObject({ bowled: { length: "GOOD" } });
  });
  it("needs the ball's terms for this model and refuses them for every other", () => {
    const s = ready();
    const request = t20GeneratorRequest(s).req;
    const { ballTerms, ...plain } = request.bowling as Record<string, unknown>;
    expect(ballTerms).toBeDefined();
    expect(() => generateDelivery({ ...request, bowling: plain })).toThrow("UNSUPPORTED_GENERATOR_PACK_OR_VERSION");
    const four = MODEL_REGISTRY["calibrated-t20-04"];
    expect(() => generateDelivery({ ...request, modelId: four.modelId, modelHash: four.modelHash })).toThrow("UNSUPPORTED_GENERATOR_PACK_OR_VERSION");
    expect(() => generateDelivery({ ...request, modelId: four.modelId, modelHash: four.modelHash, bowling: plain })).not.toThrow();
  });
});

describe("who chooses the ball", () => {
  it("starts on the bowler's choice, and an older engine still accepts stock alone", () => {
    expect(ready().core.bowlingPlan!.variationId).toBe(BOWLERS_CHOICE);
  });
  it("bowls one called ball, then goes back to the order before it, through a whole over's advance", () => {
    let s = ready();
    s = run(s, planOf(s, { variationId: "plan-short", effort: "MAXIMUM" }));
    const bowler = byId.get(s.core.bowlingPlan!.bowlerId)!, call = callsFor(PACK, bowler).at(-1)!;
    s = run(s, planOf(s, { variationId: recordedKind(call.kind), length: call.length }));
    s = run(s, { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "OVER" } });
    const balls = recordedBalls(s.events);
    expect(balls[0]).toMatchObject({ chosenBy: "CALLED", meant: { kind: recordedKind(call.kind), length: call.length } });
    expect(new Set(balls.slice(1).map((b) => b.chosenBy))).toEqual(new Set(["SPELL_PLAN"]));
  });
  it("keeps a spell plan while the spell lasts, and never gives it to another bowler", () => {
    let s = ready();
    s = run(s, planOf(s, { variationId: "plan-change" }));
    const first = s.core.bowlingPlan!.bowlerId;
    const over = () => {
      s = run(s, { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "OVER" } });
      while (s.core.phase === "AWAITING_BATTER") {
        s = executeT20Command(s, fixtureAutopilotStep(s)).session;
        if (s.core.phase === "READY") s = run(s, { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "OVER" } });
      }
      expect(s.core.phase).toBe("AWAITING_BOWLER");
    };
    const pick = (bowlerId: string) => { const teamId = s.core.innings[0]!.innings.bowlingTeamId; s = run(s, { actorId: `USER:${teamId}`, kind: "SET_BOWLER", payload: { teamId, bowlerId } }); };
    over();
    const next = fixtureAutopilotStep(s) as { payload: { bowlerId: string } };
    pick(next.payload.bowlerId);
    expect(s.core.bowlingPlan!.variationId).toBe(BOWLERS_CHOICE);
    over();
    pick(first);
    expect(s.core.bowlingPlan!.variationId).toBe("plan-change");
  });
  it("refuses a ball the bowler does not have, a length it is not aimed at, and an unknown order", () => {
    const s = ready(), bowler = byId.get(s.core.bowlingPlan!.bowlerId)!, spin = !["FAST", "MEDIUM"].includes(bowler.bowlingStyle!);
    for (const bad of [{ variationId: spin ? "outswinger" : "wrong-un", length: "GOOD" }, { variationId: "bouncer", length: "FULL" }, { variationId: "doosra" }])
      expect(() => run(s, planOf(s, bad))).toThrow("UNSUPPORTED_VARIATION");
  });
  it("the bowler never reads the batter's plan for the ball about to be bowled", () => {
    const s = ready(), striker = s.core.innings[0]!.innings.northBatterId!, team = s.core.innings[0]!.innings.battingTeamId;
    const chosen = [0, 2, 4].map((aggression) => {
      const set = run(s, { actorId: `USER:${team}`, kind: "SET_BATTING_PLAN", payload: { playerId: striker, aggression, intent: "NORMAL" } });
      return recordedBalls(ball(set).events)[0]!.meant;
    });
    expect(chosen[1]).toEqual(chosen[0]);
    expect(chosen[2]).toEqual(chosen[0]);
  });
});

describe("super overs after a calibrated-t20-05 match", () => {
  it("records a V4 super over that replays, with the bowler choosing each ball", () => {
    const s = whole(5, 0);
    // No tie is needed to hold the super over to its own rules: only the result is changed, on a copy.
    const tied = { ...s, core: { ...s.core, result: { ...s.core.result!, kind: "TIE" } } } as unknown as T20Session;
    let state: T20SuperOverState = createT20SuperOver(tied);
    const commands = [];
    for (let command = superOverAutopilotCommand(tied, state); command; command = superOverAutopilotCommand(tied, state)) {
      state = executeSuperOverCommand(tied, state, command);
      commands.push(command);
    }
    expect(state.balls).toHaveLength(state.deliveries.length);
    state.balls!.forEach((b) => expect(T20BallRecordSchema.safeParse(b).success).toBe(true));
    const record = superOverRecord(state, commands);
    expect(record).toMatchObject({ schemaId: "LC_T20_SUPER_OVER_RECORD_V4", modelId: "calibrated-t20-05", modelHash: MODEL.modelHash });
    expect(verifySuperOverRecord(tied, record)).toEqual(state);
    expect(() => verifySuperOverRecord(tied, { ...record, schemaId: "LC_T20_SUPER_OVER_RECORD_V3", modelId: "calibrated-t20-04" })).toThrow();
  }, 120_000);
});
