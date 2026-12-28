import type { View } from "../match/protocol.js";
import type { SceneChoice } from "./scene-setting.js";

/**
 * "May I interrupt now?" One answer for everything that covers the ground during a match: replays, the runner and the
 * unusual moments. A party opens as a whole-screen scene, which is `covered`, so nothing here ever plays over one.
 */
export type Interruption = "replay" | "runner" | "moment";
type Now = Pick<View, "phase" | "format" | "innings" | "activeIndex" | "redBall" | "fieldPresentation">;

/** How far a match has gone: innings, then completed overs. */
export function oversDone(view: Now): { innings: number; over: number } {
  return { innings: view.activeIndex, over: Math.floor((view.innings[view.activeIndex]?.innings.legalBalls ?? 0) / 6) };
}
const LIMIT = { T20: 120, ODI: 300, RED_BALL: Infinity } as const;
/** The last ball ended an over, nobody has to choose a batter, there is no other stoppage, and it is not the end of a chase. */
export function safeOver(view: Now): boolean {
  const i = view.innings[view.activeIndex]?.innings, last = view.fieldPresentation?.latestHighlight;
  if (!i || !["READY", "AWAITING_BOWLER", "AWAITING_INNINGS"].includes(view.phase)) return false;
  if (view.phase !== "AWAITING_INNINGS" && (i.legalBalls === 0 || i.legalBalls % 6 !== 0 || last?.legality !== "LEGAL")) return false;
  if (view.redBall?.clockPhase !== undefined && !["PLAY", "INNINGS_INTERVAL"].includes(view.redBall.clockPhase)) return false;
  return i.targetToWin === null || i.targetToWin === undefined || (i.targetToWin - i.runs > 12 && LIMIT[view.format] - i.legalBalls > 12);
}
export function mayInterrupt(what: Interruption, now: { view: Now; scenes: SceneChoice; batching: boolean; covered: boolean }): boolean {
  if (now.scenes !== "all" || now.batching || now.covered) return false;
  return what === "replay" || (what === "runner" ? now.view.phase !== "COMPLETE" : safeOver(now.view));
}
