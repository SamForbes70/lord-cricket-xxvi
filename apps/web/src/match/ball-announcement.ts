import { countWord, fieldedStroke, scoringStroke, sixStroke, type Stroke } from "@lcxxvi/projections";
import type { View } from "./protocol.js";
import { dismissedId, type MatchMoment, type MomentKind } from "./match-moments.js";

/**
 * What a screen reader hears after each ball: one natural sentence or two, built only from the two views the match
 * worker sent (before and after the ball). Nothing is simulated, predicted or stored.
 *
 *   "Elio Valethorne to Nave Elmford, four, driven through the covers. Aster Harbour 46 for 1 after 5.2 overs."
 *
 * CP13's rules hold: the match screen has one polite line for this (`match-announcer`), set once when a reply settles,
 * never while a run of balls plays; a run (Finish over, innings or match, Next key moment) is announced once when it
 * ends, as its most significant moment and the score; nothing moves focus. A moment the ball sentence already says (a
 * four, a six, a wicket) is not said again; a milestone, a maiden, a hat-trick or the result is added after it, and only
 * when Match moments is not Off. The stroke words are the commentary's own phrases, chosen with the commentary's key, so
 * the sentence and the commentary line for the same ball describe the stroke alike.
 */

type Cue = NonNullable<NonNullable<View["fieldPresentation"]>["latestHighlight"]>;
type Ledger = View["innings"][number];
type Dismissal = Ledger["dismissals"][string];

