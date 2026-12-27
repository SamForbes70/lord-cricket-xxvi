/**
 * LC_T20_BALL_RECORD_V1: what one ball was, and what may be shown of it (docs/pavilion/step13/BALL_CHOICE_DESIGN.md
 * sections 6 to 8; docs/pavilion/step13/T20_05_BUILD.md).
 *
 * The match engine LC_T20_MATCH_V4 writes one `BALL_RECORDED` event straight after every `DELIVERY_RECORDED` event. Its
 * payload is a `T20BallRecord`. The picture, the ball call, the replay and the commentary read that record and nothing
 * else about the ball. No other engine writes it, and no older match has one: a screen must do without it.
 *
 * Three rules a screen must keep:
 *  1. Nothing about a ball is shown before it is bowled. The record does not exist until then, so there is nothing to hide.
 *  2. A screen never reads the saved record. It is given a `PublicBall`, made by `ballSeenBy` for the side the player
 *     controls, which leaves out who chose the other side's ball and how hard it was bowled.
 *  3. A bowler's list of balls is shown in full only for the player's own bowlers. The other side's list is
 *     `ballsShownSoFar`, and its best ball comes from `signatureBallSeenBy`.
 *
 * Pure: plain data and small functions, no schema library, so the page can carry it at little cost. The strict schema the
 * engine checks each payload with is `T20BallRecordSchema` (t20-ball-event.ts).
 */
export const T20_BALL_RECORD_VERSION = "LC_T20_BALL_RECORD_V1" as const;
export const T20_BALL_EVENT_TYPE = "BALL_RECORDED" as const;

/** The length the bowler means to bowl. "Full" is what the owner called overpitched. Yorkers are for pace bowlers only. */
export const BALL_LENGTHS = ["YORKER", "FULL", "GOOD", "SHORT"] as const;
export type BallLength = (typeof BALL_LENGTHS)[number];
/** The length that was bowled. A missed yorker is often a full toss. */
export const BOWLED_LENGTHS = ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS"] as const;
export type BowledLength = (typeof BOWLED_LENGTHS)[number];

/**
 * The kinds of ball. A pair of swing, seam or cutter kinds is named for a RIGHT-HANDED batter: a bowler's action does not
 * change with the batter, so the bowler's `outswinger` is an inswinger to a left-hander. Never print a kind: print
 * `ballNameTo(kind, bowlingStyle, batHand)`. `stock` is the bowler's ordinary ball (straight, seam up, for pace; their
 * break for spin). These are also the ball names a bowling plan accepts in `variationId`.
 */
export const BALL_KINDS = [
  "stock",
  "outswinger", "inswinger", "out-seamer", "in-seamer", "out-cutter", "in-cutter", "slower-ball", "bouncer",
  "overspinner", "arm-ball", "quicker-one", "carrom-ball", "wrong-un", "flipper",
] as const;
export type BallKind = (typeof BALL_KINDS)[number];

/**
 * What a bowling plan's `variationId` may say in an LC_T20_MATCH_V4 match (the plan command itself is unchanged; every older
 * engine still accepts `stock` alone):
 *  - `bowlers-choice`: the bowler picks every ball. Every new bowler starts with it.
 *  - a spell plan: the bowler still picks, leaning one way. It lasts while the bowler's spell does.
 *  - one of `BALL_KINDS`: that ball, at the plan's `length`, for the next ball only. Then the order before it is back.
 * With the first two the plan's `length` is not used: the bowler picks the length too. They may also name lengths the bowler
 * is to leave out (`standingOrderId`): `plan-swing.no-yorkers.no-short`. A ball called by hand is bowled whatever they say.
 */
export const BOWLERS_CHOICE = "bowlers-choice" as const;
export const SPELL_PLANS = ["plan-swing", "plan-yorkers", "plan-short", "plan-change"] as const;
export type SpellPlanId = (typeof SPELL_PLANS)[number];
export const isSpellPlan = (id: string): id is SpellPlanId => (SPELL_PLANS as readonly string[]).includes(id);
export const isCalledBall = (id: string): id is BallKind => (BALL_KINDS as readonly string[]).includes(id);

