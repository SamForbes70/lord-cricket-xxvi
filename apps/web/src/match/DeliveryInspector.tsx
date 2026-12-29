/**
 * P1 item 2: the "Why did that happen?" delivery inspector (docs/design/DELIVERY_INSPECTOR.md). A modal dialog that shows,
 * for one recorded ball, the inputs the engine used, the chances of each whole-ball outcome before the ball, each random
 * step the engine drew with its chances, and what was drawn. Presentation only: the numbers are the DeliveryInspection the
 * match worker (or, for a career replay, the verified archive replay) worked out from the recorded events. No animation:
 * it reads the same with reduced motion. Keyboard: it opens with focus on its heading, Escape or Close shuts it, and focus
 * returns to the button that opened it.
 */
import { useEffect, useRef } from "react";
import type { DeliveryInspection } from "@lcxxvi/simulation";
import {
  AGGRESSION_LABELS, EFFORT_LABELS, INTENT_LABELS, LINE_LABELS, NOT_MODELLED, OUTCOME_LABELS, PHASE_LABELS, STAGE_LABELS,
  basisPoints, categoryLabel, lengthLabel, percent, styleLabel, type VerifiedInspection,
} from "./delivery-inspector-text.js";
import { matchEngineName } from "./model-label.js";
import "./delivery-inspector.css";
import type { BallDirectives } from "./directive-runtime.js";
import { NOT_KNOWN_TO_YOUR_CLUB, type ShownInspection } from "./scouted-inspection.js";
import { DIRECTIVE_NAMES, directiveSourceText } from "./standing-orders-text.js";

type Props = {
  /** The inspection to show; null while the worker works it out. Stage 7A: it may come with some ratings removed. */
  inspection: ShownInspection | DeliveryInspection | null;
  /** Shown while `inspection` is null. */
  open: boolean;
  names: Readonly<Record<string, string>> | ((id: string) => string);
  onClose: () => void;
  /**
   * The element to return focus to on close. The page's "Why?" buttons are disabled while the worker answers, which
   * moves focus off them, so the opener is found again rather than remembered.
   */
  returnFocus?: () => HTMLElement | null;
  /**
   * P1 item 3: the standing orders behind this ball's batting and bowling plans, from the match's directive journal.
   * Undefined or null when the match has no journal (every match from an older build), and nothing is shown.
   */
  directives?: BallDirectives | null;
  /** ADR 053: the appeal on this ball, in words, when it had one. */
  umpire?: string | null;
  /**
   * Stage 7A (owner item 65): the user's club's scouted ratings of a player whose true ratings the worker removed, as
   * one line of ranges; shown in their place. Without it, or for a player it does not know, the page says so.
   */
  scoutedText?: ((playerId: string) => string | null) | undefined;
};

function nameOf(names: Props["names"], id: string): string {
  return typeof names === "function" ? names(id) : names[id] ?? id;
}

