/**
 * P1 item 3, stage 1 measurement: play one arm and write its per-match records (td-game.ts matchRecord), for
 * td7-summary.ts to pair with its baseline.
 *
 *   node --import tsx scripts/tactical-directives/td7-measure.ts <out.json> <arm> [--model=calibrated-t20-03] [--repeats=5]
 *
 * Arms:
 * - baseline-v6, baseline-v7: the same captain on both sides, each seed once (the pairing baselines);
 * - v7-vs-v6: V7 on one side and V6 on the other, each seed twice (V7 on each side), paired with baseline-v6;
 * - every other arm: V7 on both sides, the arm's orders in place of V7's own on one side, each seed twice, paired with
 *   baseline-v7.
 * Deterministic: the same command writes the same file. MEASUREMENT ONLY.
 */
import { writeFileSync } from "node:fs";
import { EMPTY_DIRECTIVE_SHEET, type DirectiveSheet } from "@lcxxvi/contracts";
import { corpus, matchRecord, MODELS, seededCase, setupFor, type ModelChoice } from "./td-game.js";
import { playCaptainsMatch, V6, V7, v7With, type SideCaptain } from "./td7-game.js";
import type { ArmRecord } from "./td-measure.js";
import type { FrozenT20Setup } from "@lcxxvi/simulation";

type SheetFor = (setup: FrozenT20Setup, teamId: string) => DirectiveSheet;
const sheet = (s: Partial<DirectiveSheet>): DirectiveSheet => ({ ...EMPTY_DIRECTIVE_SHEET, ...s });
const order = (setup: FrozenT20Setup, teamId: string) => setup.teams.find((t) => t.teamId === teamId)!.playerIds;
const bowlersOf = (setup: FrozenT20Setup, teamId: string) => {
  const team = setup.teams.find((t) => t.teamId === teamId)!;
  return team.xi.filter((p) => p.bowlingStyle && p.playerId !== team.keeperId).map((p) => p.playerId);
};
const each = <T,>(ids: readonly string[], value: T): Record<string, T> => Object.fromEntries(ids.map((id) => [id, value]));

export const ARMS7: Record<string, { area: string; description: string; kind: "baseline" | "captain" | "directive"; sheet?: SheetFor; captain?: SideCaptain }> = {
  "baseline-v6": { area: "None", description: "Captain V6 on both sides", kind: "baseline", captain: V6 },
  "baseline-v7": { area: "None", description: "Captain V7 on both sides", kind: "baseline", captain: V7 },
  "v7-vs-v6": { area: "Captain", description: "Captain V7 on one side, V6 on the other", kind: "captain" },
  "target-fifth": { area: "Batting: target a bowler", description: "Every batter +1 aggression against their fifth bowler (last over excepted)", kind: "directive",
    sheet: () => sheet({ target: { bowler: "FIFTH_BOWLER", boost: 1 } }) },
  "see-off-strongest": { area: "Batting: see a bowler off", description: "Every batter -1 aggression against their strongest bowler (last over excepted)", kind: "directive",
    sheet: () => sheet({ seeOff: { bowler: "STRONGEST_BOWLER", drop: 1 } }) },
  "tempo-anchor-top3": { area: "Batting: tempo", description: "Batters 1 to 3 Anchor (aggression 1, 2, 3 by phase)", kind: "directive",
    sheet: (s, t) => sheet({ batters: each(order(s, t).slice(0, 3), { tempo: { role: "ANCHOR", levels: [1, 2, 3] } }) }) },
  "tempo-finisher-5to7": { area: "Batting: tempo", description: "Batters 5 to 7 Finisher (aggression 2, 3, 4 by phase)", kind: "directive",
    sheet: (s, t) => sheet({ batters: each(order(s, t).slice(4, 7), { tempo: { role: "FINISHER", levels: [2, 3, 4] } }) }) },
  "rotate-all": { area: "Batting: strike", description: "Every batter rotates the strike (intent ROTATE)", kind: "directive",
    sheet: (s, t) => sheet({ batters: each(order(s, t), { strike: "ROTATE" }) }) },
  "farm-top4": { area: "Batting: strike", description: "Batters 1 to 4 farm the strike (a weaker partner rotates)", kind: "directive",
    sheet: (s, t) => sheet({ batters: each(order(s, t).slice(0, 4), { strike: "FARM" }) }) },
  "spell-save-death": { area: "Bowling: spell", description: "Every bowler conserve, normal, maximum by phase", kind: "directive",
    sheet: (s, t) => sheet({ bowlers: each(bowlersOf(s, t), { spell: ["CONSERVE", "NORMAL", "MAXIMUM"] }) }) },
  "spell-flat-out": { area: "Bowling: spell", description: "Every bowler maximum effort throughout", kind: "directive",
    sheet: (s, t) => sheet({ bowlers: each(bowlersOf(s, t), { spell: ["MAXIMUM", "MAXIMUM", "MAXIMUM"] }) }) },
  "short-one-every-over": { area: "Bowling: short balls", description: "Every bowler one short ball an over, ball 4, all phases", kind: "directive",
    sheet: (s, t) => sheet({ bowlers: each(bowlersOf(s, t), { shortBalls: { perOver: 1, ball: 4 } }) }) },
  "short-none": { area: "Bowling: short balls", description: "No short balls from any bowler", kind: "directive",
    sheet: (s, t) => sheet({ bowlers: each(bowlersOf(s, t), { shortBalls: { perOver: 0, ball: 4 } }) }) },
};

