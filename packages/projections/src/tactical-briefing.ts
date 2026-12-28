import {
  InMatchTacticalAssistantViewSchema,
  PreMatchBriefingSchema,
  TACTICAL_BRIEFING_VERSION,
  type BattingPlan,
  type BattingStintReview,
  type BowlingPlan,
  type BowlingSpellReview,
  type BowlingStyle,
  type DeliveryRecorded,
  type FieldSlot,
  type Format,
  type InningsLedger,
  type InMatchTacticalAssistantView,
  type PitchTendency,
  type PlayerConditionBand,
  type PreMatchBriefing,
  type PreMatchPlayerAvailability,
  type PreMatchTeamReadiness,
  type OpponentObservationSummary,
  type TacticalControlTradeOff,
  type TacticalPresetOption,
  type T20BallRecord,
  type T20TeamSelection,
  compareCodePoints,
  isCalledBall,
  standingOrderOf,
  T20_BALL_EVENT_TYPE,
} from "@lcxxvi/contracts";
import { ballOrderFollower, isBallChoiceRecord, standingOrderWords, type BowlingStyles } from "./ball-orders.js";
import { planWord } from "./display-words.js";

const INSIDE_CIRCLE_SLOT_IDS = new Set([
  "slip-1",
  "slip-2",
  "point",
  "cover",
  "mid-off",
  "mid-on",
  "midwicket",
]);

const CLOSE_CATCHER_SLOT_IDS = new Set(["slip-1", "slip-2"]);

export type PublicSquadPlayerInput = {
  readonly playerId: string;
  readonly name: string;
  readonly role: "BATTER" | "BOWLER" | "ALLROUNDER" | "KEEPER";
  readonly batHand: "R" | "L";
  readonly bowlingStyle: BowlingStyle | null;
};

export type PreMatchTeamInput = {
  readonly teamId: string;
  readonly teamName: string;
  readonly players: readonly PublicSquadPlayerInput[];
};

export type PreMatchConditionInput = {
  readonly fatigueBp: number;
  readonly readinessDelta: number;
};

export type BuildPreMatchBriefingInput = {
  readonly format: Format;
  readonly ground: {
    readonly groundId: string;
    readonly name: string;
    readonly pitchPrior: {
      readonly seamBp: number;
      readonly turnBp: number;
    };
  };
  readonly teams: readonly [PreMatchTeamInput, PreMatchTeamInput];
  readonly selections?: readonly [T20TeamSelection, T20TeamSelection] | null;
  readonly conditionsByPlayerId?: Readonly<Record<string, PreMatchConditionInput>>;
};

function isPaceStyle(style: BowlingStyle | null): boolean {
  return style === "FAST" || style === "MEDIUM";
}

function isSpinStyle(style: BowlingStyle | null): boolean {
  return style !== null && !isPaceStyle(style);
}

export function classifyPitchTendency(seamBp: number, turnBp: number): PitchTendency {
  if (seamBp >= 5600 && turnBp >= 5600) return "LIVE_BOTH";
  if (seamBp >= 5600 && seamBp >= turnBp + 300) return "SEAM_FRIENDLY";
  if (turnBp >= 5600 && turnBp >= seamBp + 300) return "SPIN_FRIENDLY";
  if (seamBp <= 4500 && turnBp <= 4500) return "FLAT";
  return "BALANCED";
}

export function classifyConditionBand(
  fatigueBp: number,
  readinessDelta: number,
): PlayerConditionBand {
  if (fatigueBp >= 5500) return "TIRED";
  if (fatigueBp >= 2500) return "WORKED";
  if (fatigueBp === 0 && readinessDelta >= 0) return "FRESH";
  return "READY";
}

/** The pitch in a few words. The numbers behind them are shown separately, for a reader who asks for them. */
export const PITCH_HEADLINE: Record<PitchTendency, string> = {
  LIVE_BOTH: "A bowler's pitch",
  SEAM_FRIENDLY: "A seamer's pitch",
  SPIN_FRIENDLY: "A spinner's pitch",
  FLAT: "A batting pitch",
  BALANCED: "An even pitch",
};

const PITCH_SUMMARY: Record<PitchTendency, string> = {
  SEAM_FRIENDLY: "The quicks get more movement than usual; spin starts closer to normal.",
  SPIN_FRIENDLY: "The spinners get more turn than usual, and a little more again as the pitch wears.",
  LIVE_BOTH: "There is more than usual in it for pace and spin alike.",
  FLAT: "A good one to bat on, with less than usual in it for pace or spin.",
  BALANCED: "Fair to both sides, with no strong help for pace or spin.",
};

/** How tired a player is, in words, from the same bands as the squad list (classifyConditionBand). */
export function tirednessWords(fatigueBp: number): string {
  if (fatigueBp >= 5500) return "tired";
  if (fatigueBp >= 2500) return "tiring";
  return fatigueBp === 0 ? "fresh" : "barely tired";
}

const LENGTH_PLAN = { YORKER: "yorkers", FULL: "a full length", GOOD: "a good length", SHORT: "short balls" } as const;
const LENGTH_MEANT = { YORKER: "yorkers", FULL: "full", GOOD: "a good length", SHORT: "short" } as const;
/** ADR 051: "The bowler chose each ball, leaning towards swing", or that most were called. */
const orderSentence = (order: string, style: string | null | undefined): string =>
  (standingOrderWords(order, style) ?? "most balls were called for them").replace(/^their own choice/, "The bowler chose each ball").replace(/^most/, "Most");
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "4 overs", "1 over", "3.2 overs". */
const oversWords = (balls: number) => balls === 6 ? "1 over" : `${balls % 6 === 0 ? balls / 6 : formatOvers(balls)} overs`;

function formatRulesSummaryFor(format: Format): string {
  if (format === "T20") {
    return "20 overs a side, and no more than 4 for any bowler. Only 2 fielders may be outside the circle in the powerplay (overs 1 to 6), and 5 after that.";
  }
  if (format === "ODI") {
    return "50 overs a side, and no more than 10 for any bowler. Fielders allowed outside the circle: 2 in overs 1 to 10, 4 in overs 11 to 40, and 5 in overs 41 to 50.";
  }
  return "Five days, with up to 90 overs a day. Bowlers may bowl as many overs as they like, and there is no fielding circle. A new ball is due after 80 overs, and a side 200 or more behind can be made to follow on.";
}

function buildTeamReadiness(
  team: PreMatchTeamInput,
  selection: T20TeamSelection | null,
  conditionsByPlayerId: Readonly<Record<string, PreMatchConditionInput>>,
): PreMatchTeamReadiness {
  const selectedIds = new Set(
    selection?.teamId === team.teamId ? selection.playerIds : team.players.slice(0, 11).map((p) => p.playerId),
  );
  const players: PreMatchPlayerAvailability[] = team.players.map((p) => {
    const cond = conditionsByPlayerId[p.playerId] ?? { fatigueBp: 0, readinessDelta: 0 };
    const fatigueBp = Math.max(0, Math.min(10000, Math.round(cond.fatigueBp)));
    const readinessDelta = Math.max(-20, Math.min(20, Math.round(cond.readinessDelta)));
    return {
      playerId: p.playerId,
      name: p.name,
      role: p.role,
      batHand: p.batHand,
      bowlingStyle: p.bowlingStyle,
      canBowl: p.bowlingStyle !== null,
      selectedInXI: selectedIds.has(p.playerId),
      fatigueBp,
      readinessDelta,
      conditionBand: classifyConditionBand(fatigueBp, readinessDelta),
    };
  });
  const xi = players.filter((p) => p.selectedInXI);
  const selectedKeepers = xi.filter((p) => p.role === "KEEPER").length;
  const selectedPaceOptions = xi.filter((p) => isPaceStyle(p.bowlingStyle)).length;
  const selectedSpinOptions = xi.filter((p) => isSpinStyle(p.bowlingStyle)).length;
  const selectedBowlingOptions = selectedPaceOptions + selectedSpinOptions;
  const selectedLeftHandBatters = xi.filter((p) => p.batHand === "L").length;
  const freshInXI = xi.filter((p) => p.conditionBand === "FRESH" || p.conditionBand === "READY").length;
  const tiredInXI = xi.filter((p) => p.conditionBand === "TIRED").length;

  const notes: string[] = [
    `${xi.length} of 11 picked, with ${count(selectedKeepers, "keeper")} and ${count(selectedBowlingOptions, "bowler")}: ${selectedPaceOptions} pace, ${selectedSpinOptions} spin.`,
  ];
  if (selectedKeepers < 1) {
    notes.push("Pick a wicketkeeper before you start.");
  }
  if (selectedBowlingOptions < 5) {
    notes.push("Fewer than 5 bowlers picked: a limited-overs side needs at least 5 to get through its overs.");
  } else if (tiredInXI > 0) {
    notes.push(`${tiredInXI} of the players picked ${tiredInXI === 1 ? "is" : "are"} tired, which costs movement and accuracy with the ball.`);
  } else {
    notes.push(`${freshInXI} of the ${xi.length} picked ${freshInXI === 1 ? "is" : "are"} fresh or ready.`);
  }

  return {
    teamId: team.teamId,
    teamName: team.teamName,
    squadSize: players.length,
    selectedCount: xi.length,
    selectedKeepers,
    selectedBowlingOptions,
    selectedPaceOptions,
    selectedSpinOptions,
    selectedLeftHandBatters,
    freshInXI,
    tiredInXI,
    balanceSummary: notes.join(" "),
    players,
  };
}

