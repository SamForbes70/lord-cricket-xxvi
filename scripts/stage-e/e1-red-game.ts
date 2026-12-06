/**
 * Stage E research slice E1: play five-day matches in the real red-ball engine and write one `RedMatchRecord` per match
 * (scripts/stage-e/red-ball-metrics.ts), the same record that e1-real-extract.py writes for real Tests.
 *
 * RESEARCH ONLY and read-only: no game file is changed, nothing is registered, and the game never imports this file.
 * The red-ball counterpart of scripts/stage-d/d1-odi-game.ts.
 *
 * Set-up: the frozen 100-seed corpus (tests/fixtures/t20/seed_corpus.json) gives the seed, team pair and ground of each
 * match, on the red-ball template tests/fixtures/world/red5-valid-setup.json, each side the suggested RED_BALL eleven.
 * Repeat 0 uses the corpus seeds as frozen; repeat r > 0 appends `-e1r<r>` to each seed, in memory only.
 *
 * Driver (`--driver=`): `captain` (default) puts the red-ball tactical captain (apps/batch tacticalRed5Step, profile
 * BALANCED, the advice the exhibition AI opponent follows) on both sides; `autopilot` uses the fixture autopilot
 * (red5FixtureAutopilotStep: always bats first, always enforces the follow-on, never declares).
 *
 * Weather (`--weather`): applies the game's seeded weather (nextSafeBoundaryWeatherInterruption) at every safe over
 * boundary, as a player who presses the weather check at every over would. Off by default, as in an exhibition where the
 * player never presses it.
 *
 * Model (`--model=`): `synthetic-alpha-01` (default) runs the engine exactly as the game does. `research-identity` runs
 * the research path with no components and must reproduce synthetic-alpha-01 delivery for delivery (unit test).
 * `--model=<file.json>` applies a candidate pack file ({ modelId, components }). A candidate's deliveries come from the
 * D1 research generator (scripts/stage-d/odi-research-generator.ts) and are committed through the engine's own
 * `applyRed5FixtureResolution`, so scoring, rules, clock, reducer and ledger are the engine's.
 *
 * Red-ball sub-phases: the engine's generator phase is always RED_BALL. A candidate may key its phase terms by the
 * research keys RED_EARLY (innings overs 1 to 20), RED_MIDDLE (21 to 80) and RED_LATE (81 on); before each delivery the
 * harness selects the sub-phase's values and passes them to the generator under the key RED_BALL
 * (`componentsForSubPhase`). The generator itself is unchanged.
 *
 * E2 Amendment 1 adds `--driver=captain-v2` (the research captain rule) and `--team-spread=<k>` (A11, a candidate only).
 * E3 adds `--driver=captain-v3:<grid point>` (the research captain V3 at one registered grid point, g1 to g8;
 * scripts/stage-e/e3-captain.ts).
 * E4 adds `--driver=captain-v4:<grid point>` (the research captain V4 at one registered grid point, p1 to p6;
 * scripts/stage-e/e4-captain.ts).
 * E5 adds innings-keyed sub-phase values (scripts/stage-e/e5-candidate.ts): a phase-keyed map may also carry a key
 * `<sub-phase>_I<n>` (for example RED_EARLY_I4, innings n = 1 to 4 in batting order); in innings n that value is used in
 * place of the sub-phase's own. A map without such keys is read exactly as before (unit test), so every earlier pack
 * plays the same match.
 * E6 adds `--driver=captain-v5:<grid point>` (the research captain V5 at one registered grid point, q1 to q8;
 * scripts/stage-e/e6-captain.ts).
 *
 *   node --import tsx scripts/stage-e/e1-red-game.ts <output.json> [repeats=1] [firstRepeat=0] [--model=...] [--driver=captain|autopilot|captain-v2|captain-v3:<g>|captain-v4:<p>|captain-v5:<q>] [--weather] [--team-spread=k] [--seeds=100]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { DELIVERY_STAGE_PACK_SHA256, EXP_LUT_SHA256, FIELD_REGISTRY, MODEL_PACK_SHA256, suggestedEleven } from "@lcxxvi/data";
import { contextFromLedger } from "@lcxxvi/domain";
import {
  applyRed5FixtureResolution, createRed5Session, executeRed5Command, nextSafeBoundaryWeatherInterruption, red5FixtureAutopilotStep,
  validateRed5MatchSetup, type Red5Session,
} from "@lcxxvi/simulation";
import { EXP_LUT_VERSION, PROBABILITY_MODEL_ID, PROBABILITY_VERSION, RANDOM_VERSION, type Red5Command, type WorldPack } from "@lcxxvi/contracts";
import { tacticalRed5Step } from "../../apps/batch/src/tactical-match.js";
import { RESEARCH_CAPTAIN_V2, researchCaptainV2Step, withRedTeamSpread } from "./e2-captain.js";
import { RESEARCH_CAPTAIN_V3, researchCaptainV3Step, v3GridPoint } from "./e3-captain.js";
import { RESEARCH_CAPTAIN_V4, researchCaptainV4Step, v4GridPoint } from "./e4-captain.js";
import { RESEARCH_CAPTAIN_V5, researchCaptainV5Step, v5GridPoint } from "./e6-captain.js";
import { addBall, emptyInnings, type RedMatchRecord } from "./red-ball-metrics.js";
import { generateResearchDelivery, NO_COMPONENTS, type ResearchComponents } from "../stage-d/odi-research-generator.js";

type Delivery = {
  type: string; inningsIndex: number; legalBall: boolean; batRuns: number; boundary: "NONE" | "FOUR" | "SIX"; bowlerId: string;
  extras: { wides: number; noBalls: number; byes: number; legByes: number; penalties?: number };
  dismissal: { kind: string; playerId: string } | null;
};
const KIND: Record<string, string> = {
  BOWLED: "bowled", LBW: "lbw", CAUGHT: "caught", RUN_OUT: "run out", STUMPED: "stumped", HIT_WICKET: "hit wicket",
};

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const template = JSON.parse(readFileSync("tests/fixtures/world/red5-valid-setup.json", "utf8"));
const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: { caseId: string; seed: string; teamIds: string[]; groundId: string }[] };
const byId = new Map(world.players.map((p) => [p.playerId, p]));

export type Driver = "captain" | "autopilot" | "captain-v2" | `captain-v3:${string}` | `captain-v4:${string}` | `captain-v5:${string}`;
/**
 * The plan's own fields only. tacticalRed5Step builds SET_BOWLING_PLAN from the engine's stored plan, which after a
 * change within an over also carries the event's `type`, and the command schema refuses it (the defect the T20
 * opponent fixed; apps/web ai-opponent.ts). The advice is unchanged; only the stray key is dropped.
 */
