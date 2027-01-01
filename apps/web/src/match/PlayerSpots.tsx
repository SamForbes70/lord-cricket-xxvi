import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { stadiumCamera } from "../stadium/camera.js";
import { displaySector } from "./analytics-geometry.js";
import { wedgePath } from "./chart-layout.js";
import { battingWords, handText } from "./player-facts.js";
import { battingSuggestion, bowlingSuggestion, likesText, paceSpinText, readBatter, typeWithSpeed, type Reading } from "./player-study.js";
import type { View } from "./protocol.js";
import { BowlerBalls } from "./duel-parts.js";
import "./player-spots.css";

/**
 * The card about a player in the middle, opened from the name in the score bar or from the player in the picture of the
 * ground. Pointing at either, or reaching it with the keyboard, shows the card; pressing it keeps the card open and moves
 * the keyboard into it. Escape closes it and puts the keyboard back. Loaded with the match, apart from the main screen.
 */
export type SpotProps = {
  view: View; id: string;
  /** Range text for another club's player in a three-tier career. */
  scouted: string | null;
  own: { batting: boolean; bowling: boolean };
};

const OPEN_AFTER_MS = 140, CLOSE_AFTER_MS = 260;
/** One card at a time. */
let closeOther: (() => void) | null = null;

function Wheel({ reading, hand }: { reading: Exclude<Reading, { basis: "TOO_FEW" }>; hand: "L" | "R" }) {
  const top = Math.max(...reading.sectors);
  const { most, least, even } = reading.liking;
  const areaOf = (s: number) => (s === 0 || s === 7 ? "behind" : s < 3 ? "off" : s < 5 ? "straight" : "leg");
  const off = hand === "R" ? "end" : "start";
  return (
    <svg className="spot-wheel" viewBox="0 0 180 150" aria-hidden="true" focusable="false">
      <circle cx="90" cy="75" r="62" className="spot-rope" />
      {reading.sectors.map((n, s) => (
        <path key={s} d={wedgePath(displaySector(s, hand), 90, 75, 6, 6 + 56 * Math.sqrt(n / top))} data-area={even ? undefined : areaOf(s) === most ? "most" : areaOf(s) === least ? "least" : undefined} />
      ))}
      <rect x="88" y="67" width="4" height="16" className="spot-pitch" />
      <text x={off === "end" ? 178 : 2} y="12" textAnchor={off}>Off side</text>
      <text x={off === "end" ? 2 : 178} y="12" textAnchor={off === "end" ? "start" : "end"}>Leg side</text>
    </svg>
  );
}

