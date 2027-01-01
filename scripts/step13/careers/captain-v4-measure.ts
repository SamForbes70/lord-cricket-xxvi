/**
 * The marks of docs/pavilion/step13/FIXTURE_CAPTAIN_V4.md: computer captain V4 on the new match engine, against V3 on the same engine.
 *
 *   npx tsc -b
 *   npx vite-node scripts/step13/careers/captain-v4-measure.ts seasons <career 1..4, or 0 to try the program> <seasons> <rows.jsonl>
 *   npx vite-node scripts/step13/careers/captain-v4-measure.ts cross <first block> <last block, or 0 0 to try the program> <rows.jsonl>
 *
 * `seasons` plays a career of today's newest world state (V26) with every match on auto, then plays each club match of each season
 * again from what the career stored. `cross` plays every club against every club of the next tier. MEASUREMENT ONLY: nothing in the
 * game imports this file, and its output is not committed.
 */
import { appendFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson, type MatchMomentSetup, type T20Command } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V26_VERSION, tierFixturePlayed, type PersistentWorldStateV26, type TieredAuctionDecision, type TieredMatchDayState, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import type { T20CommandV6 } from "@lcxxvi/contracts/t20-review";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import {
  buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV3, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, projectT20Scorecard, t20BowlerSummaries, type T20Session,
} from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import {
  createRosterT20ReviewSession, executeRosterT20ReviewCommand, fixtureAutopilotStepV4, fixtureBowlerSkill, fixtureCaptainV4BowlerChoice, fixtureEffortCommandV4, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4,
} from "@lcxxvi/simulation/roster-t20-review";
import * as sim from "@lcxxvi/simulation/tiered";
import { ABILITIES, NATIONS, TIERED_WORLD } from "../../../tests/helpers/tiered-t20-06.js";

/** Runs, wickets, legal balls. */
export type Innings = readonly [number, number, number];
/** `home` is the share of the match the home club won: 1, 0.5 for no winner, 0. `ms` is processor time. */
export type Arm = Readonly<{ home: number; innings: Innings[]; ms: number }>;
/** Overs started, those by a pace bowler under 35% stamina, the bowlers' skill added up over those overs, and overs with a flat out order. */
export type Bowling = Readonly<{ overs: number; spent: number; skill: number; flatOut: number }>;
export type SeasonRow = Readonly<{
  mode: "seasons"; career: number; season: number; tier: number; match: string; today: Arm; v3: Arm & Bowling; v4: Arm & Bowling; homeV4: Arm; awayV4: Arm;
  /** What the laws or the rules forbid, found in the V4 match; flat out ordered below the floor; answers that differ from the review captain's. */
  broken: string[]; belowFloor: number; reviews: number; wrongAnswers: number; overturned: number; sameAgain: boolean | null;
}>;
export type CrossRow = Readonly<{ mode: "cross"; block: number; upper: number; match: string; upperIsHome: boolean; v3: Arm; v4: Arm }>;
export type SeasonLine = Readonly<{ mode: "season"; career: number; season: number; scheduled: number; washedOut: number; replayed: number }>;

const CLUBS = ["team-03", "team-09", "team-15", "team-21"] as const, WORLD_ID = "world-captain-v4", REST_BELOW_BP = 3500;
const moment: MatchMomentSetup = { version: "LC_MATCH_MOMENT_V1", draw: "LC_UNUSUAL_MOMENT_DRAW_V2", consequences: "LC_MOMENT_CONSEQUENCES_V2", exempt: "COMPUTER_CLUBS", planned: null };
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });
const v5 = (s: RosterT20SessionV4) => rosterT20ReviewMatchAsV5(s) as T20Session;
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
type Captain = "V3" | "V4";

