/**
 * ADR 049 (docs/decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md): A4, A5, A6 and A7 re-measured through the
 * GAME's directive compiler on the RELEASED calibrated-t20-04 path.
 *
 * Round 4 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md) measured the bowling-line and death-yorker arms with a
 * research compiler (scripts/tactical-directives/directives.ts `directedBowlingPlan`) on the research generator. This
 * plays the same arms, seeds and design on the released path instead:
 * - every match is an LC_T20_SETUP_V3 set-up on calibrated-t20-04 (t2004-release.ts `releaseSetupFor`), played through
 *   the engine's own `executeT20Command`;
 * - both sides are captain V6, asked before every ball, as in round 4 (scripts/tactical-directives/td-game.ts
 *   `directiveStep`), so the baseline is round 4's baseline, which the release reproduced ball for ball;
 * - the directive side's bowling plan is what the game's compiler (`compileT20BowlingDirectives`, `@lcxxvi/ai`) makes
 *   of captain V6's advice under the arm's standing orders, from the game's own public context (apps/web
 *   directive-runtime.ts `t20DirectiveContext`), exactly as the computer captain V7 compiles its orders from V6's advice.
 *   So the side also gets the compiler's one-short-ball-an-over limit, as every compiled plan does in the game.
 * - SET_BOWLING_PLAN carries the plan's five fields only (bowlerId, line, length, variationId, effort), through
 *   apps/web bowling-plan.ts `bowlingPlanFields`. (The committed run wrote the same five fields literally, before #255
 *   added the helper; the payload is identical, and repeat 0 of line-off replayed through the helper gives the same
 *   200 records.)
 *
 * `line-leg` passes LEG to the compiler for measurement only: the V2 sheet schema refuses it (ADR 049).
 *
 *   node --import tsx scripts/stage-c/t2004/t2004-directives-measure.ts <out.json> <arm> [--repeats=5] [--first-repeat=0]
 *
 * Arms: line-off, line-leg, death-yorkers-all, death-yorkers-none. Each plays every seed twice (the orders on each side),
 * repeats 0 to 4 by default: round 4's design. The output is td-measure's arm file, which td-summary `summariseArm`
 * pairs with a baseline. Deterministic (no wall-clock time in the output).
 */
import { writeFileSync } from "node:fs";
import { adviseT20Captain, compileT20BowlingDirectives } from "@lcxxvi/ai";
import { EMPTY_DIRECTIVE_SHEET, type DirectiveSheet, type T20Command } from "@lcxxvi/contracts";
import {
  createT20Session, executeT20Command, fixtureAutopilotStep, EXHIBITION_T20_MODEL_ID, type FrozenT20Setup, type T20Session,
} from "@lcxxvi/simulation";
import { publicT20CaptainView } from "../../../apps/batch/src/tactical-match.js";
import { bowlingPlanFields } from "../../../apps/web/src/match/bowling-plan.js";
import { t20DirectiveContext } from "../../../apps/web/src/match/directive-runtime.js";
import { corpus, matchRecord, seededCase } from "../../tactical-directives/td-game.js";
import type { ArmRecord } from "../../tactical-directives/td-measure.js";
import { releaseSetupFor } from "./t2004-release.js";

export const DIRECTIVE_ARMS: Record<string, { area: string; description: string; sheet: DirectiveSheet }> = {
  "line-off": { area: "Bowling: line", description: "Standing order: the off-stump line, every ball", sheet: { ...EMPTY_DIRECTIVE_SHEET, line: "OFF" } },
  // Measurement only: the sheet schema refuses LEG (ADR 049).
  "line-leg": { area: "Bowling: line", description: "The leg-stump line, every ball (not offered to players)", sheet: { ...EMPTY_DIRECTIVE_SHEET, line: "LEG" as never } },
  "death-yorkers-all": { area: "Bowling: death length", description: "Standing order: pace bowlers, overs 16 to 20, every ball a yorker", sheet: { ...EMPTY_DIRECTIVE_SHEET, deathYorkers: "ALL" } },
  "death-yorkers-none": { area: "Bowling: death length", description: "Standing order: pace bowlers, overs 16 to 20, no yorkers", sheet: { ...EMPTY_DIRECTIVE_SHEET, deathYorkers: "NONE" } },
};

