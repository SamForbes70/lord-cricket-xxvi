/**
 * Step 1 of docs/pavilion/step13/REST_TIRED_PLAYERS.md: how tired the players of a world state V27 career are when elevens are
 * picked, how much cricket they have played, and what leaving one of them out would cost. No new policy is played here.
 *
 *   npx tsc -b
 *   npx vite-node --config scripts/step13/careers/v27-measure.config.ts scripts/step13/careers/tiredness-look.ts <career> <seasons> <rows.jsonl>
 *   npx vite-node scripts/step13/careers/tiredness-look.ts summary <rows.jsonl>...
 *
 * MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed. Seeds `lcxxvi-rest-look-01` and on are
 * for looking and are used for no mark.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson, type T20Scorecard, type T20TeamSelection } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V27_VERSION, type TieredAuctionDecision, type TieredMatchDayState } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { isBowlingCapable } from "@lcxxvi/data";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import { ABILITIES, NATIONS, TIERED_WORLD } from "../../../tests/helpers/tiered-t20-06.js";

/** One player in one eleven, as the side was picked. */
type Pick = Readonly<{
  side: "CLUB" | "NATION"; tier: number; tired: number; bowls: boolean; daysSince: number | null;
  /** Matches, balls bowled in the seven days before today. */
  matches7: number; balls7: number;
  /** Clubs only: the fall in the eleven's skill, in points a skill, if the player were left out; null if no legal eleven were left. */
  cost: number | null;
  id: string; team: string; day: number;
  /** Days ago and balls bowled, each match of the last 21 days the player bowled in. */
  loads: readonly (readonly [number, number])[];
  /** The club's captain, its keeper, or a player who always plays. */
  fixed: boolean;
}>;
type Row = Readonly<{
  career: number; season: number; picks: Pick[]; squad: number[]; available: number[];
  /** Tiredness of each player it touched, straight after a match day, before a night's recovery. */
  after: number[]; seasonMatches: number[]; seasonBalls: number[];
  /** Matches played again with every player at 9,000 tired, and how many gave the same balls. */
  replayed: number; replayedSame: number;
}>;
type State = sim.TieredCareerSaveState;
const CLUBS = ["team-04", "team-10", "team-16", "team-22"] as const;
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });
const inside = sim as unknown as { measurePlan: (i: object) => { seasonInput: sim.TieredSeasonInput }; measurePress: (s: State, officer: unknown, fill: string) => unknown };
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
type Played = Readonly<{ matchDate?: string; matchDayDate?: string; selectedTeams?: readonly T20TeamSelection[]; scorecard?: T20Scorecard }>;

