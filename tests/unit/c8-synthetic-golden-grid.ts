/**
 * Stage C slice C8: the synthetic-alpha-01 projections over a fixed grid, hashed. The same code produced the pinned
 * hashes in tests/fixtures/c8/synthetic-golden.json from main at f0e61c4 (before C8), with main's own
 * match-situation.ts, t20-expectation-table.ts, post-match-analysis.ts and post-match-analysis-v2.ts passed in, so a
 * match on synthetic-alpha-01 (or with no model recorded) is proved to get byte-identical outputs after C8.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createT20Session, executeT20Command, fixtureAutopilotStep, projectT20Scorecard, validateT20MatchSetup, type T20Session } from "@lcxxvi/simulation";
import type { T20Command } from "@lcxxvi/contracts";

export interface GridFunctions {
  likelyT20Total: (runs: number, wickets: number, legalBalls: number) => number | null;
  t20ChaseWinChance: (runsNeeded: number, wickets: number, legalBalls: number) => number | null;
  t20ChaseWinChanceRaw: (runsNeeded: number, wickets: number, legalBalls: number) => number | null;
  /** matchSituation; `extra` is merged into the input (C8 passes the recorded model there; main ignores it). */
  matchSituation: (input: never) => unknown;
  projectPostMatchAnalysisV2: (input: never) => unknown;
}

const sha = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

/** Every runs (0 to 250), wickets (0 to 10) and legal ball (0 to 120). */
export function projectionHashes(f: GridFunctions, extra: Record<string, unknown> = {}): Record<string, string> {
  const likely: (number | null)[] = [], chance: (number | null)[] = [], raw: (number | null)[] = [], situations: unknown[] = [];
  for (let runs = 0; runs <= 250; runs += 1)
    for (let wickets = 0; wickets <= 10; wickets += 1)
      for (let balls = 0; balls <= 120; balls += 1) {
        likely.push(f.likelyT20Total(runs, wickets, balls));
        chance.push(f.t20ChaseWinChance(runs, wickets, balls));
        raw.push(f.t20ChaseWinChanceRaw(runs, wickets, balls));
        if (runs % 5 === 0 && balls % 3 === 0) for (const targetToWin of [null, runs + 1, runs + 40, 180]) {
          situations.push(f.matchSituation({ format: "T20", runs, wickets, legalBalls: balls, targetToWin, lastWicket: wickets > 0 ? { runs: Math.floor(runs / 2), legalBalls: Math.floor(balls / 2) } : null,
            partnershipKnown: true, matchComplete: false, ...extra } as never));
        }
      }
  return { likelyT20Total: sha(likely), t20ChaseWinChance: sha(chance), t20ChaseWinChanceRaw: sha(raw), matchSituation: sha(situations) };
}

/** A synthetic-alpha-01 match, the fixture autopilot on both sides, team-01's picks sent as the player's, one plan change. */
export function syntheticManagedMatch(): T20Session {
  const setup = validateT20MatchSetup(JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8")),
    readFileSync("packages/data/worlds/fictional-eight-01.json"),
    JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")));
  const user = setup.teams[0].teamId;
  let s = createT20Session(setup);
  let planned = false;
  while (s.core.phase !== "COMPLETE") {
    let command = fixtureAutopilotStep(s) as T20Command;
    if (command.actorId === `AI:${user}`) command = { ...command, actorId: `USER:${user}` } as T20Command;
    const inn = s.core.innings[s.core.activeInningsIndex];
    if (!planned && s.core.phase === "READY" && inn && inn.innings.battingTeamId === user && inn.innings.legalBalls === 30) {
      s = executeT20Command(s, { commandId: `plan-${s.revision + 1}`, expectedRevision: s.revision, actorId: `USER:${user}`, kind: "SET_BATTING_PLAN",
        payload: { playerId: inn.innings.northBatterId!, aggression: 4, intent: "NORMAL" } }).session;
      planned = true;
      continue;
    }
    s = executeT20Command(s, command).session;
  }
  return s;
}

/** The V2 analysis of that match with the model recorded as synthetic-alpha-01, as nothing, and as calibrated-t20-01. */
export function postMatchHashes(project: GridFunctions["projectPostMatchAnalysisV2"]): Record<string, string> {
  const s = syntheticManagedMatch();
  const input = {
    events: s.events, commands: s.commands, scorecard: projectT20Scorecard(s),
    teams: s.setup.teams.map((t) => ({ teamId: t.teamId, playerIds: [...t.playerIds] })),
    suggestedXi: { [s.setup.teams[0].teamId]: [...s.setup.teams[0].playerIds] },
    names: Object.fromEntries(s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.name]))),
    teamNames: Object.fromEntries(s.setup.teams.map((t) => [t.teamId, `Team ${t.teamId}`])),
    recordedVersions: { model: s.setup.versions.model, modelHash: s.setup.versions.modelHash, rules: s.setup.versions.rules },
    buildCaptain: { captain: "LC_T20_TACTICAL_CAPTAIN_V6", battingPolicy: "LC_T20_BATTING_POLICY_V3" },
  };
  return {
    recordedSynthetic: sha(project(input as never)),
    recordedNone: sha(project({ ...input, recordedVersions: null } as never)),
    recordedCalibrated01: sha(project({ ...input, recordedVersions: { ...input.recordedVersions, model: "calibrated-t20-01" } } as never)),
  };
}