/** V3 on the new engine: its own command, and the review captain's answer, which V3 does not have. */
function v3Step(s: RosterT20SessionV4): T20CommandV6 {
  return s.core.reviews.pending ? fixtureAutopilotStepV4(s, captainReviews) : fixtureAutopilotStepV3(v5(s));
}
/** One captain each. The batting plans are the same rule; the choice of bowler and the orders to them are the fielding side's. */
function mixedStep(s: RosterT20SessionV4, captainOf: (teamId: string) => Captain): T20CommandV6 {
  if (s.core.reviews.pending) return fixtureAutopilotStepV4(s, captainReviews);
  const match = v5(s), v3 = fixtureAutopilotStepV3(match), innings = match.core.innings[match.core.activeInningsIndex]?.innings;
  if (!innings || captainOf(innings.bowlingTeamId) === "V3") return v3;
  if (v3.kind === "SET_BOWLER") return { ...v3, payload: { ...v3.payload, bowlerId: fixtureCaptainV4BowlerChoice(match) } };
  if (v3.kind !== "SET_BOWLING_PLAN" && v3.kind !== "ADVANCE") return v3;
  return fixtureEffortCommandV4(match) ?? ({ commandId: "x", expectedRevision: s.revision, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "OVER" } } satisfies T20Command);
}
type See = (before: RosterT20SessionV4, command: T20CommandV6) => void;
function play(from: RosterT20SessionV4, step: (s: RosterT20SessionV4) => T20CommandV6, see?: See): { s: RosterT20SessionV4; ms: number } {
  let s = from;
  const began = cpu();
  let looking = 0;
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 3000) throw new Error("NO_PROGRESS");
    const command = { ...step(s), commandId: `cv4-${String(s.revision + 1).padStart(6, "0")}` } as T20CommandV6;
    if (see) { const at = cpu(); see(s, command); looking += cpu() - at; }
    s = executeRosterT20ReviewCommand(s, command).session;
  }
  return { s, ms: cpu() - began - looking };
}
const armOf = (s: Pick<T20Session, "core"> & { setup: { teams: readonly { teamId: string }[] } }, ms: number): Arm => {
  const winner = s.core.result!.winnerTeamId;
  return { home: winner === null ? 0.5 : winner === s.setup.teams[0]!.teamId ? 1 : 0, innings: s.core.innings.map((l) => [l!.innings.runs, l!.innings.wickets, l!.innings.legalBalls]), ms: Math.round(ms) };
};
/** Counts what each over was started with. */
function bowlingWatch() {
  const b = { overs: 0, spent: 0, skill: 0, flatOut: 0 };
  let lastFlat = "";
  const see: See = (before, command) => {
    if (command.kind === "SET_BOWLER") {
      const id = command.payload.bowlerId, { own } = t20BowlerSummaries(v5(before), id)!, player = before.setup.teams.flatMap((t) => t.xi).find((p) => p.playerId === id)!;
      b.overs += 1; b.skill += fixtureBowlerSkill(player);
      if (own.pace && own.staminaBp < REST_BELOW_BP) b.spent += 1;
    } else if (command.kind === "SET_BOWLING_PLAN" && command.payload.effort === "MAXIMUM") {
      const i = before.core.innings[before.core.activeInningsIndex]!.innings, over = `${i.index}:${Math.floor(i.legalBalls / 6)}`;
      if (over !== lastFlat) { b.flatOut += 1; lastFlat = over; }
    }
  };
  return { b, see };
}
/** The laws, from the balls recorded in the events and not from the engine's own ledger. */
function broken(s: RosterT20SessionV4): string[] {
  const found: string[] = [], legal: { innings: number; bowlerId: string }[] = [];
  let innings = -1;
  for (const e of s.events) {
    const p = e.payload as unknown as { event?: { bowlerId: string; legality: string } };
    if (e.type === "INNINGS_STARTED") innings += 1;
    if (e.type === "DELIVERY_RECORDED" && p.event!.legality === "LEGAL") legal.push({ innings, bowlerId: p.event!.bowlerId });
  }
  for (const index of [0, 1]) {
    const balls = legal.filter((x) => x.innings === index).map((x) => x.bowlerId), l = s.core.innings[index]!.innings, field = s.setup.teams.find((t) => t.teamId === l.bowlingTeamId)!;
    const overs = Array.from({ length: Math.ceil(balls.length / 6) }, (_, n) => new Set(balls.slice(n * 6, n * 6 + 6)));
    if (balls.length !== l.legalBalls || balls.length === 0) found.push("BALLS_NOT_COUNTED");
    if (overs.some((o) => o.size !== 1)) found.push("OVER_SHARED");
    if (overs.some((o, n) => n > 0 && [...o].some((id) => overs[n - 1]!.has(id)))) found.push("TWO_OVERS_RUNNING");
    if ([...new Set(balls)].some((id) => balls.filter((x) => x === id).length > 24)) found.push("OVER_FOUR_OVERS");
    if (balls.includes(field.keeperId)) found.push("KEEPER_BOWLED");
    if (balls.length !== 120 && l.wickets !== 10 && !(index === 1 && l.runs >= l.targetToWin!)) found.push("ENDED_EARLY");
  }
  return found;
}