function Chances({ inspection }: { inspection: VerifiedInspection }) {
  if (!inspection.outcomes) {
    return <p className="delivery-inspector-note" data-testid="inspector-outcomes-unavailable">Whole-ball chances unavailable: {inspection.outcomesUnavailableReason}</p>;
  }
  return (
    <table className="data-table delivery-inspector-chances" data-testid="inspector-outcomes">
      <caption className="sr-only">Chance of each result before the ball</caption>
      <thead>
        <tr><th scope="col">Result</th><th scope="col" className="num">Chance</th><th scope="col"><span className="sr-only">Bar</span></th></tr>
      </thead>
      <tbody>
        {inspection.outcomes.map((o) => {
          const realised = o.id === inspection.realisedOutcome;
          return (
            <tr key={o.id} data-outcome={o.id} data-realised={realised || undefined} className={realised ? "is-realised" : undefined}>
              <th scope="row">{OUTCOME_LABELS[o.id]}{realised && <span className="delivery-inspector-badge"> This ball</span>}</th>
              <td className="num">{percent(o.probability)}</td>
              <td className="delivery-inspector-bar-cell" aria-hidden="true">
                <span className="delivery-inspector-bar" style={{ width: `${Math.max(o.probability > 0 ? 1 : 0, o.probability * 100)}%` }} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Steps({ inspection }: { inspection: VerifiedInspection }) {
  return (
    <ol className="delivery-inspector-steps" data-testid="inspector-stages">
      {inspection.stages.map((stage, index) => {
        const chosen = stage.categories.find((c) => c.id === stage.selectedId);
        return (
          <li key={`${stage.key}-${index}`} data-stage={stage.key}>
            <details>
              <summary>
                <span className="delivery-inspector-step-label">{STAGE_LABELS[stage.key]}:</span>{" "}
                <strong>{categoryLabel(stage, stage.selectedId, inspection.stages)}</strong>{" "}
                <span className="delivery-inspector-step-chance">({percent(chosen?.probability ?? 0)} chance)</span>
              </summary>
              <table className="data-table">
                <caption className="sr-only">{STAGE_LABELS[stage.key]}: the chance of each possibility</caption>
                <thead><tr><th scope="col">Possibility</th><th scope="col" className="num">Chance</th></tr></thead>
                <tbody>
                  {stage.categories.map((c) => (
                    <tr key={c.id} className={c.id === stage.selectedId ? "is-realised" : undefined}>
                      <th scope="row">
                        {categoryLabel(stage, c.id, inspection.stages)}
                        {c.id === stage.selectedId && <span className="delivery-inspector-badge"> Drawn</span>}
                        {!c.allowed && <span className="delivery-inspector-muted"> (not possible on this ball)</span>}
                      </th>
                      <td className="num">{percent(c.probability)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </li>
        );
      })}
    </ol>
  );
}

function Factors({ inspection, names, scoutedText }: { inspection: VerifiedInspection & { hidden?: ShownInspection["hidden"] }; names: Props["names"]; scoutedText: Props["scoutedText"] }) {
  const f = inspection.factors;
  const hidden = inspection.hidden ?? { batter: false, bowler: false, keeper: false };
  const scouted = (id: string) => `Scouted: ${scoutedText?.(id) ?? NOT_KNOWN_TO_YOUR_CLUB}`;
  const s = f.situation;
  const overs = `${Math.floor(s.legalBalls / 6)}.${s.legalBalls % 6}`;
  const row = (term: string, value: string) => (
    <div key={term}><dt>{term}</dt><dd>{value}</dd></div>
  );
  return (
    <div className="delivery-inspector-factors" data-testid="inspector-factors">
      <section aria-label="Match situation">
        <h4>Match situation</h4>
        <dl>
          {row("Phase", PHASE_LABELS[f.phase] ?? f.phase)}
          {row("Score before the ball", `${s.runs} for ${s.wickets} after ${overs} overs (innings ${s.inningsIndex + 1})`)}
          {row("Target", s.targetToWin === null ? "None, batting first" : `${s.targetToWin} (${s.targetToWin - s.runs} needed)`)}
          {row("Free hit", s.freeHit ? "Yes: no bowled, lbw, hit wicket, stumping or catch on this ball" : "No")}
        </dl>
      </section>
      <section aria-label="Batter">
        <h4>Batter: {nameOf(names, f.batter.playerId)}</h4>
        <dl>
          {hidden.batter ? row("Ratings", scouted(f.batter.playerId)) : <>
            {row("Defence", String(f.batter.defence))}
            {row("Timing", String(f.batter.timing))}
            {row("Power", String(f.batter.power))}
            {row("Rotation", String(f.batter.rotation))}
            {row(f.batter.matchupUsed === "vsPace" ? "Against pace (used for this ball)" : "Against spin (used for this ball)",
              String(f.batter.matchupUsed === "vsPace" ? f.batter.vsPace : f.batter.vsSpin))}
          </>}
          {row("Batting plan", `${AGGRESSION_LABELS[f.batter.aggression] ?? f.batter.aggression}, ${(INTENT_LABELS[f.batter.intent] ?? f.batter.intent).toLowerCase()}`)}
        </dl>
      </section>
      <section aria-label="Bowler">
        <h4>Bowler: {nameOf(names, f.bowler.playerId)}</h4>
        <dl>
          {row("Style", styleLabel(f.bowler.style))}
          {hidden.bowler ? row("Ratings", scouted(f.bowler.playerId)) : <>
            {row("Control", String(f.bowler.control))}
            {row("Movement", String(f.bowler.movement))}
            {f.bowler.variation !== null && row("Variation", String(f.bowler.variation))}
          </>}
          {row("Fatigue", basisPoints(f.bowler.fatigueBp))}
          {row("Bowling plan", `${lengthLabel(f.bowler.intendedLength)}, ${(LINE_LABELS[f.bowler.line] ?? f.bowler.line).toLowerCase()}, ${(EFFORT_LABELS[f.bowler.effort] ?? f.bowler.effort).toLowerCase()} effort`)}
        </dl>
      </section>
      <section aria-label="Pitch and field">
        <h4>Pitch and field</h4>
        <dl>
          {row("Pitch seam", basisPoints(f.conditions.seamBp))}
          {row("Pitch turn", basisPoints(f.conditions.turnBp))}
          {!hidden.bowler && row("Movement after pitch and fatigue", `${f.conditions.effectiveMovementBp > 0 ? "+" : ""}${basisPoints(f.conditions.effectiveMovementBp)}`)}
          {row("Field", `${f.field.ring} in the ring, ${f.field.deep} on the boundary, ${f.field.slips} ${f.field.slips === 1 ? "slip" : "slips"}`)}
          {row("Wicketkeeper", hidden.keeper ? `${nameOf(names, f.field.keeperId)}, ${scouted(f.field.keeperId)}` : `${nameOf(names, f.field.keeperId)}, keeping ${f.field.keeping}`)}
        </dl>
      </section>
      <section aria-label="Model">
        <h4>Model</h4>
        <dl>
          {row("Match engine", matchEngineName(f.modelId))}
          {row("Calibrated parts in use", [f.components.skill && "skills", f.components.delivery && "delivery outcomes", f.components.tactics && "tactics"].filter(Boolean).join(", ") || "None")}
        </dl>
        <ul className="delivery-inspector-not-modelled">
          {NOT_MODELLED.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </section>
    </div>
  );
}

function Directives({ directives, names }: { directives: BallDirectives; names: Props["names"] }) {
  const who = (by: "USER" | "CAPTAIN") => (by === "USER" ? "Your standing order" : "The opposition captain's standing order");
  const rows = [directives.batting, directives.bowling].filter((p): p is NonNullable<typeof p> => p !== null);
  return (
    <section aria-labelledby="delivery-inspector-orders" data-testid="inspector-directives" data-rules={directives.compiler}>
      <h3 id="delivery-inspector-orders">Standing orders</h3>
      {rows.length === 0 ? (
        <p className="delivery-inspector-note">No standing order changed this ball&apos;s plans: they stood as set by hand or by the captain&apos;s own judgement.</p>
      ) : (
        <ul>
          {rows.flatMap((p) => p.sources.map((s, n) => (
            <li key={`${p.plan}-${n}`} data-directive={s.directive}>
              {p.plan === "BATTING" ? "Batting plan" : "Bowling plan"}, {who(p.by).toLowerCase()} ({DIRECTIVE_NAMES[s.directive]}): {directiveSourceText(s, (id) => nameOf(names, id))}
            </li>
          )))}
        </ul>
      )}
    </section>
  );
}

export function DeliveryInspector({ inspection, open, names, onClose, returnFocus, directives, umpire, scoutedText }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
      heading.current?.focus();
    } else if (!open && d.open) d.close();
  }, [open]);
  function closed() {
    onClose();
    const remembered = opener.current;
    opener.current = null;
    setTimeout(() => {
      const back = returnFocus?.() ?? remembered;
      if (back instanceof HTMLElement) back.focus();
    }, 0);
  }
  const verified = inspection?.status === "VERIFIED" ? inspection : null;
  return (
    <dialog ref={dialog} className="delivery-inspector" aria-labelledby="delivery-inspector-title" data-testid="delivery-inspector" onClose={closed}>
      <div className="delivery-inspector-head">
        <h2 id="delivery-inspector-title" ref={heading} tabIndex={-1}>Why did that happen?</h2>
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Close</button>
      </div>
      {!inspection && <p role="status">Working out this ball from the recorded match.</p>}
      {inspection?.status === "UNAVAILABLE" && (
        <p role="status" className="delivery-inspector-note" data-testid="inspector-unavailable">{inspection.reason}</p>
      )}
      {verified && (
        <div className="delivery-inspector-body">
          <p className="delivery-inspector-ball" data-testid="inspector-ball">
            Innings {verified.factors.situation.inningsIndex + 1}, over {verified.over}, ball {verified.ball}:{" "}
            {nameOf(names, verified.factors.batter.playerId)} facing {nameOf(names, verified.factors.bowler.playerId)}.{" "}
            <strong>Result: {OUTCOME_LABELS[verified.realisedOutcome]}.</strong>
          </p>
          {umpire && <p className="delivery-inspector-ball" data-testid="inspector-umpire">{umpire} The chances below are for the ball itself. The umpire decides afterwards.</p>}
          <section aria-labelledby="delivery-inspector-chances">
            <h3 id="delivery-inspector-chances">Chances before the ball</h3>
            <p className="delivery-inspector-note">Every way this ball could have ended, with everything else the same. Runs include byes and leg byes.</p>
            <Chances inspection={verified} />
          </section>
          <section aria-labelledby="delivery-inspector-steps">
            <h3 id="delivery-inspector-steps">How it was decided</h3>
            <p className="delivery-inspector-note">The game settles a ball in steps, with a little luck at each. These are the steps this ball took, in order, with the chances that applied. Open a step to see every possibility.</p>
            <Steps inspection={verified} />
          </section>
          <section aria-labelledby="delivery-inspector-factors">
            <h3 id="delivery-inspector-factors">What shaped the chances</h3>
            <p className="delivery-inspector-note">What counted for this ball, as things stood just before it.</p>
            <Factors inspection={verified} names={names} scoutedText={scoutedText} />
          </section>
          {directives && <Directives directives={directives} names={names} />}
          <p className="delivery-inspector-note" data-testid="inspector-check">
            Checked: worked out again from the match record, this ball comes out exactly the same. Looking at it changes nothing in the match.
          </p>
        </div>
      )}
    </dialog>
  );
}
