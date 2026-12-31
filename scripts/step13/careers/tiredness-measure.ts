/**
 * The marks T1 to T16 of docs/pavilion/step13/REST_TIRED_PLAYERS.md: tiredness between matches, and clubs that rest tired bowlers.
 *
 *   npx tsc -b
 *   P="npx vite-node --config scripts/step13/careers/tiredness-measure.config.ts scripts/step13/careers/tiredness-measure.ts"
 *   $P run <tired|fresh> <career 1..4, or 0 to try the program> <seasons> <rows.jsonl> [folder for rosters]   T1, T4's list, T5 to T14, T16
 *   $P again <career> <rows.jsonl>                             T15: season 1 twice
 *   $P transfer <career> <rows.jsonl>                          T15: season 1, exported and imported at every match day
 *   $P effect <matches> <first> <rows.jsonl>                   T2 and T3
 *   $P rests <list.json> <part> <parts> <rows.jsonl>           T4: the list tiredness-summary.ts makes, each played again on ten seeds
 *
 * Each season's row is written as it finishes, and with a folder the career is kept there too: the same command goes on from the last
 * finished season after a stop. T4's part leaves out the cases already in its rows.
 *
 * Judged by tiredness-summary.ts. MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson, type Player, type StagedRosterPack, type T20TeamSelection } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V27_VERSION, type TieredAuctionDecision, type TieredMatchDayState } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { isBowlingCapable } from "@lcxxvi/data";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed } from "@lcxxvi/persistence/tiered-portable";
import { buildLifecycleRosterPack, projectT20Scorecard } from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import type { RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import * as sim from "@lcxxvi/simulation/tiered";
import { ABILITIES, NATIONS, TIERED_WORLD } from "../../../tests/helpers/tiered-t20-06.js";

export type Arm = "tired" | "fresh";
/** One bowler rested: how much better they were than who came in, in points a bowling skill, and how tired. */
export type Rest = Readonly<{ id: string; tired: number; cost: number; protected: boolean }>;
/** A club match in which `side` rested somebody: what T4 plays again. */
export type RestMatch = Readonly<{ pack: string; career: number; season: number; tier: number; matchId: string; groundId: string; side: number; played: readonly T20TeamSelection[]; unrested: T20TeamSelection; tired: Readonly<Record<string, number>>; rested: readonly string[] }>;
export type ClubMatch = Readonly<{ tier: number; round: number; teams: readonly [string, string]; innings: readonly (readonly [number, number, number])[]; winner: number | null; places: readonly number[]; tiredWithoutWork: number; rests: readonly [readonly Rest[], readonly Rest[]] }>;
export type RunLine = Readonly<{ mode: "run"; arm: Arm; career: number; season: number; managed: string; clubs: ClubMatch[]; nations: Readonly<{ innings: ClubMatch["innings"]; places: readonly number[] }>[]; broken: string[]; seasonMs: number; exportBytes: number; restMatches: RestMatch[] }>;
export type CheckLine = Readonly<{ mode: "again" | "transfer"; career: number; points: number; same: number }>;
export type EffectLine = Readonly<{ mode: "effect"; match: number; way: "fresh" | "tired" | "skill"; runs: number }>;
export type RestLine = Readonly<{ mode: "rest"; matchId: string; career: number; season: number; side: number; seed: number; way: "rested" | "unrested" | "unrested fresh"; conceded: number; won: number }>;

const CLUBS = ["team-03", "team-09", "team-15", "team-21"] as const, WORLD_ID = "world-tired", AT = "2027-03-01T00:00:00.000Z", OWNER = "owner-measure";
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const sha = (v: unknown) => createHash("sha256").update(canonicalJson(v)).digest("hex");
type State = sim.TieredCareerSaveState;
type Seen = Readonly<{ session: RosterT20SessionV4; selectedTeams: readonly T20TeamSelection[]; input: Readonly<{
  pack?: StagedRosterPack; internationalPack?: StagedRosterPack; tierId?: string; fixture: Readonly<{ matchId: string; roundNumber?: number; matchDayDate?: string; matchDate?: string }>; careerState: never; manualEntries: never; callUpEntries?: never;
  morale?: sim.TieredSelectionMorale; positions?: sim.TieredSelectionPositions; reviews: sim.TieredReviewPlay }> }>;
