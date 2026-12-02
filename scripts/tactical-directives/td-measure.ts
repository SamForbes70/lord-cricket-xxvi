/**
 * P1 item 3 (granular tactical directives), measurement stage: play one arm and write its per-match records.
 *
 * RESEARCH ONLY: read-only towards every game file. Each arm holds one directive sheet on one side; the other side, and
 * everything else, is the current tactical captain (LC_T20_TACTICAL_CAPTAIN_V6) with the suggested eleven. Every corpus
 * seed is played twice, the directive on each side in turn, so team strength, toss and seed cancel. The baseline arm
 * plays each seed once with no directive; td-summary.ts pairs every directive match with the baseline match of the same
 * seed, which shares its random addresses ball for ball until the plans diverge (common random numbers).
 *
 *   node --import tsx scripts/tactical-directives/td-measure.ts <out.json> <arm> [--model=calibrated-t20-03|synthetic-alpha-01]
 *        [--repeats=N] [--first-repeat=F]
 *
 * Deterministic: the same command writes the same file (no wall-clock time in it).
 */
import { writeFileSync } from "node:fs";
import { TD_RESEARCH_VERSION, type DirectiveSheet } from "./directives.js";
import { corpus, matchRecord, MODELS, playMatch, seededCase, setupFor, type MatchRecord, type ModelChoice } from "./td-game.js";

export const ARMS: Record<string, { area: string; description: string; sheet: DirectiveSheet | null }> = {
  baseline: { area: "None", description: "The tactical captain on both sides, no directive", sheet: null },
  "target-fifth": {
    area: "Batting: target a bowler",
    description: "Every batter plays one aggression level above the captain's against the opposition's fifth bowler (the weakest of its five most skilled, by public skill); last over unchanged",
    sheet: { batting: { target: "FIFTH_BOWLER", boost: 1, seeOff: null, drop: 0 }, bowling: null },
  },
  "target-fifth-see-off-best": {
    area: "Batting: target a bowler",
    description: "As target-fifth, and one level below the captain's against the opposition's strongest bowler",
    sheet: { batting: { target: "FIFTH_BOWLER", boost: 1, seeOff: "STRONGEST", drop: 1 }, bowling: null },
  },
  "line-off": {
    area: "Bowling: line",
    description: "Every ball on the off-stump line (the engine holds stumps unless told otherwise); the captain's length and effort",
    sheet: { batting: null, bowling: { line: "OFF", deathYorkers: null } },
  },
  "line-leg": {
    area: "Bowling: line",
    description: "Every ball on the leg-stump line; the captain's length and effort",
    sheet: { batting: null, bowling: { line: "LEG", deathYorkers: null } },
  },
  "death-yorkers-all": {
    area: "Bowling: death length",
    description: "Overs 16 to 20, pace: a yorker every ball at the captain's effort (the captain bowls two or three an over)",
    sheet: { batting: null, bowling: { line: null, deathYorkers: "ALL" } },
  },
  "death-yorkers-none": {
    area: "Bowling: death length",
    description: "Overs 16 to 20, pace: the captain's yorkers bowled at a good length instead, the rest of its plan unchanged",
    sheet: { batting: null, bowling: { line: null, deathYorkers: "NONE" } },
  },
};

export type ArmRecord = { seed: string; directiveTeamId: string | null; record: MatchRecord };

export function playArm(arm: string, model: ModelChoice, repeats: number, firstRepeat: number, cases = corpus.cases.length): ArmRecord[] {
  const spec = ARMS[arm];
  if (!spec) throw new Error(`unknown arm ${arm}`);
  const out: ArmRecord[] = [];
  for (let r = firstRepeat; r < firstRepeat + repeats; r += 1) {
    for (let n = 0; n < cases; n += 1) {
      const raw = seededCase(n, r);
      const setup = setupFor(raw, model);
      const teams = setup.teams.map((t) => t.teamId);
      const sides = spec.sheet ? teams : [null];
      for (const side of sides) {
        const sheets = new Map(side && spec.sheet ? [[side, spec.sheet] as const] : []);
        out.push({ seed: raw.seed, directiveTeamId: side, record: matchRecord(playMatch(setup, sheets), raw.seed) });
      }
    }
  }
  return out;
}

const isMain = process.argv[1]?.endsWith("td-measure.ts");
if (isMain) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const [outPath, arm] = args;
  if (!outPath || !arm) throw new Error("usage: td-measure.ts <out.json> <arm> [--model=] [--repeats=] [--first-repeat=]");
  const model = (flag("model") ?? "calibrated-t20-03") as ModelChoice;
  if (!(MODELS as readonly string[]).includes(model)) throw new Error(`unknown model ${model}`);
  const repeats = Number(flag("repeats") ?? 5), firstRepeat = Number(flag("first-repeat") ?? 0);
  if (!Number.isInteger(repeats) || repeats < 1 || !Number.isInteger(firstRepeat) || firstRepeat < 0) throw new Error("bad --repeats or --first-repeat");
  const records = playArm(arm, model, repeats, firstRepeat);
  writeFileSync(outPath, JSON.stringify({ version: TD_RESEARCH_VERSION, arm, ...ARMS[arm], model, captain: "LC_T20_TACTICAL_CAPTAIN_V6",
    repeats, firstRepeat, matches: records.length, records }) + "\n");
  console.error(`${arm} ${model}: ${records.length} matches -> ${outPath}`);
}
