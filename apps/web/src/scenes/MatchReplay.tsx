import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { planDelivery } from "../match/match-canvas-geometry.js";
import { isHatTrick } from "../match/match-moments.js";
import type { View } from "../match/protocol.js";
import { STADIUM_LEAD_MS } from "../stadium/quality.js";
import { replayFor, streakerBall } from "./moments.js";
import type { ReplayBall } from "./ReplayPlayer.js";
import { useScenes } from "./scene-setting.js";

type Player<T> = (props: T & { reduced: boolean; onDone: () => void }) => ReactNode;
/** The drawings are fetched only once a ball has been chosen, while that ball is still being shown live. If they cannot be loaded the match goes on without them. */
const loadReplay = (): Promise<{ default: Player<{ ball: ReplayBall }> }> => import("./ReplayPlayer.js").catch(() => ({ default: () => null }));
const loadStreaker = (): Promise<{ default: Player<{ view: View }> }> => import("./StreakerPlayer.js").catch(() => ({ default: () => null }));
const ReplayPlayer = lazy(loadReplay), StreakerPlayer = lazy(loadStreaker);
type Playing = { sequence: number; view: View; ball: ReplayBall | null };

/**
 * Watches the balls go by and, after some of them, shows the ball again over the ground. In a match that has one, the
 * uninvited runner comes on after the ball picked for it, or at the end of a run of balls bowled at once. The next ball
 * ends either, and so does leaving the Ground tab. `held` is how much longer the picture needs for this ball first.
 */
export default function MatchReplay({ view, quiet, reduced, held }: { view: View; quiet: boolean; reduced: boolean; held?: { readonly current: number } }) {
  const scenes = useScenes(), cue = view.fieldPresentation?.latestHighlight ?? null, last = useRef<{ match: string; sequence: number } | null>(null), due = useRef("");
  const [playing, setPlaying] = useState<Playing | null>(null), latest = useRef({ view, reduced }); latest.current = { view, reduced };
  const match = view.matchId ?? "", sequence = cue?.sequence ?? 0, off = scenes !== "all" || quiet;
  useEffect(() => {
    const before = last.current; last.current = { match, sequence };
    setPlaying(null);
    // A loaded match shows nothing: only balls bowled while the page watched count.
    const at = streakerBall(match);
    if (scenes === "all" && at !== null && before?.match === match && before.sequence < at && sequence >= at) due.current = match;
    if (off) return;
    const now = latest.current.view, ball = now.fieldPresentation?.latestHighlight, recent = now.fieldPresentation?.recentHighlights ?? [];
    if (!ball) return;
    const show = (next: Playing) => {
      const timer = setTimeout(() => { due.current = ""; setPlaying(next); }, (held?.current ?? 0) + (latest.current.reduced ? 900 : STADIUM_LEAD_MS + planDelivery(ball, ball.strikerHand, []).totalMs));
      return () => clearTimeout(timer);
    };
    if (due.current === match && match && now.phase !== "COMPLETE") { void loadStreaker(); return show({ sequence, view: now, ball: null }); }
    // Only the very next ball is shown again, not several at once. Counted in balls: other events come between two of them.
    const previous = recent.reduce((most, c) => (c.sequence < sequence ? Math.max(most, c.sequence) : most), 0);
    if (!before || before.match !== match || previous !== before.sequence) return;
    const hatTrick = ball.dismissalKind !== null && ball.dismissalKind !== "RUN_OUT" && isHatTrick(recent, ball), kind = replayFor(ball, recent, hatTrick);
    if (!kind) return;
    void loadReplay();
    return show({ sequence, view: now, ball: { view: now, cue: ball, kind, hatTrick } });
  }, [match, sequence, off, scenes]);
  const done = useCallback(() => setPlaying(null), []), stage = document.querySelector(".match-stage");
  return playing && stage && createPortal(
    <Suspense fallback={null}>
      {playing.ball ? <ReplayPlayer key={playing.sequence} ball={playing.ball} reduced={reduced} onDone={done} /> : <StreakerPlayer key={playing.sequence} view={playing.view} reduced={reduced} onDone={done} />}
    </Suspense>, stage);
}
