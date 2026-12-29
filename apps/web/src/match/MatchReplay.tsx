import Replays, { type ReplaysProps } from "../scenes/MatchReplay.js";
import { lastBallAppeal, umpiresOf } from "./umpire-choice.js";
import { stoppagesOf } from "./unusual-choice.js";

/** What may interrupt this match: the choice is made here, and the drawings are given the answer. */
export default function MatchReplay(props: Omit<ReplaysProps, "runnerAt" | "moment" | "counts" | "umpires">) {
  // A ball that the television review has shown, or is about to, is not shown a second time.
  const last = lastBallAppeal(props.view);
  return <Replays {...props} {...stoppagesOf(props.view)} umpires={umpiresOf(props.view.matchId)} quiet={props.quiet || (last !== null && last.review.evidence !== null)} />;
}
