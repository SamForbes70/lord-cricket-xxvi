/**
 * Stage C research: play T20 matches with a `calibrated-t20-04` research candidate in the real engine
 * (docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md section 2).
 *
 * RESEARCH ONLY. Nothing in the game imports this file, and no game file is changed.
 *
 * Commands come from the directive harness (scripts/tactical-directives/td-game.ts `directiveStep`: captain
 * LC_T20_TACTICAL_CAPTAIN_V6 on both sides, asked before every ball, with an optional directive sheet on one side).
 * Every command except ADVANCE goes through `executeT20Command`. An ADVANCE is played as the engine plays it
 * (t20-match.ts `runAdvance`), except that each ball's request (built exactly as t20-match.ts `generate` builds it,
 * apart from the slot sectors under a candidate's field mapping) goes to the research generator
 * (scripts/stage-d/odi-research-generator.ts) with the candidate's components for that ball, and the resolution is
 * committed through the engine's own `applyT20FixtureResolution`. Scoring, rules, reducer and event chain are the
 * engine's. With `CALIBRATED_T20_03` the result equals the real engine ball for ball (unit test).
 */
import { DELIVERY_STAGE_PACK_SHA256, EXP_LUT_SHA256, FIELD_REGISTRY } from "@lcxxvi/data";
import { contextFromLedger } from "@lcxxvi/domain";
import {
  applyT20FixtureResolution, createT20Session, executeT20Command, expectedGeneratorPhase, registeredModel, type FrozenT20Setup, type T20Session,
} from "@lcxxvi/simulation";
import { EXP_LUT_VERSION, PROBABILITY_VERSION, RANDOM_VERSION, type DeliveryRecorded } from "@lcxxvi/contracts";
import { generateResearchDelivery } from "../../stage-d/odi-research-generator.js";
import type { DirectiveSheet } from "../../tactical-directives/directives.js";
import { directiveStep } from "../../tactical-directives/td-game.js";
import { componentsFor, repeatedLengthBalls, repeatedSpellBalls, slotSector, type Candidate } from "./t2004-model.js";

type Hand = "R" | "L";
type XiPlayer = FrozenT20Setup["teams"][number]["xi"][number];

const playerOf = (s: Readonly<T20Session>, id: string): XiPlayer => {
  const p = s.setup.teams.flatMap((t) => t.xi).find((x) => x.playerId === id);
  if (!p) throw new Error("UNKNOWN_PLAYER");
  return p;
};

