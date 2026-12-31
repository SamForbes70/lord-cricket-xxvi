import { battingStyle } from "@lcxxvi/projections";
import type { DeliveryRecorded, Player } from "@lcxxvi/contracts";
import { playerQuirk } from "@lcxxvi/data/tiered-quirks";
import { odiBallLimit, t20BowlerSummaries, type ODISession, type T20Session } from "@lcxxvi/simulation";
import { recommendedPlayerId } from "./recommendation.js";
import { bowlingKind, pickSkills, type Matchup, type PlayerCard } from "./player-facts.js";
import type { PlayerStudy } from "./player-study.js";

/**
 * What the match worker adds to a batter or bowler question so that it can be answered without opening another screen:
 * each choice's card, who it will face, and why the computer captain's choice was chosen. Read-only: it reads the session
 * and the captain's own proposal, draws no random number and changes neither. In a three-tier fixture `scoutMatchReply`
 * then removes what the page may not know about the other club.
 */
export function playerCard(p: Player, format: "T20" | "ODI" | "RED_BALL"): PlayerCard {
  const skills = p.skills[format]!;
  return { role: p.role, bowlingStyle: p.bowlingStyle, bowlHand: p.bowlHand, style: battingStyle(skills)?.id ?? null, ratings: pickSkills(skills) };
}

type Innings = {
  strikerEnd: string; northBatterId: string | null; southBatterId: string | null; bowlerId: string | null; previousOverBowlerId: string | null; legalBalls: number;
};
type Session = {
  setup: { teams: readonly { xi: readonly Player[] }[] };
  core: { phase: string; activeInningsIndex: number; fatigueBp: Readonly<Record<string, number>>; innings: readonly { innings: Innings; bowling: Record<string, { legalBalls: number }> }[] };
  events: readonly { type: string; payload: unknown }[];
};

export function pickMatchup(s: Session, format: "T20" | "ODI" | "RED_BALL"): Matchup | null {
  const { phase, activeInningsIndex } = s.core;
  const i = s.core.innings[activeInningsIndex]?.innings;
  if (!i) return null;
  const find = (id: string | null) => s.setup.teams.flatMap((t) => t.xi).find((p) => p.playerId === id);
  if (phase === "AWAITING_BATTER") {
    const bowler = find(i.bowlerId);
    return bowler ? { playerId: bowler.playerId, bowlingStyle: bowler.bowlingStyle, bowlHand: bowler.bowlHand } : null;
  }
  if (phase !== "AWAITING_BOWLER") return null;
  const striker = find(i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId);
  if (!striker) return null;
  const { vsPace, vsSpin } = striker.skills[format]!;
  const faced = { pace: { runs: 0, balls: 0 }, spin: { runs: 0, balls: 0 } };
  for (const e of s.events) {
    if (e.type !== "DELIVERY_RECORDED") continue;
    const d = (e.payload as { event: DeliveryRecorded }).event;
    if (d.inningsIndex !== activeInningsIndex || d.strikerId !== striker.playerId || (d.legality !== "LEGAL" && d.legality !== "NO_BALL")) continue;
    const style = find(d.bowlerId)?.bowlingStyle;
    if (!style) continue;
    const row = faced[bowlingKind(style)];
    row.runs += d.batRuns;
    row.balls += 1;
  }
  return { playerId: striker.playerId, ratings: { vsPace, vsSpin }, faced };
}

/**
 * The two batters and the bowler, for the card opened from their name or their place in the picture. Balls are those of
 * the whole match so far. In a three-tier fixture `scoutMatchReply` takes away what the page may not know.
 */
export function onFieldStudies(s: Session, format: "T20" | "ODI" | "RED_BALL"): Record<string, PlayerStudy> {
  const i = s.core.innings[s.core.activeInningsIndex]?.innings;
  if (!i || s.core.phase === "COMPLETE") return {};
  const players = new Map(s.setup.teams.flatMap((t) => t.xi).map((p) => [p.playerId, p]));
  const out: Record<string, PlayerStudy> = {};
  for (const id of [i.northBatterId, i.southBatterId, i.bowlerId]) {
    const p = id ? players.get(id) : undefined;
    if (!p) continue;
    const { timing, power, defence, rotation, vsPace, vsSpin, control, movement, variation, stamina, keeping, catching, groundFielding, throwing } = p.skills[format]!;
    const about = playerQuirk(p, p.skills[format]!);
    out[p.playerId] = {
      ...(about && { quirk: about.quirk, ...(about.freak && { freak: about.freak }) }),
      role: p.role, batHand: p.batHand, bowlHand: p.bowlHand, bowlingStyle: p.bowlingStyle, style: battingStyle(p.skills[format]!)?.id ?? null, sectors: [...p.shotSectorWeights],
      ratings: { timing, power, defence, rotation, vsPace, vsSpin, control, movement, variation, stamina, keeping, fielding: Math.round((catching + groundFielding + throwing) / 3) },
      seen: { pace: { runs: 0, balls: 0 }, spin: { runs: 0, balls: 0 }, shots: [0, 0, 0, 0, 0, 0, 0, 0], runs: [0, 0, 0, 0, 0, 0, 0, 0] },
    };
  }
  for (const e of s.events) {
    if (e.type !== "DELIVERY_RECORDED") continue;
    const d = (e.payload as { event: DeliveryRecorded }).event;
    const seen = out[d.strikerId]?.seen, style = players.get(d.bowlerId)?.bowlingStyle;
    if (!seen || !style || (d.legality !== "LEGAL" && d.legality !== "NO_BALL")) continue;
    const row = seen[bowlingKind(style)];
    row.runs += d.batRuns;
    row.balls += 1;
    if (d.shotSector !== null) { seen.shots[d.shotSector]! += 1; seen.runs[d.shotSector]! += d.batRuns; }
  }
  return out;
}