/** One command: captain V6 for both sides; the directive side's bowling plan through the game's compiler. */
export function gameDirectiveStep(session: Readonly<T20Session>, sheets: ReadonlyMap<string, DirectiveSheet>): T20Command {
  const fallback = fixtureAutopilotStep(session as T20Session);
  const view = publicT20CaptainView(session);
  if (!view) return fallback;
  const advice = adviseT20Captain(view);
  const base = { expectedRevision: session.revision, commandId: `td-${String(session.revision + 1).padStart(6, "0")}` };
  const i = session.core.innings[session.core.activeInningsIndex]!.innings;
  if (session.core.phase === "AWAITING_BOWLER" && advice.preferredBowlerId)
    return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_BOWLER", payload: { teamId: i.bowlingTeamId, bowlerId: advice.preferredBowlerId } };
  if (session.core.phase !== "READY") return fallback;
  const striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
  const plan = striker ? session.core.battingPlans[striker] : undefined;
  if (striker && ((plan?.aggression ?? 2) !== advice.aggression || (plan?.intent ?? "NORMAL") !== advice.battingIntent))
    return { ...base, actorId: `AI:${i.battingTeamId}`, kind: "SET_BATTING_PLAN", payload: { playerId: striker, aggression: advice.aggression, intent: advice.battingIntent } };
  const current = session.core.bowlingPlan;
  if (current) {
    const sheet = sheets.get(i.bowlingTeamId);
    let want = { line: current.line, length: advice.bowlingLength, effort: advice.bowlingEffort };
    if (sheet) {
      const ctx = t20DirectiveContext(session)!;
      const out = compileT20BowlingDirectives(ctx, sheet, { length: advice.bowlingLength, effort: advice.bowlingEffort, line: current.line });
      want = { line: out.line ?? current.line, length: out.length, effort: out.effort };
    }
    if (current.line !== want.line || current.length !== want.length || current.effort !== want.effort)
      return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_BOWLING_PLAN",
        payload: bowlingPlanFields({ ...current, line: want.line, length: want.length, effort: want.effort }) };
  }
  return { ...base, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } };
}

export function playGameDirectiveMatch(setup: FrozenT20Setup, sheets: ReadonlyMap<string, DirectiveSheet>): T20Session {
  let session = createT20Session(setup);
  for (let n = 0; session.core.phase !== "COMPLETE"; n += 1) {
    if (n > 4000) throw new Error("LC_T2004_DIRECTIVES_NO_PROGRESS");
    session = executeT20Command(session, gameDirectiveStep(session, sheets)).session;
  }
  return session;
}

export function playGameArm(arm: string, repeats: number, firstRepeat: number, cases = corpus.cases.length): ArmRecord[] {
  const spec = DIRECTIVE_ARMS[arm];
  if (!spec) throw new Error(`unknown arm ${arm}`);
  const records: ArmRecord[] = [];
  for (let r = firstRepeat; r < firstRepeat + repeats; r += 1) {
    for (let n = 0; n < cases; n += 1) {
      const raw = seededCase(n, r) as { seed: string };
      const setup = releaseSetupFor(raw);
      for (const side of setup.teams.map((t) => t.teamId)) {
        const session = playGameDirectiveMatch(setup, new Map([[side, spec.sheet]]));
        records.push({ seed: raw.seed, directiveTeamId: side, record: matchRecord(session, raw.seed) });
      }
    }
    console.error(`${arm} (game compiler, ${EXHIBITION_T20_MODEL_ID}): repeat ${r} done, ${records.length} matches`);
  }
  return records;
}

const isMain = process.argv[1]?.endsWith("t2004-directives-measure.ts");
if (isMain) {
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const [out, arm] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!out || !arm) throw new Error("usage: t2004-directives-measure.ts <out.json> <arm> [--repeats=5] [--first-repeat=0]");
  const repeats = Number(flag("repeats") ?? 5), first = Number(flag("first-repeat") ?? 0);
  const records = playGameArm(arm, repeats, first);
  const spec = DIRECTIVE_ARMS[arm]!;
  writeFileSync(out, JSON.stringify({
    version: "LC_T20_04_DIRECTIVE_ARM_V1", arm, area: spec.area, description: spec.description, model: EXHIBITION_T20_MODEL_ID,
    compiler: "LC_T20_DIRECTIVE_COMPILER_V1 (ADR 049 orders)", captain: "LC_T20_TACTICAL_CAPTAIN_V6", repeats, firstRepeat: first,
    matches: records.length, records,
  }));
}