/** The engine's own generator request for the next ball (t20-match.ts `generate`), with the candidate's slot sectors. */
export function t20Request(s: Readonly<T20Session>, c: Candidate): { request: Record<string, unknown>; variationRating: number; strikerHand: Hand } {
  const model = registeredModel(s.setup.versions.model, s.setup.versions.modelHash);
  if (!model) throw new Error("UNSUPPORTED_PINNED_SETUP");
  const l = s.core.innings[s.core.activeInningsIndex]!;
  const context = contextFromLedger(l);
  const bat = playerOf(s, context.strikerId), bowl = playerOf(s, context.bowlerId), keeper = playerOf(s, context.keeperId);
  const skills = bat.skills.T20, bowSkills = bowl.skills.T20;
  const hand = bat.batHand as Hand;
  const request = {
    kind: "GENERATE_DELIVERY" as const, generatorVersion: "LC_CONDITIONAL_DELIVERY_V1" as const,
    stagePackId: "synthetic-alpha-01-delivery-v1" as const, stagePackHash: DELIVERY_STAGE_PACK_SHA256,
    randomVersion: RANDOM_VERSION, probabilityVersion: PROBABILITY_VERSION, modelId: model.modelId, modelHash: model.modelHash,
    lutVersion: EXP_LUT_VERSION, lutHash: EXP_LUT_SHA256, rulesHash: s.setup.versions.rulesHash,
    matchId: s.setup.matchId, seed: s.setup.seed, attemptOrdinal: s.core.globalAttemptOrdinal, format: "T20" as const,
    phase: expectedGeneratorPhase("T20", l.innings.legalBalls), context,
    bowling: {
      bowlingStyle: bowl.bowlingStyle!, controlRating: bowSkills.control, movementRating: bowSkills.movement,
      fatigueBp: s.core.fatigueBp[bowl.playerId]!, line: s.core.bowlingPlan!.line,
      intendedLength: s.core.bowlingPlan!.length, effort: s.core.bowlingPlan!.effort, variationId: "stock" as const,
      ...(model.skillPack ? { variationRating: bowSkills.variation } : {}),
    },
    batting: {
      defenceRating: skills.defence, timingRating: skills.timing, powerRating: skills.power, rotationRating: skills.rotation,
      vsPaceRating: skills.vsPace, vsSpinRating: skills.vsSpin,
      aggression: s.core.battingPlans[bat.playerId]?.aggression ?? 2, intent: s.core.battingPlans[bat.playerId]?.intent ?? "NORMAL",
      attemptedStroke: true, shotSectorWeights: [...bat.shotSectorWeights],
    },
    conditions: { seamBp: s.core.pitch.seamBp, turnBp: s.core.pitch.turnBp },
    field: {
      keeper: { keepingRating: keeper.skills.T20.keeping, catchingRating: keeper.skills.T20.catching, throwingRating: keeper.skills.T20.throwing },
      slots: s.core.fieldSlots.map((slot) => {
        const f = playerOf(s, slot.playerId);
        const depth = slotDepth(slot.slotId);
        return {
          playerId: slot.playerId, sector: slotSector(slot.slotId, hand, c.field), depth,
          role: slot.slotId.startsWith("slip") ? ("SLIP" as const) : ("NORMAL" as const),
          catchingRating: f.skills.T20.catching, throwingRating: f.skills.T20.throwing,
        };
      }),
    },
  };
  return { request, variationRating: bowSkills.variation, strikerHand: hand };
}

function slotDepth(slotId: string) {
  const p = FIELD_REGISTRY.positions.find((x) => x.slotId === slotId);
  if (!p) throw new Error("UNKNOWN_FIELD_POSITION");
  return p.depth;
}

/** One ball as the realism and field measurements need it. */
export type BallRow = {
  inn: number; over: number; striker: string; nonStriker: string; bowler: string; batRuns: number;
  wides: number; noballs: number; byes: number; legbyes: number; out: string; outKind: string; battingTeam: string;
  hand: Hand; line: string; intended: string; executed: string; trajectory: string; fieldOutcome: string; shotSector: number;
  boundary: string; legal: boolean; repeated: number;
  /** For a catch: the catcher's slot (or KEEPER), and its ADR 013 sector for the batter on strike (-1 for the keeper). */
  catcherSlot: string; catcherTrueSector: number;
};

/**
 * Per-match state the harness keeps: intended lengths of this over's legal balls (T2's feature, round 1), each bowler's
 * legal balls of each innings (T2 over the spell, round 2), and the ball rows.
 */
type Tracker = {
  overKey: string; intendedThisOver: string[]; byBowler: Map<string, { over: number; intended: string }[]>; rows: BallRow[];
  onTrace?: (draws: string[]) => void;
};

const KIND: Record<string, string> = { BOWLED: "bowled", LBW: "lbw", CAUGHT: "caught", RUN_OUT: "run out", STUMPED: "stumped", HIT_WICKET: "hit wicket" };

