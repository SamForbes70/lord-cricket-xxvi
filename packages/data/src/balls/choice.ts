/**
 * How a bowler chooses. The same rule bowls for a user's side, a computer's side and a match nobody watches.
 *
 * It knows the bowler's own balls and ratings, the balls already bowled, the pitch, the stage and how the batter has been
 * batting. It is given no rating of the batter, and it never sees `ballRolls`, so it cannot know how a ball will come out.
 * Better balls are chosen more often, but nothing is certain: the pick is a hash of the match's facts. Pure and deterministic.
 */
import { speedHash, type ExecutedLength } from "../bowling-speed.js";
import type { BallKind, BallPack, IntendedLength } from "./pack.js";
import { comesOutPercent, type BallFacts } from "./read.js";
import { ballSet, callsOf, conditionPercent, isPaceStyle, stockBall, type BallCall, type BallSet } from "./set.js";
import { aimTermBp, chancesFor, EXECUTED_LENGTHS, termsFor, type BallSituation, type TermSums } from "./terms.js";

export type SpellPlan = "SWING" | "YORKERS" | "SHORT" | "CHANGE";
/** What the bowler knows. `batter` is always null and `aggression` is the last seen, not the plan for this ball. */
export type ChoiceView = Readonly<{ situation: BallSituation & Readonly<{ batter: null }>;
  /** What the game's repeat rule would now take from a miss and an edge, and add to a hit, at each length aimed at. */
  repeatedBp: Readonly<Record<IntendedLength, number>>;
  /** Lengths the bowler has been told to leave out. The trials never set it, and a bowler without it chooses exactly as they did there. */
  leftOut?: readonly IntendedLength[] | undefined }>;

const div = (n: number, d: number): number => Math.floor((2 * n + d) / (2 * d));
const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(high, n));
const LADDER: readonly IntendedLength[] = ["YORKER", "FULL", "GOOD", "SHORT"];

/** Percent for each length a ball aimed at one length may turn out to be, times 100. */
export function lengthChances(p: BallPack, call: BallCall, control: number): Readonly<Record<ExecutedLength, number>> {
  const h = p.choice.hits, weight = 120 * (control - 50) + aimTermBp(p, call, control);
  const hit = clamp(100 * h.even + div(h.perThousandHundredths * weight, 100), 100 * h.least, 100 * h.most), miss = 10000 - hit;
  const out: Record<ExecutedLength, number> = { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0, FULL_TOSS: 0 };
  out[call.length] = hit;
  if (call.length === "YORKER") {
    const y = p.accuracy.yorkerMiss, toss = div(miss * y.FULL_TOSS, y.FULL + y.FULL_TOSS);
    out.FULL_TOSS = toss; out.FULL = miss - toss;
    return out;
  }
  const i = LADDER.indexOf(call.length), sides = [LADDER[i - 1], LADDER[i + 1]].filter((x): x is IntendedLength => x !== undefined), gross = div(miss, 6);
  out[i < 2 ? "FULL_TOSS" : "FULL"] += gross;
  for (const side of sides) out[side] += Math.floor((miss - gross) / sides.length);
  return out;
}

function valueOf(p: BallPack, t: TermSums, repeatedBp: number): number {
  const w = p.choice.worthPerThousand, c = t.contact;
  // The limit holds here too, so a ball that is already at it is not thought to gain more.
  const held = (bp: number) => clamp(bp, -p.boundBp, p.boundBp);
  return w.MISS * held(c.MISS - repeatedBp) + w.EDGE * held(c.EDGE - repeatedBp) + w.PAD * held(c.PAD) + w.GROUND * held(c.GROUND + repeatedBp) + w.AERIAL * held(c.AERIAL + repeatedBp)
    + w["0"] * held(t.runs["0"]) + w["4"] * held(t.runs["4"]) + w["6"] * held(t.runs["6"]) + w.BOWLED * t.dismissal.BOWLED + w.LBW * t.dismissal.LBW;
}

