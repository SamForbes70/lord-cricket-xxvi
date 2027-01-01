import type { ReactNode } from "react";
import { dayNumber } from "../career/clubhouse-gossip.js";
import { ClubhouseGossip } from "../career/ClubhouseGossip.js";
import type { TieredDayReportView } from "./tiered-day-report.js";

/**
 * Home, after a match day (playability brief, task 5): what happened, who did it and what it means for promotion. The
 * worker writes the words (`tiered-day-report.ts`); this lays them out in the eight-team match report's classes.
 */
function List({ label, items }: { label: string; items: string[] }) {
  return <ul aria-label={label}>{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

/** The art comes after the table line, so what the day means stays on the first screen. */
export function DayReport({ report: r, art }: { report: TieredDayReportView; art: ReactNode }) {
  const facts = ([
    ["star", "Player of the match", r.star],
    ["turned", "Where it turned", r.turned],
    ["stand", "Best stand", r.stand],
    ["elsewhere", "Elsewhere in your tier", r.elsewhere],
  ] as const).filter(([, , text]) => text !== null);
  return (
    <section className="career-panel score-notebook match-report" aria-labelledby="tiered-day-heading" data-testid="tiered-day-report" data-kind={r.kind}>
      <p className="eyebrow" data-testid="tiered-day-occasion">{r.occasion}</p>
      <h3 id="tiered-day-heading">{r.headline}</h3>
      <p className="match-report-result" data-testid="tiered-day-result">{r.result}{r.playedBy && <span className="muted"> {r.playedBy}</span>}</p>
      <p data-testid="tiered-day-table">{r.table.move} <strong data-testid="tiered-day-meaning">{r.table.meaning}</strong></p>
      {art}
      {r.innings.length > 0 && (
        <div className="match-report-innings" data-testid="tiered-day-innings">
          {r.innings.map((i) => (
            <section key={i.team} aria-label={`${i.team} innings`}>
              <h4>{i.team} <strong>{i.score}</strong> <small>({i.overs})</small></h4>
              <List label="Leading batters" items={i.batters} />
              <p className="match-report-bowling-label">Bowling for {i.bowlingTeam}</p>
              <List label="Leading bowlers" items={i.bowlers} />
            </section>
          ))}
        </div>
      )}
      {r.internationals.length > 0 && <List label="Internationals played" items={r.internationals} />}
      {r.yourPlayers.length > 0 && <><h4>Your players</h4><List label="Your players" items={r.yourPlayers} /></>}
      {facts.length > 0 && <dl className="match-report-facts">
        {facts.map(([key, label, text]) => <div key={key} data-testid={`tiered-day-${key}`} style={key === "elsewhere" ? { gridColumn: "1 / -1" } : undefined}><dt>{label}</dt><dd>{text}</dd></div>)}
      </dl>}
      <ClubhouseGossip turn={dayNumber(r.date)} />
    </section>
  );
}
