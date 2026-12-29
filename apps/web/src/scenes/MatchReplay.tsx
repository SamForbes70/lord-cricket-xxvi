import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { planDelivery } from "../match/match-canvas-geometry.js";
import { isHatTrick } from "../match/match-moments.js";
import type { View } from "../match/protocol.js";
import { STADIUM_LEAD_MS } from "../stadium/quality.js";
import { mayInterrupt, oversDone, type Interruption } from "./interrupt.js";
import { replayFor, streakerBall } from "./moments.js";
import type { ReplayBall } from "./ReplayPlayer.js";
import { useScenes } from "./scene-setting.js";
import { browserNotes, pageLaunch, unusualFor, type Plan } from "./unusual.js";
import type { MomentId } from "./unusual-list.js";

type Player<T> = (props: T & { reduced: boolean; onDone: () => void }) => ReactNode;
/** The drawings are fetched only once a ball has been chosen, while that ball is still being shown live. If they cannot be loaded the match goes on without them. */
const loadReplay = (): Promise<{ default: Player<{ ball: ReplayBall }> }> => import("./ReplayPlayer.js").catch(() => ({ default: () => null }));
const loadStreaker = (): Promise<{ default: Player<{ view: View }> }> => import("./StreakerPlayer.js").catch(() => ({ default: () => null }));
const loadUnusual = (): Promise<{ default: Player<{ view: View; id: MomentId }> }> => import("./UnusualPlayer.js").catch(() => ({ default: () => null }));
const ReplayPlayer = lazy(loadReplay), StreakerPlayer = lazy(loadStreaker), UnusualPlayer = lazy(loadUnusual);
type Playing = { sequence: number; view: View } & ({ ball: ReplayBall } | { ball: null; moment: MomentId | null });

/**
 * The unusual moment of the match in this tab, if it has one, and whether its over has gone by. It is kept outside the
 * picture because the picture goes away with the Ground tab. A match first seen after that over was loaded, so it shows nothing.
 */
let planned: { match: string; plan: Plan | null; state: "before" | "due" | "done" } | null = null;
/** The first guided match (`GUIDED_MATCH_KEY` in TitleScreen.tsx) has enough to explain already. */
const guided = () => { try { return localStorage.getItem("lcxxvi-guided-match") === "1"; } catch { return false; } };
function watchPlan(view: View): void {
  const match = view.matchId ?? "", now = oversDone(view), past = (p: Plan | null | undefined) => !!p && (now.innings > p.innings || (now.innings === p.innings && now.over >= p.over));
  // ADR 052: a match whose events say what happened and when is asked for nothing else. It is due as soon as it has happened.
  if (view.moment !== undefined) { if (planned?.match !== match) planned = { match, plan: view.moment, state: view.moment ? "done" : "before" }; else if (view.moment && !planned.plan) planned = { match, plan: view.moment, state: "due" }; return; }
  if (planned?.match !== match) { const plan = !match || guided() ? null : unusualFor(view, pageLaunch(), browserNotes); planned = { match, plan, state: past(plan) ? "done" : "before" }; }
  else if (planned.state === "before" && past(planned.plan)) planned.state = "due";
}

/**
 * Watches the balls go by and, after some of them, shows the ball again over the ground. In a match that has one, the
 * uninvited runner comes on after the ball picked for it, or at the end of a run of balls bowled at once. An unusual
 * moment waits for the end of an over. The next ball ends any of them, and so does leaving the Ground tab. `held` is how much longer the picture needs for this ball first.
 */
export default function MatchReplay({ view, quiet, reduced, held }: { view: View; quiet: boolean; reduced: boolean; held?: { readonly current: number } }) {
  const scenes = useScenes(), cue = view.fieldPresentation?.latestHighlight ?? null, last = useRef<{ match: string; sequence: number } | null>(null), due = useRef("");
  const [playing, setPlaying] = useState<Playing | null>(null), latest = useRef({ view, reduced }); latest.current = { view, reduced };
  const match = view.matchId ?? "", sequence = cue?.sequence ?? 0, off = scenes !== "all" || quiet;
  useEffect(() => {
    const before = last.current; last.current = { match, sequence };
    setPlaying(null);
    watchPlan(latest.current.view);
    // A loaded match shows nothing: only balls bowled while the page watched count.
    const at = streakerBall(match);
    if (scenes === "all" && at !== null && before?.match === match && before.sequence < at && sequence >= at) due.current = match;
    if (off) return;
    const now = latest.current.view, recent = now.fieldPresentation?.recentHighlights ?? [], ball = recent.at(-1);
    if (!ball) return;
    const may = (what: Interruption) => mayInterrupt(what, { view: latest.current.view, scenes, batching: quiet, covered: document.querySelector("dialog[open]") !== null });
    const show = (what: Interruption, next: Playing) => {
      const timer = setTimeout(() => {
        if (!may(what)) return;
        if (what === "runner") due.current = "";
        if (what === "moment" && planned) planned.state = "done";
        setPlaying(next);
      }, (held?.current ?? 0) + (latest.current.reduced ? 900 : STADIUM_LEAD_MS + planDelivery(ball, ball.strikerHand, []).totalMs));
      return () => clearTimeout(timer);
    };
    if (due.current === match && match && may("runner")) { void loadStreaker(); return show("runner", { sequence, view: now, ball: null, moment: null }); }
    // Only the very next ball is shown again, not several at once. Counted in balls: other events come between two of them.
    const next = before?.match === match && (recent.at(-2)?.sequence ?? 0) === before.sequence, hatTrick = ball.dismissalKind !== null && ball.dismissalKind !== "RUN_OUT" && isHatTrick(recent, ball), kind = next ? replayFor(ball, recent, hatTrick) : null;
    const moment = () => { if (planned?.match === match && planned.plan && planned.state === "due" && may("moment")) { void loadUnusual(); return show("moment", { sequence, view: now, ball: null, moment: planned.plan.id }); } return null; };
    // One that counts has just happened, so it is shown now and not after a replay.
    const counted = now.moment ? moment() : null;
    if (counted) return counted;
    if (kind) { void loadReplay(); return show("replay", { sequence, view: now, ball: { view: now, cue: ball, kind, hatTrick } }); }
    // A ball worth another look keeps its replay, and the moment waits for the next over.
    return moment() ?? undefined;
  }, [match, sequence, off, scenes]);
  const done = useCallback(() => setPlaying(null), []), stage = document.querySelector(".match-stage");
  return playing && stage && createPortal(
    <Suspense fallback={null}>
      {playing.ball ? <ReplayPlayer key={playing.sequence} ball={playing.ball} reduced={reduced} onDone={done} /> : playing.moment ? <UnusualPlayer key={playing.sequence} view={playing.view} id={playing.moment} reduced={reduced} onDone={done} /> : <StreakerPlayer key={playing.sequence} view={playing.view} reduced={reduced} onDone={done} />}
    </Suspense>, stage);
}
