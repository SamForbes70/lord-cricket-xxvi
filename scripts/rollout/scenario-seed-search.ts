/**
 * Rollout step 2 (docs/GAMEPLAY_MODEL_V2_2026-11-29.md): finds fixed seeds for the T20 scenario challenges on the
 * calibrated gameplay model. For each challenge it plays seeds `lc-scenario-t20-c03-<n>` with the engine's own fixture
 * autopilot, exactly as the worker does (scenario-runtime.ts), to the challenge's checkpoint, and prints the seeds whose
 * situation matches the challenge's shape: the same teams, ground, innings, balls left, and a runs-needed and
 * wickets-in-hand window around the synthetic-alpha-01 original. Nothing is written; the chosen seeds are copied into
 * packages/data/src/scenario-pack.ts by hand and checked there by tests/unit/scenario-mode-stage12.test.ts.
 *
 * Usage: node --import tsx scripts/rollout/scenario-seed-search.ts [maxSeeds]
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

type Target = {
  scenarioId: string;
  teamIds: [string, string];
  groundId: string;
  battingTeamId: string;
  legalBalls: number;
  need: [number, number];
  wicketsDown: [number, number];
};
// The windows hold each original's arithmetic: runs needed from the balls left, and wickets down at the checkpoint.
const TARGETS: Target[] = [
  { scenarioId: "t20-death-overs-chase", teamIds: ["team-03", "team-06"], groundId: "ground-03", battingTeamId: "team-03", legalBalls: 96, need: [20, 28], wicketsDown: [4, 6] },
  { scenarioId: "t20-tail-end-chase", teamIds: ["team-03", "team-06"], groundId: "ground-03", battingTeamId: "team-06", legalBalls: 90, need: [40, 54], wicketsDown: [6, 8] },
  { scenarioId: "t20-defend-55", teamIds: ["team-03", "team-06"], groundId: "ground-03", battingTeamId: "team-06", legalBalls: 90, need: [48, 62], wicketsDown: [3, 5] },
  { scenarioId: "t20-defend-19", teamIds: ["team-03", "team-06"], groundId: "ground-03", battingTeamId: "team-06", legalBalls: 90, need: [15, 23], wicketsDown: [3, 5] },
];

const maxSeeds = Number(process.argv[2] ?? 400);
const found: Record<string, string[]> = Object.fromEntries(TARGETS.map((t) => [t.scenarioId, []]));
for (let n = 1; n <= maxSeeds; n += 1) {
  const seed = `lc-scenario-t20-c03-${n}`;
  const ctl = createMatchController(worldBytes, manifest, () => seed, () => ({ gameId: "game-seed-search", matchId: "human-t20" }));
  const catalog = ctl.currentResponse("ui-0").catalog!;
  const pick = (id: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === id)!);
  // Every target uses team-03 v team-06 at ground-03, so one start per seed serves them all.
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20", selections: [pick("team-03"), pick("team-06")], groundId: "ground-03", model: GAMEPLAY_T20_MODEL_ID });
  if (started.error) throw new Error(started.error);
  const start = ctl.snapshot() as T20Session;
  for (const target of TARGETS) {
    let at: T20Session;
    try { at = playToScenarioCheckpoint(start, { inningsIndex: 1, legalBalls: target.legalBalls }) as T20Session; }
    catch { continue; }
    const c = describeScenarioCheckpoint(at, 1, target.legalBalls);
    if (c.battingTeamId !== target.battingTeamId || c.targetToWin === null) continue;
    const need = c.targetToWin - c.runs;
    if (need < target.need[0] || need > target.need[1] || c.wickets < target.wicketsDown[0] || c.wickets > target.wicketsDown[1]) continue;
    // The autopilot's own finish, for information only: the player decides the rest.
    let end = at;
    while (end.core.phase !== "COMPLETE") end = executeT20Command(end, fixtureAutopilotStep(end)).session;
    const r = end.core.result!;
    found[target.scenarioId]!.push(`${seed} ${JSON.stringify(c)} first=${end.core.innings[0]!.innings.runs}/${end.core.innings[0]!.innings.wickets} autopilot=${r.kind}:${r.winnerTeamId ?? ""}`);
  }
}
for (const [id, lines] of Object.entries(found)) {
  console.log(`${id}: ${lines.length}`);
  for (const line of lines) console.log(`  ${line}`);
}
