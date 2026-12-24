import type { Action, View } from "./protocol.js";

/**
 * The five plan buttons beside "Next delivery". While the player's side bats they are the five aggression levels the
 * engine has always had, for the batter on strike. While it bowls they are the tactical assistant's five existing
 * bowling plans. Each sends a plan command the game already had; nothing here is
 * a new rule or a new number. An aggression button is a plain plan: it ends a highlights order to rotate or protect.
 */
export type PlanChoice = { label: string; pressed: boolean; recommended: boolean; title?: string; action: Action | null };
export type PlanChoices = { side: "BATTING" | "BOWLING"; heading: string; note: string; choices: PlanChoice[] };

const AGGRESSION = ["Defend", "Cautious", "Balanced", "Positive", "Attack"] as const;
const INTENT_NOTE = { NORMAL: "", ROTATE: "Rotating the strike.", PROTECT: "Protecting the wicket." } as const;
const BOWLING = [
  ["BOWL_CONSERVE_SPELL", "Conserve"],
  ["BOWL_DISCIPLINED_CHANNEL", "Channel"],
  ["BOWL_ATTACK_STUMPS", "Stumps"],
  ["BOWL_YORKER_CLOSE", "Yorkers"],
  ["BOWL_SHORT_TEST", "Short"],
] as const;

export function planChoices(view: View, own: { batting: boolean; bowling: boolean }): PlanChoices | null {
  const innings = view.innings[view.activeIndex]?.innings;
  if (!innings || view.phase === "COMPLETE") return null;
  const ready = view.phase === "READY";
  // With no computer captain the player runs both sides: the buttons follow the batter, and Tactics sets the bowling.
  if (own.batting) {
    const striker = (innings.strikerEnd === "NORTH" ? innings.northBatterId : innings.southBatterId) ?? null;
    const plan = striker ? view.battingPlans[striker] : undefined;
    const level = plan?.aggression ?? 2;
    const intent = plan?.intent ?? "NORMAL";
    const advice = view.recommendation?.aggression;
    const advised = advice && advice.playerId === striker ? advice.level : null;
    return {
      side: "BATTING",
      heading: striker ? `Aggression: ${view.names[striker] ?? striker}` : "Aggression",
      note: [INTENT_NOTE[intent], advised === null ? "" : `Suggested: ${AGGRESSION[advised] ?? advised}.`].filter(Boolean).join(" "),
      choices: AGGRESSION.map((label, aggression) => ({
        label,
        pressed: striker !== null && level === aggression && intent === "NORMAL",
        recommended: advised === aggression,
        action: ready && striker ? { kind: "SET_BATTING_PLAN", payload: { playerId: striker, aggression, intent: "NORMAL" } } : null,
      })),
    };
  }
  if (!own.bowling) return null;
  const bowlerId = view.bowlingPlan?.bowlerId ?? null;
  const presets = view.tacticalAssistant?.presets ?? [];
  const suits = BOWLING.filter(([id]) => presets.find((p) => p.presetId === id)?.contextualMatch).map(([, label]) => label);
  return {
    side: "BOWLING",
    heading: bowlerId ? `Bowling plan: ${view.names[bowlerId] ?? bowlerId}` : "Bowling plan",
    note: ready && suits.length > 0 ? `Suits this stage: ${suits.join(", ")}.` : "",
    choices: BOWLING.map(([presetId, label]) => {
      const preset = presets.find((p) => p.presetId === presetId);
      const patch = preset?.bowlingPatch;
      return {
        label,
        pressed: preset?.activeNow ?? false,
        recommended: preset?.contextualMatch ?? false,
        ...(preset ? { title: `${preset.label}. ${preset.tradeOff}` } : {}),
        action: ready && patch && bowlerId
          ? { kind: "SET_BOWLING_PLAN", payload: { bowlerId, line: patch.line, length: patch.length, effort: patch.effort, variationId: patch.variationId } }
          : null,
      };
    }),
  };
}

/** The players who can be chosen, in their own order (the recommended one first where only a few fit), and the rest. */
export function eligibleFirst<T extends { reason: string; recommended?: boolean }>(candidates: readonly T[], recommendedFirst = false): { eligible: T[]; others: T[] } {
  const eligible = candidates.filter((c) => !c.reason);
  if (recommendedFirst) eligible.sort((a, b) => Number(b.recommended ?? false) - Number(a.recommended ?? false));
  return { eligible, others: candidates.filter((c) => c.reason) };
}