/** Overs as the scoreboard writes them: 5.2, or 6 at the end of an over. */
export function oversText(legalBalls: number): string {
  return legalBalls % 6 === 0 ? `${legalBalls / 6}` : `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function plural(n: number, one: string, many = `${one}s`): string {
  return n === 1 ? one : many;
}

/** Capitalised and ending in a full stop (a line that already ends in one keeps it). */
function sentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  const capital = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(capital) ? capital : `${capital}.`;
}

function teamName(view: View, id: string | null | undefined): string {
  return view.teams.find((team) => team.id === id)?.name ?? id ?? "";
}

function name(view: View, id: string | null | undefined): string {
  return id ? (view.names[id] ?? id) : "";
}

/** The stroke as a participle phrase ("driven through the covers"), from the commentary's phrase tables and key. */
function strokeText(view: View, cue: Cue, kind: "scoring" | "six" | "fielded"): string | null {
  const key = `lcxxvi-commentary:${view.format}:${view.matchId ?? ""}|${cue.sequence}|${cue.eventHash}`;
  const pick = kind === "six" ? sixStroke : kind === "scoring" ? scoringStroke : fieldedStroke;
  const stroke: Stroke | null = pick(key, cue.recordedSector, cue.trajectory, cue.executedLength);
  return stroke ? `${stroke.part} ${stroke.where}` : null;
}

/** How the batter was out, in words: "caught by Halen Normere", "caught behind by Pavan Jorstone", "leg before wicket". */
export function howOutText(d: Pick<Dismissal, "kind" | "creditedBowlerId" | "fielderId">, names: Readonly<Record<string, string>>, keeperId: string | null): string {
  const who = (id: string | null) => (id ? (names[id] ?? id) : "");
  switch (d.kind) {
    case "BOWLED":
      return "bowled";
    case "LBW":
      return "leg before wicket";
    case "CAUGHT":
      if (d.fielderId && d.fielderId === d.creditedBowlerId) return "caught and bowled";
      if (d.fielderId && keeperId && d.fielderId === keeperId) return `caught behind by ${who(d.fielderId)}`;
      return d.fielderId ? `caught by ${who(d.fielderId)}` : "caught";
    case "STUMPED":
      return d.fielderId ? `stumped by ${who(d.fielderId)}` : "stumped";
    case "RUN_OUT":
      return d.fielderId ? `run out by ${who(d.fielderId)}` : "run out";
    case "HIT_WICKET":
      return "hit wicket";
  }
}

/** Byes and leg byes on this ball, from the change in the innings' extras between the two views. */
function extrasOnBall(before: View, after: View, inningsIndex: number): { byes: number; legByes: number } {
  const was = before.innings[inningsIndex]?.innings.extras;
  const now = after.innings[inningsIndex]?.innings.extras;
  return {
    byes: Math.max(0, (now?.byes ?? 0) - (was?.byes ?? 0)),
    legByes: Math.max(0, (now?.legByes ?? 0) - (was?.legByes ?? 0)),
  };
}

/** What the ball produced, without the wicket: "no run", "two runs, pushed past mid-on", "wide", "three leg byes". */
function outcomeText(before: View, after: View, cue: Cue, withStroke: boolean): string {
  const total = cue.runsScored;
  const stroke = (kind: "scoring" | "six" | "fielded") => {
    const text = withStroke ? strokeText(after, cue, kind) : null;
    return text ? `, ${text}` : "";
  };
  if (cue.legality === "DEAD") return "dead ball";
  if (cue.legality === "WIDE") return total <= 1 ? "wide" : `wide, ${countWord(total)} runs in all`;
  if (cue.legality === "NO_BALL") {
    const bat = cue.batRuns;
    if (bat > 0) {
      const off = cue.boundary === "SIX" ? "six" : cue.boundary === "FOUR" ? "four" : countWord(bat);
      return `no-ball, ${off} off the bat${stroke(cue.boundary === "SIX" ? "six" : "scoring")}, ${countWord(total)} runs in all`;
    }
    return total <= 1 ? "no-ball" : `no-ball, ${countWord(total)} runs in all`;
  }
  const { byes, legByes } = extrasOnBall(before, after, cue.inningsIndex);
  if (cue.batRuns === 0 && legByes > 0) return `${countWord(legByes)} ${plural(legByes, "leg bye")}`;
  if (cue.batRuns === 0 && byes > 0) return `${countWord(byes)} ${plural(byes, "bye")}`;
  if (cue.boundary === "SIX") return `six${stroke("six")}`;
  if (cue.boundary === "FOUR") return `four${stroke("scoring")}`;
  if (total > 0) return `${countWord(total)} ${plural(total, "run")}${stroke("scoring")}`;
  return `no run${stroke("fielded")}`;
}

/** The ball itself: who bowled to whom and what happened, with a dismissal and the out batter's score. */
export function ballText(before: View, after: View, cue: Cue): string {
  const head = `${cue.bowlerName} to ${cue.strikerName}`;
  if (!cue.dismissalKind) return sentence(`${head}, ${outcomeText(before, after, cue, true)}`);
  const ledger = after.innings[cue.inningsIndex];
  const outId = dismissedId(after, cue);
  const outName = outId ? name(after, outId) : (cue.dismissedPlayerName ?? cue.strikerName);
  const recorded = outId ? ledger?.dismissals[outId] : undefined;
  const how = howOutText(recorded ?? { kind: cue.dismissalKind, creditedBowlerId: null, fielderId: null }, after.names, ledger?.keeperId ?? null);
  const plain = cue.dismissalKind !== "RUN_OUT" && cue.legality === "LEGAL" && cue.runsScored === 0;
  const first = plain
    ? `${head}, out, ${how}`
    : `${head}, ${outcomeText(before, after, cue, cue.dismissalKind === "RUN_OUT")}, and ${outName} is ${how}`;
  const line = outId ? ledger?.batting[outId] : undefined;
  const figures = line
    ? line.runs === 0
      ? `${outName} goes for a duck`
      : `${outName} made ${line.runs} from ${line.ballsFaced} ${plural(line.ballsFaced, "ball")}`
    : "";
  return [sentence(first), sentence(figures)].filter(Boolean).join(" ");
}

/**
 * The innings' score, then what the ball closed or set up: "Aster Harbour 46 for 1 after 5.2 overs.", "End of over 6.",
 * "Free hit next ball.", "They need 12 from 9 balls.", "End of the innings. Moonstone Bay need 151 to win."
 */
export function scoreText(view: View, inningsIndex: number, ballWasLegal: boolean): string {
  const ledger = view.innings[inningsIndex];
  if (!ledger) return "";
  const inn = ledger.innings;
  const team = teamName(view, inn.battingTeamId);
  const overs = oversText(inn.legalBalls);
  const parts: string[] = [
    inn.wickets >= 10
      ? `${team} all out for ${inn.runs} in ${overs} ${overs === "1" ? "over" : "overs"}.`
      : inn.legalBalls === 0
        ? `${team} ${inn.runs} for ${inn.wickets}, before the first legal ball.`
        : `${team} ${inn.runs} for ${inn.wickets} after ${overs} ${overs === "1" ? "over" : "overs"}.`,
  ];
  if (view.resultText) return parts.join(" ");
  if (inn.complete) {
    parts.push("End of the innings.");
    const next = view.innings[inningsIndex + 1]?.innings;
    const target = next?.targetToWin ?? (view.format !== "RED_BALL" && inningsIndex === 0 ? inn.runs + 1 : null);
    if (target !== null) parts.push(`${teamName(view, next?.battingTeamId ?? inn.bowlingTeamId)} need ${target} to win.`);
    return parts.join(" ");
  }
  if (ballWasLegal && inn.legalBalls > 0 && inn.legalBalls % 6 === 0) parts.push(`End of over ${inn.legalBalls / 6}.`);
  if (inn.freeHitPending) parts.push("Free hit next ball.");
  if (inn.targetToWin !== null) {
    const need = inn.targetToWin - inn.runs;
    if (need > 0) {
      const left = inn.allocatedBalls !== null ? inn.allocatedBalls - inn.legalBalls : null;
      parts.push(left !== null && left > 0 ? `They need ${need} from ${left} ${plural(left, "ball")}.` : `They need ${need} to win.`);
    }
  }
  return parts.join(" ");
}

/** Moments the ball sentence already says, so they are not said twice. */
const SAID_BY_THE_BALL: ReadonlySet<MomentKind> = new Set(["FOUR", "SIX", "WICKET"]);

/** A moment added after a ball's sentence. */
function momentAfterBall(moment: MatchMoment, cue: Cue, view: View): string {
  if (moment.kind === "RESULT") return `Full time. ${sentence(view.resultText ?? moment.line)}`;
  if (moment.kind === "HAT_TRICK") return `That is a hat-trick for ${cue.bowlerName}.`;
  return sentence(moment.line);
}

/**
 * The one line to announce when a reply settles, or null when nothing new happened on the field (a decision, a
 * selection, a plan). One ball: its sentence and the score, then a milestone, maiden, hat-trick or result if any. A run
 * of balls: its most significant moment and the score once it ends. `momentsOn` is false when Match moments is Off: the
 * ball and the score are still said, the moments are not.
 */
export function matchAnnouncement(before: View | null, after: View, moment: MatchMoment | null, momentsOn: boolean): string | null {
  const since = before?.fieldPresentation?.latestHighlight?.sequence ?? 0;
  const fresh = (after.fieldPresentation?.recentHighlights ?? []).filter((cue) => cue.sequence > since);
  const spoken = momentsOn ? moment : null;
  const last = fresh[fresh.length - 1];
  if (before && fresh.length === 1 && last) {
    const parts = [ballText(before, after, last), scoreText(after, last.inningsIndex, lastBallLegal(before, after, last))];
    if (spoken && !SAID_BY_THE_BALL.has(spoken.kind)) parts.push(momentAfterBall(spoken, last, after));
    return parts.filter(Boolean).join(" ");
  }
  const parts: string[] = [];
  if (spoken) parts.push(`${spoken.word}. ${sentence(spoken.kind === "RESULT" ? (after.resultText ?? spoken.line) : spoken.line)}`);
  if (last && fresh.length > 1 && spoken?.kind !== "RESULT") parts.push(scoreText(after, last.inningsIndex, lastBallLegal(before, after, last)));
  const text = parts.filter(Boolean).join(" ");
  return text || null;
}

/** Whether the latest ball counted towards the over (its innings' legal balls went up on it). */
function lastBallLegal(before: View | null, after: View, cue: Cue): boolean {
  if (cue.legality !== "LEGAL") return false;
  const was = before?.innings[cue.inningsIndex]?.innings.legalBalls ?? 0;
  return (after.innings[cue.inningsIndex]?.innings.legalBalls ?? 0) > was;
}
