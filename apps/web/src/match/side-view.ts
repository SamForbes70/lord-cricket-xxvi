import type { BowlingPlan, DelegationJournal, DirectiveJournal, T20Command } from "@lcxxvi/contracts";
import { BOWLERS_CHOICE } from "@lcxxvi/contracts/ball-record";
import { isT20BallChoiceModel, registeredModel, t20StaminaLabel, type T20Session } from "@lcxxvi/simulation";

/**
 * ADR 051: what the page of a calibrated-t20-05 match is sent about the side the computer captains. The worker settles that
 * side's plans straight after each ball, before the player has set theirs, so its next plans must not leave the worker, and
 * nor, until the match is over, may how hard its bowlers bowl (BALL_FACT_AUDIENCE) or their exact stamina: everyone sees Fresh,
 * Tiring or Nearly spent. The next ball needs no hiding: the engine
 * chooses it in the step that bowls it, so there is none to send. Every other match is sent exactly what it always was.
 */
export const isBallChoiceMatch = (s: Pick<T20Session, "setup">): boolean => isT20BallChoiceModel(registeredModel(s.setup.versions.model, s.setup.versions.modelHash));

/** What stands for each label where the page expects tiredness as a number: the middle of the label's range, never the figure itself. */
export const LABEL_FATIGUE_BP = Object.freeze({ FRESH: 1500, TIRING: 5000, NEARLY_SPENT: 8000 });
const labelled = (fatigueBp: number): number => LABEL_FATIGUE_BP[t20StaminaLabel(10000 - fatigueBp)];

/**
 * The side the computer captains. `told` is what the page last said (null: the player captains both). A match just reopened
 * has not said yet, so it is the side with commands from the computer captain that the player has never delegated anything for.
 */
export function computerSideOf(session: Pick<T20Session, "setup" | "commands">, delegation: DelegationJournal, told: string | null | undefined): string | null {
  if (told !== undefined) return told;
  return session.setup.teams.map((t) => t.teamId).find((id) => !delegation.changes.some((change) => change.teamId === id) && session.commands.some((c) => c.actorId === `AI:${id}`)) ?? null;
}

type BattingPlan = T20Session["core"]["battingPlans"][string];
type ShownPlans = Readonly<{ fatigueBp: Record<string, number>; bowlingPlan: BowlingPlan | null; battingPlans: Record<string, BattingPlan>; commands: Readonly<Record<string, readonly T20Command[]>>;
  /** For the commentary and the assistant, which describe plan changes. */ events: T20Session["events"] }>;
/** The plans, tiredness and captain's commands to build the page's view from. `hidden` is the computer's side, or null. */
export function shownPlans(s: T20Session, hidden: string | null): ShownPlans {
  const c = s.core, all = Object.fromEntries(s.setup.teams.map((t) => [t.teamId, s.commands]));
  const team = isBallChoiceMatch(s) && c.phase !== "COMPLETE" ? s.setup.teams.find((t) => t.teamId === hidden) : undefined;
  if (!team) return { fatigueBp: { ...c.fatigueBp }, bowlingPlan: structuredClone(c.bowlingPlan), battingPlans: structuredClone(c.battingPlans), commands: all, events: s.events };
  const fatigueBp = { ...c.fatigueBp };
  for (const id of team.playerIds) fatigueBp[id] = labelled(c.fatigueBp[id]!);
  const theirs = new Set(team.playerIds), bowls = c.bowlingPlan && theirs.has(c.bowlingPlan.bowlerId);
  const seen = plansAtLastBall(s);
  const battingPlans: Record<string, BattingPlan> = {};
  for (const [id, plan] of Object.entries(c.battingPlans)) {
    const shown = theirs.has(id) ? seen.get(id) : plan;
    if (shown) battingPlans[id] = structuredClone(shown);
  }
  const lastBall = s.events.map((e) => e.type).lastIndexOf("DELIVERY_RECORDED");
  const events = s.events.filter((e, n) => {
    const p = e.payload as unknown as { bowlerId: string; playerId: string };
    return !(e.type === "BOWLING_PLAN_CHANGED" && theirs.has(p.bowlerId)) && !(e.type === "BATTING_PLAN_CHANGED" && n > lastBall && theirs.has(p.playerId));
  });
  return {
    fatigueBp, battingPlans,
    bowlingPlan: bowls ? { bowlerId: c.bowlingPlan!.bowlerId, line: "STUMPS", length: "GOOD", variationId: BOWLERS_CHOICE, effort: "NORMAL" } : structuredClone(c.bowlingPlan),
    commands: { ...all, [team.teamId]: s.commands.filter((x) => x.kind !== "SET_BATTING_PLAN" && x.kind !== "SET_BOWLING_PLAN") }, events,
  };
}
/** The batting plan each batter last faced a ball with: what everyone saw. */
function plansAtLastBall(s: T20Session): Map<string, BattingPlan> {
  const now = new Map<string, BattingPlan>(), seen = new Map<string, BattingPlan>();
  for (const e of s.events) {
    const p = e.payload as unknown as { playerId: string; aggression: BattingPlan["aggression"]; intent: BattingPlan["intent"]; event: { strikerId: string } };
    if (e.type === "BATTING_PLAN_CHANGED") now.set(p.playerId, { aggression: p.aggression, intent: p.intent });
    else if (e.type === "DELIVERY_RECORDED") { const plan = now.get(p.event.strikerId); if (plan) seen.set(p.event.strikerId, plan); }
  }
  return seen;
}

