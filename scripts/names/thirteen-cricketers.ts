/**
 * The thirteen named cricketers of owner request 20 (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 15), measured.
 *
 *   node --import tsx scripts/names/thirteen-cricketers.ts spread [--seeds 200]     where they land, and the first eleven of each club
 *   node --import tsx scripts/names/thirteen-cricketers.ts play --from 1 --to 3 [--days 14]   the elevens of matches really played
 *
 * Prints JSON lines and a table; writes nothing. It judges nothing: the rules are in tests/unit/tiered-featured-v3.test.ts.
 */
import type { Player, WorldPack } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V27_VERSION, type PersistentWorldStateV27 } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { TIERED_FEATURED_PACK_V3, T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import { ABILITIES, NATIONS, TIERED_WORLD as world, tieredCareer } from "../../tests/helpers/tiered-t20-06.js";

const argValue = (flag: string, otherwise: number) => { const i = process.argv.indexOf(flag); return i >= 0 ? Number(process.argv[i + 1]) : otherwise; };
const { cast } = TIERED_FEATURED_PACK_V3;
const FORMATS = ["T20", "ODI", "RED_BALL"] as const;
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => t.teamIds as readonly string[]);
const teamOf = new Map(world.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
const count = (into: Map<string, number>, key: string) => into.set(key, (into.get(key) ?? 0) + 1);
const squadOf = (w: WorldPack, teamId: string) => { const by = new Map(w.players.map((p) => [p.playerId, p])); return w.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => by.get(id)!); };

function spread(seeds: number) {
  const tiers = new Map<string, number>(), clubs = new Map<string, number>(), picked = new Map<string, number>(), shapes = new Map<string, number>(), clubTotals = new Map<string, number>();
  for (let n = 1; n <= seeds; n += 1) {
    const s = sim.withTieredAbilities({ base: world, effective: world, editedTraitIds: new Set(), abilities: ABILITIES, baseSeed: `thirteen-${n}`, cast: "DRAWN" });
    const at = sim.tieredSelectionPositions(s.abilities, s.featuredPlayers), shape = [0, 0, 0];
    for (const c of cast) {
      const { playerId } = s.featuredPlayers!.players.find((p) => p.featuredId === c.featuredId)!, teamId = teamOf.get(playerId)!, tier = TIERS.findIndex((t) => t.includes(teamId));
      shape[tier]! += 1;
      count(tiers, `${c.featuredId} ${tier}`);
      count(clubTotals, teamId);
      clubs.set(`${c.featuredId} ${teamId}`, 1);
      for (const f of FORMATS) {
        const batting = (p: Player) => p.skills[f].timing + p.skills[f].power + p.skills[f].defence + p.skills[f].rotation, bowling = (p: Player) => p.skills[f].control + p.skills[f].movement + p.skills[f].variation;
        const { playerIds } = sim.positionedEleven(squadOf(s.world, teamId), { batting, bowling, tieBreak: (a, b) => (a.playerId < b.playerId ? -1 : 1) }, batting, at);
        if (playerIds.includes(playerId)) { count(picked, `${c.featuredId} ${f}`); count(picked, `${c.featuredId} ${f} ${tier}`); }
      }
    }
    count(shapes, shape.join("/"));
  }
  console.table(cast.map((c) => ({
    name: c.name, tier1: tiers.get(`${c.featuredId} 0`) ?? 0, tier2: tiers.get(`${c.featuredId} 1`) ?? 0, tier3: tiers.get(`${c.featuredId} 2`) ?? 0,
    clubs: [...clubs.keys()].filter((k) => k.startsWith(`${c.featuredId} `)).length,
    ...Object.fromEntries(FORMATS.map((f) => [`${f} %`, Math.round((100 * (picked.get(`${c.featuredId} ${f}`) ?? 0)) / seeds)])),
    ...Object.fromEntries([0, 1, 2].map((t) => [`T20 tier ${t + 1} %`, Math.round((100 * (picked.get(`${c.featuredId} T20 ${t}`) ?? 0)) / (tiers.get(`${c.featuredId} ${t}`) ?? 1))])),
  })));
  console.log("players in tiers 1/2/3, careers:", Object.fromEntries(shapes));
  const totals = [...clubTotals.values()];
  console.log(`each of ${totals.length} clubs has one of them in ${Math.min(...totals)} to ${Math.max(...totals)} of ${seeds} careers`);
}

type Eleven = { selectedTeams?: { teamId: string; playerIds: string[] }[] };
function play(from: number, to: number, days: number) {
  const matches = new Map<string, number>(), played = new Map<string, number>(), caps = new Map<string, number>(), everyone = [...TIERED_FEATURED_PACK_V3.stars, ...TIERED_FEATURED_PACK_V3.guests, ...cast];
  for (let n = from; n <= to; n += 1) {
    const began = Date.now();
    let state = tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names: true, seed: `thirteen-${n}` }) as unknown as TieredCareerSaveState;
    const placed = (state as unknown as PersistentWorldStateV27).featuredPlayers!.players, elevens: Record<string, string> = {};
    for (let d = 0; d < days; d += 1) {
      const steps = sim.playTieredWorldToNextMatchDaySteps({ state, nationPack: NATIONS, pressOfficer: adviseTieredPressV1, reviewCaptain: captainReviews } as never);
      for (let s = steps.next(); ; s = steps.next()) if (s.done) { state = s.value.state as TieredCareerSaveState; break; }
    }
    const { progress } = state as unknown as { progress: { tierCompletions: Eleven[][]; internationalCompletions: Eleven[] } };
    for (const e of progress.tierCompletions.flat().flatMap((c) => c.selectedTeams ?? [])) for (const p of placed) {
      if (teamOf.get(p.playerId) !== e.teamId) continue;
      count(matches, p.featuredId);
      if (e.playerIds.includes(p.playerId)) count(played, p.featuredId);
      elevens[p.featuredId] = `${elevens[p.featuredId] ?? ""}${e.playerIds.includes(p.playerId) ? "X" : "."}`;
    }
    for (const e of progress.internationalCompletions.flatMap((c) => c.selectedTeams ?? [])) for (const p of placed) if (e.playerIds.includes(p.playerId)) count(caps, p.featuredId);
    console.log(JSON.stringify({ seed: n, days, seconds: Math.round((Date.now() - began) / 1000), elevens }));
  }
  // The stars and guests are there to compare with: anybody rests, and plays for a nation.
  console.table(everyone.map((c) => ({ name: c.name, clubMatches: matches.get(c.featuredId) ?? 0, played: played.get(c.featuredId) ?? 0, percent: Math.round((100 * (played.get(c.featuredId) ?? 0)) / (matches.get(c.featuredId) ?? 1)), internationals: caps.get(c.featuredId) ?? 0 })));
}

const mode = process.argv[2];
if (mode === "spread") spread(argValue("--seeds", 200));
else if (mode === "play") play(argValue("--from", 1), argValue("--to", 3), argValue("--days", 14));
else { console.error("spread or play"); process.exitCode = 1; }
