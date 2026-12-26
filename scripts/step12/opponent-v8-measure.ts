/**
 * Owner item 283 (docs/pavilion/step12/OPPONENT_CHASE_V8.md): plays each T20 first innings once with today's opponent
 * captain on both sides, then the same chase under each captain, through the game's own proposal path
 * (proposeOpponentT20Command, asked before every ball).
 *
 *   node --import tsx scripts/step12/opponent-v8-measure.ts exhibition <tag> <first repeat> <last repeat> <out.json> <arms>
 *   node --import tsx scripts/step12/opponent-v8-measure.ts career <seed prefix> <first season> <last season> <out.json> <arms>
 *
 * Arms, comma separated: now, A, B (the chasing captain, against today's captain); now-aware (today's captain with the
 * match-aware option); now-d, A-d, B-d (against a side left at the match screen's defaults). `exhibition` is
 * calibrated-t20-04 and captain V7; `career` is calibrated-t20-03 and captain V6. MEASUREMENT ONLY: nothing in the game
 * imports this file, and its output is a working file that is not committed. opponent-v8-summary.ts reads it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { T20Command, WorldPack } from "@lcxxvi/contracts";
import { suggestedEleven } from "@lcxxvi/data";
import {
  advanceRosterCareerDay, buildLifecycleRosterPack, createRosterCareerDayState, createRosterT20Session, createT20CorpusRequest, createT20Session, EXHIBITION_T20_MODEL_HASH,
  EXHIBITION_T20_MODEL_ID, executeRosterT20Command, executeT20Command, fixtureAutopilotStepV2, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID,
  generateRosterSeasonSchedule, selectRosterFixtureTeamsV2, validateT20MatchSetup, type RosterT20Session, type T20Session,
} from "@lcxxvi/simulation";
import { proposeOpponentT20Command, type T20OpponentCaptain } from "../../apps/web/src/match/ai-opponent.js";

export type V8Row = { block: number; fixture: string; target: number; arms: Record<string, { won: 0 | 0.5 | 1; runs: number; wickets: number; balls: number }> };
type Side = Readonly<{ captain: T20OpponentCaptain; aware?: boolean }> | null;
const [place, tag, first, last, out, armList] = process.argv.slice(2);
if ((place !== "exhibition" && place !== "career") || !out || !armList) throw new Error("usage: exhibition|career <tag> <first> <last> <out.json> <arms>");
const NOW: Side = { captain: { version: place === "exhibition" ? "V7" : "V6" } };
const CHASERS: Record<string, Side> = {
  now: NOW, A: { captain: { version: "V8", candidate: "A" } }, B: { captain: { version: "V8", candidate: "B" } }, "now-aware": { captain: NOW.captain, aware: true },
};
const arms = armList.split(",").map((name) => {
  const chaser = CHASERS[name.replace(/-d$/, "")];
  if (!chaser) throw new Error(`unknown arm ${name}`);
  return { name, chaser, bowler: name.endsWith("-d") ? null : NOW };
});

/** The next command: each captained side in team order, then the ball; the career's V2 autopilot does what an uncaptained side must. */
function step(s: T20Session, sideOf: (teamId: string) => Side): T20Command {
  for (const { teamId } of s.setup.teams) {
    const side = sideOf(teamId);
    const proposed = side && proposeOpponentT20Command(s, teamId, undefined, side.aware ?? false, false, side.captain);
    if (proposed) return proposed;
  }
  return s.core.phase === "READY"
    ? { expectedRevision: s.revision, commandId: "x", actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } }
    : fixtureAutopilotStepV2(s);
}
function play<S>(from: S, execute: (s: S, c: T20Command) => S, sideOf: (teamId: string) => Side, until: (s: T20Session) => boolean): S {
  let session = from;
  for (let n = 0; ; n += 1) {
    const s = session as unknown as T20Session;
    if (until(s)) return session;
    if (n > 3000) throw new Error("NO_PROGRESS");
    session = execute(session, { ...step(s, sideOf), commandId: `v8-${String(s.revision + 1).padStart(6, "0")}` });
  }
}
function rowOf<S>(block: number, fixture: string, start: S, execute: (s: S, c: T20Command) => S): V8Row {
  const interval = play(start, execute, () => NOW, (s) => s.core.activeInningsIndex === 1 || s.core.phase === "COMPLETE");
  const state = interval as unknown as T20Session, chasing = state.core.innings[1]!.innings.battingTeamId;
  const row: V8Row = { block, fixture, target: state.core.innings[1]!.innings.targetToWin!, arms: {} };
  for (const { name, chaser, bowler } of arms) {
    const s = play(interval, execute, (teamId) => (teamId === chasing ? chaser : bowler), (x) => x.core.phase === "COMPLETE") as unknown as T20Session;
    const chase = s.core.innings[1]!.innings, winner = s.core.result!.winnerTeamId;
    row.arms[name] = { won: winner === chasing ? 1 : winner === null ? 0.5 : 0, runs: chase.runs, wickets: chase.wickets, balls: chase.legalBalls };
  }
  return row;
}

const worldBytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(worldBytes.toString("utf8")) as WorldPack;
const executeT20 = (s: T20Session, c: T20Command) => executeT20Command(s, c).session;
const executeRoster = (s: RosterT20Session, c: T20Command) => executeRosterT20Command(s, c).session;

function exhibitionBlock(repeat: number): V8Row[] {
  const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
  const base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
  const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: { seed: string; caseId: string }[] };
  const byId = new Map(world.players.map((p) => [p.playerId, p]));
  return corpus.cases.map((raw) => {
    const request = createT20CorpusRequest({ ...raw, seed: `${raw.seed}-${tag}-r${repeat}` }, base, world as never) as unknown as { setup: object; selectedTeams: { teamId: string }[] };
    const setup = validateT20MatchSetup({
      ...request, setupVersion: "LC_T20_SETUP_V3", modelHash: EXHIBITION_T20_MODEL_HASH, setup: { ...request.setup, modelId: EXHIBITION_T20_MODEL_ID },
      selectedTeams: request.selectedTeams.map(({ teamId }) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "T20") })),
    }, worldBytes, manifest);
    return rowOf(repeat, raw.caseId, createT20Session(setup), executeT20);
  });
}
/** A season's fixtures with the career's elevens, as t20-tempo-measure.ts `chase` plays them: each match with fresh players. */
function careerBlock(season: number): V8Row[] {
  const pack = buildLifecycleRosterPack(world, "t20-tempo", 1, 0);
  const schedule = generateRosterSeasonSchedule(pack, { seasonId: "season-1", gameId: "t20-tempo", seasonSeed: `${tag}-${season}`, startDate: "2027-01-03" });
  let state = createRosterCareerDayState("t20-tempo", schedule, pack);
  return schedule.fixtures.map((fixture) => {
    while (state.currentDate < fixture.matchDayDate) state = advanceRosterCareerDay(state, schedule, pack);
    const teams = selectRosterFixtureTeamsV2(pack, schedule, state, fixture.fixtureId);
    const session = createRosterT20Session(pack, { gameId: "t20-tempo", matchId: fixture.matchId, seed: fixture.matchSeed, format: "T20", selection: { groundId: fixture.groundId, teams } },
      { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
    return rowOf(season, fixture.fixtureId, session, executeRoster);
  });
}

const rows: V8Row[] = [], started = Date.now();
for (let block = Number(first); block <= Number(last); block += 1) {
  rows.push(...(place === "exhibition" ? exhibitionBlock(block) : careerBlock(block)));
  console.error(`${place} ${tag} ${block}: ${rows.length} chases, ${Math.round((Date.now() - started) / 1000)} s`);
  writeFileSync(out, JSON.stringify({ place, tag, model: place === "exhibition" ? EXHIBITION_T20_MODEL_ID : GAMEPLAY_T20_MODEL_ID, rows }));
}
