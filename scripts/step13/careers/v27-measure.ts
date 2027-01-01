/**
 * The marks for V27 as a whole in docs/decisions/ADR-054-CAREERS-ON-T20-05.md: careers on world state V27 against V26, all on auto.
 *
 *   npx tsc -b
 *   P="npx vite-node --config scripts/step13/careers/v27-measure.config.ts scripts/step13/careers/v27-measure.ts"
 *   $P run <V26|V27> <career 1..4, or 0 to try the program> <seasons> <rows.jsonl>     C3, C5, C5b, C6, W1 to W6
 *   $P again <career> <rows.jsonl>                                                      W7: season 1 twice
 *   $P transfer <career> <rows.jsonl>                                                   C7: season 1, exported and imported at every match day
 *
 * Judged by v27-summary.ts. MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed. Matches the
 * career does not keep are played again from what it stored, and must give the stored scorecard.
 */
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson, type LimitedOversMomentEvent, type StagedRosterPack, type T20Scorecard, type T20TeamSelection } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, type T20InternationalMatchCompletion, type TieredAuctionDecision, type TieredMatchDayState } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed } from "@lcxxvi/persistence/tiered-portable";
import { buildLifecycleRosterPack, createRosterT20Session, projectT20Scorecard, type T20Session } from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import { ABILITIES, NATIONS, TIERED_WORLD } from "../../../tests/helpers/tiered-t20-06.js";

export type Version = "V26" | "V27";
/** Runs, wickets, legal balls. */
export type Innings = readonly [number, number, number];
export type MomentLine = Readonly<{ match: string; id: string; ballLimits: readonly [number, number]; target: number | null }>;
export type RunLine = Readonly<{
  mode: "run"; version: Version; career: number; season: number; scheduled: number; club: Innings[][]; washedOut: number;
  international: Innings[][]; overturned: number;
  /** The managed club's matches in order, each with its moment; then every moment found in any other match. */
  own: (MomentLine | null)[]; elsewhere: MomentLine[];
  elevens: number; elevensNotRepicked: number; keptOut: number; tirednessChecked: number; tirednessDiffers: number;
  tableRows: number; tableDiffers: string[]; broken: string[]; eventsRead: number;
  seasonMs: number; daysMs: number; closeMs: number; largestKept: number; exportBytes: number;
}>;
export type AgainLine = Readonly<{ mode: "again"; career: number; days: number; same: boolean }>;
export type TransferLine = Readonly<{ mode: "transfer"; career: number; points: number; same: number }>;

const CLUBS = ["team-03", "team-09", "team-15", "team-21"] as const, WORLD_ID = "world-careers-v27", AT = "2027-03-01T00:00:00.000Z", OWNER = "owner-measure";
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const sha = (v: unknown) => createHash("sha256").update(canonicalJson(v)).digest("hex");
const bytesOf = (v: unknown) => Buffer.byteLength(canonicalJson(v));
type State = sim.TieredCareerSaveState;
type Event = Readonly<{ type: string; payload: Record<string, unknown> }>;
type Delivery = Readonly<{ bowlerId: string; legality: string; batRuns: number; extras: Readonly<Record<string, number>>; dismissal: unknown }>;
type Archive = Readonly<{ matchId: string; events: readonly Event[]; preparation: never }>;
type Club = Readonly<{ fixtureId: string; matchId: string; homeTeamId: string; awayTeamId: string; matchDayDate: string; selectedTeams: [T20TeamSelection, T20TeamSelection]; scorecard?: T20Scorecard }>;
type OpeningState = Readonly<{ careerId: string; controlledTeamId: string; currentSeasonNumber: number; lifecycle: { activeWorld: never };
  currentSeason: { calendar: { fixtures: readonly { matchId: string; internationalFixtureId: string; matchSeed: string; windowIndex: 1 | 2 }[] }; tiers: readonly { schedule: { gameId: string; fixtures: readonly { fixtureId: string; matchId: string; matchSeed: string; groundId: string }[] } }[] } }>;
const inside = sim as unknown as {
  measurePlan: (i: object) => { seasonInput: sim.TieredSeasonInput }; measurePress: (s: State, officer: unknown, fill: string) => unknown;
};

