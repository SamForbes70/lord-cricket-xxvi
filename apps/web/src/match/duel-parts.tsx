import { useState } from "react";
import type { DeliveryHighlightCue } from "@lcxxvi/contracts";
import { ballNameTo } from "@lcxxvi/contracts/ball-record";
import { flightMs, planFlight } from "../stadium/flight.js";
import type { RecordedBall } from "../stadium/scene.js";
import { ballPanel, type BallPanel, type CallStep } from "./ball-choice.js";
import { setUpFor } from "./duel-set-up.js";
import { ballOf, type BallOrder, type DuelBall, type DuelView, type StaminaWord } from "./duel-view.js";
import { ballHelp, ballTitle, duelTag, isExpress, kmh, pathText, spokenBall, type DuelTag } from "./duel-words.js";
import { CANVAS_TIMING } from "./match-canvas-geometry.js";
import { Keyed } from "./MatchTabs.js";
import type { Action, View } from "./protocol.js";
import "./duel.css";

/**
 * Everything a match with recorded balls adds to the match screen, in one file of its own that is only loaded for such a
 * match (duel-loader.ts). All of it is worked out from `view.duel` and the ball the picture is already showing.
 */
const MAP_BAT = { x: 0, z: -8.9 };

export type StageBall = Readonly<{
  ball: DuelBall; tag: DuelTag | null; before: readonly DuelBall[];
  /** For the picture (stadium/). One object for one view, so the picture is not started again by a re-render. */
  picture: { ball: RecordedBall; before: readonly RecordedBall[] };
  /** For the field map: the ball's way there on the map's own 200 by 200 points. */
  map: { ms: number; note: string; at(u: number): { x: number; y: number } };
  /** How much later than usual this ball is decided, because of its speed. */
  extraMs: number;
}>;

const recorded = (b: DuelBall): RecordedBall => ({ kind: b.kind, path: b.path, movesFrom: b.movesFrom, moved: b.moved, length: b.length, read: b.read, speedTenths: b.speedTenths, name: b.name, speed: kmh(b.speedTenths), express: isExpress(b) });
const cueOf = (view: View): DeliveryHighlightCue | null => { const cue = view.fieldPresentation?.latestHighlight; return cue && cue.inningsIndex === view.activeIndex ? cue : null; };

/** The ball on show, or null when the latest ball has no record. */
export function stageBall(view: View): StageBall | null {
  const cue = cueOf(view), duel = view.duel, ball = ballOf(duel, cue?.sequence);
  if (!cue || !duel || !ball) return null;
  const before = cue.dismissalKind !== null && cue.dismissalKind !== "RUN_OUT" ? setUpFor(duel.balls, ball) : [];
  const flight = planFlight(ball, cue.strikerHand, { x: 0.25, z: 8.6 }, MAP_BAT), ms = flightMs(ball.speedTenths);
  return {
    ball, tag: duelTag(duel.balls, ball, cue), before, extraMs: ms - CANVAS_TIMING.deliveryMs,
    picture: { ball: recorded(ball), before: before.map(recorded) },
    // The map draws the pitch 40 points long and 9 wide.
    map: { ms, note: pathText(ball), at: (u) => { const [x, , z] = flight.at(u); return { x: 100 + x * 3, y: 96 - z * 2 }; } },
  };
}

/** What a screen reader hears after a single ball, for the end of the match's one spoken line; nothing after several. */
export function spokenAfter(view: View, lastSequence: number): string {
  const cue = cueOf(view), ball = ballOf(view.duel, cue?.sequence);
  if (!cue || !ball || (view.fieldPresentation?.recentHighlights ?? []).filter((c) => c.sequence > lastSequence).length !== 1) return "";
  return ` ${spokenBall(view.duel!.balls, ball, cue)}`;
}

const MARK = { FOOLED: "\u2716", PICKED: "\u2714", PLAIN: "\u2022" } as const;

/** Over the picture, top right: the speed as the ball reaches the bat, the read once it is played, the set-up with a replay. */
export function BallReadout({ stage, timed, quiet }: { stage: StageBall; timed: boolean; quiet: boolean }) {
  const { ball, tag, before } = stage, express = isExpress(ball);
  // The words are the spoken line's and the field map's text, so they are not read out a third time.
  return (
    <div key={ball.sequence} className="ball-readout" data-testid="ball-readout" data-timed={timed && !quiet ? "true" : undefined} data-express={express ? "true" : undefined} aria-hidden="true">
      <p className="ball-speed"><b>{kmh(ball.speedTenths)}</b> <span>km/h</span></p>
      {express && <p className="ball-express">Express pace</p>}
      <p className="ball-name">{ballTitle(ball)}</p>
      {tag && <p className="ball-tag" data-testid="ball-tag" data-tone={tag.tone} data-big={tag.big ? "true" : undefined}><span>{MARK[tag.tone]}</span> {tag.text}</p>}
      {before.length > 0 && !quiet && (
        <div className="ball-replay" data-testid="ball-replay">
          <p>Replay: the set-up</p>
          <ol>{before.map((b) => <li key={b.sequence}>{ballTitle(b)}</li>)}</ol>
          <p className="ball-replay-last">Then: {ballTitle(ball)}</p>
        </div>
      )}
    </div>
  );
}

