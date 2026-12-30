import { lazy, Suspense, useRef, type ReactNode } from "react";
import type { HighlightMotionMode } from "@lcxxvi/contracts";
import { useSystemReducedMotion } from "../match/MatchCanvas.js";
import type { View } from "../match/protocol.js";
import { umpiresOf } from "../match/umpire-choice.js";
import { readReducedMotionSetting } from "../motion-setting.js";
import { careerWorld } from "../career/world-state.js";
import { useGraphicsQuality } from "./quality.js";
import type { Interruptions, StadiumProps } from "./StadiumView.js";

/** Loaded with the first match. If it cannot be loaded the field map and every word on the screen still work. */
type Drawn = { default: (props: StadiumProps) => ReactNode };
const StadiumView = lazy((): Promise<Drawn> => Promise.all([import("./StadiumView.js"), import("../scenes/umpire-list.js").catch(() => null)])
  .then(([{ default: Picture }, list]): Drawn => ({ default: (props) => <Picture {...props} umpires={list ? (match, over) => list.groundUmpires(umpiresOf(match), over) : undefined} /> })).catch((): Drawn => ({ default: () => null })));

/** Hands the drawing what the match screen already shows: the field, the ball, the sides, the pitch and the forecast. */
export function MatchStadium({ view, motionMode, quiet, bowled, Interruptions }: { view: View; Interruptions: Interruptions; motionMode: HighlightMotionMode; quiet: boolean; bowled: StadiumProps["bowled"] }) {
  const quality = useGraphicsQuality(), system = useSystemReducedMotion(), arms = useRef(new Map<string, "L" | "R">());
  // A bowler's arm is shown on their card when they are picked, and in the world's own record.
  for (const c of view.candidates) if (c.card?.bowlingStyle) arms.current.set(c.id, c.card.bowlHand);
  if (view.matchup?.bowlHand) arms.current.set(view.matchup.playerId, view.matchup.bowlHand);
  const presentation = view.fieldPresentation, innings = view.innings[view.activeIndex]?.innings;
  if (!presentation || !innings || quality === "map") return null;
  const side = (id: string) => { const t = view.teams.find((team) => team.id === id)!; return { teamId: t.id, name: t.name, colours: t.colours }; };
  const cue = presentation.latestHighlight, bowlerId = (cue?.inningsIndex === view.activeIndex ? cue.bowlerId : null) ?? presentation.bowlerId ?? "";
  const pitch = view.livePitch, day = view.redBall;
  return (
    <Suspense fallback={null}>
      <StadiumView view={view} Interruptions={Interruptions}
        presentation={presentation} activeIndex={view.activeIndex} quality={quality} quiet={quiet} bowled={bowled ?? null}
        reduced={motionMode === "REDUCED" || system || readReducedMotionSetting()}
        ground={view.ground} format={view.format} batting={side(innings.battingTeamId)} bowling={side(innings.bowlingTeamId)}
        home={side(view.teams[0]!.id)} away={side(view.teams[1]!.id)}
        leftArm={(arms.current.get(bowlerId) ?? careerWorld.players.find((p) => p.playerId === bowlerId)?.bowlHand) === "L"}
        wear={Math.min(1, (day?.pitchWearPoints ?? pitch?.wearPoints ?? 0) / (day ? 2400 : 600))} green={Math.max(0, Math.min(1, ((pitch?.groundSeamBp ?? pitch?.seamBp ?? 10000) - 9000) / 3000))}
        weather={day?.forecast?.outlook ?? null} localSeconds={day?.localSeconds ?? null}
        score={`${innings.runs}/${innings.wickets}`}
      />
    </Suspense>
  );
}