export function cleanBowlingPlan(command: Red5Command): Red5Command {
  if (command.kind !== "SET_BOWLING_PLAN") return command;
  const p = command.payload as Record<string, unknown>;
  return { ...command, payload: { bowlerId: p.bowlerId, line: p.line, length: p.length, variationId: p.variationId, effort: p.effort } } as Red5Command;
}
export function driverStep(driver: Driver): (s: Red5Session) => Red5Command {
  if (driver === "captain") return (s) => cleanBowlingPlan(tacticalRed5Step(s, "BALANCED"));
  if (driver === "autopilot") return red5FixtureAutopilotStep;
  // E2 Amendment 1: the research captain rule (declarations and follow-on replaced; scripts/stage-e/e2-captain.ts).
  if (driver === "captain-v2") return researchCaptainV2Step;
  // E3: the research captain V3 at one registered grid point (scripts/stage-e/e3-captain.ts).
  if (driver.startsWith("captain-v3:")) return researchCaptainV3Step(v3GridPoint(driver.slice("captain-v3:".length)));
  // E4: the research captain V4 at one registered grid point (scripts/stage-e/e4-captain.ts).
  if (driver.startsWith("captain-v4:")) return researchCaptainV4Step(v4GridPoint(driver.slice("captain-v4:".length)));
  // E6: the research captain V5 at one registered grid point (scripts/stage-e/e6-captain.ts).
  if (driver.startsWith("captain-v5:")) return researchCaptainV5Step(v5GridPoint(driver.slice("captain-v5:".length)));
  throw new Error(`UNKNOWN_DRIVER ${String(driver)}`);
}
export function driverLabel(driver: Driver): string {
  if (driver === "captain-v2") return `research captain ${RESEARCH_CAPTAIN_V2} (scripts/stage-e/e2-captain.ts), both sides`;
  if (driver.startsWith("captain-v3:")) return `research captain ${RESEARCH_CAPTAIN_V3} grid point ${driver.slice(11)} (scripts/stage-e/e3-captain.ts), both sides`;
  if (driver.startsWith("captain-v4:")) return `research captain ${RESEARCH_CAPTAIN_V4} grid point ${driver.slice(11)} (scripts/stage-e/e4-captain.ts), both sides`;
  if (driver.startsWith("captain-v5:")) return `research captain ${RESEARCH_CAPTAIN_V5} grid point ${driver.slice(11)} (scripts/stage-e/e6-captain.ts), both sides`;
  return driver === "captain" ? "red-ball tactical captain, profile BALANCED (apps/batch tacticalRed5Step), both sides" : "red5FixtureAutopilotStep, both sides";
}

