/**
 * The bowler chooses the ball: every number of the trial model, in one pack (docs/pavilion/step13/BALL_CHOICE_DESIGN.md).
 *
 * RESEARCH ONLY for now: nothing in the game imports this folder. DESIGN CHOICES, NOT FITTED: the project has no recorded
 * swing, seam or spin. Sizes are additive basis points (10,000 = 1 logit) on categories the delivery model already has.
 * Pure data, integers only. Every function in this folder takes the pack as an argument, so a trial can change a value.
 */
import type { ExecutedLength } from "../bowling-speed.js";

export type BallKind = "STRAIGHT" | "OUTSWINGER" | "INSWINGER" | "OUT_SEAMER" | "IN_SEAMER" | "OUT_CUTTER" | "IN_CUTTER" | "SLOWER" | "BOUNCER"
  | "BREAK" | "OVERSPINNER" | "ARM_BALL" | "QUICKER" | "CARROM" | "WRONG_UN" | "FLIPPER";
export type IntendedLength = "YORKER" | "FULL" | "GOOD" | "SHORT";
export type ContactKey = "MISS" | "PAD" | "GROUND" | "AERIAL" | "EDGE";
export type RunKey = "0" | "4" | "6";
export type DismissalKey = "BOWLED" | "LBW";
/** What a ball adds, in basis points. Keys left out add nothing. */
export type BallTerms = Readonly<{ contact?: Readonly<Partial<Record<ContactKey, number>>>; runs?: Readonly<Partial<Record<RunKey, number>>>; dismissal?: Readonly<Partial<Record<DismissalKey, number>>> }>;
/** What makes a ball do more or less. */
export type Condition = "NONE" | "NEW_BALL" | "SEAM" | "TURN" | "OLD_BALL" | "ATTACK";
/** The kind of trouble a ball causes, for the batter on strike. */
export type Shape = "STRAIGHT" | "AWAY" | "IN" | "SLOW" | "BOUNCE" | "SKID";
export type Percents = Readonly<Record<ExecutedLength, number>>;
/** A straight line between two points, held level outside them. */
export type Line = Readonly<{ from: number; to: number; at: number; until: number }>;

export type KindPack = Readonly<{
  /** Where it goes for a right-hander. Null: the same for both hands. */
  moves: "AWAY" | "IN" | null;
  shape: Exclude<Shape, "AWAY" | "IN"> | "MOVES";
  condition: Condition;
  /** The rating for bowling it, in tenths of each. */
  grip: Readonly<{ movement: number; control: number; variation: number; less: number }>;
  /** What it does when it comes out right, before the condition. For `MOVES`, one for each way. */
  own: BallTerms | Readonly<{ AWAY: BallTerms; IN: BallTerms }>;
  /** How much of `own` it keeps at the length bowled, in percent. */
  lengths: Percents;
  /** The lengths it may be aimed at. */
  aims: readonly IntendedLength[];
  /** Readiness points it hides. */
  hides: number;
  /** Taken from the weight of the intended length, for a control rating of 50. */
  difficultyBp: number;
  /** Tenths of a km/h faster or slower than the bowler's ball. */
  speedTenths: number;
}>;

const allLengths = (YORKER: number, FULL: number, GOOD: number, SHORT: number): Percents => ({ YORKER, FULL, GOOD, SHORT, FULL_TOSS: 0 });
const PACE_AIMS = ["YORKER", "FULL", "GOOD", "SHORT"] as const, SPIN_AIMS = ["FULL", "GOOD", "SHORT"] as const;

const SWING = {
  AWAY: { contact: { EDGE: 1800, MISS: 1200 } },
  IN: { contact: { PAD: 1800, MISS: 900 }, dismissal: { BOWLED: 1200, LBW: 1000 } },
} as const;
const SEAM = {
  AWAY: { contact: { EDGE: 1800, MISS: 1800 } },
  IN: { contact: { PAD: 1800, MISS: 1400 }, dismissal: { BOWLED: 1200, LBW: 800 } },
} as const;
const CUT = {
  AWAY: { contact: { EDGE: 1500, MISS: 1200 }, runs: { "4": -700, "6": -700 } },
  IN: { contact: { PAD: 1400, MISS: 1200 }, runs: { "4": -700, "6": -700 }, dismissal: { BOWLED: 800, LBW: 600 } },
} as const;
const TURN = {
  AWAY: { contact: { EDGE: 1500, MISS: 1500 } },
  IN: { contact: { PAD: 1600, MISS: 1300 }, dismissal: { BOWLED: 800, LBW: 800 } },
} as const;
const swing = (moves: "AWAY" | "IN"): KindPack => ({ moves, shape: "MOVES", condition: "NEW_BALL", grip: { movement: 7, control: 3, variation: 0, less: 0 }, own: SWING,
  lengths: allLengths(100, 100, 100, 30), aims: ["YORKER", "FULL", "GOOD"], hides: 2, difficultyBp: 500, speedTenths: 0 });