const hooks = globalThis as { measureMatch?: ((x: Seen) => void) | undefined; measureFresh?: boolean };

const start = (career: number) => {
  const seed = `lcxxvi-tired-${career === 0 ? "smoke" : String(career).padStart(2, "0")}`;
  return sim.createNewTieredWorldState({
    worldId: WORLD_ID, careerId: `career-${seed}`, baseSeed: seed, startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId: career === 0 ? "team-05" : CLUBS[career - 1]!,
    worldStateVersion: PERSISTENT_WORLD_STATE_V27_VERSION, nameLayer: "V2", abilities: ABILITIES,
  } as never);
};
const playDay = (state: State) => sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: NATIONS, pressOfficer, reviewCaptain } as never, turn) as Promise<sim.TieredMatchDayAdvance>;
/** Opens the next season as the game does on auto: the suggested renewals, and no bid at the auction. */
function closing(state: TieredMatchDayState) {
  const setup = sim.previewTieredRenewals({ state, nationPack: NATIONS, pressOfficer });
  const renewals = { decisions: setup.candidates.map((x) => [x.player.playerId, x.suggestedKeep ? x.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [], close = { state, nationPack: NATIONS, renewals, pressOfficer };
  const auction = sim.previewTieredAuction({ ...close, auction: { run: runTieredAuction, decisions } }).setup;
  while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
  const began = cpu(), closed = sim.closeTieredWorldSeason({ ...close, auction: { run: runTieredAuction, decisions } });
  return { closed, ms: cpu() - began };
}
async function store(first: State, rosterPacks: readonly unknown[], kept?: Uint8Array) {
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  if (!(await repo.acquireLease("s", OWNER, 1_000))) throw new Error("LEASE");
  let revision: number | null = null, now = 1_000;
  const commit = async (state: State, rest: object) => {
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Measure", ownerId: OWNER, updatedAt: AT, expectedRevision: revision, state, now: (now += 1), ...rest } as never);
    revision = state.revision;
  };
  if (kept) {
    await importPortableStreamed(repo, kept, { saveId: "s", title: "Measure", ownerId: OWNER, updatedAt: AT, now, checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts } });
    revision = first.revision;
  } else await commit(first, { rosterPacks });
  return { commit, exported: () => exportPortableCurrentStreamed(repo, "s", AT) };
}
/** An export imported into an empty store, and the career read back from there. */
async function moved(file: Uint8Array): Promise<State> {
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  if (!(await repo.acquireLease("copy", OWNER, 1_000))) throw new Error("LEASE");
  await importPortableStreamed(repo, file, { saveId: "copy", title: "Copy", ownerId: OWNER, updatedAt: AT, now: 1_001, checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts } });
  return (await repo.load("copy"))!.state as State;
}

/** The laws, from the balls recorded and not from the engine. */
function broken(s: RosterT20SessionV4, teams: readonly T20TeamSelection[]): string[] {
  const found: string[] = [], innings: { batting: string; bowlers: string[] }[] = [];
  let limits: readonly number[] = [120, 120], target: number | null = null;
  const totals: [number, number][] = [];
  for (const { type, payload } of s.events as unknown as readonly { type: string; payload: Record<string, unknown> }[]) {
    if (type === "INNINGS_STARTED") { innings.push({ batting: payload.battingTeamId as string, bowlers: [] }); totals.push([0, 0]); }
    else if (type === "DELIVERY_RECORDED") {
      const d = payload.event as { bowlerId: string; legality: string; batRuns: number; extras: Record<string, number>; dismissal: unknown }, t = totals.at(-1)!;
      t[0] += d.batRuns + Object.values(d.extras).reduce((a, b) => a + b, 0); t[1] += d.dismissal ? 1 : 0;
      if (d.legality === "LEGAL") innings.at(-1)!.bowlers.push(d.bowlerId);
    } else if ("ballLimits" in payload && "consequence" in payload) { limits = payload.ballLimits as number[]; target = (payload.target as { after: number } | null)?.after ?? null; }
  }
  if (innings.length !== 2) return ["INNINGS"];
  innings.forEach(({ batting, bowlers: balls }, index) => {
    const overs = Array.from({ length: Math.ceil(balls.length / 6) }, (_, n) => new Set(balls.slice(n * 6, n * 6 + 6)));
    if (balls.length === 0 || balls.length > limits[index]!) found.push("BALLS");
    if (overs.some((o) => o.size !== 1)) found.push("OVER_SHARED");
    if (overs.some((o, n) => n > 0 && [...o].some((id) => overs[n - 1]!.has(id)))) found.push("TWO_OVERS_RUNNING");
    if ([...new Set(balls)].some((id) => balls.filter((x) => x === id).length > 24)) found.push("OVER_FOUR_OVERS");
    if (balls.includes(teams.find((t) => t.teamId !== batting)!.keeperId)) found.push("KEEPER_BOWLED");
    if (balls.length !== limits[index] && totals[index]![1] !== 10 && !(index === 1 && totals[1]![0] >= (target ?? totals[0]![0] + 1))) found.push("ENDED_EARLY");
  });
  return found;
}
const cards = (s: RosterT20SessionV4) => projectT20Scorecard(sim.tieredMatchView(s)).innings.map((i) => [i.runs, i.wickets, i.legalBalls] as const);

async function run(arm: Arm, career: number, seasons: number, out: string, folder: string | undefined) {
  hooks.measureFresh = arm === "fresh";
  const made = start(career), keptFile = folder && `${folder}/career-${arm}-${career}.save`, kept = keptFile && existsSync(keptFile) ? new Uint8Array(readFileSync(keptFile)) : undefined;
  let opening = kept ? await moved(kept) : made.state as unknown as State;
  const saved = await store(opening, [made.seasonPack], kept), from = (opening as unknown as { currentSeasonNumber: number }).currentSeasonNumber;
  const done = new Set(existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as RunLine).season) : []);
  if (kept) console.error(`${arm} career ${career}: going on from the opening of season ${from}`);
  for (let season = from; season <= seasons; season += 1) {
    const clubs: ClubMatch[] = [], nations: RunLine["nations"][number][] = [], wrong: string[] = [], restMatches: RestMatch[] = [], worked = new Set<string>();
    const packFile = `${folder ?? "."}/roster-${career}-${season}.json`;
    let hookMs = 0, packKept = false;
    hooks.measureMatch = ({ session, selectedTeams, input }) => {
      const began = cpu(), club = input.tierId !== undefined, pack = (club ? input.pack : input.internationalPack)!, byId = new Map<string, Player>(pack.world.players.map((p) => [p.playerId, p as Player]));
      const tired = input.reviews.tired, id = input.fixture.matchId, date = (club ? input.fixture.matchDayDate : input.fixture.matchDate)!;
      const unavailable = club ? sim.unavailablePlayerIds(date, input.manualEntries, input.callUpEntries!) : sim.unavailablePlayerIds(date, input.manualEntries);
      const bowls = (x: string) => isBowlingCapable(byId.get(x)!), start = session.setup.startingTiredness;
      for (const t of selectedTeams) {
        const squad = pack.world.teams.find((x) => x.teamId === t.teamId)!.squadIds;
        if (new Set(t.playerIds).size !== 11 || t.playerIds.some((x) => unavailable.has(x) || !squad.includes(x)) || byId.get(t.keeperId)?.role !== "KEEPER" || !t.playerIds.includes(t.captainId) || t.playerIds.filter((x) => x !== t.keeperId && bowls(x)).length < 5) wrong.push(`${id}:ELEVEN`);
        for (const x of t.playerIds) if ((start[x] ?? 0) !== (tired.get(x) ?? 0)) wrong.push(`${id}:TIREDNESS_NOT_IN_THE_MATCH`);
      }
      wrong.push(...broken(session, selectedTeams).map((b) => `${id}:${b}`));
      const places = selectedTeams.flatMap((t) => t.playerIds.filter((x) => x !== t.keeperId && bowls(x)).map((x) => tired.get(x) ?? 0));
      const tiredWithoutWork = [...tired.keys()].filter((x) => !worked.has(x)).length, innings = cards(session);
      if (club) {
        const tier = Number(input.tierId!.slice(-1)), points = (x: string) => {
          const k = byId.get(x)!.skills.T20, ready = (input.careerState as { playerReadiness: readonly { playerId: string; bowling: number }[] }).playerReadiness.find((r) => r.playerId === x)!.bowling;
          return (k.control + k.movement + k.variation) / 3 + ready + (input.morale?.points(x) ?? 0);
        };
        const rests = selectedTeams.map((team, side): Rest[] => {
          if (arm === "fresh") return [];
          const unrested = sim.selectTieredEleven({ teamId: team.teamId, squadIds: pack.world.teams.find((x) => x.teamId === team.teamId)!.squadIds, pack, careerState: input.careerState, unavailable, morale: input.morale, positions: input.positions }).selection;
          const best = (from: readonly string[], not: readonly string[]) => from.filter((x) => !not.includes(x)).sort((a, b) => points(b) - points(a));
          const left = best(unrested.playerIds, team.playerIds), came = best(team.playerIds, unrested.playerIds);
          const found = left.map((x, i) => ({ id: x, tired: tired.get(x) ?? 0, cost: points(x) - points(came[i]!), protected: x === input.morale?.captainOf(team.teamId) || (input.positions?.alwaysPlays(x) ?? false) }));
          if (found.length) {
            if (folder && !packKept) { writeFileSync(packFile, canonicalJson(pack)); packKept = true; }
            restMatches.push({ pack: packFile, career, season, tier, matchId: id, groundId: session.setup.ground.groundId, side, played: selectedTeams, unrested, rested: left,
              tired: Object.fromEntries([...new Set([...selectedTeams.flatMap((t) => t.playerIds), ...unrested.playerIds])].filter((x) => tired.has(x)).map((x) => [x, tired.get(x)!])) });
          }
          return found;
        });
        const winner = session.core.result?.kind === "WIN" ? selectedTeams.findIndex((t) => t.teamId === (session.core.result as { winnerTeamId: string }).winnerTeamId) : null;
        clubs.push({ tier, round: input.fixture.roundNumber!, teams: [selectedTeams[0]!.teamId, selectedTeams[1]!.teamId], innings, winner, places, tiredWithoutWork, rests: [rests[0]!, rests[1]!] });
      } else nations.push({ innings, places });
      for (const i of projectT20Scorecard(sim.tieredMatchView(session)).innings) for (const [x, line] of Object.entries(i.bowling)) if (line.legalBalls > 0) worked.add(x);
      hookMs += cpu() - began;
    };
    let state = opening, ms = 0;
    while (!sim.isTieredSeasonFinished(state)) {
      const began = cpu(), next = await playDay(state);
      ms += cpu() - began;
      await saved.commit(next.state, { archives: next.archives, rosterPacks: next.rosterPacks });
      state = next.state;
    }
    hooks.measureMatch = undefined;
    const { closed, ms: closeMs } = closing(state as TieredMatchDayState);
    await saved.commit(closed.state as unknown as State, { completedRecords: [closed.completedRecord], digestSets: [closed.digestSet] });
    let exportBytes = 0;
    const file = season === 4 || season === seasons || keptFile ? await saved.exported() : null;
    if (file && (season === 4 || (career === 0 && season === seasons))) {
      exportBytes = file.byteLength;
      if (canonicalJson(await moved(file)) !== canonicalJson(closed.state)) throw new Error("NOT_THE_SAME_CAREER_AFTER_IMPORT");
    }
    const line: RunLine = { mode: "run", arm, career, season, managed: career === 0 ? "team-05" : CLUBS[career - 1]!, clubs, nations, broken: wrong, seasonMs: ms - hookMs + closeMs, exportBytes, restMatches };
    if (!done.has(season)) appendFileSync(out, `${JSON.stringify(line)}\n`);
    if (file && keptFile) { writeFileSync(`${keptFile}.new`, file); renameSync(`${keptFile}.new`, keptFile); }
    console.error(`${arm} career ${career} season ${season}: ${Math.round(line.seasonMs / 1000)} s of its own processor time, ${restMatches.length} sides rested somebody`);
    opening = closed.state as unknown as State;
  }
}