const start = (version: Version, career: number) => {
  const seed = `lcxxvi-careers-v27-all-${career === 0 ? "smoke" : String(career).padStart(2, "0")}`;
  return sim.createNewTieredWorldState({
    worldId: WORLD_ID, careerId: `career-${seed}`, baseSeed: seed, startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId: career === 0 ? "team-05" : CLUBS[career - 1]!,
    worldStateVersion: version === "V27" ? PERSISTENT_WORLD_STATE_V27_VERSION : PERSISTENT_WORLD_STATE_V26_VERSION, nameLayer: "V2", abilities: ABILITIES,
  } as never);
};
const playDay = (state: State, version: Version) => sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: NATIONS, pressOfficer, ...(version === "V27" ? { reviewCaptain } : {}) } as never, turn) as Promise<sim.TieredMatchDayAdvance>;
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
async function store(first: State, rosterPacks: readonly unknown[]) {
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  if (!(await repo.acquireLease("s", OWNER, 1_000))) throw new Error("LEASE");
  let revision: number | null = null, now = 1_000;
  const commit = async (state: State, rest: object) => {
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Measure", ownerId: OWNER, updatedAt: AT, expectedRevision: revision, state, now: (now += 1), ...rest } as never);
    revision = state.revision;
  };
  await commit(first, { rosterPacks });
  return { commit, exported: () => exportPortableCurrentStreamed(repo, "s", AT) };
}
/** An export imported into an empty store, and the career read back from there. */
async function moved(file: Uint8Array): Promise<State> {
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  if (!(await repo.acquireLease("copy", OWNER, 1_000))) throw new Error("LEASE");
  await importPortableStreamed(repo, file, { saveId: "copy", title: "Copy", ownerId: OWNER, updatedAt: AT, now: 1_001, checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts } });
  return (await repo.load("copy"))!.state as State;
}

/** What a match's events say, worked out here and not by the engine. */
function read(events: readonly Event[]) {
  const innings: { battingTeamId: string; runs: number; wickets: number; bowlers: string[] }[] = [];
  let moment: LimitedOversMomentEvent | null = null, moments = 0, overturned = 0;
  for (const { type, payload } of events) {
    if (type === "INNINGS_STARTED") innings.push({ battingTeamId: payload.battingTeamId as string, runs: 0, wickets: 0, bowlers: [] });
    else if (type === "DELIVERY_RECORDED") {
      const d = payload.event as Delivery, i = innings.at(-1)!;
      i.runs += d.batRuns + Object.values(d.extras).reduce((a, b) => a + b, 0);
      if (d.dismissal) i.wickets += 1;
      if (d.legality === "LEGAL") i.bowlers.push(d.bowlerId);
    } else if (type === "REVIEW_DECIDED") overturned += payload.outcome === "OVERTURNED" ? 1 : 0;
    else if ("ballLimits" in payload && "consequence" in payload) { moment = payload as unknown as LimitedOversMomentEvent; moments += 1; }
  }
  if (moments > 1 || innings.length !== 2) throw new Error("EVENTS_NOT_UNDERSTOOD");
  return { innings, moment, overturned };
}
type Read = ReturnType<typeof read>;
const momentLine = (match: string, m: LimitedOversMomentEvent): MomentLine => ({ match, id: m.id, ballLimits: [m.ballLimits[0]!, m.ballLimits[1]!], target: m.target?.after ?? null });
/** The laws, from the balls recorded. */
function broken({ innings, moment }: Read, teams: readonly T20TeamSelection[]): string[] {
  const found: string[] = [], limits = moment?.ballLimits ?? [120, 120], target = moment?.target?.after ?? innings[0]!.runs + 1;
  innings.forEach((l, index) => {
    const balls = l.bowlers, overs = Array.from({ length: Math.ceil(balls.length / 6) }, (_, n) => new Set(balls.slice(n * 6, n * 6 + 6)));
    if (balls.length === 0 || balls.length > limits[index]!) found.push("BALLS");
    if (overs.some((o) => o.size !== 1)) found.push("OVER_SHARED");
    if (overs.some((o, n) => n > 0 && [...o].some((id) => overs[n - 1]!.has(id)))) found.push("TWO_OVERS_RUNNING");
    if ([...new Set(balls)].some((id) => balls.filter((x) => x === id).length > 24)) found.push("OVER_FOUR_OVERS");
    if (balls.includes(teams.find((t) => t.teamId !== l.battingTeamId)!.keeperId)) found.push("KEEPER_BOWLED");
    if (balls.length !== limits[index] && l.wickets !== 10 && !(index === 1 && l.runs >= target)) found.push("ENDED_EARLY");
  });
  return found;
}
/** Net run rate, owner item 395, from the events: balls a side bowled out could have had; a reworked target less one over the shorter innings. */
function rates({ innings, moment }: Read): [number, number][] {
  const limits = moment?.ballLimits ?? [120, 120];
  return innings.map((l, index) => (index === 0 && moment?.target ? [moment.target.after - 1, limits[1]!] : [l.runs, l.wickets === 10 ? limits[index]! : l.bowlers.length]));
}
const card = (c: T20Scorecard): Innings[] => c.innings.map((i) => [i.runs, i.wickets, i.legalBalls]);

