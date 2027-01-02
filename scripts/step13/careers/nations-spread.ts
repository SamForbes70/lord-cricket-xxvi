/**
 * How far apart the eight nations of a world state V28 career stand (docs/pavilion/step13/REAL_NATIONS.md section 9): the squads named for
 * the first window of new careers, every pair playing at neutral grounds. Cheap enough to try home levels with.
 *
 *   npx tsc -b && npx vite-node scripts/step13/careers/nations-spread.ts <first career> <last career> <matches a pair and career> [levels=67,66,...] [stars=3] [topTier=5] [deal=3,1,2]
 *
 * `levels` tries eight home levels; `stars` lets only so many of the stars, guests and named cricketers, the best first, play for their nation.
 * `topTier` lets each nation take only its so many best tier 1 players.
 * `deal` gives the stars, guests and named cricketers, the best first, to these nations by number; the rest stay Australian.
 * No matches (0) prints the squads' strength alone.
 *
 * MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed.
 */
import { PERSISTENT_WORLD_STATE_V28_VERSION, type PersistentWorldStateV28 } from "@lcxxvi/contracts/tiered";
import type { Player } from "@lcxxvi/contracts";
import { isBowlingCapable } from "@lcxxvi/data";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { buildLifecycleRosterPack, projectT20Scorecard } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import { REAL_NATIONS, tieredCareer } from "../../../tests/helpers/tiered-t20-06.js";

