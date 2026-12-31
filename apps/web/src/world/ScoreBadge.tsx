import { BAND_WORD, FORMAT_WORD, couldBeText, guessText, playerScore, scoreBand, scoreText, type ScoreFormat, type ShownScore } from "./player-score.js";
import { averagesOf, oneDecimal, type Totals } from "../match/squad-numbers.js";
import { formDays, formWord, type RecentDays } from "./player-form.js";
import "./player-score.css";

/**
 * Owner item 406: a player's score out of 100, the same badge on every screen. Its band is a colour, a bar and, for a
 * screen reader, a word. A scouted player's is dashed and shows the best guess and the lowest and highest it could be (item 414). `format` names a
 * one-day or five-day score; a T20 one is only "Score". The figure is drawn by the style sheet, as the career's ratings
 * line is, so a name beside it still reads as the name alone.
 */
export function ScoreBadge({ score, format = "T20", size, name }: { score: ShownScore; format?: ScoreFormat | undefined; size?: "small" | "large"; name?: string }) {
  const scouted = typeof score === "object" ? score : null;
  const one = typeof score === "number" ? score : null;
  const words = `${name ? `${name}: ` : ""}${format === "T20" ? "" : `${FORMAT_WORD[format]} match. `}${scoreText(score)}`;
  return (
    <span className="score-badge" role="img" aria-label={words} title={words} data-testid="player-score" data-size={size}
      data-band={one === null ? "unknown" : scoreBand(one)} data-kind={scouted ? "range" : one === null ? "none" : "exact"}>
      <b data-text={scouted ? guessText(scouted) : one ?? "?"} />
      <small data-text={scouted ? couldBeText(scouted) : one === null ? "Unknown" : format === "T20" ? "Score" : FORMAT_WORD[format]} />
      {one !== null && <i style={{ width: `${one}%` }} />}
    </span>
  );
}

/** The badge of a player whose skills the page may show exactly; nothing for a player the page has no skills for (a retired one, say). */
export function PlayerScore({ player, format = "T20", size = "small" }: { player: Parameters<typeof playerScore>[0] | null | undefined; format?: ScoreFormat; size?: "small" | "large" }) {
  return player ? <ScoreBadge score={playerScore(player, format)} format={format} size={size} /> : null;
}

/** What the score means, one tap away from any list that shows it. `scouted` adds the words for ranges. */
export function ScoreHelp({ scouted = false, form = false }: { scouted?: boolean; form?: boolean }) {
  return (
    <details className="score-help" data-testid="score-help">
      <summary>What the score means</summary>
      <p>Every player has a score from 1 to 100 for how good they are at their job. 100 is the best and 1 is the worst. When a career starts, about half of all players score between 35 and 65.</p>
      <ul className="score-bands">
        {([["gun", "85 and over"], ["very-good", "70 to 84"], ["good", "50 to 69"], ["handy", "30 to 49"], ["raw", "under 30"]] as const).map(([band, range]) => <li key={band} data-band={band}><b>{BAND_WORD[band]}</b> {range}</li>)}
      </ul>
      <p>It adds up the skills that matter for a batter, bowler, all-rounder or keeper, so an 80 means the same in every role. It does not count form, the pitch or who you are playing, so use it as a first look and not a forecast.</p>
      {scouted && <p>You know your own players exactly. For anyone else your scouts give a range for each skill. The score is a best guess, halfway between the lowest and highest those ranges allow, and both are shown. A wide range means the guess can be well off. Better scouting narrows it.</p>}
      {form && <p>Form looks at the last five innings or spells this season. A batter has a good day with 30 runs or a quick 20, and a bowler with two wickets at under 8 an over, or a spell at under 5 an over. Two more good days than poor ones is in form. An all-rounder is judged on whichever of batting and bowling has gone better. It is a record of what happened. It does not make anyone play better.</p>}
    </details>
  );
}

/**
 * Batting average and strike rate, and for anyone who has bowled, average and economy rate: the shared line of rates.
 * `label` says which matches they come from. Nothing recorded is said in words, never as a nought.
 */
export function PlayerRates({ sums, label, bowls = true, bowler = false }: { sums: Totals | null | undefined; label?: string | undefined; bowls?: boolean; /** A bowler's bowling comes first. */ bowler?: boolean }) {
  const a = sums ? averagesOf(sums) : null;
  const batted = !!sums && (sums.ballsFaced > 0 || sums.dismissals > 0), bowled = bowls && !!sums && sums.legalBalls > 0;
  if (!a || (!batted && !bowled)) return <span className="player-rates" data-testid="player-rates"><small>{label ? `${label}: no` : "No"} matches recorded</small></span>;
  const bat = batted && <span key="bat"><em>Bat</em> {a.battingAverage === null ? <b>no average yet, not out</b> : <>average <b>{oneDecimal(a.battingAverage)}</b></>}, strike rate <b>{a.strikeRate === null ? "none" : Math.round(a.strikeRate)}</b></span>;
  const bowl = bowled && <span key="bowl"><em>Bowl</em> average <b>{a.bowlingAverage === null ? "no wicket" : oneDecimal(a.bowlingAverage)}</b>, economy rate <b>{oneDecimal(a.economy)}</b></span>;
  return (
    <span className="player-rates" data-testid="player-rates">
      {label && <small>{label}</small>}
      {bowler ? [bowl, bat] : [bat, bowl]}
    </span>
  );
}

const MARK = { 1: ["\u25B2", "good"], 0: ["\u25CF", "fair"], [-1]: ["\u25BC", "poor"] } as const;
/** Form in a word, with the latest days as marks (up, level, down) whose shape says as much as their colour. */
export function FormMarks({ role, days }: { role: string; days: RecentDays }) {
  const used = formDays(role, days), word = formWord(role, days);
  return (
    <span className="form-marks" data-form={word} data-testid="player-form-word">
      <b>{word}</b>
      {used.length > 0 && <span role="img" aria-label={`Latest, oldest first: ${used.map((d) => `${d.text} ${MARK[d.mark][1]}`).join(", ")}`} title={used.map((d) => d.text).join(", ")}>{used.map((d, i) => <i key={i} data-mark={d.mark}>{MARK[d.mark][0]}</i>)}</span>}
    </span>
  );
}
