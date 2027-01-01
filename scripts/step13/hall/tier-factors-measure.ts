/**
 * Measures the Hall of Fame's tier factors as docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md section 2 registers.
 *
 *   node --import tsx scripts/step13/hall/tier-factors-measure.ts <careers dir> <rows.jsonl> <name>:<season>...
 *
 * Reads the finished states play-careers.ts kept. For each world: 224 matches inside the four levels give each level's
 * par, and 384 across levels give the two readings of each factor. One row a world, with the points and weights behind it.
 * A world state V27 career is played on its own engine, three times over (section 6).
 */
import { appendFileSync, readFileSync } from "node:fs";
import { compareCodePoints, type Player, type T20TeamSelection, type WorldPack } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V27_VERSION, type TieredMatchDayState } from "@lcxxvi/contracts/tiered";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { PAVILION_DISCIPLINES, PAVILION_FIRST_SEASON_PAR, pavilionFeats, pavilionMeasure, pavilionPar, type PavilionDiscipline, type PavilionFeat, type PavilionMatch, type PavilionPar } from "@lcxxvi/projections";
import { buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV3, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, projectT20Scorecard, type T20Session } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";

export const LEVELS = ["tier-1", "tier-2", "tier-3", "international"] as const;
export type Level = (typeof LEVELS)[number];
type Reading = Record<PavilionDiscipline, { points: number; weight: number }>;
export type WorldRow = { career: string; season: number; pars: Record<Level, PavilionPar>; /** The lower side against tier 1's par. */ a: Record<Level, Reading>; /** Tier 1 against the other level's par. */ b: Record<Level, Reading>; /** V27: each level against its own par, which is a little over 1,000 for batting. */ own?: Record<Level, Reading>; seconds: number };

