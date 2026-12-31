import type { BowledLength, DeliveryResolution, ScoringContext, T20BallRecord } from "@lcxxvi/contracts";
import { readBallPlaces, REVIEW_GEOMETRY, verdictOf, type BallPlaces, type MatchUmpire, type T20ReviewEvidence } from "@lcxxvi/contracts/t20-review";
import { T20_REVIEW_POLICY, type T20ReviewPolicy } from "@lcxxvi/data/umpires";
import { createRandomService } from "./determinism.js";
import { outResolution } from "./umpire-reviews.js";

/**
 * ADR 053: the umpire of an LC_T20_MATCH_V6 match. The generator bowls the ball as in V5, and its answer is the truth. This
 * module then decides whether there was a close appeal, places the ball, and draws the umpire's decision and what the players
 * feel. Nothing here is told which club is the player's. The review exhibitions keep their own layer (umpire-reviews.ts).
 */
const random = createRandomService();
/** Addresses of these draws. The stage is new, so no draw of the generator, the ball choice or the old review layer moves. Never renumber. */
export const T20_REVIEW_STAGE = "t20-review-v1";
const DRAW = Object.freeze({ APPEAL: 0, CLIPPING: 1, REASON: 2, DECISION: 3, FEELING: 4, IMPACT: 5, PITCH: 6, SIDE: 7, LINE: 8, TURN: 9, HEIGHT: 10, EDGE: 11 });
type Roll = (draw: keyof typeof DRAW) => number;

type Verdict = "OUT" | "NOT_OUT" | "UMPIRES_CALL";
export type T20Appeal = Readonly<{ kind: "LBW" | "CAUGHT_BEHIND"; verdict: Verdict; onField: "OUT" | "NOT_OUT"; feeling: "SURE" | "UNSURE"; evidence: T20ReviewEvidence }>;
type Movement = Pick<T20BallRecord["bowled"], "path" | "movesFrom">;

/** The balls that could bring an appeal, before any draw of this module: what the generator decided, in the four groups the umpires' rates are balanced over. */
export type AppealGroup = "PAD_OUT" | "PAD_NOT_OUT" | "EDGE_CAUGHT" | "MISSED";
export function appealGroupOf(c: Pick<ScoringContext, "freeHitPending" | "keeperId">, r: DeliveryResolution, contact: string | null): AppealGroup | null {
  if (r.legality !== "LEGAL" || c.freeHitPending || r.stage !== "DELIVERY") return null;
  const out = r.dismissal?.kind ?? null, ranOn = out === null || out === "RUN_OUT";
  if (contact === "PAD") return out === "LBW" ? "PAD_OUT" : ranOn ? "PAD_NOT_OUT" : null;
  if (contact === "EDGE") return out === "CAUGHT" && r.dismissal!.fielderId === c.keeperId ? "EDGE_CAUGHT" : null;
  return contact === "MISS" && ranOn ? "MISSED" : null;
}

/** How likely this umpire is to give it out. The same number for every club and every player. */
export function givenOutBp(kind: T20Appeal["kind"], verdict: Verdict, clearMistakesBp: number, policy: Pick<T20ReviewPolicy, "umpiresCallGivenOutBp" | "tunable"> = T20_REVIEW_POLICY): number {
  if (verdict === "UMPIRES_CALL") return policy.umpiresCallGivenOutBp;
  const t = policy.tunable, share = kind === "LBW" ? (verdict === "OUT" ? t.lbwOutMissed : t.lbwNotOutGiven) : verdict === "OUT" ? t.edgeMissed : t.noEdgeGiven;
  const mistakeBp = Math.min(10000, Math.round((clearMistakesBp * share) / 10000));
  return verdict === "OUT" ? 10000 - mistakeBp : mistakeBp;
}

const G = REVIEW_GEOMETRY, HALF = G.wicketHalfWidthMm, BALL = G.ballRadiusMm;
/** Millimetres from the stumps: where each length bounces, and where it can then hit the pad. */
const LANDS: Readonly<Record<BowledLength, readonly [number, number] | null>> = { YORKER: [900, 2000], FULL: [2700, 5200], GOOD: [5600, 8400], SHORT: [8800, 12500], FULL_TOSS: null };
const PADS: Readonly<Record<BowledLength, readonly [number, number]>> = { YORKER: [250, 800], FULL: [600, 2000], GOOD: [600, 2300], SHORT: [600, 2300], FULL_TOSS: [300, 2000] };
/** How high a ball that hits the stumps can be when it gets there. */
const HITS_AT: Readonly<Record<BowledLength, readonly [number, number]>> = { YORKER: [BALL, 240], FULL: [140, 520], GOOD: [330, G.wicketHeightMm], SHORT: [560, G.wicketHeightMm], FULL_TOSS: [80, 660] };
/** The furthest a ball goes sideways between pad and stumps: one that moved, and one that went straight on. */
const TURNS = 90, STRAIGHT = 25;
/** And the furthest between pitch and pad. */
const FURTHEST = 1200;