export type ModelChoice = { id: string; components: ResearchComponents | null };
export function modelChoice(spec: string): ModelChoice {
  if (spec === "synthetic-alpha-01") return { id: spec, components: null };
  if (spec === "research-identity") return { id: spec, components: NO_COMPONENTS };
  const file = JSON.parse(readFileSync(spec, "utf8")) as { modelId: string; components: ResearchComponents };
  return { id: file.modelId, components: file.components };
}

export const SUB_PHASES = ["RED_EARLY", "RED_MIDDLE", "RED_LATE"] as const;
export type SubPhase = (typeof SUB_PHASES)[number];
export function subPhaseOf(inningsLegalBalls: number): SubPhase {
  return inningsLegalBalls < 120 ? "RED_EARLY" : inningsLegalBalls < 480 ? "RED_MIDDLE" : "RED_LATE";
}
const PHASE_KEYED = ["catchOpportunityPhaseBp", "dismissalPhaseBp", "catchOpportunityTopAggressionPhaseBp", "runsPhaseBp"] as const;
const cache = new WeakMap<ResearchComponents, Map<string, ResearchComponents>>();
/**
 * The components a delivery in `sub` sees: every phase-keyed map reduced to the sub-phase's value under the engine's
 * phase key RED_BALL. A map keyed RED_BALL directly (no sub-phase keys) is used as it is. E5: when `innings` (1 to 4) is
 * given and a map has the key `<sub>_I<innings>`, that value is used instead of the sub-phase's own.
 */
export function componentsForSubPhase(components: ResearchComponents, sub: SubPhase, innings?: number): ResearchComponents {
  let bySub = cache.get(components);
  if (!bySub) { bySub = new Map(); cache.set(components, bySub); }
  const cacheKey = innings === undefined ? sub : `${sub}_I${innings}`;
  const hit = bySub.get(cacheKey);
  if (hit) return hit;
  const pick = <T>(map: Readonly<Record<string, T>> | undefined): Readonly<Record<string, T>> | undefined => {
    if (!map) return map;
    if (innings !== undefined && map[`${sub}_I${innings}`] !== undefined) return { RED_BALL: map[`${sub}_I${innings}`]! };
    if (map[sub] !== undefined) return { RED_BALL: map[sub]! };
    return map["RED_BALL"] !== undefined ? { RED_BALL: map["RED_BALL"]! } : {};
  };
  const d = components.delivery;
  let delivery = d;
  if (d) {
    const next: Record<string, unknown> = { ...d, contact: { ...d.contact, intercept: pick(d.contact.intercept)! } };
    for (const key of PHASE_KEYED) if (d[key] !== undefined) next[key] = pick(d[key] as Readonly<Record<string, unknown>>);
    delivery = next as unknown as typeof d;
  }
  const out: ResearchComponents = { ...components, delivery };
  bySub.set(cacheKey, out);
  return out;
}

function namedPosition(slotId: string) {
  const result = FIELD_REGISTRY.positions.find((p) => p.slotId === slotId);
  if (!result) throw new Error("UNKNOWN_FIELD_POSITION");
  return result;
}
const playerOf = (s: Red5Session, id: string) => {
  const p = s.setup.teams.flatMap((t) => t.xi).find((x) => x.playerId === id);
  if (!p) throw new Error("UNKNOWN_PLAYER");
  return p;
};

