import { readFileSync } from "node:fs";
import { intendedPath, type BallKind, type BallLength, type BowledLength, type T20BallRecord } from "@lcxxvi/contracts/ball-record";
import type { Hand, Style } from "../../apps/web/src/match/duel-view.js";
import type { Feed, WrittenBall } from "./duel-feed.js";

const over = JSON.parse(readFileSync("tests/fixtures/t20-05/one-over.json", "utf8")) as { records: T20BallRecord[] };
/** The fixture over with the results its captions give. */
const RESULTS: WrittenBall["result"][] = [
  { sector: 2, trajectory: "GROUND" }, { batRuns: 2, runsScored: 2, sector: 2 }, { sector: 3 }, { legality: "WIDE" }, {}, { sector: 2 }, { dismissalKind: "BOWLED" },
];
export const FIXTURE_OVER: WrittenBall[] = over.records.map(({ inningsIndex, legalBallsBefore, chosenBy, meant, bowled, read, speedTenths, effort }, i) => ({ record: { inningsIndex, legalBallsBefore, chosenBy, meant, bowled, read, speedTenths, effort }, result: RESULTS[i]! }));
export const PACE_SET: BallKind[] = ["stock", "outswinger", "in-seamer", "slower-ball", "bouncer"];
export const PACE_CALLS = PACE_SET.flatMap((kind) => ((kind === "bouncer" ? ["SHORT"] : kind === "slower-ball" ? ["FULL", "GOOD", "SHORT"] : ["YORKER", "FULL", "GOOD", "SHORT"]) as BallLength[]).map((length) => ({ kind, length })));
export const ownFixture: Feed = { own: true, style: "FAST", hand: "R", set: PACE_SET, signature: "outswinger", calls: PACE_CALLS, balls: FIXTURE_OVER };

/** One written ball. */
export function written(kind: BallKind, length: BowledLength, speedTenths: number, o: { style?: Style; hand?: Hand; moved?: boolean; read?: T20BallRecord["read"]; at?: number; result?: WrittenBall["result"] } = {}): WrittenBall {
  const way = o.moved === false ? { path: "STRAIGHT" as const, movesFrom: "NONE" as const } : intendedPath(kind, o.style ?? "FAST", o.hand ?? "R");
  const record: WrittenBall["record"] = { inningsIndex: 0, legalBallsBefore: o.at ?? 12, chosenBy: "BOWLER", meant: { kind, length: length === "FULL_TOSS" ? "YORKER" : length }, bowled: { length, moved: o.moved !== false, ...way }, read: o.read === undefined ? "PICKED" : o.read, speedTenths, effort: "NORMAL" };
  return { record, ...(o.result ? { result: o.result } : {}) };
}
