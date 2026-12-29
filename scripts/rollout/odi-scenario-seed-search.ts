/**
 * One-day rollout, remaining paths (docs/decisions/ADR-047-GAMEPLAY-MODEL-ONE-DAY-REMAINING.md): finds fixed seeds for
 * the four one-day scenario challenges on the one-day gameplay model (calibrated-odi-01). As the T20 searches of rollout
 * step 2 did (scenario-seed-search.ts, tie-seed-search.ts), it plays seeds `lc-scenario-odi-c01-<n>` exactly as the
 * worker's scenario start does (scenario-runtime.ts: the scenario pack's eleven, a START naming the model, then the
 * fast-forward, which for a one-day challenge on the model is the one-day autopilot V2) to the end of the match, and
 * prints every second-innings moment whose situation matches a challenge's shape: the same teams, ground and batting
 * side, and a runs-needed and wickets-in-hand window around the synthetic-alpha-01 original, within a window of balls
 * bowled. For the two tied challenges only matches the autopilot finishes tied are kept. Nothing is written; the chosen
 * seeds and checkpoints are copied into packages/data/src/scenario-pack.ts by hand and checked there by
 * tests/unit/scenario-mode-stage12.test.ts.
 *
 * Usage: node --import tsx scripts/rollout/odi-scenario-seed-search.ts <pair: 02-05|01-02|05-08> <from> <to> [--dump]
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GAMEPLAY_ODI_MODEL_ID, executeODICommand, odiFixtureAutopilotStepV2, type ODISession } from "@lcxxvi/simulation";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { scenarioPackEleven } from "../../apps/web/src/match/scenario-runtime.js";

const root = resolve(import.meta.dirname, "../..");
const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
const manifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8"));

type Target = {
  scenarioId: string;
  battingTeamId: string;
  /** Balls bowled in the chase at the checkpoint (inclusive window). */
  balls: [number, number];
  need: [number, number];
  wicketsDown: [number, number];
  tie: boolean;
};
// The windows hold each original's arithmetic: runs needed, wickets down and (roughly) balls left at the checkpoint.
const PAIRS: Record<string, { teamIds: [string, string]; groundId: string; targets: Target[] }> = {
  "02-05": {
    teamIds: ["team-02", "team-05"],
    groundId: "ground-02",
    targets: [
      // Lower-order rescue: 59 for 7 after 17 overs chasing 91 (32 needed, 3 in hand, 198 balls left).
      { scenarioId: "odi-tail-rescue", battingTeamId: "team-02", balls: [60, 240], need: [24, 40], wicketsDown: [7, 7], tie: false },
      // Ten runs, two wickets: 134 for 8 after 40 overs chasing 144 (10 needed, 2 in hand, 60 balls left).
      { scenarioId: "odi-last-ten", battingTeamId: "team-02", balls: [180, 270], need: [7, 13], wicketsDown: [8, 8], tie: false },
    ],
  },
  "01-02": {
    teamIds: ["team-01", "team-02"],
    groundId: "ground-01",
    // Cup final, three wickets: 65 for 7 after 22 overs chasing 75 (10 needed, 3 in hand), the autopilot finishes tied.
    targets: [{ scenarioId: "odi-cup-final-defence", battingTeamId: "team-02", balls: [60, 290], need: [7, 14], wicketsDown: [6, 8], tie: true }],
  },
  "05-08": {
    teamIds: ["team-05", "team-08"],
    groundId: "ground-05",
    // Cup final, the tail's turn: 45 for 7 after 11 overs chasing 66 (21 needed, 3 in hand), the autopilot finishes tied.
    targets: [{ scenarioId: "odi-cup-final-chase", battingTeamId: "team-08", balls: [36, 290], need: [15, 27], wicketsDown: [6, 8], tie: true }],
  },
};

const pair = PAIRS[process.argv[2] ?? ""];
if (!pair) throw new Error("USAGE: odi-scenario-seed-search.ts <02-05|01-02|05-08> <from> <to>");
const from = Number(process.argv[3] ?? 1), to = Number(process.argv[4] ?? 200);
let ties = 0;
for (let n = from; n <= to; n += 1) {
  const seed = `lc-scenario-odi-c01-${n}`;
  const ctl = createODIMatchController(worldBytes, manifest, () => seed, () => ({ gameId: "game-seed-search", matchId: "human-odi" }));
  const catalog = ctl.currentResponse("ui-0").catalog!;
  const pick = (id: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === id)!);
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "ODI",
    selections: [pick(pair.teamIds[0]), pick(pair.teamIds[1])], groundId: pair.groundId, model: GAMEPLAY_ODI_MODEL_ID, scenario: true });
  if (started.error) throw new Error(started.error);
  let s = ctl.snapshot() as ODISession;
  // The first moment the chase has at least b legal balls, as scenarioCheckpointReached defines it.
  const firstAt = new Map<number, { legalBalls: number; revision: number; runs: number; wickets: number; target: number; batting: string }>();
  while (s.core.phase !== "COMPLETE") {
    s = executeODICommand(s, odiFixtureAutopilotStepV2(s)).session;
    if (s.core.phase === "COMPLETE" || s.core.activeInningsIndex !== 1) continue;
    const i = s.core.innings[1]!.innings;
    if (!firstAt.has(i.legalBalls)) firstAt.set(i.legalBalls, { legalBalls: i.legalBalls, revision: s.revision, runs: i.runs, wickets: i.wickets, target: i.targetToWin ?? 0, batting: i.battingTeamId });
  }
  const r = s.core.result!;
  if (r.kind === "TIE") ties += 1;
  const first = `${s.core.innings[0]!.innings.runs}/${s.core.innings[0]!.innings.wickets}`;
  const second = s.core.innings[1]!.innings;
  // --dump: every chase moment, "balls:runs:wickets:revision", for filtering offline (either side batting second).
  if (process.argv.includes("--dump"))
    console.log(`T ${seed} ${second.battingTeamId} ${r.kind} ${[...firstAt.values()].map((c) => `${c.legalBalls}:${c.runs}:${c.wickets}:${c.revision}`).join(",")} target=${second.targetToWin}`);
  console.log(`# ${seed} first=${s.core.innings[0]!.innings.battingTeamId}:${first} second=${second.battingTeamId}:${second.runs}/${second.wickets}@${second.legalBalls} ${r.kind}:${r.winnerTeamId ?? ""}`);
  for (const t of pair.targets) {
    if (t.tie !== (r.kind === "TIE")) continue;
    for (const c of firstAt.values()) {
      if (c.batting !== t.battingTeamId || c.legalBalls < t.balls[0] || c.legalBalls > t.balls[1]) continue;
      const need = c.target - c.runs;
      if (need < t.need[0] || need > t.need[1] || c.wickets < t.wicketsDown[0] || c.wickets > t.wicketsDown[1]) continue;
      console.log(`${t.scenarioId} ${seed} first=${first} at=${JSON.stringify(c)} need=${need} autopilot=${r.kind}:${r.winnerTeamId ?? ""}`);
    }
  }
}
console.log(`done ${from}-${to} ties=${ties}`);
