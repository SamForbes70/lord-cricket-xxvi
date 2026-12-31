import { useState, type ReactNode } from "react";
import type { PavilionBoard, PavilionDiscipline, PavilionHall, PavilionPlace, PavilionPlayer } from "@lcxxvi/projections";
import { PlayerPortrait } from "../world/PlayerPortrait.js";
import "../data-table.css";
import "./hall.css";

export type HallClub = { teamId: string; name: string; colours: readonly string[] };
export type HallPerson = { name: string; role: string };
export type HallPageProps = {
  hall: PavilionHall;
  /** False while catches are still being read from the saved matches. */
  ready: boolean;
  person: (playerId: string) => HallPerson | null;
  /** "retired", or why else a player is out of the game; null for one still in it. */
  gone: (playerId: string) => string | null;
  /** Where a player is now, for their card. */
  now?: (playerId: string) => string | null;
  hasPage: (playerId: string) => boolean;
  club: (teamId: string) => HallClub;
  /** Whether a player is the user's own, picked out in the lists. */
  own: (player: PavilionPlace) => boolean;
  /** The level of cricket in words, in a career with more than one. */
  level?: (level: string) => string;
  /** What the page is about, a choice between competitions, and more to say about the ratings. */
  intro: string;
  /** True where the page around it has the heading. */
  untitled?: boolean;
  choice?: ReactNode;
  how?: ReactNode;
  openPlayer: (playerId: string) => void;
  /** The id of the link to a player's page, so focus can come back to it. */
  linkId: (playerId: string) => string;
};

const TABS: readonly { id: PavilionDiscipline; label: string; hero: string; unit: string }[] = [
  { id: "BATTING", label: "Batting", hero: "batter", unit: "innings" },
  { id: "BOWLING", label: "Bowling", hero: "bowler", unit: "balls bowled" },
  { id: "FIELDING", label: "Fielding", hero: "fielder", unit: "matches in the field" },
  { id: "KEEPING", label: "Wicketkeeping", hero: "wicketkeeper", unit: "matches with the gloves" },
];
const ratio = (top: number, bottom: number) => (bottom > 0 ? (top / bottom).toFixed(1) : "none");
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-AU")} ${n === 1 ? one : many}`;

/** The plain figures behind a rating. */
function figures(discipline: PavilionDiscipline, p: PavilionPlayer): string {
  const f = p.figures;
  if (discipline === "BATTING") return `${count(f.runs, "run")}, average ${ratio(f.runs, f.outs)}, strike rate ${ratio(100 * f.runs, f.ballsFaced)}`;
  if (discipline === "BOWLING") return `${count(f.wickets, "wicket")}, average ${ratio(f.conceded, f.wickets)}, ${ratio(6 * f.conceded, f.ballsBowled)} an over`;
  const caught = count(f.catches, "catch", "catches"), run = count(f.runOuts, "run-out");
  return discipline === "KEEPING" ? `${caught}, ${count(f.stumpings, "stumping")}, ${run}` : `${caught}, ${run}`;
}
const done = (discipline: PavilionDiscipline, p: PavilionPlayer) => (discipline === "BOWLING" ? p.figures.ballsBowled : p.appearances);
const years = (p: PavilionPlayer) => (p.firstYear === p.lastYear ? String(p.firstYear) : `${p.firstYear} to ${p.lastYear}`);
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The board and player last looked at, so coming back from a player's page finds them again. */
const last: { tab: PavilionDiscipline; chosen: string | null; season: number | null } = { tab: "BATTING", chosen: null, season: null };

