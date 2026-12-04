/**
 * ADR 049: A4, A5, A6 and A7 re-measured through the GAME's directive compiler on the released calibrated-t20-04 path
 * (t2004-directives-measure.ts), paired with round 4's baseline, and each arm compared match by match with round 4's
 * research arm.
 *
 *   node --import tsx scripts/stage-c/t2004/t2004-directives-summary.ts <game-dir> <round4-raw-dir> <out.json>
 *
 * <game-dir> holds game-<arm>.json for each arm; <round4-raw-dir> holds round 4's cand-baseline.json and its final arm
 * files (docs/pavilion/stage-c/c6-t2004-r4/dominance-summary.json names them). The tests are round 4's
 * (t2004-r2-summary.ts `dominanceTests`). Deterministic.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { canonicalJson } from "@lcxxvi/contracts";
import { summariseArm } from "../../tactical-directives/td-summary.js";
import type { ArmRecord } from "../../tactical-directives/td-measure.js";
import { dominanceTests } from "./t2004-r2-summary.js";

type ArmFile = { arm: string; area: string; description: string; model: string; matches: number; records: ArmRecord[] };
const ARMS = ["line-off", "line-leg", "death-yorkers-all", "death-yorkers-none"] as const;
/** Round 4's final arm files (dominance-summary.json, final.arms). */
const ROUND4: Record<(typeof ARMS)[number], string> = {
  "line-off": "step1-line-off-rc1500.json",
  "line-leg": "cand-line-leg.json",
  "death-yorkers-all": "step1-death-yorkers-all.json",
  "death-yorkers-none": "cand-death-yorkers-none.json",
};

const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as ArmFile;
const key = (r: ArmRecord) => `${r.seed}|${r.directiveTeamId}`;

/** How many of the game arm's matches end exactly as round 4's research arm's same match (seed and side). */
function sameAsResearch(game: ArmFile, research: ArmFile) {
  const theirs = new Map(research.records.map((r) => [key(r), canonicalJson(r.record)] as const));
  let identical = 0, differ = 0, missing = 0, sameWinner = 0;
  const researchWinner = new Map(research.records.map((r) => [key(r), r.record.winner] as const));
  for (const r of game.records) {
    const t = theirs.get(key(r));
    if (t === undefined) { missing += 1; continue; }
    if (t === canonicalJson(r.record)) identical += 1; else differ += 1;
    if (researchWinner.get(key(r)) === r.record.winner) sameWinner += 1;
  }
  return { identical, differ, notInResearch: missing, sameWinner };
}

const isMain = process.argv[1]?.endsWith("t2004-directives-summary.ts");
if (isMain) {
  const [gameDir, r4Dir, out] = process.argv.slice(2);
  if (!gameDir || !r4Dir || !out) throw new Error("usage: t2004-directives-summary.ts <game-dir> <round4-raw-dir> <out.json>");
  const baseline = read(`${r4Dir}/cand-baseline.json`);
  const arms = Object.fromEntries(ARMS.map((arm) => {
    const path = `${gameDir}/game-${arm}.json`;
    if (!existsSync(path)) return [arm, null];
    const game = read(path);
    return [arm, { file: `game-${arm}.json against cand-baseline.json`, ...summariseArm(game, baseline),
      againstRound4: { file: ROUND4[arm], ...sameAsResearch(game, read(`${r4Dir}/${ROUND4[arm]}`)) } }];
  })) as Record<(typeof ARMS)[number], (ReturnType<typeof summariseArm> & { file: string; againstRound4: ReturnType<typeof sameAsResearch> }) | null>;
  const acceptance = dominanceTests(arms);
  writeFileSync(out, JSON.stringify({
    version: "LC_T20_04_DIRECTIVES_DOMINANCE_V1", decision: "ADR 049", model: "calibrated-t20-04", captain: "LC_T20_TACTICAL_CAPTAIN_V6",
    compiler: "LC_T20_DIRECTIVE_COMPILER_V1 with the ADR 049 orders (@lcxxvi/ai compileT20BowlingDirectives)",
    design: "corpus seeds x repeats 0 to 4 on the released path; each arm plays every seed twice (the orders on each side), paired with round 4's baseline match of the same seed (cand-baseline.json, which the release reproduced ball for ball)",
    tests: {
      A4: "death-yorkers-all: mean paired change in match points at or below 0",
      A5: "death-yorkers-none: 95% interval of the paired change in match points not wholly above 0",
      A6: "line-off: the interval contains 0, and wickets taken and runs conceded are both up",
      A7: "line-leg: the interval not wholly above 0",
    },
    arms, acceptance,
  }, null, 2) + "\n");
  for (const [name, x] of Object.entries(arms)) if (x) console.log(`${name}: points ${JSON.stringify(x.pairedChange.matchPoints)} wickets ${JSON.stringify(x.pairedChange.wicketsTaken)} runs ${JSON.stringify(x.pairedChange.runsAgainst)} round4 ${JSON.stringify(x.againstRound4)}`);
  console.log(JSON.stringify(acceptance));
}