/** The lengths a standing order may tell a bowler to leave out, and how the plan says so. */
const LEFT_OUT_SUFFIX = { YORKER: ".no-yorkers", SHORT: ".no-short" } as const;
export type LeftOutLength = keyof typeof LEFT_OUT_SUFFIX;
export type StandingBallOrder = Readonly<{ order: typeof BOWLERS_CHOICE | SpellPlanId; leftOut: readonly LeftOutLength[] }>;
export const standingOrderId = ({ order, leftOut }: StandingBallOrder): string =>
  order + (["YORKER", "SHORT"] as const).filter((l) => leftOut.includes(l)).map((l) => LEFT_OUT_SUFFIX[l]).join("");
/** The order and its left-out lengths, or null for a called ball or anything else. One spelling only: yorkers before short. */
export function standingOrderOf(id: string): StandingBallOrder | null {
  const order = id.split(".")[0]!;
  if (order !== BOWLERS_CHOICE && !isSpellPlan(order)) return null;
  const found = { order, leftOut: (["YORKER", "SHORT"] as const).filter((l) => id.slice(order.length).includes(LEFT_OUT_SUFFIX[l])) };
  return standingOrderId(found) === id ? found : null;
}

/** Who chose the ball: the bowler (the usual case), the bowler leaning on a plan for the spell, or a called ball. */
export const BALL_CHOOSERS = ["BOWLER", "SPELL_PLAN", "CALLED"] as const;
export type BallChooser = (typeof BALL_CHOOSERS)[number];

/** Did the batter read it? The owner's three answers: picked it, played it as it came, fooled. */
export const BALL_READS = ["PICKED", "AS_IT_CAME", "FOOLED"] as const;
export type BallRead = (typeof BALL_READS)[number];

/** What the ball did, for the batter who faced it. `STRAIGHT` also covers movement that did not come out. */
export const BALL_PATHS = ["STRAIGHT", "AWAY", "IN", "DIP", "LIFT", "SKID"] as const;
export type BallPath = (typeof BALL_PATHS)[number];
/** Where on its way to the batter it moved: in the air, off the pitch, or neither. */
export const BALL_MOVES_FROM = ["AIR", "PITCH", "NONE"] as const;
export type BallMovesFrom = (typeof BALL_MOVES_FROM)[number];

/** The saved facts of one ball: the payload of a `BALL_RECORDED` event. Ids, enums and whole numbers only. */
export type T20BallRecord = Readonly<{
  version: typeof T20_BALL_RECORD_VERSION;
  /** The ball's place in the match, wides and no-balls counted: the `attemptOrdinal` of the delivery it follows. */
  attemptOrdinal: number;
  inningsIndex: 0 | 1;
  /** Legal balls bowled in the innings before this one: the over is this divided by 6. */
  legalBallsBefore: number;
  bowlerId: string;
  strikerId: string;
  chosenBy: BallChooser;
  /** What the bowler meant to bowl. */
  meant: Readonly<{ kind: BallKind; length: BallLength }>;
  /** What came out. `moved` is false when the ball did not swing, seam, turn or dip as meant: it went straight on. */
  bowled: Readonly<{ length: BowledLength; moved: boolean; path: BallPath; movesFrom: BallMovesFrom }>;
  /** Null for a wide: the batter had nothing to play. */
  read: BallRead | null;
  /** Tenths of a km/h. */
  speedTenths: number;
  /** The effort the ball was bowled with, after the stamina floor. */
  effort: "CONSERVE" | "NORMAL" | "MAXIMUM";
}>;