/**
 * Why the captain chose this player, worked out from the captain itself: it is asked again about the same moment with
 * one consideration taken away, and what changes its answer is the reason. The captain's rules are not copied here, so
 * the words cannot drift from them. Null when nothing true and short can be said.
 *
 * Batters: every format's captain sends in the next player of the batting order; it weighs no skill. Bowlers: the T20
 * captain ranks by skill (with a preference for pace at the death) less tiredness and keeps its best bowlers' overs for
 * the end; the one-day captain ranks by the skills of the phase; the five-day captain adds the new ball and a worn pitch.
 */
export function recommendationWhy<S extends Session>(s: S, format: "T20" | "ODI" | "RED_BALL", chosen: string, propose: (s: S) => Parameters<typeof recommendedPlayerId>[0]): string | null {
  const { core } = s;
  const l = core.innings[core.activeInningsIndex];
  if (!l) return null;
  const i = l.innings;
  if (core.phase === "AWAITING_BATTER") return "next in the batting order";
  if (core.phase !== "AWAITING_BOWLER") return null;
  /** The captain's answer with parts of the position changed. */
  const ask = (change: { core?: object; innings?: object; bowling?: Record<string, { legalBalls: number }> }): string | null => {
    const innings = core.innings.map((x, n) => (n !== core.activeInningsIndex ? x : { ...x, innings: { ...x.innings, ...change.innings }, bowling: change.bowling ?? x.bowling }));
    return recommendedPlayerId(propose({ ...s, core: { ...core, ...change.core, innings } }));
  };
  // Nobody tired. A zero for each player, not an empty table: the captain of a calibrated-t20-05 match does arithmetic on it.
  const fresh = { fatigueBp: Object.fromEntries(Object.keys(core.fatigueBp).map((id) => [id, 0])) };
  if (format === "RED_BALL") {
    const pitch = (core as unknown as { pitch: object }).pitch;
    // No help from the ball or the pitch: past the new ball's 120 balls, on a pitch without wear.
    if (ask({ core: { pitch: { ...pitch, wearPoints: 0 } }, innings: { ballAgeLegalBalls: 120 } }) !== chosen) {
      const style = s.setup.teams.flatMap((t) => t.xi).find((p) => p.playerId === chosen)?.bowlingStyle;
      return !style ? null : bowlingKind(style) === "spin" ? "spin suits the worn pitch" : "pace suits the newer ball";
    }
    return ask({ core: fresh }) === chosen ? "your strongest bowler now" : "better bowlers need a rest";
  }
  // Every bowler with a full allocation: nobody's overs need keeping, and the innings can always be finished. First only
  // those who may still bowl: a bowler who has finished their overs is not being kept for anything.
  const quota = format === "T20" ? 24 : 60;
  const unlimited = Object.fromEntries(Object.entries(l.bowling).map(([id, b]) => [id, { ...b, legalBalls: 0 }]));
  const stillOn = Object.fromEntries(Object.entries(l.bowling).map(([id, b]) => [id, b.legalBalls < quota ? { ...b, legalBalls: 0 } : b]));
  if (ask({ bowling: stillOn }) !== chosen) return "better bowlers kept for later";
  if (ask({ bowling: unlimited }) !== chosen) return "best of those with overs left";
  if (ask({ bowling: unlimited, core: fresh }) !== chosen) return "better bowlers need a rest";
  const ball = i.legalBalls;
  // Captain V9 (ADR 051) opens with its fastest bowler, who need not be the one it rates highest: an over later it would not say so.
  if (format === "T20" && ball === 0 && t20BowlerSummaries(s as unknown as T20Session, chosen) && ask({ bowling: unlimited, core: fresh, innings: { legalBalls: 6 } }) !== chosen) return "your fastest bowler opens";
  return format === "T20"
    ? ball >= 90 ? "best for the last five overs" : "your strongest bowler now"
    : ball < 60 ? "best for the first ten overs" : ball < odiBallLimit(s as unknown as ODISession, core.activeInningsIndex as 0 | 1) - 60 ? "best for the middle overs" : "best for the last ten overs";
}

/** The candidates with their cards, and the reason beside the recommended one. */
export function withCards<C extends { id: string; recommended?: true }, S extends Session>(candidates: readonly C[], s: S, format: "T20" | "ODI" | "RED_BALL", propose: (s: S) => Parameters<typeof recommendedPlayerId>[0]): (C & { card?: PlayerCard; why?: string })[] {
  if (s.core.phase !== "AWAITING_BATTER" && s.core.phase !== "AWAITING_BOWLER") return [...candidates];
  const players = new Map(s.setup.teams.flatMap((t) => t.xi).map((p) => [p.playerId, p]));
  return candidates.map((c) => {
    const p = players.get(c.id);
    if (!p) return c;
    let why: string | null = null;
    try { if (c.recommended) why = recommendationWhy(s, format, c.id, propose); } catch { /* the captain does not cover the changed position: no reason is given */ }
    return { ...c, card: playerCard(p, format), ...(why ? { why } : {}) };
  });
}