function buildOpponentObservation(
  opponent: PreMatchTeamInput,
  selection: T20TeamSelection | null,
): OpponentObservationSummary {
  const selectedSet =
    selection && selection.teamId === opponent.teamId
      ? new Set(selection.playerIds)
      : null;
  const pool =
    selectedSet && selectedSet.size === 11
      ? opponent.players.filter((p) => selectedSet.has(p.playerId))
      : opponent.players;
  const poolLabel = selectedSet && selectedSet.size === 11 ? "SELECTED_XI" : "AVAILABLE_SQUAD";
  const leftHandBatters = pool.filter((p) => p.batHand === "L").length;
  const rightHandBatters = pool.filter((p) => p.batHand === "R").length;
  const keepers = pool.filter((p) => p.role === "KEEPER").length;
  const paceOptions = pool.filter((p) => isPaceStyle(p.bowlingStyle)).length;
  const spinOptions = pool.filter((p) => isSpinStyle(p.bowlingStyle)).length;
  const styleSet = new Set<BowlingStyle>();
  for (const p of pool) {
    if (p.bowlingStyle) styleSet.add(p.bowlingStyle);
  }
  const bowlingStyles = [...styleSet];
  const observations: string[] = [
    `${poolLabel === "SELECTED_XI" ? "Their XI has" : "Their squad has"} ${count(rightHandBatters, "right-hander")} and ${count(leftHandBatters, "left-hander")}.`,
    `To bowl: ${paceOptions} pace and ${spinOptions} spin (${bowlingStyles.length > 0 ? bowlingStyles.map((style) => planWord(style)).join(", ") : "none"}).`,
  ];
  if (leftHandBatters > 0 && rightHandBatters > 0) {
    observations.push(
      "Left- and right-handers together: the off side and leg side swap every time the strike changes, so keep no more than 5 fielders on either side and the field stays legal.",
    );
  }
  if (spinOptions >= 3) {
    observations.push(
      "Plenty of spin: working singles, and having good players of spin in, will count for more if the pitch turns.",
    );
  } else if (paceOptions >= 4) {
    observations.push(
      "Plenty of pace: watch for movement with the new ball, then yorkers and short balls.",
    );
  }

  return {
    opponentTeamId: opponent.teamId,
    opponentTeamName: opponent.teamName,
    poolLabel,
    leftHandBatters,
    rightHandBatters,
    keepers,
    paceOptions,
    spinOptions,
    bowlingStyles,
    observations,
  };
}

/** Pure public-data pre-match briefing. Never reads hidden ratings, youth ceilings, or match seeds. */
export function buildPreMatchBriefing(
  input: BuildPreMatchBriefingInput,
): PreMatchBriefing {
  const conditions = input.conditionsByPlayerId ?? {};
  const sel0 = input.selections?.[0] ?? null;
  const sel1 = input.selections?.[1] ?? null;
  const tendency = classifyPitchTendency(
    input.ground.pitchPrior.seamBp,
    input.ground.pitchPrior.turnBp,
  );
  const result: PreMatchBriefing = {
    version: TACTICAL_BRIEFING_VERSION,
    format: input.format,
    ground: {
      groundId: input.ground.groundId,
      groundName: input.ground.name,
      seamBp: input.ground.pitchPrior.seamBp,
      turnBp: input.ground.pitchPrior.turnBp,
      pitchTendency: tendency,
      pitchSummary: PITCH_SUMMARY[tendency],
      formatRulesSummary: formatRulesSummaryFor(input.format),
      modelLimitsDisclosure:
        "A damp pitch, uneven bounce or a slow outfield make no difference in this game yet, and there are no hidden bonuses.",
    },
    teams: [
      buildTeamReadiness(input.teams[0], sel0, conditions),
      buildTeamReadiness(input.teams[1], sel1, conditions),
    ],
    opponentObservations: [
      buildOpponentObservation(input.teams[1], sel1),
      buildOpponentObservation(input.teams[0], sel0),
    ],
  };
  return PreMatchBriefingSchema.parse(result);
}

export const projectPreMatchBriefing = buildPreMatchBriefing;

export type MatchEventLike = {
  readonly sequence: number;
  readonly type: string;
  readonly payload: unknown;
};

export type ProjectTacticalAssistantInput = {
  readonly format: Format;
  /** Legal balls the innings has, when a moment took overs from it (ADR 052). Left out: 120 or 300. */
  readonly ballLimit?: number;
  readonly phase: string;
  readonly innings: readonly InningsLedger[];
  readonly activeIndex: number;
  readonly events: readonly MatchEventLike[];
  readonly names: Readonly<Record<string, string>>;
  readonly hands: Readonly<Record<string, "L" | "R">>;
  readonly pitch: {
    readonly seamBp: number;
    readonly turnBp: number;
    readonly wearPoints: number;
  };
  readonly fatigueBpByPlayerId: Readonly<Record<string, number>>;
  readonly activeBattingPlans: Readonly<
    Record<string, Pick<BattingPlan, "aggression" | "intent">>
  >;
  readonly activeBowlingPlan: BowlingPlan | null;
  readonly activeFieldSlots: readonly FieldSlot[];
  readonly outfieldIds: readonly string[];
  readonly bowlerVariationsByPlayerId: Readonly<Record<string, readonly string[]>>;
  readonly redBallDay?: number;
  /** ADR 051: set where the bowlers choose the ball. */
  readonly ballChoice?: BallChoiceFacts;
};
export type BallChoiceFacts = Readonly<{
  bowlingStyles: BowlingStyles;
  /** Bowlers whose line, effort and orders the page may not be told, so no text may state them. */
  plansHeldBack: readonly string[];
}>;
/** What a spell review gives as the plan of a bowler whose captain keeps it to themselves. */
export const PLAN_HELD_BACK = "plan-not-shown" as const;

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function countFieldBreakdown(slots: readonly FieldSlot[]) {
  let ring = 0;
  let boundary = 0;
  let closeCatchers = 0;
  for (const s of slots) {
    if (INSIDE_CIRCLE_SLOT_IDS.has(s.slotId)) ring += 1;
    else boundary += 1;
    if (CLOSE_CATCHER_SLOT_IDS.has(s.slotId)) closeCatchers += 1;
  }
  return { ring, boundary, closeCatchers };
}