/**
 * The journal entries the page may read: not the computer side's bowling plans, nor the batting plans it has set since the
 * last ball, until the match is over.
 */
export function shownDirectiveEntries(s: T20Session, journal: DirectiveJournal, hidden: string | null): DirectiveJournal["entries"] {
  if (!isBallChoiceMatch(s) || hidden === null || s.core.phase === "COMPLETE") return journal.entries;
  const lastBall = s.events.filter((e) => e.type === "DELIVERY_RECORDED").at(-1)?.commandId;
  const bowled = lastBall === undefined ? 0 : s.receipts[lastBall]!.committedRevision;
  return journal.entries.filter((e) => e.teamId !== hidden || (e.matchRevision <= bowled && !(e.kind === "APPLIED" && e.plan === "BOWLING"))) as DirectiveJournal["entries"];
}

/**
 * The events and the failed command a diagnostic of an unfinished match may hold. It is a file the player can open, so what the page is not
 * sent is not in it either: the computer side's bowling plans, how hard each of its balls was bowled and who chose it, and
 * the batting plans it has set since the last ball. Each such event keeps its place, its hashes and the player's id.
 */
export function shownDiagnostic<C extends { actorId: string; kind: string } | null>(s: T20Session, hidden: string | null, command: C): { events: readonly unknown[]; command: C | { actorId: string; kind: string; withheld: true } } {
  const team = isBallChoiceMatch(s) && s.core.phase !== "COMPLETE" ? s.setup.teams.find((t) => t.teamId === hidden) : undefined;
  if (!team) return { events: s.events, command };
  const theirs = new Set(team.playerIds), lastBall = s.events.map((e) => e.type).lastIndexOf("DELIVERY_RECORDED");
  const events = s.events.map((e, n) => {
    const type = e.type as string, p = e.payload as unknown as { bowlerId: string; playerId: string };
    if (type === "BOWLING_PLAN_CHANGED" && theirs.has(p.bowlerId)) return { ...e, payload: { type, bowlerId: p.bowlerId, withheld: true } };
    if (type === "BATTING_PLAN_CHANGED" && n > lastBall && theirs.has(p.playerId)) return { ...e, payload: { type, playerId: p.playerId, withheld: true } };
    return type === "BALL_RECORDED" && theirs.has(p.bowlerId) ? { ...e, payload: { ...p, effort: null, chosenBy: null } } : e;
  });
  const plan = command && command.actorId === `AI:${team.teamId}` && (command.kind === "SET_BOWLING_PLAN" || command.kind === "SET_BATTING_PLAN");
  return { events, command: plan ? { actorId: command.actorId, kind: command.kind, withheld: true } : command };
}

/** Whether a past ball may not be explained yet: the explanation holds the computer side's effort and exact tiredness. */
export function explanationHeldBack(s: T20Session, sequence: number, hidden: string | null): boolean {
  if (!isBallChoiceMatch(s) || hidden === null || s.core.phase === "COMPLETE") return false;
  const ball = s.events.find((e) => e.sequence === sequence);
  const bowlerId = ball?.type === "DELIVERY_RECORDED" ? (ball.payload as unknown as { event: { bowlerId: string } }).event.bowlerId : null;
  return bowlerId !== null && s.setup.teams.find((t) => t.teamId === hidden)!.playerIds.includes(bowlerId);
}
export const EXPLANATION_HELD_BACK = "How hard the other side's bowlers bowl, and how tired they are, stays with their captain. You can look at this ball when the match is over.";