type Asked = Readonly<{ gameId: string; matchId: string; seed: string; selection: unknown }>;
type Pack = ReturnType<typeof buildLifecycleRosterPack>;
const open = (pack: Pack, a: Asked) => createRosterT20ReviewSession(pack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-06", ...a, format: "T20", moment, startingTiredness: {} });
const startCareer = (seed: string, controlledTeamId: string) => sim.createNewTieredWorldState({
  worldId: WORLD_ID, careerId: `career-${seed}`, baseSeed: seed, startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId,
  worldStateVersion: PERSISTENT_WORLD_STATE_V26_VERSION, nameLayer: "V2", abilities: ABILITIES,
}).state as unknown as PersistentWorldStateV26;

function replay(pack: Pack, asked: Asked, stored: unknown, at: Pick<SeasonRow, "career" | "season" | "tier">, again: boolean): SeasonRow {
  let today = createRosterT20Session(pack, { ...asked, format: "T20" } as never, { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
  const began = cpu();
  while (today.core.phase !== "COMPLETE") today = executeRosterT20Command(today, fixtureAutopilotStepV3(today as unknown as T20Session)).session;
  const todayMs = cpu() - began;
  if (canonicalJson(projectT20Scorecard(today as unknown as T20Session)) !== canonicalJson(stored)) throw new Error(`NOT_THE_CAREERS_MATCH ${asked.matchId}`);
  const from = open(pack, asked), home = from.setup.teams[0].teamId, w3 = bowlingWatch(), w4 = bowlingWatch();
  let belowFloor = 0, reviews = 0, wrongAnswers = 0;
  const three = play(from, v3Step, w3.see), four = play(from, (s) => fixtureAutopilotStepV4(s, captainReviews), (before, command) => {
    w4.see(before, command);
    if (command.kind === "SET_BOWLING_PLAN" && command.payload.effort === "MAXIMUM") { const k = t20BowlerSummaries(v5(before), command.payload.bowlerId)!; if (k.own.staminaBp < k.flatOutFloorBp) belowFloor += 1; }
    if (command.kind === "REVIEW_DECISION") {
      if (command.payload.review) reviews += 1;
      if (command.payload.review !== captainReviews(JSON.parse(JSON.stringify(rosterT20ReviewNoteFor(before))))) wrongAnswers += 1;
    }
  });
  const own = play(from, (s) => mixedStep(s, (id) => (id === home ? "V4" : "V3"))), other = play(from, (s) => mixedStep(s, (id) => (id === home ? "V3" : "V4")));
  return {
    mode: "seasons", ...at, match: asked.matchId, today: armOf(today as unknown as T20Session, todayMs), v3: { ...armOf(three.s, three.ms), ...w3.b }, v4: { ...armOf(four.s, four.ms), ...w4.b },
    homeV4: armOf(own.s, own.ms), awayV4: armOf(other.s, other.ms), broken: broken(four.s), belowFloor, reviews, wrongAnswers,
    overturned: four.s.events.filter((e) => e.type === "REVIEW_DECIDED" && (e.payload as unknown as { outcome: string }).outcome === "OVERTURNED").length,
    sameAgain: again ? play(open(pack, asked), (s) => fixtureAutopilotStepV4(s, captainReviews)).s.lastEventHash === four.s.lastEventHash : null,
  };
}

async function seasons(career: number, count: number, out: string) {
  const seed = career === 0 ? "lcxxvi-captain-v4-smoke" : `lcxxvi-captain-v4-${String(career).padStart(2, "0")}`, officer = adviseTieredPressV1;
  let opening = startCareer(seed, career === 0 ? "team-01" : CLUBS[career - 1]!), played = 0;
  for (let season = 1; season <= count; season += 1) {
    const began = Date.now(), pack = buildLifecycleRosterPack(opening.lifecycle.activeWorld, WORLD_ID, opening.currentSeasonNumber, 0);
    const schedules = new Map(opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures.map((f) => [f.matchId, { gameId: t.schedule.gameId, f }] as const)));
    let state = opening as unknown as sim.TieredCareerSaveState;
    while (!sim.isTieredSeasonFinished(state)) state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: NATIONS, pressOfficer: officer }, turn)).state;
    const finished = state as TieredMatchDayState, setup = sim.previewTieredRenewals({ state: finished, nationPack: NATIONS, pressOfficer: officer });
    const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
    const decisions: TieredAuctionDecision[] = [], close = { state: finished, nationPack: NATIONS, renewals, pressOfficer: officer };
    const auction = sim.previewTieredAuction({ ...close, auction: { run: runTieredAuction, decisions } }).setup;
    while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
    const closed = sim.closeTieredWorldSeason({ ...close, auction: { run: runTieredAuction, decisions } });
    const all = closed.completedRecord.tiers.flatMap((t, i) => (t.completedMatches as readonly TieredSeasonCompletion[]).map((m) => ({ m, tier: i + 1 })));
    let replayed = 0;
    for (const { m, tier } of all) {
      if (!tierFixturePlayed(m)) continue;
      const { gameId, f } = schedules.get(m.matchId)!;
      const row = replay(pack, { gameId, matchId: m.matchId, seed: f.matchSeed, selection: { groundId: f.groundId, teams: m.selectedTeams } }, m.scorecard, { career, season, tier }, played % 10 === 0);
      played += 1; replayed += 1;
      appendFileSync(out, `${JSON.stringify(row)}\n`);
    }
    const line: SeasonLine = { mode: "season", career, season, scheduled: schedules.size, washedOut: all.filter(({ m }) => !tierFixturePlayed(m)).length, replayed };
    appendFileSync(out, `${JSON.stringify(line)}\n`);
    console.error(`career ${career} season ${season}: ${replayed} of ${schedules.size} fixtures, ${Math.round((Date.now() - began) / 1000)} s`);
    opening = closed.state as unknown as PersistentWorldStateV26;
  }
}