function selectLegalPresetSlotIds(
  format: Format,
  legalBalls: number,
  preset: "SLIP_ATTACK" | "BALANCED_RING" | "BOUNDARY_PROTECT",
): readonly string[] {
  // Every returned 9-slot list uses 4 or 5 off-side slots and 5 or 4 leg-side slots
  // with <= 2 behind-square on both sides, so it stays legal for both RHB and LHB.
  const powerplay =
    (format === "T20" && legalBalls < 36) || (format === "ODI" && legalBalls < 60);

  if (preset === "SLIP_ATTACK") {
    return [
      "slip-1",
      "slip-2",
      "point",
      "cover",
      "mid-off",
      "mid-on",
      "midwicket",
      "deep-square-leg",
      "fine-leg",
    ];
  }
  if (powerplay) {
    return [
      "slip-1",
      "slip-2",
      "point",
      "cover",
      "mid-off",
      "mid-on",
      "midwicket",
      "deep-square-leg",
      "long-on",
    ];
  }
  if (preset === "BALANCED_RING") {
    return [
      "slip-1",
      "point",
      "cover",
      "mid-off",
      "deep-cover",
      "mid-on",
      "midwicket",
      "deep-square-leg",
      "long-on",
    ];
  }
  if (format === "ODI" && legalBalls >= 240) {
    return [
      "point",
      "cover",
      "deep-cover",
      "long-off",
      "mid-on",
      "midwicket",
      "deep-square-leg",
      "fine-leg",
      "long-on",
    ];
  }
  return [
    "point",
    "cover",
    "mid-off",
    "deep-cover",
    "mid-on",
    "midwicket",
    "deep-square-leg",
    "fine-leg",
    "long-on",
  ];
}

function assignPresetField(
  outfieldIds: readonly string[],
  slotIds: readonly string[],
): FieldSlot[] {
  const sorted = [...outfieldIds].sort();
  return sorted.map((playerId, idx) => ({
    slotId: slotIds[idx]!,
    playerId,
  }));
}

function sameFieldSlots(
  a: readonly FieldSlot[],
  b: readonly FieldSlot[],
): boolean {
  if (a.length !== b.length) return false;
  const sig = (list: readonly FieldSlot[]) =>
    [...list]
      .sort((x, y) => compareCodePoints(x.playerId, y.playerId))
      .map((s) => `${s.playerId}:${s.slotId}`)
      .join("|");
  return sig(a) === sig(b);
}

/**
 * ADR 051: the same five bowling plans where the bowler chooses the ball. The line and effort are as before; in place of a
 * length for every ball, the plan leans the spell one way or leaves the choice to the bowler.
 */
const BALL_CHOICE_PRESETS: Readonly<Record<string, Readonly<{ order: string; label?: string; tradeOff: string }>>> = {
  BOWL_DISCIPLINED_CHANNEL: { order: "bowlers-choice", tradeOff: "Fewer balls at the stumps, so less chance of bowled or LBW (off stump, bowler's choice, normal effort)." },
  BOWL_ATTACK_STUMPS: { order: "plan-swing", label: "Move it at the stumps", tradeOff: "Seen often, the same movement is easier to read (stumps, more swing or turn, normal effort)." },
  BOWL_CONSERVE_SPELL: { order: "bowlers-choice", tradeOff: "Gives up the extra effort (off stump, bowler's choice, conserve effort)." },
  BOWL_YORKER_CLOSE: { order: "plan-yorkers", tradeOff: "A missed yorker becomes a full toss, and maximum effort means more wides, more no-balls and a tired bowler." },
  BOWL_SHORT_TEST: { order: "plan-short", tradeOff: "Shots in the air can clear the rope, and maximum effort means more extras and a tired bowler." },
};
function ballChoicePreset(preset: TacticalPresetOption, now: BowlingPlan): TacticalPresetOption {
  const { order, ...words } = BALL_CHOICE_PRESETS[preset.presetId]!, patch = { ...preset.bowlingPatch!, length: "GOOD" as const, variationId: order };
  return { ...preset, ...words, bowlingPatch: patch, activeNow: now.line === patch.line && now.effort === patch.effort && standingOrderOf(now.variationId)?.order === order };
}

function buildControlGuide(
  strikerPlan: { aggression: number; intent: "NORMAL" | "ROTATE" | "PROTECT" } | null,
  bowlingPlan: BowlingPlan | null,
  fieldSlots: readonly FieldSlot[],
  ballChoice: BallChoiceFacts | undefined,
): TacticalControlTradeOff[] {
  const fieldCounts = countFieldBreakdown(fieldSlots);
  const heldBack = bowlingPlan !== null && ballChoice?.plansHeldBack.includes(bowlingPlan.bowlerId) === true;
  const bowling = (word: (plan: BowlingPlan) => string) => (bowlingPlan === null ? "No bowler picked yet" : heldBack ? "Their captain keeps this quiet" : word(bowlingPlan));
  const called = bowlingPlan !== null && isCalledBall(bowlingPlan.variationId);
  return [
    {
      controlId: "BATTING_AGGRESSION",
      side: "BATTING",
      label: "Aggression (0 to 4)",
      currentSetting: strikerPlan ? `${strikerPlan.aggression} of 4` : "No batter on strike yet",
      upside:
        "Turn it up for more scoring shots and boundaries, in a chase or late in the innings.",
      tradeOff:
        "More balls go in the air, take the edge or beat the bat. Turn it down to defend, and the runs come slower.",
    },
    {
      controlId: "BATTING_INTENT",
      side: "BATTING",
      label: "Batting intent",
      currentSetting: strikerPlan ? planWord(strikerPlan.intent, true) : "No batter on strike yet",
      upside:
        "Rotate looks for singles to keep the strike moving. Protect turns down the risky ones, to shield a partner or see off a spell.",
      tradeOff:
        "Rotate risks run-outs against sharp fielders in the ring. Protect passes up singles, and the scoring can stall.",
    },
    {
      controlId: "BOWLING_LINE",
      side: "BOWLING",
      label: "Bowling line",
      currentSetting: bowling((plan) => planWord(plan.line, true)),
      upside:
        "At the stumps, bowled and LBW come into play. On off stump, the shots go towards the off-side catchers and the ring.",
      tradeOff:
        "On leg stump there are no LBWs, and more wides.",
    },
    ballChoice ? {
      controlId: "BOWLING_LENGTH",
      side: "BOWLING",
      label: "Length",
      currentSetting: bowling((plan) => (called ? `${planWord(plan.length, true)}, next ball only` : "The bowler chooses")),
      upside:
        "The bowler picks the length to suit the batter, the pitch and the overs left. Call a ball and you pick it, for that ball.",
      tradeOff:
        "It takes control and fresh legs. A yorker or full ball that misses becomes a full toss, and full tosses go for runs.",
    } : {
      controlId: "BOWLING_LENGTH",
      side: "BOWLING",
      label: "Bowling length",
      currentSetting: bowlingPlan ? planWord(bowlingPlan.length, true) : "No bowler picked yet",
      upside:
        "A good length is the safest. Yorkers bring more misses and fewer lofted shots; short balls bring more edges and shots in the air.",
      tradeOff:
        "It takes control and fresh legs. A yorker or full ball that misses becomes a full toss, and full tosses go for runs.",
    },
    {
      controlId: "BOWLING_EFFORT",
      side: "BOWLING",
      label: "Bowling effort",
      currentSetting: bowling((plan) => planWord(plan.effort, true)),
      upside:
        "Conserve means fewer wides and no-balls and a longer spell. Maximum is for short bursts.",
      tradeOff:
        "Maximum brings more wides and no-balls and tires the bowler faster, which costs movement and accuracy later in the spell.",
    },
    ballChoice ? {
      controlId: "BOWLING_VARIATION",
      side: "BOWLING",
      label: "Choice of ball",
      currentSetting: bowling((plan) => {
        const words = standingOrderWords(plan.variationId, ballChoice.bowlingStyles[plan.bowlerId]) ?? "called by you, next ball only";
        return words.charAt(0).toUpperCase() + words.slice(1);
      }),
      upside:
        "Bowlers know their own balls and pick one each time. Lean a spell one way, or call the next ball yourself.",
      tradeOff:
        "A leaning makes the bowler easier to guess, and a batter who has seen a ball often reads it better.",
    } : {
      controlId: "BOWLING_VARIATION",
      side: "BOWLING",
      label: "Variation",
      currentSetting: bowlingPlan ? planWord(bowlingPlan.variationId, true) : "No bowler picked yet",
      upside:
        "The stock ball is the one the bowler controls as usual. Another delivery changes the pace or the turn once batters are set.",
      tradeOff:
        "A bowler can use only the deliveries they have, and extra effort still tires them.",
    },
    {
      controlId: "FIELD_PLACEMENT",
      side: "FIELDING",
      label: "The field",
      currentSetting:
        fieldSlots.length === 9
          ? `${fieldCounts.ring} in the ring, ${fieldCounts.boundary} out, ${count(fieldCounts.closeCatchers, "slip")}`
          : "No field set yet",
      upside:
        "Slips take the edges, the ring cuts off singles and makes run-outs, and fielders in the deep save fours and sixes.",
      tradeOff:
        "Every fielder sent to the boundary leaves a gap for singles in the ring. The limits on the circle and the leg side still apply.",
    },
  ];
}