function playBall(s: T20Session, c: Candidate, t: Tracker): T20Session {
  const l = s.core.innings[s.core.activeInningsIndex]!;
  const legalBefore = l.innings.legalBalls, over = Math.floor(legalBefore / 6);
  const overKey = `${s.core.activeInningsIndex}:${over}`;
  if (t.overKey !== overKey) { t.overKey = overKey; t.intendedThisOver = []; }
  const plan = s.core.bowlingPlan!;
  const bowlerKey = `${s.core.activeInningsIndex}:${contextFromLedger(l).bowlerId}`;
  const history = t.byBowler.get(bowlerKey) ?? [];
  const n = c.predictabilityScope === "spell" ? repeatedSpellBalls(plan.length, over, history) : repeatedLengthBalls(plan.length, t.intendedThisOver);
  const { request, variationRating, strikerHand } = t20Request(s, c);
  const slotsBefore = s.core.fieldSlots;
  const generated = generateResearchDelivery({ request, variationRating }, componentsFor(c, plan.line as "OFF" | "STUMPS" | "LEG", plan.length, n));
  t.onTrace?.(generated.trace.map((d) => `${d.stageName}:${d.address.drawIndex}`));
  const next = applyT20FixtureResolution(s, generated.resolution);
  const recorded = (next.events as unknown as { type: string; payload: { event?: DeliveryRecorded } }[])
    .slice(s.events.length).find((e) => e.type === "DELIVERY_RECORDED")!.payload.event!;
  if (recorded.legalBall) {
    t.intendedThisOver.push(plan.length);
    t.byBowler.set(bowlerKey, [...history, { over, intended: plan.length }]);
  }
  const fielderId = recorded.dismissal?.kind === "CAUGHT" ? recorded.dismissal.fielderId : null;
  const catcherSlot = fielderId === null ? "" : slotsBefore.find((x) => x.playerId === fielderId)?.slotId ?? "KEEPER";
  const catcherTrueSector = catcherSlot === "" ? -2 : catcherSlot === "KEEPER" ? -1 : slotSector(catcherSlot, strikerHand, "02");
  t.rows.push({
    inn: recorded.inningsIndex, over, striker: recorded.strikerId, nonStriker: recorded.nonStrikerId, bowler: recorded.bowlerId,
    batRuns: recorded.batRuns, wides: recorded.extras.wides, noballs: recorded.extras.noBalls, byes: recorded.extras.byes, legbyes: recorded.extras.legByes,
    out: recorded.dismissal?.playerId ?? "", outKind: recorded.dismissal ? KIND[recorded.dismissal.kind]! : "",
    battingTeam: l.innings.battingTeamId, hand: strikerHand, line: plan.line, intended: plan.length,
    executed: recorded.executedLength ?? "", trajectory: recorded.trajectory ?? "", fieldOutcome: recorded.fieldOutcome,
    shotSector: recorded.shotSector ?? -1, boundary: recorded.boundary, legal: recorded.legalBall, repeated: n,
    catcherSlot, catcherTrueSector,
  });
  return next;
}

/** The ADVANCE command's effect (t20-match.ts `runAdvance`), each ball from the research generator. */
function researchAdvance(s: T20Session, scope: "DELIVERY" | "OVER", c: Candidate, t: Tracker): T20Session {
  if (s.core.phase !== "READY") throw new Error("WRONG_PHASE");
  const currentOver = Math.floor(s.core.innings[s.core.activeInningsIndex]!.innings.legalBalls / 6);
  let steps = 0;
  while (s.core.phase === "READY" && steps < 60) {
    s = playBall(s, c, t);
    steps += 1;
    const l = s.core.innings[s.core.activeInningsIndex]!;
    if (scope === "DELIVERY" || Math.floor(l.innings.legalBalls / 6) !== currentOver) break;
  }
  if (steps >= 60) throw new Error("ADVANCE_ATTEMPT_LIMIT");
  return s;
}

/** Play one match with the candidate; returns the finished session and its ball rows. */
export function playCandidateMatch(
  setup: FrozenT20Setup, sheets: ReadonlyMap<string, DirectiveSheet>, c: Candidate, onTrace?: (draws: string[]) => void,
): { session: T20Session; rows: BallRow[] } {
  let session = createT20Session(setup);
  const t: Tracker = { overKey: "", intendedThisOver: [], byBowler: new Map(), rows: [], ...(onTrace ? { onTrace } : {}) };
  for (let n = 0; session.core.phase !== "COMPLETE"; n += 1) {
    if (n > 4000) throw new Error("LC_T2004_NO_PROGRESS");
    const command = directiveStep(session, sheets);
    session = command.kind === "ADVANCE"
      ? researchAdvance(session, (command.payload as { scope: "DELIVERY" | "OVER" }).scope, c, t)
      : executeT20Command(session, command).session;
  }
  return { session, rows: t.rows };
}