async function again(career: number, out: string) {
  const once = async () => {
    const made = start(career), seen = [sha(made.state)];
    let state = made.state as unknown as State;
    while (!sim.isTieredSeasonFinished(state)) { const next = await playDay(state); seen.push(sha([next.state, next.archives, next.rosterPacks])); state = next.state; }
    const { closed } = closing(state as TieredMatchDayState);
    return [...seen, sha([closed.state, closed.completedRecord, closed.digestSet])];
  };
  const first = await once(), second = await once();
  appendFileSync(out, `${JSON.stringify({ mode: "again", career, points: first.length, same: first.filter((x, i) => x === second[i]).length } satisfies CheckLine)}\n`);
}
async function transfer(career: number, out: string) {
  const made = start(career);
  let state = made.state as unknown as State, points = 0, same = 0;
  const saved = await store(state, [made.seasonPack]);
  while (!sim.isTieredSeasonFinished(state)) {
    const copy = await moved(await saved.exported()), [a, b] = [await playDay(state), await playDay(copy)];
    points += 1;
    if (canonicalJson([a.state, a.archives, a.rosterPacks]) === canonicalJson([b.state, b.archives, b.rosterPacks])) same += 1;
    await saved.commit(a.state, { archives: a.archives, rosterPacks: a.rosterPacks });
    state = a.state;
  }
  appendFileSync(out, `${JSON.stringify({ mode: "transfer", career, points, same } satisfies CheckLine)}\n`);
}

