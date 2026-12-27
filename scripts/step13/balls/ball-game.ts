/**
 * Ball choice trial: who chooses each ball in a match, and what is recorded. RESEARCH ONLY; nothing in the game imports it.
 * It plugs into the speed trial's harness (pace-game.ts) through its `balls` hook, so with no hook that harness is unchanged.
 */
import { speedHash } from "@lcxxvi/data/bowling-speed";
import {
  ballOutcome, ballSet, bowlerChoice, callsOf, gripRating, ratedCalls, signatureBall, stockBall,
  type BallCall, type BallKind, type BallPack, type BallSet, type BallSituation, type BowlerRatings, type ChoiceView, type ReadAnswer, type SeenBall, type SpellPlan,
} from "@lcxxvi/data/balls";
import type { BallHook, BallMoment } from "../pace/pace-game.js";
import type { PaceBall, PaceModel } from "../pace/pace-model.js";
import type { ResearchComponents } from "../../stage-d/odi-research-generator.js";
import { BASE_T20_04 } from "../pace/pace-model.js";
import { ballComponents, type Largest } from "./ball-model.js";

/** How one side's balls are chosen. */
export type Caller =
  | Readonly<{ kind: "BOWLER" }>
  /** A user's side: the bowler chooses unless the user has set a plan for the spell or called this ball. */
  | Readonly<{ kind: "USER"; plan?: SpellPlan; call?: (options: readonly BallCall[], ball: number) => BallCall | null }>
  /** Always the highest worth on public facts (B8). */
  | Readonly<{ kind: "BEST" }>
  /** Any ball in the set (B9). */
  | Readonly<{ kind: "RANDOM" }>
  | Readonly<{ kind: "STOCK_GOOD" | "STOCK_PLANNED" | "SIGNATURE" | "ALL_YORKERS" | "ALL_SHORT" }>;

export type BallRow = Readonly<{ inn: number; over: number; legalBalls: number; bowler: string; striker: string; kind: BallKind; aimed: string; executed: string; facing: BallKind; cameOut: boolean; read: ReadAnswer;
  wicket: string; contact: string; runs: number; ability: number }>;
export type BallProbe = (x: Readonly<{ moment: BallMoment; set: BallSet; bowler: BowlerRatings; situation: BallSituation; view: ChoiceView; history: readonly BallRow[];
  tools: Parameters<BallHook>[1]; /** The same ball bowled another way: another history, bowler or, to repeat the hash rolls, `salt`. */
  componentsOf: (call: BallCall, ball: PaceBall, other?: Readonly<{ seen?: readonly SeenBall[]; bowler?: BowlerRatings; salt?: string; pack?: BallPack }>) => ResearchComponents;
  /** What the bowler, or one with other ratings, would choose. */
  choiceOf: (bowler?: BowlerRatings) => BallCall }>) => void;

export type BallTrial = Readonly<{ pack: BallPack; callers: Readonly<Record<string, Caller>>; probe?: BallProbe;
  /** Ratings that replace a bowler's own for the choice and the read, by player id. */
  ratings?: Readonly<Record<string, Readonly<{ control: number; movement: number; variation: number }>>> }>;
export type BallLog = { rows: BallRow[]; largest: Largest };

const PREDICT_BP = BASE_T20_04.predictabilityK, PREDICT_CAP = BASE_T20_04.predictabilityCap ?? 5;

