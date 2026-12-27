/**
 * P1 item 3, stage 1: standing orders (docs/design/TACTICAL_DIRECTIVES.md). The player sets orders per batter (tempo by
 * phase or a role, strike), for the side (target a bowler, see one off) and per bowler (spell plan, short-ball quota).
 * The match worker compiles them into the ordinary plan commands before every ball; this panel only edits the sheet
 * (SET_DIRECTIVES) and shows what is in force and what was last applied. Native controls throughout, so it works from the
 * keyboard; nothing animates, so it reads the same with reduced motion.
 *
 * ADR 049: on a calibrated-t20-04 match the side also gets a bowling-line order (the off-stump line only) and a
 * death-yorker order (pace bowlers, overs 16 to 20). Elsewhere those controls are not shown and the sheet stays V1.
 *
 * In a one-day match (docs/design/ONE_DAY_STANDING_ORDERS.md) the panel has the batting orders only, by the three
 * one-day phases, says that a set tempo stands until the last over, even in a chase, and gives each order's measured
 * trade-off in one line.
 */
import { useEffect, useMemo, useState } from "react";
import {
  DIRECTIVE_TEMPO_ROLES,
  EMPTY_DIRECTIVE_SHEET,
  type BatterDirective,
  type BowlerDirective,
  type DirectiveEffort,
  type DirectiveSheet,
} from "@lcxxvi/contracts";
import type { DirectivesView, View } from "./protocol.js";
import {
  DEATH_YORKER_OPTIONS, DIRECTIVE_NAMES, LINE_OPTIONS, ODI_ORDER_TRADE_OFFS, ODI_PHASE_SHORT, PHASE_SHORT, SPELL_OPTIONS, SPELL_PRESETS, STRIKE_OPTIONS, TEMPO_OPTIONS, directiveSourceText, sheetLines,
} from "./standing-orders-text.js";
import "./standing-orders.css";

type Props = {
  view: View;
  directives: DirectivesView;
  /** The side the player gives orders for. */
  teamId: string;
  disabled: boolean;
  onSave: (teamId: string, sheet: DirectiveSheet) => void;
};

type PhaseValues<T> = [T | null, T | null, T | null];
const LEVELS = [0, 1, 2, 3, 4] as const;
const EFFORTS: readonly DirectiveEffort[] = ["CONSERVE", "NORMAL", "MAXIMUM"];

function spellPresetOf(spell: BowlerDirective["spell"]): string {
  if (!spell) return "";
  for (const [key, preset] of Object.entries(SPELL_PRESETS)) if (preset.every((v, i) => spell[i] === v)) return key;
  return "CUSTOM";
}

function PhaseSelects<T extends string | number>({ idPrefix, label, phases = PHASE_SHORT, values, options, onChange }: {
  idPrefix: string; label: string; phases?: readonly string[]; values: PhaseValues<T>; options: readonly T[]; onChange: (values: PhaseValues<T>) => void;
}) {
  return (
    <span className="standing-orders-phases" role="group" aria-label={label}>
      {phases.map((phase, index) => (
        <label key={phase} htmlFor={`${idPrefix}-${index}`}>
          <span className="sr-only">{label}, </span>{phase}
          <select id={`${idPrefix}-${index}`} value={values[index] === null ? "" : String(values[index])}
            onChange={(e) => {
              const next = [...values] as PhaseValues<T>;
              const raw = e.target.value;
              next[index] = raw === "" ? null : (typeof options[0] === "number" ? Number(raw) : raw) as T;
              onChange(next);
            }}>
            <option value="">Own plan</option>
            {options.map((o) => <option key={String(o)} value={String(o)}>{typeof o === "number" ? `Aggression ${o}` : String(o).toLowerCase()}</option>)}
          </select>
        </label>
      ))}
    </span>
  );
}