const overs = (balls: number) => `${Math.floor(balls / 6)}${balls % 6 ? `.${balls % 6}` : ""} overs`;
const Numbers = ({ rows }: { rows: readonly (readonly [string, number])[] }) => (
  <dl className="spot-numbers">{rows.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
);

function Card({ view, id, scouted, own }: SpotProps) {
  const study = view.studies![id]!, ledger = view.innings[view.activeIndex]!, i = ledger.innings;
  const bowling = i.bowlerId === id;
  const s = study.ratings;
  const strikerId = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
  const known = s ? null : <p className="spot-guess">{scouted ? `Scouts' estimate: ${scouted}.` : "Not scouted: the ratings are not known."}</p>;
  if (bowling) {
    const line = ledger.bowling[id], tip = own.batting && strikerId ? battingSuggestion(study.bowlingStyle, view.studies![strikerId] ?? null, view.names[strikerId] ?? "Your batter") : null;
    return (
      <>
        <p>{typeWithSpeed(study)}</p>
        {line && <p><b>Today:</b> {line.wickets}/{line.runsConceded} from {overs(line.legalBalls)}</p>}
        {s ? <Numbers rows={[["Control", s.control], ["Movement", s.movement], ["Variation", s.variation], ["Stamina", s.stamina]]} /> : known}
        {view.duel?.bowler?.playerId === id && <BowlerBalls duel={view.duel} />}
        {tip && <p className="spot-tip"><b>Suggestion:</b> {tip}</p>}
      </>
    );
  }
  const line = ledger.batting[id], reading = readBatter(study), kind = battingWords(study), words = likesText(reading);
  return (
    <>
      <p>{handText(study.batHand)}{kind === "batter" ? "" : `, ${kind}`}{id === strikerId ? ". On strike" : ""}</p>
      {line && <p><b>Today:</b> {line.runs} off {line.ballsFaced}{line.ballsFaced > 0 ? `, strike rate ${Math.round((100 * line.runs) / line.ballsFaced)}` : ""}</p>}
      {s ? <Numbers rows={[["Batting", Math.round((s.timing + s.power + s.defence + s.rotation) / 4)], ["Against pace", s.vsPace], ["Against spin", s.vsSpin], ["Power", s.power], ["Defence", s.defence]]} /> : known}
      <div className="spot-likes" data-drawn={reading.basis !== "TOO_FEW" || undefined}>
        {reading.basis !== "TOO_FEW" && <Wheel reading={reading} hand={study.batHand} />}
        <div>
          <p><b>Likes to hit:</b> {words.likes}</p>
          <p><b>Hits least:</b> {words.dislikes}</p>
          <p><b>Pace or spin:</b> {paceSpinText(study)}</p>
        </div>
      </div>
      {!s && <p className="spot-guess">Judged only from the balls seen in this match.</p>}
      {own.bowling && <p className="spot-tip"><b>Suggestion:</b> {bowlingSuggestion(study, view.studies![i.bowlerId ?? ""]?.bowlingStyle ?? null)}</p>}
    </>
  );
}

/** A button that opens the card. `place` says where it sits, so that the card does not cover the player. */
export function PlayerSpot({ children, className, style, place, ...props }: SpotProps & { children: ReactNode; className: string; style?: React.CSSProperties; place: "bar" | "ground" }) {
  const [open, setOpen] = useState<"no" | "look" | "kept">("no");
  const button = useRef<HTMLButtonElement>(null), card = useRef<HTMLDivElement>(null), timer = useRef(0), quiet = useRef(false);
  const cardId = useId(), name = props.view.names[props.id] ?? props.id;
  const later = (ms: number, next: "no" | "look") => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen((now) => (now === "kept" ? now : next)), ms);
  };
  const close = (back: boolean) => {
    clearTimeout(timer.current);
    setOpen("no");
    if (back) { quiet.current = true; button.current?.focus(); quiet.current = false; }
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (open === "no") return undefined;
    const mine = () => setOpen("no");
    closeOther?.();
    closeOther = mine;
    // Before the match keys, which would leave the tab on Escape.
    const onKey = (e: KeyboardEvent) => {
      const inside = card.current?.contains(document.activeElement) ?? false;
      if (e.key !== "Escape" && !(e.key === "Tab" && inside)) return;
      e.preventDefault();
      e.stopPropagation();
      close(inside || document.activeElement === button.current);
    };
    const onPress = (e: PointerEvent) => { if (e.target instanceof Node && !card.current?.contains(e.target) && !button.current?.contains(e.target)) close(false); };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPress, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPress, true);
      if (closeOther === mine) closeOther = null;
    };
  }, [open]);
  useEffect(() => { if (open === "kept") card.current?.querySelector("button")?.focus(); }, [open]);
  // Beside the player in the picture, above the name in the score bar, and always inside the window. A phone's card is a sheet (the style sheet).
  useLayoutEffect(() => {
    const el = card.current, from = button.current?.getBoundingClientRect();
    if (open === "no" || !el || !from) return;
    const { offsetWidth: w, offsetHeight: h } = el, inside = (n: number, max: number) => Math.max(8, Math.min(n, max - 8));
    // Beside the control panel, the card keeps off its buttons.
    const stage = button.current!.closest(".match-shell")?.querySelector(".match-stage")?.getBoundingClientRect().right ?? innerWidth, right = Math.min(innerWidth, stage + 8);
    const left = place === "bar" ? from.left : from.right + 12 + w > right ? from.left - 12 - w : from.right + 12;
    const top = place === "bar" ? (from.top - h - 8 >= 8 ? from.top - h - 8 : from.bottom + 8) : from.top + from.height / 2 - h / 2;
    el.style.left = `${inside(left, right - w)}px`;
    el.style.top = `${inside(top, innerHeight - h)}px`;
  });
  const study = props.view.studies?.[props.id];
  if (!study) return <>{place === "bar" ? children : null}</>;
  return (
    <>
      <button ref={button} type="button" className={className} style={style} aria-haspopup="dialog" aria-expanded={open !== "no"} aria-controls={open !== "no" ? cardId : undefined}
        data-testid={`player-spot-${place}-${props.id}`} aria-label={place === "ground" ? `${name}, in the picture: player card` : undefined} aria-description={place === "bar" ? "Opens the player card" : undefined}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") later(OPEN_AFTER_MS, "look"); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") later(CLOSE_AFTER_MS, "no"); }}
        onFocus={(e) => { if (!quiet.current && e.currentTarget.matches(":focus-visible")) later(0, "look"); }} onBlur={() => later(CLOSE_AFTER_MS, "no")}
        onClick={() => { clearTimeout(timer.current); setOpen(open === "kept" ? "no" : "kept"); }}>{children}</button>
      {open !== "no" && createPortal(
        <div ref={card} id={cardId} role="dialog" aria-label={`${name}: player card`} className="spot-card" data-testid="player-spot-card"
          onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={(e) => { if (e.pointerType === "mouse") later(CLOSE_AFTER_MS, "no"); }}>
          <header><h3>{name}</h3><button type="button" aria-label="Close the player card" onClick={() => close(true)}>Close</button></header>
          <Card {...props} />
          {study.quirk && <p data-testid="player-quirk"><b>Quirk:</b> {study.quirk}</p>}
          {study.freak && <p data-testid="player-freak">{study.freak}</p>}
        </div>, document.body)}
    </>
  );
}

