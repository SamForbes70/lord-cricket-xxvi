/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md section 7; owner items 172, 173 and 177 to 181):
 * what the page may see of the press. Worked out here, in the worker, from the save's press now (`tieredSavePress`).
 *
 * The page gets codes (topic, wording, answer), the names of the club's own players a question names, and the morale
 * lines the club's answers produced for its own players. Another club's answers appear only as their public words:
 * the opponent manager's answers to the same fixture (topic, wording, answer and the player named, who is named in the
 * public scorecard). No other club's morale, trait, bond or press points leave the worker. The words themselves live in
 * the page's lazy `TieredPress.js` chunk.
 */
import { tieredSavePress, type TieredPressLogEntry, type TieredPressConferenceQuestions } from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/persistence/tiered";
import { tieredSaveOpening } from "@lcxxvi/persistence/tiered";
import { PRESS_OFFICER, moraleReasonText } from "./tiered-morale-view.js";

export type PressQuestionView = {
  topic: string; wording: number; subject: string | null; target: string | null;
  /** The answer given (0 A, 1 B, 2 C), or null while open. */
  answer: number | null;
};
export type PressConferenceView = {
  fixtureId: string; roundNumber: number; date: string; opponent: string; result: "W" | "L" | "N";
  questions: PressQuestionView[];
  /** Who answered: the user or the assistant; null while open. */
  source: "USER" | "ASSISTANT" | null;
  /** The morale lines the answers produced for the club's own players ("NAME: Praised in the press (+3)"). */
  lines: string[];
  /** The opponent manager's answers to the same fixture's conference, as public words only (no morale shown). */
  opponentAnswers: PressQuestionView[];
};
export type PressView = {
  /** The conference waiting for the user's answers (the latest played one), or null. */
  open: PressConferenceView | null;
  /** Every conference this season, in play order, the open one last. */
  season: PressConferenceView[];
  /** "A place was promised to NAME in the press", while a promise is open for the club's next tier match. */
  promise: string | null;
};

/** The managed club's press now; null for a career without press or without a managed club. */
export function pressView(saved: TieredCareerSaveState): PressView | null {
  const now = tieredSavePress(saved, PRESS_OFFICER);
  const press = now?.press;
  if (!press) return null;
  const opening = tieredSaveOpening(saved);
  const clubId = opening.controlledTeamId;
  if (clubId === null) return null;
  const world = opening.lifecycle.activeWorld;
  const names = new Map(world.players.map((p) => [p.playerId, p.name]));
  for (const f of opening.economy.freeAgents) names.set(f.playerId, f.player.name);
  const nameOf = (id: string) => names.get(id) ?? id;
  const teamName = (id: string) => world.teams.find((t) => t.teamId === id)?.name ?? id;
  const questions = (c: TieredPressConferenceQuestions, answers: readonly number[] | null): PressQuestionView[] =>
    c.questions.map((q, i) => ({ topic: q.topic, wording: q.wording, subject: q.subjectId === null ? null : nameOf(q.subjectId), target: q.target, answer: answers ? answers[i]! : null }));
  const opponentOf = (c: TieredPressConferenceQuestions): PressQuestionView[] => {
    const theirs = press.log.find((e) => e.fixtureId === c.fixtureId && e.teamId === c.opponentId);
    return theirs ? questions(theirs, theirs.answers) : [];
  };
  const conference = (c: TieredPressConferenceQuestions, entry: TieredPressLogEntry | null): PressConferenceView => ({
    fixtureId: c.fixtureId, roundNumber: c.roundNumber, date: c.date, opponent: teamName(c.opponentId), result: c.result,
    questions: questions(c, entry ? entry.answers : null), source: entry ? (entry.source === "USER" ? "USER" : "ASSISTANT") : null,
    lines: entry ? entry.lines.map((l) => `${l.playerId === null ? "Squad" : nameOf(l.playerId)}: ${moraleReasonText({ reason: l.reason, points: l.points, otherPlayerId: null }, nameOf)}`) : [],
    opponentAnswers: opponentOf(c),
  });
  const season = press.log.filter((e) => e.teamId === clubId).map((e) => conference(e, e));
  const open = press.open ? conference(press.open, null) : null;
  return { open, season: open ? [...season, open] : season, promise: press.promise === null ? null : `A place was promised to ${nameOf(press.promise)} in the press.` };
}
