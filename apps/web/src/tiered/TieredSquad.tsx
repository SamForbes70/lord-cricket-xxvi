import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { T20TeamSelection } from "@lcxxvi/contracts";
import { battingStyle } from "@lcxxvi/projections";
import { battingWords, bowlingKind, bowlingTypeText } from "../match/player-facts.js";
import { JOBS_NOTE, battingFigures, bowlingFigures, jobTags, suggestJobs } from "../match/squad-numbers.js";
import { SORTS, sortSquad, type Sort } from "./sort-squad.js";
import type { ClubPlayerView, DutyView, PlayerFactsView } from "./tiered-views.js";
import "./tiered-squad.css";

/** The batting style reads six batting ratings (BATTING_STYLE_TABLE), all of them among the facts. */
const styleOf = (f: PlayerFactsView) => battingStyle(f as unknown as Parameters<typeof battingStyle>[0])?.id ?? null;
const last = (list: readonly string[], none: string) => (list.length > 0 ? list.join(", ") : none);

/**
 * The selection room's squad list: every fact the pick needs on one row, sortable, with where each picked player bats.
 * Only the user's own squad comes here, which the club knows exactly (item 61); no other club's player does.
 */
export function SquadPicker({ players, xi, picking, order, fixtureId, disabled, unavailable, toggle, suggest, name, duty }: {
  players: readonly ClubPlayerView[]; xi: readonly string[]; picking: boolean; order: T20TeamSelection | null; fixtureId: string | null; disabled: boolean;
  unavailable: readonly string[]; toggle: (playerId: string) => void; suggest: (playerIds: string[]) => Promise<readonly string[] | null>;
  name: (p: ClubPlayerView) => ReactNode; duty: (duty: DutyView | null) => ReactNode;
}) {
  const [sort, setSort] = useState<Sort>("squad");
  // Where the eleven would bat when the order editor has not been opened: shown here only, never sent with the match.
  const [asked, setAsked] = useState<{ key: string; playerIds: string[] } | null>(null);
  const picked = [...xi].sort().join();
  const key = `${fixtureId}:${picked}`;
  useEffect(() => {
    if (!picking || order || xi.length !== 11 || asked?.key === key) return;
    let live = true;
    void suggest([...xi]).then((playerIds) => { if (live && playerIds) setAsked({ key, playerIds: [...playerIds] }); });
    return () => { live = false; };
  }, [picking, order, key]);
  const bats = order && xi.length === 11 ? order.playerIds : asked?.key === key ? asked.playerIds : null;
  const rows = useMemo(() => sortSquad(players, sort, bats ?? xi), [players, sort, bats, xi]);
  // Jobs among the eleven once it is picked, and among the whole squad until then.
  const jobs = useMemo(() => {
    const pool = players.filter((p) => p.facts && (xi.length !== 11 || xi.includes(p.playerId))).map((p) => ({ playerId: p.playerId, role: p.facts!.role, bowlingStyle: p.facts!.bowlingStyle, skills: p.facts! }));
    return suggestJobs(pool, "T20");
  }, [players, xi]);
  const kinds = players.filter((p) => xi.includes(p.playerId) && p.facts?.bowlingStyle && (p.facts.role === "BOWLER" || p.facts.role === "ALLROUNDER")).map((p) => bowlingKind(p.facts!.bowlingStyle!));
  const count = (kind: "pace" | "spin") => kinds.filter((k) => k === kind).length;
  return (
    <>
      <p className="squad-tools">
        <label>Sort by{" "}
          <select data-testid="tiered-squad-sort" value={sort} onChange={(e) => setSort(e.currentTarget.value as Sort)}>
            {(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{SORTS[s]}</option>)}
          </select>
        </label>{" "}
        {picking && <span data-testid="tiered-attack">Bowlers in this eleven: {count("pace")} pace, {count("spin")} spin.{xi.length !== 11 && " Batting places show once 11 are picked."}</span>}
      </p>
      <p className="muted">{JOBS_NOTE}</p>
      <ul data-testid="tiered-squad" className="squad-cards">
        {rows.map((p) => {
          const f = p.facts;
          const place = bats && xi.includes(p.playerId) ? bats.indexOf(p.playerId) + 1 : 0;
          return (
            <li key={p.playerId} data-testid={`tiered-squad-${p.playerId}`} data-picked={xi.includes(p.playerId) && picking ? "true" : undefined}>
              {picking && <input type="checkbox" aria-label={`Pick ${p.name}`} data-testid={`tiered-pick-${p.playerId}`} checked={xi.includes(p.playerId)}
                disabled={disabled || unavailable.includes(p.playerId)} onChange={() => toggle(p.playerId)} />}
              <div className="squad-who">
                <div>{name(p)}, {p.role}: {duty(p.duty)}.{place > 0 && <> <strong data-testid="tiered-bats">Bats {place}</strong></>}</div>
                {jobs.has(p.playerId) && <div data-testid="tiered-jobs">{jobTags(jobs.get(p.playerId)).map((t) => <span key={t} className="squad-job">{t}</span>)}</div>}
                <div className="muted">{p.ratings}</div>
              </div>
              {f && (
                <>
                  <div className="squad-bat">
                    <div>{f.batHand === "L" ? "Left-hand" : "Right-hand"} bat, {battingWords({ role: f.role, style: styleOf(f) })}{p.position !== null && `, usually at ${p.position}`}</div>
                    <div><span>Power {f.power}, defence {f.defence}.</span> <span>Against pace {f.vsPace}, against spin {f.vsSpin}.</span></div>
                    {f.figures && <div>{f.figures.label}: {battingFigures(f.figures.sums) ?? "has not batted"}</div>}
                    <div className="muted">Scores: {last(f.batting, "none this season")}</div>
                  </div>
                  <div className="squad-bowl">
                    {f.bowlingStyle ? (
                      <>
                        <div><strong>{bowlingTypeText(f.bowlingStyle, f.bowlHand)}</strong>{f.role === "BATTER" && ", part-time"}</div>
                        <div>Control {f.control}, movement {f.movement}, variation {f.variation}, stamina {f.stamina}</div>
                        {f.figures && <div>{f.figures.label}: {bowlingFigures(f.figures.sums) ?? "has not bowled"}</div>}
                        <div className="muted">Figures: {last(f.bowling, "none this season")}</div>
                      </>
                    ) : <div className="muted">Does not bowl</div>}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
