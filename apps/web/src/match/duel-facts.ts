import type { BallKind, PublicBall } from "@lcxxvi/contracts/ball-record";
import { alikeBefore, facedInSpell, setUpFor } from "./duel-set-up.js";
import type { DuelBall } from "./duel-view.js";
import { isExpress, type BallResult } from "./duel-words.js";

/**
 * Plain facts about one bowled ball for the commentary to choose from. Facts, not lines: the words are the commentary's
 * own. Each is true to the public record of the balls handed in (one bowler's balls this innings, in order, as in
 * `DuelView.balls`) and is left out when it is not known to be so. Pure: the same balls always give the same facts, in
 * the same order, the most telling first. Nothing here looks past `ball`.
 */
export type DuelFact =
  /** The batter was out or beaten by a ball unlike the ones before it. `before` is oldest first. */
  | Readonly<{ fact: "SET_UP"; before: readonly string[]; ball: string; /** The way the ones before went, if all the same, and the way this one went. */ from: "AWAY" | "IN" | null; to: PublicBall["path"]; out: boolean }>
  /** This ball ended the batter's innings (not a run out). */
  | Readonly<{ fact: "WICKET_BALL"; ball: string; read: PublicBall["read"] }>
  /** At or above 160 km/h. `first` in this bowler's innings. */
  | Readonly<{ fact: "EXPRESS"; speedTenths: number; first: boolean }>
  /** `alike` of the same ball in a row to this batter, then this one. */
  | Readonly<{ fact: "CHANGED_UP"; alike: number; was: string; ball: string }>
  /** The third or later of the same ball in a row to this batter, this one counted. */
  | Readonly<{ fact: "IN_A_ROW"; count: number; ball: string }>
  /** The bowler's first of this ball in the innings, once they have bowled at least six. */
  | Readonly<{ fact: "FIRST_TIME"; ball: string }>
  /** The bowler's fastest of the innings, once they have bowled at least six. */
  | Readonly<{ fact: "FASTEST"; speedTenths: number }>
  /** At least 15 km/h slower than the ball before it to this batter. */
  | Readonly<{ fact: "SLOWER_THAN_LAST"; byTenths: number }>
  /** It did not do what was meant. */
  | Readonly<{ fact: "DID_NOT_MOVE"; ball: string }>
  | Readonly<{ fact: "MISSED_LENGTH"; meant: NonNullable<PublicBall["missedLength"]>; bowled: PublicBall["length"] }>
  | Readonly<{ fact: "READ"; read: NonNullable<PublicBall["read"]>; ball: string }>;

const ENOUGH_BALLS = 6, SLOWER_BY = 150, ROW = 3;

export function duelFacts(balls: readonly DuelBall[], ball: DuelBall, r: BallResult): DuelFact[] {
  const upTo = balls.slice(0, balls.findIndex((b) => b.sequence === ball.sequence) + 1), earlier = upTo.slice(0, -1);
  if (upTo.length === 0) return [];
  const faced = facedInSpell(upTo, ball), last = faced.at(-2), out = r.dismissalKind !== null && r.dismissalKind !== "RUN_OUT";
  const beaten = r.legality === "LEGAL" && r.sectorStatus !== "RECORDED_SECTOR" && r.batRuns === 0 && ball.read === "FOOLED";
  const facts: DuelFact[] = [], before = setUpFor(upTo, ball), first = (kind: BallKind) => !earlier.some((b) => b.kind === kind);
  if (before.length > 0 && ball.read === "FOOLED" && (out || beaten)) {
    const ways = new Set(before.map((b) => b.path)), way = ways.size === 1 ? before[0]!.path : null;
    facts.push({ fact: "SET_UP", before: before.map((b) => b.name), ball: ball.name, from: way === "AWAY" || way === "IN" ? way : null, to: ball.path, out });
  }
  if (out) facts.push({ fact: "WICKET_BALL", ball: ball.name, read: ball.read });
  if (isExpress(ball)) facts.push({ fact: "EXPRESS", speedTenths: ball.speedTenths, first: !earlier.some(isExpress) });
  const alike = alikeBefore(upTo, ball);
  if (alike >= 2) facts.push({ fact: "CHANGED_UP", alike, was: last!.name, ball: ball.name });
  const run = [...faced].reverse().findIndex((b) => b.kind !== ball.kind), count = run < 0 ? faced.length : run;
  if (count >= ROW) facts.push({ fact: "IN_A_ROW", count, ball: ball.name });
  if (earlier.length >= ENOUGH_BALLS && first(ball.kind)) facts.push({ fact: "FIRST_TIME", ball: ball.name });
  if (earlier.length >= ENOUGH_BALLS && earlier.every((b) => b.speedTenths < ball.speedTenths)) facts.push({ fact: "FASTEST", speedTenths: ball.speedTenths });
  if (last && last.speedTenths - ball.speedTenths >= SLOWER_BY) facts.push({ fact: "SLOWER_THAN_LAST", byTenths: last.speedTenths - ball.speedTenths });
  if (!ball.moved) facts.push({ fact: "DID_NOT_MOVE", ball: ball.name });
  if (ball.missedLength) facts.push({ fact: "MISSED_LENGTH", meant: ball.missedLength, bowled: ball.length });
  if (ball.read) facts.push({ fact: "READ", read: ball.read, ball: ball.name });
  return facts;
}