const [first, last, each] = process.argv.slice(2, 5).map(Number) as [number, number, number], option = (name: string) => process.argv.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
const deal = option("deal")?.split(",").map(Number) ?? [];
const given = option("levels")?.split(",").map(Number), most = option("stars") === undefined ? Infinity : Number(option("stars")), mostTop = option("topTier") === undefined ? Infinity : Number(option("topTier")), careers = last - first + 1;
const pack = given ? { ...REAL_NATIONS, nations: REAL_NATIONS.nations.map((n, i) => ({ ...n, homeLevel: given[i]! })) } : REAL_NATIONS;
/** What a player does best, out of 100, as the covers and the junior are chosen. */
const best = (p: Player) => { const s = p.skills.T20, bat = (s.timing + s.power + s.defence + s.rotation) / 4, bowl = (s.control + s.movement + s.variation) / 3; return Math.max(bat, isBowlingCapable(p) ? bowl : 0); };
const mean = (xs: readonly number[]) => (xs.length === 0 ? NaN : xs.reduce((x, y) => x + y, 0) / xs.length);
const ids = pack.nations.map((n) => n.nationId), wins = ids.map(() => ids.map(() => 0)), totals: number[] = [], club: number[][] = ids.map(() => []), invented: number[][] = ids.map(() => []), stars: number[] = ids.map(() => 0);
for (let c = first; c <= last; c += 1) {
  const state = tieredCareer({ version: PERSISTENT_WORLD_STATE_V28_VERSION, names: "V3", seed: `lcxxvi-nations-spread-${c}`, controlledTeamId: "team-09" }) as unknown as PersistentWorldStateV28;
  const world = state.lifecycle.activeWorld, season = state.currentSeason, seasonPack = buildLifecycleRosterPack(world, state.worldIdentity.worldId, 1, 0), own = sim.tieredSaveNationOf(state, REAL_NATIONS), byId = new Map(world.players.map((p) => [p.playerId, p])),
    ranked = state.featuredPlayers!.players.map((p) => p.playerId).sort((x, y) => best(byId.get(y)!) - best(byId.get(x)!) || (x < y ? -1 : 1)), featured = new Set(ranked), left = new Set(ranked.slice(most)),
    dealt = new Map(deal.map((n, i) => [ranked[i]!, ids[n - 1]!])), known = (id: string) => dealt.get(id) ?? own(id),
    nationOf = (id: string) => (left.has(id) ? null : known(id)), counts = sim.nationClubCounts(world.players, nationOf);
  const top = new Map<string, number>(), inTop = new Set(season.tiers[0].teamIds.flatMap((t) => world.teams.find((x) => x.teamId === t)!.squadIds));
  for (const id of [...inTop].filter((x) => !left.has(x)).sort((x, y) => best(byId.get(y)!) - best(byId.get(x)!) || (x < y ? -1 : 1))) { const n = known(id) ?? "", taken = top.get(n) ?? 0; if (taken >= mostTop) left.add(id); top.set(n, taken + 1); }
  let day = sim.createTieredCareerDayState({ careerId: state.careerId, pack: seasonPack, schedules: season.tiers.map((t) => t.schedule) as never, calendar: season.calendar });
  while (day.currentDate < season.calendar.windows[0]!.namingDate) day = sim.advanceTieredCareerDay(day);
  const home = sim.homeBasedPlayers({ pack, baseSeed: state.worldIdentity.baseSeed, seasonNumber: 1, calendarYear: 2027 }, counts);
  const { squads } = sim.nameWindowSquads({ world, nationPack: REAL_NATIONS, calendar: season.calendar, windowIndex: 1, careerState: day, real: { order: sim.sortedByClubPlayers(counts, ids), nationOf, home, form: new Map() } });
  for (const s of squads) for (const id of s.playerIds) { const i = ids.indexOf(s.nationId), p = byId.get(id); if (p) club[i]!.push(best(p)); else invented[i]!.push(best(home.get(s.nationId)!.find((x) => x.playerId === id)!)); if (featured.has(id)) stars[i]! += 1; }
  const roster = sim.buildInternationalRosterPack({ seasonPack, nationPack: REAL_NATIONS, squads, gameId: "spread", windowIndex: 1, home: [...home.values()].flat(), venues: sim.realNationVenues(REAL_NATIONS, world.grounds) });
  const positions = { ...sim.tieredSavePositions(state)!, alwaysPlays: () => false };
  const elevens = ids.map((teamId) => sim.selectTieredEleven({ teamId, squadIds: squads.find((s) => s.nationId === teamId)!.playerIds, pack: roster, careerState: day, unavailable: new Set(), positions }).selection);
  for (let a = 0; a < 8; a += 1) for (let b = a + 1; b < 8; b += 1) for (let n = 0; n < each; n += 1) {
    const matchId = `spread-${c}-${a}-${b}-${n}`, two = n % 2 === 0 ? [a, b] : [b, a];
    const played = sim.playTieredReviewsMatch(roster, { gameId: "spread", matchId, seed: matchId, groundId: world.grounds[(a * 7 + b * 3 + n) % world.grounds.length]!.groundId, teams: [elevens[two[0]!]!, elevens[two[1]!]!] as never },
      { captain: captainReviews, moment: sim.computerMatchMoment(state.careerId, matchId), tired: sim.startingTirednessOn(season.calendar.startDate, [] as never, roster.world.players) });
    const { innings, result } = projectT20Scorecard(sim.tieredMatchView(played));
    for (const i of innings) totals.push(i.runs);
    if (result.kind === "WIN") { const won = ids.indexOf(result.winnerTeamId as never); wins[won]![won === a ? b : a]! += 1; } else { wins[a]![b]! += 0.5; wins[b]![a]! += 0.5; }
  }
}
const games = careers * each, sorted = totals.sort((x, y) => x - y), at = (q: number) => sorted[Math.floor(q * (sorted.length - 1))], size = (i: number) => club[i]!.length + invented[i]!.length;
const one = (x: number) => (Number.isNaN(x) ? "--" : x.toFixed(1)).padStart(5);
ids.forEach((_, i) => console.log(`${pack.nations[i]!.name.padEnd(13)} home ${pack.nations[i]!.homeLevel}  squad ${(size(i) / careers).toFixed(1)}, ${(stars[i]! / careers).toFixed(1)} stars, club ${one(mean(club[i]!))} invented ${one(mean(invented[i]!))} (${(invented[i]!.length / careers).toFixed(1)})${games ? `  won ${((100 * mean(wins[i]!.filter((_w, j) => j !== i))) / games).toFixed(0).padStart(3)}%   against each: ${wins[i]!.map((w, j) => (i === j ? " --" : String(Math.round((100 * w) / games)).padStart(3))).join(" ")}` : ""}`));
if (games) {
  const overall = ids.map((_, i) => (100 * mean(wins[i]!.filter((_w, j) => j !== i))) / games), five = [0, 1, 2, 3, 4], widest = Math.max(...five.flatMap((i) => five.filter((j) => j !== i).map((j) => (100 * wins[i]![j]!) / games)));
  const mark = (name: string, pass: boolean, value: string) => console.log(`${pass ? "PASS" : "FAIL"} ${name} ${value}`);
  mark("E1", Math.max(...overall) >= 60 && Math.max(...overall) <= 75, `strongest ${Math.max(...overall).toFixed(1)}%`);
  mark("E2", Math.min(...overall) >= 30, `weakest ${Math.min(...overall).toFixed(1)}%`);
  mark("E3", widest <= 80, `widest pairing of the five ${widest.toFixed(1)}%`);
  console.log(`${sorted.length} innings: 1% ${at(0.01)}, 10% ${at(0.1)}, median ${at(0.5)}, 90% ${at(0.9)}, under 60: ${sorted.filter((x) => x < 60).length}`);
}
const real = ids.map((_, i) => i).filter((i) => invented[i]!.length > 0 && club[i]!.length > 0), behind = real.filter((i) => mean(club[i]!) <= mean(invented[i]!));
console.log(`${behind.length === 0 ? "PASS" : "FAIL"} E4 club players ahead in ${real.length - behind.length} of ${real.length}${behind.length ? `, not ${behind.map((i) => pack.nations[i]!.name).join(", ")}` : ""}`);