const NOBODY: ReadonlyMap<string, number> = new Map();
function effect(matches: number, first: number, out: string) {
  const state = start(1).state as unknown as { lifecycle: { activeWorld: typeof TIERED_WORLD } }, world = state.lifecycle.activeWorld, at = sim.tieredSavePositions(state as never)!;
  const worse = { ...world, players: world.players.map((p) => (p.bowlingStyle === null ? p : { ...p, skills: { ...p.skills, T20: { ...p.skills.T20,
    control: Math.max(1, p.skills.T20.control - 5), movement: Math.max(1, p.skills.T20.movement - 5), variation: Math.max(1, p.skills.T20.variation - 5) } } })) };
  const pack = buildLifecycleRosterPack(world as never, WORLD_ID, 1, 0), poor = buildLifecycleRosterPack(worse as never, WORLD_ID, 1, 0), byId = new Map(world.players.map((p) => [p.playerId, p]));
  const eleven = world.teams.map((t) => sim.selectSeasonXIV4(t.teamId, t.squadIds.map((id) => ({ player: byId.get(id)!, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } })), at));
  const all: ReadonlyMap<string, number> = new Map(world.players.filter((p) => p.bowlingStyle !== null).map((p) => [p.playerId, 6000]));
  for (let match = first; match < first + matches; match += 1) {
    const tier = match % 3, a = Math.floor(match / 3) % 8, b = (a + 1 + (Math.floor(match / 24) % 7)) % 8, id = `lcxxvi-tired-effect-${match}`;
    for (const way of ["fresh", "tired", "skill"] as const) {
      const s = sim.playTieredReviewsMatch(way === "skill" ? poor : pack, { gameId: "effect", matchId: id, seed: id, groundId: world.grounds[match % world.grounds.length]!.groundId, teams: [eleven[tier * 8 + a]!, eleven[tier * 8 + b]!] },
        { captain: reviewCaptain, moment: sim.computerMatchMoment("effect", id), tired: way === "tired" ? all : NOBODY });
      appendFileSync(out, `${JSON.stringify({ mode: "effect", match, way, runs: cards(s).reduce((n, i) => n + i[0], 0) } satisfies EffectLine)}\n`);
    }
  }
}