const COPY = "copy-";
function measureWorld(career: string, season: number, state: TieredMatchDayState): WorldRow {
  const began = Date.now(), opening = state.opening, source = opening.lifecycle.activeWorld, positions = sim.tieredSavePositions(opening);
  const byId = new Map(source.players.map((p) => [p.playerId, p]));
  const squads = state.progress.squads.filter((s) => s.windowIndex === 1);
  const clubs = opening.currentSeason.tiers.map((t) => [...t.teamIds]);
  const teams: Record<Level, string[]> = { "tier-1": clubs[0]!, "tier-2": clubs[1]!, "tier-3": clubs[2]!, international: squads.map((s) => s.nationId) };
  const eleven = new Map<string, T20TeamSelection>();
  const candidates = (ids: readonly string[]) => ids.map((id) => ({ player: byId.get(id)!, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } }));
  if (!positions) throw new Error("a career with the default names is needed");
  for (const team of source.teams) eleven.set(team.teamId, sim.selectSeasonXIV4(team.teamId, candidates(team.squadIds), positions));
  for (const s of squads) {
    const own = sim.selectSeasonXIV4(s.nationId, candidates(s.playerIds), { ...positions, alwaysPlays: () => false });
    eleven.set(s.nationId, { teamId: s.nationId, playerIds: own.playerIds.map((id) => COPY + id), captainId: COPY + own.captainId, keeperId: COPY + own.keeperId });
  }
  // The clubs' own pack, and one of tier 1 and the nations, whose players are copies.
  const nationTeams = squads.map((s) => ({ teamId: s.nationId as string, name: `Nation ${s.nationId}`, squadIds: s.playerIds.map((id) => COPY + id), colours: ["#091421", "#D4AF63"] }));
  const copies = squads.flatMap((s) => s.playerIds.map((id): Player => ({ ...byId.get(id)!, playerId: COPY + id })));
  const tierOne = source.teams.filter((t) => teams["tier-1"].includes(t.teamId)), tierOneIds = new Set(tierOne.flatMap((t) => t.squadIds));
  const mixed = { ...source, teams: [...tierOne, ...nationTeams], players: [...source.players.filter((p) => tierOneIds.has(p.playerId)), ...copies].sort((x, y) => compareCodePoints(x.playerId, y.playerId)) } as WorldPack;
  const packs = { clubs: buildLifecycleRosterPack(source, `hof3-${career}`, season, 0), mixed: buildLifecycleRosterPack(mixed, `hof3-${career}-nations`, season, 0) };
  const grounds = source.grounds.map((g) => g.groundId);
  const groundOf = (teamId: string) => { const home = `ground-${teamId.slice("team-".length)}`; return grounds.includes(home) ? home : grounds[teams.international.indexOf(teamId)]!; };

  let n = 0;
  const newest = opening.worldStateVersion === PERSISTENT_WORLD_STATE_V27_VERSION, times = newest ? [1, 2, 3] : [0];
  const play = (home: string, away: string): PavilionFeat[] => times.flatMap((time) => playOnce(home, away, time));
  function playOnce(home: string, away: string, time: number): PavilionFeat[] {
    const nations = teams.international.includes(home) || teams.international.includes(away), seed = `lcxxvi-hof3-factors:${career}:${season}:${home}:${away}${time ? `:${time}` : ""}`;
    const selectedTeams = [eleven.get(home)!, eleven.get(away)!] as const;
    if (newest) {
      const matchId = `hof3-${(n += 1)}`;
      const s = sim.playTieredReviewsMatch(nations ? packs.mixed : packs.clubs, { gameId: "hof3", matchId, seed, groundId: groundOf(home), teams: selectedTeams }, { captain: captainReviews, moment: sim.computerMatchMoment("hof3", matchId), tired: new Map() });
      return pavilionFeats({ fixtureId: seed, fixtureOrdinal: n, matchDayDate: "2027-01-01", selectedTeams, scorecard: projectT20Scorecard(sim.tieredMatchView(s)) } as unknown as PavilionMatch, sim.matchDigestFromSession(seed, s, selectedTeams));
    }
    let session = createRosterT20Session(nations ? packs.mixed : packs.clubs, { gameId: "hof3", matchId: `hof3-${(n += 1)}`, seed, format: "T20", selection: { groundId: groundOf(home), teams: selectedTeams } }, { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
    for (let steps = 0; session.core.phase !== "COMPLETE"; steps += 1) {
      if (steps > 1400) throw new Error("COMMAND_LIMIT");
      session = executeRosterT20Command(session, fixtureAutopilotStepV3(session as unknown as T20Session)).session;
    }
    const match = { fixtureId: seed, fixtureOrdinal: n, matchDayDate: "2027-01-01", selectedTeams, scorecard: projectT20Scorecard(session as unknown as T20Session) } as unknown as PavilionMatch;
    return pavilionFeats(match, sim.matchDigestFromSession(seed, session, selectedTeams));
  }
  const pairs = (xs: readonly string[], ys: readonly string[]) => xs.flatMap((x) => ys.filter((y) => y !== x).map((y) => [x, y] as const));
  const levels = <T>(make: (level: Level) => T) => Object.fromEntries(LEVELS.map((l) => [l, make(l)])) as Record<Level, T>;
  const inside = levels((l) => pairs(teams[l], teams[l]).flatMap(([h, a]) => play(h, a))), pars = levels((l) => pavilionPar(inside[l], PAVILION_FIRST_SEASON_PAR));
  const reading = (feats: readonly PavilionFeat[], par: PavilionPar): Reading => Object.fromEntries(PAVILION_DISCIPLINES.map((d) => {
    let points = 0, weight = 0;
    for (const f of feats) if (f.discipline === d) { const [p, w] = pavilionMeasure(f, par); points += Number(p); weight += Number(w); }
    return [d, { points, weight }];
  })) as Reading;
  const a = {} as WorldRow["a"], b = {} as WorldRow["b"], one = new Set(teams["tier-1"]);
  for (const l of LEVELS.slice(1)) {
    const feats = [...pairs(teams[l], teams["tier-1"]), ...pairs(teams["tier-1"], teams[l])].flatMap(([h, w]) => play(h, w));
    a[l] = reading(feats.filter((f) => !one.has(f.teamId)), pars["tier-1"]);
    b[l] = reading(feats.filter((f) => one.has(f.teamId)), pars[l]);
  }
  return { career, season, pars, a, b, ...(newest ? { own: levels((l) => reading(inside[l], pars[l])) } : {}), seconds: Math.round((Date.now() - began) / 1000) };
}

if (process.argv[1]?.endsWith("tier-factors-measure.ts")) {
  const [dir, out, ...worlds] = process.argv.slice(2);
  if (!dir || !out || worlds.length === 0) throw new Error("usage: tier-factors-measure.ts <careers dir> <rows.jsonl> <name>:<season>...");
  for (const world of worlds) {
    const [career, season] = world.split(":") as [string, string];
    const row = measureWorld(career, Number(season), JSON.parse(readFileSync(`${dir}/${career}/season-${season}.json`, "utf8")) as TieredMatchDayState);
    appendFileSync(out, `${JSON.stringify(row)}\n`);
    console.error(`${world}: ${row.seconds} s`);
  }
}
