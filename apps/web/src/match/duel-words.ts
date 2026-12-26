import { ballNameTo, intendedPath, type BallKind, type BallLength, type BowledLength } from "@lcxxvi/contracts/ball-record";
import { setUpFor } from "./duel-set-up.js";
import type { DuelBall, Hand, Style } from "./duel-view.js";

/** The words for a recorded ball. Every one of them is read off the record or the delivery it belongs to. */
export type BallResult = Readonly<{
  legality: string; batRuns: number; runsScored: number; boundary: "NONE" | "FOUR" | "SIX"; dismissalKind: string | null; sectorStatus: string;
}>;

export const EXPRESS_TENTHS = 1600;
export const isExpress = (b: Pick<DuelBall, "speedTenths">): boolean => b.speedTenths >= EXPRESS_TENTHS;
export const kmh = (tenths: number): string => (tenths / 10).toFixed(1);

const LENGTH: Readonly<Record<BowledLength, string>> = { YORKER: "yorker", FULL: "full", GOOD: "good length", SHORT: "short", FULL_TOSS: "full toss" };
export const LENGTH_LABEL: Readonly<Record<BallLength, string>> = { YORKER: "Yorker", FULL: "Full", GOOD: "Good length", SHORT: "Short" };
export const lengthText = (length: BowledLength): string => LENGTH[length];
/** "Outswinger, good length". A bouncer is always short, so its length is not said. */
export const ballTitle = (b: Pick<DuelBall, "kind" | "name" | "length">): string => (b.kind === "bouncer" && b.length === "SHORT" ? b.name : `${b.name}, ${LENGTH[b.length]}`);

export type DuelTag = Readonly<{ tone: "FOOLED" | "PICKED" | "PLAIN"; text: string; /** A fooled batter, out or beaten, after at least two alike. */ big: boolean }>;
const outToBall = (r: BallResult) => r.dismissalKind !== null && r.dismissalKind !== "RUN_OUT";
/** The bat did not touch it: no shot was recorded and nothing came off the bat. */
const missed = (r: BallResult) => r.legality === "LEGAL" && r.sectorStatus !== "RECORDED_SECTOR" && r.batRuns === 0 && r.dismissalKind === null;

/** Whether at least two of the balls before it were alike and not like it. */
export function wasSetUp(balls: readonly DuelBall[], ball: DuelBall): boolean {
  const kinds = setUpFor(balls, ball).map((b) => b.kind).filter((k) => k !== ball.kind);
  return kinds.some((k, i) => kinds.indexOf(k) !== i);
}

/** The quick read after a ball, or null for a wide and for a wicket the batter neither picked nor was fooled by. */
export function duelTag(balls: readonly DuelBall[], ball: DuelBall, r: BallResult): DuelTag | null {
  const out = outToBall(r);
  if (ball.read === null) return null;
  if (ball.read === "PICKED") return { tone: "PICKED", text: out ? "Picked it, but out" : "Picked it", big: false };
  if (ball.read === "AS_IT_CAME") return out ? null : { tone: "PLAIN", text: "Played it as it came", big: false };
  if (r.boundary !== "NONE") return { tone: "FOOLED", text: `Fooled, and it went for ${r.boundary === "SIX" ? "six" : "four"}`, big: false };
  const beaten = missed(r), big = (out || beaten) && wasSetUp(balls, ball);
  return { tone: "FOOLED", text: big ? (out ? "Set up and fooled!" : "Set up and beaten!") : beaten ? "Fooled! Beaten" : "Fooled!", big };
}

/** What the picture shows of the ball's path, in a sentence. */
export function pathText(b: DuelBall): string {
  const where = b.length === "FULL_TOSS" ? "did not pitch" : b.length === "YORKER" ? "pitched at the batter's toes" : `pitched ${b.length === "GOOD" ? "on a good length" : LENGTH[b.length]}`;
  const did = !b.moved ? "went straight on, not as meant" : b.path === "AWAY" || b.path === "IN"
    ? `${b.movesFrom === "AIR" ? "curved" : "moved"} ${b.path === "AWAY" ? "away from" : "in to"} the batter ${b.movesFrom === "AIR" ? "in the air" : "off the pitch"}`
    : b.path === "DIP" ? "dipped late" : b.path === "LIFT" ? "climbed at the batter" : b.path === "SKID" ? "skidded on low" : "went straight";
  const meant = b.missedLength ? ` It was meant to be ${b.missedLength === "YORKER" ? "a yorker" : b.missedLength === "GOOD" ? "a good length" : LENGTH[b.missedLength]}.` : "";
  return `${b.name}, ${kmh(b.speedTenths)} km/h. It ${where} and ${did}.${meant}`;
}
/** Added to the one spoken line for a ball: its name, speed and the read. */
export function spokenBall(balls: readonly DuelBall[], b: DuelBall, r: BallResult): string {
  const tag = duelTag(balls, b, r), end = tag ? ` ${tag.text}${/!$/.test(tag.text) ? "" : "."}` : "";
  return `${ballTitle(b)}, ${Math.round(b.speedTenths / 10)} kilometres an hour.${end}`;
}

/** A plain line on each ball, for the batter on strike. */
export function ballHelp(kind: BallKind, style: Style, hand: Hand): string {
  const way = intendedPath(kind, style, hand).path === "AWAY" ? "away from the batter" : "in to the batter";
  switch (kind) {
    case "stock": return style === "FAST" || style === "MEDIUM" ? "Straight, seam up. The easiest to control." : `Turns ${way}. Best on a pitch that turns.`;
    case "outswinger": case "inswinger": return `Curves ${way} in the air. Best with a new ball.`;
    case "out-seamer": case "in-seamer": return `Darts ${way} off the pitch. Best on a pitch that seams.`;
    case "out-cutter": case "in-cutter": return `Grips and moves ${way}. Best on a worn pitch.`;
    case "slower-ball": return "Looks the same, arrives later. Best when the batter is attacking.";
    case "bouncer": return "Climbs at the batter's head. Best before a full ball, not in a row.";
    case "overspinner": return "Dips late and bounces more. Best when the batter comes forward.";
    case "arm-ball": return "Goes straight on. Best when the batter plays for turn.";
    case "quicker-one": return "Faster and flatter. Best for stopping big hits.";
    case "carrom-ball": return `Turns the other way, ${way}. A surprise, so not too often.`;
    case "wrong-un": return `Looks the same but turns ${way}. A surprise, and hard to control.`;
    case "flipper": return "Skids on low and straight. Best for bowled and lbw.";
  }
}
/** Short enough for one of the five buttons, and always the end of the full name. */
export const shortBallName = (kind: BallKind, style: Style, hand: Hand): string => ballNameTo(kind, style, hand).replace("Left-arm wrist break", "Wrist break");