export const REST_SEEDS = 10;
function rests(listFile: string, part: number, parts: number, out: string) {
  const list = JSON.parse(readFileSync(listFile, "utf8")) as RestMatch[], packs = new Map<string, StagedRosterPack>();
  const done = new Map<string, number>(), key = (m: Readonly<{ career: number; season: number; matchId: string; side: number }>) => `${m.career}:${m.season}:${m.matchId}:${m.side}`;
  if (existsSync(out)) for (const l of readFileSync(out, "utf8").split("\n").filter(Boolean)) { const k = key(JSON.parse(l) as RestLine); done.set(k, (done.get(k) ?? 0) + 1); }
  for (const [n, m] of list.entries()) {
    // A case stopped part-way is played again from its first seed: the same rows, counted once by the summary.
    if (n % parts !== part || (done.get(key(m)) ?? 0) >= 3 * REST_SEEDS) continue;
    if (!packs.has(m.pack)) { packs.clear(); packs.set(m.pack, JSON.parse(readFileSync(m.pack, "utf8")) as StagedRosterPack); }
    const pack = packs.get(m.pack)!, tired = new Map(Object.entries(m.tired)), restored = new Map([...tired].filter(([id]) => !m.rested.includes(id)));
    const without = m.played.map((t, i) => (i === m.side ? m.unrested : t)) as [T20TeamSelection, T20TeamSelection];
    for (let seed = 1; seed <= REST_SEEDS; seed += 1) for (const way of ["rested", "unrested", "unrested fresh"] as const) {
      const id = `${m.matchId}-again-${m.side}-${seed}`;
      const s = sim.playTieredReviewsMatch(pack, { gameId: "again", matchId: id, seed: id, groundId: m.groundId, teams: way === "rested" ? m.played as [T20TeamSelection, T20TeamSelection] : without },
        { captain: reviewCaptain, moment: sim.computerMatchMoment("again", id), tired: way === "unrested fresh" ? restored : tired });
      const us = m.played[m.side]!.teamId, theirs = projectT20Scorecard(sim.tieredMatchView(s)).innings.find((i) => i.battingTeamId !== us)!, r = s.core.result;
      appendFileSync(out, `${JSON.stringify({ mode: "rest", matchId: m.matchId, career: m.career, season: m.season, side: m.side, seed, way, conceded: theirs.runs, won: r?.kind === "WIN" ? Number(r.winnerTeamId === us) : 0.5 } satisfies RestLine)}\n`);
    }
  }
}

const [mode, a, b, c, d, e] = process.argv.slice(2);
if (mode === "run" && (a === "tired" || a === "fresh") && b && c && d) await run(a, Number(b), Number(c), d, e);
else if (mode === "again" && a && b) await again(Number(a), b);
else if (mode === "transfer" && a && b) await transfer(Number(a), b);
else if (mode === "effect" && a && b && c) effect(Number(a), Number(b), c);
else if (mode === "rests" && a && b && c && d) rests(a, Number(b), Number(c), d);
else throw new Error("see the top of this file");