/**
 * Where the ball pitched, hit the pad and would have passed the stumps, to fit the verdict, the length and the way it moved. From
 * the pitch on it keeps one line, so the three places are on it: it goes towards the off side if it moved away, and towards leg
 * if it came in. Whole millimetres. `readBallPlaces` then reads the three lights from the places.
 */
export function placeBall(verdict: Verdict, length: BowledLength, moved: Movement, roll: Roll): BallPlaces {
  const between = (draw: keyof typeof DRAW, from: number, to: number) => from + (roll(draw) % (Math.max(from, to) - from + 1));
  const pad = between("IMPACT", ...PADS[length]), lands = LANDS[length], bounce = lands && between("PITCH", ...lands);
  /** How much further it went sideways between pitch and pad than between pad and stumps. */
  const back = bounce === null ? 0 : (bounce - pad) / pad;
  const goes = moved.path === "AWAY" ? -1 : moved.path === "IN" ? 1 : 0, way = goes || (roll("SIDE") % 2 ? 1 : -1), most = Math.min(goes ? TURNS : STRAIGHT, back > 0 ? Math.floor(FURTHEST / back) : TURNS);
  const [low, high] = HITS_AT[length], half = Math.floor((low + high) / 2);
  let height = moved.path === "SKID" || moved.path === "DIP" ? between("HEIGHT", low, half) : moved.path === "LIFT" ? between("HEIGHT", half, high) : between("HEIGHT", low, high);
  let line: number, turn: number;
  /** The most it can turn and still have pitched no further towards leg than the leg stump. */
  const inLine = (from: number, limit: number) => Math.max(0, Math.min(limit, way < 0 && back > 0 ? Math.floor((HALF - from) / back) : limit));
  if (verdict === "OUT") {
    line = between("LINE", -100, 100);
    turn = between("TURN", 0, inLine(line, Math.min(most, way > 0 ? HALF - line : HALF + line)));
  } else if (verdict === "UMPIRES_CALL") {
    const how = roll("REASON") % 10, bounces = length === "GOOD" || length === "SHORT";
    if (how < 2 && way > 0) {
      // It hit the pad only just in line, coming back to hit the stumps.
      const outside = between("EDGE", 1, Math.min(BALL - 1, most));
      line = -(HALF + outside); turn = between("TURN", outside, most);
    } else if (how < 5 && bounces) {
      // It would have touched the bails.
      line = between("LINE", -100, 100); height = G.wicketHeightMm + between("EDGE", 1, BALL - 1);
      turn = between("TURN", 0, inLine(line, Math.min(most, way > 0 ? HALF - line : HALF + line)));
    } else {
      // It would have touched the side of the stumps it was heading for.
      const past = between("EDGE", 1, Math.min(BALL - 1, most, back > 0 && way < 0 ? Math.max(1, Math.floor((2 * HALF) / back)) : BALL));
      turn = between("TURN", past, Math.min(most, way < 0 && back > 0 ? Math.floor((2 * HALF + past) / (1 + back)) : most));
      line = way * (HALF + past - turn);
    }
  } else {
    const how = roll("REASON") % 100;
    if (how < 25 && bounce !== null && way < 0) {
      // Pitched outside leg, then straightened.
      line = between("LINE", -40, 100); turn = Math.min(most, Math.ceil((HALF + between("EDGE", 6, 260) - line) / back));
      // A ball that hardly moves has to be nearer the leg stump to have pitched outside it.
      if (line + turn * back < HALF + 1) line = Math.max(line, Math.ceil(HALF + 1 - turn * back));
    } else if (how < 50) {
      // Hit the pad outside the off stump.
      line = -(HALF + BALL + between("EDGE", 0, 130)); turn = between("TURN", 0, most);
    } else {
      turn = between("TURN", 0, most);
      if (length === "GOOD" && how < 75 || length === "SHORT") { line = between("LINE", -100, 100); height = G.wicketHeightMm + BALL + between("EDGE", 0, 320); }
      else line = way * (HALF + BALL + between("EDGE", 0, 170) - turn);
    }
  }
  const stumps = { lineMm: line + way * turn, heightMm: height }, share = bounce === null ? 0 : 1 - pad / bounce;
  // Rising from the pitch and slowing as it rises; a full toss is still coming down.
  const atPad = bounce === null ? height + Math.round(pad * 0.12) : BALL + Math.round((height - BALL) * share * (1.4 - 0.4 * share));
  return { pitch: bounce === null ? null : { distanceMm: bounce, lineMm: Math.round(line - way * turn * back) }, impact: { distanceMm: pad, lineMm: line, heightMm: atPad }, stumps };
}