type InternalSpell = {
  inningsIndex: number;
  spellNumberInInnings: number;
  endParity: 0 | 1 | null;
  bowlerId: string;
  status: "IN_PROGRESS" | "BETWEEN_OVERS" | "COMPLETED";
  startOver: number;
  endOver: number;
  planCounts: Map<string, { plan: Omit<BowlingPlan, "bowlerId">; balls: number }>;
  initialPlan: Omit<BowlingPlan, "bowlerId">;
  planChangesCount: number;
  fieldChangesCount: number;
  latestFieldSlots: FieldSlot[];
  legalBalls: number;
  deliveryAttempts: number;
  runsConceded: number;
  wickets: number;
  dots: number;
  singles: number;
  boundaries: number;
  fours: number;
  sixes: number;
  wides: number;
  noBalls: number;
  meantLengths: Record<BowlingPlan["length"], number>;
  intendedLengthMatches: number;
  intendedLengthEvaluatedBalls: number;
  executedLengths: {
    YORKER: number;
    FULL: number;
    GOOD: number;
    SHORT: number;
    FULL_TOSS: number;
  };
  trajectories: {
    GROUND: number;
    AERIAL: number;
    EDGE: number;
    NO_CONTACT: number;
  };
  fieldOutcomes: {
    STOP: number;
    CATCH: number;
    DROP: number;
    MISS: number;
    RUN_OUT: number;
  };
};

type InternalBattingStint = {
  inningsIndex: number;
  playerId: string;
  dismissed: boolean;
  initialPlan: { aggression: number; intent: "NORMAL" | "ROTATE" | "PROTECT" };
  planCounts: Map<
    string,
    { plan: { aggression: number; intent: "NORMAL" | "ROTATE" | "PROTECT" }; balls: number }
  >;
  planChangesCount: number;
  ballsFaced: number;
  runs: number;
  dots: number;
  singles: number;
  boundaries: number;
};

const DEFAULT_PLAN: Omit<BowlingPlan, "bowlerId"> = {
  line: "STUMPS",
  length: "GOOD",
  variationId: "stock",
  effort: "NORMAL",
};

const DEFAULT_BAT_PLAN: { aggression: number; intent: "NORMAL" | "ROTATE" | "PROTECT" } = {
  aggression: 2,
  intent: "NORMAL",
};

const BOWLER_CREDITED_DISMISSALS = new Set([
  "BOWLED",
  "LBW",
  "CAUGHT",
  "STUMPED",
  "HIT_WICKET",
]);