export function ballHook(trial: BallTrial): Readonly<{ hook: BallHook; log: BallLog }> {
  const p = trial.pack, log: BallLog = { rows: [], largest: { bp: 0, where: "" } };
  const sets = new Map<string, BallSet>();
  const hook: BallHook = (m, tools) => {
    const k = trial.ratings?.[m.bowler.playerId] ?? m.bowler.skills.T20, style = m.bowler.bowlingStyle!, pace = style === "FAST" || style === "MEDIUM";
    const bowler: BowlerRatings = { playerId: m.bowler.playerId, style, control: k.control, movement: k.movement, variation: k.variation };
    const set = sets.get(bowler.playerId) ?? ballSet(p, bowler);
    sets.set(bowler.playerId, set);
    const history = log.rows.filter((r) => r.inn === m.inn && r.bowler === bowler.playerId && r.executed !== "");
    const seen = history.map((r): SeenBall => ({ kind: r.facing, length: r.executed as SeenBall["length"] }));
    const bat = m.striker.skills.T20, batter = { timing: bat.timing, defence: bat.defence, against: pace ? bat.vsPace : bat.vsSpin };
    const situation: BallSituation = { bowler, batHand: m.striker.batHand as "R" | "L", batter, ballsFaced: m.ballsFaced, aggression: m.aggression, lowerOrder: m.battingPosition >= 8, at: { legalBalls: m.legalBalls, seamBp: m.seamBp, turnBp: m.turnBp }, seen };
    // The chooser is told how the batter has been batting, not the plan for this ball, and no rating.
    const repeatedBp = Object.fromEntries((["YORKER", "FULL", "GOOD", "SHORT"] as const).map((l) => [l, PREDICT_BP * Math.min(PREDICT_CAP, m.repeated(l))])) as ChoiceView["repeatedBp"];
    const view: ChoiceView = { situation: { ...situation, batter: null, aggression: lastAggression(m) }, repeatedBp };
    const facts = { matchId: m.setup.matchId, attemptOrdinal: m.attemptOrdinal, bowlerId: bowler.playerId };
    const call = choose(p, trial.callers[m.bowlingTeamId]!, view, set, facts, m.plannedLength);
    const gripOf = (kind: BallKind) => set.find((b) => b.kind === kind)!.grip;
    trial.probe?.({ moment: m, set, bowler, situation, view, history, tools,
      componentsOf: (c, ball, o = {}) => {
        const b = o.bowler ?? bowler, q = o.pack ?? p, s = { ...situation, bowler: b, seen: o.seen ?? seen };
        return ballComponents(q, c, b.control, ballOutcome(q, s, c, gripRating(q, b, c.kind), { ...facts, matchId: `${facts.matchId}${o.salt ?? ""}` }), tools.model, ball);
      },
      choiceOf: (b = bowler) => bowlerChoice(p, { ...view, situation: { ...view.situation, bowler: b } }, facts).call });
    const outcome = ballOutcome(p, situation, call, gripOf(call.kind), facts);
    return {
      length: call.length, speedShift: p.kinds[call.kind].speedTenths,
      components: (model: PaceModel | null, ball: PaceBall) => ballComponents(p, call, bowler.control, outcome, model, ball, log.largest),
      after: (event, row) => {
        shown.set(m.striker.playerId, { inn: m.inn, aggression: m.aggression });
        const executed = event.executedLength, at = executed ? outcome.byLength[executed] : null;
        log.rows.push({ inn: m.inn, over: m.over, legalBalls: m.legalBalls, bowler: bowler.playerId, striker: m.striker.playerId, kind: call.kind, aimed: call.length, executed: executed ?? "",
          facing: at?.facing ?? "STRAIGHT", cameOut: outcome.cameOut, read: at?.read ?? "AS_IT_CAME", wicket: row.wicket, contact: row.contact, runs: row.runs,
          ability: Math.floor((4 * batter.timing + 3 * batter.defence + 3 * batter.against) / 10) });
      },
    };
  };
  const shown = new Map<string, { inn: number; aggression: number }>();
  const lastAggression = (m: BallMoment): number => { const last = shown.get(m.striker.playerId); return last && last.inn === m.inn ? last.aggression : 2; };
  return { hook, log };
}

function choose(p: BallPack, caller: Caller, view: ChoiceView, set: BallSet, facts: Parameters<typeof bowlerChoice>[2], planned: BallCall["length"]): BallCall {
  const own = (plan: SpellPlan | null = null) => bowlerChoice(p, view, facts, plan).call;
  const stock = stockBall(view.situation.bowler.style);
  const aim = (length: BallCall["length"]) => (p.kinds[stock].aims.includes(length) ? length : "FULL");
  switch (caller.kind) {
    case "BOWLER": return own();
    case "USER": {
      const options = callsOf(p, set), called = caller.call?.(options, facts.attemptOrdinal) ?? null;
      return called ?? own(caller.plan ?? null);
    }
    case "BEST": return ratedCalls(p, view, set)[0]!.call;
    case "RANDOM": { const options = callsOf(p, set); return options[speedHash(`B9|${facts.matchId}|${facts.attemptOrdinal}`) % options.length]!; }
    case "STOCK_GOOD": return { kind: stock, length: "GOOD" };
    case "STOCK_PLANNED": return { kind: stock, length: aim(planned) };
    case "SIGNATURE": { const kind = signatureBall(set); return { kind, length: p.kinds[kind].aims.includes("GOOD") ? "GOOD" : p.kinds[kind].aims[0]! }; }
    // A spinner has no yorker; the nearest is a full ball.
    case "ALL_YORKERS": return { kind: stock, length: aim("YORKER") };
    case "ALL_SHORT": return { kind: stock, length: aim("SHORT") };
  }
}
