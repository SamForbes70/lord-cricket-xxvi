import { useMemo, useState, type ReactNode } from "react";
import { pitchVerdict } from "@lcxxvi/projections";
import { WORKLOAD_DAYS, oversText } from "../world/freshness.js";
import { FormMarks, PlayerRates, ScoreBadge, ScoreHelp } from "../world/ScoreBadge.js";
import type { Day } from "../world/player-form.js";
import type { ScoreFormat } from "../world/player-score.js";
import { ROLE_LABEL } from "../world/player-visuals.js";
import { batterSuits, bowlingKind, bowlingTypeText, handText } from "../match/player-facts.js";
import { JOBS_NOTE, canBowl, jobTags, suggestJobs } from "../match/squad-numbers.js";
import {
  PITCH_WORDS, SHOWS, SORTS, comparePlayers, filterRows, isTired, pitchFit, showsFor, sideWarnings, sortRows, sortsFor, type SelectionGround, type SelectionRow, type Show, type Sort,
} from "./selection-rows.js";
import "./selection-board.css";

export type SelectionMatch = {
  /** "Round 3, home to Aster Harbour"; null where the screen above already says it. */
  title: string | null; groundName: string | null; ground: SelectionGround | null;
  /** How many of the other side bowl pace and spin: their squad's in a career, their eleven's in a single match. Types only. */
  opponent: { name: string; pace: number; spin: number; of: "squad" | "eleven" } | null;
};
type Extra = { /** The name as the screen shows it (a link to the player's page). */ name?: ReactNode; /** Under the name: a call-up, for instance. */ note?: ReactNode; /** Beside the name: a portrait. */ face?: ReactNode; /** First inside the details. */ detail?: ReactNode; /** At the end of the details. */ action?: ReactNode; unavailable?: boolean };

const ROLES = [[null, "All"], ["BATTER", "Batters"], ["KEEPER", "Keepers"], ["ALLROUNDER", "All-rounders"], ["BOWLER", "Bowlers"]] as const;
const list = (days: readonly Day[], none: string) => (days.length > 0 ? days.map((d) => d.text).join(", ") : none);

/**
 * Picking a side, the same on every screen (owner item 406): today's match on top, what is wrong with the side, then a
 * short row for each player with the facts a pick turns on, and the rest one tap away. It reads and shows; the screen
 * around it owns the picked side, and nothing here reaches the engine, a captain or a save.
 */
