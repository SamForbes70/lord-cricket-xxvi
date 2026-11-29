/**
 * Rollout step 2: finds fixed seeds for the two tied T20 scenario challenges on the calibrated gameplay model. For each
 * team pair it plays seeds `lc-tie-c03-<n>` with the engine's own fixture autopilot to the end, as the worker's scenario
 * start does (scenario-runtime.ts, with the scenario pack's eleven), keeps only the matches the autopilot finishes tied,
 * and prints each tie's state at the original challenge's checkpoint (second innings, the same legal ball). The seeds
 * whose situation is closest to the synthetic-alpha-01 original are copied into packages/data/src/scenario-pack.ts by
 * hand and checked there by tests/unit/scenario-mode-stage12.test.ts.
 *
 * Usage: node --import tsx scripts/rollout/tie-seed-search.ts <pair: 03-06|01-02> <from> <to>
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GAMEPLAY_T20_MODEL_ID, executeT20Command, fixtureAutopilotStep, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { describeScenarioCheckpoint, playToScenarioCheckpoint, scenarioPackEleven } from "../../apps/web/src/match/scenario-runtime.js";

const root = resolve(import.meta.dirname, "../..");
const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
const manifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8"));

// t20-super-over-decider: team-03 v team-06 at ground-03, checkpoint at 108 legal balls of the chase.
// t20-six-to-defend: team-01 v team-02 at ground-01, checkpoint at 102 legal balls of the chase.
const PAIRS = {
  "03-06": { teamIds: ["team-03", "team-06"], groundId: "ground-03", legalBalls: 108 },
  "01-02": { teamIds: ["team-01", "team-02"], groundId: "ground-01", legalBalls: 102 },
} as const;
const pair = PAIRS[process.argv[2] as keyof typeof PAIRS];
if (!pair) throw new Error("USAGE: tie-seed-search.ts <03-06|01-02> <from> <to>");
const from = Number(process.argv[3] ?? 1), to = Number(process.argv[4] ?? 500);
let ties = 0;
for (let n = from; n <= to; n += 1) {
  const seed = `lc-tie-c03-${n}`;
  const ctl = createMatchController(worldBytes, manifest, () => seed, () => ({ gameId: "game-tie-search", matchId: "human-t20" }));
  const catalog = ctl.currentResponse("ui-0").catalog!;
  const pick = (id: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === id)!);
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20",
    selections: [pick(pair.teamIds[0]), pick(pair.teamIds[1])], groundId: pair.groundId, model: GAMEPLAY_T20_MODEL_ID });
  if (started.error) throw new Error(started.error);
  const start = ctl.snapshot() as T20Session;
  let end = start;
  while (end.core.phase !== "COMPLETE") end = executeT20Command(end, fixtureAutopilotStep(end)).session;
  if (end.core.result?.kind !== "TIE") continue;
  ties += 1;
  let checkpoint: unknown = "unreached";
  try {
    checkpoint = describeScenarioCheckpoint(playToScenarioCheckpoint(start, { inningsIndex: 1, legalBalls: pair.legalBalls }), 1, pair.legalBalls);
  } catch { /* the chase ended before the checkpoint */ }
  console.log(`${seed} TIE first=${end.core.innings[0]!.innings.runs}/${end.core.innings[0]!.innings.wickets} checkpoint=${JSON.stringify(checkpoint)}`);
}
console.log(`done ${from}-${to} ties=${ties}`);