/** Deterministic projection of bowling spells and batting stints from committed match events. */
export function projectSpellAndStintReviews(
  events: readonly MatchEventLike[],
  names: Readonly<Record<string, string>>,
  initialFieldSlots: readonly FieldSlot[] = [],
  ballChoice?: BallChoiceFacts,
): {
  spellReviews: BowlingSpellReview[];
  battingStintReviews: BattingStintReview[];
} {
  let currentInnings = 0;
  let inningsLegalBalls = 0;
  let spellCounter = 0;
  let currentBowlingPlan: Omit<BowlingPlan, "bowlerId"> = { ...DEFAULT_PLAN };
  let currentField: FieldSlot[] = [...initialFieldSlots];
  const battingPlans = new Map<
    string,
    { aggression: number; intent: "NORMAL" | "ROTATE" | "PROTECT" }
  >();

  const allSpells: InternalSpell[] = [];
  const openSpellByEnd: Record<0 | 1, InternalSpell | null> = { 0: null, 1: null };
  let activeSpell: InternalSpell | null = null;

  const allStints: InternalBattingStint[] = [];
  const stintsByInningsAndPlayer = new Map<string, InternalBattingStint>();

  function ensureStint(inningsIdx: number, playerId: string): InternalBattingStint {
    const key = `${inningsIdx}:${playerId}`;
    const existing = stintsByInningsAndPlayer.get(key);
    if (existing) return existing;
    const plan = battingPlans.get(playerId) ?? { ...DEFAULT_BAT_PLAN };
    const created: InternalBattingStint = {
      inningsIndex: inningsIdx,
      playerId,
      dismissed: false,
      initialPlan: { ...plan },
      planCounts: new Map(),
      planChangesCount: 0,
      ballsFaced: 0,
      runs: 0,
      dots: 0,
      singles: 0,
      boundaries: 0,
    };
    stintsByInningsAndPlayer.set(key, created);
    allStints.push(created);
    return created;
  }

  function closeInningsSpells() {
    for (const end of [0, 1] as const) {
      if (openSpellByEnd[end]) {
        openSpellByEnd[end]!.status = "COMPLETED";
        openSpellByEnd[end] = null;
      }
    }
    if (activeSpell) {
      activeSpell.status = "COMPLETED";
      activeSpell = null;
    }
  }

  // ADR 051: where the bowler chooses, the ball's own record says what length it was meant to be, and the order in force
  // follows the engine's rules (a spell's order carries on; a called ball lasts one ball).
  const meant = new Map(isBallChoiceRecord(events) ? events.filter((e) => e.type === T20_BALL_EVENT_TYPE).map((e) => {
    const ball = e.payload as T20BallRecord;
    return [ball.attemptOrdinal, ball.meant.length] as const;
  }) : []);
  const follow = ballOrderFollower();

  for (const ev of events) {
    const order = follow(ev);
    if (ballChoice && ev.type === T20_BALL_EVENT_TYPE) { currentBowlingPlan = { ...currentBowlingPlan, variationId: order }; continue; }
    const p =
      typeof ev.payload === "object" && ev.payload !== null && !Array.isArray(ev.payload)
        ? (ev.payload as Record<string, unknown>)
        : {};
    if (ev.type === "INNINGS_STARTED") {
      closeInningsSpells();
      currentInnings =
        typeof p.inningsIndex === "number" ? p.inningsIndex : currentInnings + 1;
      inningsLegalBalls = 0;
      spellCounter = 0;
      currentBowlingPlan = { ...DEFAULT_PLAN };
      battingPlans.clear();
      continue;
    }
    if (ev.type === "INNINGS_COMPLETED" || ev.type === "DECLARED" || ev.type === "MATCH_COMPLETED") {
      closeInningsSpells();
      continue;
    }
    if (ev.type === "BATTER_SELECTED") {
      const playerId = String(p.playerId ?? "");
      if (playerId) ensureStint(currentInnings, playerId);
      continue;
    }
    if (ev.type === "BATTING_PLAN_CHANGED") {
      const playerId = String(p.playerId ?? "");
      const aggression = typeof p.aggression === "number" ? p.aggression : 2;
      const intent =
        p.intent === "ROTATE" || p.intent === "PROTECT" ? p.intent : "NORMAL";
      if (playerId) {
        battingPlans.set(playerId, { aggression, intent });
        const stint = ensureStint(currentInnings, playerId);
        stint.planChangesCount += 1;
        if (stint.ballsFaced === 0) {
          stint.initialPlan = { aggression, intent };
        }
      }
      continue;
    }
    if (ev.type === "BOWLER_SELECTED") {
      const bowlerId = String(p.playerId ?? "");
      const overNumber = Math.floor(inningsLegalBalls / 6);
      const parity = (overNumber % 2) as 0 | 1;
      currentBowlingPlan = ballChoice ? { ...DEFAULT_PLAN, variationId: order } : { ...DEFAULT_PLAN };
      const prevAtEnd = openSpellByEnd[parity];
      if (prevAtEnd && prevAtEnd.bowlerId === bowlerId) {
        prevAtEnd.status = "IN_PROGRESS";
        prevAtEnd.endOver = overNumber + 1;
        activeSpell = prevAtEnd;
      } else {
        if (prevAtEnd) {
          prevAtEnd.status = "COMPLETED";
        }
        // If this bowler had an open spell at the opposite end, close it before starting a new end spell.
        const otherParity = (1 - parity) as 0 | 1;
        if (openSpellByEnd[otherParity]?.bowlerId === bowlerId) {
          openSpellByEnd[otherParity]!.status = "COMPLETED";
          openSpellByEnd[otherParity] = null;
        }
        spellCounter += 1;
        const nextSpell: InternalSpell = {
          inningsIndex: currentInnings,
          spellNumberInInnings: spellCounter,
          endParity: parity,
          bowlerId,
          status: "IN_PROGRESS",
          startOver: overNumber + 1,
          endOver: overNumber + 1,
          planCounts: new Map(),
          initialPlan: { ...currentBowlingPlan },
          planChangesCount: 0,
          fieldChangesCount: 0,
          latestFieldSlots: [...currentField],
          legalBalls: 0,
          deliveryAttempts: 0,
          runsConceded: 0,
          wickets: 0,
          dots: 0,
          singles: 0,
          boundaries: 0,
          fours: 0,
          sixes: 0,
          wides: 0,
          noBalls: 0,
          meantLengths: { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0 },
          intendedLengthMatches: 0,
          intendedLengthEvaluatedBalls: 0,
          executedLengths: { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0, FULL_TOSS: 0 },
          trajectories: { GROUND: 0, AERIAL: 0, EDGE: 0, NO_CONTACT: 0 },
          fieldOutcomes: { STOP: 0, CATCH: 0, DROP: 0, MISS: 0, RUN_OUT: 0 },
        };
        openSpellByEnd[parity] = nextSpell;
        activeSpell = nextSpell;
        allSpells.push(nextSpell);
      }
      continue;
    }
    if (ev.type === "BOWLING_PLAN_CHANGED") {
      const line = p.line === "OFF" || p.line === "LEG" ? p.line : "STUMPS";
      const length =
        p.length === "YORKER" || p.length === "FULL" || p.length === "SHORT"
          ? p.length
          : "GOOD";
      const effort =
        p.effort === "CONSERVE" || p.effort === "MAXIMUM" ? p.effort : "NORMAL";
      const variationId =
        typeof p.variationId === "string" && p.variationId.length > 0
          ? p.variationId
          : "stock";
      currentBowlingPlan = { line, length, variationId, effort };
      if (activeSpell) {
        activeSpell.planChangesCount += 1;
        if (activeSpell.deliveryAttempts === 0) {
          activeSpell.initialPlan = { ...currentBowlingPlan };
        }
      }
      continue;
    }
    if (ev.type === "FIELD_CHANGED") {
      if (Array.isArray(p.fieldSlots)) {
        currentField = (p.fieldSlots as FieldSlot[]).map((s) => ({
          slotId: s.slotId,
          playerId: s.playerId,
        }));
        if (activeSpell) {
          activeSpell.fieldChangesCount += 1;
          activeSpell.latestFieldSlots = [...currentField];
        }
      }
      continue;
    }
    if (ev.type === "OVER_COMPLETED") {
      if (activeSpell && activeSpell.status === "IN_PROGRESS") {
        activeSpell.status = "BETWEEN_OVERS";
      }
      continue;
    }
    if (ev.type === "DELIVERY_RECORDED") {
      const d = (p as { event?: DeliveryRecorded }).event;
      if (!d) continue;
      const overNumber = Math.floor(inningsLegalBalls / 6);
      if (!activeSpell || activeSpell.bowlerId !== d.bowlerId) {
        spellCounter += 1;
        activeSpell = {
          inningsIndex: d.inningsIndex,
          spellNumberInInnings: spellCounter,
          endParity: (overNumber % 2) as 0 | 1,
          bowlerId: d.bowlerId,
          status: "IN_PROGRESS",
          startOver: overNumber + 1,
          endOver: overNumber + 1,
          planCounts: new Map(),
          initialPlan: { ...currentBowlingPlan },
          planChangesCount: 0,
          fieldChangesCount: 0,
          latestFieldSlots: [...currentField],
          legalBalls: 0,
          deliveryAttempts: 0,
          runsConceded: 0,
          wickets: 0,
          dots: 0,
          singles: 0,
          boundaries: 0,
          fours: 0,
          sixes: 0,
          wides: 0,
          noBalls: 0,
          meantLengths: { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0 },
          intendedLengthMatches: 0,
          intendedLengthEvaluatedBalls: 0,
          executedLengths: { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0, FULL_TOSS: 0 },
          trajectories: { GROUND: 0, AERIAL: 0, EDGE: 0, NO_CONTACT: 0 },
          fieldOutcomes: { STOP: 0, CATCH: 0, DROP: 0, MISS: 0, RUN_OUT: 0 },
        };
        allSpells.push(activeSpell);
      }
      activeSpell.endOver = Math.max(activeSpell.endOver, overNumber + 1);
      activeSpell.latestFieldSlots =
        currentField.length === 9 ? [...currentField] : activeSpell.latestFieldSlots;
      activeSpell.deliveryAttempts += 1;
      const meantLength = meant.get(d.deliveryIndex) ?? currentBowlingPlan.length;
      activeSpell.meantLengths[meantLength] += 1;
      const planKey = `${currentBowlingPlan.line}|${ballChoice ? "" : currentBowlingPlan.length}|${currentBowlingPlan.effort}|${currentBowlingPlan.variationId}`;
      const existingPlan = activeSpell.planCounts.get(planKey);
      if (existingPlan) existingPlan.balls += 1;
      else activeSpell.planCounts.set(planKey, { plan: { ...currentBowlingPlan }, balls: 1 });

      if (d.legalBall) {
        activeSpell.legalBalls += 1;
        inningsLegalBalls += 1;
      }
      const bowlerConceded =
        d.batRuns + d.extras.wides + d.extras.noBalls;
      activeSpell.runsConceded += bowlerConceded;
      if (d.legality === "WIDE") activeSpell.wides += d.extras.wides;
      if (d.legality === "NO_BALL") activeSpell.noBalls += d.extras.noBalls;
      if (
        d.legalBall &&
        d.batRuns === 0 &&
        d.extras.wides === 0 &&
        d.extras.noBalls === 0 &&
        d.extras.byes === 0 &&
        d.extras.legByes === 0
      ) {
        activeSpell.dots += 1;
      }
      if (d.batRuns === 1 && d.boundary === "NONE") activeSpell.singles += 1;
      if (d.boundary === "FOUR") {
        activeSpell.boundaries += 1;
        activeSpell.fours += 1;
      } else if (d.boundary === "SIX") {
        activeSpell.boundaries += 1;
        activeSpell.sixes += 1;
      }
      if (d.dismissal && BOWLER_CREDITED_DISMISSALS.has(d.dismissal.kind)) {
        activeSpell.wickets += 1;
      }
      if (d.executedLength) {
        activeSpell.executedLengths[d.executedLength] += 1;
        activeSpell.intendedLengthEvaluatedBalls += 1;
        if (d.executedLength === meantLength) {
          activeSpell.intendedLengthMatches += 1;
        }
      }
      if (d.trajectory) {
        activeSpell.trajectories[d.trajectory] += 1;
      } else {
        activeSpell.trajectories.NO_CONTACT += 1;
      }
      if (d.fieldOutcome !== "NONE") {
        activeSpell.fieldOutcomes[d.fieldOutcome] += 1;
      }

      // Batter stint update
      const strikerStint = ensureStint(d.inningsIndex, d.strikerId);
      const batPlan = battingPlans.get(d.strikerId) ?? { ...DEFAULT_BAT_PLAN };
      const batKey = `${batPlan.aggression}|${batPlan.intent}`;
      if (d.countsAsBallFaced) {
        strikerStint.ballsFaced += 1;
        const prevBat = strikerStint.planCounts.get(batKey);
        if (prevBat) prevBat.balls += 1;
        else strikerStint.planCounts.set(batKey, { plan: { ...batPlan }, balls: 1 });
        if (d.batRuns === 0) strikerStint.dots += 1;
      }
      strikerStint.runs += d.batRuns;
      if (d.batRuns === 1 && d.boundary === "NONE") strikerStint.singles += 1;
      if (d.boundary === "FOUR" || d.boundary === "SIX") strikerStint.boundaries += 1;
      if (d.dismissal) {
        const outStint = ensureStint(d.inningsIndex, d.dismissal.playerId);
        outStint.dismissed = true;
      }
    }
  }

  const spellReviews: BowlingSpellReview[] = allSpells
    .filter((sp) => sp.deliveryAttempts > 0)
    .map((sp) => {
      let bestPlan = sp.initialPlan;
      let bestBalls = -1;
      for (const entry of sp.planCounts.values()) {
        if (entry.balls > bestBalls) {
          bestBalls = entry.balls;
          bestPlan = entry.plan;
        }
      }
      const fieldCounts = countFieldBreakdown(sp.latestFieldSlots);
      const oversDisplay = formatOvers(sp.legalBalls);
      const economyX100 =
        sp.legalBalls > 0
          ? Math.round((sp.runsConceded * 600) / sp.legalBalls)
          : null;
      const econStr =
        economyX100 === null ? null : (economyX100 / 100).toFixed(2);
      const bowlerName = names[sp.bowlerId] ?? sp.bowlerId;
      const statusWord =
        sp.status === "COMPLETED"
          ? "Spell over"
          : sp.status === "BETWEEN_OVERS"
            ? "Between overs"
            : "Bowling now";
      // A field is known only once one has been set in the spell, so an unknown one is left out, never shown as "0".
      const fieldWords = sp.latestFieldSlots.length === 9 ? `, with ${fieldCounts.ring} in the ring and ${fieldCounts.boundary} out` : "";
      const mostMeant = (["GOOD", "YORKER", "FULL", "SHORT"] as const).reduce((a, b) => (sp.meantLengths[b] > sp.meantLengths[a] ? b : a));
      const heldBack = ballChoice?.plansHeldBack.includes(sp.bowlerId) === true;
      const where = `on ${bestPlan.line === "STUMPS" ? "the stumps" : planWord(bestPlan.line)}, ${planWord(bestPlan.effort)} effort${fieldWords}`;
      const planWords = !ballChoice ? `The plan was ${LENGTH_PLAN[bestPlan.length]} ${where}. It`
        : `${heldBack ? "" : `${orderSentence(bestPlan.variationId, ballChoice.bowlingStyles[sp.bowlerId])}, ${where}. `}Of ${count(sp.deliveryAttempts, "ball")}, ${sp.meantLengths[mostMeant]} ${sp.meantLengths[mostMeant] === 1 ? "was" : "were"} meant to be ${LENGTH_MEANT[mostMeant]}. The spell`;
      const factualSummary = `${statusWord}, ${sp.startOver === sp.endOver ? `over ${sp.startOver}` : `overs ${sp.startOver} to ${sp.endOver}`}. ${planWords} brought ${sp.wickets}/${sp.runsConceded} from ${oversWords(sp.legalBalls)}${econStr === null ? "" : `, ${econStr} an over`}, with ${count(sp.dots, "dot")} and ${count(sp.boundaries, "boundary", "boundaries")}.${sp.intendedLengthEvaluatedBalls === 0 ? "" : ` The length was right ${count(sp.intendedLengthMatches, "time")} in ${sp.intendedLengthEvaluatedBalls}.`}`;

      return {
        spellId: `inn${sp.inningsIndex}-spell${sp.spellNumberInInnings}-${sp.bowlerId}`,
        inningsIndex: sp.inningsIndex,
        spellNumberInInnings: sp.spellNumberInInnings,
        bowlerId: sp.bowlerId,
        bowlerName,
        status: sp.status,
        startOver: sp.startOver,
        endOver: sp.endOver,
        acceptedPlan: {
          primaryLine: bestPlan.line,
          primaryLength: ballChoice ? mostMeant : bestPlan.length,
          primaryEffort: bestPlan.effort,
          primaryVariationId: heldBack ? PLAN_HELD_BACK : bestPlan.variationId,
          latestRingFielders: fieldCounts.ring,
          latestBoundaryFielders: fieldCounts.boundary,
          latestCloseCatchers: fieldCounts.closeCatchers,
          planChangesCount: sp.planChangesCount,
          fieldChangesCount: sp.fieldChangesCount,
        },
        outcomes: {
          legalBalls: sp.legalBalls,
          oversDisplay,
          deliveryAttempts: sp.deliveryAttempts,
          runsConceded: sp.runsConceded,
          wickets: sp.wickets,
          dots: sp.dots,
          singles: sp.singles,
          boundaries: sp.boundaries,
          fours: sp.fours,
          sixes: sp.sixes,
          wides: sp.wides,
          noBalls: sp.noBalls,
          economyX100,
          intendedLengthMatches: sp.intendedLengthMatches,
          intendedLengthEvaluatedBalls: sp.intendedLengthEvaluatedBalls,
          executedLengths: { ...sp.executedLengths },
          trajectories: { ...sp.trajectories },
          fieldOutcomes: { ...sp.fieldOutcomes },
        },
        factualSummary,
      };
    })
    .reverse();

  const battingStintReviews: BattingStintReview[] = allStints
    .filter((st) => st.ballsFaced > 0 || st.runs > 0 || st.dismissed)
    .map((st) => {
      let bestPlan = st.initialPlan;
      let bestBalls = -1;
      for (const entry of st.planCounts.values()) {
        if (entry.balls > bestBalls) {
          bestBalls = entry.balls;
          bestPlan = entry.plan;
        }
      }
      const strikeRateX100 =
        st.ballsFaced > 0 ? Math.round((st.runs * 10000) / st.ballsFaced) : null;
      const srStr =
        strikeRateX100 === null ? null : (strikeRateX100 / 100).toFixed(2);
      const playerName = names[st.playerId] ?? st.playerId;
      const factualSummary = `The plan was aggression ${bestPlan.aggression} of 4, ${planWord(bestPlan.intent)} intent. It brought ${st.runs}${st.dismissed ? "" : " not out"} from ${count(st.ballsFaced, "ball")}${srStr === null ? "" : `, strike rate ${srStr}`}, with ${count(st.dots, "dot")}, ${count(st.singles, "single")} and ${count(st.boundaries, "boundary", "boundaries")}.`;
      return {
        stintId: `inn${st.inningsIndex}-bat-${st.playerId}`,
        inningsIndex: st.inningsIndex,
        playerId: st.playerId,
        playerName,
        dismissed: st.dismissed,
        acceptedPlan: {
          primaryAggression: bestPlan.aggression,
          primaryIntent: bestPlan.intent,
          planChangesCount: st.planChangesCount,
        },
        outcomes: {
          ballsFaced: st.ballsFaced,
          runs: st.runs,
          dots: st.dots,
          singles: st.singles,
          boundaries: st.boundaries,
          strikeRateX100,
        },
        factualSummary,
      };
    })
    .reverse();

  return { spellReviews, battingStintReviews };
}

