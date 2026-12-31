import { FormMarks, PlayerRates } from "../world/ScoreBadge.js";
import { playerScore } from "../world/player-score.js";
import { useState } from "react";
import type { SeasonPlayerStats, WorldPack } from "@lcxxvi/contracts";
import { isBowlingCapable } from "@lcxxvi/data";
import { playerForm } from "@lcxxvi/projections";
import { bowlingTypeText } from "../match/player-facts.js";
import { JOBS_NOTE, averagesOf, battingRating, bowlingRating, jobsText, oneDecimal, sortByNumber, suggestJobs, type Jobs, type Totals } from "../match/squad-numbers.js";
import { playerStrengths } from "../world/player-visuals.js";
import { PITCH_WORDS, TIRED_BELOW, pitchFit, type SelectionGround } from "../selection/selection-rows.js";
import "../selection/selection-board.css";
import { CAREER_MODEL_ID, WORKLOAD_DAYS, ballsLately, freshnessShown, oversText, staminaCounts } from "../world/freshness.js";
import { recentDays } from "../world/player-form.js";
import type { CareerApplicationService } from "./service.js";

type CareerState = NonNullable<ReturnType<CareerApplicationService["getState"]>>;

type Player = WorldPack["players"][number];
type Row = { p: Player; t: Totals; jobs: Jobs | undefined; fresh: number; recent: string };
/** What a cell shows, and the number it is sorted by (null goes last). */
type Column = { label: string; full?: string; text: (r: Row) => string; value?: (r: Row) => number | null; lowFirst?: boolean };

export const totalsOf = (s: SeasonPlayerStats | undefined): Totals => ({
  matches: s?.matches ?? 0, runs: s?.runs ?? 0, dismissals: s?.dismissals ?? 0, ballsFaced: s?.ballsFaced ?? 0, wickets: s?.bowlingWickets ?? 0, legalBalls: s?.bowlingLegalBalls ?? 0, runsConceded: s?.bowlingRunsConceded ?? 0,
});

const t20 = (r: Row) => r.p.skills.T20;
const n = (label: string, value: (r: Row) => number | null, full?: string): Column => ({ label, ...(full ? { full } : {}), value, text: (r) => { const v = value(r); return v === null ? "none" : String(v); } });
const average = (label: string, of: keyof ReturnType<typeof averagesOf>, full: string, lowFirst = false): Column => ({ label, full, lowFirst, value: (r) => averagesOf(r.t)[of], text: (r) => oneDecimal(averagesOf(r.t)[of]) });
const bowls = (value: (r: Row) => number) => (r: Row) => (isBowlingCapable(r.p) ? value(r) : null);

const score: Column = { label: "Score", full: "Score out of 100", value: (r) => playerScore(r.p), text: (r) => String(playerScore(r.p)) };
const VIEWS: Record<"Batting" | "Bowling" | "Fielding and freshness", Column[]> = {
  Batting: [
    { label: "Suits", text: (r) => r.jobs?.bat ?? "" }, { label: "Hand", text: (r) => (r.p.batHand === "L" ? "Left" : "Right") },
    n("Batting", (r) => battingRating(t20(r))), n("v pace", (r) => t20(r).vsPace, "Batting against pace"), n("v spin", (r) => t20(r).vsSpin, "Batting against spin"), n("Power", (r) => t20(r).power),
    n("Runs", (r) => r.t.runs, "Runs this season"), average("Average", "battingAverage", "Batting average this season"), average("Strike rate", "strikeRate", "Strike rate this season"),
  ],
  Bowling: [
    { label: "Suits", text: (r) => r.jobs?.bowl ?? "" }, { label: "Type", text: (r) => (r.p.bowlingStyle && isBowlingCapable(r.p) ? bowlingTypeText(r.p.bowlingStyle, r.p.bowlHand) : "Does not bowl") },
    n("Bowling", bowls((r) => bowlingRating(t20(r)))), n("Control", bowls((r) => t20(r).control)), n("Movement", bowls((r) => t20(r).movement)), n("Variation", bowls((r) => t20(r).variation)), n("Stamina", bowls((r) => t20(r).stamina)),
    n("Wickets", (r) => r.t.wickets, "Wickets this season"), average("Average", "bowlingAverage", "Bowling average this season", true), average("Economy", "economy", "Runs an over this season", true),
  ],
  "Fielding and freshness": [
    n("Fielding", (r) => playerStrengths(r.p, "T20").fielding), n("Keeping", (r) => (r.p.role === "KEEPER" ? t20(r).keeping : null)),
    { label: "Fresh", full: "Freshness, out of 100", value: (r) => r.fresh, text: (r) => `${r.fresh}%` }, n("Matches", (r) => r.t.matches, "Matches this season"),
    { label: "Latest form", text: (r) => r.recent },
  ],
};
/** The name stays in sight while a phone's table is moved sideways (the table must not clip, or it holds the name itself). */
const STAY = { position: "sticky", left: 0, zIndex: 1, backgroundColor: "var(--surface-1)" } as const;
type ViewName = keyof typeof VIEWS;

