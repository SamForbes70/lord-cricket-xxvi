/**
 * Real nations (docs/pavilion/step13/REAL_NATIONS.md section 9): careers on world state V28, or V27 from the same seed, all on auto.
 *
 *   npx tsc -b
 *   NODE_OPTIONS=--max-old-space-size=4096 npx vite-node scripts/step13/careers/nations-measure.ts <V27|V28> <seed> <seasons> <rows.jsonl>
 *
 * One row a season, judged by nations-summary.ts. MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed.
 */
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V27_VERSION, PERSISTENT_WORLD_STATE_V28_VERSION, type T20InternationalMatchCompletion, type TieredAuctionDecision, type TieredMatchDayState, type TieredOpeningState } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import { NATIONS, REAL_NATIONS, tieredCareer } from "../../../tests/helpers/tiered-t20-06.js";

/** Runs, wickets, legal balls. */
type Innings = readonly [number, number, number];
export type NationsRow = Readonly<{
  version: "V27" | "V28"; seed: string; season: number; seasonMs: number; stateBytes: number;
  /** Nation, points and place as the season opened and as it ended (V28). */
  opening: readonly Readonly<{ nationId: string; points: number }>[]; closing: readonly Readonly<{ nationId: string; points: number }>[];
  clubPlayers: Readonly<Record<string, number>>;
  /** By window and nation: squad size, home-based players in it, the junior named, squad members from clubs. */
  squads: readonly Readonly<{ window: number; nationId: string; size: number; home: number; homeKeepers: number; homeBowlers: number; tiers: readonly [number, number, number]; junior: string | null; juniorAge: number | null }>[];
  juniorsPlayed: number; fewestAvailable: number; mostAwayPerClub: number;
  matches: readonly Readonly<{ window: number; host: string; away: string; winner: string | null; innings: readonly Innings[] }>[];
  /** Each club match in date order: date, id and the scorecard's hash. */
  club: readonly (readonly [string, string, string | null])[];
}>;

const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });
const sha = (v: unknown) => createHash("sha256").update(canonicalJson(v)).digest("hex");

/** Opens the next season as the game does on auto: the suggested renewals, and no bid at the auction. */
function closing(state: TieredMatchDayState, nationPack: typeof NATIONS | typeof REAL_NATIONS) {
  const setup = sim.previewTieredRenewals({ state, nationPack, pressOfficer });
  const renewals = { decisions: setup.candidates.map((x) => [x.player.playerId, x.suggestedKeep ? x.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [], close = { state, nationPack, renewals, pressOfficer };
  const auction = sim.previewTieredAuction({ ...close, auction: { run: runTieredAuction, decisions } }).setup;
  while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
  return sim.closeTieredWorldSeason({ ...close, auction: { run: runTieredAuction, decisions } });
}

const [version, seed, seasons, out] = process.argv.slice(2);
if ((version !== "V27" && version !== "V28") || !seed || !seasons || !out) throw new Error("usage: <V27|V28> <seed> <seasons> <rows.jsonl>");
const nationPack = version === "V28" ? REAL_NATIONS : NATIONS;
let opening = tieredCareer({ version: version === "V28" ? PERSISTENT_WORLD_STATE_V28_VERSION : PERSISTENT_WORLD_STATE_V27_VERSION, names: "V3", seed, controlledTeamId: "team-09" }) as unknown as TieredOpeningState;
for (let season = 1; season <= Number(seasons); season += 1) {
  const began = cpu();
  let state: sim.TieredCareerSaveState = opening;
  while (!sim.isTieredSeasonFinished(state)) state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack, pressOfficer, reviewCaptain }, turn)).state;
  const finished = state as TieredMatchDayState, done = closing(finished, nationPack), next = done.state, p = finished.progress;
  const players = new Map(opening.lifecycle.activeWorld.players.map((x) => [x.playerId, x]));
  const clubOf = new Map(opening.lifecycle.activeWorld.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
  const tierOf = new Map(opening.currentSeason.tiers.flatMap((t, i) => t.teamIds.map((id) => [id as string, i + 1] as const)));
  const internationals = p.internationalCompletions as readonly T20InternationalMatchCompletion[];
  const away = new Map<string, number>();
  for (const e of p.callUps.entries) { const team = clubOf.get(e.playerId); if (team) away.set(`${e.windowIndex}:${team}`, (away.get(`${e.windowIndex}:${team}`) ?? 0) + 1); }
  const played = new Set(internationals.flatMap((m) => m.selectedTeams.flatMap((t) => t.playerIds.map((id) => `${m.windowIndex}:${id}`))));
  const real = version === "V28" ? REAL_NATIONS : null, nationOf = sim.tieredSaveNationOf(opening, nationPack);
  const home = new Map([...(real ? sim.homeBasedPlayers({ pack: real, baseSeed: seed, seasonNumber: season, calendarYear: opening.currentCalendarYear }, sim.nationClubCounts(opening.lifecycle.activeWorld.players, nationOf)) : new Map()).values()].flat().map((x) => [x.playerId, x]));
  const squads = p.squads.map((s) => {
    const juniorId = "juniorId" in s ? (s.juniorId as string | null) : null, mine = s.playerIds.flatMap((id) => (home.has(id) ? [home.get(id)!] : [])), j = juniorId ? players.get(juniorId) ?? home.get(juniorId) : null;
    return { window: s.windowIndex, nationId: s.nationId, size: s.playerIds.length, home: mine.length, homeKeepers: mine.filter((x) => x.role === "WICKETKEEPER").length, homeBowlers: mine.filter((x) => x.bowlingStyle !== null).length,
      tiers: [1, 2, 3].map((t) => s.playerIds.filter((id) => tierOf.get(clubOf.get(id) ?? "") === t).length) as [number, number, number], junior: juniorId, juniorAge: j ? sim.ageOn(j.birthDate, `${opening.currentCalendarYear}-03-01`) : null };
  });
  const row: NationsRow = {
    version, seed, season, seasonMs: cpu() - began, stateBytes: Buffer.byteLength(canonicalJson(finished)),
    opening: real ? sim.openingNationRanking(real, sim.tieredSaveNations(opening)!) : [], closing: real ? sim.openingNationRanking(real, sim.tieredSaveNations(next)!) : [],
    clubPlayers: sim.nationClubCounts(opening.lifecycle.activeWorld.players, nationOf), squads,
    juniorsPlayed: squads.filter((s) => s.junior && played.has(`${s.window}:${s.junior}`)).length,
    fewestAvailable: Math.min(...Object.values(p.minimumAvailableByClub)), mostAwayPerClub: Math.max(0, ...away.values()),
    matches: internationals.map((m) => ({ window: m.windowIndex, host: m.hostNationId, away: m.awayNationId, winner: m.scorecard.result.winnerTeamId ?? null, innings: m.scorecard.innings.map((i) => [i.runs, i.wickets, i.legalBalls] as const) })),
    club: p.tierCompletions.flat().map((c) => [c.matchDayDate, c.matchId, "scorecard" in c ? sha(c.scorecard) : null] as const).sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1)),
  };
  appendFileSync(out, `${JSON.stringify(row)}\n`);
  console.error(`${version} ${seed} season ${season}: ${Math.round(row.seasonMs / 1000)} s, fewest available ${row.fewestAvailable}, home-based in squads ${squads.map((s) => s.home).join(" ")}`);
  opening = next;
}
