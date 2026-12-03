/**
 * P1 item 2: words for the "Why did that happen?" delivery inspector (docs/design/DELIVERY_INSPECTOR.md).
 * Presentation only: every number shown comes from the worker's DeliveryInspection, which the engine's own recorded trace
 * verifies. Australian spelling; no en or em dashes.
 */
import type { DeliveryInspection, DrawKey, InspectorOutcomeId, InspectorStage } from "@lcxxvi/simulation";
import { SECTOR_NAMES } from "@lcxxvi/projections";

export type VerifiedInspection = Extract<DeliveryInspection, { status: "VERIFIED" }>;

export const OUTCOME_LABELS: Readonly<Record<InspectorOutcomeId, string>> = {
  DOT: "Dot ball",
  ONE: "1 run",
  TWO: "2 runs",
  THREE: "3 runs",
  FOUR: "Four",
  SIX: "Six",
  WIDE_OR_NO_BALL: "Wide or no-ball",
  WICKET: "Wicket",
};

export const STAGE_LABELS: Readonly<Record<DrawKey, string>> = {
  EXECUTED_LENGTH: "Where the ball landed",
  LEGALITY: "Legal ball, wide or no-ball",
  CONTACT: "The batter's contact",
  IMMEDIATE_DISMISSAL: "Bowled or lbw",
  SECTOR: "Where the shot went",
  FIELD_CHANCE: "Catching chance",
  FIELD_CONVERSION: "Catch taken or dropped",
  RUNS: "Runs from the ball",
  STUMPING: "Stumping",
  RUN_OUT: "Run out",
  RUN_OUT_END: "End of the run out",
};

const PLAIN: Readonly<Record<string, string>> = {
  YORKER: "Yorker", FULL: "Full", GOOD: "Good length", SHORT: "Short", FULL_TOSS: "Full toss",
  LEGAL: "Legal ball", WIDE: "Wide", NO_BALL: "No-ball",
  MISS: "Beaten, no contact", PAD: "Hit on the pad", GROUND: "Along the ground", AERIAL: "In the air", EDGE: "Edged",
  HIT_WICKET: "Hit wicket",
  BOWLED: "Bowled", LBW: "Lbw",
  CHANCE: "A catching chance", NO_CHANCE: "No chance", CATCH: "Caught", DROP: "Dropped",
  STUMPED: "Stumped", RUN_OUT: "Run out", SAFE: "Made their ground", NORTH: "North end", SOUTH: "South end",
};

/** The label of one category of one stage. Run counts read differently after a wide or a miss. */
export function categoryLabel(stage: InspectorStage, id: string, stages: readonly InspectorStage[]): string {
  if (stage.key === "SECTOR") {
    const name = SECTOR_NAMES[Number(id.split("_")[1])];
    return name ? `Towards ${name}` : id;
  }
  if (stage.key === "IMMEDIATE_DISMISSAL" && id === "NONE") return "Not out";
  if (stage.key === "STUMPING" && id === "NONE") return "Not stumped";
  if (stage.key === "RUNS") {
    const wide = stages.find((s) => s.key === "LEGALITY")?.selectedId === "WIDE";
    const contact = stages.find((s) => s.key === "CONTACT")?.selectedId;
    const n = Number(id);
    if (wide) return n === 5 ? "Wide that runs away for four (5 wides)" : n === 1 ? "The wide only (1)" : `Wide and ${n - 1} run (${n} wides)`;
    if (contact === "MISS" || contact === "PAD") {
      const kind = contact === "MISS" ? "bye" : "leg bye";
      return n === 0 ? `No ${kind}s` : n === 4 ? `Four ${kind}s` : `${n} ${kind}`;
    }
    return n === 0 ? "No run" : n === 4 ? "Four" : n === 6 ? "Six" : n === 1 ? "1 run" : `${n} runs`;
  }
  return PLAIN[id] ?? id;
}

/** A chance as a percentage, faithful to the stored value: a tiny but possible chance is never shown as 0%. */
export function percent(probability: number): string {
  if (probability <= 0) return "0%";
  if (probability < 0.001) return "under 0.1%";
  if (probability > 0.999 && probability < 1) return "over 99.9%";
  return `${(probability * 100).toFixed(1)}%`;
}

export const PHASE_LABELS: Readonly<Record<string, string>> = {
  T20_EARLY: "Powerplay, overs 1 to 6",
  T20_MIDDLE: "Middle overs, 7 to 15",
  T20_LATE: "Death overs, 16 to 20",
  ODI_EARLY: "Opening overs, 1 to 10",
  ODI_MIDDLE: "Middle overs, 11 to 40",
  ODI_LATE: "Closing overs, 41 to 50",
  RED_BALL: "Red-ball match",
};

const STYLE: Readonly<Record<string, string>> = {
  FAST: "Fast", MEDIUM: "Medium pace", OFF_SPIN: "Off spin", LEG_SPIN: "Leg spin", SLOW_LEFT_ARM: "Slow left-arm",
  LEFT_ARM_WRIST: "Left-arm wrist spin",
};
export const styleLabel = (style: string) => STYLE[style] ?? style.toLowerCase().replace(/_/g, " ");
export const LINE_LABELS: Readonly<Record<string, string>> = { OFF: "Outside off", STUMPS: "At the stumps", LEG: "Down leg" };
export const EFFORT_LABELS: Readonly<Record<string, string>> = { NORMAL: "Normal", MAXIMUM: "Flat out", CONSERVE: "Conserving energy" };
export const INTENT_LABELS: Readonly<Record<string, string>> = { NORMAL: "Normal", ROTATE: "Rotate the strike", PROTECT: "Protect the wicket" };
export const AGGRESSION_LABELS: readonly string[] = ["Defend", "Careful", "Balanced", "Attacking", "All-out attack"];
export const lengthLabel = (id: string) => PLAIN[id] ?? id;
export const basisPoints = (bp: number) => `${(bp / 100).toFixed(1)}%`;

export function modelLabel(modelId: string): string {
  if (modelId === "synthetic-alpha-01") return "Synthetic alpha model (synthetic-alpha-01)";
  if (modelId.startsWith("calibrated-t20-")) return `Calibrated T20 model (${modelId})`;
  if (modelId.startsWith("calibrated-odi-")) return `Calibrated one-day model (${modelId})`;
  return modelId;
}

/** One sentence that says what happened at each stage, in order, for the dialog's summary and its screen-reader text. */
export function pathSentence(inspection: VerifiedInspection): string {
  return inspection.stages
    .map((stage) => {
      const chance = stage.categories.find((c) => c.id === stage.selectedId)?.probability ?? 0;
      return `${STAGE_LABELS[stage.key]}: ${categoryLabel(stage, stage.selectedId, inspection.stages)} (${percent(chance)} chance)`;
    })
    .join(". ") + ".";
}

/** Inputs the engine does not have, said plainly so the player does not look for them. */
export const NOT_MODELLED: readonly string[] = [
  "Batter or bowler form: the match engine has no form input. Ratings are the ones this match's set-up recorded.",
  "Weather: no input to a ball in this match type.",
];
