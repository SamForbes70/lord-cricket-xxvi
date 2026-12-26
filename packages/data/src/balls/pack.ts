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
  /** Added whenever the ball is this one, whatever the conditions. */
  always?: BallTerms;
  /** Added while none of the bowler's last six was this ball, and taken away when two or more were. */
  rare?: BallTerms;
  /** Added when three or more of the bowler's last six were this ball. */
  often?: BallTerms;
  /** Added when the bowler's last ball was this one too. */
  again?: BallTerms;
  /** Tenths of a km/h faster or slower than the bowler's ball. */
  speedTenths: number;
}>;

/** What a rare ball gains from not having been seen. */
const UNSEEN = { contact: { MISS: 2500 }, runs: { "4": -1000 } } as const;
const allLengths = (YORKER: number, FULL: number, GOOD: number, SHORT: number): Percents => ({ YORKER, FULL, GOOD, SHORT, FULL_TOSS: 0 });
const PACE_AIMS = ["YORKER", "FULL", "GOOD", "SHORT"] as const, SPIN_AIMS = ["FULL", "GOOD", "SHORT"] as const;

const SWING = {
  AWAY: { contact: { EDGE: 1800, MISS: 1200 } },
  IN: { contact: { PAD: 2600, MISS: 2200 }, dismissal: { BOWLED: 1200, LBW: 1000 } },
} as const;
const SEAM = {
  AWAY: { contact: { EDGE: 3700, MISS: 3700 } },
  IN: { contact: { PAD: 3200, MISS: 3100 }, dismissal: { BOWLED: 1500, LBW: 1000 } },
} as const;
const CUT = {
  AWAY: { contact: { EDGE: 1700, MISS: 1500 }, runs: { "4": -900, "6": -700 } },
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
  lengths: allLengths(50, 90, 100, 70), aims: ["FULL", "GOOD"], hides: 4, difficultyBp: 500, always: { runs: { "4": -200 } }, speedTenths: -60 });