export function playArm7(arm: string, model: ModelChoice, repeats: number, cases = corpus.cases.length): ArmRecord[] {
  const spec = ARMS7[arm];
  if (!spec) throw new Error(`unknown arm ${arm}`);
  const out: ArmRecord[] = [];
  for (let r = 0; r < repeats; r += 1) {
    for (let n = 0; n < cases; n += 1) {
      const raw = seededCase(n, r);
      const setup = setupFor(raw, model);
      const teams = setup.teams.map((t) => t.teamId);
      if (spec.kind === "baseline") {
        const sides = new Map(teams.map((t) => [t, spec.captain!] as const));
        out.push({ seed: raw.seed, directiveTeamId: null, record: matchRecord(playCaptainsMatch(setup, sides), raw.seed) });
        continue;
      }
      for (const side of teams) {
        const sides = new Map<string, SideCaptain>(teams.map((t) => [t, spec.kind === "captain" ? (t === side ? V7 : V6) : (t === side ? v7With(spec.sheet!(setup, t)) : V7)] as const));
        out.push({ seed: raw.seed, directiveTeamId: side, record: matchRecord(playCaptainsMatch(setup, sides), raw.seed) });
      }
    }
  }
  return out;
}

const isMain = process.argv[1]?.endsWith("td7-measure.ts");
if (isMain) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const [outPath, arm] = args;
  if (!outPath || !arm) throw new Error("usage: td7-measure.ts <out.json> <arm> [--model=] [--repeats=] [--cases=]");
  const model = (flag("model") ?? "calibrated-t20-03") as ModelChoice;
  if (!(MODELS as readonly string[]).includes(model)) throw new Error(`unknown model ${model}`);
  const repeats = Number(flag("repeats") ?? 5), cases = Number(flag("cases") ?? corpus.cases.length);
  const records = playArm7(arm, model, repeats, cases);
  const spec = ARMS7[arm]!;
  writeFileSync(outPath, JSON.stringify({ version: "LC_TACTICAL_DIRECTIVES_STAGE1_MEASURE_V1", arm, area: spec.area, description: spec.description, model,
    captains: spec.kind === "baseline" ? (spec.captain === V6 ? "V6 both" : "V7 both") : spec.kind === "captain" ? "V7 against V6" : "V7 with the arm's orders against V7",
    repeats, matches: records.length, records }) + "\n");
  console.error(`${arm} ${model}: ${records.length} matches -> ${outPath}`);
}
