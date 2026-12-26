import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { HighlightMotionMode } from "@lcxxvi/contracts";
import { planDelivery } from "../match/match-canvas-geometry.js";
import { useSystemReducedMotion } from "../match/MatchCanvas.js";
import { isHatTrick } from "../match/match-moments.js";
import type { View } from "../match/protocol.js";
import { readReducedMotionSetting } from "../motion-setting.js";
import { STADIUM_LEAD_MS } from "../stadium/quality.js";
import { replayFor } from "./moments.js";
import type { ReplayBall } from "./ReplayPlayer.js";
import { useScenes } from "./scene-setting.js";

type Player = (props: { ball: ReplayBall; reduced: boolean; onDone: () => void }) => ReactNode;
/** The drawings are fetched only once a ball has been chosen, while that ball is still being shown live. */
const loadPlayer = (): Promise<{ default: Player }> => import("./ReplayPlayer.js").catch((): { default: Player } => ({ default: () => null }));
const ReplayPlayer = lazy(loadPlayer);

/** Watches the balls go by and, after some of them, shows the ball again over the ground. The next ball ends it, and so does leaving the Ground tab. */
export default function MatchReplay({ view, quiet, motionMode }: { view: View; quiet: boolean; motionMode: HighlightMotionMode }) {
  const scenes = useScenes(), system = useSystemReducedMotion(), cue = view.fieldPresentation?.latestHighlight ?? null, last = useRef<{ match: string; sequence: number } | null>(null);
  const [playing, setPlaying] = useState<ReplayBall | null>(null), reduced = motionMode === "REDUCED" || system || readReducedMotionSetting(), latest = useRef({ view, reduced }); latest.current = { view, reduced };
  const match = view.matchId ?? "", sequence = cue?.sequence ?? 0, off = scenes !== "all" || quiet;
  useEffect(() => {
    const before = last.current; last.current = { match, sequence };
    setPlaying(null);
    // Only the very next ball: a loaded match, or several balls at once, shows nothing.
    if (off || !before || before.match !== match || sequence !== before.sequence + 1) return;
    const now = latest.current.view, ball = now.fieldPresentation?.latestHighlight, recent = now.fieldPresentation?.recentHighlights ?? [];
    if (!ball) return;
    const hatTrick = ball.dismissalKind !== null && ball.dismissalKind !== "RUN_OUT" && isHatTrick(recent, ball), kind = replayFor(ball, recent, hatTrick);
    if (!kind) return;
    void loadPlayer();
    const wait = latest.current.reduced ? 900 : STADIUM_LEAD_MS + planDelivery(ball, ball.strikerHand, []).totalMs;
    const timer = setTimeout(() => setPlaying({ view: now, cue: ball, kind, hatTrick }), wait);
    return () => clearTimeout(timer);
  }, [match, sequence, off]);
  const done = useCallback(() => setPlaying(null), []);
  return playing && <Suspense fallback={null}><ReplayPlayer key={playing.cue.sequence} ball={playing} reduced={reduced} onDone={done} /></Suspense>;
}
