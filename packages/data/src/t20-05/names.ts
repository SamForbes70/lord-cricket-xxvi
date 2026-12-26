/** The ball functions' names and the public ball record's names (packages/contracts/src/ball-record.ts) for the same balls. */
import type { BallKind as RecordedKind } from "@lcxxvi/contracts";
import type { BallKind } from "../balls/pack.js";
import { stockBall, type BowlingStyle } from "../balls/set.js";

const RECORDED: Readonly<Record<BallKind, RecordedKind>> = Object.freeze({
  STRAIGHT: "stock", BREAK: "stock",
  OUTSWINGER: "outswinger", INSWINGER: "inswinger", OUT_SEAMER: "out-seamer", IN_SEAMER: "in-seamer", OUT_CUTTER: "out-cutter", IN_CUTTER: "in-cutter",
  SLOWER: "slower-ball", BOUNCER: "bouncer", OVERSPINNER: "overspinner", ARM_BALL: "arm-ball", QUICKER: "quicker-one", CARROM: "carrom-ball",
  WRONG_UN: "wrong-un", FLIPPER: "flipper",
});
export const recordedKind = (kind: BallKind): RecordedKind => RECORDED[kind];
export function kindFromRecord(kind: RecordedKind, style: BowlingStyle): BallKind {
  if (kind === "stock") return stockBall(style);
  return (Object.keys(RECORDED) as BallKind[]).find((k) => RECORDED[k] === kind)!;
}