/** One ball as a screen may show it, from the moment it has been bowled. */
export type PublicBall = Readonly<{
  attemptOrdinal: number;
  inningsIndex: 0 | 1;
  /** Counted from 1. A ball after a wide or no-ball has the same number as the one before it. */
  over: number;
  ball: number;
  bowlerId: string;
  strikerId: string;
  /** The ball's own name, for matching one ball with another. */
  kind: BallKind;
  /** The name to print, for this batter: "Outswinger", "Leg break". */
  name: string;
  length: BowledLength;
  /** The length it was meant to be, or null when that is what was bowled. */
  missedLength: BallLength | null;
  /** True when both the length and the movement came out as the bowler meant. */
  cameOut: boolean;
  /** False when a ball that should have moved went straight on. */
  moved: boolean;
  path: BallPath;
  movesFrom: BallMovesFrom;
  read: BallRead | null;
  speedTenths: number;
  /** Only for the player's own bowler; otherwise null. */
  chosenBy: BallChooser | null;
  /** Only for the player's own bowler; otherwise null. */
  effort: T20BallRecord["effort"] | null;
}>;

export type BallViewer = Readonly<{ /** The teams the player controls. None when watching. */ controls: readonly string[] }>;

/**
 * What may be shown of each fact, to whom, and from when. A test holds `ballSeenBy` to this table.
 *  - `BOTH`: either side and a watcher, once the ball is bowled.
 *  - `OWN`: the side that bowled it, once the ball is bowled.
 *  - `NEVER`: not sent to a screen at all.
 */
export const BALL_FACT_AUDIENCE = Object.freeze({
  name: "BOTH", length: "BOTH", missedLength: "BOTH", cameOut: "BOTH", moved: "BOTH", path: "BOTH", movesFrom: "BOTH",
  read: "BOTH", speedTenths: "BOTH",
  chosenBy: "OWN", effort: "OWN",
  /** Not in the record, and never to be added to a view: the next ball, the chances behind a read, and the other side's exact stamina. */
  nextBall: "NEVER", readChances: "NEVER", opposingStamina: "NEVER",
} as const);
/** The other side's best ball is shown once it has been bowled this many times in the match (owner answer 5). */
export const SIGNATURE_BALL_SEEN_AFTER = 3;

type Style = "FAST" | "MEDIUM" | "OFF_SPIN" | "LEG_SPIN" | "SLOW_LEFT_ARM" | "LEFT_ARM_WRIST";
type Hand = "R" | "L";

const PLAIN: Readonly<Partial<Record<BallKind, string>>> = {
  "slower-ball": "Slower ball", bouncer: "Bouncer", overspinner: "Overspinner", "arm-ball": "Arm ball",
  "quicker-one": "Quicker one", "carrom-ball": "Carrom ball", "wrong-un": "Wrong 'un", flipper: "Flipper",
};
const STOCK: Readonly<Record<Style, string>> = {
  FAST: "Straight ball", MEDIUM: "Straight ball", OFF_SPIN: "Off break", LEG_SPIN: "Leg break",
  SLOW_LEFT_ARM: "Left-arm break", LEFT_ARM_WRIST: "Left-arm wrist break",
};
const PAIRS: Readonly<Partial<Record<BallKind, readonly [toRight: string, toLeft: string]>>> = {
  outswinger: ["Outswinger", "Inswinger"], inswinger: ["Inswinger", "Outswinger"],
  "out-seamer": ["Out-seamer", "In-seamer"], "in-seamer": ["In-seamer", "Out-seamer"],
  "out-cutter": ["Out-cutter", "In-cutter"], "in-cutter": ["In-cutter", "Out-cutter"],
};
/** The name to print for a ball, for the batter on strike. */
export function ballNameTo(kind: BallKind, style: Style, batHand: Hand): string {
  if (kind === "stock") return STOCK[style];
  const pair = PAIRS[kind];
  return pair ? pair[batHand === "R" ? 0 : 1] : PLAIN[kind]!;
}