/** The engine's own generator request for the next delivery (red-ball-match.ts `generate`), and the bowler's variation. */
export function red5Request(s: Red5Session): { request: unknown; variationRating: number } {
  const l = s.core.innings[s.core.activeInningsIndex]!;
  const context = contextFromLedger(l);
  const bat = playerOf(s, context.strikerId), bowl = playerOf(s, context.bowlerId), keeper = playerOf(s, context.keeperId);
  const bs = bat.skills.RED_BALL, os = bowl.skills.RED_BALL;
  const request = {
    kind: "GENERATE_DELIVERY" as const,
    generatorVersion: "LC_CONDITIONAL_DELIVERY_V1" as const,
    stagePackId: "synthetic-alpha-01-delivery-v1" as const,
    stagePackHash: DELIVERY_STAGE_PACK_SHA256,
    randomVersion: RANDOM_VERSION,
    probabilityVersion: PROBABILITY_VERSION,
    modelId: PROBABILITY_MODEL_ID,
    modelHash: MODEL_PACK_SHA256,
    lutVersion: EXP_LUT_VERSION,
    lutHash: EXP_LUT_SHA256,
    rulesHash: s.setup.versions.rulesHash,
    matchId: s.setup.matchId,
    seed: s.setup.seed,
    attemptOrdinal: s.core.globalAttemptOrdinal,
    format: "RED_BALL" as const,
    phase: "RED_BALL" as const,
    context,
    bowling: {
      bowlingStyle: bowl.bowlingStyle!,
      controlRating: os.control,
      movementRating: os.movement,
      fatigueBp: s.core.fatigueBp[bowl.playerId]!,
      line: s.core.bowlingPlan!.line,
      intendedLength: s.core.bowlingPlan!.length,
      effort: s.core.bowlingPlan!.effort,
      variationId: "stock" as const,
    },
    batting: {
      defenceRating: bs.defence,
      timingRating: bs.timing,
      powerRating: bs.power,
      rotationRating: bs.rotation,
      vsPaceRating: bs.vsPace,
      vsSpinRating: bs.vsSpin,
      aggression: s.core.battingPlans[bat.playerId]?.aggression ?? 2,
      intent: s.core.battingPlans[bat.playerId]?.intent ?? "NORMAL",
      attemptedStroke: true,
      shotSectorWeights: [...bat.shotSectorWeights],
    },
    conditions: { seamBp: s.core.pitch.seamBp, turnBp: s.core.pitch.turnBp },
    field: {
      keeper: { keepingRating: keeper.skills.RED_BALL.keeping, catchingRating: keeper.skills.RED_BALL.catching, throwingRating: keeper.skills.RED_BALL.throwing },
      slots: s.core.fieldSlots.map((slot) => {
        const f = playerOf(s, slot.playerId), position = namedPosition(slot.slotId);
        return {
          playerId: slot.playerId, sector: position.sector, depth: position.depth,
          role: slot.slotId.startsWith("slip") ? ("SLIP" as const) : ("NORMAL" as const),
          catchingRating: f.skills.RED_BALL.catching, throwingRating: f.skills.RED_BALL.throwing,
        };
      }),
    },
  };
  return { request, variationRating: os.variation };
}

/** The ADVANCE command's effect (red-ball-match.ts runAdvance), with each delivery from the research generator. */
export function researchAdvance(s: Red5Session, scope: "DELIVERY" | "OVER", components: ResearchComponents, spread = 0): Red5Session {
  const currentOver = Math.floor(s.core.innings[s.core.activeInningsIndex]!.innings.legalBalls / 6);
  let steps = 0;
  while (s.core.phase === "READY" && steps < 60) {
    const legal = s.core.innings[s.core.activeInningsIndex]!.innings.legalBalls;
    const generated = generateResearchDelivery(withRedTeamSpread(red5Request(s), s, spread), componentsForSubPhase(components, subPhaseOf(legal), s.core.activeInningsIndex + 1));
    s = applyRed5FixtureResolution(s, generated.resolution);
    steps += 1;
    if (scope === "DELIVERY" || s.core.phase !== "READY") break;
    if (Math.floor(s.core.innings[s.core.activeInningsIndex]!.innings.legalBalls / 6) !== currentOver) break;
  }
  if (steps >= 60) throw new Error("ADVANCE_ATTEMPT_LIMIT");
  return s;
}

export function setupFor(c: { caseId: string; seed: string; teamIds: string[]; groundId: string }, repeat: number) {
  const request = structuredClone(template);
  const seed = repeat === 0 ? c.seed : `${c.seed}-e1r${repeat}`;
  request.setup = { ...request.setup, gameId: `g-red5-${c.caseId}`, matchId: `m-red5-${c.caseId}`, seed, teamIds: c.teamIds, groundId: c.groundId };
  request.selectedTeams = c.teamIds.map((teamId) => ({
    teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "RED_BALL"),
  }));
  return validateRed5MatchSetup(request, bytes, manifest);
}

/** Play one match to completion with the given driver and model. */
export function playMatch(setup: ReturnType<typeof setupFor>, driver: Driver, model: ModelChoice, weather = false, spread = 0): Red5Session {
  if (spread !== 0 && model.components === null) throw new Error("TEAM_SPREAD_NEEDS_A_CANDIDATE");
  let s = createRed5Session(setup);
  const step = driverStep(driver);
  const applied = new Set<string>();
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 40000) throw new Error("NO_PROGRESS");
    if (weather) {
      const w = nextSafeBoundaryWeatherInterruption({ session: s, appliedSegmentKeys: applied });
      if (w) {
        applied.add(w.segmentKey);
        s = executeRed5Command(s, w.command).session;
        continue;
      }
    }
    const command = step(s);
    if (model.components !== null && command.kind === "ADVANCE")
      s = researchAdvance(s, (command.payload as { scope: "DELIVERY" | "OVER" }).scope, model.components, spread);
    else s = executeRed5Command(s, command).session;
  }
  return s;
}