/** C5: today's elevens picked again as they were, which must give the stored ones, and as if nobody were tired. */
function elevensOf(state: State, version: Version) {
  const opening = ("opening" in state ? state.opening : state) as unknown as OpeningState;
  const press = inside.measurePress(state, pressOfficer, "PLAYED"), plan = inside.measurePlan({ state: opening, nationPack: NATIONS, press, ...(version === "V27" ? { reviewCaptain } : {}) });
  const resume = "progress" in state ? sim.tieredSeasonCursorOf(state.progress) : null, picked = new Map<string, [string[], string[]][]>(), done = new Error("DAY_READ");
  const onDayStart: NonNullable<sim.TieredSeasonInput["onDayStart"]> = (day) => {
    const clubs = opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures as unknown as { matchId: string; matchDayDate: string; homeTeamId: string; awayTeamId: string }[]).filter((f) => f.matchDayDate === day.date);
    const nations = (opening.currentSeason.calendar.fixtures as unknown as { matchId: string; matchDate: string; hostNationId: string; awayNationId: string; windowIndex: number }[]).filter((f) => f.matchDate === day.date);
    if (clubs.length + nations.length === 0) return;
    const rested = { ...day.careerState, playerConditions: day.careerState.playerConditions.map((c) => ({ ...c, fatigueBp: 0 })) };
    const both = (teamId: string, squadIds: readonly string[], unavailable: ReadonlySet<string>, more: object): [string[], string[]] => {
      const of = (careerState: typeof rested) => [...sim.selectTieredEleven({ teamId, squadIds, pack: day.pack, careerState, unavailable, ...more }).selection.playerIds];
      return [of(day.careerState), of(rested)];
    };
    const off = sim.unavailablePlayerIds(day.date, day.manualEntries, day.callUps.entries), offNation = sim.unavailablePlayerIds(day.date, day.manualEntries);
    for (const f of clubs) picked.set(f.matchId, [f.homeTeamId, f.awayTeamId].map((id) => both(id, day.pack.world.teams.find((t) => t.teamId === id)!.squadIds, off, { morale: day.morale, positions: day.positions })));
    const squads = resume?.squads ?? [], positions = day.positions && { ...day.positions, alwaysPlays: () => false };
    for (const f of nations) picked.set(f.matchId, [f.hostNationId, f.awayNationId].map((id) => both(id, squads.find((s) => s.nationId === id && s.windowIndex === f.windowIndex)!.playerIds, offNation, { positions })));
    throw done;
  };
  try {
    const steps = sim.tieredSeasonDaySteps({ ...plan.seasonInput, onDayStart }, resume);
    for (let s = steps.next(); !s.done; s = steps.next());
  } catch (e) { if (e !== done) throw e; }
  return picked;
}

