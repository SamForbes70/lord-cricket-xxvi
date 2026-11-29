/**
 * Stage C slice C8 (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md): how often the side the player manages wins
 * from situations like each T20 scenario challenge's, on the model the challenge is played on.
 *
 * The repository has no difficulty measurement or rule: the labels (STANDARD, HARD, ELITE) were set by hand in Stage 12
 * and kept by rollout step 2. This script measures with the scenario seed searches' own harness
 * (scripts/rollout/scenario-seed-search.ts and tie-seed-search.ts): each match starts exactly as the worker starts a
 * scenario (the controller's START with the scenario pack's eleven, `model` for a V2 challenge) and is played to the end
 * by the engine's fixture autopilot. A seed counts for a challenge when its second innings reaches the challenge's
 * checkpoint ball with the same side batting, runs needed within 3 of the challenge's and wickets down within 1. The
 * measure is the share of those matches the player's side wins outright (a tie does not complete a challenge), with a
 * 95% Wilson interval, and, for comparison, the in-model chase win chance at the exact checkpoint from the table of
 * the challenge's own model (match-situation.ts). The autopilot is not a player: [Inference] the rate describes how the
 * situation tends to go when neither side manages it, not how hard it is for a good captain.
 *
 *   node --import tsx scripts/rollout/scenario-difficulty.ts run <synthetic-alpha-01|calibrated-t20-03> <from> <to> <out.json>
 *   node --import tsx scripts/rollout/scenario-difficulty.ts summarise <out.json> <run.json> [run.json ...]
 *
 * `run` plays seeds `lc-c8-difficulty-<n>` (n = from to to) for both team pairings the T20 challenges use; the same
 * seeds serve both models. synthetic-alpha-01 is measured against the retired synthetic-alpha-01 definitions
 * (RETIRED_SCENARIO_PACK), calibrated-t20-03 against the current pack. Read-only: nothing in the game changes.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { RETIRED_SCENARIO_PACK, SCENARIO_PACK } from "@lcxxvi/data";
import { executeT20Command, fixtureAutopilotStep, type T20Session } from "@lcxxvi/simulation";
import { t20ChaseWinChanceRaw, t20ExpectationTableFor } from "@lcxxvi/projections";
import type { ScenarioChallenge } from "@lcxxvi/contracts";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { describeScenarioCheckpoint, scenarioPackEleven } from "../../apps/web/src/match/scenario-runtime.js";

const MODELS = ["synthetic-alpha-01", "calibrated-t20-03"] as const;
type Model = (typeof MODELS)[number];
const PAIRS = [
  { key: "03-06", teamIds: ["team-03", "team-06"], groundId: "ground-03" },
  { key: "01-02", teamIds: ["team-01", "team-02"], groundId: "ground-01" },
] as const;
const CHECK_BALLS = [90, 96, 102, 108];
const RUNS_WINDOW = 3, WICKETS_WINDOW = 1;

function challengesFor(model: Model): ScenarioChallenge[] {
  const pack = model === "synthetic-alpha-01" ? RETIRED_SCENARIO_PACK : SCENARIO_PACK;
  return pack.filter((c) => c.format === "T20" && (model === "synthetic-alpha-01" ? !("modelId" in c) : "modelId" in c && c.modelId === model));
}

type Record_ = { seed: string; pair: string; firstBatting: string; states: Record<number, { runs: number; wickets: number; targetToWin: number } | null>; result: string; winner: string | null };

function run(model: Model, from: number, to: number, out: string) {
  const root = resolve(import.meta.dirname, "../..");
  const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
  const manifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8"));
  const records: Record_[] = [];
  for (let n = from; n <= to; n += 1) {
    const seed = `lc-c8-difficulty-${n}`;
    for (const pair of PAIRS) {
      const ctl = createMatchController(worldBytes, manifest, () => seed, () => ({ gameId: "game-c8-difficulty", matchId: "human-t20" }));
      const catalog = ctl.currentResponse("ui-0").catalog!;
      const pick = (id: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === id)!);
      const started = ctl.handle({
        version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20",
        selections: [pick(pair.teamIds[0]), pick(pair.teamIds[1])], groundId: pair.groundId,
        ...(model === "synthetic-alpha-01" ? {} : { model }),
      });
      if (started.error) throw new Error(started.error);
      let s = ctl.snapshot() as T20Session;
      if (s.setup.versions.model !== model) throw new Error(`MODEL_MISMATCH ${s.setup.versions.model}`);
      const states: Record_["states"] = Object.fromEntries(CHECK_BALLS.map((b) => [b, null]));
      for (let steps = 0; s.core.phase !== "COMPLETE"; steps += 1) {
        if (steps > 5000) throw new Error("NO_PROGRESS");
        s = executeT20Command(s, fixtureAutopilotStep(s)).session;
        const l = s.core.innings[1]?.innings;
        if (s.core.activeInningsIndex === 1 && l && CHECK_BALLS.includes(l.legalBalls) && states[l.legalBalls] === null && s.core.phase !== "COMPLETE") {
          const c = describeScenarioCheckpoint(s, 1, l.legalBalls);
          if (c.targetToWin !== null) states[l.legalBalls] = { runs: c.runs, wickets: c.wickets, targetToWin: c.targetToWin };
        }
      }
      const r = s.core.result!;
      records.push({ seed, pair: pair.key, firstBatting: s.core.innings[0]!.innings.battingTeamId, states, result: r.kind, winner: r.winnerTeamId ?? null });
    }
  }
  writeFileSync(out, JSON.stringify({ version: "LC_C8_SCENARIO_DIFFICULTY_RUN_V1", model, from, to, records }) + "\n");
  console.log(JSON.stringify({ model, from, to, matches: records.length }));
}

function wilson(k: number, n: number): [number, number] | null {
  if (n === 0) return null;
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d, half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [+(100 * (centre - half)).toFixed(1), +(100 * (centre + half)).toFixed(1)];
}

function summarise(out: string, files: string[]) {
  const runs = files.map((f) => JSON.parse(readFileSync(f, "utf8")) as { model: Model; from: number; to: number; records: Record_[] });
  const byModel = MODELS.map((model) => {
    const mine = runs.filter((r) => r.model === model);
    const records = mine.flatMap((r) => r.records);
    const seeds = new Set(records.map((r) => r.seed)).size;
    const table = t20ExpectationTableFor(model)!;
    const challenges = challengesFor(model).map((c) => {
      const cp = c.checkpoint;
      const need = cp.targetToWin! - cp.runs;
      const pair = PAIRS.find((p) => p.teamIds[0] === c.teamIds[0] && p.teamIds[1] === c.teamIds[1] && p.groundId === c.groundId)!;
      const chasing = c.playerTeamId === cp.battingTeamId;
      let wins = 0, ties = 0, losses = 0;
      for (const r of records) {
        if (r.pair !== pair.key) continue;
        const st = r.states[cp.legalBalls];
        if (!st || r.firstBatting === cp.battingTeamId) continue;
        if (Math.abs(st.targetToWin - st.runs - need) > RUNS_WINDOW || Math.abs(st.wickets - cp.wickets) > WICKETS_WINDOW) continue;
        if (r.result === "WIN" && r.winner === c.playerTeamId) wins += 1;
        else if (r.result === "TIE") ties += 1;
        else losses += 1;
      }
      const matches = wins + ties + losses;
      const chase = t20ChaseWinChanceRaw(need, cp.wickets, cp.legalBalls, table);
      return {
        scenarioId: c.scenarioId, title: c.title, difficulty: c.difficulty, seed: c.seed, player: chasing ? "CHASING" : "DEFENDING",
        checkpoint: { runsNeeded: need, legalBallsLeft: 120 - cp.legalBalls, wicketsDown: cp.wickets },
        window: { runsNeeded: [need - RUNS_WINDOW, need + RUNS_WINDOW], wicketsDown: [cp.wickets - WICKETS_WINDOW, cp.wickets + WICKETS_WINDOW] },
        similarMatches: matches, playerWins: wins, ties, playerLosses: losses,
        playerWinPercent: matches ? +((100 * wins) / matches).toFixed(1) : null, playerWinPercent95: wilson(wins, matches),
        tableChancePercent: chase === null ? null : +(100 * (chasing ? chase : 1 - chase)).toFixed(1),
        table: table.version,
      };
    });
    return { model, seeds, matches: records.length, challenges };
  });
  const result = {
    version: "LC_C8_SCENARIO_DIFFICULTY_V1",
    method: "scripts/rollout/scenario-difficulty.ts: seeds lc-c8-difficulty-<n>, both pairings, worker-identical starts, fixture autopilot to the end; a match counts for a challenge when its chase reaches the checkpoint ball with the same side batting, runs needed within 3 and wickets down within 1; player wins outright, 95% Wilson interval. tableChancePercent: the in-model chase win chance at the exact checkpoint from the table of the challenge's model, from the player's side.",
    runs: runs.map((r) => ({ model: r.model, from: r.from, to: r.to, matches: r.records.length })),
    byModel,
    note: "In-model only, not real cricket. The autopilot is not a player. The difficulty labels were set by hand; no rule for them is recorded.",
  };
  writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result, null, 2));
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "run") {
  const [model, from, to, out] = rest;
  if (!(MODELS as readonly string[]).includes(model!) || !out) throw new Error("USAGE: run <model> <from> <to> <out.json>");
  run(model as Model, Number(from), Number(to), out);
} else if (mode === "summarise") {
  const [out, ...files] = rest;
  if (!out || files.length === 0) throw new Error("USAGE: summarise <out.json> <run.json> [run.json ...]");
  summarise(out, files);
} else throw new Error("USAGE: run | summarise");