export function StandingOrdersPanel({ view, directives, teamId, disabled, onSave }: Props) {
  const saved = directives.sheets[teamId] ?? EMPTY_DIRECTIVE_SHEET;
  const savedKey = JSON.stringify(saved);
  const [draft, setDraft] = useState<DirectiveSheet>(saved);
  useEffect(() => setDraft(JSON.parse(savedKey) as DirectiveSheet), [savedKey]);
  const nameOf = (id: string) => view.names[id] ?? id;
  const team = view.teams.find((t) => t.id === teamId);
  const opposition = view.teams.find((t) => t.id !== teamId);
  const ownBowlers = directives.bowlers[teamId]?.ids ?? [];
  const theirs = opposition ? directives.bowlers[opposition.id] : undefined;
  const lines = useMemo(() => sheetLines(saved, nameOf, directives.captain === "LC_T20_TACTICAL_CAPTAIN_V9"), [savedKey, view.names, directives.captain]);
  const oneDay = directives.format === "ODI";
  const dirty = JSON.stringify(draft) !== savedKey;
  if (!team || !opposition) return null;

  const setBatter = (id: string, order: BatterDirective) => {
    const batters = { ...draft.batters };
    if (!order.tempo && !order.strike) delete batters[id]; else batters[id] = order;
    setDraft({ ...draft, batters });
  };
  const setBowler = (id: string, order: BowlerDirective) => {
    const bowlers = { ...draft.bowlers };
    if (!order.spell && !order.shortBalls) delete bowlers[id]; else bowlers[id] = order;
    setDraft({ ...draft, bowlers });
  };
  const recent = directives.recent.filter((e) => e.teamId === teamId).slice(-3).reverse();
  const opponentRecent = directives.recent.filter((e) => e.teamId !== teamId).slice(-1);

  return (
    <section className="panel standing-orders" aria-labelledby="standing-orders-heading" data-testid="standing-orders">
      <h2 id="standing-orders-heading">Standing orders: {team.name}</h2>
      {oneDay ? <p className="standing-orders-intro" data-testid="one-day-orders-note">
        Orders are applied before every ball until you change them. They set the same batting plans you can set by hand;
        one-day orders are for batting only. A tempo&apos;s three levels are for overs 1 to 10, 11 to 40 and 41 to 50. <strong>A tempo you set stands until the last over, even in a chase or a
        collapse.</strong> In the last over every order steps aside. The opposition captain gives no standing orders.
      </p> : <p className="standing-orders-intro">
        Orders are applied before every ball until you change them. They set the same batting and bowling plans you can set
        by hand, from what both captains can see. In the last over the batting orders step aside. A bowler bowls at most
        one short ball an over. {directives.captain === "LC_T20_TACTICAL_CAPTAIN_V7" || directives.captain === "LC_T20_TACTICAL_CAPTAIN_V8" || directives.captain === "LC_T20_TACTICAL_CAPTAIN_V9"
          ? "The opposition captain uses the same orders."
          : "The opposition captain gives no standing orders, as in the match this was imported from."}
      </p>}
      <h3>In force</h3>
      {lines.length ? (
        <ul data-testid="active-orders">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
      ) : (
        <p data-testid="active-orders-empty">No standing orders. Your plans are the ones you set by hand.</p>
      )}
      <h3>Last applied</h3>
      {recent.length ? (
        <ul data-testid="orders-applied">
          {recent.map((entry) => (
            <li key={entry.seq}>
              {entry.plan === "BATTING" ? "Batting plan" : "Bowling plan"}: {entry.sources.map((s) => `${DIRECTIVE_NAMES[s.directive]}: ${directiveSourceText(s, nameOf)}`).join("; ")}
            </li>
          ))}
        </ul>
      ) : <p data-testid="orders-applied-empty">No order has changed a plan yet.</p>}
      {opponentRecent.map((entry) => (
        <p key={entry.seq} data-testid="opponent-orders-applied">
          Opposition captain&apos;s order: {entry.sources.map((s) => directiveSourceText(s, nameOf)).join("; ")}
        </p>
      ))}
      <details className="standing-orders-editor" data-testid="orders-editor">
        <summary>Edit standing orders</summary>
        {oneDay && <details data-testid="order-trade-offs" open>
          <summary>What each order gives and costs</summary>
          <p>Averages an innings from trial games, each order against giving no orders. Not a promise: any match can go the other way.</p>
          <ul>{ODI_ORDER_TRADE_OFFS.map(([name, text]) => <li key={name}><strong>{name}:</strong> {text}</li>)}</ul>
        </details>}
        <form onSubmit={(e) => { e.preventDefault(); onSave(teamId, draft); }}>
          <fieldset disabled={disabled}>
            <legend>Batting: each batter</legend>
            <table className="data-table standing-orders-table">
              <caption className="sr-only">Tempo and strike orders for each batter</caption>
              <thead><tr><th scope="col">Batter</th><th scope="col">Tempo</th><th scope="col">Strike</th></tr></thead>
              <tbody>
                {team.playerIds.map((id) => {
                  const order = draft.batters[id] ?? {};
                  const role = order.tempo?.role ?? "";
                  return (
                    <tr key={id} data-player={id}>
                      <th scope="row">{nameOf(id)}</th>
                      <td>
                        <select aria-label={`Tempo for ${nameOf(id)}`} value={role} data-testid="tempo-select"
                          onChange={(e) => {
                            const value = e.target.value as "" | keyof typeof DIRECTIVE_TEMPO_ROLES | "CUSTOM";
                            const tempo = value === "" ? undefined : value === "CUSTOM"
                              ? { role: "CUSTOM" as const, levels: order.tempo?.levels ?? [null, null, null] }
                              : { role: value, levels: [...DIRECTIVE_TEMPO_ROLES[value]] as [number, number, number] };
                            setBatter(id, { ...(tempo ? { tempo } : {}), ...(order.strike ? { strike: order.strike } : {}) });
                          }}>
                          {TEMPO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                        {order.tempo?.role === "CUSTOM" && (
                          <PhaseSelects idPrefix={`tempo-${id}`} label={`Aggression for ${nameOf(id)}`} phases={oneDay ? ODI_PHASE_SHORT : PHASE_SHORT} values={order.tempo.levels as PhaseValues<number>} options={LEVELS}
                            onChange={(levels) => setBatter(id, { ...order, tempo: { role: "CUSTOM", levels } })} />
                        )}
                      </td>
                      <td>
                        <select aria-label={`Strike for ${nameOf(id)}`} value={order.strike ?? ""}
                          onChange={(e) => {
                            const strike = e.target.value as "" | "ROTATE" | "PROTECT" | "FARM";
                            setBatter(id, { ...(order.tempo ? { tempo: order.tempo } : {}), ...(strike ? { strike } : {}) });
                          }}>
                          <option value="">Own plan</option>
                          {STRIKE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="standing-orders-side">
              <label>
                Target a bowler
                <select aria-label="Target a bowler" data-testid="target-select"
                  value={draft.target ? (draft.target.bowler === "FIFTH_BOWLER" ? "FIFTH" : draft.target.playerId) : ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    const boost = draft.target?.boost ?? 1;
                    setDraft({ ...draft, target: v === "" ? null : v === "FIFTH" ? { bowler: "FIFTH_BOWLER", boost } : { bowler: "NAMED", playerId: v, boost } });
                  }}>
                  <option value="">No target</option>
                  <option value="FIFTH">Their fifth bowler{theirs?.fifthId ? ` (now ${nameOf(theirs.fifthId)})` : ""}</option>
                  {(theirs?.ids ?? []).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
                </select>
              </label>
              <label>
                Extra aggression against them
                <select aria-label="Extra aggression against the target" value={String(draft.target?.boost ?? 1)} disabled={!draft.target}
                  onChange={(e) => draft.target && setDraft({ ...draft, target: { ...draft.target, boost: Number(e.target.value) } })}>
                  <option value="1">+1</option><option value="2">+2</option>
                </select>
              </label>
              <label>
                See a bowler off
                <select aria-label="See a bowler off"
                  value={draft.seeOff ? (draft.seeOff.bowler === "STRONGEST_BOWLER" ? "STRONGEST" : draft.seeOff.playerId) : ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    const drop = draft.seeOff?.drop ?? 1;
                    setDraft({ ...draft, seeOff: v === "" ? null : v === "STRONGEST" ? { bowler: "STRONGEST_BOWLER", drop } : { bowler: "NAMED", playerId: v, drop } });
                  }}>
                  <option value="">No one</option>
                  <option value="STRONGEST">Their strongest bowler{theirs?.strongestId ? ` (now ${nameOf(theirs.strongestId)})` : ""}</option>
                  {(theirs?.ids ?? []).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
                </select>
              </label>
              <label>
                Less aggression against them
                <select aria-label="Less aggression against the bowler seen off" value={String(draft.seeOff?.drop ?? 1)} disabled={!draft.seeOff}
                  onChange={(e) => draft.seeOff && setDraft({ ...draft, seeOff: { ...draft.seeOff, drop: Number(e.target.value) } })}>
                  <option value="1">-1</option><option value="2">-2</option>
                </select>
              </label>
            </div>
          </fieldset>
          {!oneDay && <fieldset disabled={disabled}>
            <legend>Bowling: each bowler</legend>
            <table className="data-table standing-orders-table">
              <caption className="sr-only">Spell plan and short-ball quota for each bowler</caption>
              <thead><tr><th scope="col">Bowler</th><th scope="col">Spell plan</th><th scope="col">Short balls</th></tr></thead>
              <tbody>
                {ownBowlers.map((id) => {
                  const order = draft.bowlers[id] ?? {};
                  const preset = spellPresetOf(order.spell);
                  return (
                    <tr key={id} data-player={id}>
                      <th scope="row">{nameOf(id)}</th>
                      <td>
                        <select aria-label={`Spell plan for ${nameOf(id)}`} value={preset}
                          onChange={(e) => {
                            const v = e.target.value;
                            const spell = v === "" ? undefined : v === "CUSTOM" ? (order.spell ?? [null, null, null]) : [...SPELL_PRESETS[v as keyof typeof SPELL_PRESETS]] as PhaseValues<DirectiveEffort>;
                            setBowler(id, { ...(spell ? { spell } : {}), ...(order.shortBalls ? { shortBalls: order.shortBalls } : {}) });
                          }}>
                          {SPELL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                        {preset === "CUSTOM" && order.spell && (
                          <PhaseSelects idPrefix={`spell-${id}`} label={`Effort for ${nameOf(id)}`} values={order.spell as PhaseValues<DirectiveEffort>} options={EFFORTS}
                            onChange={(spell) => setBowler(id, { ...order, spell })} />
                        )}
                      </td>
                      <td>
                        <select aria-label={`Short balls for ${nameOf(id)}`} data-testid="short-ball-select"
                          value={order.shortBalls ? (order.shortBalls.perOver === 0 ? "NONE" : "ONE") : ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            const shortBalls = v === "" ? undefined : { perOver: v === "NONE" ? 0 : 1, ball: order.shortBalls?.ball ?? 4 };
                            setBowler(id, { ...(order.spell ? { spell: order.spell } : {}), ...(shortBalls ? { shortBalls } : {}) });
                          }}>
                          <option value="">Own plan</option>
                          <option value="NONE">No short balls</option>
                          <option value="ONE">One an over</option>
                        </select>
                        {order.shortBalls && order.shortBalls.perOver > 0 && (
                          <select aria-label={`Ball of the over for ${nameOf(id)}'s short ball`} value={String(order.shortBalls.ball)}
                            onChange={(e) => setBowler(id, { ...order, shortBalls: { perOver: 1, ball: Number(e.target.value) } })}>
                            {[1, 2, 3, 4, 5, 6].map((b) => <option key={b} value={String(b)}>Ball {b}</option>)}
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {directives.bowlingOrders && (
              <div className="standing-orders-side" data-testid="bowling-side-orders">
                <label>
                  Bowling line (every bowler)
                  <select aria-label="Bowling line for every bowler" data-testid="line-select" value={draft.line ?? ""}
                    onChange={(e) => {
                      const next: DirectiveSheet = { ...draft };
                      if (e.target.value === "OFF") next.line = "OFF"; else delete next.line;
                      setDraft(next);
                    }}>
                    {LINE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </label>
                <label>
                  Death yorkers
                  <select aria-label="Death yorkers for pace bowlers" data-testid="death-yorkers-select" value={draft.deathYorkers ?? ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      const next: DirectiveSheet = { ...draft };
                      if (v === "ALL" || v === "NONE") next.deathYorkers = v; else delete next.deathYorkers;
                      setDraft(next);
                    }}>
                    {DEATH_YORKER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </label>
              </div>
            )}
          </fieldset>}
          <div className="standing-orders-actions">
            <button type="submit" disabled={disabled || !dirty} data-testid="orders-apply">Apply orders</button>
            <button type="button" disabled={disabled || JSON.stringify(draft) === JSON.stringify(EMPTY_DIRECTIVE_SHEET)}
              onClick={() => setDraft(EMPTY_DIRECTIVE_SHEET)}>Clear all</button>
            <button type="button" disabled={disabled || !dirty} onClick={() => setDraft(saved)}>Undo changes</button>
            {dirty && <small role="status">Not applied yet.</small>}
          </div>
        </form>
      </details>
    </section>
  );
}