/** What a ball is worth to the bowling side now, on public facts, in thousandths of a run. Higher is better. */
export function ballWorth(p: BallPack, v: ChoiceView, call: BallCall, grip: number): number {
  const s = v.situation, legal = s.at.legalBalls;
  const base = p.choice.lengths[legal < 36 ? "POWERPLAY" : legal < p.stage.lateFromBall ? "MIDDLE" : "DEATH"][s.aggression >= 3 ? "attack" : "calm"];
  const out = comesOutPercent(p, call.kind, grip, conditionPercent(p, call.kind, s.at, s.aggression)), lengths = lengthChances(p, call, s.bowler.control);
  let worth = 0;
  for (const length of EXECUTED_LENGTHS) {
    const chance = lengths[length];
    if (chance === 0) continue;
    // Thousandths of a run, times 1,000 for the terms' basis points.
    let here = 1000 * base[length];
    for (const cameOut of [true, false]) {
      const share = cameOut ? out : 100 - out;
      if (share === 0) continue;
      const read = chancesFor(p, s, call.kind, length, cameOut), value = (answer: "FOOLED" | "PICKED" | "AS_IT_CAME") => valueOf(p, termsFor(p, s, call.kind, length, cameOut, answer), length === call.length ? v.repeatedBp[call.length] : 0);
      const plain = value("AS_IT_CAME");
      here += div(share * (length === "FULL_TOSS" ? plain : plain + div(read.fooled * (value("FOOLED") - plain) + read.picked * (value("PICKED") - plain), 10000)), 100);
    }
    worth += chance * here;
  }
  return div(worth, 10_000_000);
}

/** Whether a spell plan leans towards this ball. */
export function inPlan(plan: SpellPlan, pace: boolean, call: BallCall): boolean {
  const swings: readonly BallKind[] = ["OUTSWINGER", "INSWINGER"], changes: readonly BallKind[] = ["SLOWER", "OUT_CUTTER", "IN_CUTTER"];
  if (plan === "SWING") return pace ? swings.includes(call.kind) : call.kind === "BREAK";
  if (plan === "YORKERS") return call.length === (pace ? "YORKER" : "FULL");
  if (plan === "SHORT") return pace ? call.length === "SHORT" : call.kind === "QUICKER" || call.length === "SHORT";
  return pace ? changes.includes(call.kind) : call.kind !== stockBall("OFF_SPIN");
}

export type RatedCall = Readonly<{ call: BallCall; grip: number; worth: number }>;
/** Every ball the bowler could bowl now, best first. */
export function ratedCalls(p: BallPack, v: ChoiceView, set: BallSet = ballSet(p, v.situation.bowler)): readonly RatedCall[] {
  const grip = new Map(set.map((b) => [b.kind, b.grip]));
  return callsOf(p, set).map((call, order) => ({ call, order, grip: grip.get(call.kind)!, worth: ballWorth(p, v, call, grip.get(call.kind)!) }))
    .sort((a, b) => b.worth - a.worth || a.order - b.order).map(({ call, grip: g, worth }) => ({ call, grip: g, worth }));
}

/** The bowler's own choice, or, with a plan, the same choice leaning one way. Lengths they were told to leave out are never picked. */
export function bowlerChoice(p: BallPack, v: ChoiceView, facts: BallFacts, plan: SpellPlan | null = null): RatedCall {
  const pace = isPaceStyle(v.situation.bowler.style), c = p.choice;
  const all = ratedCalls(p, v), allowed = v.leftOut?.length ? all.filter((r) => !v.leftOut!.includes(r.call.length)) : all;
  // Every bowler has a ball at a good or full length, so something is always left; if a pack ever changed that, the order gives way.
  const rated = (allowed.length > 0 ? allowed : all).map((r) => ({ ...r, worth: r.worth + (plan !== null && inPlan(plan, pace, r.call) ? c.planLean : 0) }));
  const best = Math.max(...rated.map((r) => r.worth));
  const weights = rated.map((r) => { const near = Math.max(0, c.spread - (best - r.worth)); return near * near; });
  let at = speedHash(`LC_BOWLER_CHOICE|${facts.matchId}|${facts.attemptOrdinal}|${facts.bowlerId}`) % weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < rated.length; i += 1) { at -= weights[i]!; if (at < 0) return rated[i]!; }
  return rated[0]!;
}