const PLAN_ID = { SWING: "plan-swing", YORKERS: "plan-yorkers", SHORT: "plan-short", CHANGE: "plan-change" } as const;
/**
 * The plan command that gives a bowler an order. The command is the one the game already has; an LC_T20_MATCH_V4 match reads
 * the order from `variationId`: the bowler's own choice, a leaning for the spell, or one ball at the plan's length.
 */
export function orderAction(order: BallOrder, view: View): Action | null {
  const plan = view.bowlingPlan;
  if (!plan) return null;
  return {
    kind: "SET_BOWLING_PLAN",
    payload: {
      bowlerId: plan.bowlerId, line: plan.line, effort: plan.effort,
      length: order.by === "CALLED" ? order.ball.length : plan.length,
      variationId: order.by === "BOWLER" ? "bowlers-choice" : order.by === "SPELL_PLAN" ? PLAN_ID[order.plan] : order.ball.kind,
    },
  };
}

export { pressBall } from "./ball-choice.js";
export const panelFor = (view: View, step: CallStep): BallPanel | null => ballPanel(view.duel, step, view.names[view.duel?.bowler?.playerId ?? ""] ?? "The bowler", view.phase === "READY");

/** The five buttons beside "Next delivery" while the player's side bowls, and the one that calls a ball. */
export function BallButtons({ panel, keys, onPress, onCall }: { panel: BallPanel; keys: boolean; onPress: (index: number) => void; onCall: () => void }) {
  const [looked, setLooked] = useState<string | null>(null);
  const shown = panel.buttons.find((b) => b.id === looked && !b.disabled)?.help ?? panel.note;
  return (
    <div className="plan-buttons ball-buttons" role="group" aria-labelledby="plan-buttons-heading" aria-describedby="plan-buttons-note" data-testid="plan-buttons" data-side="BOWLING" data-step={panel.step === null ? "PLAN" : panel.step === "BALL" ? "BALL" : "LENGTH"}>
      <div className="ball-heading" data-called={panel.called ? "true" : undefined}>
        <p className="plan-heading"><strong id="plan-buttons-heading">{panel.heading}</strong> <span id="plan-buttons-note">{shown}</span></p>
        <Keyed hint={keys ? "C" : undefined}><button type="button" className="ball-call" aria-keyshortcuts={keys ? "C" : undefined} onClick={onCall}>{panel.step !== null ? "Back" : panel.called ? "Take it back" : "Call a ball"}</button></Keyed>
      </div>
      <div className="plan-row">
        {panel.buttons.map((b, n) => (
          <Keyed key={n} hint={keys ? String(n + 1) : undefined}>
            <button type="button" aria-pressed={"order" in b.does && panel.step === null ? b.pressed : undefined} aria-keyshortcuts={keys ? String(n + 1) : undefined} title={b.help} disabled={b.disabled}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setLooked(b.id); }} onPointerLeave={() => setLooked(null)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setLooked(b.id); }} onBlur={() => setLooked(null)}
              onClick={() => { setLooked(null); onPress(n); }}>{b.label}</button>
          </Keyed>
        ))}
      </div>
    </div>
  );
}

const STAMINA: Readonly<Record<StaminaWord, string>> = { FRESH: "Fresh", TIRING: "Tiring", SPENT: "Nearly spent" };
/** The bowler's balls, on their card. For the other side, only what has been bowled. */
export function BowlerBalls({ duel }: { duel: DuelView }) {
  const b = duel.bowler!, whole = (tenths: number) => Math.round(tenths / 10);
  const word = typeof b.stamina === "number" ? null : STAMINA[b.stamina];
  return (
    <section className="bowler-balls" data-testid="bowler-balls" data-own={b.own ? "true" : "false"}>
      <h4>{b.own ? "Balls" : "Balls seen so far"}</h4>
      {b.balls.length === 0 ? <p>None yet. Watch what comes out.</p> : (
        <ul>
          {b.balls.map((kind) => {
            const n = b.bowled[kind] ?? 0, best = kind === b.signature;
            return (
              <li key={kind} data-signature={best ? "true" : undefined}>
                <b>{ballNameTo(kind, b.style, duel.strikerHand)}</b>{best && <em><span aria-hidden="true">{"\u2605 "}</span>Signature</em>}<i>{n === 0 ? "Not yet" : `Bowled ${n}`}</i>
                <small>{ballHelp(kind, b.style, duel.strikerHand)}</small>
              </li>
            );
          })}
        </ul>
      )}
      <p><b>Speed:</b> {b.usual !== null && b.top !== null ? `about ${whole(b.usual)}, up to ${whole(b.top)} km/h` : b.fastestSeen === null ? "not seen yet" : `fastest seen ${kmh(b.fastestSeen)} km/h`}</p>
      <p className="bowler-stamina"><b>Stamina:</b> {word ?? `${b.stamina}%`}{word === null && <span aria-hidden="true"><i style={{ width: `${b.stamina}%` }} /></span>}</p>
    </section>
  );
}