/** Builds the complete Stage 5 in-match tactical assistant projection from public state and committed events. */
export function projectInMatchTacticalAssistant(
  input: ProjectTacticalAssistantInput,
): InMatchTacticalAssistantView {
  const activeLedger = input.innings[input.activeIndex];
  const inn = activeLedger?.innings;
  const legalBalls = inn?.legalBalls ?? 0;
  const runs = inn?.runs ?? 0;
  const wickets = inn?.wickets ?? 0;
  const target = inn?.targetToWin ?? null;
  const strikerId =
    inn == null
      ? null
      : inn.strikerEnd === "NORTH"
        ? inn.northBatterId
        : inn.southBatterId;
  const strikerPlan =
    strikerId != null
      ? (input.activeBattingPlans[strikerId] ?? { aggression: 2, intent: "NORMAL" as const })
      : null;

  const circleRule = (outside: number) =>
    `No more than ${outside} fielders outside the circle, 5 on the leg side and 2 behind square leg.`;
  let phaseLabel: string;
  let fieldRestrictionLabel: string;
  if (input.format === "T20") {
    if (legalBalls < 36) {
      phaseLabel = "Powerplay, overs 1 to 6";
      fieldRestrictionLabel = circleRule(2);
    } else if (legalBalls < 90) {
      phaseLabel = "Middle overs, 7 to 15";
      fieldRestrictionLabel = circleRule(5);
    } else {
      phaseLabel = "Death overs, 16 to 20";
      fieldRestrictionLabel = circleRule(5);
    }
  } else if (input.format === "ODI") {
    if (legalBalls < 60) {
      phaseLabel = "Powerplay, overs 1 to 10";
      fieldRestrictionLabel = circleRule(2);
    } else if (legalBalls < 240) {
      phaseLabel = "Middle overs, 11 to 40";
      fieldRestrictionLabel = circleRule(4);
    } else {
      phaseLabel = `Late overs, 41 to ${Math.ceil((input.ballLimit ?? 300) / 6)}`;
      fieldRestrictionLabel = circleRule(5);
    }
  } else {
    phaseLabel = `Day ${input.redBallDay ?? 1}, innings ${input.activeIndex + 1}`;
    fieldRestrictionLabel = "No fielding circle. No more than 5 on the leg side and 2 behind square leg. New ball due after 80 overs.";
  }

  const maxBalls = input.format === "RED_BALL" ? null : input.ballLimit ?? (input.format === "T20" ? 120 : 300);
  const ballsRemaining = maxBalls === null ? null : Math.max(0, maxBalls - legalBalls);
  const crr = legalBalls > 0 ? ((runs * 6) / legalBalls).toFixed(2) : "0.00";
  const rrr =
    target !== null && ballsRemaining !== null && ballsRemaining > 0
      ? ((Math.max(0, target - runs) * 6) / ballsRemaining).toFixed(2)
      : null;

  let scoreContextLabel = inn
    ? legalBalls === 0 && runs === 0 && wickets === 0
      ? "The innings is about to start, with 10 wickets in hand."
      : `${runs}/${wickets} after ${oversWords(legalBalls)}, going at ${crr} an over, with ${count(10 - wickets, "wicket")} in hand.`
    : "Waiting for the first innings to start.";
  if (inn && target !== null) {
    const needed = Math.max(0, target - runs);
    scoreContextLabel =
      ballsRemaining !== null
        ? `Chasing ${target}: ${needed} needed from ${count(ballsRemaining, "ball")}${rrr === null ? "" : `, ${rrr} an over`}. Going at ${crr}, with ${count(10 - wickets, "wicket")} in hand.`
        : `Chasing ${target} in the fourth innings: ${count(needed, "run")} needed, with ${count(10 - wickets, "wicket")} in hand.`;
  } else if (inn && input.format === "RED_BALL" && input.innings.length > 1) {
    const batTeam = inn.battingTeamId;
    const batTotal = input.innings
      .filter((l) => l.innings.battingTeamId === batTeam)
      .reduce((acc, l) => acc + l.innings.runs, 0);
    const bowlTotal = input.innings
      .filter((l) => l.innings.battingTeamId !== batTeam)
      .reduce((acc, l) => acc + l.innings.runs, 0);
    const diff = batTotal - bowlTotal;
    scoreContextLabel = `${runs}/${wickets} after ${oversWords(legalBalls)}. ${diff === 0 ? "The scores are level overall." : `The batting side ${diff > 0 ? "leads" : "trails"} by ${count(Math.abs(diff), "run")} overall.`}`;
  }

  const pitchSummaryLabel = `${PITCH_HEADLINE[classifyPitchTendency(input.pitch.seamBp, input.pitch.turnBp)]}.`;

  let activeBowlerWorkloadLabel = "No bowler picked yet.";
  const activeBowlerId = inn?.bowlerId ?? input.activeBowlingPlan?.bowlerId ?? null;
  if (activeBowlerId && activeLedger) {
    const bStats = activeLedger.bowling[activeBowlerId];
    const bBalls = bStats?.legalBalls ?? 0;
    const fatigueBp = input.fatigueBpByPlayerId[activeBowlerId] ?? 0;
    const quotaCap = input.format === "T20" ? 24 : input.format === "ODI" ? 60 : null;
    const quotaText =
      quotaCap === null
        ? "no limit on overs"
        : `${oversWords(Math.max(0, quotaCap - bBalls))} left`;
    activeBowlerWorkloadLabel = `${input.names[activeBowlerId] ?? activeBowlerId}: ${bStats?.wickets ?? 0}/${bStats?.runsConceded ?? 0} from ${oversWords(bBalls)}, ${tirednessWords(fatigueBp)}, ${quotaText}.`;
  }

  const controlGuide = buildControlGuide(
    strikerPlan,
    input.activeBowlingPlan,
    input.activeFieldSlots,
    input.ballChoice,
  );

  const presets: TacticalPresetOption[] = [];
  const latePhase =
    (input.format === "T20" && legalBalls >= 90) ||
    (input.format === "ODI" && legalBalls >= 240);
  const middlePhase =
    (input.format === "T20" && legalBalls >= 36 && legalBalls < 90) ||
    (input.format === "ODI" && legalBalls >= 60 && legalBalls < 240);
  const rrrNum = rrr === null ? null : Number(rrr);

  if (strikerId && strikerPlan) {
    const collapseRisk = wickets >= 4 && (ballsRemaining === null || ballsRemaining > 24);
    presets.push(
      {
        presetId: "BAT_CONSOLIDATE",
        commandKind: "SET_BATTING_PLAN",
        label: "Consolidate & protect wicket",
        whenToUse: "Rebuild after early wickets, see off a testing spell, or bat time in a five-day match.",
        tradeOff: "Fewer boundaries, and tight singles are turned down (aggression 1, protect).",
        contextualMatch: collapseRisk || (input.format === "RED_BALL" && wickets >= 5),
        contextualReason: collapseRisk
          ? `${wickets} wickets down with plenty of overs left.`
          : "",
        activeNow: strikerPlan.aggression === 1 && strikerPlan.intent === "PROTECT",
        battingPatch: { aggression: 1, intent: "PROTECT" },
      },
      {
        presetId: "BAT_ROTATE_STRIKE",
        commandKind: "SET_BATTING_PLAN",
        label: "Work singles & rotate strike",
        whenToUse: "Keep the scoreboard moving in middle overs or a measured chase.",
        tradeOff: "More singles attempted, so more chance of a run-out against the ring (aggression 2, rotate).",
        contextualMatch: middlePhase || (rrrNum !== null && rrrNum >= 5 && rrrNum <= 8),
        contextualReason: middlePhase
          ? "The field is spread in the middle overs, so there are singles to be had."
          : rrrNum !== null && rrrNum >= 5 && rrrNum <= 8
            ? `The required rate is manageable at ${rrr} an over.`
            : "",
        activeNow: strikerPlan.aggression === 2 && strikerPlan.intent === "ROTATE",
        battingPatch: { aggression: 2, intent: "ROTATE" },
      },
      {
        presetId: "BAT_BALANCED_TEMPO",
        commandKind: "SET_BATTING_PLAN",
        label: "Balanced tempo",
        whenToUse: "The usual tempo for building an innings, with no extra run-out risk.",
        tradeOff: "No extra push for boundaries or singles (aggression 2, normal intent).",
        contextualMatch: !collapseRisk && !middlePhase && !latePhase && (rrrNum === null || rrrNum <= 8),
        contextualReason: !collapseRisk && !middlePhase && !latePhase ? "A time to build the innings." : "",
        activeNow: strikerPlan.aggression === 2 && strikerPlan.intent === "NORMAL",
        battingPatch: { aggression: 2, intent: "NORMAL" },
      },
      {
        presetId: "BAT_BOUNDARY_PUSH",
        commandKind: "SET_BATTING_PLAN",
        label: "Boundary push",
        whenToUse: "Go hard at the death, or in a steep chase with wickets in hand.",
        tradeOff: "Far more shots in the air, edges and misses, so far more chance of getting out (aggression 4, normal intent).",
        contextualMatch: (latePhase && wickets <= 6) || (rrrNum !== null && rrrNum > 8.5),
        contextualReason:
          rrrNum !== null && rrrNum > 8.5
            ? `The required rate is ${rrr} an over.`
            : latePhase
              ? "The death overs: time to go."
              : "",
        activeNow: strikerPlan.aggression === 4 && strikerPlan.intent === "NORMAL",
        battingPatch: { aggression: 4, intent: "NORMAL" },
      },
    );
  }

  if (input.activeBowlingPlan) {
    const bp = input.activeBowlingPlan;
    const bowlerFatigue = input.fatigueBpByPlayerId[bp.bowlerId] ?? 0;
    const supportedVars = input.bowlerVariationsByPlayerId[bp.bowlerId] ?? ["stock"];
    const stockVar = supportedVars.includes("stock") ? "stock" : (supportedVars[0] ?? "stock");
    const powerplay =
      (input.format === "T20" && legalBalls < 36) ||
      (input.format === "ODI" && legalBalls < 60);

    const bowlingPresets: TacticalPresetOption[] = [
      {
        presetId: "BOWL_DISCIPLINED_CHANNEL",
        commandKind: "SET_BOWLING_PLAN",
        label: "Disciplined off-stump channel",
        whenToUse: "The everyday plan: keep it tight and bring the slips and the off-side ring into play.",
        tradeOff: "A ball that misses its length tends to be too full (off stump, good length, normal effort).",
        contextualMatch: !latePhase && bowlerFatigue < 4500,
        contextualReason: !latePhase && bowlerFatigue < 4500 ? "The bowler still has fresh legs." : "",
        activeNow:
          bp.line === "OFF" &&
          bp.length === "GOOD" &&
          bp.effort === "NORMAL" &&
          bp.variationId === stockVar,
        bowlingPatch: {
          line: "OFF",
          length: "GOOD",
          effort: "NORMAL",
          variationId: stockVar,
        },
      },
      {
        presetId: "BOWL_ATTACK_STUMPS",
        commandKind: "SET_BOWLING_PLAN",
        label: "Pitch full at the stumps",
        whenToUse: "Go for bowled and LBW with a new ball, on a pitch that helps, or against the lower order.",
        tradeOff: "A ball that misses its length becomes a full toss (stumps, full length, normal effort).",
        contextualMatch: powerplay || wickets >= 7 || input.pitch.seamBp >= 5600,
        contextualReason:
          wickets >= 7
            ? "The lower order is in."
            : powerplay
              ? "The ball is new: a good time for wickets."
              : input.pitch.seamBp >= 5600
                ? "The pitch is helping the seamers."
                : "",
        activeNow:
          bp.line === "STUMPS" &&
          bp.length === "FULL" &&
          bp.effort === "NORMAL" &&
          bp.variationId === stockVar,
        bowlingPatch: {
          line: "STUMPS",
          length: "FULL",
          effort: "NORMAL",
          variationId: stockVar,
        },
      },
      {
        presetId: "BOWL_CONSERVE_SPELL",
        commandKind: "SET_BOWLING_PLAN",
        label: "Save the bowler's legs",
        whenToUse: "Get more overs from a tiring bowler, or cut down on extras.",
        tradeOff: "Gives up the extra effort (off stump, good length, conserve effort).",
        contextualMatch: bowlerFatigue >= 4000,
        contextualReason:
          bowlerFatigue >= 4000
            ? "The bowler is getting tired."
            : "",
        activeNow:
          bp.line === "OFF" &&
          bp.length === "GOOD" &&
          bp.effort === "CONSERVE" &&
          bp.variationId === stockVar,
        bowlingPatch: {
          line: "OFF",
          length: "GOOD",
          effort: "CONSERVE",
          variationId: stockVar,
        },
      },
      {
        presetId: "BOWL_YORKER_CLOSE",
        commandKind: "SET_BOWLING_PLAN",
        label: "Death-overs yorker plan",
        whenToUse: "Stop the big hits in the closing overs, with an accurate bowler who is still fresh.",
        tradeOff: "A missed yorker becomes a full toss, and maximum effort means more wides, more no-balls and a tired bowler.",
        contextualMatch: latePhase && bowlerFatigue < 4500,
        contextualReason:
          latePhase && bowlerFatigue < 4500 ? "The death overs, and the bowler is still fresh." : "",
        activeNow:
          bp.line === "STUMPS" &&
          bp.length === "YORKER" &&
          bp.effort === "MAXIMUM" &&
          bp.variationId === stockVar,
        bowlingPatch: {
          line: "STUMPS",
          length: "YORKER",
          effort: "MAXIMUM",
          variationId: stockVar,
        },
      },
      {
        presetId: "BOWL_SHORT_TEST",
        commandKind: "SET_BOWLING_PLAN",
        label: "Short-ball examination",
        whenToUse: "A short burst to force edges and shots in the air, with catchers in place.",
        tradeOff: "Shots in the air can clear the rope, and maximum effort means more extras and a tired bowler.",
        contextualMatch: input.format === "RED_BALL" && wickets >= 6 && bowlerFatigue < 3500,
        contextualReason:
          input.format === "RED_BALL" && wickets >= 6 && bowlerFatigue < 3500
            ? "A fresh bowler against the lower order."
            : "",
        activeNow:
          bp.line === "OFF" &&
          bp.length === "SHORT" &&
          bp.effort === "MAXIMUM" &&
          bp.variationId === stockVar,
        bowlingPatch: {
          line: "OFF",
          length: "SHORT",
          effort: "MAXIMUM",
          variationId: stockVar,
        },
      },
    ];
    presets.push(...(input.ballChoice ? bowlingPresets.map((preset) => ballChoicePreset(preset, bp)) : bowlingPresets));
  }

  if (input.outfieldIds.length === 9) {
    const slipSlots = assignPresetField(
      input.outfieldIds,
      selectLegalPresetSlotIds(input.format, legalBalls, "SLIP_ATTACK"),
    );
    const balancedSlots = assignPresetField(
      input.outfieldIds,
      selectLegalPresetSlotIds(input.format, legalBalls, "BALANCED_RING"),
    );
    const boundarySlots = assignPresetField(
      input.outfieldIds,
      selectLegalPresetSlotIds(input.format, legalBalls, "BOUNDARY_PROTECT"),
    );
    const powerplay =
      (input.format === "T20" && legalBalls < 36) ||
      (input.format === "ODI" && legalBalls < 60);

    presets.push(
      {
        presetId: "FIELD_SLIP_ATTACK",
        commandKind: "SET_FIELD",
        label: "Attacking two-slip cordon",
        whenToUse: "Catch the edges with a new ball, on a pitch that helps, or against the lower order.",
        tradeOff: "Few fielders in the deep if the batters go over the top (7 in the ring, 2 of them slips, and 2 out).",
        contextualMatch: powerplay || wickets >= 7 || input.format === "RED_BALL",
        contextualReason:
          powerplay
            ? "Only 2 may go out in the powerplay, so attack."
            : wickets >= 7
              ? "Catchers in for the lower order."
              : "",
        activeNow: sameFieldSlots(input.activeFieldSlots, slipSlots),
        fieldSlots: slipSlots,
      },
      {
        presetId: "FIELD_BALANCED_RING",
        commandKind: "SET_FIELD",
        label: "Balanced slip & ring",
        whenToUse: "One slip and a ring to save singles, with as many out in the deep as the overs allow.",
        tradeOff: "A bit of everything: fewer catchers than an attacking field, fewer riders than a defensive one.",
        contextualMatch: middlePhase,
        contextualReason: middlePhase ? "The usual shape for the middle overs." : "",
        activeNow: sameFieldSlots(input.activeFieldSlots, balancedSlots),
        fieldSlots: balancedSlots,
      },
      {
        presetId: "FIELD_BOUNDARY_PROTECT",
        commandKind: "SET_FIELD",
        label: "Boundary rider defence",
        whenToUse: "Defend a total late on, or against batters swinging for the rope.",
        tradeOff: "No slips, and singles on offer inside the circle.",
        contextualMatch: latePhase || (rrrNum !== null && rrrNum > 8),
        contextualReason:
          latePhase
            ? "As many on the rope as the overs allow."
            : rrrNum !== null && rrrNum > 8
              ? "The batting side needs boundaries."
              : "",
        activeNow: sameFieldSlots(input.activeFieldSlots, boundarySlots),
        fieldSlots: boundarySlots,
      },
    );
  }

  const { spellReviews, battingStintReviews } = projectSpellAndStintReviews(
    input.events,
    input.names,
    input.activeFieldSlots,
    input.ballChoice,
  );

  return InMatchTacticalAssistantViewSchema.parse({
    version: TACTICAL_BRIEFING_VERSION,
    format: input.format,
    situation: {
      phaseLabel,
      fieldRestrictionLabel,
      scoreContextLabel,
      pitchSummaryLabel,
      activeBowlerWorkloadLabel,
    },
    controlGuide,
    presets,
    spellReviews,
    battingStintReviews,
  });
}