/** Which way each ball goes to a right-hander when it does what was meant, and where it moves. */
const TO_RIGHT_HANDER: Readonly<Record<Exclude<BallKind, "stock">, readonly [BallPath, BallMovesFrom]>> = {
  outswinger: ["AWAY", "AIR"], inswinger: ["IN", "AIR"],
  "out-seamer": ["AWAY", "PITCH"], "in-seamer": ["IN", "PITCH"], "out-cutter": ["AWAY", "PITCH"], "in-cutter": ["IN", "PITCH"],
  "slower-ball": ["DIP", "AIR"], bouncer: ["LIFT", "PITCH"], overspinner: ["DIP", "AIR"],
  "arm-ball": ["STRAIGHT", "NONE"], "quicker-one": ["SKID", "NONE"], flipper: ["SKID", "NONE"],
  "carrom-ball": ["AWAY", "PITCH"], "wrong-un": ["IN", "PITCH"],
};
const STOCK_TO_RIGHT_HANDER: Readonly<Record<Style, readonly [BallPath, BallMovesFrom]>> = {
  FAST: ["STRAIGHT", "NONE"], MEDIUM: ["STRAIGHT", "NONE"],
  OFF_SPIN: ["IN", "PITCH"], LEG_SPIN: ["AWAY", "PITCH"], SLOW_LEFT_ARM: ["AWAY", "PITCH"], LEFT_ARM_WRIST: ["IN", "PITCH"],
};
/**
 * What a ball does to this batter when it comes out as meant. Spin goes by the type of bowling, never the recorded hand.
 * A left-arm wrist spinner's wrong 'un goes the other way from a leg spinner's.
 */
export function intendedPath(kind: BallKind, style: Style, batHand: Hand): Readonly<{ path: BallPath; movesFrom: BallMovesFrom }> {
  const [toRight, movesFrom] = kind === "stock" ? STOCK_TO_RIGHT_HANDER[style] : TO_RIGHT_HANDER[kind];
  let path = toRight;
  if (kind === "wrong-un" && style === "LEFT_ARM_WRIST") path = "AWAY";
  if (batHand === "L") path = path === "AWAY" ? "IN" : path === "IN" ? "AWAY" : path;
  return { path, movesFrom };
}

/** One recorded ball as this viewer may see it. The only way a ball reaches a screen. */
export function ballSeenBy(record: T20BallRecord, viewer: BallViewer, facts: Readonly<{ bowlingTeamId: string; bowlingStyle: Style; batHand: Hand }>): PublicBall {
  const own = viewer.controls.includes(facts.bowlingTeamId);
  const asMeant = record.bowled.length === record.meant.length;
  return {
    attemptOrdinal: record.attemptOrdinal, inningsIndex: record.inningsIndex,
    over: Math.floor(record.legalBallsBefore / 6) + 1, ball: (record.legalBallsBefore % 6) + 1,
    bowlerId: record.bowlerId, strikerId: record.strikerId,
    kind: record.meant.kind, name: ballNameTo(record.meant.kind, facts.bowlingStyle, facts.batHand),
    length: record.bowled.length, missedLength: asMeant ? null : record.meant.length,
    cameOut: asMeant && record.bowled.moved, moved: record.bowled.moved, path: record.bowled.path, movesFrom: record.bowled.movesFrom,
    read: record.read, speedTenths: record.speedTenths,
    chosenBy: own ? record.chosenBy : null, effort: own ? record.effort : null,
  };
}

/** The kinds this bowler has bowled so far, in the order they were first seen: the other side's list as it grows. */
export function ballsShownSoFar(balls: readonly Readonly<{ bowlerId: string; kind: BallKind }>[], bowlerId: string): BallKind[] {
  return [...new Set(balls.filter((b) => b.bowlerId === bowlerId).map((b) => b.kind))];
}

/**
 * A bowler's signature ball, or null. The player's own bowlers always show theirs. The other side's shows only once it has
 * been bowled three times in the match, so it never gives a hidden rating away.
 */
export function signatureBallSeenBy(
  signature: BallKind | null, own: boolean, balls: readonly Readonly<{ bowlerId: string; kind: BallKind }>[], bowlerId: string,
): BallKind | null {
  if (signature === null || own) return signature;
  return balls.filter((b) => b.bowlerId === bowlerId && b.kind === signature).length >= SIGNATURE_BALL_SEEN_AFTER ? signature : null;
}
