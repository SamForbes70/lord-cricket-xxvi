/**
 * Owner item 336 (docs/pavilion/step13/TIERED_CAPTAIN_TEST.md): the newer computer captains in three-tier careers.
 *
 *   node --import tsx scripts/step13/tiered-captain/tiered-captain-measure.ts <played|alone|cross> <seed group> <first> <last> <rows.jsonl>
 *
 * `played` is captain V8 against today's V6, through the match screen's own proposal path; `alone` and `cross` are
 * LC_FIXTURE_CAPTAIN_V3 against today's LC_FIXTURE_CAPTAIN_V2. Each block is the first season's 168 club fixtures of a
 * new career, everyone fit (`cross`: every club against every club of the next tier, home and away). A block already in
 * the output file is skipped. MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed.
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import type { T20Command } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V24_VERSION, type PersistentWorldStateV24 } from "@lcxxvi/contracts/tiered";
import {
  buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, fixtureAutopilotStepV3, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID,
  t20FixtureDeathPlan, type RosterT20Session, type T20Session,
} from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import { proposeOpponentT20Command, type T20OpponentCaptain } from "../../../apps/web/src/match/ai-opponent.js";

/** One innings: runs, wickets, legal balls. */
export type Innings = [number, number, number];
/** `won` is the share of the match won by the side in question: 1, 0.5 for no winner, 0. */
export type CaptainRow = {
  mode: "played" | "alone" | "cross"; block: string; tier: number; fixture: string; target?: number;
  arms: Record<string, { won: number; innings: Innings[] }>;
};
type Side = "V6" | "V8" | "DEFAULTS" | "V2" | "V3";

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../../packages/data/worlds/${name}`, import.meta.url)));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  read("fictional-tiers-24-01.json"), JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8")), read("fictional-nations-08-01.json"),
);
const list = sim.verifyTieredAbilitiesBytes(read("namesake-abilities-24-01.json"), world);
const LIVE: Partial<Record<Side, T20OpponentCaptain>> = { V6: { version: "V6" }, V8: { version: "V8" } };

/** The next command. A side left at the match screen's defaults does only what a match needs, as in opponent-v8-measure.ts. */
function step(s: T20Session, sideOf: (teamId: string) => Side): T20Command {
  const sides = s.setup.teams.map((t) => sideOf(t.teamId));
  if (sides.every((x) => x === "V2")) return fixtureAutopilotStepV2(s);
  if (sides.every((x) => x === "V3")) return fixtureAutopilotStepV3(s);
  if (sides.some((x) => x === "V2" || x === "V3")) return stepOneSideV3(s, sideOf);
  for (const { teamId } of s.setup.teams) {
    const captain = LIVE[sideOf(teamId)];
    const proposed = captain && proposeOpponentT20Command(s, teamId, undefined, false, false, captain);
    if (proposed) return proposed;
  }
  return s.core.phase === "READY" ? { expectedRevision: s.revision, commandId: "x", actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } } : fixtureAutopilotStepV2(s);
}
/**
 * V3 for one side and V2 for the other. V2 chooses only batters and bowlers. V3's own step gives both sides' plans, batting
 * first, so for a V3 side in the field its bowling plan is worked out here by the same exported rule.
 */
function stepOneSideV3(s: T20Session, sideOf: (teamId: string) => Side): T20Command {
  const innings = s.core.innings[s.core.activeInningsIndex]?.innings, v3 = fixtureAutopilotStepV3(s), v2 = fixtureAutopilotStepV2(s);
  if (!innings) return v2;
  if (v3.kind === "SET_BATTING_PLAN" && sideOf(innings.battingTeamId) === "V3") return v3;
  if (sideOf(innings.bowlingTeamId) !== "V3") return v2;
  if (v3.kind === "SET_BOWLER") return v3;
  const now = s.core.bowlingPlan;
  if (s.core.phase !== "READY" || !now) return v2;
  const bowler = s.setup.teams.find((t) => t.teamId === innings.bowlingTeamId)!.xi.find((p) => p.playerId === now.bowlerId);
  const plan = t20FixtureDeathPlan(innings.legalBalls, bowler?.bowlingStyle ?? null, s.core.fatigueBp[now.bowlerId] ?? 0);
  if (!plan || (plan.length === now.length && plan.effort === now.effort)) return v2;
  return { commandId: "x", expectedRevision: s.revision, actorId: `AI:${innings.bowlingTeamId}`, kind: "SET_BOWLING_PLAN",
    payload: { bowlerId: now.bowlerId, line: now.line, length: plan.length, variationId: now.variationId, effort: plan.effort } };
}
function play(from: RosterT20Session, sideOf: (teamId: string) => Side, until: (s: T20Session) => boolean = (s) => s.core.phase === "COMPLETE"): RosterT20Session {
  let session = from;
  for (let n = 0; ; n += 1) {
    const s = session as unknown as T20Session;
    if (until(s)) return session;
    if (n > 3000) throw new Error("NO_PROGRESS");
    session = executeRosterT20Command(session, { ...step(s, sideOf), commandId: `tc-${String(s.revision + 1).padStart(6, "0")}` }).session;
  }
}
function result(session: RosterT20Session, teamId: string) {
  const s = session as unknown as T20Session, winner = s.core.result!.winnerTeamId;
  return { won: winner === teamId ? 1 : winner === null ? 0.5 : 0, innings: s.core.innings.map((x) => [x!.innings.runs, x!.innings.wickets, x!.innings.legalBalls] as Innings) };
}

function rowsOf(mode: CaptainRow["mode"], block: string): CaptainRow[] {
  const start = sim.withTieredAbilities({ base: world, effective: world, editedTraitIds: new Set(), abilities: list, baseSeed: block });
  const positions = sim.tieredSelectionPositions(start.abilities, start.featuredPlayers);
  const opening = sim.createNewTieredWorldState({
    worldId: "world-tiered-captain", careerId: "career-tiered-captain", baseSeed: block, startDate: "2027-03-01", world: start.world, nationPack, controlledTeamId: null,
    worldStateVersion: PERSISTENT_WORLD_STATE_V24_VERSION, nameLayer: "V2", featuredPlayers: false,
  }).state as unknown as PersistentWorldStateV24;
  const pack = buildLifecycleRosterPack(opening.lifecycle.activeWorld, "tiered-captain", 1, 0);
  const byId = new Map(pack.world.players.map((p) => [p.playerId, p]));
  const eleven = new Map(pack.world.teams.map((t) => [t.teamId, sim.selectSeasonXIV4(t.teamId, t.squadIds.map((id) => ({
    player: byId.get(id)!, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 },
  })), positions)]));
  const open = (matchId: string, seed: string, groundId: string, home: string, away: string) => createRosterT20Session(pack, {
    gameId: "tiered-captain", matchId, seed, format: "T20", selection: { groundId, teams: [eleven.get(home)!, eleven.get(away)!] },
  }, { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
  const tiers = opening.currentSeason.tiers;

  if (mode === "cross") {
    const ground = new Map(tiers.flatMap((t) => t.schedule.fixtures.map((f) => [f.homeTeamId, f.groundId] as const)));
    const clubs = tiers.map((t) => [...new Set(t.schedule.fixtures.map((f) => f.homeTeamId))].sort());
    return [0, 1].flatMap((upper) => clubs[upper]!.flatMap((a) => clubs[upper + 1]!.flatMap((b) => [[a, b], [b, a]].map(([home, away]): CaptainRow => {
      const session = open(`cross-${home}-${away}`, `${block}:${home}:${away}`, ground.get(home!)!, home!, away!);
      return { mode, block, tier: upper + 1, fixture: `${home}-${away}`, arms: { V2: result(play(session, () => "V2"), a), V3: result(play(session, () => "V3"), a) } };
    }))));
  }
  return tiers.flatMap((t, tier) => t.schedule.fixtures.map((f): CaptainRow => {
    const session = open(f.matchId, f.matchSeed, f.groundId, f.homeTeamId, f.awayTeamId);
    const row: CaptainRow = { mode, block, tier: tier + 1, fixture: f.fixtureId, arms: {} };
    // The newer captain for one side and today's for the other, then the other way round: `won` is the newer captain's.
    const [now, next] = mode === "played" ? ["V6", "V8"] as const : ["V2", "V3"] as const;
    for (const own of [f.homeTeamId, f.awayTeamId]) row.arms[own === f.homeTeamId ? "head-home" : "head-away"] = result(play(session, (id) => (id === own ? next : now)), own);
    if (mode === "alone") {
      for (const both of [now, next]) row.arms[both] = result(play(session, () => both), f.homeTeamId);
      return row;
    }
    // The same first innings, today's captain on both sides, then the same chase under each captain.
    const interval = play(session, () => now, (s) => s.core.activeInningsIndex === 1 || s.core.phase === "COMPLETE");
    const chase = (interval as unknown as T20Session).core.innings[1]!.innings, chasing = chase.battingTeamId;
    row.target = chase.targetToWin!;
    for (const [name, chaser, bowler] of [["now", now, now], ["new", next, now], ["now-d", now, "DEFAULTS"], ["new-d", next, "DEFAULTS"]] as const)
      row.arms[name] = result(play(interval, (id) => (id === chasing ? chaser : bowler)), chasing);
    return row;
  }));
}

const [mode, group, first, last, out] = process.argv.slice(2);
if ((mode !== "played" && mode !== "alone" && mode !== "cross") || !group || !out) throw new Error("usage: played|alone|cross <seed group> <first> <last> <rows.jsonl>");
const done = new Set(existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean).map((l) => { const x = JSON.parse(l) as CaptainRow; return `${x.mode}|${x.block}`; }) : []);
for (let n = Number(first); n <= Number(last); n += 1) {
  const block = `lcxxvi-tiered-captain-${group}-${String(n).padStart(2, "0")}`, began = Date.now();
  if (done.has(`${mode}|${block}`)) continue;
  const rows = rowsOf(mode, block);
  appendFileSync(out, rows.map((x) => `${JSON.stringify(x)}\n`).join(""));
  console.error(`${mode} ${block}: ${rows.length} fixtures, ${Math.round((Date.now() - began) / 1000)} s`);
}