/**
 * Where the players stand in the picture before the ball (scene.ts), as places to point at. The picture itself takes no
 * pointer. The camera is handed in, so that it stays in the main script and is not cut into a file of its own.
 */
export function GroundSpots({ view, camera, scouted, own }: { view: View; camera: typeof stadiumCamera; scouted: (id: string) => string | null; own: SpotProps["own"] }) {
  const layer = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<readonly [number, number]>([0, 0]);
  useEffect(() => {
    const el = layer.current;
    if (!el) return undefined;
    const seen = new ResizeObserver(() => setBox([el.clientWidth, el.clientHeight]));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const [w, h] = box, i = view.innings[view.activeIndex]?.innings;
  const striker = i && (i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId), other = i && (i.strikerEnd === "NORTH" ? i.southBatterId : i.northBatterId);
  const cam = w > 40 && h > 40 ? camera("close", w, h) : null;
  const spot = (id: string | null | undefined, x: number, z: number) => {
    if (!id || !cam) return null;
    const head = cam.p(x, 2, z), foot = cam.p(x, 0, z), tall = foot[1] - head[1], wide = Math.max(24, tall * 0.55), high = Math.max(24, tall);
    return (
      <PlayerSpot key={`${id}-${z}`} view={view} id={id} scouted={scouted(id)} own={own} place="ground" className="spot-ground"
        style={{ left: head[0] - wide / 2, top: (head[1] + foot[1]) / 2 - high / 2, width: wide, height: high }}><span aria-hidden="true">{view.names[id]}</span></PlayerSpot>
    );
  };
  const f = view.fieldPresentation?.strikerHand === "L" ? -1 : 1;
  const arm = i?.bowlerId && view.studies?.[i.bowlerId]?.bowlHand === "L" ? -1 : 1;
  return <div ref={layer} className="spot-layer">{spot(striker, -0.42 * f, -9.35)}{spot(i?.bowlerId, arm * 0.75, 9.2)}{spot(other, -1.75 * arm, 9.4)}</div>;
}