export const BALL_PACK_START = {
  packVersion: "LC_BALL_CHOICE_TRIAL_PACK",
  /** How many balls besides the stock ball: 1, then one more at each of these variation ratings. Pace bowlers have one more still. */
  set: { variationSteps: [50, 65], paceExtra: 1, /** Swing against the bowler's natural way; seam and cutters against it. */ againstSwing: 8, againstSeam: 4 },
  kinds: {
    STRAIGHT: { moves: null, shape: "STRAIGHT", condition: "NONE", grip: { movement: 0, control: 10, variation: 0, less: 0 }, often: { runs: { "0": -800, "4": 2100 } }, own: { contact: { GROUND: 700 }, runs: { "4": 1000 } }, lengths: allLengths(100, 100, 100, 100), aims: PACE_AIMS, hides: 0, difficultyBp: 0, speedTenths: 0 },
    OUTSWINGER: swing("AWAY"), INSWINGER: swing("IN"), OUT_SEAMER: seam("AWAY"), IN_SEAMER: seam("IN"), OUT_CUTTER: cutter("AWAY"), IN_CUTTER: cutter("IN"),
    SLOWER: { moves: null, shape: "SLOW", condition: "ATTACK", grip: { movement: 0, control: 4, variation: 6, less: 0 }, own: { contact: { MISS: 1500, EDGE: 800 }, runs: { "4": -1700, "6": -2000 } },
      lengths: allLengths(100, 100, 100, 60), aims: ["FULL", "GOOD", "SHORT"], hides: 6, difficultyBp: 800, always: { runs: { "4": 400, "6": 1000 } }, speedTenths: -180 },
    BOUNCER: { moves: null, shape: "BOUNCE", condition: "NONE", grip: { movement: 5, control: 5, variation: 0, less: 0 }, again: { contact: { MISS: -2000 }, runs: { "4": 2500, "6": 2000 } }, own: { contact: { MISS: 3000, EDGE: 2000, GROUND: -4000, AERIAL: -2500 }, runs: { "0": 1500, "4": -1500 } },
      lengths: allLengths(0, 0, 0, 100), aims: ["SHORT"], hides: 4, difficultyBp: 300, speedTenths: 0 },
    BREAK: { moves: null, shape: "MOVES", condition: "TURN", grip: { movement: 7, control: 3, variation: 0, less: 0 }, own: TURN, lengths: allLengths(50, 100, 100, 60), aims: SPIN_AIMS, hides: 0, difficultyBp: 0, always: { runs: { "4": 300 } }, speedTenths: 0 },
    OVERSPINNER: { moves: null, shape: "SLOW", condition: "ATTACK", grip: { movement: 5, control: 5, variation: 0, less: 0 }, own: { contact: { MISS: 1200, EDGE: 1000 }, runs: { "4": -1000, "6": -2000 } },
      lengths: allLengths(50, 100, 100, 50), aims: SPIN_AIMS, hides: 2, difficultyBp: 300, speedTenths: -20 },
    ARM_BALL: { moves: null, shape: "SKID", condition: "TURN", grip: { movement: 0, control: 6, variation: 4, less: 0 }, own: { contact: { PAD: 2600, MISS: 2200 }, dismissal: { BOWLED: 1500, LBW: 1000 } },
      lengths: allLengths(100, 100, 100, 50), aims: SPIN_AIMS, hides: 3, difficultyBp: 200, always: { runs: { "4": 900 } }, speedTenths: 30 },
    QUICKER: { moves: null, shape: "SKID", condition: "ATTACK", grip: { movement: 0, control: 10, variation: 0, less: 0 }, own: { contact: { MISS: 1000, PAD: 500 }, runs: { "4": -1500, "6": -3000 } },
      lengths: allLengths(100, 100, 100, 70), aims: SPIN_AIMS, hides: 1, difficultyBp: 200, speedTenths: 60 },
    CARROM: { moves: null, shape: "MOVES", condition: "NONE", grip: { movement: 3, control: 0, variation: 7, less: 6 }, own: TURN, lengths: allLengths(50, 100, 100, 50), aims: SPIN_AIMS, hides: 7, difficultyBp: 1200, rare: { contact: { MISS: 3200 }, runs: { "4": -1500 } }, always: { runs: { "4": -400 } }, speedTenths: 20 },
    WRONG_UN: { moves: null, shape: "MOVES", condition: "NONE", grip: { movement: 3, control: 0, variation: 7, less: 0 }, own: TURN, lengths: allLengths(50, 100, 100, 50), aims: SPIN_AIMS, hides: 7, difficultyBp: 1200, rare: UNSEEN, speedTenths: 0 },
    FLIPPER: { moves: null, shape: "SKID", condition: "NONE", grip: { movement: 0, control: 5, variation: 5, less: 6 }, own: { contact: { PAD: 1500, MISS: 1000 }, dismissal: { BOWLED: 1500, LBW: 1000 } },
      lengths: allLengths(60, 100, 100, 40), aims: SPIN_AIMS, hides: 6, difficultyBp: 1200, rare: UNSEEN, speedTenths: 40 },
  } satisfies Record<BallKind, KindPack> as Readonly<Record<BallKind, KindPack>>,
  /** Percent of `own`, by legal balls bowled in the innings, by the pitch, or by the batter's aggression (0 to 4). */
  conditions: {
    NEW_BALL: { from: 150, to: -250, at: 12, until: 54 } as Line,
    OLD_BALL: { from: -170, to: 230, at: 12, until: 54 } as Line,
    SEAM: { from: -200, to: 240, at: 3900, until: 7300 } as Line,
    TURN: { from: -220, to: 290, at: 3600, until: 6700 } as Line,
    ATTACK: [-70, -70, -60, 80, 120] as readonly number[],
  },
  /** What a length or a straight ball gains or loses by the moment. */
  stage: {
    /** A full ball from a pace bowler with the new ball, in percent of how new it is. */
    fullNewBall: { contact: { EDGE: 2000, MISS: 2000, PAD: 1500 }, runs: { "4": -2000 } } as BallTerms,
    /** The same for a spinner, who gets a little drift. */
    fullNewBallSpin: { contact: { EDGE: 2000, MISS: 2000 }, runs: { "4": -1500 } } as BallTerms,
    /** A good length is in the slot for a batter swinging late on. */
    goodLateAttack: { contact: { MISS: -1000 }, runs: { "0": -800, "4": 2600, "6": 2600 } } as BallTerms,
    /** Late in the innings a full ball that is not a yorker goes a long way. */
    fullLate: { runs: { "4": 1200, "6": 2000 } } as BallTerms,
    lateFromBall: 90,
    /** A yorker late in the innings, when the batter wants to swing under it. */
    yorkerLate: { runs: { "0": 500, "4": -1000, "6": -1000 } } as BallTerms,
    /** A good length is a little harder to hit away than calibrated-t20-04 has it, to keep its place beside the others. */
    good: { runs: { "4": -700 } } as BallTerms,
    /** A full ball before the last five overs, for the same reason. */
    full: { runs: { "0": 250, "4": -400 } } as BallTerms,
    /** A short ball straight after a short ball: the batter is on the back foot already. */
    shortAgain: { runs: { "0": -500, "4": 1200, "6": 800 } } as BallTerms,
    /** A yorker straight after a yorker, with the batter waiting deep. */
    yorkerAgain: { runs: { "0": -800, "4": 2200, "6": 2000 } } as BallTerms,
    /** The first short ball after this many of the bowler's that were not. */
    shortSurprise: { contact: { MISS: 3000, EDGE: 2000, GROUND: -3500, AERIAL: -2000 }, runs: { "0": 4300, "4": -3500, "6": -3500 } } as BallTerms,
    shortSurpriseAfter: 6,
    /** Percent of both short-ball terms a pace bowler and a spinner get: a spinner has no bounce to surprise with. */
    shortPercent: { PACE: 125, SPIN: 112 },
    /** Any short ball: harder to score from than calibrated-t20-04 has it, which gives a bowler no reason to bowl one. */
    short: { contact: { MISS: 1000, EDGE: 1000, GROUND: -500 }, runs: { "0": 2000, "4": -1000 } } as BallTerms,
    /** A straight ball to a batter from number eight down. */
    straightLowerOrder: { contact: { MISS: 5500 }, runs: { "0": 1000, "4": -1500 }, dismissal: { BOWLED: 5000, LBW: 2000 } } as BallTerms,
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
    expectCentre: 35, /** Readiness points for a whole. */ expectPoints: 115,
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
  /** Percent of `rare` taken away once two of the last six were that ball. */
  rareShownPercent: 140,
  /** Added to every ball, so that an average ball to an average batter plays as it does without this model. */
  centre: { PACE: { contact: { MISS: -1000, EDGE: -1000 }, runs: { "0": -1800, "4": 1000, "6": 500 }, dismissal: { BOWLED: -1000, LBW: -1000 } } as BallTerms, SPIN: { contact: { MISS: -1000, EDGE: -1000 }, runs: { "0": -1800, "4": 1000, "6": 500 }, dismissal: { BOWLED: -1000, LBW: -1000 } } as BallTerms },
  /** The same, for a batter only defending or nudging (aggression 0 or 1), as in an easy chase. */
  centreDefending: { runs: { "0": 1000, "4": -1000 } } as BallTerms,
  /** The limit on every outcome's total: speed, effort, tiredness, repetition, ball and read together. */
  boundBp: 7000,
  choice: {
    /** What 1,000 basis points on an outcome is worth to the bowling side, in thousandths of a run, by length bowled. */
    worthPerThousand: { MISS: 11, EDGE: 10, PAD: 4, GROUND: -13, AERIAL: -9, "0": 25, "4": -24, "6": -15, BOWLED: 5, LBW: 2 } as Readonly<Record<ContactKey | RunKey | DismissalKey, number>>,
    /** What a length is worth to the bowling side against a good length, in thousandths of a run a ball: batter not attacking, then attacking. */
    lengths: {
      POWERPLAY: { calm: { YORKER: 0, FULL: -100, GOOD: 0, SHORT: -220, FULL_TOSS: -350 }, attack: { YORKER: 60, FULL: -110, GOOD: 0, SHORT: -270, FULL_TOSS: -450 } },
      MIDDLE: { calm: { YORKER: 0, FULL: -80, GOOD: 0, SHORT: -190, FULL_TOSS: -250 }, attack: { YORKER: 60, FULL: -80, GOOD: 0, SHORT: -270, FULL_TOSS: -420 } },
      DEATH: { calm: { YORKER: 0, FULL: -60, GOOD: 0, SHORT: -160, FULL_TOSS: -150 }, attack: { YORKER: 60, FULL: -80, GOOD: 0, SHORT: -190, FULL_TOSS: -200 } },
    } as Readonly<Record<"POWERPLAY" | "MIDDLE" | "DEATH", Readonly<Record<"calm" | "attack", Readonly<Record<ExecutedLength, number>>>>>>,
    /** Percent of balls that hit the length, for a control of 50, and what 1,000 basis points on that weight moves it. */
    hits: { even: 70, perThousandHundredths: 210, least: 35, most: 90 },
    /** A ball this much worse than the best (thousandths of a run) is not bowled. Closer ones are bowled more often. */
    spread: 130,
    /** What a spell plan adds to the balls it names. */
    planLean: 170,
  },
} as const;

type Widen<T> = T extends number ? number : T extends string ? T : T extends readonly unknown[] ? T : { readonly [K in keyof T]: Widen<T[K]> };
export type BallPack = Widen<typeof BALL_PACK_START>;