export function SelectionBoard({ rows, picked, order, picking = true, disabled = false, format, match, label, toggle, extra, stamina = false, narrow = false, testId, sortTestId, rowTestId, pickTestId }: {
  rows: readonly SelectionRow[]; picked: readonly string[]; /** The batting order, where it is known. */ order: readonly string[] | null;
  picking?: boolean; disabled?: boolean; format: ScoreFormat; match: SelectionMatch | null; label: string;
  toggle: (id: string) => void; extra?: (row: SelectionRow) => Extra;
  /** Whether this match's engine uses the stamina rating. */ stamina?: boolean; /** Two lines a player on any screen, where two boards stand side by side. */ narrow?: boolean; testId: string; sortTestId?: string; rowTestId?: (id: string) => string; pickTestId?: (id: string) => string;
}) {
  const [sort, setSort] = useState<Sort>("score");
  const [role, setRole] = useState<string | null>(null);
  const [show, setShow] = useState<Show>("all");
  const [pair, setPair] = useState<readonly [string, string]>(["", ""]);
  const [open, setOpen] = useState<readonly string[]>([]);
  const [comparing, setComparing] = useState(false);
  const ground = match?.ground ?? null;
  const has = { records: rows.some((r) => r.days !== null || r.rates !== null || r.freshness !== undefined), ground: ground !== null, fresh: rows.some((r) => r.freshness !== undefined), stamina };
  const shown = useMemo(() => sortRows(filterRows(rows, role, show, picked, ground), sort, order ?? picked, ground), [rows, role, show, sort, picked, order, ground?.seamBp, ground?.turnBp]);
  // Jobs among the eleven once it is picked, and among the whole squad until then.
  const jobs = useMemo(() => suggestJobs(rows.filter((r) => picked.length !== 11 || picked.includes(r.id)).map((r) => ({ playerId: r.id, role: r.role, bowlingStyle: r.bowlingStyle, skills: r.skills })), format), [rows, picked, format]);
  const side = rows.filter((r) => picked.includes(r.id));
  const count = (kind: "pace" | "spin") => side.filter((r) => canBowl(r) && bowlingKind(r.bowlingStyle!) === kind).length;
  const warnings = picking ? sideWarnings(rows, picked, format !== "RED_BALL") : [];
  /** Which matches the averages come from: said once above the list, and on a row only where it differs. */
  const from = rows.find((r) => r.rates !== null)?.rates?.label;
  const verdict = ground && pitchVerdict(ground.seamBp, ground.turnBp);
  const compare = (id: string) => { setPair(([a, b]) => (a === id || b === id ? [a, b] : a === "" ? [id, b] : [a, id])); setComparing(true); };
  const [a, b] = pair.map((id) => rows.find((r) => r.id === id));
  return (
    <div className="pick-board" data-records={has.records || undefined} data-narrow={narrow || undefined}>
      {match && (match.title || verdict || match.opponent) && (
        <div className="pick-match" data-testid="selection-match">
          {match.title && <p><small>Match</small><b>{match.title}</b></p>}
          {verdict && <p><small>Pitch</small><b>{verdict.headline}</b>{match.groundName && <span>{match.groundName}</span>}</p>}
          {match.opponent && <p><small>Their bowlers</small><b>{match.opponent.pace} pace, {match.opponent.spin} spin</b><span>{match.opponent.name}{match.opponent.of === "squad" ? ", in their squad" : ""}</span></p>}
        </div>
      )}
      {picking && (
        <div className="pick-side">
          <p data-testid="tiered-attack">Bowlers in this eleven: {count("pace")} pace, {count("spin")} spin.</p>
          {side.length > 0 && <p data-testid="selection-average">Average score of the {side.length} picked: <b>{Math.round(side.reduce((n, r) => n + r.score, 0) / side.length)}</b></p>}
          <ul role="status" data-testid="selection-warnings">{warnings.map((w) => <li key={w}><span aria-hidden="true">!</span> {w}</li>)}</ul>
        </div>
      )}
      <div className="pick-tools">
        <div role="group" aria-label={`Show by role, ${label}`} className="pick-roles">
          {ROLES.map(([id, word]) => <button key={word} type="button" aria-pressed={role === id} onClick={() => setRole(id)}>{word}</button>)}
        </div>
        <label>Sort{" "}
          <select aria-label={`Sort players, ${label}`} data-testid={sortTestId} value={sort} onChange={(e) => setSort(e.currentTarget.value as Sort)}>
            {sortsFor(has).map((s) => <option key={s} value={s}>{SORTS[s]}</option>)}
          </select>
        </label>
        <label>Show{" "}
          <select aria-label={`Show players, ${label}`} value={show} onChange={(e) => setShow(e.currentTarget.value as Show)}>
            {showsFor(has).map((s) => <option key={s} value={s}>{SHOWS[s]}</option>)}
          </select>
        </label>
        <button type="button" aria-expanded={comparing} data-testid="selection-compare" onClick={() => setComparing(!comparing)}>Compare two</button>
      </div>
      {comparing && (
        <section className="pick-compare" aria-label={`Compare two players, ${label}`} data-testid="selection-comparison">
          <div className="pick-compare-names">
            {([0, 1] as const).map((at) => (
              <label key={at}>{at === 0 ? "First player" : "Second player"}
                <select value={pair[at]} onChange={(e) => { const id = e.currentTarget.value; setPair((p) => (at === 0 ? [id, p[1]] : [p[0], id])); }}>
                  <option value="">Choose a player</option>
                  {rows.map((r) => <option key={r.id} value={r.id} disabled={r.id === pair[1 - at]}>{r.name}, {ROLE_LABEL[r.role]}, {r.score}</option>)}
                </select>
              </label>
            ))}
          </div>
          {a && b ? (
            <table>
              <thead><tr><th scope="col"><span className="sr-label">Fact</span></th><th scope="col">{a.name}</th><th scope="col">{b.name}</th></tr></thead>
              <tbody>
                {comparePlayers(a, b, ground, stamina).map((c) => (
                  <tr key={c.label}><th scope="row">{c.label}</th>{(["a", "b"] as const).map((k) => <td key={k} data-better={c.better === k || undefined}>{c[k]}{c.better === k && <><span aria-hidden="true"> {"\u2713"}</span><span className="sr-label"> better</span></>}</td>)}</tr>
                ))}
              </tbody>
            </table>
          ) : <p>Choose two players, or press Compare in a player's details.</p>}
        </section>
      )}
      <ScoreHelp form={has.records} />
      {from && <p className="muted">Averages and rates: {from === "Career" ? "career so far, until this season has a match" : "this season"}.</p>}
      {!has.records && <p className="muted">No matches are recorded for this side, so there are no averages or form to show.</p>}
      <ul data-testid={testId} className="pick-rows">
        {shown.map((r) => {
          const x = extra?.(r) ?? {}, on = picked.includes(r.id), place = on && order ? order.indexOf(r.id) + 1 : 0, fit = pitchFit(r, ground), bowls = canBowl(r);
          return (
            <li key={r.id} data-testid={rowTestId?.(r.id)} data-picked={(on && picking) || undefined}>
              {picking && (
                <label className="pick-tick"><input type="checkbox" aria-label={`Pick ${r.name}`} data-testid={pickTestId?.(r.id)} checked={on} disabled={disabled || x.unavailable} onChange={() => toggle(r.id)} /></label>
              )}
              <ScoreBadge score={r.score} format={format} />
              <div className="pick-who">
                {x.face}
                <div>
                  <div className="pick-name">{x.name ?? <strong>{r.name}</strong>}</div>
                  <div className="pick-kind">{ROLE_LABEL[r.role]}, {bowls ? bowlingTypeText(r.bowlingStyle!, r.bowlHand).replace(/^(Pace|Spin): /, "") : handText(r.batHand).toLowerCase()}{x.note && <>{" "}{x.note}</>}</div>
                  {jobs.has(r.id) && <div className="pick-jobs" data-testid="tiered-jobs">{place > 0 && <b data-testid="tiered-bats">Bats {place}</b>}{jobTags(jobs.get(r.id)).map((t) => <span key={t}>{t}</span>)}</div>}
                </div>
              </div>
              <div className="pick-facts">
                {r.rates || has.records ? <PlayerRates sums={r.rates?.sums} label={r.rates && r.rates.label !== from ? r.rates.label : undefined} bowler={r.role === "BOWLER"} bowls={bowls || (r.rates?.sums.wickets ?? 0) > 0} />
                  : <span className="player-rates"><span><em>Batting</em> <b>{r.batting}</b></span>{bowls && <span><em>Bowling</em> <b>{r.bowling}</b></span>}{r.role === "KEEPER" && <span><em>Keeping</em> <b>{r.keeping}</b></span>}</span>}
                <div className="pick-now">
                  {r.days && <FormMarks role={r.role} days={r.days} />}
                  {r.freshness && <span data-tired={isTired(r.freshness) || undefined}><b>{r.freshness.label}</b></span>}
                  {bowls && stamina && <span>Stamina <b>{r.skills.stamina}</b></span>}
                  {bowls && r.lately !== null && <span><b>{oversText(r.lately)}</b> in {WORKLOAD_DAYS} days</span>}
                  {fit && <span className="pick-fit" data-fit={fit}>{PITCH_WORDS[fit]}</span>}
                </div>
              </div>
              <button type="button" className="pick-open" aria-expanded={open.includes(r.id)} aria-label={`More about ${r.name}`} onClick={() => setOpen(open.includes(r.id) ? open.filter((id) => id !== r.id) : [...open, r.id])}>{open.includes(r.id) ? "Less" : "More"}</button>
              <div className="pick-more" hidden={!open.includes(r.id)}>
                  {x.detail}
                  {r.freshness && <p><b>{r.freshness.label}.</b> {r.freshness.text}</p>}
                  <p><b>Batting.</b> {handText(r.batHand)} {r.batting}: v pace {r.skills.vsPace}, v spin {r.skills.vsSpin}, power {r.skills.power}, defence {r.skills.defence}. {batterSuits(r.skills, null)}.
                    {match?.opponent && (() => { const pace = match.opponent.pace >= match.opponent.spin; return ` ${match.opponent.name} have more ${pace ? "pace" : "spin"}, and this player rates ${pace ? r.skills.vsPace : r.skills.vsSpin} against it.`; })()}
                  </p>
                  {r.bowlingStyle ? <p><b>Bowling.</b> {bowlingTypeText(r.bowlingStyle, r.bowlHand)}{!bowls && ", part-time"} {r.bowling}: control {r.skills.control}, movement {r.skills.movement}, variation {r.skills.variation}{stamina && `, stamina ${r.skills.stamina}`}.</p> : <p>Does not bowl.</p>}
                  <p>{r.role === "KEEPER" ? `Keeping ${r.keeping}, fielding ${r.fielding}` : `Fielding ${r.fielding}`}.</p>
                  {r.days && <p><b>Recent results.</b> Scores: {list(r.days.batting, "none this season")}. {r.bowlingStyle && <>Figures: {list(r.days.bowling, "none this season")}.</>}</p>}
                  <div className="action-row"><button type="button" onClick={() => compare(r.id)}>Compare {r.name}</button>{x.action}</div>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p role="status">No players match. <button type="button" onClick={() => { setRole(null); setShow("all"); }}>Show everyone</button></p>}
      <p className="muted">{JOBS_NOTE}{ground && " The pitch gives bowlers of one kind a little more help. It is a small help, so pick the better bowler first. It does not favour one batter over another."}{rows.some((r) => r.lately !== null) && ` Overs bowled count this club's matches in the last ${WORKLOAD_DAYS} days. They are a record of the work done. Every player starts every match at full strength.`}</p>
    </div>
  );
}