async function run(version: Version, career: number, seasons: number, out: string) {
  const made = start(version, career);
  let opening = made.state as unknown as State;
  const saved = await store(opening, [made.seasonPack]);
  for (let season = 1; season <= seasons; season += 1) {
    const wall = Date.now(), o = opening as unknown as OpeningState, archives = new Map<string, Archive>(), picked = new Map<string, [string[], string[]][]>();
    let state = opening, daysMs = 0, largestKept = 0;
    while (!sim.isTieredSeasonFinished(state)) {
      if (season <= 4) for (const [id, two] of elevensOf(state, version)) picked.set(id, two);
      const began = cpu(), next = await playDay(state, version);
      daysMs += cpu() - began;
      for (const a of next.archives) { archives.set(a.matchId, a as unknown as Archive); largestKept = Math.max(largestKept, bytesOf(a)); }
      await saved.commit(next.state, { archives: next.archives, rosterPacks: next.rosterPacks });
      state = next.state;
    }
    const finished = state as TieredMatchDayState, { closed, ms: closeMs } = closing(finished), record = closed.completedRecord;
    const pack = buildLifecycleRosterPack(o.lifecycle.activeWorld, WORLD_ID, o.currentSeasonNumber, 0), schedules = o.currentSeason.tiers.map((t) => t.schedule);
    const fixtures = new Map(schedules.flatMap((s) => s.fixtures.map((f) => [f.matchId, { ...f, gameId: s.gameId }] as const)));
    const all = record.tiers.map((t) => t.completedMatches as unknown as readonly Club[]), clubs = all.map((t) => t.filter((c) => c.scorecard !== undefined)), nations = finished.progress.internationalCompletions as readonly T20InternationalMatchCompletion[];
    const internationalPacks = new Map<number, StagedRosterPack>();
    const intlPack = (w: 1 | 2) => internationalPacks.get(w) ?? (() => { const p = sim.buildInternationalRosterPack({ seasonPack: pack, nationPack: NATIONS, squads: finished.progress.squads.filter((s) => s.windowIndex === w), gameId: schedules[0]!.gameId, windowIndex: w }); internationalPacks.set(w, p); return p; })();

    let elevens = 0, elevensNotRepicked = 0, keptOut = 0, tirednessChecked = 0, tirednessDiffers = 0, overturned = 0, eventsRead = 0;
    if (season <= 4) for (const c of [...clubs.flat(), ...nations]) c.selectedTeams.forEach((team, i) => {
      const [again, rested] = picked.get(c.matchId)![i]!;
      elevens += 1;
      if (canonicalJson(again) !== canonicalJson(team.playerIds)) elevensNotRepicked += 1;
      keptOut += rested.filter((id) => !team.playerIds.includes(id)).length;
    });
    const wrong: string[] = [], tableDiffers: string[] = [], elsewhere: MomentLine[] = [], ownMoments = new Map<string, MomentLine>();
    let tableRows = 0;
    if (version === "V26") {
      // C5b: the hash V26 kept of the tiredness it gave each match, against the new rule on that match's events.
      const applied = new Map(finished.progress.careerState.appliedMatchConditions.map((e) => [e.matchId, e.payloadSha256]));
      for (const a of archives.values()) {
        const club = clubs.flat().find((c) => c.matchId === a.matchId), nation = nations.find((c) => c.matchId === a.matchId);
        const from = club ? pack : intlPack(nation!.windowIndex as 1 | 2), { setup } = createRosterT20Session(from, a.preparation), old = finished.progress;
        const delta = sim.conditionDeltaByBallsBowled({ seasonId: old.seasonId, fixtureId: club?.fixtureId ?? nation!.internationalFixtureId, matchId: a.matchId, matchDayDate: club?.matchDayDate ?? nation!.matchDate,
          session: { setup, events: a.events, core: { phase: "COMPLETE" } } as unknown as T20Session });
        tirednessChecked += 1;
        if (sha(delta) !== applied.get(a.matchId)) tirednessDiffers += 1;
      }
    } else {
      // Owner item 407: each match again with the tiredness the season's results gave it.
      const dates = new Map([...clubs.flat().map((c) => [c.matchId, c.matchDayDate] as const), ...nations.map((c) => [c.matchId, c.matchDate] as const)]);
      const tiredFor = (matchId: string) => { const date = dates.get(matchId)!; return sim.startingTirednessOn(date, sim.recentWorkOf(finished.progress as never, date), pack.world.players); };
      const eventsOf = (matchId: string, from: () => StagedRosterPack, ask: Readonly<{ gameId: string; seed: string; groundId: string }>, teams: readonly T20TeamSelection[], stored: T20Scorecard): Read => {
        const kept = archives.get(matchId);
        let events: readonly Event[];
        if (kept) events = kept.events;
        else {
          const s = sim.playTieredReviewsMatch(from(), { ...ask, matchId, teams: teams as [T20TeamSelection, T20TeamSelection] }, { captain: reviewCaptain, moment: sim.computerMatchMoment(o.careerId, matchId), tired: tiredFor(matchId) });
          if (canonicalJson(projectT20Scorecard(sim.tieredMatchView(s))) !== canonicalJson(stored)) throw new Error(`NOT_THE_CAREERS_MATCH ${matchId}`);
          events = s.events as unknown as readonly Event[];
        }
        const r = read(events);
        eventsRead += 1;
        if (canonicalJson(r.innings.map((i) => [i.runs, i.wickets, i.bowlers.length])) !== canonicalJson(card(stored))) wrong.push(`${matchId}:SCORE`);
        wrong.push(...broken(r, teams).map((b) => `${matchId}:${b}`));
        return r;
      };
      record.tiers.forEach((tier, t) => {
        const sums = new Map(tier.table.map((row) => [row.teamId, [0, 0, 0, 0]]));
        for (const c of clubs[t]!) {
          const f = fixtures.get(c.matchId)!, r = eventsOf(c.matchId, () => pack, { gameId: f.gameId, seed: f.matchSeed, groundId: f.groundId }, c.selectedTeams, c.scorecard!), two = rates(r);
          r.innings.forEach((l, i) => { const mine = sums.get(l.battingTeamId)!, other = two[1 - i]!; mine[0]! += two[i]![0]; mine[1]! += two[i]![1]; mine[2]! += other[0]; mine[3]! += other[1]; });
          if (r.moment) { if (c.homeTeamId === o.controlledTeamId || c.awayTeamId === o.controlledTeamId) ownMoments.set(c.matchId, momentLine(c.matchId, r.moment)); else elsewhere.push(momentLine(c.matchId, r.moment)); }
        }
        for (const row of tier.table) { tableRows += 1; if (canonicalJson(sums.get(row.teamId)) !== canonicalJson([row.runsFor, row.ballsFor, row.runsAgainst, row.ballsAgainst])) tableDiffers.push(row.teamId); }
      });
      for (const c of nations) {
        const f = o.currentSeason.calendar.fixtures.find((x) => x.matchId === c.matchId)!;
        const r = eventsOf(c.matchId, () => intlPack(f.windowIndex), { gameId: schedules[0]!.gameId, seed: f.matchSeed, groundId: c.groundId }, c.selectedTeams, c.scorecard);
        overturned += r.overturned;
        if (r.moment) elsewhere.push(momentLine(c.matchId, r.moment));
      }
    }
    const own = clubs.flat().filter((c) => c.homeTeamId === o.controlledTeamId || c.awayTeamId === o.controlledTeamId).sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : 1)).map((c) => ownMoments.get(c.matchId) ?? null);
    await saved.commit(closed.state as unknown as State, { completedRecords: [record], digestSets: [closed.digestSet] });
    let exportBytes = 0;
    if (season === 4 || (career === 0 && season === seasons)) {
      const file = await saved.exported();
      exportBytes = file.byteLength;
      if (canonicalJson(await moved(file)) !== canonicalJson(closed.state)) throw new Error("NOT_THE_SAME_CAREER_AFTER_IMPORT");
    }
    const line: RunLine = {
      mode: "run", version, career, season, scheduled: fixtures.size + o.currentSeason.calendar.fixtures.length, club: clubs.map((t) => t.map((c) => card(c.scorecard!))).flat(), washedOut: all.flat().length - clubs.flat().length,
      international: nations.map((c) => card(c.scorecard)), overturned, own, elsewhere, elevens, elevensNotRepicked, keptOut, tirednessChecked, tirednessDiffers, tableRows, tableDiffers, broken: wrong, eventsRead,
      seasonMs: daysMs + closeMs, daysMs, closeMs, largestKept, exportBytes,
    };
    appendFileSync(out, `${JSON.stringify(line)}\n`);
    console.error(`${version} career ${career} season ${season}: ${Math.round((Date.now() - wall) / 1000)} s, of which the season's own processor time ${Math.round(line.seasonMs / 1000)} s`);
    opening = closed.state as unknown as State;
  }
}