/** Hall of Fame (owner request 2, item 294): the best of a career's Twenty20 players, out of 1,000, from public scorecards only. */
export function HallPage(props: HallPageProps) {
  const { hall, gone } = props;
  const [tab, setTab] = useState(last.tab);
  const [all, setAll] = useState(false);
  const [chosen, setChosen] = useState(last.chosen);
  const [season, setSeason] = useState(last.season);
  Object.assign(last, { tab, chosen, season });
  const board = hall.boards[tab], words = TABS.find((t) => t.id === tab)!;
  const hands = tab === "FIELDING" || tab === "KEEPING";
  const name = (id: string) => props.person(id)?.name ?? "Former player";
  const players = new Map([...(board.others ?? []), ...board.greatestNow, ...board.greatestEver].map((p) => [p.playerId, p]));
  const picked = chosen === null ? undefined : players.get(chosen);
  // The list as it stood when a season ended, or today's.
  const then = board.seasonLeaders.find((s) => s.seasonNumber === season);
  const show = all ? 50 : 10, longest = Math.max(board.greatestEver.length, then ? 0 : board.greatestNow.length);
  const place = (p: { teamId: string; level?: string }) => props.club(p.teamId).name + (p.level && props.level ? `, ${props.level(p.level)}` : "");
  const portrait = (p: { playerId: string; teamId: string }, size: number) => {
    const club = props.club(p.teamId);
    return <PlayerPortrait playerId={p.playerId} role={props.person(p.playerId)?.role ?? "BATTER"} kit={club.colours} club={club} size={size} />;
  };
  const list = (title: string, note: string, rows: readonly PavilionPlace[], id: string) => (
    <section className="hall-list" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <p>{note}</p>
      {rows.length === 0 ? <p className="hall-none">Nobody yet.</p> : (
        <ol>
          {rows.slice(0, show).map((row) => {
            const p = players.get(row.playerId), out = gone(row.playerId), own = props.own(row);
            return (
              <li key={row.playerId} data-own={own || undefined}>
                <button type="button" aria-pressed={chosen === row.playerId} onClick={() => setChosen(chosen === row.playerId ? null : row.playerId)}>
                  {portrait(row, 40)}
                  <span className="hall-who">
                    <strong>{name(row.playerId)}</strong>
                    <small>{place(row)}{p ? `, ${years(p)}` : ""}{out ? `, ${out}` : ""}{own ? <span className="sr-only">, your club</span> : null}</small>
                    {p && !then && <small>{figures(tab, p)}</small>}
                  </span>
                  <b className="hall-score">{row.rating}</b>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
  const ever = board.greatestEver.map((p): PavilionPlace => ({ ...p.peak!, playerId: p.playerId }));
  const wall: readonly (PavilionPlace & { calendarYear?: number })[] = then ? then.top : board.greatestEver.map((p) => ({ ...p.peak!, playerId: p.playerId }));

  return (
    <section className="hall" aria-label="Hall of Fame" data-testid="hall-of-fame">
      <header className="hall-top">
        {!props.untitled && <h2>Hall of Fame</h2>}
        <p>{props.intro}</p>
      </header>
      {props.choice}
      <div className="hall-tabs" role="group" aria-label="Hall of Fame boards">
        {TABS.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => { setTab(t.id); setChosen(null); }}>{t.label}</button>)}
        {board.seasonLeaders.length > 0 && (
          <label className="hall-when">Look back to{" "}
            <select value={then ? season! : ""} onChange={(e) => { setSeason(e.target.value === "" ? null : Number(e.target.value)); setChosen(null); }}>
              <option value="">Today</option>
              {[...board.seasonLeaders].reverse().map((s) => <option key={s.seasonNumber} value={s.seasonNumber}>End of {s.calendarYear}</option>)}
            </select>
          </label>
        )}
        <small>One-day and five-day: not kept yet.</small>
      </div>
      {hands && !props.ready ? <p role="status">Counting the catches...</p> : (
        <>
          {board.greatestEver.length === 0
            ? <Race board={board} needed={hall.needed[tab]} unit={words.unit} name={name} portrait={portrait} done={(p) => done(tab, p)} />
            : <ol className="hall-podium" key={`${tab}-${season}`} aria-label={then ? `The top ${words.hero}s at the end of ${then.calendarYear}` : `The top ${words.hero}s of all time`}>
                {wall.slice(0, 3).map((p, i) => (
                  <li key={p.playerId} data-place={i + 1}>
                    {portrait(p, i === 0 ? 132 : 92)}
                    <b className="hall-score">{p.rating}</b>
                    <strong>{name(p.playerId)}</strong>
                    <small>{i === 0 ? (then ? `Best ${words.hero} at the end of ${then.calendarYear}` : `Greatest ${words.hero} of all time`) : i === 1 ? "Second" : "Third"}</small>
                    <small>{place(p)}{p.calendarYear ? `, ${p.calendarYear}` : ""}</small>
                  </li>
                ))}
              </ol>}
          {picked && <Card player={picked} discipline={tab} name={name(picked.playerId)} now={props.now?.(picked.playerId) ?? null} level={props.level} known={props.hasPage(picked.playerId)} linkId={props.linkId(picked.playerId)} open={() => props.openPlayer(picked.playerId)} />}
          {board.greatestEver.length > 0 && (
            <div className="hall-boards">
              {list("Greatest ever", "By the highest rating they ever reached.", ever, "hall-ever")}
              {then
                ? list(`The best of ${then.calendarYear}`, "As the list stood when that season ended.", then.top, "hall-now")
                : list("Greatest now", "By today's rating. Retired players drop off this list.", board.greatestNow, "hall-now")}
              <Records board={board} name={name} place={place} />
            </div>
          )}
          {longest > 10 && <button type="button" className="secondary" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show the top 10" : "Show the top 50"}</button>}
          {hands && <p className="hall-note">Counts catches, stumpings and run-outs. Dropped chances are not recorded, so treat this as a guide.</p>}
          {hands && hall.matchesWithoutFielding > 0 && <p className="hall-note">{count(hall.matchesWithoutFielding, "match", "matches")} could not be read, so catches in {hall.matchesWithoutFielding === 1 ? "it are" : "them are"} missing.</p>}
        </>
      )}
      <details className="hall-how">
        <summary>How the ratings work</summary>
        <ul>
          <li>An average player is rated 500. Around 700 is a star, and 800 is one of the best of an era.</li>
          <li>Batters earn it with runs, and more for scoring fast. Bowlers earn it with wickets and by being hard to score from.</li>
          <li>Recent matches count most, so form comes and goes. The highest rating a player reaches is kept.</li>
          <li>Everyone is measured against the average player of the season before.</li>
          {props.how}
          <li>To be ranked takes {hall.needed.BATTING} innings, {hall.needed.BOWLING} balls bowled, {hall.needed.FIELDING} matches in the field or {hall.needed.KEEPING} matches with the gloves.</li>
          <li>It uses scorecards only, so it never gives away another club's hidden skill numbers.</li>
        </ul>
      </details>
    </section>
  );
}

/** Before anyone has played enough: who is closest to being the first name on the wall. */
function Race(props: { board: PavilionBoard; needed: number; unit: string; name: (id: string) => string; portrait: (p: PavilionPlayer, size: number) => ReactNode; done: (p: PavilionPlayer) => number }) {
  const { needed } = props;
  const near = [...props.board.provisional].sort((a, b) => props.done(b) - props.done(a) || b.rating - a.rating).slice(0, 5);
  return (
    <div className="hall-race" data-testid="hall-race">
      <h3>The wall is waiting for its first name</h3>
      <p>A player needs {needed} {props.unit} to be ranked.{near.length > 0 ? " These are the closest." : " Play some matches and come back."}</p>
      {near.length > 0 && (
        <ol>
          {near.map((p) => (
            <li key={p.playerId}>
              {props.portrait(p, 40)}
              <span><strong>{props.name(p.playerId)}</strong><small>{props.done(p)} of {needed}</small></span>
              <progress aria-hidden="true" value={props.done(p)} max={needed} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Every player who has held the all-time record, newest first, and the best at the end of each season. */
function Records(props: { board: PavilionBoard; name: (id: string) => string; place: (p: PavilionPlace) => string }) {
  const { records, seasonLeaders } = props.board;
  return (
    <section className="hall-records" aria-labelledby="hall-records">
      <h3 id="hall-records">The record through time</h3>
      <ol data-testid="hall-records">
        {[...records].reverse().map((r, i) => (
          <li key={`${r.date}-${r.playerId}`} data-holder={i === 0 || undefined}>
            <b className="hall-score">{r.rating}</b>
            <span><strong>{props.name(r.playerId)}</strong><small>{i === 0 ? "Holds it since " : "Took it on "}{day(r.date)}</small></span>
          </li>
        ))}
      </ol>
      {seasonLeaders.length > 0 && (
        <>
          <h4>Best at the end of each season</h4>
          <ol>
            {[...seasonLeaders].reverse().map((r) => (
              <li key={r.seasonNumber}><b className="hall-score">{r.rating}</b><span><strong>{props.name(r.playerId)}</strong><small>{r.calendarYear}, {props.place(r)}</small></span></li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

/** One player's rating, season by season: a line, and the same numbers in a table. */
function Card(props: { player: PavilionPlayer; discipline: PavilionDiscipline; name: string; now: string | null; level: ((level: string) => string) | undefined; known: boolean; linkId: string; open: () => void }) {
  const { player: p } = props, points = p.seasons.map((s, i) => ({ ...s, x: p.seasons.length === 1 ? 150 : 14 + (i * 272) / (p.seasons.length - 1), y: 100 - s.rating / 10 }));
  return (
    <section className="hall-card" aria-label={`${props.name}'s rating`} data-testid="hall-card">
      <div>
        <h3>{props.name}</h3>
        <p>Best {p.peak?.rating ?? p.rating}{p.peak ? ` on ${day(p.peak.date)}` : ""}. {p.lastYear === p.firstYear ? "" : `Rated ${p.rating} at last count. `}{figures(props.discipline, p)}.</p>
        {props.now && <p>{props.now}</p>}
        {props.known && <button type="button" id={props.linkId} onClick={props.open}>Open player page</button>}
      </div>
      <svg viewBox="0 0 300 108" aria-hidden="true" focusable="false">
        <path d="M0 50H300" className="hall-average" /><text x="2" y="47">500 is average</text>
        <polyline points={points.map((s) => `${s.x},${s.y}`).join(" ")} />
        {points.map((s) => <circle key={s.seasonNumber} cx={s.x} cy={s.y} r="3.5" />)}
      </svg>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Rating at the end of each season">
        <table className="data-table"><tbody>
          <tr><th scope="row">Season</th>{p.seasons.map((s) => <td className="num" key={s.seasonNumber}>{s.calendarYear}</td>)}</tr>
          {props.level && p.seasons.some((s) => s.level) && <tr><th scope="row">Level</th>{p.seasons.map((s) => <td className="num" key={s.seasonNumber}>{props.level!(s.level!)}</td>)}</tr>}
          <tr><th scope="row">Rating</th>{p.seasons.map((s) => <td className="num" key={s.seasonNumber}>{s.rating}</td>)}</tr>
        </tbody></table>
      </div>
    </section>
  );
}
