import type { BallKind, BallLength } from "@lcxxvi/contracts/ball-record";
import type { BallOrder, DuelView, SpellPlanName } from "./duel-view.js";
import { ballHelp, LENGTH_LABEL, shortBallName } from "./duel-words.js";
import { ballNameTo } from "@lcxxvi/contracts/ball-record";

/**
 * What the five buttons beside "Next delivery" do while the player's side bowls a calibrated-t20-05 match. As they stand:
 * leave it to the bowler (the default) or lean the spell one of four ways. After "Call a ball" they are the bowler's own
 * balls, never more than five; then what the ball chosen is and its lengths. A called ball is one ball: the
 * engine then goes back to what was set before. Nobody has to press any of it.
 */
export type CallStep = null | "BALL" | Readonly<{ kind: BallKind }>;
export type BallButton = Readonly<{
  id: string; label: string; help: string; pressed: boolean; disabled: boolean;
  does: Readonly<{ order: BallOrder }> | Readonly<{ step: CallStep }>;
}>;
export type BallPanel = Readonly<{ heading: string; note: string; buttons: readonly BallButton[]; step: CallStep; called: boolean }>;

type Labels = Readonly<Record<SpellPlanName, readonly [label: string, help: string]>>;
const PACE: Labels = {
  SWING: ["Swing it", "Bowls more swing. Best with a new ball."],
  YORKERS: ["Yorkers", "Aims at the toes more often. A miss is often a full toss."],
  SHORT: ["Short stuff", "Bowls short more often. Loses its surprise if it goes on."],
  CHANGE: ["Change of pace", "Bowls more slower balls and cutters. Best when the batter attacks."],
};
const SPIN: Labels = {
  SWING: ["Big turn", "Bowls the usual break more often. Best on a pitch that turns."],
  YORKERS: ["Full", "Pitches it up more often. Invites the drive."],
  SHORT: ["Quick and flat", "Bowls quicker or shorter more often. Harder to hit a long way."],
  CHANGE: ["Mix it up", "Bowls more of everything but the usual break."],
};
const PLANS = ["SWING", "YORKERS", "SHORT", "CHANGE"] as const;
const isPace = (style: string) => style === "FAST" || style === "MEDIUM";

/** Whether the bowler has any ball this plan leans to (packages/data/src/balls/choice.ts, `inPlan`). */
function hasPlan(plan: SpellPlanName, pace: boolean, calls: readonly Readonly<{ kind: BallKind; length: BallLength }>[]): boolean {
  return calls.some(({ kind, length }) =>
    plan === "SWING" ? (pace ? kind === "outswinger" || kind === "inswinger" : kind === "stock")
      : plan === "YORKERS" ? length === (pace ? "YORKER" : "FULL")
        : plan === "SHORT" ? length === "SHORT" || kind === "quicker-one"
          : pace ? kind === "slower-ball" || kind === "out-cutter" || kind === "in-cutter" : kind !== "stock");
}

export function ballPanel(duel: DuelView | null | undefined, step: CallStep, bowlerName: string, ready: boolean): BallPanel | null {
  const bowler = duel?.bowler, choice = duel?.choice;
  if (!duel || !bowler?.own || !choice) return null;
  const { style } = bowler, hand = duel.strikerHand, pace = isPace(style), { order } = choice;
  const name = (kind: BallKind) => ballNameTo(kind, style, hand), kinds = [...new Set(choice.calls.map((c) => c.kind))];
  const back = order.by === "CALLED" ? order.then : order;
  const call = (kind: BallKind, length: BallLength): BallOrder => ({ by: "CALLED", ball: { kind, length }, then: back });
  if (step === "BALL") {
    return {
      step, called: false, heading: "Call the next ball", note: "Pick one. It is for the next ball only.",
      buttons: kinds.slice(0, 5).map((kind) => {
        // Always a second press, even for a ball with one length: the first shows what the ball is.
        return { id: kind, label: shortBallName(kind, style, hand), help: `${name(kind)}. ${ballHelp(kind, style, hand)}`, pressed: false, disabled: !ready, does: { step: { kind } } };
      }),
    };
  }
  if (step !== null) {
    const lengths = (["YORKER", "FULL", "GOOD", "SHORT"] as const).filter((l) => choice.calls.some((c) => c.kind === step.kind && c.length === l));
    return {
      step, called: false, heading: `${name(step.kind)}: how long?`, note: ballHelp(step.kind, style, hand),
      buttons: [
        ...lengths.map((l): BallButton => ({ id: l, label: LENGTH_LABEL[l], help: `${name(step.kind)}, ${LENGTH_LABEL[l].toLowerCase()}, for the next ball only.`, pressed: false, disabled: !ready, does: { order: call(step.kind, l) } })),
        { id: "BACK", label: "Other balls", help: "Back to this bowler's balls.", pressed: false, disabled: false, does: { step: "BALL" } },
      ],
    };
  }
  const labels = pace ? PACE : SPIN, now = back.by === "SPELL_PLAN" ? back.plan : null;
  const called = order.by === "CALLED" ? order.ball : null;
  return {
    step, called: called !== null,
    heading: called ? `Next ball: ${name(called.kind)}${called.kind === "bouncer" ? "" : `, ${LENGTH_LABEL[called.length].toLowerCase()}`}` : `${bowlerName} chooses`,
    note: called ? `Then ${now ? labels[now][0].toLowerCase() : "the bowler chooses"} again.` : now ? labels[now][1] : "Leave it to the bowler, or lean the spell one way.",
    buttons: [
      { id: "BOWLER", label: "Leave it to the bowler", help: "The bowler picks every ball.", pressed: now === null, disabled: !ready, does: { order: { by: "BOWLER" } } },
      ...PLANS.map((plan): BallButton => {
        const has = hasPlan(plan, pace, choice.calls);
        return { id: plan, label: labels[plan][0], help: has ? labels[plan][1] : "This bowler has no ball for it.", pressed: now === plan, disabled: !ready || !has, does: { order: { by: "SPELL_PLAN", plan } } };
      }),
    ],
  };
}

/** What a press does: a new order to send, a further step, or nothing for a button that is off or already on. */
export function pressBall(panel: BallPanel, index: number): Readonly<{ order?: BallOrder; step: CallStep }> | null {
  const b = panel.buttons[index];
  if (!b || b.disabled) return null;
  if ("step" in b.does) return { step: b.does.step };
  // With a ball called, the plan it returns to is shown as on; pressing it takes the call back.
  return b.pressed && !panel.called ? null : { order: b.does.order, step: null };
}
