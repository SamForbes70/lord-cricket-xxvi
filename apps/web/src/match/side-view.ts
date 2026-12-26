import { delegationForTeam, type BowlingPlan, type DelegationJournal, type DirectiveJournal, type T20Command } from "@lcxxvi/contracts";
import { BOWLERS_CHOICE } from "@lcxxvi/contracts/ball-record";
import { isT20BallChoiceModel, registeredModel, t20StaminaLabel, type DeliveryInspection, type T20Session } from "@lcxxvi/simulation";
import { hideInspectionRatings, type ShownInspection } from "./scouted-inspection.js";

/**
 * ADR 051: what the page of a calibrated-t20-05 match is sent about the side the computer captains. The worker settles that
 * side's plans straight after each ball, before the player has set theirs, so its next plans must not leave the worker, and
 * nor must its bowlers' exact stamina: everyone sees Fresh, Tiring or Nearly spent. The next ball needs no hiding: the engine
 * chooses it in the step that bowls it, so there is none to send. Every other match is sent exactly what it always was.
 */
export const isBallChoiceMatch = (s: Pick<T20Session, "setup">): boolean => isT20BallChoiceModel(registeredModel(s.setup.versions.model, s.setup.versions.modelHash));

/** What stands for each label where the page expects tiredness as a number: the middle of the label's range, never the figure itself. */
export const LABEL_FATIGUE_BP = Object.freeze({ FRESH: 1500, TIRING: 5000, NEARLY_SPENT: 8000 });
const labelled = (fatigueBp: number): number => LABEL_FATIGUE_BP[t20StaminaLabel(10000 - fatigueBp)];

/**
 * The side the computer captains. `told` is what the page last said (null: the player captains both). A match just reopened
 * has not said yet, so it is the side whose recorded commands were the computer's without being delegated by the player.
 */
export function computerSideOf(session: Pick<T20Session, "setup" | "commands">, delegation: DelegationJournal, told: string | null | undefined): string | null {
  if (told !== undefined) return told;
  return session.setup.teams.map((t) => t.teamId).find((id) => delegationForTeam(delegation, id).length === 0 && session.commands.some((c) => c.actorId === `AI:${id}`)) ?? null;
}

type BattingPlan = T20Session["core"]["battingPlans"][string];
type ShownPlans = Readonly<{ fatigueBp: Record<string, number>; bowlingPlan: BowlingPlan | null; battingPlans: Record<string, BattingPlan>; commands: Readonly<Record<string, readonly T20Command[]>> }>;
/** The plans, tiredness and captain's commands to build the page's view from. `hidden` is the computer's side, or null. */
export function shownPlans(s: T20Session, hidden: string | null): ShownPlans {
  const c = s.core, all = Object.fromEntries(s.setup.teams.map((t) => [t.teamId, s.commands]));
  const team = isBallChoiceMatch(s) && c.phase !== "COMPLETE" ? s.setup.teams.find((t) => t.teamId === hidden) : undefined;
  if (!team) return { fatigueBp: { ...c.fatigueBp }, bowlingPlan: structuredClone(c.bowlingPlan), battingPlans: structuredClone(c.battingPlans), commands: all };
  const fatigueBp = { ...c.fatigueBp };
  for (const id of team.playerIds) fatigueBp[id] = labelled(c.fatigueBp[id]!);
  const theirs = new Set(team.playerIds), bowls = c.bowlingPlan && theirs.has(c.bowlingPlan.bowlerId);
  const seen = plansAtLastBall(s);
  const battingPlans: Record<string, BattingPlan> = {};
  for (const [id, plan] of Object.entries(c.battingPlans)) {
    const shown = theirs.has(id) ? seen.get(id) : plan;
    if (shown) battingPlans[id] = structuredClone(shown);
  }
  const lastBall = s.commands.map((x) => x.kind).lastIndexOf("ADVANCE");
  return {
    fatigueBp, battingPlans,
    bowlingPlan: bowls ? { bowlerId: c.bowlingPlan!.bowlerId, line: "STUMPS", length: "GOOD", variationId: BOWLERS_CHOICE, effort: "NORMAL" } : structuredClone(c.bowlingPlan),
    commands: { ...all, [team.teamId]: s.commands.filter((x, n) => n < lastBall || (x.kind !== "SET_BATTING_PLAN" && x.kind !== "SET_BOWLING_PLAN")) },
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

/** The journal entries the page may list: not those that set the computer side's plans since the last ball. */
export function shownDirectiveEntries(s: T20Session, journal: DirectiveJournal, hidden: string | null): DirectiveJournal["entries"] {
  if (!isBallChoiceMatch(s) || hidden === null || s.core.phase === "COMPLETE") return journal.entries;
  const lastBall = s.events.filter((e) => e.type === "DELIVERY_RECORDED").at(-1)?.commandId;
  const bowled = lastBall === undefined ? 0 : s.receipts[lastBall]!.committedRevision;
  return journal.entries.filter((e) => e.teamId !== hidden || e.matchRevision <= bowled) as DirectiveJournal["entries"];
}

/** A past ball's explanation: without the exact tiredness of the computer side's bowler while the match is on. */
export function shownInspection(s: T20Session, inspection: DeliveryInspection, hidden: string | null): ShownInspection {
  if (!isBallChoiceMatch(s) || hidden === null || s.core.phase === "COMPLETE" || inspection.status !== "VERIFIED") return inspection;
  const theirs = s.setup.teams.find((t) => t.teamId === hidden)?.playerIds ?? [], id = inspection.factors.bowler.playerId;
  if (!theirs.includes(id)) return inspection;
  const shown = hideInspectionRatings(inspection, (playerId) => playerId === id);
  if (shown.status !== "VERIFIED") return shown;
  return { ...shown, factors: { ...shown.factors, bowler: { ...shown.factors.bowler, fatigueBp: labelled(inspection.factors.bowler.fatigueBp) } } };
}