function closing(state: TieredMatchDayState): State {
  const setup = sim.previewTieredRenewals({ state, nationPack: NATIONS, pressOfficer });
  const renewals = { decisions: setup.candidates.map((x) => [x.player.playerId, x.suggestedKeep ? x.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [], close = { state, nationPack: NATIONS, renewals, pressOfficer };
  const auction = sim.previewTieredAuction({ ...close, auction: { run: runTieredAuction, decisions } }).setup;
  while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
  return sim.closeTieredWorldSeason({ ...close, auction: { run: runTieredAuction, decisions } }).state as unknown as State;
}
/** Balls bowled by each player of a scorecard, and everyone who played. */
function workOf(m: Played): Map<string, number> {
  const work = new Map<string, number>((m.selectedTeams ?? []).flatMap((t) => t.playerIds.map((id) => [id, 0] as const)));
  for (const i of m.scorecard?.innings ?? []) for (const [id, b] of Object.entries(i.bowling)) if (b.legalBalls > 0) work.set(id, work.get(id)! + b.legalBalls);
  return work;
}

async function look(career: number, seasons: number, out: string) {
  const seed = `lcxxvi-rest-look-${String(career).padStart(2, "0")}`;
  let opening = sim.createNewTieredWorldState({
    worldId: "world-rest-look", careerId: `career-${seed}`, baseSeed: seed, startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId: CLUBS[(career - 1) % 4],
    worldStateVersion: PERSISTENT_WORLD_STATE_V27_VERSION, nameLayer: "V2", abilities: ABILITIES,
  } as never).state as unknown as State;
  for (let season = 1; season <= seasons; season += 1) {
    let state = opening, replayed = 0, replayedSame = 0;
    const picks: Pick[] = [], squad: number[] = [], available: number[] = [], after: number[] = [], done = new Error("DAY_READ");
    while (!sim.isTieredSeasonFinished(state)) {
      const from = "progress" in state ? state.opening : state, press = inside.measurePress(state, pressOfficer, "PLAYED");
      const plan = inside.measurePlan({ state: from, nationPack: NATIONS, press, reviewCaptain }), resume = "progress" in state ? sim.tieredSeasonCursorOf(state.progress) : null;
      const past = [...(resume?.tierCompletions.flat() ?? []), ...(resume?.internationalCompletions ?? [])].map((m) => m as unknown as Played).map((m) => ({ day: dayNumber(m.matchDate ?? m.matchDayDate!), work: workOf(m) }));
      const { schedules, calendar } = { schedules: (from as never as { currentSeason: { tiers: { schedule: { fixtures: never[] } }[] } }).currentSeason.tiers.map((t) => t.schedule), calendar: (from as never as { currentSeason: { calendar: { fixtures: { matchDate: string; hostNationId: string; awayNationId: string; windowIndex: number }[] } } }).currentSeason.calendar };
      const onDayStart: NonNullable<sim.TieredSeasonInput["onDayStart"]> = (day) => {
        const clubs = schedules.flatMap((s, tier) => (s.fixtures as unknown as { fixtureId: string; matchId: string; matchDayDate: string; homeTeamId: string; awayTeamId: string }[]).filter((f) => f.matchDayDate === day.date).map((f) => ({ f, tier: tier + 1, schedule: s })));
        const nations = calendar.fixtures.filter((f) => f.matchDate === day.date);
        if (clubs.length + nations.length === 0) return;
        const today = dayNumber(day.date), byId = new Map(day.pack.world.players.map((p) => [p.playerId, p])), tired = new Map(day.careerState.playerConditions.map((c) => [c.playerId, c.fatigueBp]));
        const points = (id: string) => day.morale?.points(id) ?? 0;
        const batting = (id: string) => { const k = byId.get(id)!.skills.T20; return (k.timing + k.power + k.defence + k.rotation) / 4 + points(id); };
        const bowling = (id: string) => { const k = byId.get(id)!.skills.T20; return (k.control + k.movement + k.variation) / 3 + points(id); };
        const note = (id: string, team: string, side: Pick["side"], tier: number, cost: number | null, fixed: boolean): Pick => {
          const mine = past.filter((m) => m.work.has(id)), week = mine.filter((m) => today - m.day <= 7);
          return { side, tier, tired: tired.get(id)!, bowls: isBowlingCapable(byId.get(id)!), daysSince: mine.length ? today - Math.max(...mine.map((m) => m.day)) : null,
            matches7: week.length, balls7: week.reduce((n, m) => n + m.work.get(id)!, 0), cost,
            id, team, day: today, loads: mine.filter((m) => today - m.day <= 21 && m.work.get(id)! > 0).map((m) => [today - m.day, m.work.get(id)!] as const), fixed };
        };
        const off = sim.unavailablePlayerIds(day.date, day.manualEntries, day.callUps.entries);
        for (const { f, tier } of clubs) for (const teamId of [f.homeTeamId, f.awayTeamId]) {
          const squadIds = day.pack.world.teams.find((t) => t.teamId === teamId)!.squadIds;
          const pick = (without?: string) => sim.selectTieredEleven({ teamId, squadIds, pack: day.pack, careerState: day.careerState, unavailable: without ? new Set([...off, without]) : off, morale: day.morale, positions: day.positions }).selection;
          const xi = pick();
          squad.push(squadIds.length); available.push(squadIds.filter((id) => !off.has(id)).length);
          for (const id of xi.playerIds) {
            let cost: number | null = null;
            try {
              const other = pick(id).playerIds.filter((x) => !xi.playerIds.includes(x));
              const skill = isBowlingCapable(byId.get(id)!) ? bowling : batting;
              if (other.length === 1) cost = skill(id) - skill(other[0]!);
            } catch { /* no legal eleven without the player */ }
            picks.push(note(id, teamId, "CLUB", tier, cost, id === xi.keeperId || id === day.morale?.captainOf(teamId) || (day.positions?.alwaysPlays(id) ?? false)));
          }
        }
        for (const f of nations) for (const nationId of [f.hostNationId, f.awayNationId]) {
          const positions = day.positions && { ...day.positions, alwaysPlays: () => false }, squadIds = resume!.squads.find((s) => s.nationId === nationId && s.windowIndex === f.windowIndex)!.playerIds;
          const xi = sim.selectTieredEleven({ teamId: nationId, squadIds, pack: day.pack, careerState: day.careerState, unavailable: sim.unavailablePlayerIds(day.date, day.manualEntries), positions }).selection;
          for (const id of xi.playerIds) picks.push(note(id, nationId, "NATION", 0, null, false));
        }
        // The same match with everyone nearly spent: equal tiredness leaves every tie as it was, so the elevens are the same.
        if (clubs.length && replayed < 12) {
          const spent = { ...day.careerState, playerConditions: day.careerState.playerConditions.map((c) => ({ ...c, fatigueBp: 9000 })) };
          for (const { f, tier, schedule } of clubs.filter((_, i) => i % 4 === 0)) {
            const events = [day.careerState, spent].map((careerState) => canonicalJson(sim.simulateTierFixture({ pack: day.pack, model: day.model, schedule: schedule as never, tierId: `tier-${tier}` as never, fixture: f as never, careerState, manualEntries: day.manualEntries, callUpEntries: day.callUps.entries,
              morale: day.morale, positions: day.positions, captain: "LC_FIXTURE_CAPTAIN_V3", reviews: { captain: reviewCaptain, moment: sim.computerMatchMoment("look", f.matchId), tired: day.tired! } }).session.events));
            replayed += 1; if (events[0] === events[1]) replayedSame += 1;
          }
        }
        throw done;
      };
      try { const steps = sim.tieredSeasonDaySteps({ ...plan.seasonInput, onDayStart }, resume); for (let s = steps.next(); !s.done; s = steps.next()); } catch (e) { if (e !== done) throw e; }
      state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: NATIONS, pressOfficer, reviewCaptain } as never, turn) as sim.TieredMatchDayAdvance).state as State;
      after.push(...(state as TieredMatchDayState).progress.careerState.playerConditions.map((c) => c.fatigueBp).filter((n) => n > 0));
    }
    const finished = state as TieredMatchDayState, total = new Map<string, [number, number]>();
    for (const m of [...finished.progress.tierCompletions.flat(), ...finished.progress.internationalCompletions]) for (const [id, balls] of workOf(m as unknown as Played)) { const t = total.get(id) ?? [0, 0]; total.set(id, [t[0] + 1, t[1] + balls]); }
    appendFileSync(out, `${JSON.stringify({ career, season, picks, squad, available, after, seasonMatches: [...total.values()].map((t) => t[0]), seasonBalls: [...total.values()].map((t) => t[1]), replayed, replayedSame } satisfies Row)}\n`);
    console.error(`career ${career} season ${season} read`);
    if (season < seasons) opening = closing(finished);
  }
}