async function again(career: number, out: string) {
  const once = async () => {
    const made = start("V27", career), seen = [sha(made.state)];
    let state = made.state as unknown as State;
    while (!sim.isTieredSeasonFinished(state)) { const next = await playDay(state, "V27"); seen.push(sha([next.state, next.archives, next.rosterPacks])); state = next.state; }
    const { closed } = closing(state as TieredMatchDayState);
    return [...seen, sha([closed.state, closed.completedRecord, closed.digestSet])];
  };
  const first = await once(), second = await once();
  appendFileSync(out, `${JSON.stringify({ mode: "again", career, days: first.length - 2, same: canonicalJson(first) === canonicalJson(second) } satisfies AgainLine)}\n`);
}

async function transfer(career: number, out: string) {
  const made = start("V27", career);
  let state = made.state as unknown as State, points = 0, same = 0;
  const saved = await store(state, [made.seasonPack]);
  while (!sim.isTieredSeasonFinished(state)) {
    const copy = await moved(await saved.exported()), [a, b] = [await playDay(state, "V27"), await playDay(copy, "V27")];
    points += 1;
    if (canonicalJson([a.state, a.archives, a.rosterPacks]) === canonicalJson([b.state, b.archives, b.rosterPacks])) same += 1;
    await saved.commit(a.state, { archives: a.archives, rosterPacks: a.rosterPacks });
    state = a.state;
  }
  appendFileSync(out, `${JSON.stringify({ mode: "transfer", career, points, same } satisfies TransferLine)}\n`);
}

const [mode, a, b, c, d] = process.argv.slice(2);
if (mode === "run" && (a === "V26" || a === "V27") && b && c && d) await run(a, Number(b), Number(c), d);
else if (mode === "again" && a && b) await again(Number(a), b);
else if (mode === "transfer" && a && b) await transfer(Number(a), b);