const seam = (moves: "AWAY" | "IN"): KindPack => ({ moves, shape: "MOVES", condition: "SEAM", grip: { movement: 5, control: 5, variation: 0, less: 0 }, own: SEAM,
  lengths: allLengths(40, 80, 100, 60), aims: ["FULL", "GOOD"], hides: 4, difficultyBp: 500, speedTenths: 0 });
const cutter = (moves: "AWAY" | "IN"): KindPack => ({ moves, shape: "MOVES", condition: "OLD_BALL", grip: { movement: 5, control: 3, variation: 2, less: 0 }, own: CUT,
  lengths: allLengths(50, 90, 100, 70), aims: ["FULL", "GOOD"], hides: 4, difficultyBp: 500, speedTenths: -60 });

export const BALL_PACK_START = {
  packVersion: "LC_BALL_CHOICE_TRIAL_PACK",
  /** How many balls besides the stock ball: 1, then one more at each of these variation ratings. Pace bowlers have one more still. */
  set: { variationSteps: [50, 65], paceExtra: 1, /** Swing against the bowler's natural way; seam and cutters against it. */ againstSwing: 8, againstSeam: 4 },
  kinds: {
    STRAIGHT: { moves: null, shape: "STRAIGHT", condition: "NONE", grip: { movement: 0, control: 10, variation: 0, less: 0 }, own: {}, lengths: allLengths(100, 100, 100, 100), aims: PACE_AIMS, hides: 0, difficultyBp: 0, speedTenths: 0 },
    OUTSWINGER: swing("AWAY"), INSWINGER: swing("IN"), OUT_SEAMER: seam("AWAY"), IN_SEAMER: seam("IN"), OUT_CUTTER: cutter("AWAY"), IN_CUTTER: cutter("IN"),
    SLOWER: { moves: null, shape: "SLOW", condition: "ATTACK", grip: { movement: 0, control: 4, variation: 6, less: 0 }, own: { contact: { MISS: 1500, EDGE: 800 }, runs: { "4": -2000, "6": -2500 } },
      lengths: allLengths(100, 100, 100, 60), aims: ["FULL", "GOOD", "SHORT"], hides: 6, difficultyBp: 800, speedTenths: -180 },
    BOUNCER: { moves: null, shape: "BOUNCE", condition: "NONE", grip: { movement: 5, control: 5, variation: 0, less: 0 }, own: { contact: { MISS: 1800, EDGE: 500 }, runs: { "0": 500, "4": -500 } },
      lengths: allLengths(0, 0, 0, 100), aims: ["SHORT"], hides: 0, difficultyBp: 500, speedTenths: 0 },
    BREAK: { moves: null, shape: "MOVES", condition: "TURN", grip: { movement: 7, control: 3, variation: 0, less: 0 }, own: TURN, lengths: allLengths(50, 100, 100, 60), aims: SPIN_AIMS, hides: 0, difficultyBp: 0, speedTenths: 0 },
    OVERSPINNER: { moves: null, shape: "SLOW", condition: "ATTACK", grip: { movement: 5, control: 5, variation: 0, less: 0 }, own: { contact: { MISS: 1200, EDGE: 1000 }, runs: { "4": -1000, "6": -2000 } },
      lengths: allLengths(50, 100, 100, 50), aims: SPIN_AIMS, hides: 2, difficultyBp: 300, speedTenths: -20 },
    ARM_BALL: { moves: null, shape: "SKID", condition: "TURN", grip: { movement: 0, control: 6, variation: 4, less: 0 }, own: { contact: { PAD: 1600, MISS: 1200 }, dismissal: { BOWLED: 1500, LBW: 1000 } },
      lengths: allLengths(100, 100, 100, 50), aims: SPIN_AIMS, hides: 3, difficultyBp: 200, speedTenths: 30 },
    QUICKER: { moves: null, shape: "SKID", condition: "ATTACK", grip: { movement: 0, control: 10, variation: 0, less: 0 }, own: { contact: { MISS: 1000, PAD: 500 }, runs: { "4": -1500, "6": -3000 } },
      lengths: allLengths(100, 100, 100, 70), aims: SPIN_AIMS, hides: 1, difficultyBp: 200, speedTenths: 60 },
    CARROM: { moves: null, shape: "MOVES", condition: "TURN", grip: { movement: 3, control: 0, variation: 7, less: 6 }, own: TURN, lengths: allLengths(50, 100, 100, 50), aims: SPIN_AIMS, hides: 7, difficultyBp: 1200, speedTenths: 20 },
    WRONG_UN: { moves: null, shape: "MOVES", condition: "TURN", grip: { movement: 3, control: 0, variation: 7, less: 0 }, own: TURN, lengths: allLengths(50, 100, 100, 50), aims: SPIN_AIMS, hides: 7, difficultyBp: 1200, speedTenths: 0 },
    FLIPPER: { moves: null, shape: "SKID", condition: "NONE", grip: { movement: 0, control: 5, variation: 5, less: 6 }, own: { contact: { PAD: 1500, MISS: 1000 }, dismissal: { BOWLED: 1500, LBW: 1000 } },
      lengths: allLengths(60, 100, 100, 40), aims: SPIN_AIMS, hides: 6, difficultyBp: 1200, speedTenths: 40 },
  } satisfies Record<BallKind, KindPack> as Readonly<Record<BallKind, KindPack>>,
  /** Percent of `own`, by legal balls bowled in the innings, by the pitch, or by the batter's aggression (0 to 4). */
  conditions: {
    NEW_BALL: { from: 130, to: 40, at: 12, until: 60 } as Line,
    OLD_BALL: { from: 30, to: 110, at: 12, until: 60 } as Line,
    SEAM: { from: 40, to: 150, at: 3900, until: 7300 } as Line,
    TURN: { from: 40, to: 150, at: 3600, until: 6700 } as Line,
    ATTACK: [-60, -50, -30, 80, 120] as readonly number[],
  },
  /** A full straight ball still shapes a little with the new ball; a good length is in the slot for a batter swinging late on. */
  stage: {
    fullNewBall: { contact: { EDGE: 1500, MISS: 1500, PAD: 1000 }, runs: { "4": -500 } } as BallTerms,
    goodLateAttack: { contact: { MISS: -500 }, runs: { "4": 1500, "6": 2000 } } as BallTerms,
    lateFromBall: 90,
  },
  /** Did it do what it was meant to? Percent, for a grip of 60 and a condition of 100%. */
  comesOut: { atSixty: 72, perTenGrip: 8, perTenCondition: 1, least: 30, most: 95 },
  /** A ball that did not move, turn or dip as it was meant to. */
  failed: { contact: { MISS: -400, EDGE: -400, GROUND: 300 }, runs: { "4": 500 } } as BallTerms,
  accuracy: {
    /** Of the generator's 30 parts in 100 that miss a yorker: full, full toss. Today 25 and 5. */
    yorkerMiss: { FULL: 1000, FULL_TOSS: 2000 },
    /** Taken from the weight of the intended length, for a control rating of 50. */
    lengthDifficultyBp: { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0 } as Readonly<Record<IntendedLength, number>>,
  },
  read: {
    /** Batter's ability, in tenths of each rating. */
    ability: { timing: 4, defence: 3, against: 3, centre: 60, /** Readiness points for ten points of ability. */ perTen: 5 },
    /** Readiness points for a new batter, and once set. */
    settling: { from: -8, to: 8, at: 0, until: 20 } as Line,
    /** This bowler's last balls, newest first. */
    memory: [1000, 800, 640, 512, 410, 328, 262, 210, 168, 134, 107, 86] as readonly number[],
    /** What a batter expects before seeing any, worth this many newest balls (in thousandths). */
    priorWeight: 2000,
    /** Percent of balls. The rest of each hundred is spread over balls not seen. */
    priorStock: 40, priorOther: 10,
    priorLength: { YORKER: 10, FULL: 25, GOOD: 50, SHORT: 15 } as Readonly<Record<IntendedLength, number>>,
    /** Percent of expectation that comes from the kind of ball; the rest is its length. */
    kindShare: 60,
    expectCentre: 35, /** Readiness points for a whole. */ expectPoints: 80,
    /** Readiness points hidden for ten points of variation over the centre. */
    disguisePerTen: 3, disguiseCentre: 60,
    /** Percent fooled and picked at a readiness of 50, and for each point from it, in hundredths. */
    even: 25, perPointHundredths: 75, least: 5, most: 60,
  },
  /** When fooled. Picked takes the same away, times `pickedPercent`. */
  fooled: {
    STRAIGHT: { contact: { MISS: 3000, EDGE: 3000, PAD: 1500 } },
    AWAY: { contact: { EDGE: 3500, MISS: 3500 } },
    IN: { contact: { MISS: 3500, PAD: 3500, EDGE: 1500 }, dismissal: { BOWLED: 1500, LBW: 1000 } },
    SLOW: { contact: { MISS: 2500, EDGE: 2500, AERIAL: 1000 }, runs: { "4": -2000, "6": -2500 } },
    BOUNCE: { contact: { EDGE: 3500, MISS: 3500 }, runs: { "4": -1000, "6": -1000 } },
    SKID: { contact: { MISS: 3000, PAD: 3500 }, dismissal: { BOWLED: 2000, LBW: 1000 } },
  } satisfies Record<Shape, BallTerms> as Readonly<Record<Shape, BallTerms>>,
  pickedPercent: 100,
  /** Added to every ball, so that an average ball to an average batter plays as it does without this model. */
  centre: { PACE: {} as BallTerms, SPIN: {} as BallTerms },
  /** The limit on every outcome's total: speed, effort, tiredness, repetition, ball and read together. */
  boundBp: 7000,
  choice: {
    /** What 1,000 basis points on an outcome is worth to the bowling side, in thousandths of a run, by length bowled. */
    worthPerThousand: { MISS: 60, EDGE: 25, PAD: 40, GROUND: -60, AERIAL: 0, "0": 60, "4": -45, "6": -35, BOWLED: 20, LBW: 8 } as Readonly<Record<ContactKey | RunKey | DismissalKey, number>>,
    /** What a length is worth to the bowling side against a good length, in thousandths of a run a ball: batter not attacking, then attacking. */
    lengths: {
      POWERPLAY: { calm: { YORKER: 0, FULL: -200, GOOD: 0, SHORT: -250, FULL_TOSS: -600 }, attack: { YORKER: 100, FULL: -200, GOOD: 0, SHORT: -300, FULL_TOSS: -800 } },
      MIDDLE: { calm: { YORKER: 0, FULL: -200, GOOD: 0, SHORT: -250, FULL_TOSS: -600 }, attack: { YORKER: 100, FULL: -200, GOOD: 0, SHORT: -300, FULL_TOSS: -800 } },
      DEATH: { calm: { YORKER: 0, FULL: -200, GOOD: 0, SHORT: -250, FULL_TOSS: -600 }, attack: { YORKER: 200, FULL: -200, GOOD: 0, SHORT: -300, FULL_TOSS: -800 } },
    } as Readonly<Record<"POWERPLAY" | "MIDDLE" | "DEATH", Readonly<Record<"calm" | "attack", Readonly<Record<ExecutedLength, number>>>>>>,
    /** Percent of balls that hit the length, for a control of 50, and what 1,000 basis points on that weight moves it. */
    hits: { even: 70, perThousandHundredths: 210, least: 35, most: 90 },
    /** A ball this much worse than the best (thousandths of a run) is not bowled. Closer ones are bowled more often. */
    spread: 150,
    /** What a spell plan adds to the balls it names. */
    planLean: 120,
  },
} as const;

type Widen<T> = T extends number ? number : T extends string ? T : T extends readonly unknown[] ? T : { readonly [K in keyof T]: Widen<T[K]> };
export type BallPack = Widen<typeof BALL_PACK_START>;