export type AppealInput = Readonly<{ seed: string; matchId: string; attemptOrdinal: number; context: ScoringContext; resolution: DeliveryResolution; contact: string | null; bowled: T20BallRecord["bowled"]; umpire: Pick<MatchUmpire, "clearMistakesBp"> }>;
/** The close appeal this ball brings, with its hidden answer, or null as on most balls. */
export function drawT20Appeal(o: AppealInput, policy: T20ReviewPolicy = T20_REVIEW_POLICY): T20Appeal | null {
  const group = appealGroupOf(o.context, o.resolution, o.contact);
  if (!group) return null;
  const roll: Roll = (draw) => random.uint32({ seed: o.seed, domain: "MATCH_DELIVERY", entityId: `${o.matchId}:${o.context.inningsIndex}`, eventOrdinal: o.attemptOrdinal, stageName: T20_REVIEW_STAGE, drawIndex: DRAW[draw] });
  const chance = (draw: keyof typeof DRAW, bp: number) => roll(draw) % 10000 < bp, t = policy.tunable, kind = group === "PAD_OUT" || group === "PAD_NOT_OUT" ? "LBW" as const : "CAUGHT_BEHIND" as const;
  const verdict: Verdict = group === "PAD_OUT" ? (chance("CLIPPING", t.lbwOutClippingBp) ? "UMPIRES_CALL" : "OUT")
    : group === "PAD_NOT_OUT" ? (chance("CLIPPING", t.lbwNotOutClippingBp) ? "UMPIRES_CALL" : "NOT_OUT") : group === "EDGE_CAUGHT" ? "OUT" : "NOT_OUT";
  const appeals = group === "PAD_OUT" || verdict === "UMPIRES_CALL" || chance("APPEAL", group === "PAD_NOT_OUT" ? t.lbwNotOutAppealBp : group === "EDGE_CAUGHT" ? t.thinEdgeBp : t.missAppealBp);
  if (!appeals) return null;
  let evidence: T20ReviewEvidence = { kind: "CAUGHT_BEHIND", edge: verdict === "OUT" };
  if (kind === "LBW") {
    const places = placeBall(verdict, o.bowled.length, o.bowled, roll);
    evidence = { kind, edge: false, length: o.bowled.length, places, readings: readBallPlaces(places) };
  }
  if (verdictOf(evidence) !== verdict) throw new Error("LC_T20_REVIEW_PLACES_DO_NOT_FIT");
  const onField = chance("DECISION", givenOutBp(kind, verdict, o.umpire.clearMistakesBp, policy)) ? "OUT" as const : "NOT_OUT" as const;
  const sureBp = verdict === "UMPIRES_CALL" ? t.sureWhenUmpiresCallBp : verdict === onField ? t.sureWhenRightBp : t.sureWhenWrongBp;
  return { kind, verdict, onField, feeling: chance("FEELING", sureBp) ? "SURE" : "UNSURE", evidence };
}

/**
 * The ball as it goes in the book. Given out, it is the wicket and nothing else. Given not out, it is the generator's ball, unless
 * the finger had gone up first (the ball was dead from then on, so no runs, byes or run out: ICC appendix D, 3.7.1) or the
 * generator had the wicket that was not given: then it is a ball with no run.
 */
export function decidedResolution(r: DeliveryResolution, c: ScoringContext, kind: T20Appeal["kind"], onField: "OUT" | "NOT_OUT", final: "OUT" | "NOT_OUT"): DeliveryResolution {
  if (final === "OUT") return outResolution(r, c, kind);
  if (onField === "NOT_OUT" && (r.dismissal === null || r.dismissal.kind === "RUN_OUT")) return r;
  return { ...r, dismissal: null, batRuns: 0, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, completedRuns: 0, attemptedRuns: 0, boundary: "NONE",
    fieldOutcome: r.fieldOutcome === "CATCH" ? "STOP" : r.fieldOutcome === "RUN_OUT" ? "NONE" : r.fieldOutcome, endsAfter: { ...c.endsBefore } };
}
