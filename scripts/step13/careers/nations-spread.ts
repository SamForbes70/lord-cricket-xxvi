/**
 * How far apart the eight nations of a world state V28 career stand (docs/pavilion/step13/REAL_NATIONS.md section 9): the squads named for
 * the first window of new careers, every pair playing at neutral grounds. Cheap enough to try home levels with.
 *
 *   npx tsc -b && npx vite-node scripts/step13/careers/nations-spread.ts <careers> <matches a pair and career> [eight home levels, by commas, or -] [no-stars]
 *
 * MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed.
 */
import { PERSISTENT_WORLD_STATE_V28_VERSION, type PersistentWorldStateV28 } from "@lcxxvi/contracts/tiered";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { buildLifecycleRosterPack, projectT20Scorecard } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import { REAL_NATIONS, tieredCareer } from "../../../tests/helpers/tiered-t20-06.js";

const [careers = "2", each = "4", levels = "-", stars] = process.argv.slice(2);
const given = levels === "-" ? null : levels.split(",").map(Number), pack = given ? { ...REAL_NATIONS, nations: REAL_NATIONS.nations.map((n, i) => ({ ...n, homeLevel: given[i]! })) } : REAL_NATIONS;
const ids = pack.nations.map((n) => n.nationId), wins = ids.map(() => ids.map(() => 0)), totals: number[] = [];
for (let c = 1; c <= Number(careers); c += 1) {
  const state = tieredCareer({ version: PERSISTENT_WORLD_STATE_V28_VERSION, names: "V3", seed: `lcxxvi-nations-spread-${c}`, controlledTeamId: "team-09" }) as unknown as PersistentWorldStateV28;
  const world = state.lifecycle.activeWorld, season = state.currentSeason, seasonPack = buildLifecycleRosterPack(world, state.worldIdentity.worldId, 1, 0), known = sim.tieredSaveNationOf(state, REAL_NATIONS), featured = new Set(stars === "no-stars" ? state.featuredPlayers!.players.map((p) => p.playerId) : []),
    nationOf = (id: string) => (featured.has(id) ? null : known(id)), counts = sim.nationClubCounts(world.players, nationOf);
  let day = sim.createTieredCareerDayState({ careerId: state.careerId, pack: seasonPack, schedules: season.tiers.map((t) => t.schedule) as never, calendar: season.calendar });
  while (day.currentDate < season.calendar.windows[0]!.namingDate) day = sim.advanceTieredCareerDay(day);
  const home = sim.homeBasedPlayers({ pack, baseSeed: state.worldIdentity.baseSeed, seasonNumber: 1, calendarYear: 2027 }, counts);
  const { squads } = sim.nameWindowSquads({ world, nationPack: REAL_NATIONS, calendar: season.calendar, windowIndex: 1, careerState: day, real: { order: sim.sortedByClubPlayers(counts, ids), nationOf, home, form: new Map() } });
  const roster = sim.buildInternationalRosterPack({ seasonPack, nationPack: REAL_NATIONS, squads, gameId: "spread", windowIndex: 1, home: [...home.values()].flat(), venues: sim.realNationVenues(REAL_NATIONS, world.grounds) });
  const positions = { ...sim.tieredSavePositions(state)!, alwaysPlays: () => false };
  const elevens = ids.map((teamId) => sim.selectTieredEleven({ teamId, squadIds: squads.find((s) => s.nationId === teamId)!.playerIds, pack: roster, careerState: day, unavailable: new Set(), positions }).selection);
  for (let a = 0; a < 8; a += 1) for (let b = a + 1; b < 8; b += 1) for (let n = 0; n < Number(each); n += 1) {
    const matchId = `spread-${c}-${a}-${b}-${n}`, two = n % 2 === 0 ? [a, b] : [b, a];
    const played = sim.playTieredReviewsMatch(roster, { gameId: "spread", matchId, seed: matchId, groundId: world.grounds[(a * 7 + b * 3 + n) % world.grounds.length]!.groundId, teams: [elevens[two[0]!]!, elevens[two[1]!]!] as never },
      { captain: captainReviews, moment: sim.computerMatchMoment(state.careerId, matchId), tired: sim.startingTirednessOn(season.calendar.startDate, [] as never, roster.world.players) });
    const { innings, result } = projectT20Scorecard(sim.tieredMatchView(played));
    for (const i of innings) totals.push(i.runs);
    if (result.kind === "WIN") { const won = ids.indexOf(result.winnerTeamId as never); wins[won]![won === a ? b : a]! += 1; } else { wins[a]![b]! += 0.5; wins[b]![a]! += 0.5; }
  }
}
const games = Number(careers) * Number(each), sorted = totals.sort((x, y) => x - y), at = (q: number) => sorted[Math.floor(q * (sorted.length - 1))];
ids.forEach((_, i) => console.log(`${pack.nations[i]!.name.padEnd(13)} home ${pack.nations[i]!.homeLevel}  won ${((100 * wins[i]!.reduce((x, y) => x + y, 0)) / (7 * games)).toFixed(0).padStart(3)}%   against each: ${wins[i]!.map((w, j) => (i === j ? " --" : String(Math.round((100 * w) / games)).padStart(3))).join(" ")}`));
console.log(`${sorted.length} innings: 1% ${at(0.01)}, 10% ${at(0.1)}, median ${at(0.5)}, 90% ${at(0.9)}, under 60: ${sorted.filter((x) => x < 60).length}`);