function summary(files: readonly string[]) {
  const rows = files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row)), n = rows.length, picks = rows.flatMap((r) => r.picks);
  const at = (v: readonly number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))]!;
  const spread = (v: readonly number[], d = 0) => (v.length ? `least ${at(v, 0).toFixed(d)}, quarter ${at(v, 0.25).toFixed(d)}, middle ${at(v, 0.5).toFixed(d)}, three quarters ${at(v, 0.75).toFixed(d)}, nine in ten ${at(v, 0.9).toFixed(d)}, most ${v.reduce((a, b) => Math.max(a, b), -Infinity).toFixed(d)} (${v.length})` : "none");
  const count = (v: readonly (number | null)[]) => [...v.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<number | null, number>())].sort((a, b) => (a[0] ?? 99) - (b[0] ?? 99)).map(([k, c]) => `${k ?? "first match"}: ${c}`).join(", ");
  const club = picks.filter((p) => p.side === "CLUB"), nation = picks.filter((p) => p.side === "NATION");
  console.log(`${n} seasons, ${picks.length} places in elevens (${club.length} club, ${nation.length} international)`);
  console.log(`tired when picked: ${picks.filter((p) => p.tired > 0).length} places above zero; highest ${picks.reduce((a, p) => Math.max(a, p.tired), 0)}`);
  console.log(`tired straight after a match day, those above zero: ${spread(rows.flatMap((r) => r.after))}`);
  console.log(`same match with everyone 9,000 tired: ${rows.reduce((a, r) => a + r.replayedSame, 0)} of ${rows.reduce((a, r) => a + r.replayed, 0)} gave the same balls`);
  console.log(`days since the last match, club: ${count(club.map((p) => p.daysSince))}`);
  console.log(`days since the last match, international: ${count(nation.map((p) => p.daysSince))}`);
  console.log(`matches in the seven days before, club: ${count(club.map((p) => p.matches7))}`);
  console.log(`matches in the seven days before, international: ${count(nation.map((p) => p.matches7))}`);
  console.log(`balls bowled in the seven days before, club bowlers: ${spread(club.filter((p) => p.bowls).map((p) => p.balls7))}`);
  for (const least of [36, 48, 60, 72, 84, 96]) { const w = club.filter((p) => p.balls7 >= least), known = w.filter((p) => p.cost !== null); console.log(`  at least ${least}: ${(w.length / n / 24).toFixed(2)} a club a season; the cost was 3 or less for ${(known.filter((p) => p.cost! <= 3).length / n / 24).toFixed(2)}, 6 or less for ${(known.filter((p) => p.cost! <= 6).length / n / 24).toFixed(2)}`); }
  for (const least of [2, 3, 4]) console.log(`  club places after at least ${least} matches in seven days: ${(club.filter((p) => p.matches7 >= least).length / n / 24).toFixed(2)} a club a season`);
  // What a rule would do, worked out from these rows and not played: one bowler a side at most, the busiest first; a match missed counts as no balls, and only a bowler who bowled in the last four days.
  const rested = (days: number, least: number, most: number) => {
    const counts = new Map<string, number>(), costs: number[] = [];
    for (const row of rows) {
      const missed = new Set<string>(), sides = new Map<string, Pick[]>();
      for (const team of new Set(row.picks.map((p) => p.team))) counts.set(`${row.career} ${row.season} ${team}`, 0);
      for (const p of row.picks) if (p.side === "CLUB") sides.set(`${p.day} ${p.team}`, [...(sides.get(`${p.day} ${p.team}`) ?? []), p]);
      for (const side of sides.values()) {
        const load = (p: Pick) => p.loads.filter(([ago]) => ago <= days && !missed.has(`${p.id} ${p.day - ago}`)).reduce((a, [, balls]) => a + balls, 0);
        const out = side.filter((p) => p.bowls && !p.fixed && p.cost !== null && p.cost <= most && load(p) >= least && p.loads.some(([ago]) => ago <= 4 && !missed.has(`${p.id} ${p.day - ago}`))).sort((a, b) => load(b) - load(a) || a.cost! - b.cost!)[0];
        if (!out) continue;
        missed.add(`${out.id} ${out.day}`); costs.push(out.cost!);
        const key = `${row.career} ${row.season} ${out.team}`; counts.set(key, counts.get(key)! + 1);
      }
    }
    const v = [...counts].filter(([k]) => k.includes("team-")).map(([, c]) => c);
    return `${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} a club a season, most ${Math.max(...v)}, none for ${((v.filter((c) => c === 0).length / v.length) * 100).toFixed(0)}% of clubs, mean cost ${(costs.reduce((a, b) => a + b, 0) / Math.max(1, costs.length)).toFixed(1)}`;
  };
  for (const [days, loads] of [[7, [48]], [12, [72, 84, 96]], [15, [96, 108]]] as const) for (const least of loads) for (const most of [2, 3, 4, 6]) console.log(`  a rule of ${least} balls in ${days} days, cost at most ${most}: ${rested(days, least, most)}`);
  console.log(`squad size: ${spread(rows.flatMap((r) => r.squad))}`);
  console.log(`available on the day: ${spread(rows.flatMap((r) => r.available))}`);
  for (const tier of [1, 2, 3]) for (const bowls of [true, false]) { const w = club.filter((p) => p.tier === tier && p.bowls === bowls); console.log(`cost of leaving one out, tier ${tier}, ${bowls ? "bowlers and all-rounders" : "batters and keepers"}: ${spread(w.flatMap((p) => (p.cost === null ? [] : [p.cost])), 1)}; no single replacement ${w.filter((p) => p.cost === null).length}`); }
  console.log(`matches a player a season: ${spread(rows.flatMap((r) => r.seasonMatches))}`);
  console.log(`balls bowled a player a season, those who bowled: ${spread(rows.flatMap((r) => r.seasonBalls.filter((b) => b > 0)))}`);
}

const [first, second, third] = process.argv.slice(2);
if (first === "summary") summary(process.argv.slice(3));
else if (first && second && third) await look(Number(first), Number(second), third);