/** The squad's skill numbers and this season's averages, one side of the game at a time, sorted by any column. */
export function SquadNumbers({ players, service, season, completed }: {
  players: readonly Player[]; service: CareerApplicationService; season: readonly SeasonPlayerStats[]; completed: Parameters<typeof playerForm>[0];
}) {
  const [view, setView] = useState<ViewName>("Batting");
  const [sort, setSort] = useState("Batting");
  const jobs = suggestJobs(players.map((p) => ({ playerId: p.playerId, role: p.role, bowlingStyle: p.bowlingStyle, skills: p.skills.T20 })), "T20");
  const tired = new Map((service.squadView()?.players ?? []).map((c) => [c.playerId, c.fatigueBp]));
  const rows = players.map((p): Row => {
    const form = playerForm(completed, p.playerId);
    return { p, jobs: jobs.get(p.playerId), t: totalsOf(season.find((s) => s.playerId === p.playerId)), fresh: 100 - Math.round((tired.get(p.playerId) ?? 0) / 100), recent: form.entries.length > 0 ? form.text : "No innings or spell yet" };
  });
  const by = [score, ...VIEWS[view]].find((c) => c.label === sort);
  const sorted = by?.value ? sortByNumber(rows, by.value, by.lowFirst) : rows;
  return (
    <section aria-labelledby="squad-numbers-heading" data-testid="squad-numbers">
      <h3 id="squad-numbers-heading">Skills and averages</h3>
      <p>{JOBS_NOTE} Press a heading to sort by it.</p>
      <div className="action-row" role="group" aria-label="Which numbers to show">
        {(Object.keys(VIEWS) as ViewName[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); setSort(VIEWS[v].find((c) => c.value)!.label); }}>{v}</button>)}
      </div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={`${view} numbers`}>
        <table className="data-table" style={{ overflow: "visible" }}>
          <thead>
            <tr>
              <th scope="col" style={STAY}>Player</th>
              {[...VIEWS[view], score].map((c) => (
                <th key={c.label} scope="col" className={c.value ? "num" : undefined} aria-sort={c.value && sort === c.label ? (c.lowFirst ? "ascending" : "descending") : undefined}>
                  {c.value ? <button type="button" className="player-link" title={c.full} onClick={() => setSort(c.label)}>{c.label}{sort === c.label && <span aria-hidden="true"> {c.lowFirst ? "\u25B2" : "\u25BC"}</span>}</button> : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.p.playerId}>
                <th scope="row" style={STAY}>{r.p.name}</th>
                {[...VIEWS[view], score].map((c) => <td key={c.label} className={c.value ? "num" : undefined}>{c.text(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** What the last five innings and spells of a career season's recorded matches look like, in the words every list uses. */
export const clubDays = (completed: CareerState["completedMatches"], playerId: string) =>
  recentDays([...completed].sort((a, b) => a.roundNumber - b.roundNumber || a.fixtureOrdinal - b.fixtureOrdinal).map((c) => c.scorecard), playerId);

/** The two players of a selection call: rates, form, recent work, the pitch, and the numbers the facts line above leaves out. */
export function SelectionNumbers({ player, others, state, ground, fatigueBp, matchDate }: { player: Player; others: readonly Player[]; state: CareerState; ground: SelectionGround | null; fatigueBp: number | undefined; matchDate: string }) {
  const s = player.skills.T20, strengths = playerStrengths(player, "T20"), bowler = isBowlingCapable(player), fit = pitchFit(player, ground);
  const eleven = [player, ...others].map((p) => ({ playerId: p.playerId, role: p.role, bowlingStyle: p.bowlingStyle, skills: p.skills.T20 }));
  const fresh = freshnessShown(fatigueBp), lately = bowler ? ballsLately(state.completedMatches, player.playerId, matchDate) : null;
  return (
    <div className="muted selection-numbers" data-testid={`selection-numbers-${player.playerId}`}>
      <p><PlayerRates sums={totalsOf(state.projection.players.find((x) => x.playerId === player.playerId))} label="This season" bowls={bowler} bowler={player.role === "BOWLER"} /></p>
      <p className="pick-now">
        <FormMarks role={player.role} days={clubDays(state.completedMatches, player.playerId)} />
        {fresh !== null && <span data-tired={fresh < TIRED_BELOW || undefined}>Fresh <b>{fresh}%</b>{fresh < TIRED_BELOW && ", tired"}</span>}
        {bowler && staminaCounts(CAREER_MODEL_ID) && <span>Stamina <b>{s.stamina}</b></span>}
        {lately !== null && <span>Bowled <b>{oversText(lately)}</b> in the last {WORKLOAD_DAYS} days</span>}
        {fit && <span className="pick-fit" data-fit={fit}>{PITCH_WORDS[fit]}</span>}
      </p>
      <b>{jobsText(suggestJobs(eleven, "T20").get(player.playerId))}.</b> Batting {battingRating(s)}
      {bowler && `, bowling ${bowlingRating(s)}, variation ${s.variation}`}, fielding {strengths.fielding}
      {player.role === "KEEPER" && `, keeping ${s.keeping}`}.
    </div>
  );
}