function cross(block: number, out: string) {
  const began = Date.now(), seed = block === 0 ? "lcxxvi-captain-v4-smoke" : `lcxxvi-captain-v4-cross-${String(block).padStart(2, "0")}`;
  const opening = startCareer(seed, "team-01"), pack = buildLifecycleRosterPack(opening.lifecycle.activeWorld, WORLD_ID, 1, 0), byId = new Map(pack.world.players.map((p) => [p.playerId, p]));
  const positions = sim.tieredSelectionPositions(opening.abilities as never, (opening as unknown as { featuredPlayers: never }).featuredPlayers);
  const eleven = new Map(pack.world.teams.map((t) => [t.teamId, sim.selectSeasonXIV4(t.teamId, t.squadIds.map((id) => ({
    player: byId.get(id)!, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } })), positions)]));
  const tiers = opening.currentSeason.tiers, ground = new Map(tiers.flatMap((t) => t.schedule.fixtures.map((f) => [f.homeTeamId, f.groundId] as const)));
  const clubs = tiers.map((t) => [...new Set(t.schedule.fixtures.map((f) => f.homeTeamId))].sort());
  const rows = [0, 1].flatMap((upper) => clubs[upper]!.flatMap((a) => clubs[upper + 1]!.flatMap((b) => [[a, b], [b, a]].map(([home, away]): CrossRow => {
    const from = open(pack, { gameId: "captain-v4", matchId: `cross-${home}-${away}`, seed: `${seed}:${home}:${away}`, selection: { groundId: ground.get(home!)!, teams: [eleven.get(home!)!, eleven.get(away!)!] } });
    const three = play(from, v3Step), four = play(from, (s) => fixtureAutopilotStepV4(s, captainReviews));
    return { mode: "cross", block, upper: upper + 1, match: `${home}-${away}`, upperIsHome: home === a, v3: armOf(three.s, three.ms), v4: armOf(four.s, four.ms) };
  }))));
  appendFileSync(out, rows.map((r) => `${JSON.stringify(r)}\n`).join(""));
  console.error(`cross block ${block}: ${rows.length} fixtures, ${Math.round((Date.now() - began) / 1000)} s`);
}

const [mode, a, b, out] = process.argv.slice(2);
if (mode === "seasons" && a && b && out) await seasons(Number(a), Number(b), out);
else if (mode === "cross" && a && b && out) for (let n = Number(a); n <= Number(b); n += 1) cross(n, out);
else throw new Error("usage: seasons <career> <seasons> <rows.jsonl> | cross <first> <last> <rows.jsonl>");
