import Replays, { type ReplaysProps } from "../scenes/MatchReplay.js";
import { umpiresOf } from "./umpire-choice.js";
import { stoppagesOf } from "./unusual-choice.js";

/** What may interrupt this match: the choice is made here, and the drawings are given the answer. */
export default function MatchReplay(props: Omit<ReplaysProps, "runnerAt" | "moment" | "counts" | "umpires">) {
  return <Replays {...props} {...stoppagesOf(props.view)} umpires={umpiresOf(props.view.matchId)} />;
}