/** The delivery events of a finished session, in order. */
export function deliveries(s: Red5Session): Delivery[] {
  return (s.events as unknown as { payload?: { event?: Delivery } }[]).map((r) => r.payload?.event).filter((e): e is Delivery => e?.type === "DELIVERY_RECORDED");
}

/** One `RedMatchRecord` from a finished session. */
export function matchRecord(s: Red5Session, matchId: string): RedMatchRecord {
  const balls = deliveries(s);
  const r = s.core.result!;
  const last = s.core.innings.length - 1;
  const innings = s.core.innings.map((ledger, index) => {
    const i = ledger.innings;
    const rec = emptyInnings(i.battingTeamId, i.bowlingTeamId, index === 3 ? i.targetToWin ?? null : null);
    for (const e of balls.filter((d) => d.inningsIndex === index)) {
      addBall(rec, {
        legal: e.legalBall, batRuns: e.batRuns, wides: e.extras.wides, noBalls: e.extras.noBalls, byes: e.extras.byes,
        legByes: e.extras.legByes, penalties: e.extras.penalties ?? 0, boundary: e.boundary,
        dismissal: e.dismissal ? KIND[e.dismissal.kind] ?? e.dismissal.kind.toLowerCase() : null,
      });
    }
    if (rec.runs !== i.runs || rec.wickets !== i.wickets || rec.legalBalls !== i.legalBalls) throw new Error("RECORD_MISMATCH");
    rec.end = i.wickets >= 10 ? "ALL_OUT" : s.core.declared[index] ? "DECLARED"
      : index === last && r.kind === "WIN" && r.marginType === "WICKETS" && r.winnerTeamId === i.battingTeamId ? "TARGET_REACHED" : "MATCH_ENDED";
    return rec;
  });
  return {
    matchId, date: null, teams: [s.setup.teams[0].teamId, s.setup.teams[1].teamId],
    result: r.kind === "WIN" ? "WIN" : r.kind === "TIE" ? "TIE" : "DRAW",
    winner: r.kind === "WIN" ? r.winnerTeamId : null,
    winBy: r.kind === "WIN" ? (r.marginType as "INNINGS" | "RUNS" | "WICKETS") : null,
    innings,
  };
}

function main() {
  const argv = process.argv.slice(2);
  const flag = (name: string) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const args = argv.filter((a) => !a.startsWith("--"));
  const out = args[0];
  const repeats = Number(args[1] ?? 1), first = Number(args[2] ?? 0);
  const driver = (flag("driver") ?? "captain") as Driver;
  const seeds = Number(flag("seeds") ?? corpus.cases.length);
  const weather = argv.includes("--weather");
  const spread = Number(flag("team-spread") ?? 0);
  if (!out || !Number.isInteger(repeats) || repeats < 1 || !Number.isInteger(first) || first < 0 || !driverStep(driver))
    throw new Error("usage: e1-red-game.ts <output.json> [repeats] [firstRepeat] [--model=...] [--driver=captain|autopilot|captain-v2|captain-v3:<g>|captain-v4:<p>|captain-v5:<q>] [--weather] [--team-spread=k] [--seeds=100]");
  const model = modelChoice(flag("model") ?? "synthetic-alpha-01");
  const started = Date.now();
  const records: RedMatchRecord[] = [];
  for (let r = first; r < first + repeats; r += 1) {
    for (const c of corpus.cases.slice(0, seeds)) {
      const s = playMatch(setupFor(c, r), driver, model, weather, spread);
      records.push(matchRecord(s, `${c.caseId}-r${r}`));
    }
    process.stderr.write(`repeat ${r} done, ${records.length} matches, ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
  }
  writeFileSync(out, JSON.stringify({
    // V2 (E2): each phase also counts bowled and lbw wickets separately; otherwise as V1.
    version: "LC_E1_TEST_GAME_RECORDS_V2",
    model: model.id,
    driver: driverLabel(driver) + (weather ? ", seeded weather checked at every over" : "") + (spread ? `, club strength offset k = ${spread} (A11)` : ""),
    corpus: "tests/fixtures/t20/seed_corpus.json on tests/fixtures/world/red5-valid-setup.json, suggested RED_BALL elevens",
    repeats: [first, first + repeats - 1],
    matches: records.length,
    records,
  }) + "\n");
}

if (process.argv[1] && /e1-red-game\.ts$/.test(process.argv[1])) main();
