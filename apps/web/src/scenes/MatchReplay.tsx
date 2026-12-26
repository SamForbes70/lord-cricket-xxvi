import { useCallback, useEffect, useRef, useState } from "react";
import type { DeliveryHighlightCue, HighlightMotionMode } from "@lcxxvi/contracts";
import { matchKits } from "../club-art/kit.js";
import { planDelivery } from "../match/match-canvas-geometry.js";
import { useSystemReducedMotion } from "../match/MatchCanvas.js";
import { dismissedId, isHatTrick } from "../match/match-moments.js";
import type { View } from "../match/protocol.js";
import { readReducedMotionSetting } from "../motion-setting.js";
import { STADIUM_LEAD_MS } from "../stadium/quality.js";
import { lightFor } from "../stadium/venue.js";
import { crestPicture } from "./crest.js";
import { directionOf, replayFor, type ReplayKind } from "./moments.js";
import { makeReplay, replayWords, type ReplayInput } from "./replay.js";
import { useScenes } from "./scene-setting.js";
import ScenePlayer from "./ScenePlayer.js";

/** Turns a recorded ball into the replay's facts. Nothing is added: an unrecorded fielder stays unnamed. */
export function replayInput(view: View, cue: DeliveryHighlightCue, kind: ReplayKind, hatTrick: boolean): ReplayInput | null {
  const ledger = view.innings[cue.inningsIndex], [first, second] = view.teams;
  if (!ledger || !first || !second) return null;
  const club = (t: typeof first) => ({ teamId: t.id, name: t.name, colours: t.colours }), [a, b] = matchKits(club(first), club(second)), home = ledger.innings.battingTeamId === first.id;
  const bat = home ? first : second, bowl = home ? second : first, member = (playerId: string) => ({ playerId, name: view.names[playerId] ?? playerId, role: "" });
  const out = dismissedId(view, cue), fielder = out ? ledger.dismissals[out]?.fielderId : null;
  return {
    kind, over: cue.overBallLabel, hatTrick, batter: member(out ?? cue.strikerId), batting: { club: club(bat), kit: home ? a : b },
    bowler: member(cue.bowlerId), bowling: { club: club(bowl), kit: home ? b : a, team: bowl.playerIds.map(member) }, fielder: fielder ? member(fielder) : null,
    leftHanded: cue.strikerHand === "L", aerial: cue.trajectory !== "EDGE" && cue.trajectory !== "GROUND", direction: directionOf(cue),
    hour: lightFor(view.format, cue.inningsIndex, view.redBall?.localSeconds ?? null), whites: view.format === "RED_BALL", seed: `${view.matchId ?? ""}|${cue.sequence}`,
  };
}

/** Watches the balls go by and, after some of them, shows the ball again over the ground. The next ball ends it. */
export default function MatchReplay({ view, quiet, showing, motionMode }: { view: View; quiet: boolean; showing: boolean; motionMode: HighlightMotionMode }) {
  const scenes = useScenes(), system = useSystemReducedMotion(), cue = view.fieldPresentation?.latestHighlight ?? null, last = useRef<{ match: string; sequence: number } | null>(null);
  const [input, setInput] = useState<ReplayInput | null>(null), reduced = motionMode === "REDUCED" || system || readReducedMotionSetting(), latest = useRef({ view, reduced }); latest.current = { view, reduced };
  const match = view.matchId ?? "", sequence = cue?.sequence ?? 0, off = scenes !== "all" || quiet || !showing;
  useEffect(() => {
    const before = last.current; last.current = { match, sequence };
    setInput(null);
    // Only the very next ball: a loaded match, or several balls at once, shows nothing.
    if (off || !before || before.match !== match || sequence !== before.sequence + 1) return;
    const now = latest.current.view, ball = now.fieldPresentation?.latestHighlight, recent = now.fieldPresentation?.recentHighlights ?? [];
    if (!ball) return;
    const hatTrick = ball.dismissalKind !== null && ball.dismissalKind !== "RUN_OUT" && isHatTrick(recent, ball), kind = replayFor(ball, recent, hatTrick);
    if (!kind) return;
    const wait = latest.current.reduced ? 900 : STADIUM_LEAD_MS + planDelivery(ball, ball.strikerHand, []).totalMs;
    const timer = setTimeout(() => setInput(replayInput(now, ball, kind, hatTrick)), wait);
    return () => clearTimeout(timer);
  }, [match, sequence, off]);
  const done = useCallback(() => setInput(null), []);
  if (!input) return null;
  return <Replay key={input.seed} input={input} reduced={reduced} onDone={done} />;
}

function Replay({ input, reduced, onDone }: { input: ReplayInput; reduced: boolean; onDone: () => void }) {
  const make = useCallback(async (tick: () => Promise<void>) => {
    const [batting, bowling] = await Promise.all([crestPicture(input.batting.club, 200), crestPicture(input.bowling.club, 200)]);
    return makeReplay(input, { batting, bowling }, tick);
  }, [input]);
  // On a phone the match picture is a thin strip, so there the replay takes the whole screen.
  const [phone] = useState(() => window.matchMedia("(max-width: 800px), (max-height: 480px)").matches);
  return <ScenePlayer make={make} label={`Replay. ${replayWords(input)}`} reduced={reduced} modal={phone} stillMs={5000} onDone={onDone} />;
}
