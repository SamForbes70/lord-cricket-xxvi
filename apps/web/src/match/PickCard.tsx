import type { Candidate, View } from "./protocol.js";
import {
  batterSuits, battingWords, bowlerDay, bowlerSuits, bowlingKind, bowlingTypeText, facedText, handText, kindWord, recentText,
} from "./player-facts.js";
import type { RecentSource } from "./recent-scores.js";

const quotaOf = (view: View) => (view.format === "T20" ? 24 : view.format === "ODI" ? 60 : null);

/** Who the choice will face, and anything true of every card, once above the cards. */
export function PickContext({ view, recent, career }: { view: View; recent: RecentSource | null; career: boolean }) {
  const m = view.matchup;
  const name = m ? view.names[m.playerId] ?? m.playerId : "";
  const batting = view.phase === "AWAITING_BATTER";
  let line: string;
  if (batting) line = m?.bowlingStyle ? `Bowling now: ${name}. ${bowlingTypeText(m.bowlingStyle, m.bowlHand)}.` : "Next bowler not known yet.";
  else if (!m) line = "";
  else if (m.ratings) line = `On strike: ${name}, ${Math.round(m.ratings.vsPace)} v pace, ${Math.round(m.ratings.vsSpin)} v spin.`;
  else {
    const f = m.faced;
    const today = f && f.pace.balls + f.spin.balls > 0 ? ` Today: ${facedText(f.pace)} v pace, ${facedText(f.spin)} v spin.` : "";
    line = `On strike: ${name}. Your scouts have no ratings v pace or spin.${today}`;
  }
  const scores = !batting || recent ? "" : career ? " Recent scores are not at hand: open the match from the career." : " One-off match, no recent form.";
  return line || scores ? <p className="pick-context" data-testid="pick-context">{line}{scores}</p> : null;
}

/** On a short card, the one word that goes in the corner beside the name: the batting hand, or pace or spin. */
export function cornerWord(view: View, c: Candidate): string {
  return view.phase === "AWAITING_BATTER" ? (view.hands[c.id] === "L" ? "Left" : "Right") : c.card?.bowlingStyle ? kindWord(c.card.bowlingStyle) : "";
}

/** Tiredness is worth a line of its own from here. */
const TIRED_PERCENT = 25;

/**
 * A tired bowler in words, for a match that records its balls: there the page is sent a stand-in for the computer side's
 * tiredness, which must never be printed as a figure (side-view.ts). The limits are the engine's `t20StaminaLabel`.
 */
export const staminaNote = (fatigueBp: number): string | null => (fatigueBp > 6500 ? "Nearly spent" : fatigueBp > 3500 ? "Tiring" : null);

/** A choice's facts, one short line each. `compact` keeps the ratings, the match-up and any recent scores. */
export function PickFacts({ view, candidate: c, recent, compact }: { view: View; candidate: Candidate; recent: RecentSource | null; compact: boolean }) {
  const card = c.card;
  if (!card) return null;
  const r = card.ratings;
  const ledger = view.innings[view.activeIndex];
  const lines: { text: string; good?: boolean }[] = [];
  if (view.phase === "AWAITING_BATTER") {
    const hand = view.hands[c.id];
    if (compact) lines.push({ text: r ? `Power ${r.power} · Defence ${r.defence}` : handText(hand) });
    else {
      lines.push({ text: `${hand === "L" ? "Left-hand" : "Right-hand"} · ${battingWords(card)}` });
      if (r) lines.push({ text: `Power ${r.power} · Defence ${r.defence}` });
    }
    if (r) {
      lines.push({ text: batterSuits(r, view.matchup?.bowlingStyle) });
    }
    if (recent) lines.push({ text: recentText(recent.players[c.id]?.batting, recent.none) });
  } else if (card.bowlingStyle) {
    if (!compact) lines.push({ text: bowlingTypeText(card.bowlingStyle, card.bowlHand) });
    if (r) lines.push({ text: `Control ${r.control} · Movement ${r.movement}` });
    lines.push({ text: bowlerDay(ledger?.bowling[c.id], quotaOf(view)) });
    const tired = Math.round((view.fatigueBp?.[c.id] ?? 0) / 100), word = view.duel ? staminaNote(view.fatigueBp?.[c.id] ?? 0) : null;
    if (word) lines.push({ text: word });
    else if (!view.duel && tired >= TIRED_PERCENT) lines.push({ text: `Tired: ${tired}%` });
    const suits = bowlerSuits(card.bowlingStyle, view.matchup?.ratings);
    if (suits) lines.push({ text: suits, good: suits.includes("weaker") });
    else if (view.matchup?.faced) {
      const kind = bowlingKind(card.bowlingStyle);
      const f = view.matchup.faced[kind];
      lines.push({ text: f.balls > 0 ? `Batter ${facedText(f)} v ${kind}` : `Batter yet to face ${kind}` });
    }
  }
  return <>{lines.map((l) => <span key={l.text} className="fact" data-good={l.good ? "true" : undefined}>{l.text}</span>)}</>;
}
